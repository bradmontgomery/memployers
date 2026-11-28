/**
 * Tiny DOM helpers. `byId` throws on a missing element so typos fail loudly instead of as
 * "cannot read properties of null" somewhere later.
 */

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
export function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

/**
 * A form control by id (input, select or textarea all expose `.value`).
 * @param {string} id
 * @returns {HTMLInputElement}
 */
export function field(id) {
  return /** @type {HTMLInputElement} */ (byId(id));
}

/**
 * Attach `handler(el)` to clicks on every element under `root` matching `selector`.
 * @param {ParentNode} root
 * @param {string} selector
 * @param {(el: HTMLElement, event: MouseEvent) => void} handler
 */
export function onClickAll(root, selector, handler) {
  root.querySelectorAll(selector).forEach((el) => {
    el.addEventListener("click", (e) => handler(/** @type {HTMLElement} */ (el), /** @type {MouseEvent} */ (e)));
  });
}

/**
 * The value of a `data-*` attribute ("" when absent).
 * @param {Element} el
 * @param {string} name  without the `data-` prefix
 */
export function data(el, name) {
  return el.getAttribute(`data-${name}`) ?? "";
}

/**
 * Offer `text` to the user as a file download.
 * @param {string} filename
 * @param {string} text
 * @param {string} type
 */
export function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
