import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore} from "../../src/HGridXStore";

type Row = {id?: number; value?: number};
type Entry = {original: Row | null; value: Row; removed: boolean};

for (const seed of [1, 42, 110102, 0xdeadbeef]) test(`state sequence seed=${seed}`, () => {
  let random = seed >>> 0;
  const next = (max: number) => {random = (Math.imul(random, 1664525) + 1013904223) >>> 0; return random % max;};
  const store = new HGridXStore<Row>([], {id: "number", value: "number"});
  let source: Row[] = [];
  let saved: Row[] = [];
  let originals: Entry[] = [], base: Entry[] = [];
  let filtered: Entry[] | null = null, sorted: Entry[] | null = null;
  let direction = 0;
  const display = () => sorted ?? filtered ?? base;
  const sort = () => {
    sorted = direction === 0 ? null : [...(filtered ?? base)].sort((a, b) => {
      const left = a.value.value, right = b.value.value;
      if (left === right) return 0;
      if (left === undefined) return 1;
      if (right === undefined) return -1;
      return direction * (left - right);
    });
  };
  const restore = () => {
    originals = source.map(row => ({original: {...row}, value: {...row}, removed: false}));
    base = [...originals]; filtered = sorted = null; direction = 0;
  };
  const history: string[] = [];
  const load = () => {
    source = Array.from({length: 4}, (_, id) => ({id, value: next(8)}));
    saved = source.map(row => ({...row})); store.loadData(source); restore();
  };
  load();
  // A fixed prefix ensures all operations run in every seed, then random combinations follow.
  const operations = ["set", "insert", "add", "sort", "filter", "set", "insert", "resetFilter", "resetSort", "delete", "deleteRows", "deleteAll", "reset", "load"];
  for (let step = 0; step < 220; step++) {
    const op = step < operations.length ? operations[step] : operations[next(operations.length)];
    const view = display();
    const index = next(view.length || 1), value = next(8);
    history.push(`${op}(${index},${value})`);
    try {
      if (op === "load") load();
      else if (op === "reset") {store.reset(); restore();}
      else if (op === "set" && view.length) {
        store.setValue(index, "value", value);
        view[index].value = {...view[index].value, value};
      } else if (op === "add" || op === "insert") {
        const position = op === "add" ? view.length : index;
        const boundary = position === view.length ? base.length : base.indexOf(view[position]);
        const entry: Entry = {original: null, value: {}, removed: false};
        if (op === "add") store.addRow(); else store.insertRow(position);
        base.splice(boundary, 0, entry);
      } else if (op === "delete" && view.length) {
        const entry = view[index]; store.deleteRow(index); entry.removed = true;
        base = base.filter(row => row !== entry);
        if (filtered) filtered = filtered.filter(row => row !== entry);
        if (sorted) sorted = sorted.filter(row => row !== entry);
      } else if (op === "deleteRows") {
        const indices = [index, index, view.length - 1, -1, NaN];
        const removed = new Set(indices.filter(i => Number.isInteger(i) && i >= 0 && i < view.length).map(i => view[i]));
        assert.equal(store.deleteRows(indices), removed.size);
        for (const entry of removed) entry.removed = true;
        base = base.filter(row => !removed.has(row));
        if (filtered) filtered = filtered.filter(row => !removed.has(row));
        if (sorted) sorted = sorted.filter(row => !removed.has(row));
      } else if (op === "deleteAll") {
        store.deleteAll(); for (const entry of base) entry.removed = true;
        base = []; if (filtered) filtered = []; if (sorted) sorted = [];
      } else if (op === "sort") {
        direction = value % 2 ? 1 : -1; store.setSort([{bind: "value", direction: direction === 1 ? "asc" : "desc"}]); sort();
      } else if (op === "resetSort") {store.resetSort(); direction = 0; sorted = null;}
      else if (op === "filter") {
        const predicate = (row: Row) => (row.value ?? -1) >= value;
        store.filterData(predicate); const chosen = base.filter(row => predicate(row.value));
        filtered = chosen.length === base.length ? null : chosen; sort();
      } else if (op === "resetFilter") {store.resetFilter(); filtered = null; sort();}
      const changed = (entry: Entry) => entry.original !== null && entry.value.value !== entry.original.value;
      const expected = {
        addedData: base.filter(row => row.original === null).map(row => row.value),
        updatedData: originals.filter(row => !row.removed && changed(row)).map(row => row.value),
        deletedData: originals.filter(row => row.removed).map(row => row.original)
      };
      assert.deepEqual([...store], display().map(row => row.value));
      assert.deepEqual(display().map((_, i) => store.getRowType(i)), display().map(row => row.original === null ? "C" : changed(row) ? "U" : "O"));
      assert.deepEqual(store.getUpdatedDataObject(), expected);
      assert.deepEqual(display().map((_, i) => store.getSourceIndex(i)), display().map(entry => originals.indexOf(entry)));
      assert.deepEqual(store.getChangedIndexes(), {
        updated: originals.flatMap((row, i) => !row.removed && changed(row) ? [i] : []),
        deleted: originals.flatMap((row, i) => row.removed ? [i] : [])
      });
      assert.deepEqual(store.getData(), display().map(row => row.value));
      assert.deepEqual(store.getData(true), base.map(row => row.value));
      assert.equal(store.getTotalRowCount(), base.length);
      assert.equal(store.hasChanges(), Object.values(expected).some(rows => rows.length > 0));
      assert.deepEqual(source, saved);
    } catch (error) {
      throw new Error(`seed=${seed}, step=${step}, operations=${history.join(" -> ")}`, {cause: error});
    }
  }
  store.reset(); assert.deepEqual([...store], saved); assert.equal(store.hasChanges(), false);
});
