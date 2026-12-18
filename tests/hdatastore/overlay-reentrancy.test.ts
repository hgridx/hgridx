import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

test("first overlay preserves completed inner write and CUD", () => {
  let armed = false;
  const row = {id: 1, get extra() { if (armed) { armed = false; store.setValue(0, "other", 20); } return "x"; }, other: 10};
  const store = new HGridXStore([row]);
  armed = true;
  assert.equal(store.setValue(0, "id", 2), true);
  assert.deepEqual(store.getData(), [{id: 2, extra: "x", other: 20}]);
  assert.deepEqual(store.getChangedColumns(0), ["other", "id"]);
  assert.deepEqual(store.getUpdatedDataObject().updatedData, store.getData());
  assert.equal(row.other, 10);
  store.setValue(0, "other", 10); store.setValue(0, "id", 1);
  assert.equal(store.hasChanges(), false);
});

for (const inner of [2, 3, "revert"] as const) {
  test(`copy getter same-field write ${inner} uses latest value`, () => {
    let armed = false;
    const row = {id: 1, get extra() {
      if (armed) { armed = false; store.setValue(0, "id", inner === "revert" ? 3 : inner); if (inner === "revert") store.setValue(0, "id", 1); }
      return "x";
    }};
    const store = new HGridXStore([row]);
    const changes: Array<[unknown, unknown]> = [];
    store.subscribe((_s, event) => { if (event.type === "valueChange") changes.push([event.oldValue, event.newValue]); });
    armed = true;
    assert.equal(store.setValue(0, "id", 2), inner !== 2);
    assert.equal(store.getValue(0, "id"), 2);
    assert.deepEqual(changes, inner === 2 ? [[1, 2]] : inner === 3 ? [[1, 3], [3, 2]] : [[1, 3], [3, 1], [1, 2]]);
  });
}
