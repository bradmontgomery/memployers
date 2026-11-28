/**
 * Detail modals: skill, company, job, and skill x company intersection.
 */
import { DATA } from "../state.js";
import { byId, data, onClickAll } from "../dom.js";
import { escHtml, fmtCurrency } from "../format.js";
import { payBadge, workModeBadge } from "./html.js";

/** @param {string} html */
function openModalWithHtml(html) {
  const backdrop = byId("detail-modal-backdrop");
  const body = byId("detail-modal-body");
  body.innerHTML = html;
  backdrop.classList.add("open");
  bindModalTriggers(body);
}

export function closeModal() {
  byId("detail-modal-backdrop").classList.remove("open");
}

/** @param {string} skillId */
export function openSkillModal(skillId) {
  const sk = DATA.skills.find((s) => s.id === skillId);
  if (!sk) return;
  const skillJobs = DATA.jobs.filter((j) => j.skill_ids.includes(skillId));

  openModalWithHtml(`
    <div>
      <span class="badge" style="background:${sk.bg};color:${sk.color};border:1px solid ${sk.color}55;margin-bottom:6px;">
        ${escHtml(sk.category)}
      </span>
      <h2 style="font-size:22px;font-weight:800;margin-bottom:6px;">${escHtml(sk.name)}</h2>
      <p style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;">
        Demanded across <b>${sk.total_company_count} Memphis employers</b> and <b>${sk.job_count} verified 2026 IT job postings</b>
        ${sk.avg_salary_usd ? ` with an average advertised midpoint salary of <b style="color:#10b981;">${fmtCurrency(sk.avg_salary_usd)}</b> (${fmtCurrency(sk.min_salary_usd)} – ${fmtCurrency(sk.max_salary_usd)})` : ""}.
      </p>

      <div style="margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">
          Hiring Employers in Greater Memphis (${sk.companies.length})
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;">
          ${sk.companies
            .map(
              (c) => `
            <div class="open-company-modal" data-comp="${escHtml(c.company_name)}" style="cursor:pointer;background:var(--bg-input);border:1px solid var(--border-color);border-radius:8px;padding:9px 12px;display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-weight:700;font-size:12.5px;color:var(--text-primary);">${escHtml(c.company_name)}</div>
                <div style="font-size:11px;color:var(--text-muted);">${escHtml(c.corridor_short_name)}</div>
              </div>
              <span class="badge" style="background:${sk.color}22;color:${sk.color};">
                ${c.job_count > 0 ? `${c.job_count} role(s)` : "Stack Note"}
              </span>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div style="margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">
          Verified 2026 Job Postings Requiring ${escHtml(sk.name)} (${skillJobs.length})
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${skillJobs
            .map(
              (j) => `
            <div style="background:var(--bg-input);border:1px solid var(--border-color);border-radius:8px;padding:10px 14px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
              <div>
                <div style="font-weight:700;font-size:13.5px;color:var(--text-primary);">${escHtml(j.job_title)}</div>
                <div style="font-size:12px;color:var(--accent-secondary);font-weight:600;">${escHtml(j.company_name)} · ${escHtml(j.city)}, ${escHtml(j.state)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">Stack: ${escHtml(j.tech_stack_tags)}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                ${payBadge(j.raw_compensation)}
                ${workModeBadge(j.work_mode)}
                <a href="${escHtml(j.source_url)}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Apply ↗</a>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    </div>
  `);
}

/** @param {string} companyName */
export function openCompanyModal(companyName) {
  const comp = DATA.companies.find((c) => c.company_name === companyName);
  if (!comp) return;

  openModalWithHtml(`
    <div>
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
        <span class="badge" style="background:${comp.macro_sector_color}22;color:${comp.macro_sector_color};border:1px solid ${comp.macro_sector_color}55;">
          ${escHtml(comp.macro_sector_name)}
        </span>
        <span class="badge" style="background:var(--bg-elevated);color:var(--text-secondary);">
          📍 ${escHtml(comp.sub_market_corridor)}
        </span>
        ${comp.ats_platform ? `<span class="badge" style="background:var(--bg-elevated);color:var(--text-muted);">ATS: ${escHtml(comp.ats_platform)}</span>` : ""}
      </div>

      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        <div>
          <h2 style="font-size:22px;font-weight:800;">${escHtml(comp.company_name)}</h2>
          ${comp.parent_or_group ? `<div style="font-size:12.5px;color:var(--text-muted);">Parent / Group: ${escHtml(comp.parent_or_group)} · Sector: ${escHtml(comp.sector)}</div>` : ""}
        </div>
        ${
          comp.career_portal_url
            ? `<a href="${escHtml(comp.career_portal_url)}" target="_blank" rel="noopener" class="btn btn-primary">Open Career Portal ↗</a>`
            : ""
        }
      </div>

      <div style="background:var(--bg-input);border-left:4px solid ${comp.macro_sector_color};padding:12px 14px;border-radius:8px;margin-bottom:16px;font-size:13px;color:var(--text-secondary);">
        <b>2026 Research Intelligence:</b> ${escHtml(comp.notes || "Active Greater Memphis IT Employer.")}
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;text-align:center;">
        <div style="background:var(--bg-input);padding:10px;border-radius:8px;">
          <div style="font-size:20px;font-weight:800;">${comp.cataloged_jobs_count}</div>
          <div style="font-size:11px;color:var(--text-muted);">Cataloged IT Postings</div>
        </div>
        <div style="background:var(--bg-input);padding:10px;border-radius:8px;">
          <div style="font-size:20px;font-weight:800;color:var(--accent-secondary);">${comp.local_tech_roles_est || "—"}</div>
          <div style="font-size:11px;color:var(--text-muted);">Est. Local Tech Roles</div>
        </div>
        <div style="background:var(--bg-input);padding:10px;border-radius:8px;">
          <div style="font-size:20px;font-weight:800;">${comp.total_company_open_roles_2026 || "—"}</div>
          <div style="font-size:11px;color:var(--text-muted);">Total 2026 Openings</div>
        </div>
        <div style="background:var(--bg-input);padding:10px;border-radius:8px;">
          <div style="font-size:20px;font-weight:800;color:#10b981;">${fmtCurrency(comp.avg_mid_usd)}</div>
          <div style="font-size:11px;color:var(--text-muted);">Avg Advertised Pay</div>
        </div>
      </div>

      <div style="margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">
          Identified Technical Skills &amp; Platforms (${comp.skills.length})
        </div>
        <div class="pill-group">
          ${comp.skills
            .map(
              (sk) => `
            <span class="badge open-skill-modal" data-skill="${escHtml(sk.id)}" style="cursor:pointer;background:${sk.color}22;color:${sk.color};border:1px solid ${sk.color}55;padding:5px 10px;font-size:12px;">
              ${escHtml(sk.name)} ${sk.job_count > 0 ? `(${sk.job_count})` : "•"}
            </span>`
            )
            .join("")}
        </div>
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">
          Verified 2026 IT Job Postings (${comp.jobs.length})
        </div>
        ${
          comp.jobs.length === 0
            ? `<div style="padding:14px;background:var(--bg-input);border-radius:8px;color:var(--text-muted);font-size:12.5px;">
                This employer is tracked in the 2026 Memphis Watchlist / Startup cohort (${comp.total_company_open_roles_2026 || 0} open roles). Visit their Career Portal above to monitor newly opened IT requisitions.
               </div>`
            : `<div style="display:flex;flex-direction:column;gap:8px;">
                ${comp.jobs
                  .map(
                    (j) => `
                  <div style="background:var(--bg-input);border:1px solid var(--border-color);border-radius:8px;padding:12px 14px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
                    <div>
                      <div style="font-weight:700;font-size:14px;color:var(--text-primary);">${escHtml(j.job_title)}</div>
                      <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                        ${escHtml(j.role_classification)} · ${escHtml(j.seniority_level)} · ${escHtml(j.city)}, ${escHtml(j.state)}
                        ${j.residency_or_radius_rule ? ` · <b>${escHtml(j.residency_or_radius_rule)}</b>` : ""}
                      </div>
                      <div style="font-size:12px;color:var(--text-secondary);margin-top:5px;">
                        <b>Tech Stack:</b> ${escHtml(j.tech_stack_tags)}
                      </div>
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;">
                      ${payBadge(j.raw_compensation)}
                      ${workModeBadge(j.work_mode)}
                      <a href="${escHtml(j.source_url)}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Apply ↗</a>
                    </div>
                  </div>`
                  )
                  .join("")}
              </div>`
        }
      </div>
    </div>
  `);
}

/** @param {string | number} jobId */
export function openJobModal(jobId) {
  const j = DATA.jobs.find((x) => x.job_id === Number(jobId));
  if (!j) return;

  openModalWithHtml(`
    <div>
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px;flex-wrap:wrap;">
        <span class="badge" style="background:var(--bg-elevated);color:var(--text-secondary);">${escHtml(j.role_classification)}</span>
        <span class="badge" style="background:var(--bg-elevated);color:var(--text-secondary);">${escHtml(j.seniority_level)}</span>
        ${workModeBadge(j.work_mode)}
        ${payBadge(j.raw_compensation)}
      </div>

      <h2 style="font-size:21px;font-weight:800;margin-bottom:4px;">${escHtml(j.job_title)}</h2>
      <div style="font-size:14px;font-weight:700;color:var(--accent-secondary);margin-bottom:14px;cursor:pointer;" class="open-company-modal" data-comp="${escHtml(j.company_name)}">
        ${escHtml(j.company_name)} (${escHtml(j.sector)}) — Click to view full company profile →
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;background:var(--bg-input);padding:12px;border-radius:10px;margin-bottom:16px;font-size:12.5px;">
        <div><span style="color:var(--text-muted);">Location:</span><br/><b>${escHtml(j.city)}, ${escHtml(j.state)} ${escHtml(j.zip_code || "")}</b></div>
        <div><span style="color:var(--text-muted);">Corridor:</span><br/><b>${escHtml(j.sub_market_corridor)}</b></div>
        <div><span style="color:var(--text-muted);">Residency / Radius Rule:</span><br/><b>${escHtml(j.residency_or_radius_rule || "Standard")}</b></div>
        <div><span style="color:var(--text-muted);">Posting Status / Req ID:</span><br/><b>${escHtml(j.posting_status_2026 || "Active")} ${j.requisition_id ? `(#${escHtml(j.requisition_id)})` : ""}</b></div>
      </div>

      <div style="margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:6px;">
          Raw Advertised Tech Stack Tags
        </div>
        <div style="background:var(--bg-input);padding:12px;border-radius:8px;font-family:var(--font-mono);font-size:12.5px;color:var(--text-primary);">
          ${escHtml(j.tech_stack_tags)}
        </div>
      </div>

      <div style="margin-bottom:18px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:6px;">
          Normalized Canonical Skills (Click to See Other Memphis Employers Hiring for Skill)
        </div>
        <div class="pill-group">
          ${j.canonical_skills
            .map(
              (sk) => `
            <span class="badge open-skill-modal" data-skill="${escHtml(sk.id)}" style="cursor:pointer;background:${sk.color}22;color:${sk.color};border:1px solid ${sk.color}55;padding:5px 10px;font-size:12px;">
              ${escHtml(sk.name)}
            </span>`
            )
            .join("")}
        </div>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <a href="${escHtml(j.source_url)}" target="_blank" rel="noopener" class="btn btn-primary">Open Verified Job Posting ↗</a>
        ${
          j.career_portal_url
            ? `<a href="${escHtml(j.career_portal_url)}" target="_blank" rel="noopener" class="btn">Employer Career Portal ↗</a>`
            : ""
        }
      </div>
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
  openModalWithHtml(`
    <div>
      <div style="font-size:12px;font-weight:700;color:${sk.color};text-transform:uppercase;margin-bottom:4px;">
        Skill × Employer Intersection
      </div>
      <h2 style="font-size:20px;font-weight:800;margin-bottom:8px;">
        ${escHtml(comp.company_name)} ↔ ${escHtml(sk.name)}
      </h2>
      <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px;">
        ${escHtml(comp.notes || "")}
      </p>
      <div style="display:flex;gap:8px;margin-bottom:16px;">
        <button class="btn btn-sm open-company-modal" data-comp="${escHtml(comp.company_name)}">Full ${escHtml(comp.company_name)} Profile</button>
        <button class="btn btn-sm open-skill-modal" data-skill="${escHtml(sk.id)}">All ${escHtml(sk.name)} Employers (${sk.total_company_count})</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${
          jobs.length > 0
            ? jobs
                .map(
                  (j) => `
              <div style="background:var(--bg-input);border:1px solid var(--border-color);border-radius:8px;padding:12px 14px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div>
                  <div style="font-weight:700;font-size:14px;">${escHtml(j.job_title)}</div>
                  <div style="font-size:12px;color:var(--text-muted);">${escHtml(j.role_classification)} · ${escHtml(j.seniority_level)} · ${escHtml(j.work_mode)}</div>
                  <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;"><b>Stack:</b> ${escHtml(j.tech_stack_tags)}</div>
                </div>
                <div style="display:flex;gap:6px;align-items:center;">
                  ${payBadge(j.raw_compensation)}
                  <a href="${escHtml(j.source_url)}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Apply ↗</a>
                </div>
              </div>`
                )
                .join("")
            : `<div style="padding:12px;background:var(--bg-input);border-radius:8px;color:var(--text-muted);">
                Identified via Company Tech Stack Intelligence Notes.
               </div>`
        }
      </div>
    </div>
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
