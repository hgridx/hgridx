import assert from "node:assert/strict";
import {test} from "node:test";
import {RowBandSelectionModel} from "../../src/selection/RowBandSelectionModel";

test("adds overlapping rectangles without duplicate cells and preserves batch order", () => {
  const model = new RowBandSelectionModel();
  model.add({r0: 0, r1: 1, cols: [[0, 0], [2, 2]]});
  model.add({r0: 0, r1: 0, cols: [[0, 2]]});
  assert.equal(model.count, 5);
  assert.deepEqual(model.getSelectedCells(), [[0, 0], [0, 2], [1, 0], [1, 2], [0, 1]]);
});

test("remove splits bands and re-adding moves cells to a new batch", () => {
  const model = new RowBandSelectionModel();
  model.add({r0: 0, r1: 1, cols: [[0, 2]]});
  model.remove({r0: 0, r1: 0, cols: [[1, 1]]});
  model.toggle(0, 1);
  assert.deepEqual(model.getSelectedCells(), [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2], [0, 1]]);
  assert.equal(model.count, 6);
});

test("reconcile clips rows and intersects allowed columns without enumerating cells", () => {
  const model = new RowBandSelectionModel();
  model.add({r0: 0, r1: 99_999, cols: [[0, 19]]});
  model.reconcile(50_000, [[0, 1], [4, 5], [19, 19]]);
  assert.equal(model.count, 250_000);
  assert.deepEqual(model.getBands(), [{r0: 0, r1: 49_999, cols: [[0, 1], [4, 5], [19, 19]]}]);
});

test("returned structures are independent snapshots", () => {
  const model = new RowBandSelectionModel();
  model.add({r0: 1, r1: 1, cols: [[2, 3]]});
  const bands = model.getBands();
  bands[0].cols[0][0] = 99;
  const cells = model.getSelectedCells();
  cells[0][0] = 99;
  assert.deepEqual(model.getSelectedCells(), [[1, 2], [1, 3]]);
});

test("replace and clear reset all state", () => {
  const model = new RowBandSelectionModel();
  model.add({r0: 0, r1: 2, cols: [[0, 0]]});
  model.replace({r0: 4, r1: 4, cols: [[2, 3]]});
  assert.equal(model.count, 2);
  assert.deepEqual(model.getSelectedCells(), [[4, 2], [4, 3]]);
  model.clear();
  assert.equal(model.count, 0);
  assert.deepEqual(model.getSelectedCells(), []);
});

test("order endpoints follow enumeration through overlaps, removal, re-add and clipping", () => {
  const model = new RowBandSelectionModel();
  const check = () => {
    const cells = model.getSelectedCells();
    assert.deepEqual(model.getFirstCell(), cells[0]);
    assert.deepEqual(model.getLastCell(), cells.at(-1));
  };
  check();
  model.add({r0: 4, r1: 6, cols: [[2, 3]]}); check();
  model.add({r0: 0, r1: 5, cols: [[0, 2]]}); check();
  assert.deepEqual(model.getFirstCell(), [4, 2]);
  assert.deepEqual(model.getLastCell(), [5, 1]);
  model.remove({r0: 4, r1: 6, cols: [[2, 3]]}); check();
  model.toggle(0, 0); check();
  model.toggle(0, 0); check();
  assert.deepEqual(model.getLastCell(), [0, 0]);
  model.reconcile(3, [[1, 2]]); check();
  const first = model.getFirstCell()!, last = model.getLastCell()!;
  first[0] = last[1] = 999;
  check();
  model.replace({r0: 1, r1: 2, cols: [[3, 4]]}); check();
  model.clear(); check();
});

test("large selection endpoints need no cell enumeration", () => {
  const model = new RowBandSelectionModel();
  model.add({r0: 0, r1: 99999, cols: [[0, 19]]});
  model.getSelectedCells = () => { throw new Error("Unexpected enumeration"); };
  assert.equal(model.count, 2000000);
  assert.deepEqual(model.getFirstCell(), [0, 0]);
  assert.deepEqual(model.getLastCell(), [99999, 19]);
  model.reconcile(50000, [[2, 3], [9, 10]]);
  assert.deepEqual(model.getFirstCell(), [0, 2]);
  assert.deepEqual(model.getLastCell(), [49999, 10]);
});

