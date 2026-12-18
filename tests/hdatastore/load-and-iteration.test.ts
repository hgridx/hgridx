import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore, type HGridXStoreDataTypeMap} from "../../src/HGridXStore";

test("load replaces rows, count and position while retaining declared binds", () => {
  const store = new HGridXStore<Record<string, unknown>>([{old: 1}], {declared: "number"});
  store.setRowPosition(5);
  const row = {next: "2"};
  store.loadData([row, {next: "3"}]);
  assert.equal(store.getRowCount(), 2);
  assert.equal(store.getRowData(0), row);
  assert.equal(store.getValue(0, "old"), null);
  assert.equal(store.getValue(0, "declared"), undefined);
  assert.equal(store.getRowPosition(), -1);
  store.loadData([]);
  assert.equal(store.getRowCount(), 0);
  assert.deepEqual(Array.from(store), []);
});

test("type map is copied, merged and retained across loads without value conversion", () => {
  const types: HGridXStoreDataTypeMap = {id: "number"};
  const store = new HGridXStore<Record<string, unknown>>([], types);
  types.extra = "string";
  store.loadData([{label: "A"}]);
  assert.equal(store.getValue(0, "id"), undefined);
  assert.equal(store.getValue(0, "extra"), null);
  const additions: HGridXStoreDataTypeMap = {score: "number"};
  store.setDataTypeColumns(additions);
  additions.later = "boolean";
  store.loadData([{label: "B"}, {score: "7", later: true}]);
  assert.equal(store.getValue(1, "score"), "7");
  assert.equal(store.getValue(1, "id"), undefined);
  assert.equal(store.getValue(1, "later"), null);
  assert.deepEqual(types, {id: "number", extra: "string"});
});

test("position stores numbers without range validation", () => {
  const store = new HGridXStore([{id: 1}]);
  assert.equal(store.getRowPosition(), -1);
  for (const position of [0, 7, -2, 0.5, NaN]) {
    store.setRowPosition(position);
    assert.equal(store.getRowPosition(), position);
  }
});

test("iterators are independent, repeatable and share row references", () => {
  const rows = [{id: 1}, {id: 2}];
  const store = new HGridXStore(rows);
  const first = store[Symbol.iterator]();
  const second = store[Symbol.iterator]();
  assert.equal(first[Symbol.iterator](), first);
  assert.deepEqual(first.next(), {done: false, value: rows[0]});
  assert.deepEqual(second.next(), {done: false, value: rows[0]});
  assert.deepEqual(first.next(), {done: false, value: rows[1]});
  assert.deepEqual(first.next(), {done: true, value: undefined});
  assert.deepEqual(first.next(), {done: true, value: undefined});
  assert.equal(Array.from(store)[0], rows[0]);
  assert.deepEqual(Array.from(store), rows);
});

test("iteration uses creation count and reads current rows after load", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}]);
  const iterator = store[Symbol.iterator]();
  assert.equal(iterator.next().value?.id, 1);
  store.loadData([{id: 3}]);
  assert.deepEqual(iterator.next(), {done: false, value: null});
  store.loadData([{id: 4}, {id: 5}, {id: 6}]);
  assert.deepEqual(iterator.next(), {done: true, value: undefined});
  const larger = store[Symbol.iterator]();
  store.loadData([{id: 7}, {id: 8}, {id: 9}, {id: 10}]);
  assert.deepEqual(Array.from(larger), [{id: 7}, {id: 8}, {id: 9}]);
});


test("type binds matching prototype names survive load", () => {
  const store = new HGridXStore<Record<string, unknown>>();
  store.setDataTypeColumns(JSON.parse('{"__proto__":"number","constructor":"string"}'));
  store.loadData([{other: 1}, JSON.parse('{"__proto__":7,"constructor":"value"}')]);
  assert.equal(store.getValue(1, "__proto__"), 7);
  assert.equal(store.getValue(1, "constructor"), "value");
});
