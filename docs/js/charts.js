/**
 * Zero-dependency SVG/HTML charts: skill-employer network, heatmap, bubble plot, pay ranges,
 * benchmark comparison and the corridor map. Each `render*` function fills a container element.
 *
 * Conventions (from the dataviz rules):
 * - Colours are CSS custom properties, so light/dark switch without a redraw. SVG presentation
 *   attributes can't read var(), so colours go in `style`.
 * - Gridlines are solid hairlines (--grid); text wears text tokens (--ink/--ink-2/--silt), never a
 *   series colour; identity colour sits on the mark.
 * - Every interactive mark is focusable, shows its tooltip on focus as well as hover, and opens on
 *   Enter/Space. Values in tooltips are also readable elsewhere (cards, tables, the inspector).
 */
import { escHtml, fmtCurrency, fmtShortK } from "./format.js";
import { data as dataAttr } from "./dom.js";
import { categoryVar, heatStep, niceRange } from "./palette.js";

/** @typedef {import("./types.js").Dataset} Dataset */
/** @typedef {import("./types.js").Skill} Skill */
/** @typedef {import("./logic.js").NetworkNode} NetworkNode */
/**
 * @typedef {object} NetworkLink
 * @property {string} skill_id
 * @property {string} skill_name
 * @property {string} category
 * @property {string} company_name
 * @property {number} weight
 * @property {number} job_count
 */

// ---------------------------------------------------------------------------
// Shared pieces: tooltip, focusable marks, axes, legend
// ---------------------------------------------------------------------------

/**
 * Show the shared tooltip near a point, kept inside the viewport.
 * @param {{clientX: number, clientY: number}} point  a mouse event, or a point from an element's box
 * @param {string} html
 */
export function showTooltip(point, html) {
  const el = document.getElementById("chart-tooltip");
  if (!el) return;
  el.innerHTML = html;
  el.style.display = "block";
  const pad = 14;
  const rect = el.getBoundingClientRect();
  let x = point.clientX + pad;
  let y = point.clientY + pad;
  if (x + rect.width > window.innerWidth - 12) x = point.clientX - rect.width - pad;
  if (y + rect.height > window.innerHeight - 12) y = point.clientY - rect.height - pad;
  el.style.left = Math.max(8, x) + "px";
  el.style.top = Math.max(8, y) + "px";
}

export function hideTooltip() {
  const el = document.getElementById("chart-tooltip");
  if (el) el.style.display = "none";
}

/**
 * @param {string} title
 * @param {string[]} lines  already-escaped HTML lines
 * @param {string} [hint]
 */
function tip(title, lines, hint = "") {
  return `<div class="tt-title">${escHtml(title)}</div>${lines.map((l) => `<div>${l}</div>`).join("")}${hint ? `<div class="tt-hint">${escHtml(hint)}</div>` : ""}`;
}

/**
 * Hover + keyboard behaviour for one mark: tooltip on hover/focus, `onActivate` on click/Enter/Space.
 * @param {Element} el
 * @param {() => string} tooltipHtml
 * @param {(() => void) | null} onActivate
 */
function bindMark(el, tooltipHtml, onActivate) {
  el.addEventListener("mouseenter", (e) => showTooltip(/** @type {MouseEvent} */ (e), tooltipHtml()));
  el.addEventListener("mousemove", (e) => showTooltip(/** @type {MouseEvent} */ (e), tooltipHtml()));
  el.addEventListener("mouseleave", hideTooltip);
  el.addEventListener("focus", () => {
    const r = el.getBoundingClientRect();
    showTooltip({ clientX: r.right, clientY: r.top }, tooltipHtml());
  });
  el.addEventListener("blur", hideTooltip);
  if (!onActivate) return;
  el.addEventListener("click", () => {
    hideTooltip();
    onActivate();
  });
  el.addEventListener("keydown", (e) => {
    const key = /** @type {KeyboardEvent} */ (e).key;
    if (key !== "Enter" && key !== " ") return;
    e.preventDefault();
    hideTooltip();
    onActivate();
  });
}

/**
 * Attributes that make an SVG group behave like a button for keyboard and screen-reader users.
 * @param {string} label
 */
function focusable(label) {
  return `tabindex="0" role="button" aria-label="${escHtml(label)}"`;
}

/**
 * Vertical gridlines with $ labels along the bottom.
 * @param {(v: number) => number} x
 * @param {number[]} ticks
 * @param {number} top
 * @param {number} bottom
 */
function payGridX(x, ticks, top, bottom) {
  return ticks
    .map(
      (v) => `
      <line x1="${x(v)}" y1="${top}" x2="${x(v)}" y2="${bottom}" style="stroke:var(--grid)" stroke-width="1" />
      <text x="${x(v)}" y="${bottom + 18}" text-anchor="middle" style="fill:var(--silt)" font-size="13">${fmtShortK(v)}</text>`
    )
    .join("");
}

