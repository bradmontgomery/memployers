/**
 * Tab 3: corridor map, the selected corridor's details, work-mode bars and residency rules.
 */
import { DATA, STATE } from "../state.js";
import { byId } from "../dom.js";
import { escHtml, fmtShortK } from "../format.js";
import { plural, skillChipButton } from "./html.js";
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
  const cg = DATA.corridors.find((c) => c.id === STATE.selectedCorridorId) || DATA.corridors[0];

  panel.innerHTML = `
    <p class="card-meta">${escHtml(cg.state)} corridor</p>
    <h2 class="panel-title">${escHtml(cg.name)}</h2>
    <p class="panel-subtitle">${escHtml(cg.description)}</p>

    <div class="stat-row">
      <div class="stat"><div class="value num">${cg.company_count}</div><div class="label">employers</div></div>
      <div class="stat"><div class="value num">${cg.job_count}</div><div class="label">open roles</div></div>
      <div class="stat"><div class="value num">${fmtShortK(cg.avg_salary_usd)}</div><div class="label">average pay</div></div>
    </div>

    <h3 class="subhead">Top skills here</h3>
    <div class="chips spaced">
      ${cg.top_skills.map((sk) => skillChipButton(sk, ` ${sk.count}`)).join("")}
    </div>

    <h3 class="subhead">Employers</h3>
    <div>
      ${cg.top_employers
        .map(
          (emp) => `
        <button type="button" class="list-row open-company-modal" data-comp="${escHtml(emp.company_name)}">
          <span class="name">${escHtml(emp.company_name)}</span>
          <span class="meta num">${plural(emp.cataloged_jobs_count, "open role")} · ~${emp.local_tech_roles_est} tech staff</span>
        </button>`
        )
        .join("")}
    </div>
  `;

  bindModalTriggers(panel);
}

/**
 * Work modes in a fixed order. Neutral blues/grey, not the --cat slots: those mean skill
 * categories on this same tab, and colour must follow one entity.
 */
const WORK_MODES = /** @type {const} */ ([
  ["On-site", "onsite", "var(--mark)"],
  ["Hybrid", "hybrid", "var(--seq-2)"],
  ["Remote", "remote", "var(--silt)"]
]);

/**
 * @param {import("../types.js").Corridor} cg
 * @returns {string}
 */
function workModeRow(cg) {
  const shares = workModeShares(cg.work_modes, cg.job_count);
  const counts = WORK_MODES.map(([label]) => `${cg.work_modes[label]} ${label.toLowerCase()}`).join(", ");
  const segs = WORK_MODES.filter(([label]) => cg.work_modes[label] > 0)
    .map(([label, key, color]) => `<div class="seg" style="width:${shares[key]}%;background:${color}" title="${label}: ${cg.work_modes[label]}"></div>`)
    .join("");
  return `
    <div class="bar-row">
      <div class="bar-label"><span>${escHtml(cg.name)}</span><span class="meta num">${counts}</span></div>
      <div class="bar-track" role="img" aria-label="${escHtml(counts)}">${segs}</div>
    </div>`;
}

export function renderCorridorWorkModeBars() {
  const wm = DATA.kpis.work_modes;
  const total = Math.max(1, DATA.kpis.total_jobs);
  const pct = (/** @type {number} */ n) => `${Math.round((n / total) * 100)}%`;
  byId("workmode-summary").textContent =
    `Across all open roles: ${pct(wm["On-site"])} on-site, ${pct(wm["Hybrid"])} hybrid, ${pct(wm["Remote"])} remote.`;
  byId("corridor-workmode-bars").innerHTML = `
    <div class="legend">${WORK_MODES.map(([label, , color]) => `<span><span class="dot" style="--dot:${color}"></span>${label}</span>`).join("")}</div>
    <div class="stack">${DATA.corridors.map(workModeRow).join("")}</div>`;
}

export function renderResidencyPolicies() {
  const container = byId("residency-policy-list");
  const policies = [
    {
      title: "FedEx Group — 50-Mile Campus Radius Hybrid Mandate",
      employers: "FedEx Corporation, FedEx Dataworks, FedEx Freight, FedEx Supply Chain",
      badge: "Hybrid / 50-Mile Rule",
      detail:
        "Enforces a strict 50-mile radius rule around Collierville (60/80 FedEx Pkwy) and Hacks Cross (3620/3650 Hacks Cross Rd) or Tournament Dr campuses for hybrid roles."
    },
    {
      title: "City of Memphis & MLGW — 6-Month Shelby County Residency Rule",
      employers: "City of Memphis (Dept 270204), Memphis Light, Gas and Water (MLGW)",
      badge: "Mandatory Shelby Co. Residency",
      detail:
        "Candidates hired into municipal or utility IT roles must establish and maintain legal residence within Shelby County, TN within 6 months of hire."
    },
    {
      title: "xAI (SpaceXSI), SpaceX & Google — 100% On-Site Hyperscale Operations",
      employers: "xAI Colossus (Memphis/Southaven), SpaceX, Google (West Memphis, AR)",
      badge: "100% On-Site Supercluster",
      detail:
        "All SRE, Linux Bare-Metal, OT Network/Systems, and Data Center Technician roles require 100% physical on-site presence in Memphis, Southaven MS, or West Memphis AR."
    },
    {
      title: "U.S. Navy (NSA Mid-South), IRS ECC, Leidos, Peraton & Olympus Solutions",
      employers: "Millington Defense Corridor & South Memphis IRS Enterprise Computing Center",
      badge: "U.S. Citizenship / Clearance",
      detail:
        "Requires U.S. Citizenship, DoD Secret/Top Secret clearance, or Federal Civilian Suitability adjudication for SOC, F5 Load Balancer, and Federal Network roles."
    },
    {
      title: "St. Jude, ALSAC, Raymond James & Frontdoor — Flexible Hybrid / Remote Rules",
      employers: "St. Jude, ALSAC, Frontdoor (Peabody Place), Raymond James",
      badge: "Remote / Quarterly / 3-Day Hybrid",
      detail:
        "St. Jude offers Remote with 1 week/quarter onsite in Memphis for select senior roles (Rust Genomics, Workday Architect); ALSAC & Frontdoor offer US Remote; Raymond James follows a 3 days/week in-office hybrid schedule."
    }
  ];

  container.innerHTML = policies
    .map(
      (p) => `
      <div class="policy">
        <h3>${escHtml(p.title)}</h3>
        <p class="who">${escHtml(p.badge)} · ${escHtml(p.employers)}</p>
        <p>${escHtml(p.detail)}</p>
      </div>`
    )
    .join("");
}
