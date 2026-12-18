import assert from "node:assert/strict";
import test from "node:test";
import {revealScrollOffset} from "../../src/scrollOffset.js";

test("minimum reveal retains visible intervals and exposes partial intervals in either direction", () => {
  assert.equal(revealScrollOffset(40, 24, 100, 20), 20);
  assert.equal(revealScrollOffset(10, 24, 100, 20), 10);
  assert.equal(revealScrollOffset(110, 24, 100, 20), 34);
  assert.equal(revealScrollOffset(10, 24, 0, 20), 20);
});

test("oversized targets keep a covered viewport or align the starting edge", () => {
  assert.equal(revealScrollOffset(80, 200, 120, 100), 100);
  assert.equal(revealScrollOffset(80, 200, 120, 0), 80);
  assert.equal(revealScrollOffset(80, 200, 120, 300), 80);
});
