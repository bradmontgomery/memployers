/**
 * Tab 4: employer directory with filters.
 */
import { DATA } from "../state.js";
import { byId, field } from "../dom.js";
import { escHtml, fmtShortK } from "../format.js";
import { ALL, filterCompanies } from "../logic.js";
import { cardTitle, chipList, plural } from "./html.js";
import { bindModalTriggers } from "./modals.js";

/** @returns {import("../logic.js").CompanyFilters} */
function readCompanyFilters() {
  return {
    query: field("comp-filter-search").value || "",
    status: field("comp-filter-status").value,
    sector: field("comp-filter-sector").value,
    corridor: field("comp-filter-corridor").value,
    skill: field("comp-filter-skill").value,
    sortBy: field("comp-filter-sort").value
  };
}

const COMPANY_FILTER_DEFAULTS = {
  "comp-filter-search": "",
  "comp-filter-status": ALL,
  "comp-filter-sector": ALL,
  "comp-filter-corridor": ALL,
  "comp-filter-skill": ALL,
  "comp-filter-sort": "local_tech"
};

/** Wire the directory's filters, sort and reset button. */
export function bindCompanyFilters() {
  Object.keys(COMPANY_FILTER_DEFAULTS).forEach((id) => {
    const el = byId(id);
    el.addEventListener("input", renderCompaniesDirectory);
    el.addEventListener("change", renderCompaniesDirectory);
  });
  byId("comp-filter-reset").addEventListener("click", () => {
    Object.entries(COMPANY_FILTER_DEFAULTS).forEach(([id, value]) => (field(id).value = value));
    renderCompaniesDirectory();
  });
}

/**
 * Name, where and what, a two-line note, up to three skills, then roles and pay.
 * @param {import("../types.js").Company} c
 * @returns {string}
 */
function companyCard(c) {
  const roles = c.is_watchlist_only ? "Watchlist" : plural(c.cataloged_jobs_count, "open role");
  const pay = c.avg_mid_usd ? `avg ${fmtShortK(c.avg_mid_usd)}` : "";
  return `
    <article class="entity-card">
      ${cardTitle(c.company_name, "company", c.company_name)}
      <div class="card-meta">${escHtml(c.macro_sector_name)} · 📍 ${escHtml(c.corridor_short_name)}</div>
      ${c.notes ? `<p class="card-note">${escHtml(c.notes)}</p>` : ""}
      ${chipList([...c.skills].sort((a, b) => b.job_count - a.job_count), 3)}
      <div class="card-foot"><span>${roles}</span><span class="pay">${pay}</span></div>
    </article>`;
}

export function renderCompaniesDirectory() {
  const list = filterCompanies(DATA.companies, readCompanyFilters());

  byId("comp-results-summary").textContent = `Showing ${list.length} of ${DATA.companies.length} employers`;

  const grid = byId("companies-grid");
  grid.innerHTML = list.map(companyCard).join("");

  bindModalTriggers(grid);
}