/**
 * @param {number} lo
 * @param {number} hi
 * @param {number} step
 */
function ticksBetween(lo, hi, step) {
  /** @type {number[]} */
  const out = [];
  for (let v = lo; v <= hi; v += step) out.push(v);
  return out;
}

/**
 * An HTML legend of skill categories (always shown when a chart colours by category).
 * @param {string[]} categories
 */
function categoryLegend(categories) {
  return `<div class="legend">${categories
    .map((c) => `<span><span class="dot" style="--dot:${categoryVar(categories, c)}"></span>${escHtml(c)}</span>`)
    .join("")}</div>`;
}

/** @param {string} s */
function truncate(s, n = 28) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

// ---------------------------------------------------------------------------
// 1. Skill <-> employer network
// ---------------------------------------------------------------------------

/**
 * Whether a node is the selected one, and how opaque to draw it: nodes not linked to the
 * selection fade out.
 * @param {NetworkNode | null} activeNode
 * @param {"skill" | "company"} kind
 * @param {string} id  skill id or company name
 * @param {NetworkLink[]} links
 */
function networkNodeState(activeNode, kind, id, links) {
  if (!activeNode) return { isSelected: false, op: 1 };
  const isSelected = activeNode.type === kind && activeNode.id === id;
  const linked = (/** @type {NetworkLink} */ l) =>
    kind === "skill"
      ? l.skill_id === id && l.company_name === activeNode.id
      : l.company_name === id && l.skill_id === activeNode.id;
  const isConnected = isSelected || (activeNode.type !== kind && links.some(linked));
  return { isSelected, op: isConnected ? 1 : 0.25 };
}

/**
 * A node: a 12px invisible hit target, then the mark with a 2px surface ring.
 * @param {number} r
 * @param {string} fill  CSS colour
 * @param {boolean} isSelected
 */
function networkNodeCircle(r, fill, isSelected) {
  const ring = isSelected ? "stroke:var(--ink);stroke-width:3" : "stroke:var(--surface);stroke-width:2";
  return `<circle r="14" style="fill:transparent" /><circle r="${r}" style="fill:${fill};${ring}" />`;
}

/**
 * The top skills (in the chosen category), and the employers that use them most.
 * @param {Dataset} data
 * @param {string} category
 */
function networkModel(data, category) {
  const skills = data.skills.filter((s) => s.job_count > 0 && (category === "ALL" || s.category === category)).slice(0, 18);
  const skillIds = new Set(skills.map((s) => s.id));
  const scored = data.companies
    .map((c) => ({ company: c, weight: c.skills.filter((sk) => skillIds.has(sk.id)).reduce((n, sk) => n + Math.max(1, sk.job_count), 0) }))
    .filter((x) => x.weight > 0)
    .sort((a, b) => b.weight - a.weight || (b.company.local_tech_roles_est || 0) - (a.company.local_tech_roles_est || 0))
    .slice(0, 18)
    .map((x) => x.company);
  const compNames = new Set(scored.map((c) => c.company_name));
  /** @type {NetworkLink[]} */
  const links = skills.flatMap((sk) =>
    sk.companies
      .filter((c) => compNames.has(c.company_name))
      .map((c) => ({ skill_id: sk.id, skill_name: sk.name, category: sk.category, company_name: c.company_name, weight: Math.max(1, c.job_count), job_count: c.job_count }))
  );
  return { skills, companies: scored, links };
}

/**
 * @param {NetworkLink} lnk
 * @param {NetworkNode | null} activeNode
 */
function linkOpacity(lnk, activeNode) {
  if (!activeNode) return 0.35;
  const hit = activeNode.type === "skill" ? lnk.skill_id === activeNode.id : lnk.company_name === activeNode.id;
  return hit ? 0.85 : 0.05;
}

/**
 * Bipartite graph: top skills (left) linked to the employers that use them (right).
 * Link colour follows the skill's category; employer nodes are neutral.
 * @param {HTMLElement} container
 * @param {Dataset} data
 * @param {{category: string, activeNode: NetworkNode | null}} options
 * @param {{onNodeClick: (node: NetworkNode) => void, onLinkClick: (skillId: string, companyName: string) => void}} callbacks
 */
