import assert from "node:assert/strict";
import test from "node:test";
import {normalizeGridHeightOptions, headerRowHeight, type GridHeightOptions} from "../../src/gridHeightOptions.js";

test("height options default to legacy values and accept zero overscan and fractional height", () => {
  assert.deepEqual(normalizeGridHeightOptions({}), {rowHeight: 24, headerHeight: 32, overscanRows: 10});
  assert.deepEqual(normalizeGridHeightOptions({rowHeight: 24.5, headerHeight: 30, overscanRows: 0}),
    {rowHeight: 24.5, headerHeight: 30, overscanRows: 0});
});

test("invalid runtime height and overscan values fall back without throwing", () => {
  for (const value of [0, -1, NaN, Infinity, -Infinity, "24", null, true, {}]) {
    const normalized = normalizeGridHeightOptions({rowHeight: value, headerHeight: value} as GridHeightOptions);
    assert.equal(normalized.rowHeight, 24);
    assert.equal(normalized.headerHeight, 32);
  }
  for (const value of [-1, 0.5, NaN, Infinity, "10", null, true]) {
    assert.equal(normalizeGridHeightOptions({overscanRows: value} as GridHeightOptions).overscanRows, 10);
  }
});

test("header arrays are copied and normalize missing and invalid items separately", () => {
  const input = Object.freeze([28, 0, 32.5, NaN]);
  const normalized = normalizeGridHeightOptions({headerHeight: input});
  assert.deepEqual(normalized.headerHeight, [28, 32, 32.5, 32]);
  assert.notEqual(normalized.headerHeight, input);
  assert.equal(headerRowHeight(normalized.headerHeight, 4), 32);
  assert.equal(headerRowHeight(normalizeGridHeightOptions({headerHeight: []}).headerHeight, 0), 32);
  assert.deepEqual(normalizeGridHeightOptions({headerHeight: new Array(2)}).headerHeight, [32, 32]);
});
