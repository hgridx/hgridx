import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/index";

test("ordered payload caching invalidates membership and reads fresh updated values", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}, {id: 3}]);
  store.setValue(2, "id", 30);
  store.setValue(0, "id", 10);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, [{id: 10}, {id: 30}]);
  store.setValue(2, "id", 31);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, [{id: 10}, {id: 31}]);
  store.setValue(0, "id", 1);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, [{id: 31}]);
  store.setValue(1, "id", 20);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, [{id: 20}, {id: 31}]);
  store.deleteRow(1);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, [{id: 31}]);
  store.reset();
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: []});
});

test("created payload cache tracks order, edits, removal and load without sharing payload rows", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}]);
  store.addRow();store.setValue(2, "id", 30);
  store.getUpdatedDataObject();
  store.insertRow(1);store.setValue(1, "id", 10);
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: 10}, {id: 30}]);
  store.setValue(3, "id", 31);
  const payload = store.getUpdatedDataObject();
  assert.deepEqual(payload.addedData, [{id: 10}, {id: 31}]);
  payload.addedData[0].id = 999;
  assert.equal(store.getValue(1, "id"), 10);
  store.deleteRow(1);
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: 31}]);
  store.loadData([]);
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: []});
});

test("lazy array cache reads needed fields once per row and refreshes next sort", () => {
  let primary = 0, secondary = 0;
  const rows = Array.from({length: 20}, (_, id) => ({id,
    get rank() {primary++;return 20-id;},
    get costly() {secondary++;return id;}
  }));
  const store = new HGridXStore(rows, {rank: "number", costly: "number"});
  store.setSort([{bind: "rank"}, {bind: "costly"}]);
  assert.equal(primary, 20);
  assert.equal(secondary, 0);
  store.setSort([{bind: "rank", direction: "desc"}, {bind: "costly"}]);
  assert.equal(primary, 40);
  assert.equal(secondary, 0);
});

test("sort row references refresh when a getter creates an overlay", () => {
  let armed = false;
  let store: HGridXStore<{id: number; rank: number; value: number}>;
  const rows = [
    {id: 0, rank: 0, value: 2},
    {id: 1, get rank() {
      if (armed) {armed = false;store.setValue(0, "value", 0);}
      return 0;
    }, value: 1}
  ];
  store = new HGridXStore(rows, {rank: "number", value: "number"});
  armed = true;
  store.setSort([{bind: "rank"}, {bind: "value"}]);
  assert.deepEqual([...store].map(row => row?.id), [0, 1]);
  assert.equal(store.getValue(0, "value"), 0);
  store.setValue(0, "value", 2);
  store.setSort([{bind: "rank"}, {bind: "value"}]);
  assert.deepEqual([...store].map(row => row?.id), [1, 0]);
});

test("sort cache treats missing keys equally and reads secondary fields once per row", () => {
  let secondary = 0;
  const rows = [
    {id: 0, rank: undefined, get value() {secondary++;return 2;}},
    {id: 1, rank: undefined, get value() {secondary++;return 1;}},
    {id: 2, rank: null, get value() {secondary++;return 3;}}
  ];
  const strings = new HGridXStore(rows, {rank: "string", value: "number"});
  strings.setSort([{bind: "rank"}, {bind: "value"}]);
  assert.deepEqual([...strings].map(row => row?.id), [1, 0, 2]);
  assert.equal(secondary, 3);
  secondary = 0;
  const numeric = new HGridXStore(rows, {rank: "number", value: "number"});
  numeric.setSort([{bind: "rank"}, {bind: "value"}]);
  assert.deepEqual([...numeric].map(row => row?.id), [1, 0, 2]);
  assert.equal(secondary, 3);
});