export function renderSkillEmployerNetwork(container, data, options, callbacks) {
  const activeNode = options.activeNode;
  const cats = Object.keys(data.skill_categories);
  const { skills, companies, links } = networkModel(data, options.category || "ALL");

  const width = 980;
  const height = Math.max(480, Math.max(skills.length, companies.length, 10) * 32 + 50);
  const leftX = 260;
  const rightX = width - 280;
  const skillStep = (height - 50) / Math.max(1, skills.length);
  const compStep = (height - 50) / Math.max(1, companies.length);
  const skillY = new Map(skills.map((sk, i) => [sk.id, 40 + i * skillStep + skillStep / 2]));
  const compY = new Map(companies.map((c, i) => [c.company_name, 40 + i * compStep + compStep / 2]));

  const paths = links
    .map((lnk, idx) => {
      const sy = /** @type {number} */ (skillY.get(lnk.skill_id));
      const cy = /** @type {number} */ (compY.get(lnk.company_name));
      const c1 = leftX + (rightX - leftX) * 0.42;
      const c2 = leftX + (rightX - leftX) * 0.58;
      const w = Math.min(6, 1.5 + lnk.weight);
      return `<path class="net-link" data-idx="${idx}" d="M ${leftX} ${sy} C ${c1} ${sy}, ${c2} ${cy}, ${rightX} ${cy}" fill="none" style="stroke:${categoryVar(cats, lnk.category)};stroke-opacity:${linkOpacity(lnk, activeNode)};stroke-width:${w};cursor:pointer" />`;
    })
    .join("");

  const skillNodes = skills
    .map((sk) => {
      const { isSelected, op } = networkNodeState(activeNode, "skill", sk.id, links);
      const r = Math.min(10, 5 + Math.sqrt(sk.job_count));
      return `
      <g class="net-skill-node" data-id="${escHtml(sk.id)}" transform="translate(${leftX}, ${skillY.get(sk.id)})" style="cursor:pointer;opacity:${op}" ${focusable(`${sk.name}: ${sk.job_count} open roles at ${sk.total_company_count} employers`)}>
        ${networkNodeCircle(r, categoryVar(cats, sk.category), isSelected)}
        <text x="-18" y="5" text-anchor="end" style="fill:var(--ink)" font-size="14" font-weight="${isSelected ? 700 : 400}">${escHtml(truncate(sk.name, 30))}</text>
      </g>`;
    })
    .join("");

  const compNodes = companies
    .map((c) => {
      const { isSelected, op } = networkNodeState(activeNode, "company", c.company_name, links);
      const r = Math.min(10, 5 + Math.sqrt(c.cataloged_jobs_count || 1));
      return `
      <g class="net-comp-node" data-name="${escHtml(c.company_name)}" transform="translate(${rightX}, ${compY.get(c.company_name)})" style="cursor:pointer;opacity:${op}" ${focusable(`${c.company_name}: ${c.cataloged_jobs_count} open roles`)}>
        ${networkNodeCircle(r, "var(--ink-2)", isSelected)}
        <text x="18" y="5" style="fill:var(--ink)" font-size="14" font-weight="${isSelected ? 700 : 400}">${escHtml(truncate(c.company_name, 30))}</text>
      </g>`;
    })
    .join("");

  container.innerHTML = `
    ${categoryLegend(cats)}
    <div class="svg-chart-container chart-scroll">
      <svg viewBox="0 0 ${width} ${height}" style="max-width:${width}px" role="group" aria-label="Skills linked to the employers that use them">
        <text x="${leftX - 18}" y="18" text-anchor="end" style="fill:var(--silt)" font-size="13" font-weight="700">Skill</text>
        <text x="${rightX + 18}" y="18" style="fill:var(--silt)" font-size="13" font-weight="700">Employer</text>
        <g>${paths}</g><g>${skillNodes}</g><g>${compNodes}</g>
      </svg>
    </div>`;

  bindNetwork(container, data, links, callbacks);
}

/**
 * @param {HTMLElement} container
 * @param {Dataset} data
 * @param {NetworkLink[]} links
 * @param {{onNodeClick: (node: NetworkNode) => void, onLinkClick: (skillId: string, companyName: string) => void}} callbacks
 */
function bindNetwork(container, data, links, callbacks) {
  container.querySelectorAll(".net-skill-node").forEach((el) => {
    const sk = /** @type {Skill} */ (data.skills.find((s) => s.id === dataAttr(el, "id")));
    bindMark(
      el,
      () => tip(sk.name, [escHtml(sk.category), `<b>${sk.job_count}</b> open roles at <b>${sk.total_company_count}</b> employers`, `Average pay ${fmtCurrency(sk.avg_salary_usd)}`], "Select to isolate its employers"),
      () => callbacks.onNodeClick({ type: "skill", id: sk.id })
    );
  });
  container.querySelectorAll(".net-comp-node").forEach((el) => {
    const name = dataAttr(el, "name");
    const comp = /** @type {import("./types.js").Company} */ (data.companies.find((c) => c.company_name === name));
    bindMark(
      el,
      () => tip(comp.company_name, [escHtml(comp.sector), escHtml(comp.sub_market_corridor), `<b>${comp.cataloged_jobs_count}</b> open roles · <b>${comp.skills.length}</b> skills`], "Select to isolate its skills"),
      () => callbacks.onNodeClick({ type: "company", id: name })
    );
  });
  container.querySelectorAll(".net-link").forEach((el) => {
    const lnk = links[parseInt(dataAttr(el, "idx"), 10)];
    bindMark(
      el,
      () => tip(`${lnk.skill_name} at ${lnk.company_name}`, [lnk.job_count > 0 ? `<b>${lnk.job_count}</b> open roles` : "In the employer's known stack; no open role"], "Select to see the roles"),
      () => callbacks.onLinkClick(lnk.skill_id, lnk.company_name)
    );
  });
}

