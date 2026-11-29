/**
 * Header: tab counts, KPI ribbon, and the filter dropdown options (with counts) for every tab.
 */
import { DATA } from "../state.js";
import { byId } from "../dom.js";
import { escHtml, fmtCurrency } from "../format.js";
import { countBy } from "../logic.js";

/** Fill the tab counts and the one-sentence summary that leads the page. */
export function renderKpiRibbon() {
  const k = DATA.kpis;
  byId("nav-count-skills").textContent = String(k.total_canonical_skills);
  byId("nav-count-companies").textContent = String(k.total_companies);
  byId("nav-count-jobs").textContent = String(k.total_jobs);
  byId("catalog-skill-count").textContent = String(k.total_canonical_skills);
  byId("benchmark-count").textContent = String(DATA.benchmarks.length);
  byId("curated-count").textContent = String(DATA.curated_queries.length);

  const onsitePct = Math.round((k.work_modes["On-site"] / Math.max(1, k.total_jobs)) * 100);
  byId("kpi-ribbon").innerHTML = `
    <p class="summary-line">
      <b>${k.total_jobs.toLocaleString()} open IT roles</b> at <b>${k.total_companies} Greater Memphis employers</b>,
      across ${k.total_canonical_skills} skills. Advertised pay has a median of <b>${fmtCurrency(k.median_salary_usd)}</b>
      (${k.jobs_with_salary} postings list pay), and ${onsitePct}% of roles are on-site.
    </p>`;
}

/**
 * @param {string} selectId
 * @param {string} value
 * @param {number} count
 */
function appendCount(selectId, value, count) {
  const opt = document.querySelector(`#${selectId} option[value="${value}"]`);
  if (opt) opt.textContent += ` (${count})`;
}

/**
 * @param {string} selectId
 * @param {import("../types.js").Job[]} items
 * @param {"role_classification" | "work_mode"} key
 */
function appendCountedOptions(selectId, items, key) {
  const el = byId(selectId);
  countBy(items, (it) => it[key]).forEach(([val, n]) => {
    el.insertAdjacentHTML("beforeend", `<option value="${escHtml(val)}">${escHtml(val)} (${n})</option>`);
  });
}

/** Add data-driven options (with counts) to every filter dropdown. */
export function populateFilterDropdowns() {
  const k = DATA.kpis;
  appendCount("comp-filter-status", "ALL", k.total_companies);
  appendCount("comp-filter-status", "ACTIVE", k.active_companies);
  appendCount("comp-filter-status", "WATCHLIST", k.watchlist_companies);
  appendCount("job-filter-skill", "ALL", k.total_canonical_skills);
  appendCountedOptions("job-filter-class", DATA.jobs, "role_classification");
  appendCountedOptions("job-filter-workmode", DATA.jobs, "work_mode");

  const catNames = Object.keys(DATA.skill_categories);
  const netCatEl = byId("network-category-filter");
  const catSkillEl = byId("catalog-skill-category");
  catNames.forEach((cat) => {
    netCatEl.insertAdjacentHTML("beforeend", `<option value="${escHtml(cat)}">${escHtml(cat)}</option>`);
    catSkillEl.insertAdjacentHTML("beforeend", `<option value="${escHtml(cat)}">${escHtml(cat)}</option>`);
  });

  const compSectorEl = byId("comp-filter-sector");
  DATA.sectors.forEach((s) => {
    compSectorEl.insertAdjacentHTML(
      "beforeend",
      `<option value="${escHtml(s.id)}">${escHtml(s.name)} (${s.company_count})</option>`
    );
  });

  const compCorrEl = byId("comp-filter-corridor");
  const jobCorrEl = byId("job-filter-corridor");
  DATA.corridors.forEach((c) => {
    compCorrEl.insertAdjacentHTML(
      "beforeend",
      `<option value="${escHtml(c.id)}">${escHtml(c.short_name)} (${c.company_count} co)</option>`
    );
    jobCorrEl.insertAdjacentHTML(
      "beforeend",
      `<option value="${escHtml(c.id)}">${escHtml(c.short_name)} (${c.job_count} roles)</option>`
    );
  });

  const compSkillEl = byId("comp-filter-skill");
  const jobSkillEl = byId("job-filter-skill");
  DATA.skills.forEach((sk) => {
    compSkillEl.insertAdjacentHTML(
      "beforeend",
      `<option value="${escHtml(sk.id)}">${escHtml(sk.name)} (${sk.total_company_count} employers)</option>`
    );
    jobSkillEl.insertAdjacentHTML(
      "beforeend",
      `<option value="${escHtml(sk.id)}">${escHtml(sk.name)} (${sk.job_count} roles)</option>`
    );
  });
}
