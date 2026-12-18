import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

for (const bind of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
  test(`BugFix6 ${bind} reads only own properties in query, writes, sort and distinct`, () => {
    const store = new HGridXStore<Record<string, unknown>>([{id: 1}, {id: 2, [bind]: "own"}]);
    store.registerBinds([bind]);
    assert.equal(store.getValue(0, bind), undefined);
    assert.equal(store.setValue(0, bind, undefined), false);
    assert.equal(store.hasChanges(), false);
    assert.deepEqual(store.getDistinctValues(bind), ["own", undefined]);
    store.setSort([{bind}]); assert.equal(store.getValue(0, bind), "own");
    store.resetSort(); store.addRow(); assert.equal(store.getValue(2, bind), undefined);
    assert.equal(store.setValue(2, bind, "created"), true); assert.equal(store.getValue(2, bind), "created");
    assert.equal(store.setValue(0, bind, "updated"), true); assert.equal(store.getValue(0, bind), "updated");
    assert.equal(store.setValue(0, bind, undefined), true); assert.equal(store.getValue(0, bind), undefined);
    assert.equal(store.hasChanges(), true, "created row and explicit own update remain tracked");
  });
}

test("BugFix6 prototype-name sorting and distinct keep the 200k row path", () => {
  const store = new HGridXStore(Array.from({length: 200_000}, (_, id) => ({id})));
  store.registerBinds(["constructor"]); store.setSort([{bind: "constructor", direction: "asc"}, {bind: "id", direction: "desc"}]);
  assert.equal(store.getValue(0, "id"), 199_999);
  assert.equal(store.getValue(199_999, "id"), 0);
  assert.deepEqual(store.getDistinctValues("constructor"), [undefined]);
});

test("BugFix6 inherited getters are never evaluated as row values", () => {
  let reads = 0;
  const row = Object.assign(Object.create({get a() { reads++; return 99; }}), {id: 1});
  const store = new HGridXStore([row]); store.registerBinds(["a"]);
  assert.equal(store.getValue(0, "a"), undefined); assert.equal(store.setValue(0, "a", undefined), false);
  store.setSort([{bind: "a", direction: "asc"}]); assert.deepEqual(store.getDistinctValues("a"), [undefined]);
  assert.equal(reads, 0);
});
