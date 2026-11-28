/**
 * Tab 1D: the skills catalog cards.
 */
import { DATA } from "../state.js";
import { byId, data, field, onClickAll } from "../dom.js";
import { escHtml, fmtCurrency, fmtShortK } from "../format.js";
import { catalogSkills } from "../logic.js";
import { openSkillModal } from "./modals.js";

export function renderSkillsCatalog() {
  const container = byId("skills-catalog-grid");
  const catFilter = field("catalog-skill-category").value;
  const sortBy = field("catalog-skill-sort").value;

  const list = catalogSkills(DATA.skills, catFilter, sortBy);

  container.innerHTML = list
    .map(
      (sk) => `
    <div class="entity-card open-skill-modal" data-skill="${escHtml(sk.id)}" style="cursor:pointer;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
          <div>
            <span class="badge" style="background:${sk.bg};color:${sk.color};border:1px solid ${sk.color}44;margin-bottom:5px;">
              ${escHtml(sk.category)}
            </span>
            <div class="entity-card-title">${escHtml(sk.name)}</div>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <div style="font-size:18px;font-weight:800;color:${sk.color};">${sk.total_company_count} <span style="font-size:11px;font-weight:600;color:var(--text-muted);">employers</span></div>
            <div style="font-size:11.5px;color:var(--text-secondary);font-weight:600;">${sk.job_count} verified roles</div>
          </div>
        </div>

        <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
          Avg Midpoint Pay: <b style="color:var(--text-primary);">${fmtCurrency(sk.avg_salary_usd)}</b>
          ${sk.min_salary_usd ? `(${fmtShortK(sk.min_salary_usd)}–${fmtShortK(sk.max_salary_usd)})` : ""}
        </div>

        <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:8px;">
          <b>Top Hiring Companies:</b>
          ${sk.companies
            .slice(0, 5)
            .map((c) => escHtml(c.company_name))
            .join(", ")}${sk.companies.length > 5 ? ` +${sk.companies.length - 5} more` : ""}
        </div>
      </div>

      <div style="border-top:1px solid var(--border-color);padding-top:8px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;">
        <span style="font-size:10.5px;color:var(--text-muted);margin-right:4px;">Paired with:</span>
        ${sk.co_occurring_skills
          .slice(0, 3)
          .map(
            (co) =>
              `<span class="badge" style="background:var(--bg-elevated);color:var(--text-secondary);font-size:10.5px;">${escHtml(co.skill_name)} (${co.count})</span>`
          )
          .join("")}
      </div>
    </div>`
    )
    .join("");

  onClickAll(container, ".open-skill-modal", (el) => openSkillModal(data(el, "skill")));
}
