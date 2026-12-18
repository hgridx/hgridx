import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore, type HGridXStoreDataTypeMap, type HGridXStoreUpdatedData} from "../../src/index";

test("combined CUD, sort, filter, batch and reset preserve identity and event state", () => {
  const rows = [{id: 1, score: 30, active: true}, {id: 2, score: 10, active: false}, {id: 3, score: 20, active: true}];
  const types: HGridXStoreDataTypeMap = {id: "number", score: "number", active: "boolean"};
  const store = new HGridXStore(rows, types);
  const events: Parameters<Parameters<HGridXStore["subscribe"]>[0]>[1][] = [];
  const counts: number[] = [];
  store.subscribe((_store, event) => events.push(event));
  store.on("rowCountChange", () => counts.push(store.getRowCount()));
  store.suspendEvents();
  const index = store.addRow();
  store.setValue(index, "id", 4);
  store.setValue(index, "score", 15);
  store.setValue(index, "active", true);
  store.setValue(0, "score", 5);
  store.setSort([{bind: "score"}]);
  store.filterData(row => row.active);
  store.setRowPosition(1);
  store.deleteRow(1);
  assert.deepEqual(Array.from(store).map(row => row?.id), [1, 3]);
  const payload: HGridXStoreUpdatedData<typeof rows[number]> = store.getUpdatedDataObject();
  assert.deepEqual(payload.addedData, []);
  assert.deepEqual(payload.updatedData, [{id: 1, score: 5, active: true}]);
  assert.equal(store.getRowType(0), "U");
  assert.equal(store.getRowPosition(), 0);
  assert.equal(events.length, 0);
  store.resumeEvents();
  assert.deepEqual(events, [{type: "batchChanged", row: 0}]);
  assert.deepEqual(counts, [2]);
  store.deleteRow(0);
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: [rows[0]]});
  assert.equal(store.hasChanges(), true);
  store.reset();
  assert.deepEqual(Array.from(store), rows);
  assert.equal(store.hasChanges(), false);
  assert.equal(store.isSorted(), false);
  assert.equal(store.isFiltered(), false);
  assert.equal(store.getRowPosition(), -1);
  assert.deepEqual(counts, [2, 1, 3]);
});

test("sort and resetSort notify when revealing newly created hidden rows", () => {
  for (const reveal of ["sort", "reset"] as const) {
    const store = new HGridXStore([{id: 2}, {id: 1}], {id: "number"});
    const counts: number[] = [];
    store.on("rowCountChange", () => counts.push(store.getRowCount()));
    store.setSort([{bind: "id"}]);
    store.addRow();
    assert.equal(store.getRowCount(), 2);
    assert.deepEqual(counts, []);
    if (reveal === "sort") store.setSort([{bind: "id"}]); else store.resetSort();
    assert.equal(store.getRowCount(), 3);
    assert.deepEqual(counts, [3]);
  }
});

test("independent consumers rebuild state exclusively from public queries", () => {
  const store = new HGridXStore([{id: 3}, {id: 1}, {id: 2}], {id: "number"});
  const views: unknown[][] = [];
  let second = 0;
  const off = store.subscribe((source) => views.push(Array.from(source).map(row => row?.id)));
  const offSecond = store.subscribe(() => second++);
  store.setSort([{bind: "id"}]);
  store.filterData(row => row.id !== 2);
  assert.deepEqual(views, [[1, 2, 3], [1, 3]]);
  offSecond();
  store.deleteRow(0);
  assert.deepEqual(views.at(-1), [3]);
  assert.equal(second, 2);
  off();
  store.reset();
  assert.equal(views.length, 3);
});

test("load clears combined CUD and views but keeps callback and type contracts", () => {
  const store = new HGridXStore([{id: 1}], {id: "number"});
  store.addRow();
  store.setValue(1, "id", 3);
  store.setValue(0, "id", 2);
  store.setSort([{bind: "id"}]);
  store.filterData(row => row.id === 3);
  let loaded = 0;
  store.on("load", () => loaded++);
  store.on("beforeValueChange", (_store, event) => event.newValue !== 8);
  const replacement = {id: 5};
  store.loadData([replacement]);
  assert.equal(store.getRowData(0), replacement);
  assert.equal(store.isSorted(), false);
  assert.equal(store.isFiltered(), false);
  assert.equal(store.hasChanges(), false);
  assert.equal(loaded, 1);
  assert.equal(store.setValue(0, "id", "8"), false);
  assert.equal(store.getValue(0, "id"), 5);
});
