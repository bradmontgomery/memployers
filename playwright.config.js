// Browser smoke tests for the static site. `make smoke` builds docs/ first.
// Needs network access: sql.js loads from cdnjs, as it does on the live site.
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.SMOKE_PORT || 8765);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1400, height: 1000 }, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1400, height: 1000 } } }],
  webServer: {
    command: `uv run python -m http.server ${PORT} --bind 127.0.0.1 --directory docs`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    stderr: "ignore"
  }
});
