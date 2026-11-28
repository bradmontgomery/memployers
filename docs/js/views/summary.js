/**
 * Header: tab counts, KPI ribbon, and the filter dropdown options (with counts) for every tab.
 */
import { DATA } from "../state.js";
import { byId } from "../dom.js";
import { escHtml, fmtCurrency, fmtShortK } from "../format.js";
import { countBy } from "../logic.js";

/** Fill the tab counts and the KPI ribbon. */
export function renderKpiRibbon() {
  const k = DATA.kpis;
  byId("nav-count-skills").textContent = String(k.total_canonical_skills);
  byId("nav-count-companies").textContent = String(k.total_companies);
  byId("nav-count-jobs").textContent = String(k.total_jobs);
  byId("catalog-skill-count").textContent = String(k.total_canonical_skills);
  byId("benchmark-count").textContent = String(DATA.benchmarks.length);
  byId("curated-count").textContent = String(DATA.curated_queries.length);

  const cards = [
    {
      label: "Memphis IT Employers",
      value: k.total_companies,
      sub: `${k.active_companies} Active + ${k.watchlist_companies} Watchlist/Startups`,
      accent: "#6366f1"
    },
    {
      label: "Verified 2026 IT Postings",
      value: k.total_jobs,
      sub: `~${k.local_tech_roles_est} Est. Local Tech Roles (${k.total_company_open_roles.toLocaleString()} Total Open)`,
      accent: "#06b6d4"
    },
    {
      label: "Canonical Tech Skills",
      value: k.total_canonical_skills,
      sub: `Normalized across ${Object.keys(DATA.skill_categories).length} domains & ${k.raw_tag_count} raw stack tags`,
      accent: "#ec4899"
    },
    {
      label: "Advertised IT Salary Median",
      value: fmtCurrency(k.median_salary_usd),
      sub: `Mean ${fmtCurrency(k.mean_salary_usd)} (${fmtShortK(k.min_salary_usd)} – ${fmtShortK(k.max_salary_usd)} range)`,
      accent: "#10b981"
    },
    {
      label: "Work-Mode Split",
      value: `${Math.round((k.work_modes["On-site"] / k.total_jobs) * 100)}% On-site`,
      sub: `${k.work_modes["On-site"]} On-site · ${k.work_modes["Hybrid"]} Hybrid · ${k.work_modes["Remote"]} Remote`,
      accent: "#f59e0b"
    }
  ];

  byId("kpi-ribbon").innerHTML = cards
    .map(
      (c) => `
    <div class="kpi-card" style="--kpi-accent: ${c.accent}">
      <div class="kpi-label">${escHtml(c.label)}</div>
      <div class="kpi-value">${escHtml(c.value)}</div>
      <div class="kpi-sub">${escHtml(c.sub)}</div>
    </div>`
    )
    .join("");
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