// ---------------------------------------------------------------------------
// 2. Skill x top employer heatmap (one-hue sequential scale, see .hm-1..5 in styles.css)
// ---------------------------------------------------------------------------

/**
 * @param {Skill} sk
 * @param {import("./types.js").Company} emp
 */
function heatCell(sk, emp) {
  const match = emp.skills.find((s) => s.id === sk.id);
  const n = match ? match.job_count : 0;
  const attrs = `data-skill="${escHtml(sk.id)}" data-comp="${escHtml(emp.company_name)}" data-count="${n}"`;
  if (n > 0) {
    return `<td class="hm-cell hm-${heatStep(n)}" ${attrs} tabindex="0" aria-label="${escHtml(`${sk.name} at ${emp.company_name}: ${n} open roles`)}">${n}</td>`;
  }
  if (match) {
    return `<td class="hm-cell hm-note" ${attrs} tabindex="0" aria-label="${escHtml(`${sk.name} at ${emp.company_name}: in stack, no open role`)}">•</td>`;
  }
  return `<td class="hm-empty"></td>`;
}

/**
 * Skill x top-employer matrix of open-role counts (• = in the stack, no open role).
 * @param {HTMLElement} container
 * @param {Dataset} data
 * @param {{onCellClick: (skillId: string, companyName: string) => void, onSkillClick: (skillId: string) => void, onCompanyClick: (companyName: string) => void}} callbacks
 */
export function renderSkillEmployerHeatmap(container, data, callbacks) {
  const cats = Object.keys(data.skill_categories);
  const topSkills = data.skills.filter((s) => s.job_count > 0).slice(0, 20);
  const topEmployers = data.companies
    .filter((c) => !c.is_watchlist_only && c.cataloged_jobs_count > 0)
    .sort((a, b) => b.cataloged_jobs_count - a.cataloged_jobs_count || (b.local_tech_roles_est || 0) - (a.local_tech_roles_est || 0))
    .slice(0, 22);

  const thead = `<thead><tr><th class="corner" scope="col">Skill</th>${topEmployers
    .map((emp) => `<th class="col-header" scope="col" data-comp="${escHtml(emp.company_name)}" tabindex="0" title="${escHtml(emp.company_name)}">${escHtml(truncate(emp.company_name, 22))}</th>`)
    .join("")}</tr></thead>`;
  const tbody = `<tbody>${topSkills
    .map(
      (sk) => `<tr>
        <th class="row-header" scope="row" data-skill="${escHtml(sk.id)}" tabindex="0"><span class="dot" style="--dot:${categoryVar(cats, sk.category)}"></span>${escHtml(sk.name)} <span class="muted num">${sk.job_count}</span></th>
        ${topEmployers.map((emp) => heatCell(sk, emp)).join("")}
      </tr>`
    )
    .join("")}</tbody>`;
  const steps = [1, 2, 3, 4, 5].map((n) => `<span><span class="swatch hm-${n}"></span>${n === 5 ? "5+" : n}</span>`).join("");

  container.innerHTML = `
    <div class="legend">Open roles: ${steps}<span><span class="swatch hm-note">•</span>in stack, none open</span></div>
    <div class="heatmap-wrapper"><table class="heatmap-table">${thead}${tbody}</table></div>`;

  container.querySelectorAll(".hm-cell").forEach((cell) => {
    const sid = dataAttr(cell, "skill");
    const cname = dataAttr(cell, "comp");
    const n = parseInt(dataAttr(cell, "count"), 10);
    const sk = /** @type {Skill} */ (data.skills.find((s) => s.id === sid));
    bindMark(
      cell,
      () => tip(cname, [escHtml(sk.name), n > 0 ? `<b>${n}</b> open roles` : "In the employer's known stack; no open role"], "Select for details"),
      () => callbacks.onCellClick(sid, cname)
    );
  });
  container.querySelectorAll(".row-header").forEach((el) => bindKeyActivate(el, () => callbacks.onSkillClick(dataAttr(el, "skill"))));
  container.querySelectorAll(".col-header").forEach((el) => bindKeyActivate(el, () => callbacks.onCompanyClick(dataAttr(el, "comp"))));
}

/**
 * Click or Enter/Space runs `fn` (for headers that have no tooltip).
 * @param {Element} el
 * @param {() => void} fn
 */
