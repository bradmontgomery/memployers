/**
 * Skills tab, bottom: one quiet card per skill.
 */
import { DATA } from "../state.js";
import { byId, field } from "../dom.js";
import { escHtml, fmtShortK } from "../format.js";
import { catalogSkills } from "../logic.js";
import { cardTitle, categoryDot, plural } from "./html.js";
import { bindModalTriggers } from "./modals.js";

/**
 * @param {import("../types.js").Skill} sk
 * @returns {string}
 */
function skillCard(sk) {
  const pay = sk.avg_salary_usd ? `avg ${fmtShortK(sk.avg_salary_usd)}` : "pay not listed";
  const employers = sk.companies.slice(0, 3).map((c) => c.company_name);
  const more = sk.companies.length > 3 ? ` +${sk.companies.length - 3}` : "";
  const paired = sk.co_occurring_skills.slice(0, 3).map((co) => co.skill_name);
  return `
    <article class="entity-card">
      ${cardTitle(sk.name, "skill", sk.id)}
      <div class="card-meta">${categoryDot(sk.category)} ${escHtml(sk.category)}</div>
      <p class="card-note">${employers.length ? `${escHtml(employers.join(", "))}${more}` : "No employers yet"}</p>
      ${paired.length ? `<p class="card-meta">Often paired with ${escHtml(paired.join(", "))}</p>` : ""}
      <div class="card-foot">
        <span>${plural(sk.job_count, "open role")} · ${plural(sk.total_company_count, "employer")}</span>
        <span class="pay">${pay}</span>
      </div>
    </article>`;
}

export function renderSkillsCatalog() {
  const container = byId("skills-catalog-grid");
  const list = catalogSkills(DATA.skills, field("catalog-skill-category").value, field("catalog-skill-sort").value);
  container.innerHTML = list.map(skillCard).join("");
  bindModalTriggers(container);
}
