import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

test("BugFix5 explicit bind registration adds no type, data, CUD or notifications", () => {
  const store = new HGridXStore<Record<string, unknown>>([]);
  const events: unknown[] = []; store.subscribe((_store, event) => events.push(event));
  assert.equal(store.getValue(0, "a"), null);
  store.registerBinds(["a", "a"]);
  assert.equal(store.getColumnDataType("a"), undefined);
  assert.deepEqual(store.getData(), []); assert.equal(store.hasChanges(), false); assert.deepEqual(events, []);
  store.addRow(); assert.equal(store.setValue(0, "a", "x"), true);
  store.loadData([]); store.addRow();
  assert.equal(store.setValue(0, "a", "unregistered"), null, "load resets untyped registrations for standalone Stores");
  store.registerBinds(["a"]); assert.equal(store.setValue(0, "a", "next"), true);
  store.dispose(); store.registerBinds(["b"]); assert.equal(store.getValue(0, "b"), null);
});
