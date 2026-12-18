import assert from "node:assert/strict";
import {test} from "node:test";
import {MAX_SCROLL_HEIGHT, isLargeRowCount, scrollGeometry, projectScroll, logicalScroll, matchesScrollGoal, projectRowRange} from "../../src/largeRowScroll";
import {virtualRowRange} from "../../src/virtualRowRange";

test("large scroll mode changes only beyond the internal height budget", () => {
  assert.equal(MAX_SCROLL_HEIGHT, 8_000_000);
  assert.equal(isLargeRowCount(333_333, 24), false);
  assert.equal(isLargeRowCount(333_334, 24), true);
  assert.equal(isLargeRowCount(200_000, 40), false);
  assert.equal(isLargeRowCount(200_001, 40), true);
  assert.equal(isLargeRowCount(MAX_SCROLL_HEIGHT / 24, 24), false);
  assert.equal(isLargeRowCount(MAX_SCROLL_HEIGHT / 24 + 1, 24), true);
  const normal = scrollGeometry(100_000, 24, 268, 32);
  for (const offset of [0, 1, 1000, normal.logicalMax]) {
    assert.equal(projectScroll(normal, offset), offset); assert.equal(logicalScroll(normal, offset), offset);
  }
});
for (const count of [1_500_000, 3_000_000]) for (const height of [24, 40]) {
  test(`large scroll projection covers endpoints and bounded rows: ${count} x ${height}`, () => {
    const g = scrollGeometry(count, height, 268, 32);
    assert.equal(g.large, true); assert.equal(g.physicalHeight + g.headerHeight, MAX_SCROLL_HEIGHT);
    assert.equal(projectScroll(g, 0), 0); assert.equal(projectScroll(g, g.logicalMax), g.physicalMax);
    assert.equal(logicalScroll(g, g.physicalMax), g.logicalMax);
    let previous = -1;
    for (let i = 0; i <= 1000; i++) {
      const offset = g.logicalMax * i / 1000, physical = projectScroll(g, offset);
      assert.ok(physical >= previous); previous = physical;
      assert.ok(Math.abs(logicalScroll(g, physical) - offset) < 1e-6);
      const range = projectRowRange(g, virtualRowRange(count, height, 268, offset, 10), physical);
      assert.ok(range.top >= 0 && range.bottom >= 0);
      assert.ok(range.start <= Math.floor(offset / height));
      assert.ok(range.end >= Math.ceil((offset + 268) / height));
      assert.ok(Math.abs(range.top + range.marginTop + (range.end - range.start) * height + range.bottom + range.marginBottom - g.physicalHeight) < 1e-6);
      assert.ok(Math.abs(range.top + range.marginTop - physical - (range.start * height - offset)) < 1e-6);
    }
  });
}
test("goals retain exact subpixel logical movement but do not remember visited positions", () => {
  const g = scrollGeometry(1000, 24, 268, 32, 4096);
  const goal = {logical: 1234.25, physical: Math.round(projectScroll(g, 1234.25))};
  assert.equal(matchesScrollGoal(goal.physical, goal), true);
  assert.equal(matchesScrollGoal(goal.physical + 1, goal), false);
  assert.equal(logicalScroll(g, goal.physical, goal), 1234.25);
  assert.equal(logicalScroll(g, goal.physical + 1, goal), logicalScroll(g, goal.physical + 1));
  assert.equal(projectScroll(g, -1), 0); assert.equal(projectScroll(g, Infinity), g.physicalMax);
  assert.equal(logicalScroll(g, -1), 0); assert.equal(logicalScroll(g, Infinity), g.logicalMax);
});

test("native fractional end extent reaches the logical last row without magnified rounding", () => {
  const g = scrollGeometry(3_000_000, 40, 238, 60);
  assert.equal(logicalScroll(g, g.physicalMax - 0.25), g.logicalMax);
  assert.ok(logicalScroll(g, g.physicalMax - 1) < g.logicalMax);
  const goal = {logical: g.logicalMax - 4, physical: g.physicalMax - 0.25};
  assert.equal(logicalScroll(g, goal.physical, goal), goal.logical);
});
test("low-cap row ranges trim physical overscan without hiding visible partial rows", () => {
  const g = scrollGeometry(1000, 24.5, 267.5, 32.5, 4096);
  for (const offset of [0, 0.5, 24.5, 120, 1000.25, g.logicalMax - 120, g.logicalMax - 0.5, g.logicalMax]) {
    const physical = projectScroll(g, offset), range = projectRowRange(g, virtualRowRange(1000, 24.5, 267.5, offset, 10), physical);
    assert.ok(range.top >= 0 && range.bottom >= 0);
    assert.ok(range.start <= Math.floor(offset / 24.5)); assert.ok(range.end >= Math.ceil((offset + 267.5) / 24.5));
    assert.ok(range.marginTop > -24.5 && range.marginBottom > -24.5);
    assert.ok(Math.abs(range.top + range.marginTop + (range.end - range.start) * 24.5 + range.bottom + range.marginBottom - g.physicalHeight) < 1e-6);
  }
});
