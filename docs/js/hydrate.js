/**
 * Build the in-browser dataset from the SQLite DB.
 *
 * `readTables(db)` runs the queries; `buildDataset(tables)` is pure and joins them into the
 * shapes the views render (companies with their jobs and skills, per-skill stats, corridor and
 * sector roll-ups, headline KPIs). Only active postings are loaded.
 */
import { queryObjects } from "./db.js";
import { present, roundedMean } from "./format.js";

/** @typedef {import("./types.js").Dataset} Dataset */
/** @typedef {import("./types.js").Job} Job */
/** @typedef {import("./types.js").Company} Company */
/** @typedef {import("./types.js").Skill} Skill */
/** @typedef {import("./types.js").SkillRef} SkillRef */
/** @typedef {import("./types.js").SkillCount} SkillCount */
/** @typedef {import("./types.js").WorkModeCounts} WorkModeCounts */
/** @typedef {Record<string, any>} Row */

const DEFAULT_CORRIDOR_ID = "east_memphis";
const DEFAULT_SECTOR_ID = "consulting_telecom_services";
const FALLBACK_COLOR = "#6366f1";

/**
 * @typedef {object} Tables
 * @property {Row[]} skillCategories
 * @property {Row[]} canonicalSkills
 * @property {Row[]} jobSkillMap
 * @property {Row[]} companySkillMap
 * @property {Row[]} companyEnrichment
 * @property {Row[]} companies
 * @property {Row[]} jobs
 * @property {Row[]} closedJobs
 * @property {Row[]} benchmarks
 * @property {Row[]} salaryByClassification
 * @property {Row[]} corridorWorkmodeMatrix
 * @property {Row[]} companyLeaderboard
 * @property {Row[]} corridorGroups
 * @property {Row[]} macroSectors
 * @property {Row[]} curatedQueries
 */

/**
 * @param {import("sql.js").Database} db
 * @returns {Tables}
 */
export function readTables(db) {
  /** @param {string} sql */
  const q = (sql) => queryObjects(db, sql);
  return {
    skillCategories: q("SELECT * FROM skill_categories"),
    canonicalSkills: q("SELECT * FROM canonical_skills"),
    jobSkillMap: q("SELECT * FROM job_skill_map"),
    companySkillMap: q("SELECT * FROM company_skill_map"),
    companyEnrichment: q("SELECT * FROM company_enrichment"),
    companies: q("SELECT * FROM companies ORDER BY is_watchlist_only ASC, local_tech_roles_est DESC, company_name ASC"),
    jobs: q("SELECT * FROM v_jobs_enriched WHERE is_active = 1 ORDER BY job_id ASC"),
    closedJobs: q("SELECT * FROM v_jobs_enriched WHERE is_active = 0 ORDER BY job_id ASC"),
    benchmarks: q("SELECT * FROM salary_benchmarks_2026 ORDER BY mid_usd DESC"),
    salaryByClassification: q("SELECT * FROM v_salary_by_classification"),
    corridorWorkmodeMatrix: q("SELECT * FROM v_corridor_workmode_matrix"),
    companyLeaderboard: q("SELECT * FROM v_company_leaderboard"),
    corridorGroups: q("SELECT * FROM corridor_groups"),
    macroSectors: q("SELECT * FROM macro_sectors"),
    curatedQueries: q("SELECT * FROM curated_sql_queries ORDER BY sort_order ASC")
  };
}

/**
 * @param {import("sql.js").Database} db
 * @returns {Dataset}
 */
export function hydrate(db) {
  return buildDataset(readTables(db));
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/**
 * @template K
 * @param {Map<K, number>} counter
 * @param {K} key
 */
function bump(counter, key) {
  counter.set(key, (counter.get(key) || 0) + 1);
}

/**
 * @param {Array<{local_tech_roles_est: number | null}>} items
 * @returns {number}
 */
function sumTechRoles(items) {
  return items.reduce((s, c) => s + (c.local_tech_roles_est || 0), 0);
}

/**
 * Top `n` skills by count, as display-ready objects.
 * @param {Map<string, number>} counts
 * @param {Map<string, SkillRef>} skillMeta
 * @param {number} n
 * @returns {SkillCount[]}
 */
function topSkillCounts(counts, skillMeta, n) {
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([sid, cnt]) => {
      const sm = /** @type {SkillRef} */ (skillMeta.get(sid));
      return { id: sid, name: sm.name, color: sm.color, count: cnt };
    });
}

