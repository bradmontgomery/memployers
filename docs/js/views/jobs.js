/**
 * Tab 5: jobs explorer (cards or table), SQLite-backed text search, and CSV export.
 */
import { DATA, STATE, WASM_DB } from "../state.js";
import { byId, downloadText, field } from "../dom.js";
import { csvText, escHtml, fmtCurrency, present, roundedMean } from "../format.js";
import { searchJobIds } from "../db.js";
import { ALL, JOB_CSV_COLUMNS, filterJobs, jobCsvRows } from "../logic.js";
import { payBadge, skillBadge, workModeBadge } from "./html.js";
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

/** @returns {Job[]} the jobs matching the current filters, in the chosen order */
export function getFilteredJobs() {
  return filterJobs(DATA.jobs, {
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
function jobCard(j) {
  return `
          <div class="entity-card open-job-modal" data-job="${j.job_id}" style="cursor:pointer;">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
                <span class="badge" style="background:var(--bg-elevated);color:var(--text-secondary);">${escHtml(j.role_classification)}</span>
                <div style="display:flex;gap:5px;align-items:center;">
                  ${payBadge(j.raw_compensation)}
                  ${workModeBadge(j.work_mode)}
                </div>
              </div>
              <div class="entity-card-title" style="margin-bottom:4px;">${escHtml(j.job_title)}</div>
              <div style="font-size:13px;font-weight:700;color:var(--accent-secondary);margin-bottom:6px;">
                ${escHtml(j.company_name)}
                <span style="color:var(--text-muted);font-weight:400;font-size:12px;"> · ${escHtml(j.city)}, ${escHtml(j.state)}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px;">
                Seniority: <b>${escHtml(j.seniority_level)}</b>
                ${j.residency_or_radius_rule ? ` · Policy: <span>${escHtml(j.residency_or_radius_rule)}</span>` : ""}
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);background:var(--bg-input);padding:7px 9px;border-radius:6px;margin-bottom:8px;">
                <b>Raw Stack:</b> ${escHtml(j.tech_stack_tags)}
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;border-top:1px solid var(--border-color);padding-top:8px;">
              ${j.canonical_skills.map((sk) => skillBadge(sk)).join("")}
            </div>
          </div>`;
}

/**
 * @param {Job} j
 * @returns {string}
 */
function jobRow(j) {
  return `
              <tr class="open-job-modal" data-job="${j.job_id}" style="cursor:pointer;">
                <td>${j.job_id}</td>
                <td style="font-weight:700;color:var(--text-primary);">${escHtml(j.company_name)}</td>
                <td style="font-weight:600;color:var(--accent-secondary);">${escHtml(j.job_title)}</td>
                <td>${escHtml(j.role_classification)}</td>
                <td>${escHtml(j.seniority_level)}</td>
                <td>${workModeBadge(j.work_mode)}</td>
                <td>${escHtml(j.city)}, ${escHtml(j.state)}</td>
                <td style="font-family:var(--font-mono);color:#10b981;font-weight:600;">${escHtml(j.raw_compensation || "—")}</td>
                <td>
                  <div style="display:flex;flex-wrap:wrap;gap:3px;">
                    ${j.canonical_skills.map((sk) => skillBadge(sk, "", { fill: "20" })).join("")}
                  </div>
                </td>
                <td><a href="${escHtml(j.source_url)}" target="_blank" rel="noopener" onclick="event.stopPropagation();">Posting ↗</a></td>
              </tr>`;
}

/**
 * @param {Job[]} list
 * @returns {string}
 */
function jobsTable(list) {
  return `
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Company</th>
              <th>Job Title</th>
              <th>Classification</th>
              <th>Seniority</th>
              <th>Work Mode</th>
              <th>Location</th>
              <th>Advertised Pay</th>
              <th>Canonical Skills</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(jobRow).join("")}
          </tbody>
        </table>
      </div>
    `;
}

export function renderJobsExplorer() {
  const list = getFilteredJobs();
  const withPay = present(list.map((j) => j.annual_mid_usd));
  const avgPay = roundedMean(withPay);

  byId("job-results-summary").innerHTML = `
    Showing <b>${list.length}</b> of ${DATA.jobs.length} Verified 2026 IT Job Postings
    ${avgPay ? ` · Avg Advertised Midpoint: <b style="color:#10b981;">${fmtCurrency(avgPay)}</b> (${withPay.length} w/ pay)` : ""}
  `;

  const container = byId("jobs-results-container");
  container.innerHTML =
    STATE.jobViewMode === "cards" ? `\n      <div class="cards-grid">\n        ${list.map(jobCard).join("")}\n      </div>\n    ` : jobsTable(list);
  bindModalTriggers(container);
}
