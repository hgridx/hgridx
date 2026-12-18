import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";
const create = () => new HGridXStore([{id: 1, score: 30, active: false}, {id: 2, score: 20, active: true}, {id: 3, score: 10, active: true}], {id: "number", score: "number"});
const ids = <T extends {id: number}>(store: HGridXStore<T>) => Array.from(store).map(row => row?.id);

test("filter scans full base order, uses truthiness and all-pass clears filter", () => {
  const store = create();
  store.setSort([{bind: "score"}]);
  const seen: number[] = [];
  store.filterData((row, index) => {seen.push(index); return row.active ? "yes" : 0;});
  assert.deepEqual(seen, [0, 1, 2]);
  assert.deepEqual(ids(store), [3, 2]);
  store.filterData(row => row.id === 1);
  assert.deepEqual(ids(store), [1]);
  store.filterData(() => true);
  assert.equal(store.isFiltered(), false);
  assert.deepEqual(ids(store), [3, 2, 1]);
});

test("resetSort retains filter and resetFilter retains sort", () => {
  const store = create();
  store.filterData(row => row.active);
  store.setSort([{bind: "score"}]);
  store.setRowPosition(1);
  store.resetSort();
  assert.deepEqual(ids(store), [2, 3]);
  assert.equal(store.isFiltered(), true);
  assert.equal(store.getRowPosition(), -1);
  store.setSort([{bind: "score"}]);
  store.resetFilter();
  assert.deepEqual(ids(store), [3, 2, 1]);
  assert.equal(store.isSorted(), true);
});

test("source reader matches base order, live rows and the pending append candidate", () => {
  const store = create();
  store.setValue(0, "score", 40);
  store.insertRow(1);
  store.setValue(1, "id", 4);
  store.deleteRow(2);
  store.setSort([{bind: "score"}]);
  store.filterData(row => row.id === 3);

  const base = store.getData(true);
  const source = store.getSourceView();
  assert.equal(source.getRowCount(), 3);
  assert.deepEqual(base.map(row => row.id), [1, 4, 3]);
  assert.equal(source.getRowData(0), base[0]);
  assert.equal(source.getRowData(1), base[1]);
  assert.equal(source.getValue(0, "score"), 40);
  assert.equal(source.getValue(1, "score"), undefined);
  assert.equal(source.getValue(0, "unknown"), null);
  assert.equal(source.getRowData(-1), null);
  assert.equal(source.getValue(3, "id"), null);
  assert.equal(store.getSourceIndex(0), 2);

  const added = {id: 5, score: 15, active: true, appended: true};
  const visits: number[][] = [];
  store.filterData((row, index, view) => {
    assert.equal(view.getRowData(index), row);
    assert.equal(view.getValue(index, "id"), row.id);
    if (row === added) assert.equal(view.getValue(index, "appended"), true);
    visits.push([index, row.id, view.getRowCount()]);
    return Number(view.getValue(index, "score")) < 20;
  });
  assert.deepEqual(visits.splice(0), [[0, 1, 3], [1, 4, 3], [2, 3, 3]]);
  store.appendData([added]);
  assert.deepEqual(visits, [[0, 1, 4], [1, 4, 4], [2, 3, 4], [3, 5, 4]]);
  assert.deepEqual(ids(store), [3, 5]);
  assert.equal(store.getSourceView().getRowData(3), added);
});

test("edits retain membership while predicate reapplication reads overlays", () => {
  const store = create();
  store.filterData(row => row.active);
  store.setValue(0, "active", false);
  assert.deepEqual(ids(store), [2, 3]);
  store.filterData(row => row.active);
  assert.deepEqual(ids(store), [3]);
  assert.equal(store.hasChanges(), true);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, [{id: 2, score: 20, active: false}]);
});

test("delete removes same identity from filter and sorted views", () => {
  const store = create();
  store.filterData(row => row.active);
  store.setSort([{bind: "score"}]);
  store.deleteRow(0);
  assert.deepEqual(ids(store), [2]);
  store.resetSort();
  assert.deepEqual(ids(store), [2]);
  store.resetFilter();
  assert.deepEqual(ids(store), [1, 2]);
});

test("zero-result addition stays hidden and appears after resetFilter", () => {
  const store = create();
  store.filterData(() => false);
  assert.equal(store.addRow(), 0);
  assert.equal(store.getRowCount(), 0);
  store.resetFilter();
  assert.deepEqual(Array.from(store), [{id: 1, score: 30, active: false}, {id: 2, score: 20, active: true}, {id: 3, score: 10, active: true}, {}]);
  assert.equal(store.getRowType(3), "C");
});

test("distinct uses selected or entire base data and reflects CUD", () => {
  const store = new HGridXStore([{id: 1, name: "B"}, {id: 2, name: "A"}, {id: 3, name: "B"}], {name: "string", id: "number"});
  store.setValue(1, "name", "C");
  store.filterData(row => row.id !== 2);
  assert.deepEqual(store.getDistinctValues("name"), ["B"]);
  assert.deepEqual(store.getDistinctValues("name", true), ["B", "C"]);
  store.deleteRow(0);
  assert.deepEqual(store.getDistinctValues("id", true), [2, 3]);
  assert.deepEqual(store.getDistinctValues("unknown"), []);
  store.resetFilter();
  store.addRow();
  store.setValue(2, "id", 2);
  assert.deepEqual(store.getDistinctValues("id"), [2, 3]);
});

test("predicate failure keeps previous view and position", () => {
  const store = create();
  store.filterData(row => row.active);
  store.setSort([{bind: "score"}]);
  store.setRowPosition(1);
  assert.throws(() => store.filterData((_row, index) => {if(index === 1) throw new Error("filter failed"); return false;}), /filter failed/);
  assert.deepEqual(ids(store), [3, 2]);
  assert.equal(store.getRowPosition(), 1);
});

test("reset and load clear filter and reset sort conditions cannot resurrect", () => {
  const store = create();
  store.setSort([{bind: "score"}]);
  store.filterData(row => row.active);
  store.reset();
  store.filterData(() => true);
  assert.equal(store.isSorted(), false);
  assert.deepEqual(ids(store), [1, 2, 3]);
  store.filterData(() => false);
  store.loadData([{id: 4, score: 1, active: true}]);
  assert.equal(store.isFiltered(), false);
  assert.deepEqual(ids(store), [4]);
  const empty = new HGridXStore();
  empty.filterData(() => false);
  assert.equal(empty.isFiltered(), false);
  assert.deepEqual(empty.getDistinctValues("missing"), []);
});
