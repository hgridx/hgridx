import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

for (const command of ["sort", "filter", "resetFilter"] as const) {
  test(`${command} calculation exception preserves view metadata and position, then retries`, () => {
    let armed = false;
    const failure = new Error("sort failure");
    const store = new HGridXStore([{id: 2, get rank() { if (armed) throw failure; return 1; }}, {id: 1, rank: 2}, {id: 3, rank: 3}]);
    store.setSort([{bind: "id", direction: "asc"}]);
    if (command !== "sort") store.setSort([{bind: "rank", direction: "asc"}]);
    if (command === "resetFilter") store.filterData(row => row.id !== 3);
    store.setRowPosition(1);
    const before = {data: store.getData(), sort: store.getSort(), sorted: store.isSorted(), filtered: store.isFiltered(), position: store.getRowPosition()};
    const events: unknown[] = [];
    store.subscribe((_s, event) => events.push(event));
    const run = () => command === "sort" ? store.setSort([{bind: "rank", direction: "desc"}]) : command === "filter" ? store.filterData(row => row.id !== 3) : store.resetFilter();
    armed = true;
    assert.throws(run, error => error === failure);
    assert.deepEqual({data: store.getData(), sort: store.getSort(), sorted: store.isSorted(), filtered: store.isFiltered(), position: store.getRowPosition()}, before);
    assert.deepEqual(events, []);
    armed = false; run();
    assert.equal(events.length, 1);
  });
}

for (const inner of ["value", "load", "filter", "dispose"] as const) {
  test(`sort exception preserves completed inner ${inner}`, () => {
    let armed = false;
    const failure = new Error("inner then failure");
    const row = {id: 2, get rank() {
      if (armed) {
        armed = false;
        if (inner === "value") store.setValue(0, "id", 20);
        if (inner === "load") store.loadData([{id: 9, rank: 9}]);
        if (inner === "filter") store.filterData(row => row.id === 1);
        if (inner === "dispose") store.dispose();
        throw failure;
      }
      return 1;
    }};
    const store = new HGridXStore([row, {id: 1, rank: 2}]);
    const events: string[] = [];
    store.subscribe((_s, event) => events.push(event.type));
    armed = true;
    assert.throws(() => store.setSort([{bind: "rank", direction: "asc"}]), error => error === failure);
    assert.deepEqual(store.getData().map(row => row.id), inner === "value" ? [20, 1] : inner === "load" ? [9] : inner === "filter" ? [1] : []);
    assert.deepEqual(events, inner === "value" ? ["valueChange"] : inner === "load" ? ["load"] : inner === "filter" ? ["viewChanged"] : []);
    if (inner === "value") {
      assert.deepEqual(store.getSort(), []);
      assert.deepEqual(store.getChangedColumns(0), ["id"]);
      assert.equal(store.getUpdatedDataObject().updatedData[0].id, 20);
    }
  });
}

test("normalization exception preserves prior sort and propagates original error", () => {
  const failure = new Error("coercion");
  const store = new HGridXStore<{id: number; rank: unknown}>([{id: 2, rank: {toString() { throw failure; }}}, {id: 1, rank: 2}]);
  store.setSort([{bind: "id", direction: "asc"}]);
  assert.throws(() => store.setSort([{bind: "rank", direction: "asc"}]), error => error === failure);
  assert.deepEqual(store.getSort(), [{bind: "id", direction: "asc"}]);
  assert.deepEqual(store.getData().map(row => row.id), [1, 2]);
});

test("subscriber exception after commit does not roll back the published sort", () => {
  const store = new HGridXStore([{id: 2}, {id: 1}]);
  const failure = new Error("subscriber");
  store.subscribe(() => { throw failure; });
  assert.throws(() => store.setSort([{bind: "id", direction: "asc"}]), error => error === failure);
  assert.deepEqual(store.getData(), [{id: 1}, {id: 2}]);
  assert.deepEqual(store.getSort(), [{bind: "id", direction: "asc"}]);
});

for (const command of ["sort", "resetFilter"] as const) {
  test(`request reproduction: ${command} restores state after bad sort`, () => {
    let armed = false;
    const failure = new Error("nested sort failure");
    const row = {id: 2, get rank() {
      if (armed) { armed = false; store.setSort([{bind: "bad", direction: "asc"}]); }
      return 1;
    }, get bad(): number { throw failure; }};
    const store = new HGridXStore([row, {id: 1, rank: 2, bad: 2}, {id: 3, rank: 3, bad: 3}]);
    store.setSort([{bind: command === "sort" ? "id" : "rank", direction: "asc"}]);
    if (command === "resetFilter") store.filterData(row => row.id !== 3);
    store.setRowPosition(1);
    const before = store.getData();
    const sort = store.getSort();
    armed = true;
    assert.throws(() => command === "sort" ? store.setSort([{bind: "rank", direction: "asc"}]) : store.resetFilter(), error => error === failure);
    assert.deepEqual(store.getData(), before);
    assert.deepEqual(store.getSort(), sort);
    assert.equal(store.isFiltered(), command === "resetFilter");
    assert.equal(store.getRowPosition(), 1);
  });
}

for (const command of ["sort", "filter", "resetFilter"] as const) {
  for (const nested of ["sort", "filter", "resetFilter"] as const) {
    test(`${command} restores its state after nested ${nested} calculation failure`, () => {
      let armed = false;
      let failing = false;
      const failure = new Error("nested calculation");
      const row = {
        id: 2,
        get rank() {
          if (failing) throw failure;
          if (armed) {
            armed = false;
            failing = true;
            if (nested === "sort") store.setSort([{bind: "rank", direction: "desc"}]);
            else if (nested === "filter") store.filterData(() => true);
            else store.resetFilter();
          }
          return 1;
        }
      };
      const store = new HGridXStore([row, {id: 1, rank: 2}, {id: 3, rank: 3}]);
      store.setSort([{bind: "rank", direction: "asc"}]);
      store.filterData(row => row.id !== 3);
      store.setRowPosition(1);
      const snapshot = () => ({
        ids: store.getData().map(row => row.id),
        sort: store.getSort(), sorted: store.isSorted(),
        filtered: store.isFiltered(), position: store.getRowPosition()
      });
      const before = snapshot();
      const events: string[] = [];
      store.subscribe((_store, event) => events.push(event.type));
      const run = () => command === "sort" ? store.setSort([{bind: "rank", direction: "desc"}])
        : command === "filter" ? store.filterData(() => true) : store.resetFilter();
      armed = true;
      assert.throws(run, error => error === failure);
      assert.deepEqual(snapshot(), before);
      assert.deepEqual(events, []);
      failing = false;
      run();
      assert.equal(events.length, 1);
      assert.deepEqual(store.getData().map(row => row.id), command === "sort" ? [1, 2] : [2, 1, 3]);
    });
  }
}

test("outer failure preserves a nested sort committed before subscriber failure", () => {
  let armed = false;
  const failure = new Error("subscriber");
  const row = {id: 2, get rank() {
    if (armed) { armed = false; store.setSort([{bind: "id", direction: "desc"}]); }
    return 1;
  }};
  const store = new HGridXStore([row, {id: 1, rank: 2}]);
  store.setRowPosition(1);
  store.subscribe(() => { throw failure; });
  armed = true;
  assert.throws(() => store.setSort([{bind: "rank", direction: "asc"}]), error => error === failure);
  assert.deepEqual(store.getData().map(row => row.id), [2, 1]);
  assert.deepEqual(store.getSort(), [{bind: "id", direction: "desc"}]);
  assert.equal(store.getRowPosition(), -1);
});
