/**
 * Small HTML snippets reused across views (badges and skill chips).
 */
import { escHtml } from "../format.js";

/**
 * @param {string} wm  work mode
 * @returns {string}
 */
export function workModeBadge(wm) {
  const cls = wm === "Remote" ? "badge-remote" : wm === "Hybrid" ? "badge-hybrid" : "badge-onsite";
  return `<span class="badge ${cls}">${escHtml(wm)}</span>`;
}

/**
 * Advertised pay as a badge, or nothing when the posting doesn't list pay.
 * @param {string | null} rawCompensation
 * @returns {string}
 */
export function payBadge(rawCompensation) {
  return rawCompensation ? `<span class="badge badge-salary">${escHtml(rawCompensation)}</span>` : "";
}

/**
 * A skill tinted with its category colour.
 * @param {{name: string, color: string}} sk
 * @param {string} [prefix]  e.g. "✓ "
 * @param {{fill?: string, border?: string}} [alpha]  hex alpha suffixes for background and border
 * @returns {string}
 */
export function skillBadge(sk, prefix = "", alpha = { fill: "20", border: "44" }) {
  const border = alpha.border ? `border:1px solid ${sk.color}${alpha.border};` : "";
  return `<span class="badge" style="background:${sk.color}${alpha.fill};color:${sk.color};${border}">${prefix}${escHtml(sk.name)}</span>`;
}

/**
 * A greyed-out badge for a skill the candidate lacks.
 * @param {string} text
 * @param {string} [extraStyle]
 * @param {string} [title]
 */
export function mutedBadge(text, extraStyle = "", title = "") {
  const titleAttr = title ? ` title="${escHtml(title)}"` : "";
  return `<span class="badge" style="background:var(--bg-elevated);color:var(--text-muted);${extraStyle}"${titleAttr}>${escHtml(text)}</span>`;
}
