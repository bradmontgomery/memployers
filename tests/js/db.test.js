import { test } from "node:test";
import assert from "node:assert/strict";
import { DB_FILE, SQL_JS_CDN, inspectTableSql, openDatabase, queryObjects, runSql, searchJobIds } from "../../docs/js/db.js";
import initSqlJs from "sql.js";
import fs from "node:fs";
import { DOCS_DB, openBuiltDb, openEmptyDb } from "./helpers.js";

/**
 * sql.js from npm, recording the config the app passes (the app's locateFile points at the CDN).
 * @param {any[]} configs
 */
const recordingInit = (configs) =>
  /** @type {typeof initSqlJs} */ (
    async (config) => {
      configs.push(config);
      return initSqlJs();
    }
  );

test("openDatabase fetches the DB file and opens it", async () => {
  /** @type {any[]} */
  const configs = [];
  const bytes = fs.readFileSync(DOCS_DB);
  /** @type {string[]} */
  const fetched = [];
  const fakeFetch = /** @type {typeof fetch} */ (
    async (url) => {
      fetched.push(String(url));
      return new Response(bytes);
    }
  );
  const { db, bytes: size } = await openDatabase(recordingInit(configs), fakeFetch);
  assert.deepEqual(fetched, [`./${DB_FILE}`]);
  assert.equal(configs[0].locateFile("sql-wasm.wasm"), `${SQL_JS_CDN}sql-wasm.wasm`);
  assert.equal(size, bytes.length);
  assert.ok(queryObjects(db, "SELECT COUNT(*) AS n FROM companies")[0].n > 0);
});

test("openDatabase reports HTTP failures", async () => {
  const notFound = /** @type {typeof fetch} */ (async () => new Response("", { status: 404 }));
  await assert.rejects(openDatabase(recordingInit([]), notFound), /HTTP 404 fetching memphis_it_jobs_2026.db/);
});

test("queryObjects returns rows as objects and binds params", async () => {
  const db = await openEmptyDb();
  db.run("CREATE TABLE t (id INTEGER, name TEXT); INSERT INTO t VALUES (1, 'a'), (2, 'b');");
  assert.deepEqual(queryObjects(db, "SELECT * FROM t ORDER BY id"), [
    { id: 1, name: "a" },
    { id: 2, name: "b" }
  ]);
  assert.deepEqual(queryObjects(db, "SELECT name FROM t WHERE id = $id", { $id: 2 }), [{ name: "b" }]);
});

test("runSql returns the first result set with timing", async () => {
  const db = await openEmptyDb();
  let t = 0;
  const clock = () => (t += 1.5);
  const res = runSql(db, "SELECT 1 AS a, 'x' AS b UNION ALL SELECT 2, 'y'", clock);
  assert.deepEqual(res, { columns: ["a", "b"], rows: [[1, "x"], [2, "y"]], row_count: 2, elapsedMs: "1.50" });
});

test("runSql handles statements with no result set", async () => {
  const db = await openEmptyDb();
  const res = runSql(db, "CREATE TABLE z (a)");
  assert.ok(!("error" in res));
  assert.deepEqual([res.columns, res.rows, res.row_count], [[], [], 0]);
});

test("runSql reports SQL errors instead of throwing", async () => {
  const db = await openEmptyDb();
  const res = runSql(db, "SELEC nope");
  assert.ok("error" in res && /syntax error/.test(res.error));
});

test("searchJobIds matches across title, company and stack; blank means no search", async () => {
  const db = await openBuiltDb();
  assert.equal(searchJobIds(db, "   "), null);
  const ids = /** @type {number[]} */ (searchJobIds(db, "FedEx"));
  assert.ok(ids.length > 0);
  const rows = queryObjects(
    db,
    `SELECT job_title || company_name || tech_stack_tags || role_classification || city || sector AS hay
     FROM v_jobs_enriched WHERE job_id IN (${ids.join(",")})`
  );
  assert.equal(rows.length, ids.length);
  assert.ok(rows.every((r) => /fedex/i.test(r.hay)));
  assert.deepEqual(searchJobIds(db, "zzzz-no-such-thing"), []);
});

test("inspectTableSql lists objects for sqlite_master and samples other tables", () => {
  assert.match(inspectTableSql("sqlite_master"), /FROM sqlite_master WHERE type IN/);
  assert.equal(inspectTableSql("companies"), "SELECT * FROM companies LIMIT 50;");
});

test("sql.js versions match: npm (tests), cdnjs script tag and SQL_JS_CDN (browser)", () => {
  const root = new URL("../../", import.meta.url);
  const npmVersion = JSON.parse(fs.readFileSync(new URL("package.json", root), "utf8")).devDependencies["sql.js"];
  const html = fs.readFileSync(new URL("docs/index.html", root), "utf8");
  const [, tagVersion] = /cdnjs\.cloudflare\.com\/ajax\/libs\/sql\.js\/([\d.]+)\//.exec(html) ?? [];
  assert.equal(tagVersion, npmVersion, "docs/index.html <script> tag");
  assert.equal(SQL_JS_CDN, `https://cdnjs.cloudflare.com/ajax/libs/sql.js/${npmVersion}/`, "SQL_JS_CDN in docs/js/db.js");
});
