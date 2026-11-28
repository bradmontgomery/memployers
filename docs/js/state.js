/**
 * App-wide state: the loaded dataset and database (set once at startup) and the UI selections.
 * ES module bindings are live, so `import { DATA } from "./state.js"` always sees the current value.
 */

/** @typedef {import("./types.js").Dataset} Dataset */
/** @typedef {import("./db.js").Database} Database */

/** @type {Dataset} */
export let DATA = /** @type {Dataset} */ (/** @type {unknown} */ (null));
/** @type {Database | null} */
export let WASM_DB = null;

/**
 * @param {Dataset} data
 * @param {Database} db
 */
export function setLoaded(data, db) {
  DATA = data;
  WASM_DB = db;
}

export const DEFAULT_CORRIDOR_ID = "south_metro_xai_desoto";
export const DEFAULT_CANDIDATE_SKILLS = ["python", "llms_agentic_ai", "sql_databases", "cloud_gcp", "kubernetes_containers"];

export const STATE = {
  selectedCandidateSkills: new Set(DEFAULT_CANDIDATE_SKILLS),
  networkCategory: "ALL",
  /** @type {import("./logic.js").NetworkNode | null} */
  networkActiveNode: null,
  selectedCorridorId: DEFAULT_CORRIDOR_ID,
  /** @type {"cards" | "table"} */
  jobViewMode: "cards",
  /** @type {number[] | null} ids from the SQLite text search; null when no search is active */
  wasmSearchJobIds: null,
  /** @type {import("./db.js").SqlResult | null} */
  lastSqlResult: null
};
