import { test, before } from "node:test";
import assert from "node:assert/strict";
import {
  ALL,
  JOB_CSV_COLUMNS,
  candidateMatch,
  catalogSkills,
  chartColumn,
  countBy,
  extractSkillIds,
  filterCompanies,
  filterJobs,
  jobCsvRows,
  matchCompanies,
  matchJobs,
  toggle,
  toggleNode,
  upskillRecommendations,
  workModeShares
} from "../../docs/js/logic.js";
import { hydrate } from "../../docs/js/hydrate.js";
import { openBuiltDb } from "./helpers.js";

/** @typedef {import("../../docs/js/types.js").Dataset} Dataset */
/** @typedef {import("../../docs/js/types.js").Job} Job */

/** @type {Dataset} */
let data;
before(async () => {
  data = hydrate(await openBuiltDb());
});

/** @type {import("../../docs/js/logic.js").CompanyFilters} */
const NO_COMPANY_FILTERS = { query: "", status: ALL, sector: ALL, corridor: ALL, skill: ALL, sortBy: "none" };
/** @type {import("../../docs/js/logic.js").JobFilters} */
const NO_JOB_FILTERS = {
  query: "",
  searchIds: null,
  skill: ALL,
  roleClass: ALL,
  workMode: ALL,
  corridor: ALL,
  salary: ALL,
  sortBy: "default"
};

/**
 * @template T
 * @param {T[]} list
 * @param {(a: T, b: T) => number} cmp
 */
const isSorted = (list, cmp) => list.every((x, i) => i === 0 || cmp(list[i - 1], x) <= 0);

// ---------------------------------------------------------------------------
// Candidate matcher
// ---------------------------------------------------------------------------

test("matchCompanies keeps employers sharing a skill, best score first", () => {
  const selected = new Set(["python", "sql_databases"]);
  const matches = matchCompanies(data, selected);
  assert.ok(matches.length > 0);
  for (const m of matches) {
    assert.ok(m.matchedSkills.length > 0);
    assert.ok(m.matchedSkills.every((s) => selected.has(s.id) && m.company.skill_ids.includes(s.id)));
    assert.ok(m.missingSkills.every((s) => !selected.has(s.id)) && m.missingSkills.length <= 4);
    assert.ok(m.matchPct > 0 && m.matchPct <= 100);
    const bonus = m.company.is_watchlist_only ? 0 : 4;
    assert.equal(m.score, m.matchedSkills.length * 12 + m.matchingJobsCount * 5 + bonus);
  }
  assert.ok(isSorted(matches, (a, b) => b.score - a.score));
});

test("matchJobs ranks by skill hits, then coverage", () => {
  const selected = new Set(["python", "cloud_aws"]);
  const matches = matchJobs(data.jobs, selected);
  assert.ok(matches.length > 0);
  for (const m of matches) {
    assert.equal(m.hitSkills.length + m.missingJobSkills.length, m.job.canonical_skills.length);
  }
  assert.ok(isSorted(matches, (a, b) => b.hitSkills.length - a.hitSkills.length));
});

test("matchJobs breaks ties on pay", () => {
  const skill = { id: "s", name: "S", category: "c", color: "#000", bg: "#000", keywords: [] };
  /** @param {number} id @param {number | null} pay */
  const job = (id, pay) => /** @type {Job} */ (/** @type {unknown} */ ({ job_id: id, canonical_skills: [skill], annual_mid_usd: pay }));
  const out = matchJobs([job(1, null), job(2, 90000), job(3, 120000)], new Set(["s"]));
  assert.deepEqual(out.map((m) => m.job.job_id), [3, 2, 1]);
});

test("upskillRecommendations counts unowned skills across partly-matched jobs", () => {
  const selected = new Set(["python"]);
  const recs = upskillRecommendations(data, selected);
  assert.ok(recs.length > 0 && recs.length <= 6);
  const partly = data.jobs.filter((j) => j.skill_ids.includes("python"));
  for (const r of recs) {
    assert.ok(!selected.has(r.skill.id));
    assert.equal(r.unlockedJobs, partly.filter((j) => j.skill_ids.includes(r.skill.id)).length);
  }
  assert.ok(isSorted(recs, (a, b) => b.unlockedJobs - a.unlockedJobs));
});

test("upskillRecommendations skips ids with no skill record", () => {
  const tiny = /** @type {Dataset} */ (/** @type {unknown} */ ({
    skills: [],
    jobs: [{ skill_ids: ["a", "ghost"] }]
  }));
  assert.deepEqual(upskillRecommendations(tiny, new Set(["a"])), []);
});

