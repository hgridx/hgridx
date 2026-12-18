import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore, type HGridXStoreChangeEvent} from "../../src/HGridXStore";

test("source indexes and payload indexes survive overlays, transforms and lifecycle", () => {
  const rows = [{id: 0, value: 3}, {id: 1, value: 1}, {id: 2, value: 2}, {id: 3, value: 4}];
  const store = new HGridXStore(rows, {value: "number"});
  store.setValue(2, "value", 7);
  store.setValue(0, "value", 5);
  const compare = () => {
    for (let i = 0; i < store.getRowCount(); i++) {
      const index = store.getSourceIndex(i);
      if (index >= 0) assert.equal(rows[index].id, store.getRowData(i)?.id);
      else assert.equal(store.getRowType(i), "C");
    }
    const indexes = store.getChangedIndexes(), payload = store.getUpdatedDataObject();
    assert.deepEqual(indexes.updated.map(i => rows[i].id), payload.updatedData.map(row => row.id));
    assert.deepEqual(indexes.deleted.map(i => rows[i].id), payload.deletedData.map(row => row.id));
    indexes.updated.push(999); indexes.deleted.push(999);
    assert.ok(!store.getChangedIndexes().updated.includes(999));
    assert.ok(!store.getChangedIndexes().deleted.includes(999));
  };
  compare(); store.setSort([{bind: "value"}]); compare();
  store.filterData(row => row.id !== 1); compare();
  store.resetSort(); compare();
  store.addRow(); compare(); store.resetFilter(); compare();
  assert.equal(store.getSourceIndex(store.getRowCount() - 1), -1);
  store.deleteRow(0); compare();
  store.deleteAll(); compare();
  assert.deepEqual(store.getChangedIndexes(), {updated: [], deleted: [0, 1, 2, 3]});
  store.reset(); compare();
  store.loadData([{id: 9, value: 1}]);
  assert.equal(store.getSourceIndex(0), 0);
  assert.deepEqual(store.getChangedIndexes(), {updated: [], deleted: []});
  for (const index of [-1, 1, 0.5, NaN, Infinity, -Infinity]) {
    assert.equal(store.getSourceIndex(index), -1);
    assert.deepEqual(store.getChangedColumns(index), []);
  }
});

test("queries return isolated arrays, live row references and dirty column order", () => {
  const rows = [{id: 0, value: 3}, {id: 1, value: 1}, {id: 2, value: 2}];
  const store = new HGridXStore(rows, {value: "number"});
  let notifications = 0;
  store.setValue(0, "value", 4); store.setValue(0, "id", 10);
  assert.deepEqual(store.getChangedColumns(0), ["value", "id"]);
  store.getChangedColumns(0).pop();
  store.setValue(0, "value", 3);
  assert.deepEqual(store.getChangedColumns(0), ["id"]);
  store.setValue(0, "id", 0);
  assert.deepEqual(store.getChangedColumns(0), []);
  store.setValue(0, "value", 9);
  store.setSort([{bind: "value"}]); store.filterData(row => row.id !== 1);
  store.addRow();
  store.subscribe(() => notifications++);
  assert.equal(store.getTotalRowCount(), 4);
  assert.equal(store.getRowCount(), 2);
  const view = store.getData();
  assert.deepEqual(view, [...store]);
  assert.equal(view[0], store.getRowData(0));
  const all = store.getData(true);
  assert.deepEqual(all, [{id: 0, value: 9}, rows[1], rows[2], {}]);
  assert.equal(all[1], rows[1]);
  all.pop(); view.reverse(); view.pop();
  assert.equal(store.getTotalRowCount(), 4); assert.equal(store.getRowCount(), 2);
  assert.equal(store.getColumnDataType("value"), "number");
  assert.equal(store.getColumnDataType("id"), undefined);
  store.getChangedIndexes(); store.getChangedColumns(0); store.getSourceIndex(0);
  assert.equal(notifications, 0);
  store.setDataTypeColumns({id: "string"});
  assert.equal(store.getColumnDataType("value"), "number");
  store.reset(); assert.deepEqual(store.getChangedColumns(0), []);
  store.loadData(rows); assert.equal(store.getColumnDataType("id"), "string");
  assert.deepEqual(store.getChangedColumns(0), []);
});

