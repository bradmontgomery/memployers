/**
 * Colour lookups shared by the views and charts. Every value is a CSS custom property, so a
 * theme switch repaints marks without re-rendering them.
 *
 * Skill categories take the validated --cat-1..6 slots (dataviz validate_palette.js, light and
 * dark) in the order the taxonomy lists them, so a category keeps its colour on every chart.
 */

/**
 * @param {string[]} categories  category names in taxonomy order
 * @param {string} category
 * @returns {string}  e.g. "var(--cat-2)"
 */
export function categoryVar(categories, category) {
  const idx = categories.indexOf(category);
  return idx >= 0 ? `var(--cat-${(idx % 6) + 1})` : "var(--silt)";
}

/**
 * Bucket a count into the five-step sequential heatmap scale (1, 2, 3, 4, 5+).
 * @param {number} count
 * @returns {number}  0 for none, else 1..5
 */
export function heatStep(count) {
  return Math.max(0, Math.min(5, Math.floor(count)));
}

/**
 * A "nice" axis range that covers the values, on `step` boundaries.
 * @param {number[]} values
 * @param {number} step
 * @returns {[number, number]}
 */
export function niceRange(values, step) {
  if (values.length === 0) return [0, step];
  const lo = Math.floor(Math.min(...values) / step) * step;
  const hi = Math.ceil(Math.max(...values) / step) * step;
  return [lo, hi === lo ? lo + step : hi];
}
