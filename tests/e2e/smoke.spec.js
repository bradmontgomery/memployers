// Smoke tests: the site boots from SQLite, every tab renders, and the main interactions work.
import { test, expect } from "@playwright/test";

/** @type {string[]} */
let problems = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()}`);
  });
  await page.goto("/");
  await expect(page.locator("#wasm-engine-badge")).toContainText("Ready");
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} tab
 */
const openTab = (page, tab) => page.click(`.nav-tab[data-tab="${tab}"]`);

/** @param {import("@playwright/test").Locator} loc */
const count = async (loc) => Number((await loc.textContent())?.trim());

test("header counts and KPI ribbon come from the database", async ({ page }) => {
  expect(await count(page.locator("#nav-count-jobs"))).toBeGreaterThan(0);
  expect(await count(page.locator("#nav-count-companies"))).toBeGreaterThan(0);
  await expect(page.locator("#kpi-ribbon .kpi-card")).toHaveCount(5);
});

test("skills tab: picker, matches, network, heatmap and catalog render", async ({ page }) => {
  await expect(page.locator("#candidate-skill-selector .candidate-chip.selected")).toHaveCount(5);
  await expect(page.locator("#candidate-match-results .open-job-modal").first()).toBeVisible();
  await expect(page.locator("#skill-employer-network-chart svg")).toBeVisible();
  await expect(page.locator("#skill-employer-heatmap table")).toBeVisible();
  expect(await page.locator("#skills-catalog-grid .entity-card").count()).toBeGreaterThan(10);
});

test("candidate matcher: clear, persona and résumé keywords", async ({ page }) => {
  await page.click("#clear-candidate-skills-btn");
  await expect(page.locator(".candidate-chip.selected")).toHaveCount(0);
  await expect(page.locator("#candidate-match-results")).toContainText("Select one or more skills");

  await page.locator(".persona-btn").first().click();
  expect(await page.locator(".candidate-chip.selected").count()).toBeGreaterThan(0);

  await page.click("#clear-candidate-skills-btn");
  await page.fill("#resume-skill-input", "python, kubernetes");
  await page.click("#parse-resume-btn");
  await expect(page.locator('.candidate-chip.selected[data-id="python"]')).toBeVisible();
});

test("network: clicking a skill isolates it and the banner clears it", async ({ page }) => {
  await page.locator(".net-skill-node").first().click();
  await expect(page.locator("#network-selection-banner")).toBeVisible();
  await page.click("#banner-clear-btn");
  await expect(page.locator("#network-selection-banner")).toBeHidden();
});

test("market and corridors tabs draw their charts", async ({ page }) => {
  await openTab(page, "tab-market");
  for (const id of ["skill-bubble-chart", "classification-range-chart", "benchmark-comparison-chart"]) {
    await expect(page.locator(`#${id} svg`)).toBeVisible();
  }
  await openTab(page, "tab-corridors");
  await expect(page.locator("#memphis-corridor-map svg")).toBeVisible();
  await page.locator(".corridor-map-node").nth(1).click();
  await expect(page.locator("#corridor-inspector-panel h3")).not.toBeEmpty();
});

test("companies tab filters and opens a company modal", async ({ page }) => {
  await openTab(page, "tab-companies");
  const cards = page.locator("#companies-grid .entity-card");
  const total = await cards.count();
  await page.selectOption("#comp-filter-status", "WATCHLIST");
  expect(await cards.count()).toBeLessThan(total);
  await page.click("#comp-filter-reset");
  await expect(cards).toHaveCount(total);

  await cards.first().click();
  await expect(page.locator("#detail-modal-backdrop")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail-modal-backdrop")).not.toHaveClass(/open/);
});

test("jobs tab: SQLite search, table view and job modal", async ({ page }) => {
  await openTab(page, "tab-jobs");
  const cards = page.locator("#jobs-results-container .entity-card");
  const total = await cards.count();
  await page.fill("#job-filter-search", "FedEx");
  await expect.poll(() => cards.count()).toBeLessThan(total);
  await page.click("#job-filter-reset");
  await expect(cards).toHaveCount(total);

  await page.click("#view-jobs-table-btn");
  await expect(page.locator("#jobs-results-container table tbody tr")).toHaveCount(total);
  await page.locator("#jobs-results-container tbody tr").first().click();
  await expect(page.locator("#detail-modal-body h2")).not.toBeEmpty();
});

test("global search jumps to jobs with the query applied", async ({ page }) => {
  await page.fill("#global-search-input", "python");
  await page.press("#global-search-input", "Enter");
  await expect(page.locator("#tab-jobs")).toHaveClass(/active/);
  await expect(page.locator("#job-filter-search")).toHaveValue("python");
});

test("SQL workbench runs curated, inspector and custom queries", async ({ page }) => {
  await openTab(page, "tab-sql");
  await expect(page.locator("#sql-status-bar")).toContainText("Returned");
  expect(await page.locator("#sql-results-table-wrap tbody tr").count()).toBeGreaterThan(0);

  await page.locator(".sql-table-chip").first().click();
  await expect(page.locator("#sql-active-title")).toContainText("Inspecting");

  await page.fill("#sql-editor-textarea", "SELECT COUNT(*) AS n FROM v_jobs_enriched WHERE is_active = 1");
  await page.click("#run-sql-btn");
  const n = Number(await page.locator("#sql-results-table-wrap tbody td").first().textContent());
  expect(n).toBe(await count(page.locator("#nav-count-jobs")));

  await page.fill("#sql-editor-textarea", "SELEC nope");
  await page.click("#run-sql-btn");
  await expect(page.locator("#sql-status-bar")).toContainText("SQL Error");
});

test("CSV export downloads the filtered jobs", async ({ page }) => {
  await openTab(page, "tab-jobs");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#export-jobs-csv-btn")]);
  expect(download.suggestedFilename()).toBe("memphis_it_jobs_2026_filtered.csv");
});