test("insertion preserves the legacy numeric rowPosition in base and transformed views", () => {
  for (const transform of ["base", "sort", "filter"] as const) {
    const store = new HGridXStore([{a: 1}, {a: 2}, {a: 3}]);
    if (transform === "sort") store.setSort([{bind: "a"}]);
    if (transform === "filter") store.filterData(row => row.a !== 1);
    store.setRowPosition(1); store.insertRow(0);
    assert.equal(store.getRowPosition(), 1);
    if (transform === "base") assert.equal(store.getRowData(1)?.a, 1);
    else assert.equal(store.getRowCount(), transform === "sort" ? 3 : 2);
  }
});

for (const transform of ["base", "sort", "filter", "both"] as const) {
  test(`deleteRows uses entry indexes and updates all views: ${transform}`, () => {
    const rows = Array.from({length: 8}, (_, id) => ({id, value: 7 - id}));
    const store = new HGridXStore(rows);
    store.insertRow(2); store.setValue(2, "id", 99); store.setValue(0, "value", 42);
    if (transform === "filter" || transform === "both") store.filterData(row => row.id !== 7);
    if (transform === "sort" || transform === "both") store.setSort([{bind: "value"}]);
    const before = store.getData(), indices = [0, 2, before.length - 1];
    const removed = indices.map(i => before[i]);
    const expectedBase = store.getData(true).filter(row => !removed.includes(row));
    store.setRowPosition(2);
    const events: HGridXStoreChangeEvent[] = []; let counts = 0;
    store.subscribe((_store, event) => events.push(event));
    store.on("rowCountChange", () => counts++);
    assert.equal(store.deleteRows([...indices, 2, -1, 0.5, NaN, Infinity, 100]), 3);
    assert.deepEqual(store.getData(), before.filter(row => !removed.includes(row)));
    assert.deepEqual(store.getData(true), expectedBase);
    assert.equal(store.getRowPosition(), 0);
    assert.deepEqual(events, [{type: "viewChanged", row: -1}]); assert.equal(counts, 1);
    assert.equal(store.deleteRows([-1, NaN]), 0); assert.equal(events.length, 1);
    const deleted = removed.filter(row => row.id !== 99).map(row => row.id).sort((a, b) => a - b);
    assert.deepEqual(store.getChangedIndexes().deleted, deleted);
    assert.deepEqual(store.getUpdatedDataObject().deletedData, deleted.map(i => rows[i]));
    store.resetFilter(); store.resetSort(); assert.deepEqual(store.getData(), expectedBase);
    store.reset(); assert.deepEqual(store.getData(), rows);
  });
}

test("deleteRows created-only rows has no CUD; position adjustment uses original indexes", () => {
  const store = new HGridXStore([], {id: "number"});
  store.addRow(); store.addRow(); store.addRow(); store.setRowPosition(1);
  assert.equal(store.deleteRows([2, 1, 0, 1]), 3);
  assert.equal(store.getRowPosition(), -1); assert.equal(store.hasChanges(), false);
});

for (const outcome of ["allow", "deny", "throw"] as const) {
  test(`deleteRows validation retains structural guard and deferred count: ${outcome}`, () => {
    const store = new HGridXStore([{id: 0}, {id: 1}, {id: 2}]);
    const events: string[] = []; let counts = 0;
    store.subscribe((_store, event) => events.push(event.type));
    store.on("rowCountChange", () => counts++);
    const failure = new Error("validation");
    store.on("beforeValueChange", source => {
      assert.equal(source.deleteRows([1, 1, 2]), 2); assert.equal(counts, 0);
      if (outcome === "throw") throw failure;
      return outcome === "allow";
    });
    if (outcome === "throw") assert.throws(() => store.setValue(0, "id", 9), error => error === failure);
    else assert.equal(store.setValue(0, "id", 9), false);
    assert.deepEqual(store.getData(), [{id: 0}]);
    assert.deepEqual(events, ["viewChanged"]); assert.equal(counts, 1);
  });
}

