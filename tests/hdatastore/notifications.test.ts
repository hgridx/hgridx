import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore, type HGridXStoreChangeEvent} from "../../src/HGridXStore";

test("validation, column callback and subscription observe converted values in order", () => {
  const store = new HGridXStore([{id: 1}], {id: "number"});
  const log: string[] = [];
  store.on("beforeValueChange", (_store, event) => {log.push("validate"); assert.equal(event.newValue, 2);});
  store.on("valueChange", (_store, event) => {log.push("column"); assert.equal(event.oldValue, 1);});
  store.subscribe((_store, event) => {log.push(event.type);});
  store.setValue(0, "id", "2");
  assert.deepEqual(log, ["validate", "column", "valueChange"]);
  assert.equal(store.setValue(0, "id", 2), false);
  assert.equal(log.length, 3);
});

test("validation denial and exception preserve data and restore enabled callbacks", () => {
  const store = new HGridXStore([{id: 1}]);
  const stopDeny = store.on("beforeValueChange", () => false);
  assert.equal(store.setValue(0, "id", 2), false);
  stopDeny();
  const unsubscribeBeforeColumnChange0 = store.on("beforeValueChange", () => {throw new Error("rejected");});
  assert.throws(() => store.setValue(0, "id", 2), /rejected/);
  assert.equal(store.hasChanges(), false);
  unsubscribeBeforeColumnChange0();
  let events = 0;
  store.subscribe(() => events++);
  store.setValue(0, "id", 2);
  assert.equal(events, 1);
});

for (const outcome of ["allow", "deny", "throw"] as const) test(`validation side effects notify subscribers when outer change will ${outcome}`, () => {
  const store = new HGridXStore([{a: 1, b: 1}]);
  const events: string[] = [], callbacks: string[] = [];
  store.subscribe((_store, event) => events.push(event.type === "valueChange" ? event.bind : event.type));
  store.on("valueChange", (_store, event) => callbacks.push(event.bind));
  let validations = 0;
  const unsubscribeBeforeColumnChange1 = store.on("beforeValueChange", (current, event) => {
    validations++;
    assert.equal(event.bind, "a");
    current.setValue(0, "b", 99);
    if (outcome === "throw") throw new Error("validation failure");
    return outcome === "allow";
  });
  if (outcome === "throw") assert.throws(() => store.setValue(0, "a", 2), /validation failure/);
  else assert.equal(store.setValue(0, "a", 2), outcome === "allow");
  assert.deepEqual(store.getRowData(0), {a: outcome === "allow" ? 2 : 1, b: 99});
  assert.deepEqual(events, outcome === "allow" ? ["b", "a"] : ["b"]);
  assert.deepEqual(callbacks, outcome === "allow" ? ["a"] : []);
  assert.equal(validations, 1);
  unsubscribeBeforeColumnChange1();
  store.setValue(0, "a", 3);
  assert.equal(callbacks.at(-1), "a", "callback suppression is restored after validation");
  const count = events.length;
  store.suspendEvents();
  store.setValue(0, "b", 100);
  assert.equal(events.length, count);
  store.resumeEvents();
  assert.equal(events.at(-1), "batchChanged");
  assert.equal(events.length, count + 1);
});

test("validation side effects defer count callback until validation exits and suppress loaded", () => {
  const store = new HGridXStore([{a: 1}]);
  const events: string[] = [];
  store.on("load", () => assert.fail("nested loaded callback"));
  let counts = 0;
  store.on("rowCountChange", () => counts++);
  store.subscribe((_store, event) => events.push(event.type));
  store.on("beforeValueChange", current => {
    current.loadData([{a: 3}, {a: 4}]);
    assert.equal(counts, 0);
    return false;
  });
  assert.equal(store.setValue(0, "a", 2), false);
  assert.deepEqual(events, ["load"]);
  assert.equal(store.getRowCount(), 2);
  assert.equal(counts, 1);
});

test("validation restores callback guard after a nested subscriber throws", () => {
  const store = new HGridXStore([{a: 1, b: 1}]);
  const unsubscribeBeforeColumnChange2 = store.on("beforeValueChange", current => { current.setValue(0, "b", 2); });
  const off = store.subscribe(() => { throw new Error("subscriber failure"); });
  assert.throws(() => store.setValue(0, "a", 2), /subscriber failure/);
  off();
  unsubscribeBeforeColumnChange2();
  let called = false;
  store.on("valueChange", () => { called = true; });
  store.setValue(0, "a", 3);
  assert.equal(called, true);
  assert.equal(store.getValue(0, "b"), 2);
});

test("load keeps registrations and dispatches subscription, loaded, then count", () => {
  const store = new HGridXStore([{id: 1}]);
  const log: string[] = [];
  store.subscribe((_store, event) => log.push(event.type));
  const unsubscribeLoaded3 = store.on("load", () => log.push("load"));
  store.on("rowCountChange", () => log.push("count"));
  store.loadData([]);
  assert.deepEqual(log, ["load", "load", "count"]);
  log.length = 0;
  store.loadData([]);
  assert.deepEqual(log, ["load", "load"]);
  unsubscribeLoaded3();
  log.length = 0;
  store.loadData([{id: 3}]);
  assert.deepEqual(log, ["load", "count"]);
});