/**
 * @param {Job[]} jobs
 * @returns {Map<string, number>}
 */
function countJobSkills(jobs) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  jobs.forEach((j) => j.skill_ids.forEach((sid) => bump(counts, sid)));
  return counts;
}

/**
 * @param {Job[]} jobs
 * @returns {WorkModeCounts}
 */
function countWorkModes(jobs) {
  /** @type {WorkModeCounts} */
  const wm = { "On-site": 0, Hybrid: 0, Remote: 0 };
  jobs.forEach((j) => (wm[j.work_mode] = (wm[j.work_mode] || 0) + 1));
  return wm;
}

// ---------------------------------------------------------------------------
// Skills metadata
// ---------------------------------------------------------------------------

/**
 * @param {Row[]} rows
 * @returns {Record<string, import("./types.js").SkillCategoryMeta>}
 */
function buildSkillCategories(rows) {
  /** @type {Record<string, import("./types.js").SkillCategoryMeta>} */
  const out = {};
  rows.forEach((r) => {
    out[r.category_name] = { color: r.color, bg: r.bg, icon: r.icon, description: r.description };
  });
  return out;
}

/**
 * @param {Row[]} rows
 * @returns {Map<string, SkillRef>}
 */
function buildSkillMeta(rows) {
  return new Map(
    rows.map((s) => [
      s.skill_id,
      {
        id: s.skill_id,
        name: s.skill_name,
        category: s.skill_category,
        color: s.category_color,
        bg: s.category_bg,
        keywords: JSON.parse(s.keywords_json || "[]")
      }
    ])
  );
}

/**
 * @param {Row[]} jobSkillMap
 * @param {Map<string, SkillRef>} skillMeta
 * @returns {Map<number, SkillRef[]>}
 */
function groupSkillsByJob(jobSkillMap, skillMeta) {
  /** @type {Map<number, SkillRef[]>} */
  const byJob = new Map();
  jobSkillMap.forEach((r) => {
    if (!byJob.has(r.job_id)) byJob.set(r.job_id, []);
    const sm = skillMeta.get(r.skill_id);
    if (sm) /** @type {SkillRef[]} */ (byJob.get(r.job_id)).push(sm);
  });
  return byJob;
}

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

/**
 * Copy corridor and macro-sector classification onto each company (in place).
 * @param {Row[]} companies
 * @param {Row[]} enrichment
 */
function classifyCompanies(companies, enrichment) {
  const byId = new Map(enrichment.map((r) => [r.company_id, r]));
  companies.forEach((c) => {
    const ce = byId.get(c.company_id) || {};
    c.corridor_group_id = ce.corridor_group_id || DEFAULT_CORRIDOR_ID;
    c.corridor_group_name = ce.corridor_group_name || c.sub_market_corridor;
    c.corridor_short_name = ce.corridor_short_name || c.sub_market_corridor;
    c.macro_sector_id = ce.macro_sector_id || DEFAULT_SECTOR_ID;
    c.macro_sector_name = ce.macro_sector_name || c.sector;
    c.macro_sector_color = ce.macro_sector_color || FALLBACK_COLOR;
    c.jobs = [];
  });
}

/**
 * Each company's stack (from postings and research notes), most-demanded first.
 * @param {Row[]} companySkillMap
 * @param {Map<string, SkillRef>} skillMeta
 * @returns {Map<number, import("./types.js").CompanySkill[]>}
 */
function groupSkillsByCompany(companySkillMap, skillMeta) {
  /** @type {Map<number, Map<string, import("./types.js").CompanySkill>>} */
  const byCompany = new Map();
  companySkillMap.forEach((r) => {
    const sm = skillMeta.get(r.skill_id);
    if (!sm) return;
    if (!byCompany.has(r.company_id)) byCompany.set(r.company_id, new Map());
    /** @type {Map<string, import("./types.js").CompanySkill>} */ (byCompany.get(r.company_id)).set(r.skill_id, {
      id: sm.id,
      name: sm.name,
      category: sm.category,
      color: sm.color,
      job_count: r.job_count,
      from_notes: r.source_type !== "Job Posting"
    });
  });
  return new Map(
    Array.from(byCompany.entries()).map(([cid, skills]) => [
      cid,
      Array.from(skills.values()).sort((a, b) => b.job_count - a.job_count || a.name.localeCompare(b.name))
    ])
  );
}

