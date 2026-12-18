import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

test("BugFix6 row count delivery uses a snapshot when a handler removes itself", () => {
  const store = new HGridXStore([]), calls: string[] = [];
  const once = () => { calls.push("once"); store.off("rowCountChange", once); };
  store.on("rowCountChange", once); store.on("rowCountChange", () => calls.push("B"));
  store.addRow(); assert.deepEqual(calls, ["once", "B"]);
  store.addRow(); assert.deepEqual(calls, ["once", "B", "B"]);
});
