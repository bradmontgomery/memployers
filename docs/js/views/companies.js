/**
 * Tab 4: employer directory with filters.
 */
import { DATA } from "../state.js";
import { byId, field } from "../dom.js";
import { escHtml, fmtShortK } from "../format.js";
import { ALL, filterCompanies } from "../logic.js";
import { skillBadge } from "./html.js";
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
 * @param {import("../types.js").Company} c
 * @returns {string}
 */
function companyCard(c) {
  const roleBadge = c.is_watchlist_only
    ? `<span class="badge badge-watchlist">Watchlist / Startup</span>`
    : `<span class="badge badge-salary">${c.cataloged_jobs_count} IT Role${c.cataloged_jobs_count !== 1 ? "s" : ""}</span>`;
  return `
    <div class="entity-card open-company-modal" data-comp="${escHtml(c.company_name)}" style="cursor:pointer;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
          <div>
            <div class="entity-card-title">${escHtml(c.company_name)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);">${escHtml(c.sector)}</div>
          </div>
          ${roleBadge}
        </div>

        <div class="entity-card-meta" style="margin-bottom:8px;">
          <span>📍 ${escHtml(c.sub_market_corridor)}</span>
          ${c.ats_platform ? `<span>· 🗂️ ${escHtml(c.ats_platform)}</span>` : ""}
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:var(--bg-input);padding:8px;border-radius:8px;margin-bottom:10px;text-align:center;font-size:11.5px;">
          <div>
            <div style="font-weight:800;color:var(--text-primary);">${c.local_tech_roles_est || "—"}</div>
            <div style="font-size:10px;color:var(--text-muted);">Est. Tech Roles</div>
          </div>
          <div>
            <div style="font-weight:800;color:var(--accent-secondary);">${c.total_company_open_roles_2026 || "—"}</div>
            <div style="font-size:10px;color:var(--text-muted);">Total 2026 Open</div>
          </div>
          <div>
            <div style="font-weight:800;color:#10b981;">${fmtShortK(c.avg_mid_usd)}</div>
            <div style="font-size:10px;color:var(--text-muted);">Avg Mid Pay</div>
          </div>
        </div>

        <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;line-height:1.45;">
          ${escHtml(c.notes || "")}
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:4px;border-top:1px solid var(--border-color);padding-top:8px;">
        ${c.skills.slice(0, 6).map((sk) => skillBadge(sk)).join("")}
        ${c.skills.length > 6 ? `<span class="badge" style="background:var(--bg-elevated);color:var(--text-muted);">+${c.skills.length - 6} more</span>` : ""}
      </div>
    </div>`;
}

export function renderCompaniesDirectory() {
  const list = filterCompanies(DATA.companies, readCompanyFilters());

  byId("comp-results-summary").textContent = `Showing ${list.length} of ${DATA.companies.length} Greater Memphis Employers`;

  const grid = byId("companies-grid");
  grid.innerHTML = list.map(companyCard).join("");

  bindModalTriggers(grid);
}
