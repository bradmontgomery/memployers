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
  const maxTech = Math.max(...DATA.sectors.map((s) => s.local_tech_roles_est || 1));

  secContainer.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${DATA.sectors
        .map((sec) => {
          const pct = Math.round((sec.local_tech_roles_est / maxTech) * 100);
          return `
          <div style="background:var(--bg-input);border:1px solid var(--border-color);border-radius:10px;padding:11px 14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;flex-wrap:wrap;">
              <div style="font-weight:700;font-size:13.5px;color:var(--text-primary);display:flex;align-items:center;gap:8px;">
                <span style="width:10px;height:10px;border-radius:3px;background:${sec.color};display:inline-block;"></span>
                ${escHtml(sec.name)}
              </div>
              <div style="font-size:12px;color:var(--text-secondary);display:flex;gap:10px;">
                <span><b>${sec.company_count}</b> Employers</span>
                <span><b>${sec.job_count}</b> Verified Postings</span>
                <span style="color:${sec.color};font-weight:700;">~${sec.local_tech_roles_est} Local Tech Est.</span>
                <span>Avg Pay: <b>${fmtShortK(sec.avg_salary_usd)}</b></span>
              </div>
            </div>
            <div style="height:7px;background:var(--bg-elevated);border-radius:99px;overflow:hidden;margin-bottom:8px;">
              <div style="width:${pct}%;height:100%;background:${sec.color};border-radius:99px;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;font-size:11.5px;">
              <div style="color:var(--text-muted);">
                <b>Key Employers:</b>
                ${sec.companies
                  .slice(0, 5)
                  .map(
                    (c) =>
                      `<a href="#" class="sector-comp-link" data-comp="${escHtml(c.company_name)}" style="color:var(--text-secondary);text-decoration:underline;margin-right:6px;">${escHtml(c.company_name)}</a>`
                  )
                  .join("")}
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${sec.top_skills
                  .slice(0, 3)
                  .map(
                    (sk) =>
                      `<span class="badge" style="background:${sk.color}20;color:${sk.color};font-size:10.5px;">${escHtml(sk.name)}</span>`
                  )
                  .join("")}
              </div>
            </div>
          </div>`;
        })
        .join("")}
    </div>
  `;

  onClickAll(secContainer, ".sector-comp-link", (a, e) => {
    e.preventDefault();
    openCompanyModal(data(a, "comp"));
  });
}
