/**
 * Tab 3: corridor map, the selected corridor's details, work-mode bars and residency rules.
 */
import { DATA, STATE } from "../state.js";
import { byId } from "../dom.js";
import { escHtml, fmtShortK } from "../format.js";
import { workModeShares } from "../logic.js";
import { renderMemphisCorridorMap } from "../charts.js";
import { bindModalTriggers } from "./modals.js";

export function renderCorridorsTab() {
  renderMemphisCorridorMap(
    byId("memphis-corridor-map"),
    DATA,
    STATE.selectedCorridorId,
    {
      onCorridorSelect: (/** @type {string} */ cid) => {
        STATE.selectedCorridorId = cid;
        renderCorridorsTab();
      }
    }
  );

  renderCorridorInspector();
  renderCorridorWorkModeBars();
  renderResidencyPolicies();
}

export function renderCorridorInspector() {
  const panel = byId("corridor-inspector-panel");
  const cg =
    DATA.corridors.find((c) => c.id === STATE.selectedCorridorId) || DATA.corridors[0];

  panel.innerHTML = `
    <div style="border-bottom:1px solid var(--border-color);padding-bottom:12px;margin-bottom:12px;">
      <span class="badge" style="background:${cg.color}22;color:${cg.color};border:1px solid ${cg.color}55;margin-bottom:6px;">
        ${escHtml(cg.state)} SUB-MARKET CORRIDOR
      </span>
      <h3 style="font-size:17px;font-weight:800;color:var(--text-primary);">${escHtml(cg.name)}</h3>
      <p style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">${escHtml(cg.description)}</p>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;">
      <div style="background:var(--bg-input);padding:8px 10px;border-radius:8px;text-align:center;">
        <div style="font-size:18px;font-weight:800;color:${cg.color};">${cg.company_count}</div>
        <div style="font-size:11px;color:var(--text-muted);">Employers</div>
      </div>
      <div style="background:var(--bg-input);padding:8px 10px;border-radius:8px;text-align:center;">
        <div style="font-size:18px;font-weight:800;color:var(--text-primary);">${cg.job_count}</div>
        <div style="font-size:11px;color:var(--text-muted);">Verified IT Roles</div>
      </div>
      <div style="background:var(--bg-input);padding:8px 10px;border-radius:8px;text-align:center;">
        <div style="font-size:18px;font-weight:800;color:#10b981;">${fmtShortK(cg.avg_salary_usd)}</div>
        <div style="font-size:11px;color:var(--text-muted);">Avg Mid Salary</div>
      </div>
    </div>

    <div style="margin-bottom:14px;">
      <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:6px;">
        Top In-Demand Skills in ${escHtml(cg.short_name)}
      </div>
      <div class="pill-group">
        ${cg.top_skills
          .map(
            (sk) =>
              `<span class="badge open-skill-modal" data-skill="${escHtml(sk.id)}" style="cursor:pointer;background:${sk.color}22;color:${sk.color};border:1px solid ${sk.color}55;padding:4px 8px;">
                ${escHtml(sk.name)} (${sk.count})
              </span>`
          )
          .join("")}
      </div>
    </div>

    <div>
      <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:6px;">
        Anchor Employers in Corridor (Click to Inspect)
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
        ${cg.top_employers
          .map(
            (emp) => `
          <div class="open-company-modal" data-comp="${escHtml(emp.company_name)}" style="cursor:pointer;background:var(--bg-input);border:1px solid var(--border-color);border-radius:8px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:600;font-size:12.5px;color:var(--text-primary);">${escHtml(emp.company_name)}</span>
            <span style="font-size:11.5px;color:var(--text-muted);">${emp.cataloged_jobs_count} roles · ~${emp.local_tech_roles_est} est.</span>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;

  bindModalTriggers(panel);
}

