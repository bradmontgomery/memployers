/**
 * Small, pure formatting helpers shared by the views and charts.
 */

/** @param {unknown} value */
const isBlank = (value) => value === null || value === undefined;

/**
 * Escape text for safe interpolation into HTML (element content and quoted attributes).
 * @param {unknown} str
 * @returns {string}
 */
export function escHtml(str) {
  if (isBlank(str)) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * "$123,456", or "Unlisted" when there's no number.
 * @param {number | null | undefined} val
 * @returns {string}
 */
export function fmtCurrency(val) {
  if (isBlank(val) || Number.isNaN(val)) return "Unlisted";
  return "$" + Math.round(/** @type {number} */ (val)).toLocaleString();
}

/**
 * "$123K", or "N/A" when there's no number.
 * @param {number | null | undefined} val
 * @returns {string}
 */
export function fmtShortK(val) {
  if (isBlank(val) || Number.isNaN(val)) return "N/A";
  return "$" + Math.round(/** @type {number} */ (val) / 1000) + "K";
}

/**
 * The values that are present (drops null and undefined).
 * @template T
 * @param {ReadonlyArray<T | null | undefined>} values
 * @returns {T[]}
 */
export function present(values) {
  return /** @type {T[]} */ (values.filter((v) => !isBlank(v)));
}

/**
 * Rounded mean of the present values, or null when there are none.
 * @param {ReadonlyArray<number | null | undefined>} values
 * @returns {number | null}
 */
export function roundedMean(values) {
  const nums = present(values);
  return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
}

/**
 * Quote one CSV cell when it contains a comma, quote or newline.
 * @param {unknown} val
 * @returns {string}
 */
function csvCell(val) {
  const s = isBlank(val) ? "" : String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/**
 * Render a header row plus data rows as CSV text.
 * @param {ReadonlyArray<string>} columns
 * @param {ReadonlyArray<ReadonlyArray<unknown>>} rows
 * @returns {string}
 */
export function csvText(columns, rows) {
  return [columns, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}
