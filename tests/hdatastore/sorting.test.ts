import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";
const ids = <T extends {id: number}>(store: HGridXStore<T>) => Array.from(store).map(row => row?.id);

test("untyped strings sort lexically while numeric values sort numerically", () => {
  const strings = new HGridXStore([{id: 0, value: "c"}, {id: 1, value: "a"}, {id: 2, value: "b"}]);
  strings.setSort([{bind: "value", direction: "asc"}]);
  assert.deepEqual(ids(strings), [1, 2, 0]);
  strings.setSort([{bind: "value", direction: "desc"}]);
  assert.deepEqual(ids(strings), [0, 2, 1]);
  const numeric = new HGridXStore([{id: 0, value: 10}, {id: 1, value: 2}, {id: 2, value: -1}]);
  numeric.setSort([{bind: "value"}]);
  assert.deepEqual(ids(numeric), [2, 1, 0]);
  const textNumbers = new HGridXStore([{id: 0, value: "2"}, {id: 1, value: "10"}]);
  textNumbers.setSort([{bind: "value"}]);
  assert.deepEqual(ids(textNumbers), [1, 0]);
});

for (const type of [undefined, "number", "string", "boolean"] as const) {
  for (const direction of ["ASC", "DESC"] as const) test(`${type ?? "untyped"} sort keeps missing values last in ${direction}`, () => {
    const store = new HGridXStore([
      {id: 0, value: null}, {id: 1, value: 2}, {id: 2, value: undefined},
      {id: 3, value: 1}, {id: 4, value: NaN}, {id: 5, value: 0}
    ], type ? {value: type} : {});
    store.setSort([{bind: "value", direction}]);
    const asc = type === "boolean" ? [5, 1, 3] : [5, 3, 1];
    assert.deepEqual(ids(store), [...(direction === "ASC" ? asc : [1, 3, 5]), 0, 2, 4]);
  });
}

test("equal missing sort keys continue to secondary descriptors", () => {
  const store = new HGridXStore([
    {id: 0, value: null, rank: 2}, {id: 1, value: NaN, rank: 1},
    {id: 2, value: undefined, rank: 1}, {id: 3, value: 0, rank: 9}
  ]);
  store.setSort([{bind: "value", direction: "desc"}, {bind: "rank"}]);
  assert.deepEqual(ids(store), [3, 1, 2, 0]);
});

test("mixed untyped values have consistent numeric and text groups across input permutations", () => {
  const values = [2, 10, "11", "2"];
  const permutations = <T>(items: T[]): T[][] => items.length === 0 ? [[]] : items.flatMap((item, index) =>
    permutations(items.filter((_, other) => other !== index)).map(rest => [item, ...rest]));
  for (const input of permutations(values)) {
    const store = new HGridXStore(input.map(value => ({value})));
    store.setSort([{bind: "value", direction: "asc"}]);
    assert.deepEqual([...store].map(row => row?.value), [2, 10, "11", "2"]);
    store.setSort([{bind: "value", direction: "desc"}]);
    assert.deepEqual([...store].map(row => row?.value), ["2", "11", 10, 2]);
  }
});

test("explicit numeric types convert strings, keep invalid numbers last and preserve equal-key sorting", () => {
  const store = new HGridXStore([
    {id: 0, value: "bad", rank: 1}, {id: 1, value: "10", rank: 2},
    {id: 2, value: 10, rank: 1}, {id: 3, value: null, rank: 0}, {id: 4, value: "2", rank: 0}
  ], {value: "number"});
  store.setSort([{bind: "value", direction: "asc"}, {bind: "rank"}]);
  assert.deepEqual(ids(store), [4, 2, 1, 3, 0]);
  store.setSort([{bind: "value", direction: "desc"}, {bind: "rank"}]);
  assert.deepEqual(ids(store), [2, 1, 4, 3, 0]);
});

test("inferred sorting keeps empty strings and booleans in the text group and infinities numeric", () => {
  const store = new HGridXStore([
    {value: true}, {value: Infinity}, {value: ""}, {value: null},
    {value: false}, {value: -Infinity}, {value: NaN}, {value: 0}
  ]);
  store.setSort([{bind: "value"}]);
  assert.deepEqual([...store].map(row => row?.value), [-Infinity, 0, Infinity, "", false, true, null, NaN]);
});

