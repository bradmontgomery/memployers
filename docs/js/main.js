/**
 * Entry point: load the SQLite DB with sql.js, build the dataset, render every tab, wire events.
 *
 * sql.js comes from a classic <script> tag (cdnjs) that runs before this module and defines
 * `globalThis.initSqlJs`.
 */
import { setLoaded, STATE, DEFAULT_CORRIDOR_ID } from "./state.js";
import { byId, data, field, onClickAll } from "./dom.js";
import { escHtml } from "./format.js";
import { openDatabase } from "./db.js";
import { hydrate } from "./hydrate.js";
import { populateFilterDropdowns, renderKpiRibbon } from "./views/summary.js";
import {
  addSkillsFromText,
  refreshCandidate,
  renderCandidateMatchResults,
  renderCandidateSkillSelector,
  selectCandidateSkills
} from "./views/candidate.js";
import { renderHeatmapSection, renderNetworkSection, setNetworkCategory } from "./views/network.js";
import { renderSkillsCatalog } from "./views/catalog.js";
import { renderMarketVisualizations } from "./views/market.js";
import { renderCorridorsTab } from "./views/corridors.js";
import { bindCompanyFilters, renderCompaniesDirectory } from "./views/companies.js";
import { bindJobFilters, renderJobsExplorer, searchJobs } from "./views/jobs.js";
import { bindSqlWorkbench, renderSqlWorkbench } from "./views/sql.js";
import { closeModal } from "./views/modals.js";

/**
 * Explain a failed load, with the fix for the usual local-development causes.
 * @param {unknown} err
 */
function showLoadError(err) {
  console.error("Failed to load the jobs database:", err);
  byId("wasm-engine-badge").textContent = "⚠️ Database not loaded";
  const hint =
    window.location.protocol === "file:"
      ? "Browsers block loading the database from a local file. Run <code>make serve</code> and open http://127.0.0.1:8080."
      : "Check your connection and reload. If you're developing locally, run <code>make build</code>, then <code>make serve</code>.";
  const message = err instanceof Error ? err.message : String(err);
  byId("kpi-ribbon").innerHTML =
    `<p class="summary-line">⚠️ Couldn't load the jobs database: ${escHtml(message)}. ${hint}</p>`;
}

async function initApp() {
  try {
    const initSqlJs = /** @type {any} */ (globalThis).initSqlJs;
    if (typeof initSqlJs !== "function") {
      throw new Error("The SQLite WebAssembly library (sql.js) did not load from cdnjs.");
    }
    const { db, bytes } = await openDatabase(initSqlJs, fetch);
    setLoaded(hydrate(db), db);
    byId("wasm-engine-badge").textContent = `Database loaded (${Math.round(bytes / 1024)} KB)`;
  } catch (err) {
    showLoadError(err);
    return;
  }

  renderKpiRibbon();
  populateFilterDropdowns();
  bindEvents();

  renderCandidateSkillSelector();
  renderCandidateMatchResults();
  renderNetworkSection();
  renderHeatmapSection();
  renderSkillsCatalog();
  renderMarketVisualizations();
  renderCorridorsTab();
  renderCompaniesDirectory();
  renderJobsExplorer();
  renderSqlWorkbench();
}

// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------

const THEME_KEY = "memployers-theme";

/** @returns {"light" | "dark"} the theme in effect: the user's pick, else the OS setting */
function effectiveTheme() {
  const picked = document.documentElement.dataset.theme;
  if (picked === "light" || picked === "dark") return picked;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function showThemeLabel() {
  byId("theme-icon").textContent = effectiveTheme() === "dark" ? "☀️ Light" : "🌙 Dark";
}

/** @param {"light" | "dark"} theme */
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage blocked: the choice lasts for this page view only */
  }
  showThemeLabel();
}

/** Apply a theme saved on an earlier visit, if any. */
function restoreTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
  } catch {
    /* storage blocked: follow the OS */
  }
}
restoreTheme();

/** @param {string} tabId */
function switchTab(tabId) {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    const isActive = data(btn, "tab") === tabId;
    btn.classList.toggle("active", isActive);
    if (isActive) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  document.querySelectorAll(".tab-pane").forEach((pane) => {
    pane.classList.toggle("active", pane.id === tabId);
  });
}

/** Tabs, theme toggle, global search, and closing the modal. */
function bindChrome() {
  onClickAll(document, ".nav-tab", (btn) => switchTab(data(btn, "tab")));

  byId("theme-toggle-btn").addEventListener("click", () => {
    setTheme(effectiveTheme() === "dark" ? "light" : "dark");
  });
  showThemeLabel();

  const globalInput = field("global-search-input");
  globalInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const val = globalInput.value.trim();
    field("job-filter-search").value = val;
    switchTab("tab-jobs");
    searchJobs(val);
  });

  byId("detail-modal-close").addEventListener("click", closeModal);
  byId("detail-modal-backdrop").addEventListener("click", (e) => {
    if (/** @type {HTMLElement} */ (e.target).id === "detail-modal-backdrop") closeModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && byId("detail-modal-backdrop").classList.contains("open")) closeModal();
  });
}

/** Personas, clear button and résumé keyword extraction. */
function bindCandidate() {
  onClickAll(document, ".persona-btn", (btn) => selectCandidateSkills(data(btn, "skills").split(",").filter(Boolean)));

  byId("clear-candidate-skills-btn").addEventListener("click", () => {
    STATE.selectedCandidateSkills.clear();
    refreshCandidate();
  });

  const resumeInput = field("resume-skill-input");
  const runResumeExtract = () => addSkillsFromText(resumeInput.value || "");
  byId("parse-resume-btn").addEventListener("click", runResumeExtract);
  resumeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") runResumeExtract();
  });
}

/** Network category filter/reset, catalog filters, corridor reset. */
function bindExplorers() {
  byId("network-category-filter").addEventListener("change", (e) =>
    setNetworkCategory(/** @type {HTMLSelectElement} */ (e.target).value)
  );
  byId("reset-network-btn").addEventListener("click", () => {
    field("network-category-filter").value = "ALL";
    setNetworkCategory("ALL");
  });

  byId("catalog-skill-category").addEventListener("change", renderSkillsCatalog);
  byId("catalog-skill-sort").addEventListener("change", renderSkillsCatalog);

  byId("corridor-reset-btn").addEventListener("click", () => {
    STATE.selectedCorridorId = DEFAULT_CORRIDOR_ID;
    renderCorridorsTab();
  });
}

function bindEvents() {
  bindChrome();
  bindCandidate();
  bindExplorers();
  bindCompanyFilters();
  bindJobFilters();
  bindSqlWorkbench();
}

document.addEventListener("DOMContentLoaded", initApp);
