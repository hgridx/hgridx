import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

for (const action of ["delete", "deleteAll", "load", "reset", "insert", "add", "sort", "resetSort", "filter", "resetFilter"] as const) {
  test(`validation ${action} invalidates outer write without a column event`, () => {
    const store = new HGridXStore([{id: 1, a: 2}, {id: 2, a: 1}]);
    let columns = 0;
    store.on("valueChange", () => columns++);
    store.subscribe((_store, event) => {if (event.type === "valueChange") columns++;});
    store.on("beforeValueChange", current => {
      switch (action) {
        case "delete": current.deleteRow(0); break;
        case "deleteAll": current.deleteAll(); break;
        case "load": current.loadData([{id: 100, a: 100}]); break;
        case "reset": current.reset(); break;
        case "insert": current.insertRow(0); break;
        case "add": current.addRow(); break;
        case "sort": current.setSort([{bind: "a"}]); break;
        case "resetSort": current.resetSort(); break;
        case "filter": current.filterData(row => row.id === 2); break;
        case "resetFilter": current.resetFilter(); break;
      }
      return true;
    });
    assert.equal(store.setValue(0, "a", 9), false);
    assert.equal(columns, 0);
    assert.deepEqual(store.getUpdatedDataObject().updatedData, []);
    if (action === "delete") assert.deepEqual(store.getUpdatedDataObject().deletedData, [{id: 1, a: 2}]);
    if (action === "load") {
      assert.deepEqual(store.getRowData(0), {id: 100, a: 100});
      assert.equal(store.hasChanges(), false);
    }
  });
}

for (const nested of [2, 9]) test(`validation nested same-cell write ${nested} refreshes oldValue`, () => {
  const store = new HGridXStore([{a: 1}]);
  const events: unknown[] = [];
  let validations = 0;
  store.on("beforeValueChange", current => {validations++; current.setValue(0, "a", nested);});
  store.on("valueChange", (_store, event) => events.push(event));
  assert.equal(store.setValue(0, "a", 9), nested !== 9);
  assert.equal(validations, 1);
  assert.deepEqual(events, nested === 9 ? [] : [{row: 0, bind: "a", oldValue: 2, newValue: 9}]);
});

test("deleted payload uses original order and original values with fresh shallow copies", () => {
  const rows = [{id: 1, a: 3, nested: {}}, {id: 2, a: 1, nested: {}}, {id: 3, a: 2, nested: {}}];
  const store = new HGridXStore(rows);
  store.setValue(2, "id", 30);
  store.setSort([{bind: "a"}]);
  store.deleteRow(1); // U, original id 3
  assert.deepEqual(store.getUpdatedDataObject().deletedData.map(row => row.id), [3]);
  store.filterData(row => row.id !== 2);
  store.deleteRow(0); // O, original id 1
  const payload = store.getUpdatedDataObject();
  assert.deepEqual(payload.deletedData.map(row => row.id), [1, 3]);
  assert.equal(payload.deletedData[0].nested, rows[0].nested);
  payload.deletedData[0].id = 99;
  assert.equal(store.getUpdatedDataObject().deletedData[0].id, 1);
  store.reset();
  assert.deepEqual(store.getUpdatedDataObject().deletedData, []);
  store.deleteAll();
  store.loadData(rows);
  assert.deepEqual(store.getUpdatedDataObject().deletedData, []);
});