test("lookup bands split overlapping rows, unite columns and merge restored patterns without merging order batches", () => {
  const model = new RowBandSelectionModel();
  model.add({r0: 0, r1: 10, cols: [[0, 0]]});
  model.add({r0: 5, r1: 15, cols: [[2, 2]]});
  assert.deepEqual(model.getBands(), [
    {r0: 0, r1: 4, cols: [[0, 0]]},
    {r0: 5, r1: 10, cols: [[0, 0], [2, 2]]},
    {r0: 11, r1: 15, cols: [[2, 2]]}
  ]);
  assert.deepEqual(model.getOrder(), [
    [{r0: 0, r1: 10, cols: [[0, 0]]}],
    [{r0: 5, r1: 15, cols: [[2, 2]]}]
  ]);
  model.add({r0: 5, r1: 10, cols: [[1, 1]]});
  assert.equal(model.count, 28);
  const before = model.getOrder();
  model.add({r0: 0, r1: 15, cols: [[2, 2]]});
  assert.deepEqual(model.getOrder().slice(0, 3), before, "adding cells does not rewrite prior order batches");
  model.remove({r0: 7, r1: 7, cols: [[1, 1]]});
  model.add({r0: 7, r1: 7, cols: [[1, 1]]});
  assert.deepEqual(model.getBands(), [
    {r0: 0, r1: 4, cols: [[0, 0], [2, 2]]},
    {r0: 5, r1: 10, cols: [[0, 2]]},
    {r0: 11, r1: 15, cols: [[2, 2]]}
  ]);
  assert.deepEqual(model.getLastCell(), [7, 1]);
  model.reconcile(12, [[0, 0]]);
  assert.deepEqual(model.getBands(), [{r0: 0, r1: 10, cols: [[0, 0]]}]);
  assert.equal(model.count, 11);
});

test("lookup normalization handles a two-million-cell union and clipping without enumeration", () => {
  const model = new RowBandSelectionModel();
  model.getSelectedCells = () => { throw new Error("Unexpected enumeration"); };
  model.add({r0: 0, r1: 99999, cols: [[0, 9]]});
  model.add({r0: 0, r1: 99999, cols: [[10, 19]]});
  assert.equal(model.count, 2000000);
  assert.deepEqual(model.getBands(), [{r0: 0, r1: 99999, cols: [[0, 19]]}]);
  model.reconcile(50000, [[0, 1], [4, 5], [19, 19]]);
  assert.equal(model.count, 250000);
  assert.deepEqual(model.getBands(), [{r0: 0, r1: 49999, cols: [[0, 1], [4, 5], [19, 19]]}]);
  assert.deepEqual(model.getFirstCell(), [0, 0]);
  assert.deepEqual(model.getLastCell(), [49999, 19]);
});

