import { test } from "node:test";
import assert from "node:assert/strict";
import { csvText, escHtml, fmtCurrency, fmtShortK, present, roundedMean } from "../../docs/js/format.js";

test("escHtml escapes markup and quotes; blanks become empty", () => {
  assert.equal(escHtml(`<a href="x">&</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  assert.equal(escHtml(null), "");
  assert.equal(escHtml(undefined), "");
  assert.equal(escHtml(42), "42");
});

test("fmtCurrency rounds and groups; missing values read 'Unlisted'", () => {
  assert.equal(fmtCurrency(123456.6), "$123,457");
  assert.equal(fmtCurrency(null), "Unlisted");
  assert.equal(fmtCurrency(NaN), "Unlisted");
});

test("fmtShortK shows thousands; missing values read 'N/A'", () => {
  assert.equal(fmtShortK(115400), "$115K");
  assert.equal(fmtShortK(undefined), "N/A");
  assert.equal(fmtShortK(NaN), "N/A");
});

test("present drops null and undefined but keeps zero", () => {
  assert.deepEqual(present([0, null, 2, undefined]), [0, 2]);
});

test("roundedMean ignores blanks and returns null when empty", () => {
  assert.equal(roundedMean([1, 2, null]), 2);
  assert.equal(roundedMean([100, 101]), 101);
  assert.equal(roundedMean([null, undefined]), null);
});

test("csvText quotes cells with commas, quotes and newlines", () => {
  const out = csvText(["a", "b"], [[1, 'say "hi"'], ["x,y", null], ["line\nbreak", undefined]]);
  assert.equal(out, 'a,b\n1,"say ""hi"""\n"x,y",\n"line\nbreak",');
});