/**
 * Attach skills and pay/job roll-ups to each company (in place).
 * @param {Company[]} companies
 * @param {Map<number, import("./types.js").CompanySkill[]>} skillsByCompany
 */
function finishCompanies(companies, skillsByCompany) {
  companies.forEach((c) => {
    c.skills = skillsByCompany.get(c.company_id) || [];
    c.skill_ids = c.skills.map((s) => s.id);
    c.avg_mid_usd = roundedMean(c.jobs.map((j) => j.annual_mid_usd));
    c.cataloged_jobs_count = c.jobs.length;
  });
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

const COMPANY_FIELDS_ON_JOB = /** @type {const} */ ([
  "corridor_group_id",
  "corridor_group_name",
  "corridor_short_name",
  "macro_sector_id",
  "macro_sector_name",
  "macro_sector_color"
]);

/**
 * Give each job its company's classification and its canonical skills (in place). Active jobs
 * are also filed under their company; closed ones are not, so they never count toward roll-ups.
 * @param {Row[]} jobs
 * @param {Map<string, Company>} companyByName
 * @param {Map<number, SkillRef[]>} skillsByJob
 * @param {boolean} fileUnderCompany
 */
function attachJobs(jobs, companyByName, skillsByJob, fileUnderCompany) {
  jobs.forEach((j) => {
    const comp = companyByName.get(j.company_name);
    if (comp) COMPANY_FIELDS_ON_JOB.forEach((f) => (j[f] = comp[f]));
    j.canonical_skills = skillsByJob.get(j.job_id) || [];
    j.skill_ids = j.canonical_skills.map((/** @type {SkillRef} */ s) => s.id);
    if (comp && fileUnderCompany) comp.jobs.push(/** @type {Job} */ (j));
  });
}

// ---------------------------------------------------------------------------
// Per-skill statistics
// ---------------------------------------------------------------------------

/**
 * @typedef {object} SkillStats
 * @property {number[]} job_ids
 * @property {Set<string>} companies_active
 * @property {Set<string>} companies_all
 * @property {number[]} salaries
 * @property {number[]} min_salaries
 * @property {number[]} max_salaries
 * @property {Map<string, number>} co_skills
 */

/** @returns {SkillStats} */
function emptyStats() {
  return {
    job_ids: [],
    companies_active: new Set(),
    companies_all: new Set(),
    salaries: [],
    min_salaries: [],
    max_salaries: [],
    co_skills: new Map()
  };
}

/**
 * @param {SkillStats} st
 * @param {Job} job
 * @param {SkillRef} skill
 */
function recordJob(st, job, skill) {
  st.job_ids.push(job.job_id);
  st.companies_active.add(job.company_name);
  st.companies_all.add(job.company_name);
  if (job.annual_mid_usd !== null && job.annual_mid_usd !== undefined) {
    st.salaries.push(job.annual_mid_usd);
    st.min_salaries.push(/** @type {number} */ (job.annual_min_usd));
    st.max_salaries.push(/** @type {number} */ (job.annual_max_usd));
  }
  job.canonical_skills.forEach((other) => {
    if (other.id !== skill.id) bump(st.co_skills, other.id);
  });
}

/**
 * @param {Row[]} canonicalSkills
 * @param {Row[]} companySkillMap
 * @param {Job[]} jobs
 * @returns {Map<string, SkillStats>}
 */
function collectSkillStats(canonicalSkills, companySkillMap, jobs) {
  /** @type {Map<string, SkillStats>} */
  const stats = new Map(canonicalSkills.map((cs) => [cs.skill_id, emptyStats()]));
  companySkillMap.forEach((r) => stats.get(r.skill_id)?.companies_all.add(r.company_name));
  jobs.forEach((j) =>
    j.canonical_skills.forEach((m) => {
      const st = stats.get(m.id);
      if (st) recordJob(st, j, m);
    })
  );
  return stats;
}

/**
 * Employers using a skill, busiest first.
 * @param {string} sid
 * @param {Set<string>} companyNames
 * @param {Map<string, Company>} companyByName
 * @returns {import("./types.js").SkillCompany[]}
 */
function skillCompanies(sid, companyNames, companyByName) {
  const out = present(Array.from(companyNames, (name) => companyByName.get(name))).map((c) => ({
    company_id: c.company_id,
    company_name: c.company_name,
    sector: c.sector,
    macro_sector_name: c.macro_sector_name,
    corridor_short_name: c.corridor_short_name,
    job_count: c.jobs.filter((j) => j.skill_ids.includes(sid)).length,
    local_tech_roles_est: c.local_tech_roles_est,
    is_watchlist_only: c.is_watchlist_only,
    career_portal_url: c.career_portal_url
  }));
  return out.sort(
    (a, b) =>
      b.job_count - a.job_count ||
      /** @type {number} */ (b.local_tech_roles_est) - /** @type {number} */ (a.local_tech_roles_est) ||
      a.company_name.localeCompare(b.company_name)
  );
}

/**
 * @param {Map<string, number>} coSkills
 * @param {Map<string, SkillRef>} skillMeta
 * @returns {import("./types.js").CoSkill[]}
 */
function topCoSkills(coSkills, skillMeta) {
  return Array.from(coSkills.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([coId, cnt]) => {
      const meta = skillMeta.get(coId);
      return { skill_id: coId, skill_name: meta ? meta.name : coId, color: meta ? meta.color : FALLBACK_COLOR, count: cnt };
    });
}

/**
 * @param {number[]} values
 * @param {(...v: number[]) => number} pick  Math.min or Math.max
 * @returns {number | null}
 */
function roundedExtreme(values, pick) {
  return values.length ? Math.round(pick(...values)) : null;
}

/**
 * @param {Map<string, SkillStats>} stats
 * @param {Map<string, SkillRef>} skillMeta
 * @param {Map<string, Company>} companyByName
 * @returns {Skill[]}
 */
function buildSkills(stats, skillMeta, companyByName) {
  const skills = Array.from(stats.entries()).map(([sid, st]) => {
    const sm = /** @type {SkillRef} */ (skillMeta.get(sid));
    return {
      id: sid,
      name: sm.name,
      category: sm.category,
      color: sm.color,
      bg: sm.bg,
      keywords: sm.keywords,
      job_count: st.job_ids.length,
      job_ids: st.job_ids,
      active_company_count: st.companies_active.size,
      total_company_count: st.companies_all.size,
      companies: skillCompanies(sid, st.companies_all, companyByName),
      avg_salary_usd: roundedMean(st.salaries),
      min_salary_usd: roundedExtreme(st.min_salaries, Math.min),
      max_salary_usd: roundedExtreme(st.max_salaries, Math.max),
      co_occurring_skills: topCoSkills(st.co_skills, skillMeta)
    };
  });
  return skills.sort(
    (a, b) => b.job_count - a.job_count || b.total_company_count - a.total_company_count || a.name.localeCompare(b.name)
  );
}

// ---------------------------------------------------------------------------
// Corridor and sector roll-ups
// ---------------------------------------------------------------------------

/**
 * @param {Row} cg  a corridor_groups row
 * @param {Company[]} companies
 * @param {Job[]} jobs
 * @param {Map<string, SkillRef>} skillMeta
 * @returns {import("./types.js").Corridor}
 */
function buildCorridor(cg, companies, jobs, skillMeta) {
  const cid = cg.corridor_id;
  const cComps = companies.filter((c) => c.corridor_group_id === cid);
  const cJobs = jobs.filter((j) => j.corridor_group_id === cid);
  return {
    id: cid,
    name: cg.name,
    short_name: cg.short_name,
    state: cg.state,
    map_x: cg.map_x,
    map_y: cg.map_y,
    color: cg.color,
    description: cg.description,
    company_count: cComps.length,
    job_count: cJobs.length,
    local_tech_roles_est: sumTechRoles(cComps),
    avg_salary_usd: roundedMean(cJobs.map((j) => j.annual_mid_usd)),
    work_modes: countWorkModes(cJobs),
    top_skills: topSkillCounts(countJobSkills(cJobs), skillMeta, 8),
    top_employers: cComps
      .slice()
      .sort(
        (a, b) =>
          (b.local_tech_roles_est || 0) - (a.local_tech_roles_est || 0) || b.cataloged_jobs_count - a.cataloged_jobs_count
      )
      .slice(0, 8)
  };
}

/**
 * @param {Row} ms  a macro_sectors row
 * @param {Company[]} companies
 * @param {Job[]} jobs
 * @param {Map<string, SkillRef>} skillMeta
 * @returns {import("./types.js").Sector}
 */
function buildSector(ms, companies, jobs, skillMeta) {
  const mid = ms.sector_id;
  const sComps = companies.filter((c) => c.macro_sector_id === mid);
  const sJobs = jobs.filter((j) => j.macro_sector_id === mid);
  return {
    id: mid,
    name: ms.name,
    color: ms.color,
    company_count: sComps.length,
    job_count: sJobs.length,
    local_tech_roles_est: sumTechRoles(sComps),
    avg_salary_usd: roundedMean(sJobs.map((j) => j.annual_mid_usd)),
    top_skills: topSkillCounts(countJobSkills(sJobs), skillMeta, 6),
    companies: sComps
  };
}

// ---------------------------------------------------------------------------
// KPIs
// ---------------------------------------------------------------------------

/**
 * @param {Job[]} jobs
 * @returns {number}  distinct raw tech-stack tags across all jobs
 */
function countRawTags(jobs) {
  const tags = jobs.flatMap((j) =>
    (j.tech_stack_tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
  );
  return new Set(tags).size;
}

/**
 * @param {Company[]} companies
 * @param {Job[]} jobs
 * @param {number} skillCount
 * @returns {import("./types.js").Kpis}
 */
export function buildKpis(companies, jobs, skillCount) {
  const mids = present(jobs.map((j) => j.annual_mid_usd)).sort((a, b) => a - b);
  const watchlist = companies.filter((c) => c.is_watchlist_only).length;
  return {
    total_companies: companies.length,
    active_companies: companies.length - watchlist,
    watchlist_companies: watchlist,
    total_jobs: jobs.length,
    jobs_with_salary: mids.length,
    local_tech_roles_est: sumTechRoles(companies),
    total_company_open_roles: companies.reduce((s, c) => s + (c.total_company_open_roles_2026 || 0), 0),
    median_salary_usd: mids.length ? Math.round(mids[Math.floor(mids.length / 2)]) : 0,
    mean_salary_usd: roundedMean(mids) ?? 0,
    min_salary_usd: Math.round(Math.min(...present(jobs.map((j) => j.annual_min_usd)))),
    max_salary_usd: Math.round(Math.max(...present(jobs.map((j) => j.annual_max_usd)))),
    total_canonical_skills: skillCount,
    raw_tag_count: countRawTags(jobs),
    work_modes: countWorkModes(jobs)
  };
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

/**
 * Join the raw tables into the dataset the views render. Mutates the company and job rows in `t`.
 * @param {Tables} t
 * @returns {Dataset}
 */
export function buildDataset(t) {
  const skillMeta = buildSkillMeta(t.canonicalSkills);

  classifyCompanies(t.companies, t.companyEnrichment);
  const companies = /** @type {Company[]} */ (t.companies);
  const companyByName = new Map(companies.map((c) => [c.company_name, c]));

  const skillsByJob = groupSkillsByJob(t.jobSkillMap, skillMeta);
  attachJobs(t.jobs, companyByName, skillsByJob, true);
  attachJobs(t.closedJobs, companyByName, skillsByJob, false);
  const jobs = /** @type {Job[]} */ (t.jobs);
  finishCompanies(companies, groupSkillsByCompany(t.companySkillMap, skillMeta));

  const skills = buildSkills(collectSkillStats(t.canonicalSkills, t.companySkillMap, jobs), skillMeta, companyByName);
  const sectors = t.macroSectors
    .map((ms) => buildSector(ms, companies, jobs, skillMeta))
    .sort((a, b) => b.local_tech_roles_est - a.local_tech_roles_est || b.job_count - a.job_count);

  return {
    kpis: buildKpis(companies, jobs, skills.length),
    skill_categories: buildSkillCategories(t.skillCategories),
    skills,
    companies,
    jobs,
    closed_jobs: /** @type {Job[]} */ (t.closedJobs),
    corridors: t.corridorGroups.map((cg) => buildCorridor(cg, companies, jobs, skillMeta)),
    sectors,
    benchmarks: t.benchmarks,
    views: {
      salary_by_classification: t.salaryByClassification,
      corridor_workmode_matrix: t.corridorWorkmodeMatrix,
      company_leaderboard: t.companyLeaderboard
    },
    curated_queries: t.curatedQueries.map((q) => ({
      id: q.query_id,
      title: q.title,
      category: q.category,
      description: q.description,
      sql: q.sql_text
    }))
  };
}
