/**
 * Tab 6: SQL workbench (curated queries, table inspector chips, free-form SQL, CSV export).
 */
import { DATA, STATE, WASM_DB } from "../state.js";
import { byId, data, downloadText, field, onClickAll } from "../dom.js";
import { csvText, escHtml } from "../format.js";
import { DB_FILE, inspectTableSql, runSql } from "../db.js";
import { chartColumn } from "../logic.js";

export function renderSqlWorkbench() {
  const listEl = byId("curated-sql-list");
  const queries = DATA.curated_queries || [];

  listEl.innerHTML = queries
    .map(
      (q, idx) => `
    <div class="curated-sql-item" data-idx="${idx}" style="cursor:pointer;padding:10px 12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-input);transition:border-color 0.15s;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
        <span style="font-weight:700;font-size:12.5px;color:var(--text-primary);">${escHtml(q.title)}</span>
        <span class="badge" style="background:var(--bg-elevated);color:var(--accent-secondary);font-size:10px;">${escHtml(q.category)}</span>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);line-height:1.35;">${escHtml(q.description)}</div>
    </div>`
    )
    .join("");

  onClickAll(listEl, ".curated-sql-item", (el) => loadAndRunCuratedQuery(parseInt(data(el, "idx"), 10)));

  if (queries.length > 0) {
    loadAndRunCuratedQuery(0);
  }
}

/** @param {number} idx */
function loadAndRunCuratedQuery(idx) {
  const q = DATA.curated_queries[idx];
  if (!q) return;
  byId("sql-active-title").textContent = q.title;
  byId("sql-active-desc").textContent = q.description;
  field("sql-editor-textarea").value = q.sql;
  executeSqlInWorkbench(q.sql);
}

/** @param {string} sqlText */
export function executeSqlInWorkbench(sqlText) {
  const statusEl = byId("sql-status-bar");
  const tableWrap = byId("sql-results-table-wrap");
  const chartWrap = byId("sql-visual-bar-chart");

  const result = WASM_DB
    ? runSql(WASM_DB, sqlText)
    : { error: "The database isn't loaded yet. Reload the page and try again." };

  if ("error" in result) {
    statusEl.innerHTML = `<span style="color:var(--accent-rose);font-weight:700;">SQL Error: ${escHtml(result.error)}</span>`;
    tableWrap.innerHTML = "";
    chartWrap.innerHTML = "";
    return;
  }

  STATE.lastSqlResult = result;
  statusEl.innerHTML = `
    <span style="color:#10b981;font-weight:600;">
      ✓ Returned ${result.row_count} row(s) · ${result.columns.length} columns in ${result.elapsedMs} ms (SQLite 3 WebAssembly)
    </span>
    <span>Tip: Edit the SQL query above or click any Table/View badge to explore <code>memphis_it_jobs_2026.db</code> in-browser.</span>
  `;

  renderAutoSqlChart(chartWrap, result);

  tableWrap.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>${result.columns.map((c) => `<th>${escHtml(c)}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${result.rows
          .map(
            (r) =>
              `<tr>${r
                .map((cell) => `<td>${cell === null ? '<span style="color:var(--text-muted)">NULL</span>' : escHtml(cell)}</td>`)
                .join("")}</tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;
}

/**
 * Bar preview of the first numeric column, labelled by the first column (top 10 rows).
 * @param {HTMLElement} container
 * @param {import("../db.js").SqlResult} result
 */
function renderAutoSqlChart(container, result) {
  const numColIdx = chartColumn(result);
  if (numColIdx === -1) {
    container.innerHTML = "";
    return;
  }

  const topRows = result.rows.slice(0, 10);
  const maxVal = Math.max(1, ...topRows.map((r) => Number(r[numColIdx]) || 0));
  const colName = result.columns[numColIdx];

  container.innerHTML = `
    <div style="background:var(--bg-input);border:1px solid var(--border-color);border-radius:10px;padding:12px 14px;">
      <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">
        Quick Visual Preview — ${escHtml(result.columns[0])} by ${escHtml(colName)} (Top ${topRows.length})
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">
        ${topRows
          .map((r) => {
            const label = String(r[0] || "");
            const val = Number(r[numColIdx]) || 0;
            const pct = Math.round((val / maxVal) * 100);
            return `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:2px;">
                  <span style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px;">${escHtml(label)}</span>
                  <span style="font-family:var(--font-mono);color:var(--accent-secondary);font-weight:700;">${val.toLocaleString()}</span>
                </div>
                <div style="height:6px;background:var(--bg-elevated);border-radius:99px;overflow:hidden;">
                  <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#6366f1,#06b6d4);"></div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

/** Wire the Run button, CSV export and the table-inspector chips. */
export function bindSqlWorkbench() {
  byId("run-sql-btn").addEventListener("click", () => executeSqlInWorkbench(field("sql-editor-textarea").value));
  byId("export-sql-csv-btn").addEventListener("click", () => {
    const res = STATE.lastSqlResult;
    if (!res) return;
    downloadText("memphis_sql_slice_2026.csv", csvText(res.columns, res.rows), "text/csv;charset=utf-8;");
  });
  onClickAll(document, ".sql-table-chip", (btn) => {
    const tbl = data(btn, "table");
    const sql = inspectTableSql(tbl);
    byId("sql-active-title").textContent = `Inspecting ${tbl}`;
    byId("sql-active-desc").textContent = `Live query against ${tbl} in ${DB_FILE} via SQLite WebAssembly.`;
    field("sql-editor-textarea").value = sql;
    executeSqlInWorkbench(sql);
  });
}