for (const hidden of [false, true]) test(`deleteAll removes O/U/C including hidden rows: ${hidden}`, () => {
  const rows = [{id: 1}, {id: 2}, {id: 3}];
  const store = new HGridXStore(rows);
  store.setValue(1, "id", 20);
  store.addRow(); store.setValue(3, "id", 4);
  store.deleteRow(2); // previously deleted row must remain in payload
  store.filterData(row => !hidden && row.id === 20);
  store.setSort([{bind: "id", direction: "desc"}]);
  store.setRowPosition(8);
  const events: unknown[] = [];
  let counts = 0;
  store.subscribe((_store, event) => events.push(event));
  store.on("rowCountChange", () => counts++);
  store.on("load", () => assert.fail("deleteAll is not load"));
  store.deleteAll();
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: rows});
  assert.equal(store.getRowCount(), 0);
  assert.equal(store.getRowPosition(), -1);
  assert.equal(store.hasChanges(), true);
  assert.equal(store.isSorted(), true);
  assert.equal(store.isFiltered(), true);
  assert.deepEqual(store.getSort(), [{bind: "id", direction: "desc"}]);
  assert.deepEqual(events, [{type: "viewChanged", row: -1}]);
  assert.equal(counts, hidden ? 0 : 1);
  store.deleteAll();
  assert.equal(events.length, 1);
  store.reset();
  assert.deepEqual([...store], rows);
  assert.equal(store.hasChanges(), false);
});

test("deleteAll on only created rows removes changes and batches one view notification", () => {
  const store = new HGridXStore([], {id: "number"});
  store.addRow(); store.setValue(0, "id", 1);
  const events: unknown[] = [];
  let counts = 0;
  store.subscribe((_store, event) => events.push(event));
  store.on("rowCountChange", () => counts++);
  store.suspendEvents();
  store.deleteAll();
  assert.equal(store.hasChanges(), false);
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: []});
  store.resumeEvents();
  assert.deepEqual(events, [{type: "batchChanged", row: -1}]);
  assert.equal(counts, 1);
});

for (const outcome of ["allow", "deny", "throw", "batch", "sameCount"] as const) {
  test(`validation count is deferred once on ${outcome}`, () => {
    const store = new HGridXStore([{id: 1}]);
    let counts = 0;
    store.on("rowCountChange", () => counts++);
    store.on("beforeValueChange", current => {
      if (outcome === "batch") current.suspendEvents();
      current.addRow(); current.addRow();
      if (outcome === "sameCount") {current.deleteRow(1); current.deleteRow(1);}
      assert.equal(counts, 0);
      if (outcome === "throw") throw new Error("validation");
      return outcome !== "deny";
    });
    if (outcome === "throw") assert.throws(() => store.setValue(0, "id", 9), /validation/);
    else assert.equal(store.setValue(0, "id", 9), false);
    assert.equal(counts, outcome === "batch" || outcome === "sameCount" ? 0 : 1);
    if (outcome === "batch") {store.resumeEvents(); assert.equal(counts, 1);}
    assert.equal(store.getValue(0, "id"), 1);
  });
}

test("validation exception takes priority over a count callback exception", () => {
  const store = new HGridXStore([{id: 1}]);
  const failure = new Error("validation");
  let counts = 0;
  store.on("rowCountChange", () => {counts++; throw new Error("count");});
  const unsubscribeBeforeColumnChange0 = store.on("beforeValueChange", current => {current.addRow(); throw failure;});
  assert.throws(() => store.setValue(0, "id", 9), error => error === failure);
  assert.equal(counts, 1);
  unsubscribeBeforeColumnChange0();
  assert.equal(store.setValue(0, "id", 2), true);
});

test("a deferred count callback can replace data without an outer stale write", () => {
  const store = new HGridXStore([{id: 1}]);
  let replaced = false;
  store.on("rowCountChange", current => {
    if (!replaced) {replaced = true; current.loadData([{id: 100}]);}
  });
  store.on("beforeValueChange", current => {current.addRow();});
  assert.equal(store.setValue(0, "id", 9), false);
  assert.deepEqual(store.getRowData(0), {id: 100});
  assert.equal(store.hasChanges(), false);
});

