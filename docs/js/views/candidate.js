/**
 * Tab 1A: the candidate skill picker, match results and upskill suggestions.
 */
import { DATA, STATE } from "../state.js";
import { byId, data, onClickAll } from "../dom.js";
import { escHtml, fmtCurrency } from "../format.js";
import { candidateMatch, extractSkillIds, toggle } from "../logic.js";
import { mutedBadge, payBadge, skillBadge, workModeBadge } from "./html.js";
import { bindModalTriggers } from "./modals.js";

/** @typedef {import("../types.js").Skill} Skill */

const MATCH_ALPHA = { fill: "22", border: "55" };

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
function skillChip(sk) {
  const isSel = STATE.selectedCandidateSkills.has(sk.id);
  return `
                <button class="skill-chip candidate-chip ${isSel ? "selected" : ""}" data-id="${escHtml(sk.id)}" style="--chip-color:${sk.color}" title="${sk.job_count} verified roles · ${sk.total_company_count} companies">
                  <span class="skill-dot"></span>
                  <span>${escHtml(sk.name)}</span>
                  <span style="opacity:0.75;font-size:10.5px;">(${sk.total_company_count})</span>
                </button>`;
}

/**
 * @param {string} catName
 * @param {Skill[]} skills
 * @returns {string}
 */
function categoryGroup(catName, skills) {
  const catMeta = DATA.skill_categories[catName];
  return `
      <div style="background:var(--bg-input);border:1px solid var(--border-color);border-radius:10px;padding:10px 12px;">
        <div style="font-size:11.5px;font-weight:700;color:${catMeta.color};margin-bottom:8px;display:flex;justify-content:space-between;">
          <span>${escHtml(catName)}</span>
          <span style="color:var(--text-muted);font-weight:600;">${skills.length} skills</span>
        </div>
        <div class="pill-group">
          ${skills.map(skillChip).join("")}
        </div>
      </div>
    `;
}

export function renderCandidateSkillSelector() {
  const container = byId("candidate-skill-selector");
  container.innerHTML = Object.keys(DATA.skill_categories)
    .map((cat) => categoryGroup(cat, DATA.skills.filter((sk) => sk.category === cat)))
    .join("");
  onClickAll(container, ".candidate-chip", (btn) => {
    toggle(STATE.selectedCandidateSkills, data(btn, "id"));
    refreshCandidate();
  });
}

/**
 * @param {import("../logic.js").CompanyMatch} mc
 * @returns {string}
 */
function matchCompanyCard(mc) {
  const c = mc.company;
  const n = mc.matchedSkills.length;
  const roles = mc.matchingJobsCount > 0 ? `${mc.matchingJobsCount} active role(s)` : `${c.total_company_open_roles_2026 || 0} co openings`;
  return `
              <div class="entity-card open-company-modal" data-comp="${escHtml(c.company_name)}" style="padding:11px 14px;cursor:pointer;gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div>
                    <div style="font-weight:700;font-size:13.5px;color:var(--text-primary);">
                      ${escHtml(c.company_name)}
                      ${c.is_watchlist_only ? `<span class="badge badge-watchlist" style="margin-left:6px;">Watchlist</span>` : ""}
                    </div>
                    <div style="font-size:11.5px;color:var(--text-muted);">
                      ${escHtml(c.sector)} · ${escHtml(c.corridor_short_name)}
                    </div>
                  </div>
                  <div style="text-align:right;flex-shrink:0;">
                    <span class="badge badge-salary">${n} skill match${n > 1 ? "es" : ""}</span>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">
                      ${roles}
                    </div>
                  </div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:2px;">
                  ${mc.matchedSkills.map((s) => skillBadge(s, "✓ ", MATCH_ALPHA)).join("")}
                  ${mc.missingSkills
                    .slice(0, 2)
                    .map((s) => mutedBadge(`+ ${s.name}`, "font-weight:500;", `Also used by ${c.company_name}`))
                    .join("")}
                </div>
              </div>`;
}

/**
 * @param {import("../logic.js").JobMatch} mj
 * @returns {string}
 */
