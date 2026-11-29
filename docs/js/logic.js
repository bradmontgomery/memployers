/**
 * Pure view logic: skill matching, filtering, sorting and small derived numbers.
 * No DOM access, so every function here is unit-tested in Node.
 */
import { present, roundedMean } from "./format.js";

/** @typedef {import("./types.js").Dataset} Dataset */
/** @typedef {import("./types.js").Job} Job */
/** @typedef {import("./types.js").Company} Company */
/** @typedef {import("./types.js").Skill} Skill */
/** @typedef {import("./types.js").SkillRef} SkillRef */

export const ALL = "ALL";

// ---------------------------------------------------------------------------
// Candidate matcher
// ---------------------------------------------------------------------------

/**
 * @typedef {object} CompanyMatch
 * @property {Company} company
 * @property {Skill[]} matchedSkills
 * @property {import("./types.js").CompanySkill[]} missingSkills  up to 4 of the company's other skills
 * @property {number} matchingJobsCount
 * @property {number} score
 * @property {number} matchPct
 */

/**
 * @typedef {object} JobMatch
 * @property {Job} job
 * @property {SkillRef[]} hitSkills
 * @property {SkillRef[]} missingJobSkills
 * @property {number} pct
 */

/**
 * Employers whose stack overlaps the candidate's skills, best first.
 * @param {Dataset} data
 * @param {Set<string>} selected
 * @returns {CompanyMatch[]}
 */
export function matchCompanies(data, selected) {
  const selectedIds = Array.from(selected);
  const skillById = new Map(data.skills.map((s) => [s.id, s]));
  /** @type {CompanyMatch[]} */
  const out = [];
  data.companies.forEach((comp) => {
    const compSkills = new Set(comp.skill_ids);
    const matchedSkills = present(selectedIds.filter((id) => compSkills.has(id)).map((id) => skillById.get(id)));
    if (matchedSkills.length === 0) return;
    const matchingJobsCount = comp.jobs.filter((j) => j.skill_ids.some((id) => selected.has(id))).length;
    const matchPct = Math.round((matchedSkills.length / Math.max(1, Math.min(selectedIds.length, comp.skills.length))) * 100);
    out.push({
      company: comp,
      matchedSkills,
      missingSkills: comp.skills.filter((s) => !selected.has(s.id)).slice(0, 4),
      matchingJobsCount,
      score: matchedSkills.length * 12 + matchingJobsCount * 5 + (comp.is_watchlist_only ? 0 : 4),
      matchPct: Math.min(100, matchPct)
    });
  });
  return out.sort(
    (a, b) =>
      b.score - a.score ||
      /** @type {number} */ (b.company.local_tech_roles_est) - /** @type {number} */ (a.company.local_tech_roles_est)
  );
}

/**
 * Jobs that use at least one of the candidate's skills: most hits, then best coverage, then pay.
 * @param {Job[]} jobs
 * @param {Set<string>} selected
 * @returns {JobMatch[]}
 */
export function matchJobs(jobs, selected) {
  /** @type {JobMatch[]} */
  const out = [];
  jobs.forEach((job) => {
    const hitSkills = job.canonical_skills.filter((s) => selected.has(s.id));
    if (hitSkills.length === 0) return;
    out.push({
      job,
      hitSkills,
      missingJobSkills: job.canonical_skills.filter((s) => !selected.has(s.id)),
      pct: Math.round((hitSkills.length / Math.max(1, job.canonical_skills.length)) * 100)
    });
  });
  return out.sort(
    (a, b) =>
      b.hitSkills.length - a.hitSkills.length ||
      b.pct - a.pct ||
      (b.job.annual_mid_usd || 0) - (a.job.annual_mid_usd || 0)
  );
}

/**
 * The skills that would add the most matching jobs: for each job the candidate partly matches,
 * count the skills they don't have yet.
 * @param {Dataset} data
 * @param {Set<string>} selected
 * @param {number} [limit]
 * @returns {{skill: Skill, unlockedJobs: number}[]}
 */
export function upskillRecommendations(data, selected, limit = 6) {
  /** @type {Map<string, number>} */
  const counter = new Map();
  data.jobs
    .filter((job) => job.skill_ids.some((id) => selected.has(id)))
    .forEach((job) =>
      job.skill_ids
        .filter((id) => !selected.has(id))
        .forEach((id) => counter.set(id, (counter.get(id) || 0) + 1))
    );
  const skillById = new Map(data.skills.map((s) => [s.id, s]));
  return Array.from(counter.entries())
    .map(([sid, cnt]) => ({ skill: skillById.get(sid), unlockedJobs: cnt }))
    .filter((x) => x.skill)
    .map((x) => ({ skill: /** @type {Skill} */ (x.skill), unlockedJobs: x.unlockedJobs }))
    .sort((a, b) => b.unlockedJobs - a.unlockedJobs)
    .slice(0, limit);
}

/**
 * Everything the candidate panel shows.
 * @param {Dataset} data
 * @param {Set<string>} selected
 */