test("batch preserves return, nesting, prior event state and conditional notifications", () => {
  const store = new HGridXStore([{id: 0}]); const events: string[] = []; let counts = 0;
  store.subscribe((_store, event) => events.push(event.type));
  store.on("rowCountChange", () => counts++);
  assert.equal(store.batch(() => 42), 42); assert.deepEqual(events, []);
  assert.equal(store.batch(source => {
    source.setValue(0, "id", 1);
    assert.equal(source.batch(inner => {inner.addRow(); return "nested";}), "nested");
    assert.deepEqual(events, []); return source;
  }), store);
  assert.deepEqual(events, ["batchChanged"]); assert.equal(counts, 1);
  store.batch(source => {source.addRow(); source.deleteRow(source.getRowCount() - 1);});
  assert.equal(counts, 1); assert.equal(events.length, 2);
  store.suspendEvents(); store.batch(source => source.addRow());
  assert.equal(events.length, 2); store.resumeEvents();
  assert.equal(events.length, 3); assert.equal(counts, 2);
});

test("batch restores events and prioritizes work exceptions, including undefined", () => {
  for (const workFailure of [new Error("work"), undefined]) {
    const store = new HGridXStore([{id: 0}]); let events = 0;
    const countFailure = new Error("count"), count = () => {throw countFailure;};
    store.subscribe(() => events++); store.on("rowCountChange", count);
    let caught = false;
    try {store.batch(source => {source.addRow(); throw workFailure;});}
    catch (error) {caught = true; assert.equal(error, workFailure);}
    assert.equal(caught, true); assert.equal(events, 1);
    store.off("rowCountChange", count); store.addRow(); assert.equal(events, 2);
    store.on("rowCountChange", count);
    assert.throws(() => store.batch(source => source.addRow()), error => error === countFailure);
  }
});

test("batch returns a Promise without awaiting asynchronous work", async () => {
  const store = new HGridXStore([{id: 0}]); const events: string[] = [];
  store.subscribe((_store, event) => events.push(event.type));
  let resume!: () => void;
  const gate = new Promise<void>(resolve => {resume = resolve;});
  const promise = store.batch(async source => {source.addRow(); await gate; source.addRow(); return 7;});
  assert.deepEqual(events, ["batchChanged"]); resume(); assert.equal(await promise, 7);
  assert.deepEqual(events, ["batchChanged", "viewChanged"]);
});

test("dispose permanently clears state and ignores mutations and new registrations", () => {
  const store = new HGridXStore([{id: 0, value: 2}, {id: 1, value: 1}], {id: "number"});
  let calls = 0; const callback = () => {calls++;};
  const register = () => {
    store.subscribe(callback); store.on("load", callback); store.on("valueChange", callback);
    store.on("beforeValueChange", callback); store.on("rowCountChange", callback);
  };
  const unsubscribe = store.subscribe(callback); register();
  store.setValue(0, "id", 9); store.addRow(); store.deleteRow(1);
  store.setSort([{bind: "value"}]); store.filterData(row => row.id === 9);
  store.suspendEvents(); store.setValue(0, "value", 7);
  const before = calls;
  store.dispose(); store.dispose(); unsubscribe(); unsubscribe(); register();
  store.resumeEvents(); store.loadData([{id: 8, value: 9}]); store.reset();
  store.setDataTypeColumns({value: "number"}); store.setRowPosition(2);
  assert.equal(store.addRow(), -1); assert.equal(store.insertRow(0), -1);
  assert.equal(store.setValue(0, "id", 3), null);
  assert.equal(store.deleteRow(0), false); assert.equal(store.deleteRows([0]), 0);
  store.deleteAll(); store.setSort([{bind: "id"}]); store.resetSort();
  store.filterData(() => {throw new Error("must not run");}); store.resetFilter();
  assert.equal(store.batch(source => source.addRow()), -1);
  assert.deepEqual(store.getData(true), []); assert.deepEqual([...store], []);
  assert.equal(store.getRowCount(), 0); assert.equal(store.getTotalRowCount(), 0);
  assert.equal(store.getRowPosition(), -1); assert.equal(store.getSourceIndex(0), -1);
  assert.equal(store.getColumnDataType("id"), undefined);
  assert.equal(store.isSorted(), false); assert.equal(store.isFiltered(), false);
  assert.equal(store.hasChanges(), false); assert.deepEqual(store.getChangedColumns(0), []);
  assert.deepEqual(store.getChangedIndexes(), {updated: [], deleted: []});
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: []});
  assert.equal(calls, before);
});

