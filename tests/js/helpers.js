// Shared fixtures for the node:test suites: a sql.js DB opened on the built docs/ database.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import initSqlJs from "sql.js";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DOCS_DB = path.join(REPO_ROOT, "docs", "memphis_it_jobs_2026.db");

/** @type {import("sql.js").SqlJsStatic | null} */
let SQL = null;

/** Open a fresh in-memory copy of the built database (run `make build` first). */
export async function openBuiltDb() {
  SQL ??= await initSqlJs();
  return new SQL.Database(fs.readFileSync(DOCS_DB));
}

/** An empty in-memory database for SQL-level tests. */
export async function openEmptyDb() {
  SQL ??= await initSqlJs();
  return new SQL.Database();
}
