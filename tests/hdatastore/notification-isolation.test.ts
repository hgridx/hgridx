import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore, type HGridXStoreValueChangeEvent} from "../../src/HGridXStore";

for (const mutator of ["validation", "callback", "subscriber"] as const) {
  test(`BugFix5 column metadata is isolated from ${mutator} mutation`, () => {
    const store = new HGridXStore([{a: 1}, {a: 2}]);
    const mutate = (event: HGridXStoreValueChangeEvent) => Object.assign(event, {row: 1, bind: "zzz", oldValue: -1, newValue: 1000});
    const observed: HGridXStoreValueChangeEvent[] = [];
    store.on("beforeValueChange", (_store, event) => { if (mutator === "validation") mutate(event); });
    store.on("valueChange", (_store, event) => { observed.push({...event}); if (mutator === "callback") mutate(event); });
    store.subscribe((_store, event) => { if (event.type === "valueChange") {
      const {type: _type, ...change} = event; observed.push(change);
      if (mutator === "subscriber") mutate(event);
    }});
    store.subscribe((_store, event) => { if (event.type === "valueChange") {
      const {type: _type, ...change} = event; observed.push(change);
    }});
    assert.equal(store.setValue(0, "a", 6), true);
    assert.equal(store.getValue(0, "a"), 6);
    assert.deepEqual(observed, Array.from({length: 3}, () => ({row: 0, bind: "a", oldValue: 1, newValue: 6})));
  });
}