test("created payload follows base order even when anchor positions collide", () => {
  const store = new HGridXStore<Record<string, unknown>>([{id: 1}, {id: 2}]);
  store.setValue(store.insertRow(1), "id", "X");
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: "X"}]);
  store.setValue(store.insertRow(0), "id", "Y");
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: "Y"}, {id: "X"}]);
  store.setSort([{bind: "id", direction: "desc"}]);
  store.filterData(row => row.id === "X");
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: "Y"}, {id: "X"}]);
  store.setValue(0, "id", "XX");
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: "Y"}, {id: "XX"}]);
  store.deleteRow(0);
  assert.deepEqual(store.getUpdatedDataObject().addedData, [{id: "Y"}]);
});

for (const type of [undefined, "number", "string", "boolean"] as const) {
  test(`${type ?? "untyped"} distinct orders original values like ASC sort and preserves equal keys`, () => {
    const values = type === "boolean" ? [true, "false", false, 2, 1, "0", null, undefined, NaN]
      : type === "number" ? [5, "", -1, "  ", null, undefined, NaN, "bad", "5"]
      : type === "string" ? [10, 9, null, undefined, 10, "10"]
      : ["c", "a", "b", 10, 2, null, undefined, NaN];
    const store = new HGridXStore(values.map(value => ({value})), type ? {value: type} : {});
    store.setSort([{bind: "value"}]);
    assert.deepEqual(store.getDistinctValues("value", true), [...new Set([...store].map(row => row?.value))]);
    if (type === undefined) assert.deepEqual(store.getDistinctValues("value", true), [2, 10, "a", "b", "c", null, undefined, NaN]);
    if (type === "boolean") assert.deepEqual(store.getDistinctValues("value", true), ["false", false, "0", true, 2, 1, null, undefined, NaN]);
    if (type === "string") assert.deepEqual(store.getDistinctValues("value", true), [10, "10", 9, null, undefined]);
  });
}

test("number sort keeps blank strings last in both directions", () => {
  const store = new HGridXStore([{value: 5}, {value: ""}, {value: -1}, {value: "  "}], {value: "number"});
  store.setSort([{bind: "value"}]);
  assert.deepEqual([...store].map(row => row?.value), [-1, 5, "", "  "]);
  store.setSort([{bind: "value", direction: "desc"}]);
  assert.deepEqual([...store].map(row => row?.value), [5, -1, "", "  "]);
});

test("SameValueZero restores NaN rows and absent fields without changing originals", () => {
  const original = {a: NaN, b: 1, zero: 0};
  const store = new HGridXStore([original], {missing: "string"});
  assert.equal(store.setValue(0, "a", NaN), false);
  assert.equal(store.setValue(0, "zero", -0), false);
  store.setValue(0, "b", 2);
  store.setValue(0, "missing", "x");
  store.setValue(0, "b", 1);
  assert.equal(store.getRowType(0), "U");
  store.setValue(0, "missing", undefined);
  assert.equal(store.getRowData(0), original);
  assert.deepEqual(original, {a: NaN, b: 1, zero: 0});
  assert.equal(store.hasChanges(), false);
});

test("boolean conversion handles empty values, false text and truthy values on O and C rows", () => {
  for (const created of [false, true]) for (const [input, expected] of [
    [null, null], [undefined, null], ["false", false], [" FALSE ", false], ["0", false],
    [" ", false], [0, false], [NaN, false], ["true", true], ["yes", true], [2, true], [{}, true]
  ] as const) {
    const store = new HGridXStore<Record<string, unknown>>(created ? [] : [{value: "initial"}], {value: "boolean"});
    if (created) store.addRow();
    store.setValue(0, "value", input);
    assert.equal(store.getValue(0, "value"), expected);
  }
});

test("string and untyped writes preserve nullish values and remove numeric fallback", () => {
  for (const created of [false, true]) for (const type of ["string", undefined] as const) {
    for (const input of ["abc", "12abc", 9, false, null, undefined, NaN]) {
      const target = new HGridXStore<Record<string, unknown>>([{value: 1}], type ? {value: type} : {});
      if (created) {target.addRow(); target.deleteRow(0);}
      target.setValue(0, "value", input);
      assert.equal(target.getValue(0, "value"), type && input != null ? String(input) : input);
    }
  }
});