test("candidateMatch bundles matches, upskills and average pay; empty selection matches nothing", () => {
  const res = candidateMatch(data, new Set(["python"]));
  assert.ok(res.companies.length && res.jobs.length && res.upskills.length);
  assert.equal(typeof res.avgSalary, "number");
  const none = candidateMatch(data, new Set());
  assert.deepEqual([none.companies, none.jobs, none.upskills, none.avgSalary], [[], [], [], null]);
});

test("extractSkillIds finds skills by name, keyword or name fragment", () => {
  const python = /** @type {import("../../docs/js/types.js").Skill} */ (data.skills.find((s) => s.id === "python"));
  assert.ok(extractSkillIds("Ten years of PYTHON and pandas", data.skills).includes("python"));
  assert.ok(extractSkillIds(python.keywords[0], data.skills).includes("python"));
  assert.deepEqual(extractSkillIds("   ", data.skills), []);
  const fragment = { ...python, id: "frag", name: "Alpha & Beta", keywords: /** @type {string[]} */ ([]) };
  const noKeywords = /** @type {any} */ ({ ...fragment, id: "nokw", keywords: undefined });
  assert.deepEqual(extractSkillIds("I know beta", [fragment, noKeywords]), ["frag", "nokw"]);
});

test("toggle adds then removes", () => {
  const s = new Set(["a"]);
  toggle(s, "b");
  toggle(s, "a");
  assert.deepEqual([...s], ["b"]);
});

test("toggleNode selects, switches and clears", () => {
  /** @type {import("../../docs/js/logic.js").NetworkNode} */
  const a = { type: "skill", id: "python" };
  /** @type {import("../../docs/js/logic.js").NetworkNode} */
  const b = { type: "company", id: "python" };
  assert.equal(toggleNode(null, a), a);
  assert.equal(toggleNode(a, b), b);
  assert.equal(toggleNode(a, { ...a }), null);
});

// ---------------------------------------------------------------------------
// Catalog, directory and explorer
// ---------------------------------------------------------------------------

test("catalogSkills filters by category and sorts", () => {
  const cat = data.skills[0].category;
  assert.ok(catalogSkills(data.skills, cat, "jobs").every((s) => s.category === cat));
  assert.equal(catalogSkills(data.skills, ALL, "jobs").length, data.skills.length);
  assert.ok(isSorted(catalogSkills(data.skills, ALL, "name"), (a, b) => a.name.localeCompare(b.name)));
  assert.ok(isSorted(catalogSkills(data.skills, ALL, "companies"), (a, b) => b.total_company_count - a.total_company_count));
  assert.ok(isSorted(catalogSkills(data.skills, ALL, "salary"), (a, b) => (b.avg_salary_usd || 0) - (a.avg_salary_usd || 0)));
  assert.deepEqual(catalogSkills(data.skills, ALL, "unknown"), data.skills);
});

test("filterCompanies applies each filter", () => {
  const all = filterCompanies(data.companies, NO_COMPANY_FILTERS);
  assert.deepEqual(all, data.companies);
  const active = filterCompanies(data.companies, { ...NO_COMPANY_FILTERS, status: "ACTIVE" });
  const watch = filterCompanies(data.companies, { ...NO_COMPANY_FILTERS, status: "WATCHLIST" });
  assert.equal(active.length + watch.length, data.companies.length);
  assert.ok(watch.length > 0 && watch.every((c) => c.is_watchlist_only));

  const c0 = data.companies[0];
  for (const [key, value, check] of /** @type {const} */ ([
    ["sector", c0.macro_sector_id, (/** @type {any} */ c) => c.macro_sector_id === c0.macro_sector_id],
    ["corridor", c0.corridor_group_id, (/** @type {any} */ c) => c.corridor_group_id === c0.corridor_group_id],
    ["skill", "python", (/** @type {any} */ c) => c.skill_ids.includes("python")]
  ])) {
    const out = filterCompanies(data.companies, { ...NO_COMPANY_FILTERS, [key]: value });
    assert.ok(out.length > 0 && out.every(check), key);
  }
  const byName = filterCompanies(data.companies, { ...NO_COMPANY_FILTERS, query: `  ${c0.company_name.toUpperCase()} ` });
  assert.ok(byName.includes(c0));
});

test("filterCompanies sorts by each option", () => {
  /** @param {string} sortBy */
  const sorted = (sortBy) => filterCompanies(data.companies, { ...NO_COMPANY_FILTERS, sortBy });
  assert.ok(isSorted(sorted("local_tech"), (a, b) => (b.local_tech_roles_est || 0) - (a.local_tech_roles_est || 0)));
  assert.ok(isSorted(sorted("cataloged"), (a, b) => b.cataloged_jobs_count - a.cataloged_jobs_count));
  assert.ok(
    isSorted(sorted("total_open"), (a, b) => (b.total_company_open_roles_2026 || 0) - (a.total_company_open_roles_2026 || 0))
  );
  assert.ok(isSorted(sorted("salary"), (a, b) => (b.avg_mid_usd || 0) - (a.avg_mid_usd || 0)));
  assert.ok(isSorted(sorted("name"), (a, b) => a.company_name.localeCompare(b.company_name)));
});

