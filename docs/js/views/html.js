/**
 * Small HTML snippets shared by the views: tags, skill chips, card titles.
 *
 * Colour rule (dataviz): identity colour goes on a dot beside the text, never on the text
 * itself. Skill categories map to the validated --cat-1..6 slots in styles.css, in the
 * order the taxonomy lists them, so a category keeps its colour everywhere.
 */
import { DATA } from "../state.js";
import { escHtml } from "../format.js";
import { categoryVar } from "../palette.js";

/** @typedef {{id?: string, name: string, category?: string}} SkillLike */

/**
 * A skill's category, looked up by id when the record doesn't carry it.
 * @param {SkillLike} sk
 * @returns {string}
 */
function categoryOf(sk) {
  return sk.category ?? DATA.skills.find((s) => s.id === sk.id)?.category ?? "";
}

/**
 * CSS colour for a skill category, e.g. `var(--cat-2)`.
 * @param {string} category
 * @returns {string}
 */
export function categoryColor(category) {
  return categoryVar(Object.keys(DATA.skill_categories), category);
}

/**
 * A coloured dot for a category (pair it with a visible label).
 * @param {string} category
 * @returns {string}
 */
export function categoryDot(category) {
  return `<span class="dot" style="--dot:${categoryColor(category)}" aria-hidden="true"></span>`;
}

const WORK_MODE_ICON = /** @type {Record<string, string>} */ ({ "On-site": "🏢", Hybrid: "🔀", Remote: "🏠" });

/**
 * @param {string} wm  work mode
 * @returns {string}
 */
export function workModeBadge(wm) {
  return `<span class="tag">${WORK_MODE_ICON[wm] ?? ""} ${escHtml(wm)}</span>`;
}

/**
 * Advertised pay as text, or nothing when the posting doesn't list pay.
 * @param {string | null} rawCompensation
 * @returns {string}
 */
export function payBadge(rawCompensation) {
  return rawCompensation ? `<span class="pay">${escHtml(rawCompensation)}</span>` : "";
}

/**
 * A neutral tag.
 * @param {string} text
 * @param {string} [cls]
 */
export function tag(text, cls = "") {
  return `<span class="tag ${cls}">${escHtml(text)}</span>`;
}

/**
 * A skill as a neutral chip with its category dot.
 * @param {SkillLike} sk
 * @param {string} [variant]  "" | "hit" | "gap"
 * @param {string} [suffix]  extra text after the name, e.g. " (3)"
 * @returns {string}
 */
export function skillChip(sk, variant = "", suffix = "") {
  return `<span class="chip ${variant}">${categoryDot(categoryOf(sk))}${escHtml(sk.name)}${escHtml(suffix)}</span>`;
}

/**
 * A skill chip that opens the skill's details.
 * @param {SkillLike & {id: string}} sk
 * @param {string} [suffix]
 * @returns {string}
 */
export function skillChipButton(sk, suffix = "") {
  return `<button type="button" class="chip open-skill-modal" data-skill="${escHtml(sk.id)}">${categoryDot(categoryOf(sk))}${escHtml(sk.name)}${escHtml(suffix)}</button>`;
}

/**
 * Up to `max` skill chips, then "+N more".
 * @param {SkillLike[]} skills
 * @param {number} [max]
 * @returns {string}
 */
export function chipList(skills, max = 3) {
  const more = skills.length > max ? `<span class="chip more">+${skills.length - max} more</span>` : "";
  return `<div class="chips">${skills.slice(0, max).map((s) => skillChip(s)).join("")}${more}</div>`;
}

/**
 * Chips for a match: up to `maxHits` skills you have, `maxGaps` you lack, then "+N more".
 * @param {SkillLike[]} hits
 * @param {SkillLike[]} gaps
 * @param {number} [maxHits]
 * @param {number} [maxGaps]
 * @returns {string}
 */
export function matchChips(hits, gaps, maxHits = 3, maxGaps = 1) {
  const hidden = Math.max(0, hits.length - maxHits) + Math.max(0, gaps.length - maxGaps);
  const more = hidden ? `<span class="chip more">+${hidden} more</span>` : "";
  return `<div class="chips">${hits.slice(0, maxHits).map((s) => skillChip(s, "hit")).join("")}${gaps.slice(0, maxGaps).map((s) => skillChip(s, "gap")).join("")}${more}</div>`;
}

/**
 * The card's title as a button whose hit area stretches over the whole card.
 * @param {string} text
 * @param {"company" | "job" | "skill"} kind
 * @param {string | number} key  company name, job id or skill id
 * @returns {string}
 */
export function cardTitle(text, kind, key) {
  const attr = { company: "data-comp", job: "data-job", skill: "data-skill" }[kind];
  return `<button type="button" class="card-title open-${kind}-modal" ${attr}="${escHtml(key)}">${escHtml(text)}</button>`;
}

/**
 * "1 role" / "3 roles".
 * @param {number} n
 * @param {string} word
 * @param {string} [plural]
 */
export function plural(n, word, plural = `${word}s`) {
  return `${n.toLocaleString()} ${n === 1 ? word : plural}`;
}
