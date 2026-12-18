import assert from "node:assert/strict";
import {test} from "node:test";
import {RowBandSelectionModel} from "../../src/selection/RowBandSelectionModel.js";

test("append remap preserves selection identity/order and compact large bands", () => {
  const model = new RowBandSelectionModel(); model.add({r0: 0, r1: 9999, cols: [[0, 9]]});
  const mapping = Array.from({length: 10000}, (_, row) => row + 5);
  model.remapRows(mapping);
  assert.equal(model.count, 100000); assert.equal(model.getBands().length, 1);
  assert.deepEqual(model.getFirstCell(), [5, 0]); assert.deepEqual(model.getLastCell(), [10004, 9]);
  model.remapRows(Array.from({length: 10005}, (_, row) => row % 2 ? -1 : 10004 - row));
  const cells = model.getSelectedCells();
  assert.equal(cells.length, 50000); assert.equal(model.count, 50000);
  for (const [row, col] of cells) assert.equal(model.contains(row, col), true);
});