test("batch suppresses validation and callbacks and emits final count only once", () => {
  const store = new HGridXStore([{id: 1}]);
  const events: HGridXStoreChangeEvent[] = [];
  let counts = 0;
  store.subscribe((_store, event) => events.push(event));
  store.on("rowCountChange", () => counts++);
  store.on("beforeValueChange", () => {throw new Error("must be suppressed");});
  store.on("valueChange", () => {throw new Error("must be suppressed");});
  store.suspendEvents();
  store.addRow();
  store.suspendEvents();
  store.addRow();
  store.setValue(0, "id", 4);
  assert.equal(events.length, 0);
  store.resumeEvents();
  assert.deepEqual(events, [{type: "batchChanged", row: -1}]);
  assert.equal(counts, 1);
  store.resumeEvents();
  assert.equal(events.length, 1);
  store.suspendEvents();
  store.addRow();
  store.deleteRow(3);
  store.resumeEvents();
  assert.equal(counts, 1);
  assert.equal(events.length, 2);
});

test("cleanup removes one duplicate registration and off removes all matching handlers", () => {
  const store = new HGridXStore();
  let calls = 0;
  const handler = () => calls++;
  const cleanup = store.on("rowCountChange", handler);
  store.on("rowCountChange", handler);
  store.addRow();
  assert.equal(calls, 2);
  cleanup(); cleanup();
  store.addRow();
  assert.equal(calls, 3);
  store.on("rowCountChange", handler);
  store.off("rowCountChange", handler);
  store.off("rowCountChange", handler);
  store.addRow();
  assert.equal(calls, 3);
});

test("subscriptions are independent and dispatch membership is a snapshot", () => {
  const store = new HGridXStore();
  const log: string[] = [];
  let offSecond = () => {};
  const offFirst = store.subscribe(() => {log.push("first");offSecond();});
  offSecond = store.subscribe(() => log.push("second"));
  store.addRow();
  assert.deepEqual(log, ["first", "second"]);
  log.length = 0;
  store.addRow();
  assert.deepEqual(log, ["first"]);
  offFirst();offFirst();
  log.length = 0;
  store.addRow();
  assert.deepEqual(log, []);
});

test("throwing post-change callbacks do not rollback and stop subsequent dispatch", () => {
  const store = new HGridXStore([{id: 1}]);
  let subscribed = false;
  store.subscribe(() => {subscribed = true;});
  const unsubscribeColumnChanged4 = store.on("valueChange", () => {throw new Error("after mutation");});
  assert.throws(() => store.setValue(0, "id", 2), /after mutation/);
  assert.equal(store.getValue(0, "id"), 2);
  assert.equal(subscribed, false);
  unsubscribeColumnChanged4();
  const off = store.subscribe(() => {throw new Error("subscriber");});
  assert.throws(() => store.setValue(0, "id", 3), /subscriber/);
  assert.equal(store.getValue(0, "id"), 3);
  off();
});

test("reentrant column changes are synchronous", () => {
  const store = new HGridXStore([{id: 1}]);
  const values: unknown[] = [];
  store.on("valueChange", (_store, event) => {if(event.newValue === 2) store.setValue(0, "id", 3);});
  store.subscribe((_store, event) => {if(event.type === "valueChange") values.push(event.newValue);});
  store.setValue(0, "id", 2);
  assert.deepEqual(values, [3, 2]);
  assert.equal(store.getValue(0, "id"), 3);
});

test("column listeners accumulate and cleanup removes only its registration", () => {
  const store = new HGridXStore([{id: 1}]);
  const log: string[] = [];
  store.on("valueChange", () => log.push("old"));
  const unsubscribeColumnChanged5 = store.on("valueChange", () => log.push("new"));
  store.setValue(0, "id", 2);
  unsubscribeColumnChanged5();
  store.setValue(0, "id", 3);
  assert.deepEqual(log, ["old", "new", "old"]);
});

test("a new subscription created during dispatch starts on the next event", () => {
  const store = new HGridXStore();
  const log: string[] = [];
  let installed = false;
  store.subscribe(() => {
    log.push("first");
    if (!installed) {installed = true; store.subscribe(() => log.push("new"));}
  });
  store.addRow();
  assert.deepEqual(log, ["first"]);
  store.addRow();
  assert.deepEqual(log, ["first", "first", "new"]);
});

test("no-op suspension emits nothing and paused load does not replay loaded callback", () => {
  const store = new HGridXStore([{id: 1}]);
  const events: string[] = [];
  store.subscribe((_store, event) => events.push(event.type));
  store.on("load", () => events.push("loaded callback"));
  store.suspendEvents();
  store.setValue(0, "id", 1);
  store.resumeEvents();
  assert.deepEqual(events, []);
  store.suspendEvents();
  store.loadData([{id: 2}]);
  store.resumeEvents();
  assert.deepEqual(events, ["batchChanged"]);
});
