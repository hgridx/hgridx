import assert from "node:assert/strict";
import test from "node:test";
import {legacyStructuralRowRange, virtualRowRange} from "../../src/virtualRowRange.js";

test("virtual range includes partial rows with zero overscan and clamps the last viewport", () => {
  const first = virtualRowRange(100, 24, 58, 13, 0);
  assert.deepEqual([first.start, first.end, first.top, first.bottom], [0, 3, 0, 2328]);
  const last = virtualRowRange(100, 24, 58, 99999, 0);
  assert.deepEqual([last.start, last.end, last.scrollTop, last.bottom], [97, 100, 2342, 0]);
  const padded = virtualRowRange(100, 24, 58, 480, 10);
  assert.deepEqual([padded.start, padded.end], [10, 33]);
});

test("empty, one-row, negative offset and zero body viewport stay nonnegative", () => {
  assert.deepEqual(virtualRowRange(0, 24, 100, 200, 10), {start: 0, end: 0, top: 0, bottom: 0, scrollTop: 0, maxScrollTop: 0});
  assert.deepEqual([virtualRowRange(1, 24, 100, -1, 0).start, virtualRowRange(1, 24, 100, -1, 0).end], [0, 1]);
  const zero = virtualRowRange(100, 24, 0, 480, 10);
  assert.deepEqual([zero.start, zero.end, zero.top, zero.bottom], [0, 0, 0, 2400]);
});

test("range conserves total height and covers all visible pixels while DOM count stays bounded", () => {
  for (const count of [1, 7, 100, 100000]) for (const height of [1, 58, 103.5]) {
    for (const offset of [-5, 0, 13, 480, count * 24.5]) for (const padding of [0, 2, 10]) {
      const range = virtualRowRange(count, 24.5, height, offset, padding);
      assert.ok(range.start >= 0 && range.end <= count && range.end >= range.start);
      assert.equal(range.top + (range.end - range.start) * 24.5 + range.bottom, count * 24.5);
      assert.ok(range.top <= range.scrollTop);
      assert.ok(range.end * 24.5 >= Math.min(count * 24.5, range.scrollTop + height));
      assert.ok(range.end - range.start <= Math.ceil(height / 24.5) + 1 + padding * 2);
    }
  }
});


test("legacy structural hit testing preserves the fixed buffer independently of DOM overscan allocation", () => {
  assert.deepEqual(legacyStructuralRowRange(100, 24, 208, 0, 10), {start: 0, end: 29});
  assert.deepEqual(legacyStructuralRowRange(100, 24, 208, 490, 10), {start: 10, end: 39});
  assert.deepEqual(legacyStructuralRowRange(100, 24, 208, 2192, 10), {start: 72, end: 100});
  assert.deepEqual(legacyStructuralRowRange(0, 24, 208, 0, 10), {start: 0, end: 0});
});

test("asymmetric overscan preserves coverage and total height at both ends and fractional rows", () => {
  for (const count of [1, 7, 100000]) for (const height of [1, 208, 767.5]) {
    for (const offset of [0, 13.2, 3000, count * 24.5]) for (const [before, after] of [[2, 10], [10, 2], [0, 0], [1, 1]]) {
      const range = virtualRowRange(count, 24.5, height, offset, before, after);
      assert.ok(range.start <= Math.floor(range.scrollTop / 24.5));
      assert.ok(range.end * 24.5 >= Math.min(count * 24.5, range.scrollTop + height));
      assert.equal(range.top + (range.end - range.start) * 24.5 + range.bottom, count * 24.5);
      assert.equal(range.start, Math.max(0, Math.floor(range.scrollTop / 24.5) - before));
      assert.equal(range.end, Math.min(count, Math.ceil((range.scrollTop + height) / 24.5) + after));
    }
  }
});
