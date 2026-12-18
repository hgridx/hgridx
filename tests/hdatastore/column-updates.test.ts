import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

test("updates use shallow overlays and revert U to O only after all values are restored", () => {
  const row = {id: 1, name: "A", nested: {value: 2}};
  const store = new HGridXStore([row]);
  assert.equal(store.getRowType(0), "O");
  assert.equal(store.hasChanges(), false);
  assert.equal(store.setValue(0, "id", 2), true);
  assert.equal(row.id, 1);
  assert.notEqual(store.getRowData(0), row);
  assert.equal(store.getRowData(0)?.nested, row.nested);
  assert.equal(store.getRowType(0), "U");
  store.setValue(0, "name", "B");
  store.setValue(0, "id", 1);
  assert.equal(store.getRowType(0), "U");
  store.setValue(0, "name", "A");
  assert.equal(store.getRowData(0), row);
  assert.equal(store.getRowType(0), "O");
  assert.equal(store.hasChanges(), false);
});

test("getOriginalValue follows display rows and ignores tracked changes", () => {
  const store = new HGridXStore([{id: 1, quantity: 4}, {id: 2}]);
  store.setValue(0, "quantity", 5);
  store.setSort([{bind: "id", direction: "desc"}]);
  assert.equal(store.getOriginalValue(0, "quantity"), undefined);
  assert.equal(store.getOriginalValue(1, "quantity"), 4);
  assert.equal(store.getValue(1, "quantity"), 5);

  store.filterData(row => row.id === 1);
  assert.equal(store.getOriginalValue(0, "quantity"), 4);
  assert.equal(store.getOriginalValue(1, "quantity"), null);
  assert.equal(store.getOriginalValue(0, "unknown"), null);
  store.resetFilter();
  store.resetSort();

  const inserted = store.insertRow(0);
  store.setValue(inserted, "quantity", 7);
  assert.equal(store.getOriginalValue(inserted, "quantity"), undefined);
  store.loadData([{id: 1, quantity: 8}]);
  assert.equal(store.getOriginalValue(0, "quantity"), 8);
});

test("payloads are shallow copies in original row order and iteration reads updates", () => {
  const rows = [{id: 1, nested: {value: 1}}, {id: 2, nested: {value: 2}}];
  const store = new HGridXStore(rows);
  store.setValue(1, "id", 20);
  store.setValue(0, "id", 10);
  const payload = store.getUpdatedDataObject();
  assert.deepEqual(payload.addedData, []);
  assert.deepEqual(payload.updatedData.map(row => row.id), [10, 20]);
  assert.notEqual(payload.updatedData[0], store.getRowData(0));
  assert.equal(payload.updatedData[0].nested, rows[0].nested);
  payload.updatedData[0].id = 100;
  assert.equal(store.getValue(0, "id"), 10);
  assert.deepEqual(Array.from(store).map(row => row?.id), [10, 20]);
});

test("same values and invalid inputs do not create changes", () => {
  const store = new HGridXStore([{id: 1}]);
  assert.equal(store.setValue(0, "id", 1), false);
  assert.equal(store.setValue(0, "missing", 3), null);
  for (const index of [-1, 1, 0.5, NaN, Infinity]) {
    assert.equal(store.setValue(index, "id", 2), null);
    assert.equal(store.getRowType(index), "O");
  }
  assert.equal(store.hasChanges(), false);
});

test("number conversion accepts finite numbers, clears empty values and rejects invalid values", () => {
  for (const value of ["", "  ", null, undefined]) {
    const store = new HGridXStore([{id: 1}], {id: "number"});
    assert.equal(store.setValue(0, "id", value), true);
    assert.equal(store.getValue(0, "id"), null);
    assert.equal(store.setValue(0, "id", value), false);
  }
  for (const value of [true, false, NaN, Infinity, -Infinity, "Infinity", "bad", "7bad", {}, [], 1n, Symbol()]) {
    const store = new HGridXStore([{id: 1}], {id: "number"});
    assert.equal(store.setValue(0, "id", value), false);
    assert.equal(store.getValue(0, "id"), 1);
    assert.equal(store.hasChanges(), false);
  }
  const store = new HGridXStore([{id: 1}], {id: "number"});
  assert.equal(store.setValue(0, "id", " 2.5 "), true);
  assert.equal(store.getValue(0, "id"), 2.5);
  assert.equal(store.setValue(0, "id", "2.5"), false);
  store.setValue(0, "id", 1);
  assert.equal(store.getRowType(0), "O");
});

