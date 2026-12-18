import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

test("empty add creates an editable C row and deleting it removes all changes", () => {
  const store = new HGridXStore([], {id: "number"});
  assert.equal(store.addRow(), 0);
  assert.equal(store.getRowType(0), "C");
  assert.equal(store.setValue(0, "id", "7"), true);
  assert.equal(store.getValue(0, "id"), 7);
  assert.equal(store.getRowType(0), "C");
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [{id: 7}], updatedData: [], deletedData: []});
  assert.equal(store.deleteRow(0), true);
  assert.equal(store.getRowCount(), 0);
  assert.equal(store.hasChanges(), false);
});

test("insert supports front, middle and end while invalid boundaries preserve state", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}]);
  assert.equal(store.insertRow(0), 0);
  assert.equal(store.insertRow(2), 2);
  assert.equal(store.addRow(), 4);
  assert.deepEqual(Array.from(store), [{}, {id: 1}, {}, {id: 2}, {}]);
  for (const index of [-1, 6, 0.5, NaN, Infinity]) assert.equal(store.insertRow(index), -1);
  assert.equal(store.getRowCount(), 5);
});

test("original identity survives insertion and deletion of other rows", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}, {id: 3}]);
  store.setValue(1, "id", 20);
  store.insertRow(0);
  assert.equal(store.getRowType(2), "U");
  assert.equal(store.getValue(2, "id"), 20);
  store.deleteRow(1);
  assert.equal(store.getValue(1, "id"), 20);
  store.setValue(1, "id", 2);
  assert.equal(store.getRowType(1), "O");
  assert.deepEqual(store.getUpdatedDataObject().updatedData, []);
  assert.equal(store.hasChanges(), true);
});

test("deleting U removes updated payload and reset restores originals", () => {
  const rows = [{id: 1}, {id: 2}];
  const store = new HGridXStore(rows);
  store.setValue(1, "id", 20);
  store.deleteRow(1);
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: [{id: 2}]});
  assert.equal(store.hasChanges(), true);
  store.addRow();
  store.setRowPosition(8);
  rows[0].id = 10;
  store.reset();
  assert.deepEqual(Array.from(store), [{id: 10}, {id: 2}]);
  assert.equal(store.getRowData(0), rows[0]);
  assert.equal(store.hasChanges(), false);
  assert.equal(store.getRowPosition(), -1);
});

test("deletion adjusts position and invalid deletion is inert", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}, {id: 3}]);
  store.setRowPosition(1);
  store.deleteRow(2);
  assert.equal(store.getRowPosition(), 1);
  store.deleteRow(0);
  assert.equal(store.getRowPosition(), 0);
  for (const index of [-1, 1, 0.5, NaN]) assert.equal(store.deleteRow(index), false);
  assert.equal(store.getRowCount(), 1);
});

test("deleteAll records deletions and reset restores the original baseline", () => {
  const store = new HGridXStore([{id: 1}], {id: "number"});
  store.setValue(0, "id", 2);
  store.deleteAll();
  assert.deepEqual(store.getUpdatedDataObject().deletedData, [{id: 1}]);
  assert.equal(store.getRowCount(), 0);
  store.reset();
  assert.equal(store.getRowCount(), 1);
  assert.equal(store.hasChanges(), false);
  store.addRow();
  store.setValue(1, "id", "8");
  assert.equal(store.getValue(1, "id"), 8);
});

test("created string rows use the same conversion and payload copy rules", () => {
  const store = new HGridXStore([], {id: "string"});
  store.addRow();
  store.setValue(0, "id", 1);
  store.setValue(0, "id", "2rest");
  assert.equal(store.getValue(0, "id"), "2rest");
  const payload = store.getUpdatedDataObject();
  (payload.addedData[0] as Record<string, unknown>).id = "changed";
  assert.equal(store.getValue(0, "id"), "2rest");
});


test("created payload follows base row order rather than creation order", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}]);
  store.addRow();
  store.setValue(2, "id", 30);
  store.insertRow(1);
  store.setValue(1, "id", 10);
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: 10}, {id: 30}]);
});

for (const view of ["base", "sorted", "filtered", "both"]) {
  test(`deleting display rows preserves base identity and hidden created rows: ${view}`, () => {
    const store = new HGridXStore([{id: 3}, {id: 1}, {id: 4}, {id: 2}], {id: "number"});
    store.setValue(2, "id", 40);
    if (view === "filtered" || view === "both") store.filterData(row => row.id !== 1);
    if (view === "sorted" || view === "both") store.setSort([{bind: "id"}]);
    const active = view !== "base";
    store.addRow();
    if (!active) store.setValue(4, "id", 99);
    const removed = store.getRowData(0)!;
    assert.equal(store.deleteRow(0), true);
    const last = store.getRowData(store.getRowCount() - 1)!;
    assert.equal(store.deleteRow(store.getRowCount() - 1), true);
    store.resetFilter();
    store.resetSort();
    const originalIds = [3, 1, 40, 2].filter(id => id !== removed.id && id !== last.id);
    assert.deepEqual([...store].map(row => row?.id), active ? [...originalIds, undefined] : originalIds);
    assert.equal(store.getUpdatedDataObject().updatedData.length, originalIds.includes(40) ? 1 : 0);
    assert.equal(store.getUpdatedDataObject().addedData.length, active ? 1 : 0);
    store.reset();
    assert.deepEqual([...store].map(row => row?.id), [3, 1, 4, 2]);
  });
}
