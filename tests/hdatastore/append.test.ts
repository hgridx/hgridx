import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore, type HGridXStoreChangeEvent} from "../../src/HGridXStore.js";

test("append adds O rows, new binds and preserves existing O/U/C/D and source indexes", () => {
  const original = Object.freeze([{id: 1, n: 1}, {id: 2, n: 2}, {id: 3, n: 3}]);
  const store = new HGridXStore([...original], {n: "number"});
  store.setValue(0, "n", 10); store.deleteRow(1);
  const created = store.addRow(); store.setValue(created, "id", 4);
  const before = store.getUpdatedDataObject(), row = {id: 5, n: "5", extra: true};
  const events: HGridXStoreChangeEvent[] = [];
  store.subscribe((_store, event) => events.push(event));
  store.on("rowCountChange", () => assert.equal(events.at(-1)?.type, "appendChanged"));
  store.appendData([row] as never);
  assert.deepEqual(store.getUpdatedDataObject(), before);
  assert.equal(store.getRowType(3), "O"); assert.equal(store.getSourceIndex(3), 3);
  assert.equal(store.getValue(3, "extra"), true); assert.equal(store.getValue(3, "n"), "5");
  assert.equal(store.getColumnDataType("n"), "number");
  assert.equal(events.length, 1); assert.deepEqual((events[0] as {rowMapping: readonly number[]}).rowMapping, [0, 1, 2]);
  assert.equal(Object.isFrozen((events[0] as {rowMapping: unknown}).rowMapping), true);
  store.reset(); assert.deepEqual(store.getData(), [...original, row]);
});

test("active all-match filter is reapplied to new rows and sorting stays stable", () => {
  const store = new HGridXStore([{n: 2}, {n: 4}], {n: "number"});
  store.filterData(row => row.n % 2 === 0); assert.equal(store.isFiltered(), false);
  store.setSort([{bind: "n", direction: "asc"}]); store.setRowPosition(1);
  let event: HGridXStoreChangeEvent | undefined; store.subscribe((_s, e) => {event = e;});
  store.appendData([{n: 3}, {n: 0}, {n: 4}]);
  assert.deepEqual(store.getData().map(row => row.n), [0, 2, 4, 4]);
  assert.deepEqual(event?.type === "appendChanged" ? event.rowMapping : [], [1, 2]);
  assert.equal(store.getRowPosition(), 2);
  store.resetFilter(); store.appendData([{n: 5}]);
  assert.deepEqual(store.getData().map(row => row.n), [0, 2, 3, 4, 4, 5]);
});

for (const kind of ["predicate", "getter", "createdWrite", "load", "bind", "dispose"] as const) {
  test(`append candidate failure/reentry ${kind} never publishes partial append`, () => {
    let armed = false;
    const store = new HGridXStore<Record<string, unknown>>([{n: 2}, {n: 4}]);
    const created = store.addRow(); store.setValue(created, "n", 6);
    store.filterData((row, index) => {
      if (armed && kind !== "getter") {
        armed = false;
        if (kind === "predicate") throw Error("predicate");
        if (kind === "createdWrite") store.setValue(created, "n", 60);
        if (kind === "load") store.loadData([{n: 9}]);
        if (kind === "bind") store.registerBinds(["sideEffect"]);
        if (kind === "dispose") store.dispose();
      }
      return index >= 0 && !!row;
    });
    store.setSort([{bind: "n", direction: "asc"}]); armed = true;
    const row = kind === "getter" ? {get n() {throw Error("getter");}} : {n: 8};
    assert.throws(() => store.appendData([row]));
    assert.equal(store.getData(true).includes(row), false);
    assert.equal(store.getTotalRowCount(), kind === "dispose" ? 0 : kind === "load" ? 1 : 3);
    if (kind === "createdWrite") assert.equal(store.getValue(created, "n"), 60);
    if (kind === "bind") {store.appendData([{sideEffect: 1}]); assert.equal(store.getValue(3, "sideEffect"), 1);}
  });
}

test("append batches preserve entry mapping, suppress individual events and coalesce rowCount", () => {
  const store = new HGridXStore([{n: 4}, {n: 2}]); store.setSort([{bind: "n", direction: "asc"}]);
  const events: HGridXStoreChangeEvent[] = []; let counts = 0;
  store.subscribe((_s, event) => events.push(event)); store.on("rowCountChange", () => counts++);
  store.batch(current => {current.appendData([{n: 1}]); current.appendData([{n: 3}]); current.setSort([{bind: "n", direction: "desc"}]);});
  assert.equal(events.length, 1); assert.equal(counts, 1);
  assert.deepEqual(events[0], {type: "batchChanged", row: -1, rowMapping: [2, 0]});
  store.batch(current => {current.appendData([{n: 5}]); current.loadData([{n: 8}]);});
  assert.equal(events.at(-1)?.type, "batchChanged"); assert.equal("rowMapping" in events.at(-1)!, false);
});

test("veto is a safety gate while suspended; empty/disposed are inert; post errors retain data", () => {
  const store = new HGridXStore([{n: 1}]);
  const stop = store.on("beforeAppend", () => false);
  store.suspendEvents(); assert.throws(() => store.appendData([{n: 2}]), /deferred/);
  assert.equal(store.getRowCount(), 1); stop(); store.resumeEvents();
  let events = 0; store.subscribe(() => {events++; throw Error("observer");});
  store.appendData([]); assert.equal(events, 0);
  assert.throws(() => store.appendData([{n: 2}]), /observer/); assert.equal(store.getRowCount(), 2);
  store.dispose(); store.appendData([{n: 3}]); assert.equal(store.getRowCount(), 0);
});

test("batch entry mapping survives in-place deletion/insertion before append", () => {
  const store = new HGridXStore([{n: 1}, {n: 2}, {n: 3}]);
  let event: HGridXStoreChangeEvent | undefined; store.subscribe((_s, e) => {event = e;});
  store.batch(current => {
    current.deleteRow(0); const row = current.insertRow(1); current.setValue(row, "n", 4);
    current.appendData([{n: 5}]); current.setSort([{bind: "n", direction: "asc"}]);
  });
  assert.deepEqual(store.getData().map(row => row.n), [2, 3, 4, 5]);
  assert.deepEqual(event?.type === "batchChanged" ? event.rowMapping : [], [-1, 0, 1]);
});

test("nested append notification maps from each observer's earliest unseen view", () => {
  const store = new HGridXStore([{n: 2}, {n: 3}]); store.setSort([{bind: "n", direction: "asc"}]);
  let nested = false; const maps: number[][] = [];
  store.subscribe((_s, event) => {if (event.type === "appendChanged" && !nested) {nested = true; store.appendData([{n: 0}]);}});
  store.subscribe((_s, event) => {if (event.type === "appendChanged") maps.push([...event.rowMapping]);});
  store.appendData([{n: 1}]);
  assert.deepEqual(store.getData().map(row => row.n), [0, 1, 2, 3]);
  assert.deepEqual(maps, [[2, 3], [0, 1, 2, 3]]);
});

test("a nested value notification does not consume an unseen append mapping", () => {
  const store = new HGridXStore([{n: 2}, {n: 3}]); store.setSort([{bind: "n", direction: "asc"}]);
  let mapping: readonly number[] = [];
  store.subscribe((_s, event) => {if (event.type === "appendChanged") store.setValue(0, "n", 9);});
  store.subscribe((_s, event) => {if (event.type === "appendChanged") mapping = event.rowMapping;});
  store.appendData([{n: 1}]); assert.deepEqual(mapping, [1, 2]);
});