test("random mutations match an independent insertion-ordered cell set and preserve band invariants", () => {
  for (const seed of [1, 79, 20261031]) {
    let state = seed;
    const random = (max: number) => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return Math.floor(state / 0x100000000 * max); };
    const model = new RowBandSelectionModel();
    const expected = new Set<string>();
    for (let step = 0; step < 250; step++) {
      const rows = [random(12), random(12)].sort((a, b) => a - b);
      const columns = Array.from({length: 8}, (_, col) => col).filter(() => random(3) !== 0);
      const rect = {r0: rows[0], r1: rows[1], cols: columns.map(col => [col, col] as [number, number])};
      const operation = random(6);
      if (operation === 0 || operation === 1 || operation === 2) {
        if (operation === 2) { model.replace(rect); expected.clear(); }
        else if (operation === 1) model.remove(rect); else model.add(rect);
        for (let row = rect.r0; row <= rect.r1; row++) for (const col of columns) {
          if (operation === 1) expected.delete(`${row}:${col}`); else expected.add(`${row}:${col}`);
        }
      } else if (operation === 3) {
        const row = random(12), col = random(8), key = `${row}:${col}`;
        model.toggle(row, col);
        if (expected.has(key)) expected.delete(key); else expected.add(key);
      } else if (operation === 4) {
        const count = random(13);
        model.reconcile(count, rect.cols);
        for (const key of expected) {
          const [row, col] = key.split(":").map(Number);
          if (row >= count || !columns.includes(col)) expected.delete(key);
        }
      } else { model.clear(); expected.clear(); }

      const context = `seed ${seed}, step ${step}, operation ${operation}`;
      const actual = model.getSelectedCells();
      assert.deepEqual(actual, [...expected].map(key => key.split(":").map(Number)), context);
      assert.equal(model.count, expected.size, context);
      assert.deepEqual(model.getFirstCell(), actual[0], context);
      assert.deepEqual(model.getLastCell(), actual.at(-1), context);
      const bands = model.getBands();
      const lookup = new Set<string>();
      for (let i = 0; i < bands.length; i++) {
        const band = bands[i], previous = bands[i - 1];
        assert.ok(band.r0 <= band.r1 && band.cols.length > 0, context);
        if (previous) {
          assert.ok(previous.r1 < band.r0, context);
          assert.ok(previous.r1 + 1 !== band.r0 || JSON.stringify(previous.cols) !== JSON.stringify(band.cols), context);
        }
        for (let j = 0; j < band.cols.length; j++) {
          const [a, b] = band.cols[j];
          assert.ok(a <= b && (j === 0 || band.cols[j - 1][1] + 1 < a), context);
          for (let row = band.r0; row <= band.r1; row++) for (let col = a; col <= b; col++) lookup.add(`${row}:${col}`);
        }
      }
      assert.deepEqual([...lookup].sort(), [...expected].sort(), context);
      const ordered: string[] = [];
      for (const batch of model.getOrder()) for (const band of batch)
        for (let row = band.r0; row <= band.r1; row++) for (const [a, b] of band.cols)
          for (let col = a; col <= b; col++) ordered.push(`${row}:${col}`);
      assert.deepEqual(ordered, [...expected], context);
      for (let row = -1; row <= 12; row++) {
        const selected = model.getRowSelector(row);
        for (let col = -1; col <= 8; col++) {
          assert.equal(model.contains(row, col), expected.has(`${row}:${col}`), context);
          assert.equal(selected(col), expected.has(`${row}:${col}`), context);
        }
      }
    }
  }
});

test("row and column lookup inspect logarithmically many intervals at boundaries and gaps", () => {
  const rows = new RowBandSelectionModel();
  for (let i = 0; i < 2000; i++) rows.add({r0: i * 3, r1: i * 3 + 1, cols: [[0, 1]]});
  let reads = 0;
  const observe = <T>(array: T[]) => new Proxy(array, {get(target, property, receiver) {
    if (typeof property === "string" && /^\d+$/.test(property)) reads++;
    return Reflect.get(target, property, receiver);
  }});
  (rows as any).bands = observe((rows as any).bands);
  for (const [row, selected] of [[0, true], [1, true], [2, false], [5997, true], [5998, true], [5999, false], [-1, false], [Infinity, false], [NaN, false]] as const) {
    reads = 0;
    assert.equal(rows.contains(row, 1), selected);
    assert.ok(reads < 32, `row lookup inspected ${reads} bands`);
  }
  const columns = new RowBandSelectionModel();
  columns.add({r0: 0, r1: 2, cols: Array.from({length: 2000}, (_, i) => [i * 3, i * 3 + 1])});
  (columns as any).bands[0].cols = observe((columns as any).bands[0].cols);
  for (const [col, selected] of [[0, true], [1, true], [2, false], [5997, true], [5998, true], [5999, false], [-1, false], [Infinity, false], [NaN, false]] as const) {
    reads = 0;
    assert.equal(columns.contains(1, col), selected);
    assert.ok(reads < 32, `column lookup inspected ${reads} intervals`);
  }
  const selected = columns.getRowSelector(1);
  reads = 0;
  assert.equal(selected(5998), true);
  assert.ok(reads < 32);
});

test("a reused row selector follows add, remove, replace, clipping and clear without exposing bands", () => {
  const model = new RowBandSelectionModel();
  const selected = model.getRowSelector(50);
  assert.equal(selected(2), false);
  model.add({r0: 0, r1: 99, cols: [[0, 19]]});
  assert.equal(selected(2), true);
  model.remove({r0: 50, r1: 50, cols: [[2, 2]]});
  assert.equal(selected(2), false);
  assert.equal(selected(3), true);
  model.replace({r0: 50, r1: 59, cols: [[3, 5]]});
  assert.equal(selected(0), false);
  assert.equal(selected(5), true);
  model.reconcile(50, [[3, 5]]);
  assert.equal(selected(5), false);
  model.add({r0: 50, r1: 50, cols: [[1, 1]]});
  assert.equal(selected(1), true);
  model.clear();
  assert.equal(selected(1), false);
});
