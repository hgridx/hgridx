import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

test("resetFilter reports completion, including notification invalidation", () => {
  const store = new HGridXStore([{id: 1}, {id: 2}]);
  store.filterData(row => row.id === 1);
  assert.equal(store.resetFilter(), true);
  let armed = true;
  store.subscribe(() => { if (armed) { armed = false; store.filterData(row => row.id === 2); } });
  assert.equal(store.resetFilter(), false);
  assert.deepEqual(store.getData(), [{id: 2}]);
  const empty = new HGridXStore([]);
  assert.equal(empty.resetFilter(), true);
  empty.dispose();
  assert.equal(empty.resetFilter(), false);
});

for (const command of ["load", "dispose"] as const) test(`resetFilter reports notification ${command} as incomplete`, () => {
  const store = new HGridXStore([{id: 1}, {id: 2}]);
  let armed = true;
  store.subscribe(() => {
    if (!armed) return;
    armed = false;
    if (command === "load") store.loadData([{id: 9}]);
    else store.dispose();
  });
  assert.equal(store.resetFilter(), false);
  assert.deepEqual(store.getData(), command === "load" ? [{id: 9}] : []);
});
