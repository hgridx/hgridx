import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

type Row = {id: number};
const create = () => new HGridXStore<Row>([{id: 1}, {id: 2}, {id: 3}]);
const operations: Record<string, (store: HGridXStore<Row>) => void> = {
  deleteAll: store => store.deleteAll(),
  emptyLoad: store => store.loadData([]),
  replacementLoad: store => store.loadData([{id: 9}, {id: 8}]),
  deleteRow: store => { store.deleteRow(0); },
  reset: store => store.reset(),
  nestedFilter: store => store.filterData(row => row.id === 2),
  resetFilter: store => store.resetFilter(),
  sort: store => store.setSort([{bind: "id", direction: "desc"}]),
  dispose: store => store.dispose()
};

for (const [name, mutate] of Object.entries(operations)) {
  for (const batched of [false, true]) test(`filter preserves inner ${name}, batch=${batched}`, () => {
    const actual = create(), expected = create();
    if (name === "reset") {
      actual.setValue(0, "id", 11);
      expected.setValue(0, "id", 11);
    }
    actual.setRowPosition(2);
    expected.setRowPosition(2);
    const observe = (store: HGridXStore<Row>) => {
      const events: unknown[] = [];
      store.subscribe((_source, event) => events.push({...event}));
      store.on("rowCountChange", source => events.push({count: source.getRowCount()}));
      return events;
    };
    const actualEvents = observe(actual), expectedEvents = observe(expected);
    let calls = 0;
    const run = (store: HGridXStore<Row>, action: () => void) => batched ? store.batch(action) : action();
    run(expected, () => mutate(expected));
    run(actual, () => actual.filterData(() => {
      calls++;
      if (calls === 1) mutate(actual);
      return true;
    }));
    assert.equal(calls, 1, "invalidated outer scan stops immediately");
    assert.deepEqual(actual.getData(), expected.getData());
    assert.equal(actual.getTotalRowCount(), expected.getTotalRowCount());
    assert.equal(actual.getRowCount(), expected.getRowCount());
    assert.equal(actual.isFiltered(), expected.isFiltered());
    assert.equal(actual.getRowPosition(), expected.getRowPosition());
    assert.deepEqual(actual.getSort(), expected.getSort());
    assert.deepEqual(actual.getUpdatedDataObject(), expected.getUpdatedDataObject());
    assert.deepEqual(actualEvents, expectedEvents, "outer filter adds no notification");
    if (!actual.getRowCount()) {
      assert.notEqual(actual.setValue(0, "id", 99), true);
      assert.deepEqual(actual.getUpdatedDataObject(), expected.getUpdatedDataObject());
    }
  });
}

test("filter value edits do not invalidate a normal sorted scan", () => {
  const store = create();
  store.setSort([{bind: "id", direction: "desc"}]);
  const seen: number[] = [];
  store.filterData((row, index) => {
    seen.push(index);
    if (index === 0) store.setValue(0, "id", 30);
    return row.id !== 2;
  });
  assert.deepEqual(seen, [0, 1, 2]);
  assert.deepEqual(store.getData(), [{id: 30}, {id: 1}]);
});
