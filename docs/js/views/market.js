/**
 * Tab 2: market charts (skill bubble plot, salary bands, benchmarks) and the macro-sector breakdown.
 */
import { DATA } from "../state.js";
import { byId, data, onClickAll } from "../dom.js";
import { escHtml, fmtShortK } from "../format.js";
import { renderBenchmarkComparisonChart, renderClassificationRangeChart, renderSkillBubblePlot } from "../charts.js";
import { openCompanyModal, openJobModal, openSkillModal } from "./modals.js";

export function renderMarketVisualizations() {
  renderSkillBubblePlot(
    byId("skill-bubble-chart"),
    DATA,
    {
      onSkillClick: (sid) => openSkillModal(sid)
    }
  );

  renderClassificationRangeChart(
    byId("classification-range-chart"),
    DATA,
    {
      onJobClick: (/** @type {{job_id: number}} */ job) => openJobModal(job.job_id)
    }
  );

  renderBenchmarkComparisonChart(
    byId("benchmark-comparison-chart"),
    DATA
  );

  const secContainer = byId("macro-sector-breakdown");
  secContainer.innerHTML = `<div class="stack">${DATA.sectors.map(sectorRow).join("")}</div>`;
  onClickAll(secContainer, ".sector-comp-link", (btn) => openCompanyModal(data(btn, "comp")));
}

/**
 * One industry: name, estimated local tech roles as a bar (one colour: it's a magnitude),
 * then employers and top skills as plain text.
 * @param {import("../types.js").Sector} sec
 * @returns {string}
 */
function sectorRow(sec) {
  const maxTech = Math.max(...DATA.sectors.map((s) => s.local_tech_roles_est || 1));
  const pct = Math.round((sec.local_tech_roles_est / maxTech) * 100);
  const employers = sec.companies
    .slice(0, 4)
    .map((c) => `<button type="button" class="btn-quiet btn btn-sm sector-comp-link" data-comp="${escHtml(c.company_name)}">${escHtml(c.company_name)}</button>`)
    .join("");
  const pay = sec.avg_salary_usd ? ` · avg ${fmtShortK(sec.avg_salary_usd)}` : "";
  return `
    <div class="bar-row">
      <div class="bar-label">
        <b>${escHtml(sec.name)}</b>
        <span class="meta num">~${sec.local_tech_roles_est.toLocaleString()} tech roles · ${sec.job_count} open postings${pay}</span>
      </div>
      <div class="bar-track" role="img" aria-label="${pct}% of the largest industry"><div class="bar-fill" style="width:${pct}%"></div></div>
      <div class="card-meta">${employers}${sec.top_skills.length ? ` · ${escHtml(sec.top_skills.slice(0, 3).map((sk) => sk.name).join(", "))}` : ""}</div>
    </div>`;
}
