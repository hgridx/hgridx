import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/index.js";

test("named listeners snapshot membership, isolate payloads and allow independent cleanup", () => {
  const store = new HGridXStore([{a: 1}]);
  const calls: string[] = [];
  let stopSecond = () => {};
  let added = false;
  store.on("valueChange", (_store, event) => {
    calls.push("first"); event.newValue = 99; stopSecond();
    if (!added) {added = true; store.on("valueChange", () => calls.push("new"));}
  });
  stopSecond = store.on("valueChange", (_store, event) => {calls.push(`second:${event.newValue}`);});
  store.setValue(0, "a", 2);
  assert.deepEqual(calls, ["first", "second:2"]);
  calls.length = 0;
  store.setValue(0, "a", 3);
  assert.deepEqual(calls, ["first", "new"]);
});

for (const outcome of ["allow", "deny", "throw"] as const) {
  test(`multiple validation listeners ${outcome} preserve reentrancy and proposal isolation`, () => {
    const store = new HGridXStore([{a: 1, b: 1}]);
    const calls: string[] = [];
    store.on("valueChange", (_store, event) => calls.push(`changed:${event.bind}`));
    store.subscribe((_store, event) => {if (event.type === "valueChange") calls.push(`observe:${event.bind}`);});
    store.on("beforeValueChange", (current, event) => {
      calls.push("first"); current.setValue(0, "b", 5); event.newValue = 999;
    });
    store.on("beforeValueChange", (_store, event) => {
      calls.push(`second:${event.newValue}`);
      if (outcome === "throw") throw Error("validation");
      return outcome === "allow";
    });
    store.on("beforeValueChange", () => {calls.push("third");});
    if (outcome === "throw") assert.throws(() => store.setValue(0, "a", 2), /validation/);
    else assert.equal(store.setValue(0, "a", 2), outcome === "allow");
    assert.deepEqual(calls, ["first", "observe:b", "second:2", ...(outcome === "allow" ? ["third", "changed:a", "observe:a"] : [])]);
    assert.deepEqual(store.getRowData(0), {a: outcome === "allow" ? 2 : 1, b: 5});
  });
}

test("named callback failures stop later listeners and retain committed data", () => {
  const store = new HGridXStore([{a: 1}]);
  let later = false;
  store.on("valueChange", () => {throw Error("callback");});
  store.on("valueChange", () => {later = true;});
  store.subscribe(() => {later = true;});
  assert.throws(() => store.setValue(0, "a", 2), /callback/);
  assert.equal(store.getValue(0, "a"), 2);
  assert.equal(later, false);
});

for (const action of ["disable", "dispose"] as const) {
  test(`named dispatch stops after ${action} and cleanup remains safe`, () => {
    const store = new HGridXStore([{a: 1}]);
    let later = false;
    const stop = store.on("valueChange", current => {
      if (action === "dispose") current.dispose(); else current.suspendEvents();
    });
    store.on("valueChange", () => {later = true;});
    store.setValue(0, "a", 2);
    assert.equal(later, false);
    stop(); stop(); store.dispose();
    store.on("load", () => assert.fail("disposed listener"))();
    store.loadData([]);
  });
}
