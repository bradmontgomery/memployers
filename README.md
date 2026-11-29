# MEMployers 2026 🎯

[![CI & Pages](https://github.com/bradmontgomery/memployers/actions/workflows/ci.yml/badge.svg)](https://github.com/bradmontgomery/memployers/actions/workflows/ci.yml)

**Who's hiring for IT in Greater Memphis, for which skills, and what they pay.**

Live at **[bradmontgomery.net/memployers](https://bradmontgomery.net/memployers)**.

- **Static site:** there's no server. The browser downloads one SQLite file and queries it with [sql.js](https://sql.js.org/) (SQLite compiled to WebAssembly).
- **Audience:** job seekers, career changers, and anyone sizing up the local tech market.
- **Data source:** employer profiles, IT job postings, tech-stack tags and salary benchmarks were compiled by a **Gemini** deep-research agent ([research conversation](https://share.gemini.google/Xr6gA1cK2fxj)), and the first version of the site was built with **Gemini 4 Argon**. New research arrives as weekly SQL patches; see [Weekly updates](#-weekly-updates).

---

## 🧭 What's on the site

| Tab | What you can do |
|---|---|
| 🎯 **Skills & matches** | Pick your skills (or start from a profile, or paste résumé keywords). See matching employers and open roles, and the next skill that would unlock the most roles. Below that: a skill ↔ employer network, a skills × top-employers heatmap, and a card for every tracked skill. |
| 📊 **Pay & market** | Demand vs. pay by skill, pay range by role type (every posting is a dot), published salary benchmarks, and tech jobs by industry. |
| 🗺️ **Corridors & rules** | A schematic map of the local tech corridors, each corridor's employers and skills, the on-site/hybrid/remote split, and residency, radius and clearance rules. |
| 🏢 **Employers** | Filter and sort every tracked employer. |
| 💼 **Jobs** | Search and filter open postings as cards or a table; download CSV. **Show closed postings** adds closed ones, marked "Closed". |
| 🔬 **SQL workbench** | Run ready-made questions or your own SQL against the database, in the browser. Export results as CSV, or download the `.db`. |

Every count on the page is computed from the database at load time; nothing is hard-coded.

---

## 🛠️ Developer setup

**You need:**

- [uv](https://docs.astral.sh/uv/). It installs Python 3.12 and the Python tools on first use. You don't need the `sqlite3` CLI.
- Node.js **22.8+**, only for the front-end checks (`make js-*`, `make smoke`). `npm ci` runs automatically.
- Network access for `make smoke` and local preview: the page loads sql.js from cdnjs.

**First run:**

```bash
git clone https://github.com/bradmontgomery/memployers.git
cd memployers
make serve      # builds the DB, then serves docs/ at http://127.0.0.1:8080
make ci         # everything CI runs; should pass on a fresh clone
```

> 💡 Open the site through `make serve`, not by double-clicking `docs/index.html`. Browsers block loading the database from a `file://` page.

---

## 🧰 Make targets

Run `make help` for this list from the Makefile itself.

**Build & preview**

| Target | What it does |
|---|---|
| `make build` (also plain `make` or `make all`) | `db` → `bundle` → `verify`: the full build. |
| `make db` | Rebuild `memphis_it_jobs_2026.db` from `memphis_it_jobs_2026.sql` plus every `weekly_delta_*.sql` (oldest first), then enrich it with the taxonomy. Only reruns when an input changed. |
| `make apply-delta DELTA=weekly_delta_YYYY_MM_DD.sql` | Apply one delta to the existing DB (keeps a `.db.backup`), then re-enrich. |
| `make bundle` | Copy the DB into `docs/`, where the browser loads it. |
| `make verify` | Check DB integrity, that every open job has at least one skill, that every ready-made SQL question returns rows, and that `docs/` has the current DB and site files. |
| `make serve` | Build, then serve `docs/` at `http://127.0.0.1:8080` (`PORT=` to change). |
| `make clean` | Delete generated databases and test/coverage output. |

> 🛡️ Building is all-or-nothing: the DB is written to a temp file and swapped in only if every script succeeds. A bad delta leaves the existing DB untouched.

**Python checks** (`src/`, `tests/`, `tools/`)

| Target | What it does |
|---|---|
| `make lint` | ruff lint + format check |
| `make format` | ruff auto-fix + format |
| `make typecheck` | ty |
| `make test` | pytest with branch coverage; fails below 90% |
| `make crap` | Runs `test`, then fails if any function's CRAP score (complexity × missing coverage) is over 30 |

**Front-end checks** (`docs/js/`, `tests/js/`, `tests/e2e/`)

| Target | What it does |
|---|---|
| `make js-lint` | ESLint; cyclomatic complexity ≤ 10, nesting ≤ 4 |
| `make js-typecheck` | `tsc --checkJs` in strict mode, driven by JSDoc types (`docs/js/types.js`) |
| `make js-test` | `node:test` on the data and logic modules against the built DB; fails below 90% line/branch/function coverage |
| `make smoke` | Playwright: builds, serves, and drives every tab in headless Chromium |

**Everything**

| Target | What it does |
|---|---|
| `make ci` | `lint typecheck test crap build js-lint js-typecheck js-test smoke`: exactly what CI runs |

**Notes on the quality gates:**

- **CRAP for JS:** `tools/crap.py` scores Python only. On the JS side the same risk is held down by its two parts: complexity ≤ 10 (ESLint) and ≥ 90% coverage of the logic modules. View code (HTML templates, SVG charts) is covered by the Playwright smoke tests instead.
- **New JS logic module?** Node's built-in coverage only counts files a test imports. Add a `tests/js/<module>.test.js` *and* a `--test-coverage-include` entry in `package.json`.

---

## 📅 Weekly updates

The research agent sends a SQL patch each week, named `weekly_delta_YYYY_MM_DD.sql`.

1. **Drop it in the repo root** on a new branch.
2. **Build and check it:** `make build`. This replays the baseline plus every delta, so a broken script fails here. (`make apply-delta DELTA=…` is the quicker option when you just want to try one patch on your current DB.)
3. **Look at it:** `make serve`, then check the summary sentence, the Jobs tab and the Employers tab.
4. **Run the gates:** `make ci`. `verify` fails if a new open job has no skill; fix that by adding a pattern in `taxonomy/skills.toml`.
5. **Commit only the delta** (and any taxonomy changes). The `.db` files are generated and gitignored.
6. **Open a PR, then merge.** CI rebuilds from the committed SQL and deploys to Pages.

**Taxonomy** lives in `taxonomy/*.toml`. Edit these by hand to change how postings get classified:

| File | Holds |
|---|---|
| `skills.toml` | Skill categories and skills, each with the regex patterns that tag postings |
| `corridors.toml` | Geographic corridors and their map positions |
| `sectors.toml` | Industry groups |
| `queries.toml` | The ready-made questions in the SQL workbench |

---

## 🚀 CI & deployment

`.github/workflows/ci.yml` runs on every push and pull request.

| Job | When | What it does |
|---|---|---|
| **Lint, test, build** | always | `make clean && make ci`: a fresh DB build from the committed SQL, then every check above. Uploads the Playwright report if something fails. |
| **Deploy to GitHub Pages** | pushes to `main` only | Publishes the freshly built `docs/` to bradmontgomery.net/memployers. |

- **Pages setup:** *Settings → Pages → Source* must be **GitHub Actions**. The `github-pages` environment only accepts deployments from `main`.
- **Pinned actions:** every action is pinned to a commit SHA.
- **Dependabot** (`.github/dependabot.yml`) proposes weekly grouped updates for actions, npm and uv. It waits 14 days after a release, and ignores:
  - **sql.js:** see the version pin below.
  - **Major `@types/node` updates:** these stay on the Node version CI runs.

---

## 🧱 How the front end is built

No bundler and no framework: plain ES modules in `docs/js/`, type-checked from JSDoc.

| Module | Job |
|---|---|
| `main.js` | Entry point: opens the DB, renders every tab, wires events and the theme toggle |
| `db.js` | sql.js wrappers: open the DB, run queries, job search |
| `hydrate.js` | Turns DB rows into the in-memory dataset (open jobs in `jobs`, closed jobs in `closed_jobs`) |
| `logic.js` | Pure matching, filtering, sorting and CSV helpers |
| `format.js` | Escaping and number/currency formatting |
| `palette.js` | Colour and scale helpers shared by views and charts |
| `state.js`, `dom.js`, `types.js` | Shared state, DOM helpers, JSDoc typedefs |
| `views/*.js` | One module per tab, plus `modals.js` and the shared snippets in `html.js` |
| `charts.js` | Zero-dependency SVG charts |

**Design system** (`docs/styles.css`):

- **Tokens:** colours, type sizes and radii are CSS custom properties on `:root`.
- **Themes:** dark mode is its own chosen palette, not an inversion. The OS setting decides until someone uses the toggle; the choice is saved in `localStorage`.
- **Type:** Atkinson Hyperlegible Next, on a 13 / 16 / 20 / 25 / 31px scale. Nothing smaller than 13px.
- **Colour rules for charts:**
  - Skill categories use six slots (`--cat-1` … `--cat-6`), checked for colour-blind separation in both themes. They mean skill categories everywhere and nothing else.
  - Quantities use one blue ramp (`--seq-1` … `--seq-5`).
  - Text always uses text colours; identity colour goes on a dot or mark beside it.
- **Accessibility:** cards and chart marks are focusable and open with Enter. Focus is always visible, contrast meets WCAG AA, and reduced-motion settings are respected.

**sql.js version pin.** One version must match in three places; a unit test (`tests/js/db.test.js`) fails if they drift:

1. `docs/index.html`: the cdnjs `<script>` tag
2. `docs/js/db.js`: `SQL_JS_CDN`
3. `package.json`: the npm `sql.js` dev dependency (used only by Node tests)

---

## 🗂️ Where things live

| Path | Contents |
|---|---|
| `memphis_it_jobs_2026.sql`, `weekly_delta_*.sql` | Research data: the baseline plus weekly patches |
| `taxonomy/*.toml` | Skills, corridors, sectors and ready-made queries |
| `src/memployers/` | Build pipeline: `database` (build, apply deltas), `enrich` (taxonomy tables and views), `verify`, `cli` |
| `tools/crap.py` | The CRAP report behind `make crap` |
| `docs/` | The static site served by GitHub Pages. The `.db` copied here is generated and gitignored. |
| `tests/` | pytest suites for the Python package |
| `tests/js/`, `tests/e2e/` | `node:test` unit tests for the JS modules; Playwright smoke tests |
| `.github/` | CI workflow and Dependabot config |
| `AGENTS.md` | Rules for AI agents working in this repo (commit trailers) |

---

## ⭐ Star history

Just in case anyone ever finds this.

<a href="https://www.star-history.com/?repos=bradmontgomery%2Fmemployers&type=date&legend=bottom-right">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=bradmontgomery/memployers&type=date&theme=dark&legend=bottom-right" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=bradmontgomery/memployers&type=date&legend=bottom-right" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=bradmontgomery/memployers&type=date&legend=bottom-right" />
 </picture>
</a>