test("multi-sort is stable and does not change input order", () => {
  const rows = [{id: 1, group: "B", score: 1}, {id: 2, group: "A", score: 2}, {id: 3, group: "A", score: 1}, {id: 4, group: "A", score: 1}];
  const store = new HGridXStore(rows, {group: "string", score: "number"});
  store.setRowPosition(2);
  store.setSort([{bind: "group"}, {bind: "score", direction: "desc"}]);
  assert.deepEqual(ids(store), [2, 3, 4, 1]);
  assert.deepEqual(rows.map(row => row.id), [1, 2, 3, 4]);
  assert.equal(store.getRowPosition(), -1);
  assert.equal(store.isSorted(), true);
  store.setSort([{bind: "score", direction: "desc"}]);
  assert.deepEqual(ids(store), [2, 1, 3, 4]);
});

test("invalid descriptors are ignored and empty descriptors reset sorting", () => {
  const store = new HGridXStore([{id: 2}, {id: 1}], {id: "number"});
  store.setSort([{bind: "missing"}, {bind: "id", direction: "invalid" as never}, {bind: "id", direction: "" as never}]);
  assert.equal(store.isSorted(), false);
  store.setSort([{bind: "missing"}, {bind: "id"}]);
  assert.deepEqual(ids(store), [1, 2]);
  store.setSort([]);
  assert.equal(store.isSorted(), false);
  assert.deepEqual(ids(store), [2, 1]);
  const empty = new HGridXStore([], {id: "number"});
  empty.setSort([{bind: "id"}]);
  assert.equal(empty.isSorted(), true);
  assert.equal(empty.getRowCount(), 0);
});

test("lazy sorting skips secondary getter reads and refreshes cache on each call", () => {
  let reads = 0;
  const rows = [{id: 3, get expensive() {reads++; return "C";}}, {id: 1, get expensive() {reads++; return "A";}}, {id: 2, get expensive() {reads++; return "B";}}];
  const store = new HGridXStore(rows, {id: "number", expensive: "string"});
  store.setSort([{bind: "id"}, {bind: "expensive"}]);
  assert.equal(reads, 0);
  rows[0].id = 0;
  store.setSort([{bind: "id"}, {bind: "expensive"}]);
  assert.deepEqual(ids(store), [0, 1, 2]);
  assert.equal(reads, 0);
});

test("sort uses overlays and edits keep their display position until explicit resort", () => {
  const store = new HGridXStore([{id: 2}, {id: 1}], {id: "number"});
  store.setValue(0, "id", 3);
  store.setSort([{bind: "id"}]);
  assert.deepEqual(ids(store), [1, 3]);
  store.setValue(0, "id", 4);
  assert.deepEqual(ids(store), [4, 3]);
  store.setSort([{bind: "id"}]);
  assert.deepEqual(ids(store), [3, 4]);
  store.resetSort();
  assert.deepEqual(ids(store), [3, 4]);
  assert.equal(store.hasChanges(), true);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, [{id: 3}, {id: 4}]);
});

test("sorted insertion stays hidden and deleting a sorted row targets the correct original", () => {
  const store = new HGridXStore([{id: 3}, {id: 1}, {id: 2}], {id: "number"});
  store.setSort([{bind: "id"}]);
  assert.equal(store.insertRow(0), 0);
  assert.equal(store.addRow(), 3);
  assert.equal(store.getRowCount(), 3);
  assert.deepEqual(ids(store), [1, 2, 3]);
  assert.equal(store.deleteRow(1), true);
  assert.deepEqual(ids(store), [1, 3]);
  store.resetSort();
  assert.deepEqual(Array.from(store), [{id: 3}, {}, {id: 1}, {}]);
  assert.equal(store.getRowType(1), "C");
  assert.equal(store.hasChanges(), true);
  store.reset();
  assert.equal(store.isSorted(), false);
  assert.deepEqual(ids(store), [3, 1, 2]);
});

test("load removes sort view and descriptors", () => {
  const store = new HGridXStore([{id: 2}, {id: 1}]);
  store.setSort([{bind: "id"}]);
  store.loadData([{id: 5}, {id: 4}]);
  assert.equal(store.isSorted(), false);
  assert.deepEqual(ids(store), [5, 4]);
});
