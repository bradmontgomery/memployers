// Colour lookups and scale helpers used by the views and charts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryVar, heatStep, niceRange } from "../../docs/js/palette.js";

test("categoryVar keeps taxonomy order and wraps after six slots", () => {
  const cats = ["a", "b", "c", "d", "e", "f", "g"];
  assert.equal(categoryVar(cats, "a"), "var(--cat-1)");
  assert.equal(categoryVar(cats, "f"), "var(--cat-6)");
  assert.equal(categoryVar(cats, "g"), "var(--cat-1)");
  assert.equal(categoryVar(cats, "missing"), "var(--silt)");
});

test("heatStep buckets counts into 0..5", () => {
  assert.deepEqual([0, 1, 2.7, 4, 5, 12, -3].map(heatStep), [0, 1, 2, 4, 5, 5, 0]);
});

test("niceRange snaps to step boundaries and never collapses", () => {
  assert.deepEqual(niceRange([61000, 172000], 25000), [50000, 175000]);
  assert.deepEqual(niceRange([100000], 50000), [100000, 150000]);
  assert.deepEqual(niceRange([], 10), [0, 10]);
});
