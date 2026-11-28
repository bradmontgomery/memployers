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
    <button type="button" class="slice curated-sql-item" data-idx="${idx}">
      <div class="title">${escHtml(q.title)}</div>
      <div class="desc">${escHtml(q.description)}</div>
      <div class="cat">${escHtml(q.category)}</div>
    </button>`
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
  document.querySelectorAll(".curated-sql-item").forEach((el) => el.classList.toggle("active", data(el, "idx") === String(idx)));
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
    statusEl.innerHTML = `<span class="err">⚠️ SQL error: ${escHtml(result.error)}</span>`;
    tableWrap.innerHTML = "";
    chartWrap.innerHTML = "";
    return;
  }

  STATE.lastSqlResult = result;
  statusEl.innerHTML = `
    <span class="ok">✓ ${result.row_count.toLocaleString()} ${result.row_count === 1 ? "row" : "rows"}, ${result.columns.length} columns, ${result.elapsedMs} ms</span>
    <span>Edit the SQL above, or peek at a table.</span>`;

  renderAutoSqlChart(chartWrap, result);

  tableWrap.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>${result.columns.map((c) => `<th scope="col">${escHtml(c)}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${result.rows
          .map(
            (r) =>
              `<tr>${r
                .map((cell) => `<td>${cell === null ? '<span class="null">NULL</span>' : escHtml(cell)}</td>`)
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
    <div class="sql-preview">
      <h3 class="subhead">${escHtml(colName)} by ${escHtml(result.columns[0])} <span class="muted">(first ${topRows.length} rows)</span></h3>
      <div class="sql-preview-grid">
        ${topRows
          .map((r) => {
            const label = String(r[0] ?? "");
            const val = Number(r[numColIdx]) || 0;
            const pct = Math.max(0, Math.round((val / maxVal) * 100));
            return `
              <div class="bar-row">
                <div class="bar-label"><span>${escHtml(label)}</span><span class="meta num">${val.toLocaleString()}</span></div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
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
    byId("sql-active-title").textContent = `The first rows of ${tbl}`;
    byId("sql-active-desc").textContent = `Runs in your browser against ${DB_FILE}.`;
    document.querySelectorAll(".curated-sql-item").forEach((el) => el.classList.remove("active"));
    field("sql-editor-textarea").value = sql;
    executeSqlInWorkbench(sql);
  });
}
