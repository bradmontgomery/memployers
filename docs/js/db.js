/**
 * Thin wrappers over a sql.js `Database`: load it, read rows as objects, run workbench SQL.
 * Nothing here touches the DOM, so it runs the same in the browser and in Node tests.
 */

export const DB_FILE = "memphis_it_jobs_2026.db";
export const SQL_JS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/";

/** @typedef {import("sql.js").Database} Database */
/** @typedef {import("sql.js").SqlValue} SqlValue */
/** @typedef {import("sql.js").BindParams} BindParams */

/**
 * @typedef {object} SqlResult
 * @property {string[]} columns
 * @property {SqlValue[][]} rows
 * @property {number} row_count
 * @property {string} elapsedMs
 */

/**
 * Fetch the database file and open it with sql.js.
 * @param {typeof import("sql.js").default} initSqlJs  the global from the sql.js CDN script
 * @param {typeof fetch} fetchFn
 * @returns {Promise<{db: Database, bytes: number}>}
 */
export async function openDatabase(initSqlJs, fetchFn) {
  const SQL = await initSqlJs({ locateFile: (file) => `${SQL_JS_CDN}${file}` });
  const resp = await fetchFn(`./${DB_FILE}`);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} fetching ${DB_FILE}`);
  }
  const bytes = new Uint8Array(await resp.arrayBuffer());
  return { db: new SQL.Database(bytes), bytes: bytes.length };
}

/**
 * Run a query and return each row as a plain object keyed by column name.
 * @param {Database} db
 * @param {string} sql
 * @param {BindParams} [params]
 * @returns {Record<string, any>[]}
 */
export function queryObjects(db, sql, params) {
  const stmt = db.prepare(sql);
  try {
    if (params) stmt.bind(params);
    const out = [];
    while (stmt.step()) out.push(stmt.getAsObject());
    return out;
  } finally {
    stmt.free();
  }
}

/**
 * Run free-form workbench SQL. Returns the first result set, or an error message.
 * @param {Database} db
 * @param {string} sql
 * @param {() => number} [now]  clock in ms (injectable for tests)
 * @returns {SqlResult | {error: string}}
 */
export function runSql(db, sql, now = () => performance.now()) {
  const t0 = now();
  try {
    const out = db.exec(sql);
    const elapsedMs = (now() - t0).toFixed(2);
    const first = out[0] ?? { columns: [], values: [] };
    return { columns: first.columns, rows: first.values, row_count: first.values.length, elapsedMs };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Ids of active jobs whose title, company, stack, classification, city or sector contains `query`.
 * @param {Database} db
 * @param {string} query
 * @returns {number[] | null}  null when the query is blank (meaning "no search")
 */
export function searchJobIds(db, query) {
  const q = query.trim();
  if (!q) return null;
  const rows = queryObjects(
    db,
    `SELECT job_id FROM v_jobs_enriched
     WHERE job_title LIKE $p OR company_name LIKE $p OR tech_stack_tags LIKE $p
        OR role_classification LIKE $p OR city LIKE $p OR sector LIKE $p`,
    { $p: `%${q}%` }
  );
  return rows.map((r) => r.job_id);
}

/**
 * SQL for the workbench's "inspect table" chips.
 * @param {string} table
 * @returns {string}
 */
export function inspectTableSql(table) {
  return table === "sqlite_master"
    ? `SELECT type, name, tbl_name FROM sqlite_master WHERE type IN ('table', 'view') ORDER BY type, name;`
    : `SELECT * FROM ${table} LIMIT 50;`;
}