test("boolean text and string columns use explicit conversion without numeric fallback", () => {
  const store = new HGridXStore([{active: false, score: 1, name: "A"}], {active: "boolean", score: "string"});
  store.setValue(0, "active", "false");
  assert.equal(store.getValue(0, "active"), false);
  store.setValue(0, "active", 0);
  assert.equal(store.getValue(0, "active"), false);
  store.setValue(0, "score", "2rest");
  assert.equal(store.getValue(0, "score"), "2rest");
  store.setValue(0, "name", 9);
  assert.equal(store.getValue(0, "name"), 9);
});

test("merged type settings govern subsequent edits and load clears overlays", () => {
  const store = new HGridXStore<Record<string, unknown>>([{id: 1}]);
  store.setDataTypeColumns({score: "number"});
  store.setValue(0, "score", "7");
  assert.equal(store.getValue(0, "score"), 7);
  const replacement = {id: 2};
  store.loadData([replacement]);
  assert.equal(store.getRowData(0), replacement);
  assert.equal(store.hasChanges(), false);
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: []});
  assert.equal(store.getRowType(0), "O");
});

test("prototype-named columns become own overlay properties without modifying the prototype", () => {
  const row = JSON.parse('{"__proto__":1,"id":2}');
  const store = new HGridXStore([row]);
  store.setValue(0, "__proto__", 3);
  assert.equal(store.getValue(0, "__proto__"), 3);
  assert.equal(Object.getPrototypeOf(store.getRowData(0)), Object.prototype);
  store.setValue(0, "__proto__", 1);
  assert.equal(store.getRowType(0), "O");
});

test("wide overlays restore only when all values match, including the last column", () => {
  const row: Record<string, number> = {};
  for (let index = 0; index < 100; index++) row[`col${index}`] = index;
  const store = new HGridXStore([row]);
  store.setValue(0, "col99", 100);
  store.setValue(0, "col0", 1);
  store.setValue(0, "col0", 0);
  assert.equal(store.getRowType(0), "U");
  assert.equal(row.col99, 99);
  store.setValue(0, "col99", 99);
  assert.equal(store.getRowData(0), row);
  assert.equal(store.hasChanges(), false);
});

test("restoration checks only edited fields and drops external overlay changes", () => {
  const row: Record<string, unknown> = {id: 1, name: "A"};
  const store = new HGridXStore([row]);
  store.setValue(0, "id", 2);
  const overlay = store.getRowData(0)!;
  overlay.extra = 9;
  store.setValue(0, "id", 1);
  assert.equal(store.getRowData(0), row);
  assert.equal(store.getValue(0, "extra"), null);
  delete overlay.extra;
  row.name = "X";
  store.setValue(0, "id", 2);
  store.setValue(0, "id", 1);
  assert.equal(store.getRowData(0), row);
  store.setValue(0, "name", "X");
  assert.equal(store.getRowData(0), row);
  store.setValue(0, "id", 2);
  row.extra = 7;
  store.setValue(0, "id", 1);
  assert.equal(store.getRowData(0), row);
  delete row.extra;
  store.setValue(0, "id", 2);
  store.setValue(0, "id", 1);
  assert.equal(store.getRowData(0), row);
});

test("only initial shallow copy reads unrelated getters, not restoration checks", () => {
  const reads: string[] = [];
  const row = {id: 1, get rank() {reads.push("rank");return 3;}, name: "A"};
  const store = new HGridXStore([row]);
  store.setValue(0, "name", "B");
  assert.deepEqual(reads, ["rank"]);
  reads.length = 0;
  store.setValue(0, "id", 2);
  assert.deepEqual(reads, []);
  store.setValue(0, "id", 1);
  assert.deepEqual(reads, []);
  reads.length = 0;
  store.setValue(0, "name", "A");
  assert.deepEqual(reads, []);
  assert.equal(store.getRowData(0), row);
});