export function renderCorridorWorkModeBars() {
  const container = byId("corridor-workmode-bars");
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${DATA.corridors
        .map((cg) => {
          const { onsite: onPct, hybrid: hyPct, remote: rmPct } = workModeShares(cg.work_modes, cg.job_count);
          return `
          <div style="background:var(--bg-input);border:1px solid var(--border-color);border-radius:8px;padding:10px 12px;">
            <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;margin-bottom:5px;">
              <span>${escHtml(cg.name)}</span>
              <span style="color:var(--text-muted);font-size:11.5px;">
                <b style="color:#fbbf24;">${cg.work_modes["On-site"]} On-site</b> ·
                <b style="color:#22d3ee;">${cg.work_modes["Hybrid"]} Hybrid</b> ·
                <b style="color:#34d399;">${cg.work_modes["Remote"]} Remote</b>
              </span>
            </div>
            <div style="height:10px;border-radius:99px;overflow:hidden;display:flex;background:var(--bg-elevated);">
              <div style="width:${onPct}%;background:#f59e0b;" title="On-site: ${cg.work_modes["On-site"]}"></div>
              <div style="width:${hyPct}%;background:#06b6d4;" title="Hybrid: ${cg.work_modes["Hybrid"]}"></div>
              <div style="width:${rmPct}%;background:#10b981;" title="Remote: ${cg.work_modes["Remote"]}"></div>
            </div>
          </div>`;
        })
        .join("")}
    </div>
  `;
}

export function renderResidencyPolicies() {
  const container = byId("residency-policy-list");
  const policies = [
    {
      title: "FedEx Group — 50-Mile Campus Radius Hybrid Mandate",
      employers: "FedEx Corporation, FedEx Dataworks, FedEx Freight, FedEx Supply Chain",
      badge: "Hybrid / 50-Mile Rule",
      color: "#06b6d4",
      detail:
        "Enforces a strict 50-mile radius rule around Collierville (60/80 FedEx Pkwy) and Hacks Cross (3620/3650 Hacks Cross Rd) or Tournament Dr campuses for hybrid roles."
    },
    {
      title: "City of Memphis & MLGW — 6-Month Shelby County Residency Rule",
      employers: "City of Memphis (Dept 270204), Memphis Light, Gas and Water (MLGW)",
      badge: "Mandatory Shelby Co. Residency",
      color: "#f59e0b",
      detail:
        "Candidates hired into municipal or utility IT roles must establish and maintain legal residence within Shelby County, TN within 6 months of hire."
    },
    {
      title: "xAI (SpaceXSI), SpaceX & Google — 100% On-Site Hyperscale Operations",
      employers: "xAI Colossus (Memphis/Southaven), SpaceX, Google (West Memphis, AR)",
      badge: "100% On-Site Supercluster",
      color: "#10b981",
      detail:
        "All SRE, Linux Bare-Metal, OT Network/Systems, and Data Center Technician roles require 100% physical on-site presence in Memphis, Southaven MS, or West Memphis AR."
    },
    {
      title: "U.S. Navy (NSA Mid-South), IRS ECC, Leidos, Peraton & Olympus Solutions",
      employers: "Millington Defense Corridor & South Memphis IRS Enterprise Computing Center",
      badge: "U.S. Citizenship / Clearance",
      color: "#ef4444",
      detail:
        "Requires U.S. Citizenship, DoD Secret/Top Secret clearance, or Federal Civilian Suitability adjudication for SOC, F5 Load Balancer, and Federal Network roles."
    },
    {
      title: "St. Jude, ALSAC, Raymond James & Frontdoor — Flexible Hybrid / Remote Rules",
      employers: "St. Jude, ALSAC, Frontdoor (Peabody Place), Raymond James",
      badge: "Remote / Quarterly / 3-Day Hybrid",
      color: "#a855f7",
      detail:
        "St. Jude offers Remote with 1 week/quarter onsite in Memphis for select senior roles (Rust Genomics, Workday Architect); ALSAC & Frontdoor offer US Remote; Raymond James follows a 3 days/week in-office hybrid schedule."
    }
  ];

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${policies
        .map(
          (p) => `
        <div style="background:var(--bg-input);border-left:4px solid ${p.color};border-radius:8px;padding:11px 14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
            <span style="font-weight:700;font-size:13px;color:var(--text-primary);">${escHtml(p.title)}</span>
            <span class="badge" style="background:${p.color}22;color:${p.color};border:1px solid ${p.color}55;">${escHtml(p.badge)}</span>
          </div>
          <div style="font-size:11.5px;color:var(--accent-secondary);font-weight:600;margin-bottom:4px;">${escHtml(p.employers)}</div>
          <div style="font-size:12px;color:var(--text-secondary);">${escHtml(p.detail)}</div>
        </div>`
        )
        .join("")}
    </div>
  `;
}