function matchJobCard(mj) {
  const j = mj.job;
  return `
              <div class="entity-card open-job-modal" data-job="${j.job_id}" style="padding:11px 14px;cursor:pointer;gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div>
                    <div style="font-weight:700;font-size:13.5px;color:var(--text-primary);">${escHtml(j.job_title)}</div>
                    <div style="font-size:12px;color:var(--accent-secondary);font-weight:600;">
                      ${escHtml(j.company_name)} · <span style="color:var(--text-muted);font-weight:400;">${escHtml(j.city)}, ${escHtml(j.state)}</span>
                    </div>
                  </div>
                  <div style="display:flex;gap:5px;align-items:center;flex-shrink:0;">
                    ${payBadge(j.raw_compensation)}
                    ${workModeBadge(j.work_mode)}
                  </div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:4px;">
                  ${mj.hitSkills.map((s) => skillBadge(s, "✓ ", MATCH_ALPHA)).join("")}
                  ${mj.missingJobSkills.map((s) => mutedBadge(`Gap: ${s.name}`)).join("")}
                </div>
              </div>`;
}

/**
 * @param {{skill: Skill, unlockedJobs: number}} u
 * @returns {string}
 */
function upskillButton(u) {
  return `
            <button class="btn btn-sm add-upskill-btn" data-id="${escHtml(u.skill.id)}" title="Click to add ${escHtml(u.skill.name)} to your toolkit">
              + ${escHtml(u.skill.name)} <span style="color:${u.skill.color};font-weight:700;">(+${u.unlockedJobs} roles)</span>
            </button>`;
}

const EMPTY_SELECTION = `
      <div style="padding:18px;border:1px dashed var(--border-strong);border-radius:10px;text-align:center;color:var(--text-muted);">
        Select one or more skills above (or choose a Quick Persona) to compute your personalized Memphis Employer &amp; Role Match Score.
      </div>`;

const LIST_HEADING = `font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:8px;`;
const LIST_BODY = `display:flex;flex-direction:column;gap:8px;max-height:380px;overflow-y:auto;padding-right:4px;`;

export function renderCandidateMatchResults() {
  const out = byId("candidate-match-results");
  if (STATE.selectedCandidateSkills.size === 0) {
    out.innerHTML = EMPTY_SELECTION;
    return;
  }
  const m = candidateMatch(DATA, STATE.selectedCandidateSkills);

  out.innerHTML = `
    <div style="background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.28);border-radius:12px;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
          <span style="font-size:15px;font-weight:800;color:var(--text-primary);">
            ✅ Your Stack Matches <span style="color:#38bdf8;">${m.companies.length} Memphis Employers</span> &amp; <span style="color:#10b981;">${m.jobs.length} Verified IT Roles</span>
          </span>
          <span style="margin-left:10px;font-size:12.5px;color:var(--text-secondary);">
            Avg Matched Role Compensation: <b>${fmtCurrency(m.avgSalary)}</b>
          </span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <span style="font-size:11.5px;color:var(--text-muted);font-weight:600;">🚀 High-ROI Upskill Next:</span>
          ${m.upskills.map(upskillButton).join("")}
        </div>
      </div>

      <div class="section-grid grid-2" style="margin-bottom:0;">
        <div>
          <div style="${LIST_HEADING}">
            Top Matching Memphis Employers (Click to Inspect Stack &amp; Portal)
          </div>
          <div style="${LIST_BODY}">
            ${m.companies.slice(0, 12).map(matchCompanyCard).join("")}
          </div>
        </div>

        <div>
          <div style="${LIST_HEADING}">
            Best-Fit Verified 2026 Job Postings (${m.jobs.length} Matched)
          </div>
          <div style="${LIST_BODY}">
            ${m.jobs.slice(0, 12).map(matchJobCard).join("")}
          </div>
        </div>
      </div>
    </div>
  `;

  onClickAll(out, ".add-upskill-btn", (btn) => {
    STATE.selectedCandidateSkills.add(data(btn, "id"));
    refreshCandidate();
  });
  bindModalTriggers(out);
}
