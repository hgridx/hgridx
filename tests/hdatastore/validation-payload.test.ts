import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

for (const outcome of ["allow", "deny", "throw"] as const) {
  for (const mode of ["before", "after", "restore", "later", "toggle", "repaused", "laterRestore", "hidden", "filter"] as const) {
    test(`validation count suspension ${outcome}/${mode}`, () => {
      const store = new HGridXStore([{id: 1}]);
      const events: string[] = [];
      let counts = 0;
      store.subscribe((_, event) => events.push(event.type));
      store.on("rowCountChange", () => counts++);
      store.on("load", () => assert.fail("loaded replay"));
      store.on("valueChange", () => assert.fail("column replay"));
      store.on("beforeValueChange", current => {
        if (mode === "hidden") {current.filterData(row => row.id === 1); current.setSort([{bind: "id"}]);}
        if (mode === "before") current.suspendEvents();
        if (mode === "filter") current.filterData(() => false);
        else current.addRow();
        current.suspendEvents();
        if (mode === "restore") current.deleteRow(1);
        if (mode === "toggle") {
          current.resumeEvents();
          current.suspendEvents();
          current.resumeEvents();
        }
        if (mode === "repaused") {
          current.resumeEvents(); current.suspendEvents();
        }
        assert.equal(counts, 0);
        if (outcome === "throw") throw new Error("validation");
        return outcome !== "deny";
      });
      if (outcome === "throw") assert.throws(() => store.setValue(0, "id", 2), /validation/);
      else assert.equal(store.setValue(0, "id", 2), false);
      if (mode === "later") {store.addRow(); store.deleteRow(1);}
      if (mode === "laterRestore") store.deleteRow(1);
      const expected = mode === "restore" || mode === "laterRestore" || mode === "hidden" ? 0 : 1;
      assert.equal(counts, mode === "toggle" ? expected : 0);
      const delivered = [...events];
      store.resumeEvents();
      assert.equal(counts, expected);
      assert.deepEqual(events.filter(e => e !== "batchChanged"), delivered.filter(e => e !== "batchChanged"));
      const finalEvents = [...events];
      store.resumeEvents();
      assert.equal(counts, expected);
      assert.deepEqual(events, finalEvents);
    });
  }
}

test("deferred batch count permits load reentry and propagates count failure", () => {
  const store = new HGridXStore([{id: 1}]);
  store.on("beforeValueChange", s => {s.addRow(); s.suspendEvents();});
  store.setValue(0, "id", 2);
  let entered = false;
  store.on("rowCountChange", s => {
    if (!entered) {entered = true; s.loadData([{id: 100}]);}
  });
  store.resumeEvents();
  assert.deepEqual([...store], [{id: 100}]);
  assert.equal(store.hasChanges(), false);
  store.setValue(0, "id", 2);
  const failure = new Error("count");
  store.on("rowCountChange", () => {throw failure;});
  assert.throws(() => store.resumeEvents(), error => error === failure);
  store.resumeEvents(); // drained before dispatch
});

test("empty created cache is invalidated and payload copies remain fresh", () => {
  const originals = [{id: 1}, {id: 2}];
  const store = new HGridXStore(originals);
  assert.deepEqual(store.getUpdatedDataObject().addedData, []);
  store.setValue(1, "id", 20);
  store.insertRow(0); store.setValue(0, "id", 3);
  store.addRow(); store.setValue(3, "id", 4);
  store.setSort([{bind: "id", direction: "desc"}]); store.filterData(row => row.id !== 3);
  const payload = store.getUpdatedDataObject();
  assert.deepEqual(payload, {addedData: [{id: 3}, {id: 4}], updatedData: [{id: 20}], deletedData: []});
  payload.addedData[0].id = 999; payload.updatedData[0].id = 999;
  assert.equal(store.getUpdatedDataObject().addedData[0].id, 3);
  assert.equal(store.getUpdatedDataObject().updatedData[0].id, 20);
  store.setValue(1, "id", 40);
  assert.equal(store.getUpdatedDataObject().addedData[1].id, 40);
  store.resetFilter(); store.resetSort();
  store.deleteRow(0); store.deleteRow(2);
  assert.deepEqual(store.getUpdatedDataObject().addedData, []);
  store.addRow(); assert.deepEqual(store.getUpdatedDataObject().addedData, [{}]);
  store.deleteAll(); assert.deepEqual(store.getUpdatedDataObject().addedData, []);
  store.reset(); assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: []});
  assert.deepEqual([...store], originals);
  store.addRow(); store.getUpdatedDataObject(); store.loadData([{id: 9}]);
  assert.deepEqual(store.getUpdatedDataObject(), {addedData: [], updatedData: [], deletedData: []});
  store.addRow(); assert.deepEqual(store.getUpdatedDataObject().addedData, [{}]);
});
