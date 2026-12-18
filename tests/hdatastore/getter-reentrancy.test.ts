import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

type Row = {id: number};

for (const command of ["sort", "filter", "resetFilter"] as const) {
  test(`BugFix5 ${command} invalidated by insert retains previously applied metadata`, () => {
    let armed = false;
    const row = {id: 2, get v() { if (armed) { armed = false; store.insertRow(0); } return 2; }};
    const store = new HGridXStore([row, {id: 1, v: 1}, {id: 3, v: 3}]);
    store.setSort([{bind: "v", direction: "asc"}]);
    if (command === "resetFilter") store.filterData(r => r.id !== 3);
    const previousSort = store.getSort(), filtered = store.isFiltered();
    const order = store.getData().map(r => r.id);
    armed = true;
    const applied = command === "sort" ? store.setSort([{bind: "v", direction: "desc"}])
      : command === "filter" ? store.filterData(r => r.id !== 3) : store.resetFilter();
    assert.deepEqual(store.getSort(), previousSort);
    assert.equal(store.isFiltered(), filtered);
    assert.deepEqual(store.getData().map(r => r.id), order);
    assert.equal(store.getTotalRowCount(), 4, "nested insertion remains committed");
    if (command !== "sort") assert.equal(applied, false);
  });
}
const mutations: Record<string, (store: HGridXStore<Row>) => void> = {
  deleteAll: store => store.deleteAll(),
  deleteRow: store => { store.deleteRow(0); },
  emptyLoad: store => store.loadData([]),
  load: store => store.loadData([{id: 9}]),
  nestedSort: store => store.setSort([{bind: "id", direction: "desc"}]),
  dispose: store => store.dispose()
};
for (const command of ["sort", "filter", "resetFilter"] as const) {
  for (const [name, mutate] of Object.entries(mutations)) {
    for (const batch of [false, true]) test(`${command} getter preserves inner ${name}, batch=${batch}`, () => {
      const create = () => {
        let armed = false;
        const row = {get id() { if (armed) { armed = false; mutate(store); } return 2; }};
        const store = new HGridXStore([row, {id: 1}, {id: 3}]);
        store.setSort([{bind: "id", direction: "asc"}]);
        if (command === "resetFilter") store.filterData(() => true);
        return {store, arm() { armed = true; }};
      };
      const actual = create(), expected = create();
      const apply = (store: HGridXStore<Row>) => command === "sort" ? store.setSort([{bind: "id", direction: "asc"}])
        : command === "filter" ? store.filterData(() => true) : store.resetFilter();
      // Match the state established by the outer command before its getter runs.
      apply(expected.store);
      const observe = (store: HGridXStore<Row>) => {
        const events: unknown[] = [];
        store.subscribe((_source, event) => events.push({...event}));
        store.on("rowCountChange", source => events.push({count: source.getRowCount()}));
        return events;
      };
      const actualEvents = observe(actual.store), expectedEvents = observe(expected.store);
      const run = (store: HGridXStore<Row>, fn: () => void) => batch ? store.batch(fn) : fn();
      run(expected.store, () => mutate(expected.store));
      actual.arm();
      let applied: boolean | void;
      run(actual.store, () => { applied = apply(actual.store); });
      assert.deepEqual(actual.store.getData(), expected.store.getData());
      assert.equal(actual.store.getRowCount(), expected.store.getRowCount());
      assert.equal(actual.store.getTotalRowCount(), expected.store.getTotalRowCount());
      assert.equal(actual.store.isSorted(), expected.store.isSorted());
      assert.deepEqual(actual.store.getSort(), expected.store.getSort());
      assert.deepEqual(actual.store.getUpdatedDataObject(), expected.store.getUpdatedDataObject());
      assert.deepEqual(actualEvents, expectedEvents, "invalidated outer command adds no notifications");
      if (command !== "sort") assert.equal(applied!, false);
    });
  }
}

for (const name of ["deleteAll", "load", "dispose"]) {
  for (const point of ["initial", "current", "copy", "original", "conversion"] as const) {
    test(`setValue ${point} getter preserves inner ${name}`, () => {
      let store: HGridXStore<{id: unknown; extra: string}>;
      let armed = false, reads = 0;
      const fire = () => {
        armed = false;
        if (name === "deleteAll") store.deleteAll();
        else if (name === "load") store.loadData([{id: 9, extra: "new"}]);
        else store.dispose();
      };
      const row = {
        get id() {
          reads++;
          if (armed && ((point === "initial" && reads === 1) || (point === "current" && reads === 2) || (point === "original" && reads === 4))) fire();
          return 1;
        },
        get extra() { if (armed && point === "copy") fire(); return "x"; }
      };
      store = new HGridXStore<{id: unknown; extra: string}>([row], point === "conversion" ? {id: "string"} : {});
      const events: string[] = [];
      store.subscribe((_source, event) => events.push(event.type));
      armed = true;
      const value = point === "conversion" ? {toString() { if (armed) fire(); return "2"; }} : 2;
      assert.equal(store.setValue(0, "id", value), false);
      assert.equal(store.getTotalRowCount(), name === "load" ? 1 : 0);
      assert.equal(store.getRowCount(), name === "load" ? 1 : 0);
      assert.deepEqual(store.getChangedIndexes(), {updated: [], deleted: name === "deleteAll" ? [0] : []});
      assert.deepEqual(store.getUpdatedDataObject().updatedData, []);
      assert.equal(events.includes("valueChange"), false);
      assert.deepEqual(events, name === "dispose" ? [] : [name === "load" ? "load" : "viewChanged"]);
    });
  }
}

test("sort value coercion cannot publish keys invalidated by toString", () => {
  let store: HGridXStore<{id: unknown}>;
  const value = {toString() { store.deleteAll(); return "2"; }};
  store = new HGridXStore<{id: unknown}>([{id: value}, {id: 1}], {id: "string"});
  let events = 0; store.subscribe(() => events++);
  store.setSort([{bind: "id", direction: "asc"}]);
  assert.deepEqual(store.getData(), []);
  assert.equal(store.getTotalRowCount(), 0);
  assert.equal(events, 1);
});