test("dispose from validation, batch and subscriber callbacks does not throw", () => {
  const validation = new HGridXStore([{id: 0}]);
  validation.on("beforeValueChange", source => source.dispose());
  assert.equal(validation.setValue(0, "id", 1), false); assert.equal(validation.getRowCount(), 0);
  const store = new HGridXStore([{id: 0}]);
  store.batch(source => {source.addRow(); source.dispose();}); assert.equal(store.getRowCount(), 0);
  const subscribed = new HGridXStore([{id: 0}]);
  subscribed.subscribe(source => source.dispose());
  subscribed.subscribe(() => {throw new Error("disposed listener");});
  assert.doesNotThrow(() => subscribed.addRow()); assert.equal(subscribed.getRowCount(), 0);
});

test("batch propagates subscriber failure after a normal callback and restores prior disabled state on failure", () => {
  const store = new HGridXStore([{id: 0}]);
  const failure = new Error("subscriber"); let events = 0;
  const off = store.subscribe(() => {throw failure;});
  assert.throws(() => store.batch(source => source.addRow()), error => error === failure);
  off(); store.subscribe(() => events++);
  store.addRow(); assert.equal(events, 1);
  store.suspendEvents();
  assert.throws(() => store.batch(source => {source.deleteRows([0, 1]); throw failure;}), error => error === failure);
  assert.equal(events, 1); store.resumeEvents(); assert.equal(events, 2);
});

test("deleteRows during validation participates in an existing deferred batch count", () => {
  const store = new HGridXStore([{id: 0}, {id: 1}, {id: 2}]);
  let counts = 0; const events: string[] = [];
  store.on("rowCountChange", () => counts++);
  store.subscribe((_source, event) => events.push(event.type));
  store.on("beforeValueChange", source => {
    source.suspendEvents(); source.deleteRows([0, 2, 2]); return false;
  });
  assert.equal(store.setValue(1, "id", 7), false);
  assert.equal(counts, 0); assert.deepEqual(events, []);
  store.resumeEvents();
  assert.equal(counts, 1); assert.deepEqual(events, ["batchChanged"]);
  assert.deepEqual(store.getChangedIndexes(), {updated: [], deleted: [0, 2]});
});

test("created rows have no changed columns and disposal inside transform callbacks is safe", () => {
  const store = new HGridXStore([{id: 0}]);
  store.addRow(); store.setValue(1, "id", 1);
  assert.deepEqual(store.getChangedColumns(1), []);
  assert.doesNotThrow(() => store.filterData(() => {store.dispose(); return true;}));
  assert.equal(store.getRowCount(), 0);
  let sorting: HGridXStore<{id: number}>;
  sorting = new HGridXStore([{get id() {sorting.dispose(); return 0;}}, {id: 1}]);
  assert.doesNotThrow(() => sorting.setSort([{bind: "id"}]));
  assert.equal(sorting.getRowCount(), 0);
});

test("display and evaluation readers expose row status and original values in their own order", () => {
  const store = new HGridXStore([{id: 1, value: "first"}, {id: 2, value: "second"}]);
  store.setValue(0, "value", "edited");
  const added = store.addRow();
  store.setValue(added, "id", 3);
  store.setValue(added, "value", "new");
  const display = store.createDisplayReader();
  store.setSort([{bind: "id", direction: "DESC"}]);
  assert.equal(display.getRowType(0), "C");
  assert.equal(display.getOriginalValue(0, "value"), undefined);
  assert.equal(display.getRowType(2), "U");
  assert.equal(display.getOriginalValue(2, "value"), "first");
  store.filterData((row, index, reader) => {
    assert.equal(reader.getRowType(index), row.id === 1 ? "U" : row.id === 3 ? "C" : "O");
    assert.equal(reader.getOriginalValue(index, "value"), ({1: "first", 2: "second"} as Record<number, string>)[row.id]);
    return row.id !== 2;
  });
  assert.equal(display.getRowCount(), 2);
  assert.equal(display.getOriginalValue(1, "value"), "first");
  assert.equal(display.getOriginalValue(-1, "value"), null);
  assert.equal(display.getRowType(1.5), "O");
});
