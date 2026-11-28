import { test, before } from "node:test";
import assert from "node:assert/strict";
import { buildDataset, buildKpis, hydrate, readTables } from "../../docs/js/hydrate.js";
import { queryObjects } from "../../docs/js/db.js";
import { openBuiltDb } from "./helpers.js";

/** @type {import("sql.js").Database} */
let db;
/** @type {import("../../docs/js/types.js").Dataset} */
let data;

before(async () => {
  db = await openBuiltDb();
  data = hydrate(db);
});

/** @param {string} sql */
const scalar = (sql) => Object.values(queryObjects(db, sql)[0])[0];

test("loads every company and only active jobs", () => {
  assert.equal(data.companies.length, scalar("SELECT COUNT(*) FROM companies"));
  assert.equal(data.jobs.length, scalar("SELECT COUNT(*) FROM v_jobs_enriched WHERE is_active = 1"));
  assert.ok(data.jobs.length < scalar("SELECT COUNT(*) FROM job_postings"), "fixture should include closed jobs");
});

test("closed jobs are loaded separately and never counted", () => {
  assert.equal(data.closed_jobs.length, scalar("SELECT COUNT(*) FROM v_jobs_enriched WHERE is_active = 0"));
  assert.ok(data.closed_jobs.length > 0, "fixture should include closed jobs");
  const closedIds = new Set(data.closed_jobs.map((j) => j.job_id));
  assert.ok(data.closed_jobs.every((j) => j.is_active === 0 && Array.isArray(j.skill_ids) && j.corridor_group_id));
  assert.ok(data.companies.every((c) => c.jobs.every((j) => !closedIds.has(j.job_id))));
  assert.ok(data.skills.every((s) => s.job_ids.every((id) => !closedIds.has(id))));
});

test("each job carries its company's classification and its canonical skills", () => {
  const byName = new Map(data.companies.map((c) => [c.company_name, c]));
  for (const j of data.jobs) {
    const c = byName.get(j.company_name);
    assert.ok(c, `job ${j.job_id} has a company`);
    assert.equal(j.corridor_group_id, c.corridor_group_id);
    assert.equal(j.macro_sector_id, c.macro_sector_id);
    assert.deepEqual(j.skill_ids, j.canonical_skills.map((s) => s.id));
    assert.ok(c.jobs.includes(j));
  }
});

test("company roll-ups agree with their jobs", () => {
  for (const c of data.companies) {
    assert.equal(c.cataloged_jobs_count, c.jobs.length);
    assert.deepEqual(c.skill_ids, c.skills.map((s) => s.id));
    const counts = c.skills.map((s) => s.job_count);
    assert.deepEqual(counts, [...counts].sort((a, b) => b - a), `${c.company_name} skills sorted by demand`);
  }
});

test("skill stats count active jobs and are sorted by demand", () => {
  assert.equal(data.skills.length, scalar("SELECT COUNT(*) FROM canonical_skills"));
  for (const s of data.skills) {
    const jobs = data.jobs.filter((j) => j.skill_ids.includes(s.id));
    assert.equal(s.job_count, jobs.length, s.id);
    assert.ok(s.total_company_count >= s.active_company_count);
    assert.ok(s.co_occurring_skills.length <= 8);
  }
  const counts = data.skills.map((s) => s.job_count);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
});

test("corridors and sectors partition the companies and jobs", () => {
  const sum = (/** @type {number[]} */ xs) => xs.reduce((a, b) => a + b, 0);
  assert.equal(sum(data.corridors.map((c) => c.company_count)), data.companies.length);
  assert.equal(sum(data.corridors.map((c) => c.job_count)), data.jobs.length);
  assert.equal(sum(data.sectors.map((s) => s.company_count)), data.companies.length);
  assert.equal(sum(data.sectors.map((s) => s.job_count)), data.jobs.length);
  for (const c of data.corridors) {
    assert.equal(sum(Object.values(c.work_modes)), c.job_count);
    assert.ok(c.top_employers.length <= 8 && c.top_skills.length <= 8);
  }
});

test("KPIs summarize the loaded data", () => {
  const k = data.kpis;
  assert.equal(k.total_companies, data.companies.length);
  assert.equal(k.active_companies + k.watchlist_companies, k.total_companies);
  assert.equal(k.total_jobs, data.jobs.length);
  assert.equal(k.total_canonical_skills, data.skills.length);
  assert.ok(k.min_salary_usd <= k.median_salary_usd && k.median_salary_usd <= k.max_salary_usd);
  assert.ok(k.raw_tag_count > k.total_canonical_skills);
});

test("curated queries and views come through in order", () => {
  assert.deepEqual(
    data.curated_queries.map((q) => q.id),
    queryObjects(db, "SELECT query_id FROM curated_sql_queries ORDER BY sort_order").map((r) => r.query_id)
  );
  assert.ok(data.views.salary_by_classification.length > 0);
  assert.ok(Object.keys(data.skill_categories).length > 0);
});

test("companies without enrichment fall back to defaults; unknown skill ids are ignored", () => {
  const t = readTables(db);
  const victim = t.companies[0];
  t.companyEnrichment = t.companyEnrichment.filter((r) => r.company_id !== victim.company_id);
  t.jobSkillMap.push({ job_id: t.jobs[0].job_id, skill_id: "no_such_skill" });
  t.companySkillMap.push({ company_id: victim.company_id, skill_id: "no_such_skill", company_name: victim.company_name });
  const d = buildDataset(t);
  const c = /** @type {import("../../docs/js/types.js").Company} */ (d.companies.find((x) => x.company_id === victim.company_id));
  assert.equal(c.corridor_group_id, "east_memphis");
  assert.equal(c.macro_sector_id, "consulting_telecom_services");
  assert.equal(c.corridor_short_name, victim.sub_market_corridor);
  assert.ok(!c.skill_ids.includes("no_such_skill"));
  assert.ok(!d.jobs[0].skill_ids.includes("no_such_skill"));
});

test("jobs whose company is missing keep their skills but get no classification", () => {
  const t = readTables(db);
  t.jobs[0].company_name = "Nobody Inc.";
  const d = buildDataset(t);
  assert.equal(d.jobs[0].corridor_group_id, undefined);
  assert.ok(Array.isArray(d.jobs[0].skill_ids));
});

test("buildKpis handles no salaries", () => {
  const k = buildKpis([], [], 0);
  assert.equal(k.median_salary_usd, 0);
  assert.equal(k.mean_salary_usd, 0);
  assert.equal(k.jobs_with_salary, 0);
});
