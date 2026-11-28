/**
 * Tab 5: jobs explorer (cards or table), SQLite-backed text search, and CSV export.
 */
import { DATA, STATE, WASM_DB } from "../state.js";
import { byId, downloadText, field } from "../dom.js";
import { csvText, escHtml, fmtCurrency, present, roundedMean } from "../format.js";
import { searchJobIds } from "../db.js";
import { ALL, JOB_CSV_COLUMNS, filterJobs, jobCsvRows } from "../logic.js";
import { cardTitle, chipList, payBadge, tag, workModeBadge } from "./html.js";
import { bindModalTriggers } from "./modals.js";

/** @typedef {import("../types.js").Job} Job */

const JOB_FILTER_DEFAULTS = {
  "job-filter-search": "",
  "job-filter-skill": ALL,
  "job-filter-class": ALL,
  "job-filter-workmode": ALL,
  "job-filter-corridor": ALL,
  "job-filter-salary": ALL,
  "job-filter-sort": "default"
};

/** @returns {boolean} whether "Show closed postings" is ticked */
function showClosed() {
  return /** @type {HTMLInputElement} */ (byId("job-filter-closed")).checked;
}

/** @returns {Job[]} the jobs matching the current filters, in the chosen order (closed ones only when asked) */
export function getFilteredJobs() {
  const pool = showClosed() ? DATA.jobs.concat(DATA.closed_jobs) : DATA.jobs;
  return filterJobs(pool, {
    query: field("job-filter-search").value || "",
    searchIds: STATE.wasmSearchJobIds,
    skill: field("job-filter-skill").value,
    roleClass: field("job-filter-class").value,
    workMode: field("job-filter-workmode").value,
    corridor: field("job-filter-corridor").value,
    salary: field("job-filter-salary").value,
    sortBy: field("job-filter-sort").value
  });
}

/**
 * Search jobs through SQLite and re-render. A blank query (or a failed search) clears it.
 * @param {string} query
 */
export function searchJobs(query) {
  try {
    STATE.wasmSearchJobIds = WASM_DB ? searchJobIds(WASM_DB, query || "") : null;
  } catch {
    STATE.wasmSearchJobIds = null;
  }
  renderJobsExplorer();
}

/** Wire the explorer's search, filters, reset, view toggle and CSV export. */
export function bindJobFilters() {
  byId("job-filter-search").addEventListener("input", (e) => searchJobs(/** @type {HTMLInputElement} */ (e.target).value));
  Object.keys(JOB_FILTER_DEFAULTS)
    .filter((id) => id !== "job-filter-search")
    .forEach((id) => byId(id).addEventListener("change", renderJobsExplorer));
  byId("job-filter-closed").addEventListener("change", renderJobsExplorer);
  byId("job-filter-reset").addEventListener("click", () => {
    Object.entries(JOB_FILTER_DEFAULTS).forEach(([id, value]) => (field(id).value = value));
    STATE.wasmSearchJobIds = null;
    renderJobsExplorer();
  });
  byId("view-jobs-cards-btn").addEventListener("click", () => setJobViewMode("cards"));
  byId("view-jobs-table-btn").addEventListener("click", () => setJobViewMode("table"));
  byId("export-jobs-csv-btn").addEventListener("click", () => {
    const csv = csvText(JOB_CSV_COLUMNS, jobCsvRows(getFilteredJobs()));
    downloadText("memphis_it_jobs_2026_filtered.csv", csv, "text/csv;charset=utf-8;");
  });
}

/** @param {"cards" | "table"} mode */
function setJobViewMode(mode) {
  STATE.jobViewMode = mode;
  renderJobsExplorer();
}

/**
 * @param {Job} j
 * @returns {string}
 */
function closedTag(j) {
  return j.is_active === 0 ? tag("Closed", "tag-closed") : "";
}

/**
 * Title, employer and place, role type and seniority, up to three skills, then work mode and pay.
 * @param {Job} j
 * @returns {string}
 */
function jobCard(j) {
  return `
    <article class="entity-card">
      <div class="card-head">${cardTitle(j.job_title, "job", j.job_id)}${closedTag(j)}</div>
      <div class="card-meta">${escHtml(j.company_name)} · ${escHtml(j.city)}, ${escHtml(j.state)}</div>
      <p class="card-note">${escHtml(j.role_classification)} · ${escHtml(j.seniority_level)}</p>
      ${chipList(j.canonical_skills, 3)}
      <div class="card-foot">${workModeBadge(j.work_mode)}${payBadge(j.raw_compensation) || "<span>Pay not listed</span>"}</div>
    </article>`;
}

/**
 * @param {Job} j
 * @returns {string}
 */
function jobRow(j) {
  return `
    <tr>
      <td><button type="button" class="btn-quiet btn open-job-modal" data-job="${j.job_id}">${escHtml(j.job_title)}</button> ${closedTag(j)}</td>
      <td>${escHtml(j.company_name)}</td>
      <td>${escHtml(j.role_classification)}</td>
      <td>${escHtml(j.seniority_level)}</td>
      <td>${escHtml(j.work_mode)}</td>
      <td>${escHtml(j.city)}, ${escHtml(j.state)}</td>
      <td>${j.raw_compensation ? escHtml(j.raw_compensation) : '<span class="null">not listed</span>'}</td>
      <td>${escHtml(j.canonical_skills.map((sk) => sk.name).join(", "))}</td>
      <td><a href="${escHtml(j.source_url)}" target="_blank" rel="noopener">Posting ↗</a></td>
    </tr>`;
}

/**
 * @param {Job[]} list
 * @returns {string}
 */
function jobsTable(list) {
  const heads = ["Job title", "Employer", "Role type", "Seniority", "Work mode", "Location", "Advertised pay", "Skills", "Source"];
  return `
    <div class="data-table-wrap">
      <table class="data-table">
        <thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
        <tbody>${list.map(jobRow).join("")}</tbody>
      </table>
    </div>`;
}

export function renderJobsExplorer() {
  const list = getFilteredJobs();
  const withPay = present(list.map((j) => j.annual_mid_usd));
  const avgPay = roundedMean(withPay);
  const total = DATA.jobs.length + (showClosed() ? DATA.closed_jobs.length : 0);
  const pay = avgPay ? ` Average advertised midpoint: <b>${fmtCurrency(avgPay)}</b> (${withPay.length} list pay).` : "";
  byId("job-results-summary").innerHTML = `Showing <b>${list.length}</b> of ${total} ${showClosed() ? "postings" : "open postings"}.${pay}`;

  const isCards = STATE.jobViewMode === "cards";
  byId("view-jobs-cards-btn").classList.toggle("active", isCards);
  byId("view-jobs-cards-btn").setAttribute("aria-pressed", String(isCards));
  byId("view-jobs-table-btn").classList.toggle("active", !isCards);
  byId("view-jobs-table-btn").setAttribute("aria-pressed", String(!isCards));

  const container = byId("jobs-results-container");
  container.innerHTML = isCards ? `<div class="cards-grid">${list.map(jobCard).join("")}</div>` : jobsTable(list);
  bindModalTriggers(container);
}
