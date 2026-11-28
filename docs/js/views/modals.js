/**
 * Detail modals: skill, company, job, and skill x company intersection.
 * Built from a few shared pieces (title block, facts list, job row) so every dialog reads the same way.
 */
import { DATA } from "../state.js";
import { byId, data, onClickAll } from "../dom.js";
import { escHtml, fmtCurrency } from "../format.js";
import { categoryDot, payBadge, plural, skillChipButton, tag, workModeBadge } from "./html.js";

/** @typedef {import("../types.js").Job} Job */

/** @type {HTMLElement | null} the element that opened the dialog, to refocus on close */
let returnFocus = null;

/** @param {string} html */
function openModalWithHtml(html) {
  const backdrop = byId("detail-modal-backdrop");
  const body = byId("detail-modal-body");
  if (!backdrop.classList.contains("open")) {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  body.innerHTML = html;
  backdrop.classList.add("open");
  backdrop.scrollTop = 0;
  bindModalTriggers(body);
  byId("detail-modal-close").focus();
}

export function closeModal() {
  byId("detail-modal-backdrop").classList.remove("open");
  returnFocus?.focus();
  returnFocus = null;
}

/**
 * @param {string} eyebrow  tags shown above the title (already HTML)
 * @param {string} title
 * @param {string} lede  one sentence under the title (already HTML)
 */
function titleBlock(eyebrow, title, lede) {
  return `
    ${eyebrow ? `<div class="modal-eyebrow">${eyebrow}</div>` : ""}
    <h2 class="modal-title" id="modal-title">${escHtml(title)}</h2>
    ${lede ? `<p class="modal-lede">${lede}</p>` : ""}`;
}

/**
 * @param {[string, string][]} pairs  label, value (value already HTML)
 */
function facts(pairs) {
  return `<dl class="facts">${pairs.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join("")}</dl>`;
}

/**
 * @param {string} heading
 * @param {string} body
 */
function section(heading, body) {
  return `<section class="modal-section"><h3 class="subhead">${heading}</h3>${body}</section>`;
}

/**
 * One posting inside a modal: title (opens the job), where and what, raw stack, then pay and a link.
 * @param {Job} j
 * @param {boolean} [showCompany]
 */
function jobRowHtml(j, showCompany = true) {
  const where = [showCompany ? j.company_name : "", `${j.city}, ${j.state}`, j.role_classification, j.seniority_level].filter(Boolean);
  return `
    <div class="job-row">
      <div>
        <button type="button" class="btn btn-quiet open-job-modal" data-job="${j.job_id}">${escHtml(j.job_title)}</button>
        <div class="meta">${escHtml(where.join(" · "))}</div>
        <div class="stack-text">${escHtml(j.tech_stack_tags)}</div>
      </div>
      <div class="actions">
        ${workModeBadge(j.work_mode)}
        ${payBadge(j.raw_compensation)}
        <a href="${escHtml(j.source_url)}" target="_blank" rel="noopener" class="btn btn-sm">Posting ↗</a>
      </div>
    </div>`;
}

/** @param {Job[]} jobs */
function jobList(jobs) {
  return jobs.length ? jobs.map((j) => jobRowHtml(j)).join("") : `<p class="empty-state">No open postings right now.</p>`;
}

/** @param {import("../types.js").Company} comp */
function companyEyebrow(comp) {
  return [tag(comp.macro_sector_name), tag(`📍 ${comp.sub_market_corridor}`), comp.is_watchlist_only ? tag("Watchlist") : ""].join("");
}

/** @param {import("../types.js").Company} comp */
function companyFacts(comp) {
  /** @type {[string, string][]} */
  const pairs = [
    ["Open IT postings", `<span class="num">${comp.cataloged_jobs_count}</span>`],
    ["Estimated local tech staff", `<span class="num">${comp.local_tech_roles_est || "–"}</span>`],
    ["All openings (any field)", `<span class="num">${comp.total_company_open_roles_2026 || "–"}</span>`],
    ["Average advertised pay", fmtCurrency(comp.avg_mid_usd)]
  ];
  if (comp.ats_platform) pairs.push(["Applicant system", escHtml(comp.ats_platform)]);
  return facts(pairs);
}

/** @param {Job} j */
function jobEyebrow(j) {
  return [j.is_active === 0 ? tag("Closed", "tag-closed") : "", tag(j.role_classification), tag(j.seniority_level), workModeBadge(j.work_mode)].join("");
}

/** @param {Job} j */
function jobFacts(j) {
  const status = j.posting_status_2026 || (j.is_active === 0 ? "Closed" : "Open");
  return facts([
    ["Advertised pay", j.raw_compensation ? escHtml(j.raw_compensation) : "Not listed"],
    ["Location", `${escHtml(j.city)}, ${escHtml(j.state)} ${escHtml(j.zip_code || "")}`],
    ["Corridor", escHtml(j.sub_market_corridor)],
    ["Residency or radius rule", escHtml(j.residency_or_radius_rule || "None listed")],
    ["Status", `${escHtml(status)}${j.requisition_id ? ` · #${escHtml(j.requisition_id)}` : ""}`]
  ]);
}

/** @param {string} skillId */
export function openSkillModal(skillId) {
  const sk = DATA.skills.find((s) => s.id === skillId);
  if (!sk) return;
  const skillJobs = DATA.jobs.filter((j) => j.skill_ids.includes(skillId));
  const pay = sk.avg_salary_usd
    ? ` Where pay is listed, roles average <b>${fmtCurrency(sk.avg_salary_usd)}</b> (${fmtCurrency(sk.min_salary_usd)} to ${fmtCurrency(sk.max_salary_usd)}).`
    : "";
  const employers = sk.companies
    .map(
      (c) => `
      <button type="button" class="list-row open-company-modal" data-comp="${escHtml(c.company_name)}">
        <span class="name">${escHtml(c.company_name)}</span>
        <span class="meta">${c.job_count > 0 ? plural(c.job_count, "open role") : "uses it, no open role"}</span>
      </button>`
    )
    .join("");

  openModalWithHtml(`
    ${titleBlock(`<span class="tag">${categoryDot(sk.category)}${escHtml(sk.category)}</span>`, sk.name,
      `Used by <b>${plural(sk.total_company_count, "Memphis employer")}</b>, with <b>${plural(sk.job_count, "open role")}</b>.${pay}`)}
    ${section(`Employers <span class="muted">(${sk.companies.length})</span>`, `<div class="mini-grid">${employers}</div>`)}
    ${section(`Open roles <span class="muted">(${skillJobs.length})</span>`, jobList(skillJobs))}
  `);
}

/** @param {string} companyName */
export function openCompanyModal(companyName) {
  const comp = DATA.companies.find((c) => c.company_name === companyName);
  if (!comp) return;
  const portal = comp.career_portal_url
    ? `<p><a href="${escHtml(comp.career_portal_url)}" target="_blank" rel="noopener" class="btn btn-primary">Open career site ↗</a></p>`
    : "";
  const skills = comp.skills.map((sk) => skillChipButton(sk, sk.job_count > 0 ? ` ${sk.job_count}` : "")).join("");
  const noJobs = `<p class="empty-state">No open IT postings in this dataset. ${comp.total_company_open_roles_2026 ? `The employer lists ${comp.total_company_open_roles_2026} openings overall; ` : ""}check their career site for new ones.</p>`;

  openModalWithHtml(`
    ${titleBlock(companyEyebrow(comp), comp.company_name, comp.parent_or_group ? `Part of ${escHtml(comp.parent_or_group)} · ${escHtml(comp.sector)}` : escHtml(comp.sector))}
    ${comp.notes ? `<p class="modal-note">${escHtml(comp.notes)}</p>` : ""}
    <div class="modal-section">
      ${companyFacts(comp)}
    </div>
    <div class="modal-section">${portal}</div>
    ${section(`Skills and platforms <span class="muted">(${comp.skills.length}; number = open roles)</span>`, `<div class="chips">${skills}</div>`)}
    ${section(`Open roles <span class="muted">(${comp.jobs.length})</span>`, comp.jobs.length ? comp.jobs.map((j) => jobRowHtml(j, false)).join("") : noJobs)}
  `);
}

/** @param {string | number} jobId */
export function openJobModal(jobId) {
  const id = Number(jobId);
  const j = DATA.jobs.find((x) => x.job_id === id) ?? DATA.closed_jobs.find((x) => x.job_id === id);
  if (!j) return;
  const lede = `<button type="button" class="btn btn-quiet open-company-modal" data-comp="${escHtml(j.company_name)}">${escHtml(j.company_name)}</button> <span class="muted">${escHtml(j.sector)}</span>`;
  const portal = j.career_portal_url
    ? `<a href="${escHtml(j.career_portal_url)}" target="_blank" rel="noopener" class="btn">Employer career site ↗</a>`
    : "";

  openModalWithHtml(`
    ${titleBlock(jobEyebrow(j), j.job_title, lede)}
    ${jobFacts(j)}
    ${section("Skills <span class=\"muted\">(select one to see who else hires for it)</span>", `<div class="chips">${j.canonical_skills.map((sk) => skillChipButton(sk)).join("")}</div>`)}
    ${section("Stack as advertised", `<p class="mono-block">${escHtml(j.tech_stack_tags)}</p>`)}
    <div class="modal-section results-actions">
      <a href="${escHtml(j.source_url)}" target="_blank" rel="noopener" class="btn btn-primary">Open the posting ↗</a>
      ${portal}
    </div>
  `);
}

/**
 * @param {string} skillId
 * @param {string} companyName
 */
export function openIntersectionModal(skillId, companyName) {
  const sk = DATA.skills.find((s) => s.id === skillId);
  const comp = DATA.companies.find((c) => c.company_name === companyName);
  if (!sk || !comp) return;
  const jobs = comp.jobs.filter((j) => j.skill_ids.includes(skillId));
  const empty = `<p class="empty-state">No open role lists ${escHtml(sk.name)}; it comes from the employer's known tech stack.</p>`;

  openModalWithHtml(`
    ${titleBlock(`<span class="tag">${categoryDot(sk.category)}${escHtml(sk.category)}</span>`, `${sk.name} at ${comp.company_name}`,
      `${plural(jobs.length, "open role")} at ${escHtml(comp.company_name)} ${jobs.length === 1 ? "needs" : "need"} ${escHtml(sk.name)}.`)}
    <div class="results-actions">
      <button class="btn btn-sm open-company-modal" data-comp="${escHtml(comp.company_name)}">All about ${escHtml(comp.company_name)}</button>
      <button class="btn btn-sm open-skill-modal" data-skill="${escHtml(sk.id)}">Every ${escHtml(sk.name)} employer (${sk.total_company_count})</button>
    </div>
    ${section("Open roles", jobs.length ? jobs.map((j) => jobRowHtml(j, false)).join("") : empty)}
  `);
}

/**
 * Make `.open-company-modal`, `.open-skill-modal` and `.open-job-modal` elements under `rootEl` open their modal.
 * @param {ParentNode} rootEl
 */
export function bindModalTriggers(rootEl) {
  /** @type {[string, (el: HTMLElement) => void][]} */
  const triggers = [
    [".open-company-modal", (el) => openCompanyModal(data(el, "comp"))],
    [".open-skill-modal", (el) => openSkillModal(data(el, "skill"))],
    [".open-job-modal", (el) => openJobModal(data(el, "job"))]
  ];
  triggers.forEach(([selector, open]) =>
    onClickAll(rootEl, selector, (el, e) => {
      e.stopPropagation();
      open(el);
    })
  );
}