test("filterJobs applies each filter", () => {
  const j0 = data.jobs[0];
  assert.equal(filterJobs(data.jobs, NO_JOB_FILTERS).length, data.jobs.length);
  for (const [key, value, check] of /** @type {const} */ ([
    ["skill", "python", (/** @type {Job} */ j) => j.skill_ids.includes("python")],
    ["roleClass", j0.role_classification, (/** @type {Job} */ j) => j.role_classification === j0.role_classification],
    ["workMode", "Hybrid", (/** @type {Job} */ j) => j.work_mode === "Hybrid"],
    ["corridor", j0.corridor_group_id, (/** @type {Job} */ j) => j.corridor_group_id === j0.corridor_group_id],
    ["salary", "DISCLOSED", (/** @type {Job} */ j) => j.annual_mid_usd !== null],
    ["salary", "120000", (/** @type {Job} */ j) => /** @type {number} */ (j.annual_mid_usd) >= 120000]
  ])) {
    const out = filterJobs(data.jobs, { ...NO_JOB_FILTERS, [key]: value });
    assert.ok(out.length > 0 && out.length < data.jobs.length && out.every(check), `${key}=${value}`);
  }
});

test("filterJobs text search uses SQLite ids when given, else a substring match", () => {
  const local = filterJobs(data.jobs, { ...NO_JOB_FILTERS, query: data.jobs[0].job_title });
  assert.ok(local.includes(data.jobs[0]));
  const viaIds = filterJobs(data.jobs, { ...NO_JOB_FILTERS, query: "anything", searchIds: [data.jobs[1].job_id] });
  assert.deepEqual(viaIds, [data.jobs[1]]);
});

test("filterJobs sorts by each option; unknown falls back to job id", () => {
  /** @param {string} sortBy */
  const sorted = (sortBy) => filterJobs(data.jobs, { ...NO_JOB_FILTERS, sortBy });
  assert.ok(isSorted(sorted("salary_desc"), (a, b) => (b.annual_mid_usd || -1) - (a.annual_mid_usd || -1)));
  assert.ok(isSorted(sorted("company"), (a, b) => a.company_name.localeCompare(b.company_name)));
  assert.ok(isSorted(sorted("title"), (a, b) => a.job_title.localeCompare(b.job_title)));
  assert.ok(isSorted(sorted("bogus"), (a, b) => a.job_id - b.job_id));
});

test("jobCsvRows marks closed postings so a mixed export stays readable", () => {
  const rows = jobCsvRows([data.jobs[0], ...data.closed_jobs.slice(0, 1)]);
  const col = JOB_CSV_COLUMNS.indexOf("is_active");
  assert.ok(col >= 0);
  assert.equal(rows[0][col], 1);
  if (data.closed_jobs.length) assert.equal(rows[1][col], 0);
});

test("jobCsvRows follows JOB_CSV_COLUMNS", () => {
  const [row] = jobCsvRows([data.jobs[0]]);
  assert.equal(row.length, JOB_CSV_COLUMNS.length);
  assert.equal(row[0], data.jobs[0].job_id);
  assert.equal(row[JOB_CSV_COLUMNS.indexOf("source_url")], data.jobs[0].source_url);
});

// ---------------------------------------------------------------------------
// Small derived numbers
// ---------------------------------------------------------------------------

test("countBy counts and sorts most common first", () => {
  assert.deepEqual(countBy(["a", "b", "b", "c", "b", "a"], (x) => x), [
    ["b", 3],
    ["a", 2],
    ["c", 1]
  ]);
});

test("workModeShares sums to 100 and survives zero jobs", () => {
  assert.deepEqual(workModeShares({ "On-site": 1, Hybrid: 1, Remote: 1 }, 3), { onsite: 33, hybrid: 33, remote: 34 });
  assert.deepEqual(workModeShares({ "On-site": 0, Hybrid: 0, Remote: 0 }, 0), { onsite: 0, hybrid: 0, remote: 100 });
});

test("chartColumn picks the first numeric column after the label", () => {
  assert.equal(chartColumn({ columns: ["a", "b", "c"], rows: [["x", "y", 3], ["z", "w", 4]] }), 2);
  assert.equal(chartColumn({ columns: ["a", "b"], rows: [["x", "y"], ["z", "w"]] }), -1);
  assert.equal(chartColumn({ columns: ["a", "b"], rows: [["x", 1]] }), -1);
  assert.equal(chartColumn({ columns: ["a"], rows: [[1], [2]] }), -1);
});
