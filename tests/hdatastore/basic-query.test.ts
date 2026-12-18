import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

test("empty store has no rows", () => {
  const store = new HGridXStore();
  assert.equal(store.getRowCount(), 0);
  assert.equal(store.getRowData(0), null);
  assert.equal(store.getValue(0, "id"), null);
});

test("queries share input row and nested references", () => {
  const row = {id: 1, nested: {value: 2}};
  const store = new HGridXStore([row, {id: 2, nested: {value: 3}}]);
  assert.equal(store.getRowCount(), 2);
  assert.equal(store.getRowData(0), row);
  assert.equal(store.getValue(0, "nested"), row.nested);
  row.id = 4;
  assert.equal(store.getValue(0, "id"), 4);
});

test("external array push does not change registered count", () => {
  const rows = [{id: 1}];
  const store = new HGridXStore(rows);
  rows.push({id: 2});
  assert.equal(store.getRowCount(), 1);
  assert.equal(store.getRowData(1), null);
});

test("type declaration adds binds without converting input values", () => {
  const store = new HGridXStore([{id: "7"}], {id: "number", missing: "string"});
  assert.equal(store.getValue(0, "id"), "7");
  assert.equal(store.getValue(0, "missing"), undefined);
  assert.equal(store.getValue(0, "unknown"), null);
});

test("only first row keys are automatically registered", () => {
  const store = new HGridXStore([{id: 1}, {id: 2, extra: 3}]);
  assert.equal(store.getValue(1, "extra"), null);
  assert.equal(store.getRowData(1)?.extra, 3);
});

test("invalid row indexes return null for row and cell queries", () => {
  const store = new HGridXStore([{id: 1}]);
  for (const index of [-1, 1, 0.5, NaN, Infinity, -Infinity]) {
    assert.equal(store.getRowData(index), null);
    assert.equal(store.getValue(index, "id"), null);
  }
});

test("own keys matching prototype names remain valid binds", () => {
  const row = JSON.parse('{"__proto__":7,"constructor":8}');
  const store = new HGridXStore([row]);
  assert.equal(store.getValue(0, "__proto__"), 7);
  assert.equal(store.getValue(0, "constructor"), 8);
  assert.equal(store.getValue(0, "toString"), null);
});