function bindKeyActivate(el, fn) {
  el.addEventListener("click", fn);
  el.addEventListener("keydown", (e) => {
    const key = /** @type {KeyboardEvent} */ (e).key;
    if (key === "Enter" || key === " ") {
      e.preventDefault();
      fn();
    }
  });
}

// ---------------------------------------------------------------------------
// 3. Demand vs. pay bubble plot
// ---------------------------------------------------------------------------

/** @param {Skill} sk */
const bubbleRadius = (sk) => Math.max(5, Math.min(20, 3 + Math.sqrt(sk.job_count) * 3));

/** @param {Skill} sk */
const bubbleLabel = (sk) => sk.name.split(/[,&(]/)[0].trim();

/**
 * Rectangles overlap?
 * @param {number[]} a  [x0, y0, x1, y1]
 * @param {number[]} b
 */
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Direct-label the busiest skills. A label sits above its bubble and is skipped when its box
 * would hit another label or another bubble. Unlabelled bubbles are named on hover/focus.
 * @param {Skill[]} skills
 * @param {(sk: Skill) => [number, number]} pos
 * @returns {Map<string, [number, number]>}  skill id -> label anchor (x, baseline y)
 */
function pickBubbleLabels(skills, pos) {
  const circles = skills.map((sk) => {
    const [cx, cy] = pos(sk);
    const r = bubbleRadius(sk);
    return { id: sk.id, box: [cx - r, cy - r, cx + r, cy + r] };
  });
  /** @type {number[][]} */
  const placed = [];
  /** @type {Map<string, [number, number]>} */
  const out = new Map();
  for (const sk of [...skills].sort((a, b) => b.job_count - a.job_count).slice(0, 12)) {
    const [cx, cy] = pos(sk);
    const baseline = cy - bubbleRadius(sk) - 6;
    const halfW = bubbleLabel(sk).length * 3.6 + 2;
    const box = [cx - halfW, baseline - 12, cx + halfW, baseline + 3];
    const hitsCircle = circles.some((c) => c.id !== sk.id && overlaps(box, c.box));
    if (hitsCircle || placed.some((p) => overlaps(box, p))) continue;
    placed.push(box);
    out.set(sk.id, [cx, baseline]);
  }
  return out;
}

/**
 * Skills plotted by employer count (x) against average pay (y); bubble area tracks open roles.
 * The busiest skills are labelled directly; the rest are named on hover/focus and in the catalog.
 * @param {HTMLElement} container
 * @param {Dataset} data
 * @param {{onSkillClick: (skillId: string) => void}} callbacks
 */
export function renderSkillBubblePlot(container, data, callbacks) {
  const cats = Object.keys(data.skill_categories);
  const skills = data.skills.filter((s) => s.avg_salary_usd && s.job_count > 0);
  const width = 820;
  const height = 440;
  const pad = { top: 40, right: 32, bottom: 56, left: 72 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const [minSal, maxSal] = niceRange(skills.map((s) => /** @type {number} */ (s.avg_salary_usd)), 25000);
  const maxComp = Math.max(5, ...skills.map((s) => s.total_company_count)) + 1;
  const x = (/** @type {number} */ v) => pad.left + (v / maxComp) * plotW;
  const y = (/** @type {number} */ v) => pad.top + plotH - ((v - minSal) / (maxSal - minSal)) * plotH;

  const yGrid = ticksBetween(minSal, maxSal, 25000)
    .map((s) => `<line x1="${pad.left}" y1="${y(s)}" x2="${width - pad.right}" y2="${y(s)}" style="stroke:var(--grid)" />
      <text x="${pad.left - 10}" y="${y(s) + 5}" text-anchor="end" style="fill:var(--silt)" font-size="13">${fmtShortK(s)}</text>`)
    .join("");
  const xStep = maxComp > 20 ? 5 : 2;
  const xGrid = ticksBetween(0, maxComp, xStep)
    .map((c) => `<text x="${x(c)}" y="${height - pad.bottom + 20}" text-anchor="middle" style="fill:var(--silt)" font-size="13">${c}</text>`)
    .join("");
  const median = data.kpis.median_salary_usd;
  const medianLine = median
    ? `<line x1="${pad.left}" y1="${y(median)}" x2="${width - pad.right}" y2="${y(median)}" style="stroke:var(--ink-2)" stroke-width="1" />
       <text x="${pad.left + 6}" y="${y(median) - 6}" style="fill:var(--ink-2);paint-order:stroke;stroke:var(--surface);stroke-width:4px" font-size="13">Median pay, all roles: ${fmtShortK(median)}</text>`
    : "";

  /** @param {Skill} sk @returns {[number, number]} */
  const pos = (sk) => [x(sk.total_company_count), y(/** @type {number} */ (sk.avg_salary_usd))];
  const labels = pickBubbleLabels(skills, pos);
  const bubbles = [...skills]
    .sort((a, b) => b.job_count - a.job_count)
    .map((sk) => {
      const r = bubbleRadius(sk);
      const [cx, cy] = pos(sk);
      return `<g class="skill-bubble" data-id="${escHtml(sk.id)}" transform="translate(${cx}, ${cy})" style="cursor:pointer" ${focusable(`${sk.name}: ${sk.total_company_count} employers, average pay ${fmtShortK(sk.avg_salary_usd)}, ${sk.job_count} open roles`)}>
        <circle r="${Math.max(12, r)}" style="fill:transparent" />
        <circle r="${r}" style="fill:${categoryVar(cats, sk.category)};fill-opacity:0.85;stroke:var(--surface);stroke-width:2" />
      </g>`;
    })
    .join("");
  const labelLayer = skills
    .filter((sk) => labels.has(sk.id))
    .map((sk) => {
      const [lx, ly] = /** @type {[number, number]} */ (labels.get(sk.id));
      return `<text x="${lx}" y="${ly}" text-anchor="middle" style="fill:var(--ink);paint-order:stroke;stroke:var(--surface);stroke-width:4px;pointer-events:none" font-size="13">${escHtml(bubbleLabel(sk))}</text>`;
    })
    .join("");

  container.innerHTML = `
    ${categoryLegend(cats)}
    <div class="svg-chart-container">
      <svg viewBox="0 0 ${width} ${height}" style="max-width:${width}px" role="group" aria-label="Skills by number of employers and average pay">
        ${yGrid}${xGrid}
        <line x1="${pad.left}" y1="${height - pad.bottom}" x2="${width - pad.right}" y2="${height - pad.bottom}" style="stroke:var(--axis)" />
        ${medianLine}
        <text x="${pad.left + plotW / 2}" y="${height - 12}" text-anchor="middle" style="fill:var(--ink-2)" font-size="13">Employers hiring for the skill</text>
        <text transform="translate(16, ${pad.top + plotH / 2}) rotate(-90)" text-anchor="middle" style="fill:var(--ink-2)" font-size="13">Average advertised pay (midpoint)</text>
        ${bubbles}
        <g aria-hidden="true">${labelLayer}</g>
      </svg>
    </div>`;

  container.querySelectorAll(".skill-bubble").forEach((el) => {
    const sk = /** @type {Skill} */ (data.skills.find((s) => s.id === dataAttr(el, "id")));
    bindMark(
      el,
      () => tip(sk.name, [escHtml(sk.category), `Average pay <b>${fmtCurrency(sk.avg_salary_usd)}</b> (${fmtShortK(sk.min_salary_usd)} to ${fmtShortK(sk.max_salary_usd)})`, `<b>${sk.total_company_count}</b> employers · <b>${sk.job_count}</b> open roles`], "Select for details"),
      () => callbacks.onSkillClick(sk.id)
    );
  });
}

// ---------------------------------------------------------------------------
// 4. Pay range by role type, with each posting as a dot
// ---------------------------------------------------------------------------

/**
 * One colour (--mark): the rows are labelled, so colour carries no identity here.
 * @param {HTMLElement} container
 * @param {Dataset} data
 * @param {{onJobClick: (job: import("./types.js").Job) => void}} callbacks
 */
export function renderClassificationRangeChart(container, data, callbacks) {
  const rows = data.views.salary_by_classification;
  const width = 780;
  const rowH = 52;
  const pad = { top: 16, right: 32, bottom: 40, left: 200 };
  const height = pad.top + pad.bottom + rows.length * rowH;
  const plotW = width - pad.left - pad.right;
  const [lo, hi] = niceRange(rows.flatMap((r) => [r.lowest_advertised_usd, r.highest_advertised_usd]), 50000);
  const x = (/** @type {number} */ v) => pad.left + ((v - lo) / (hi - lo)) * plotW;

  const body = rows
    .map((r, idx) => {
      const cy = pad.top + idx * rowH + rowH / 2;
      const dots = data.jobs
        .filter((j) => j.role_classification === r.role_classification && j.annual_mid_usd !== null)
        .map((j) => `<circle class="class-job-dot" data-job="${j.job_id}" cx="${x(/** @type {number} */ (j.annual_mid_usd))}" cy="${cy}" r="4.5" style="fill:var(--mark);stroke:var(--surface);stroke-width:2;cursor:pointer" ${focusable(`${j.job_title} at ${j.company_name}: ${j.raw_compensation}`)} />`)
        .join("");
      return `
        <text x="${pad.left - 12}" y="${cy - 2}" text-anchor="end" style="fill:var(--ink)" font-size="14" font-weight="700">${escHtml(r.role_classification)}</text>
        <text x="${pad.left - 12}" y="${cy + 15}" text-anchor="end" style="fill:var(--silt)" font-size="13">${r.total_postings} roles</text>
        <rect x="${x(r.lowest_advertised_usd)}" y="${cy - 6}" width="${Math.max(4, x(r.highest_advertised_usd) - x(r.lowest_advertised_usd))}" height="12" rx="4" style="fill:var(--mark);fill-opacity:0.18" />
        ${dots}
        <circle cx="${x(r.avg_midpoint_usd)}" cy="${cy}" r="7" style="fill:var(--surface);stroke:var(--ink);stroke-width:2.5" />
        <text x="${x(r.avg_midpoint_usd)}" y="${cy - 13}" text-anchor="middle" style="fill:var(--ink-2)" font-size="13">avg ${fmtShortK(r.avg_midpoint_usd)}</text>`;
    })
    .join("");

  container.innerHTML = `
    <div class="svg-chart-container">
      <svg viewBox="0 0 ${width} ${height}" style="max-width:${width}px" role="group" aria-label="Advertised pay range by role type">
        ${payGridX(x, ticksBetween(lo, hi, 50000), pad.top, height - pad.bottom)}
        ${body}
      </svg>
    </div>`;

  container.querySelectorAll(".class-job-dot").forEach((el) => {
    const job = /** @type {import("./types.js").Job} */ (data.jobs.find((j) => j.job_id === parseInt(dataAttr(el, "job"), 10)));
    bindMark(
      el,
      () => tip(job.job_title, [`${escHtml(job.company_name)} · ${escHtml(job.work_mode)}`, `Pay <b>${escHtml(job.raw_compensation)}</b> (midpoint ${fmtCurrency(job.annual_mid_usd)})`], "Select for details"),
      () => callbacks.onJobClick(job)
    );
  });
}

// ---------------------------------------------------------------------------
// 5. Published salary benchmarks
// ---------------------------------------------------------------------------

/**
 * Low-to-high range per job title with the midpoint ringed and labelled at the end of the row.
 * @param {HTMLElement} container
 * @param {Dataset} data
 */
export function renderBenchmarkComparisonChart(container, data) {
  const bms = data.benchmarks;
  const width = 780;
  const rowH = 30;
  const pad = { top: 12, right: 60, bottom: 40, left: 250 };
  const height = pad.top + pad.bottom + bms.length * rowH;
  const plotW = width - pad.left - pad.right;
  const [lo, hi] = niceRange(bms.flatMap((b) => [b.low_usd, b.high_usd]), 50000);
  const x = (/** @type {number} */ v) => pad.left + ((v - lo) / (hi - lo)) * plotW;

  const body = bms
    .map((b, idx) => {
      const cy = pad.top + idx * rowH + rowH / 2;
      return `
      <g class="bm-row" data-idx="${idx}" ${focusable(`${b.role_title}: ${fmtShortK(b.low_usd)} to ${fmtShortK(b.high_usd)}, midpoint ${fmtShortK(b.mid_usd)}`)}>
        <rect x="0" y="${cy - rowH / 2}" width="${width}" height="${rowH}" style="fill:transparent" />
        <text x="${pad.left - 12}" y="${cy + 5}" text-anchor="end" style="fill:var(--ink)" font-size="13">${escHtml(truncate(b.role_title, 34))}</text>
        <rect x="${x(b.low_usd)}" y="${cy - 4}" width="${Math.max(4, x(b.high_usd) - x(b.low_usd))}" height="8" rx="4" style="fill:var(--mark);fill-opacity:0.35" />
        <circle cx="${x(b.mid_usd)}" cy="${cy}" r="5" style="fill:var(--mark);stroke:var(--surface);stroke-width:2" />
        <text x="${x(b.high_usd) + 8}" y="${cy + 5}" style="fill:var(--ink-2)" font-size="13" class="num">${fmtShortK(b.mid_usd)}</text>
      </g>`;
    })
    .join("");

  container.innerHTML = `
    <div class="svg-chart-container">
      <svg viewBox="0 0 ${width} ${height}" style="max-width:${width}px" role="group" aria-label="Published salary benchmarks by job title">
        ${payGridX(x, ticksBetween(lo, hi, 50000), pad.top, height - pad.bottom)}
        ${body}
      </svg>
    </div>`;

  container.querySelectorAll(".bm-row").forEach((el) => {
    const b = bms[parseInt(dataAttr(el, "idx"), 10)];
    bindMark(
      el,
      () => tip(b.role_title, [escHtml(b.tier_category), `Low <b>${fmtCurrency(b.low_usd)}</b> · midpoint <b>${fmtCurrency(b.mid_usd)}</b> · high <b>${fmtCurrency(b.high_usd)}</b>`, `Source: ${escHtml(b.benchmark_source)}`]),
      null
    );
  });
}

// ---------------------------------------------------------------------------
// 6. Corridor map (schematic)
// ---------------------------------------------------------------------------

const MAP_BACKDROP = `
  <rect x="0" y="0" width="800" height="470" rx="8" style="fill:var(--well)" />
  <line x1="225" y1="358" x2="780" y2="358" style="stroke:var(--rule-strong)" stroke-width="1.5" />
  <text x="770" y="350" text-anchor="end" style="fill:var(--silt)" font-size="13">Tennessee / Mississippi line</text>
  <path d="M 310 15 C 285 85, 255 150, 235 225 C 215 295, 228 360, 195 460" fill="none" style="stroke:var(--seq-2);stroke-opacity:0.55" stroke-width="14" stroke-linecap="round" />
  <text transform="translate(214, 150) rotate(-72)" style="fill:var(--ink-2)" font-size="13" font-style="italic">Mississippi River</text>
  <path d="M 40 215 L 265 245 L 365 235 L 580 190 L 765 135" fill="none" style="stroke:var(--rule-strong)" stroke-width="3" />
  <text x="760" y="122" text-anchor="end" style="fill:var(--silt)" font-size="13">I-40 east to BlueOval City</text>
  <ellipse cx="430" cy="265" rx="115" ry="62" fill="none" style="stroke:var(--rule-strong)" stroke-width="3" />
  <path d="M 495 265 L 665 335" fill="none" style="stroke:var(--rule-strong)" stroke-width="3" />
  <path d="M 420 55 L 360 240 L 355 325 L 395 435" fill="none" style="stroke:var(--rule-strong)" stroke-width="3" />
  <text x="40" y="130" style="fill:var(--silt)" font-size="16" font-weight="700">Arkansas</text>
  <text x="560" y="70" style="fill:var(--silt)" font-size="16" font-weight="700">Tennessee</text>
  <text x="520" y="448" style="fill:var(--silt)" font-size="16" font-weight="700">Mississippi</text>`;

/**
 * @param {import("./types.js").Corridor} cg
 * @param {boolean} isSelected
 */
function corridorNode(cg, isSelected) {
  const r = Math.max(16, Math.min(32, 10 + Math.sqrt(cg.local_tech_roles_est || cg.job_count) * 3));
  const fill = isSelected ? "fill:var(--accent);stroke:var(--ink);stroke-width:3" : "fill:var(--surface);stroke:var(--accent);stroke-width:2";
  const ink = isSelected ? "var(--accent-ink)" : "var(--ink)";
  return `
    <g class="corridor-map-node" data-id="${escHtml(cg.id)}" transform="translate(${cg.map_x}, ${cg.map_y})" style="cursor:pointer" ${focusable(`${cg.name}: ${cg.job_count} open roles at ${cg.company_count} employers`)} aria-pressed="${isSelected}">
      <circle r="${r}" style="${fill}" />
      <text y="6" text-anchor="middle" style="fill:${ink}" font-size="16" font-weight="800">${cg.job_count}</text>
      <text y="${r + 18}" text-anchor="middle" style="fill:var(--ink);paint-order:stroke;stroke:var(--well);stroke-width:4px" font-size="13" font-weight="${isSelected ? 700 : 400}">${escHtml(cg.short_name)}</text>
    </g>`;
}

/**
 * Schematic map of the tech corridors; the number is open roles, circle size tracks local tech staff.
 * @param {HTMLElement} container
 * @param {Dataset} data
 * @param {string} selectedCorridorId
 * @param {{onCorridorSelect: (corridorId: string) => void}} callbacks
 */
export function renderMemphisCorridorMap(container, data, selectedCorridorId, callbacks) {
  container.innerHTML = `
    <div class="svg-chart-container">
      <svg viewBox="0 0 800 470" style="max-width:800px" role="group" aria-label="Map of Greater Memphis tech corridors">
        ${MAP_BACKDROP}
        ${data.corridors.map((cg) => corridorNode(cg, cg.id === selectedCorridorId)).join("")}
      </svg>
    </div>
    <p class="card-meta">Number in each circle: open roles. Bigger circle: more local tech staff.</p>`;

  container.querySelectorAll(".corridor-map-node").forEach((el) => {
    const cg = /** @type {import("./types.js").Corridor} */ (data.corridors.find((c) => c.id === dataAttr(el, "id")));
    bindMark(
      el,
      () => tip(cg.name, [`<b>${cg.company_count}</b> employers · <b>${cg.job_count}</b> open roles`, `Average pay ${fmtCurrency(cg.avg_salary_usd)}`, `${cg.work_modes["On-site"]} on-site, ${cg.work_modes["Hybrid"]} hybrid, ${cg.work_modes["Remote"]} remote`], "Select to see its employers and skills"),
      () => callbacks.onCorridorSelect(cg.id)
    );
  });
}