export function candidateMatch(data, selected) {
  const jobs = matchJobs(data.jobs, selected);
  return {
    companies: matchCompanies(data, selected),
    jobs,
    upskills: upskillRecommendations(data, selected),
    avgSalary: roundedMean(jobs.map((m) => m.job.annual_mid_usd))
  };
}

/**
 * Skill ids mentioned in free text (a pasted résumé or keyword list). Matches a skill's full
 * name, any of its keywords, or any 2+ character piece of its name split on `& , ( ) /`.
 * @param {string} text
 * @param {Skill[]} skills
 * @returns {string[]}
 */
export function extractSkillIds(text, skills) {
  const txt = text.trim().toLowerCase();
  if (!txt) return [];
  return skills
    .filter((sk) => {
      const name = sk.name.toLowerCase();
      const nameParts = name
        .split(/[&,()/]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      const terms = [name, ...(sk.keywords || []).map((k) => k.toLowerCase()), ...nameParts];
      return terms.some((term) => txt.includes(term));
    })
    .map((sk) => sk.id);
}

/**
 * Toggle a set member in place.
 * @param {Set<string>} set
 * @param {string} id
 */
export function toggle(set, id) {
  if (set.has(id)) set.delete(id);
  else set.add(id);
}

// ---------------------------------------------------------------------------
// Network graph selection
// ---------------------------------------------------------------------------

/**
 * @typedef {{type: "skill" | "company", id: string}} NetworkNode
 */

/**
 * Clicking the selected node clears it; clicking another node selects that one.
 * @param {NetworkNode | null} active
 * @param {NetworkNode} clicked
 * @returns {NetworkNode | null}
 */
export function toggleNode(active, clicked) {
  return active && active.type === clicked.type && active.id === clicked.id ? null : clicked;
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

/**
 * Sort `list` in place with the named comparator; unknown names leave it unchanged.
 * @template T
 * @param {T[]} list
 * @param {Record<string, (a: T, b: T) => number>} comparators
 * @param {string} sortBy
 * @returns {T[]}
 */
function sortWith(list, comparators, sortBy) {
  const cmp = comparators[sortBy];
  return cmp ? list.sort(cmp) : list;
}

/** @param {number | null | undefined} n */
const num = (n) => n || 0;

/** @type {Record<string, (a: Skill, b: Skill) => number>} */
const SKILL_SORTS = {
  jobs: (a, b) => b.job_count - a.job_count || b.total_company_count - a.total_company_count,
  companies: (a, b) => b.total_company_count - a.total_company_count || b.job_count - a.job_count,
  salary: (a, b) => num(b.avg_salary_usd) - num(a.avg_salary_usd),
  name: (a, b) => a.name.localeCompare(b.name)
};

/** @type {Record<string, (a: Company, b: Company) => number>} */
const COMPANY_SORTS = {
  local_tech: (a, b) =>
    num(b.local_tech_roles_est) - num(a.local_tech_roles_est) || b.cataloged_jobs_count - a.cataloged_jobs_count,
  cataloged: (a, b) =>
    b.cataloged_jobs_count - a.cataloged_jobs_count || num(b.local_tech_roles_est) - num(a.local_tech_roles_est),
  total_open: (a, b) => num(b.total_company_open_roles_2026) - num(a.total_company_open_roles_2026),
  salary: (a, b) => num(b.avg_mid_usd) - num(a.avg_mid_usd),
  name: (a, b) => a.company_name.localeCompare(b.company_name)
};

/** @type {Record<string, (a: Job, b: Job) => number>} */
const JOB_SORTS = {
  salary_desc: (a, b) => (b.annual_mid_usd || -1) - (a.annual_mid_usd || -1),
  company: (a, b) => a.company_name.localeCompare(b.company_name) || a.job_title.localeCompare(b.job_title),
  title: (a, b) => a.job_title.localeCompare(b.job_title),
  default: (a, b) => a.job_id - b.job_id
};

// ---------------------------------------------------------------------------
// Skills catalog
// ---------------------------------------------------------------------------

/**
 * @param {Skill[]} skills
 * @param {string} category  a category name, or ALL
 * @param {string} sortBy  jobs | companies | salary | name
 * @returns {Skill[]}
 */
export function catalogSkills(skills, category, sortBy) {
  const list = category === ALL ? skills.slice() : skills.filter((s) => s.category === category);
  return sortWith(list, SKILL_SORTS, sortBy);
}

// ---------------------------------------------------------------------------
// Employer directory
// ---------------------------------------------------------------------------

/**
 * @typedef {object} CompanyFilters
 * @property {string} query
 * @property {string} status  ALL | ACTIVE | WATCHLIST
 * @property {string} sector  macro-sector id, or ALL
 * @property {string} corridor  corridor id, or ALL
 * @property {string} skill  skill id, or ALL
 * @property {string} sortBy  local_tech | cataloged | total_open | salary | name
 */

/** @param {Company} c */
const companyHaystack = (c) =>
  `${c.company_name} ${c.parent_or_group || ""} ${c.sector} ${c.sub_market_corridor} ${c.notes || ""} ${c.ats_platform || ""}`.toLowerCase();

/**
 * @param {Company} c
 * @param {string} status
 */
function statusMatches(c, status) {
  if (status === "ACTIVE") return !c.is_watchlist_only;
  if (status === "WATCHLIST") return Boolean(c.is_watchlist_only);
  return true;
}

/**
 * @param {Company[]} companies
 * @param {CompanyFilters} f
 * @returns {Company[]}
 */
export function filterCompanies(companies, f) {
  const q = f.query.trim().toLowerCase();
  const list = companies.filter(
    (c) =>
      statusMatches(c, f.status) &&
      (f.sector === ALL || c.macro_sector_id === f.sector) &&
      (f.corridor === ALL || c.corridor_group_id === f.corridor) &&
      (f.skill === ALL || c.skill_ids.includes(f.skill)) &&
      (!q || companyHaystack(c).includes(q))
  );
  return sortWith(list, COMPANY_SORTS, f.sortBy);
}

// ---------------------------------------------------------------------------
// Jobs explorer
// ---------------------------------------------------------------------------

/**
 * @typedef {object} JobFilters
 * @property {string} query
 * @property {number[] | null} searchIds  ids from the SQLite text search, or null to match `query` locally
 * @property {string} skill
 * @property {string} roleClass
 * @property {string} workMode
 * @property {string} corridor
 * @property {string} salary  ALL | DISCLOSED | a minimum midpoint in USD
 * @property {string} sortBy  default | salary_desc | company | title
 */

/** @param {Job} j */
const jobHaystack = (j) =>
  `${j.job_title} ${j.company_name} ${j.role_classification} ${j.tech_stack_tags} ${j.city} ${j.state} ${j.requisition_id || ""}`.toLowerCase();

/**
 * @param {Job} j
 * @param {string} salary
 */
function salaryMatches(j, salary) {
  if (salary === ALL) return true;
  if (salary === "DISCLOSED") return j.annual_mid_usd !== null;
  return Boolean(j.annual_mid_usd) && /** @type {number} */ (j.annual_mid_usd) >= parseFloat(salary);
}

/**
 * Text search: prefer the SQLite search results when present, else a substring match.
 * @param {Job} j
 * @param {string} q  lowercased query
 * @param {Set<number> | null} ids
 */
function textMatches(j, q, ids) {
  if (!q) return true;
  return ids ? ids.has(j.job_id) : jobHaystack(j).includes(q);
}

/**
 * @param {Job[]} jobs
 * @param {JobFilters} f
 * @returns {Job[]}
 */
export function filterJobs(jobs, f) {
  const q = f.query.trim().toLowerCase();
  const ids = f.searchIds ? new Set(f.searchIds) : null;
  const list = jobs.filter(
    (j) =>
      (f.skill === ALL || j.skill_ids.includes(f.skill)) &&
      (f.roleClass === ALL || j.role_classification === f.roleClass) &&
      (f.workMode === ALL || j.work_mode === f.workMode) &&
      (f.corridor === ALL || j.corridor_group_id === f.corridor) &&
      salaryMatches(j, f.salary) &&
      textMatches(j, q, ids)
  );
  return sortWith(list, JOB_SORTS, f.sortBy in JOB_SORTS ? f.sortBy : "default");
}

export const JOB_CSV_COLUMNS = /** @type {const} */ ([
  "job_id",
  "company_name",
  "job_title",
  "role_classification",
  "seniority_level",
  "work_mode",
  "city",
  "state",
  "raw_compensation",
  "annual_mid_usd",
  "tech_stack_tags",
  "source_url",
  "is_active"
]);

/**
 * @param {Job[]} jobs
 * @returns {unknown[][]}
 */
export function jobCsvRows(jobs) {
  return jobs.map((j) => JOB_CSV_COLUMNS.map((col) => j[col]));
}

// ---------------------------------------------------------------------------
// Small derived numbers
// ---------------------------------------------------------------------------

/**
 * Count items by a key, most common first.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string} key
 * @returns {[string, number][]}
 */
export function countBy(items, key) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  items.forEach((it) => counts.set(key(it), (counts.get(key(it)) || 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

/**
 * Whole-number percentage split of on-site / hybrid / remote; remote takes the rounding remainder.
 * @param {import("./types.js").WorkModeCounts} wm
 * @param {number} total
 */
export function workModeShares(wm, total) {
  const tot = Math.max(1, total);
  const onsite = Math.round((wm["On-site"] / tot) * 100);
  const hybrid = Math.round((wm["Hybrid"] / tot) * 100);
  return { onsite, hybrid, remote: Math.max(0, 100 - onsite - hybrid) };
}

/**
 * Column to chart in the SQL workbench preview: the first numeric column after the label column.
 * @param {{columns: string[], rows: unknown[][]}} result
 * @returns {number}  column index, or -1 when there's nothing worth charting
 */
export function chartColumn(result) {
  if (result.rows.length < 2 || result.columns.length < 2) return -1;
  const idx = result.rows[0].findIndex((v, i) => i > 0 && typeof v === "number");
  return idx;
}
