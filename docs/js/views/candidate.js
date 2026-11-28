/**
 * Skills tab, top: the skill picker (the page's hero), match results and upskill suggestions.
 */
import { DATA, STATE } from "../state.js";
import { byId, data, onClickAll } from "../dom.js";
import { escHtml, fmtCurrency } from "../format.js";
import { candidateMatch, extractSkillIds, toggle } from "../logic.js";
import { cardTitle, categoryDot, payBadge, plural, skillChip, tag, workModeBadge } from "./html.js";
import { bindModalTriggers } from "./modals.js";

/** @typedef {import("../types.js").Skill} Skill */

/** Re-render the picker and the results after the selection changes. */
export function refreshCandidate() {
  renderCandidateSkillSelector();
  renderCandidateMatchResults();
}

/** @param {string[]} ids */
export function selectCandidateSkills(ids) {
  STATE.selectedCandidateSkills = new Set(ids);
  refreshCandidate();
}

/** @param {string} text  pasted résumé or keywords */
export function addSkillsFromText(text) {
  extractSkillIds(text, DATA.skills).forEach((id) => STATE.selectedCandidateSkills.add(id));
  refreshCandidate();
}

/**
 * @param {Skill} sk
 * @returns {string}
 */
function pickerChip(sk) {
  const isSel = STATE.selectedCandidateSkills.has(sk.id);
  return `<button type="button" class="skill-chip candidate-chip ${isSel ? "selected" : ""}" data-id="${escHtml(sk.id)}" aria-pressed="${isSel}" title="${plural(sk.job_count, "open role")} at ${plural(sk.total_company_count, "employer")}">${escHtml(sk.name)} <span class="n">${sk.total_company_count}</span></button>`;
}

/**
 * @param {string} catName
 * @param {Skill[]} skills
 * @returns {string}
 */
function categoryGroup(catName, skills) {
  return `
    <div class="picker-group">
      <h3>${categoryDot(catName)}${escHtml(catName)} <span class="count">${skills.length}</span></h3>
      <div class="pill-group">${skills.map(pickerChip).join("")}</div>
    </div>`;
}

export function renderCandidateSkillSelector() {
  const container = byId("candidate-skill-selector");
  container.innerHTML = Object.keys(DATA.skill_categories)
    .map((cat) => categoryGroup(cat, DATA.skills.filter((sk) => sk.category === cat)))
    .join("");
  onClickAll(container, ".candidate-chip", (btn) => {
    toggle(STATE.selectedCandidateSkills, data(btn, "id"));
    refreshCandidate();
    /** @type {HTMLElement | null} */ (container.querySelector(`[data-id="${data(btn, "id")}"]`))?.focus();
  });
}

/**
 * @param {import("../logic.js").CompanyMatch} mc
 * @returns {string}
 */
function matchCompanyCard(mc) {
  const c = mc.company;
  const roles = mc.matchingJobsCount > 0 ? `${plural(mc.matchingJobsCount, "matching role")}` : "No open matching roles";
  return `
    <article class="entity-card">
      <div class="card-head">
        ${cardTitle(c.company_name, "company", c.company_name)}
        ${c.is_watchlist_only ? tag("Watchlist") : ""}
      </div>
      <div class="card-meta">${escHtml(c.macro_sector_name)} · ${escHtml(c.corridor_short_name)}</div>
      <div class="chips">
        ${mc.matchedSkills.map((s) => skillChip(s, "hit")).join("")}
        ${mc.missingSkills.slice(0, 2).map((s) => skillChip(s, "gap")).join("")}
      </div>
      <div class="card-foot"><span>${roles}</span></div>
    </article>`;
}

/**
 * @param {import("../logic.js").JobMatch} mj
 * @returns {string}
 */
function matchJobCard(mj) {
  const j = mj.job;
  return `
    <article class="entity-card">
      ${cardTitle(j.job_title, "job", j.job_id)}
      <div class="card-meta">${escHtml(j.company_name)} · ${escHtml(j.city)}, ${escHtml(j.state)}</div>
      <div class="chips">
        ${mj.hitSkills.map((s) => skillChip(s, "hit")).join("")}
        ${mj.missingJobSkills.map((s) => skillChip(s, "gap")).join("")}
      </div>
      <div class="card-foot">${workModeBadge(j.work_mode)}${payBadge(j.raw_compensation)}</div>
    </article>`;
}

/**
 * @param {{skill: Skill, unlockedJobs: number}} u
 * @returns {string}
 */
function upskillButton(u) {
  return `<button type="button" class="chip add-upskill-btn" data-id="${escHtml(u.skill.id)}" title="Add ${escHtml(u.skill.name)} to your skills">${categoryDot(u.skill.category)}+ ${escHtml(u.skill.name)} <span class="muted">(+${u.unlockedJobs})</span></button>`;
}

const EMPTY_SELECTION = `<p class="empty-state">Pick a few skills above, or start from a profile, to see who's hiring for them.</p>`;

export function renderCandidateMatchResults() {
  const out = byId("candidate-match-results");
  if (STATE.selectedCandidateSkills.size === 0) {
    out.innerHTML = EMPTY_SELECTION;
    return;
  }
  const m = candidateMatch(DATA, STATE.selectedCandidateSkills);
  const pay = m.avgSalary ? ` Where pay is listed, those roles average ${fmtCurrency(m.avgSalary)}.` : "";

  out.innerHTML = `
    <div class="match-summary">
      <p class="match-headline">Your skills match ${plural(m.companies.length, "employer")} and ${plural(m.jobs.length, "open role")}.</p>
      <p class="match-sub">Highlighted chips are skills you have; dashed ones are gaps.${pay}</p>
      ${
        m.upskills.length
          ? `<div class="upskill-row"><span class="label">🚀 Learn next:</span>${m.upskills.map(upskillButton).join("")}</div>`
          : ""
      }
    </div>
    <div class="match-columns">
      <section>
        <h3 class="subhead">Employers <span class="muted">(top ${Math.min(12, m.companies.length)})</span></h3>
        <div class="match-list">${m.companies.slice(0, 12).map(matchCompanyCard).join("")}</div>
      </section>
      <section>
        <h3 class="subhead">Open roles <span class="muted">(top ${Math.min(12, m.jobs.length)} of ${m.jobs.length})</span></h3>
        <div class="match-list">${m.jobs.slice(0, 12).map(matchJobCard).join("")}</div>
      </section>
    </div>
  `;

  onClickAll(out, ".add-upskill-btn", (btn) => {
    STATE.selectedCandidateSkills.add(data(btn, "id"));
    refreshCandidate();
  });
  bindModalTriggers(out);
}
