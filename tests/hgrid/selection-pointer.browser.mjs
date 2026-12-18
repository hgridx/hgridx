import assert from 'node:assert/strict';
import {wheelBy} from './fixtures/cross-browser-input.mjs';
import {withContractPage as withPage0} from './fixtures/interaction-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('2 same-cell 4px drag selects once and retains cellClick', async () => {
    for (const mode of ['plain', 'shift', 'ctrl-add', 'ctrl-remove']) {
      await page.evaluate(mode => { make(columns(), rows()); f.grid.selectCell(0, 0); if (mode === 'ctrl-remove') f.grid.selectCell(4, 4); f.events.length = 0; }, mode);
      const key = mode.startsWith('ctrl') ? 'Control' : mode === 'shift' ? 'Shift' : null;
      const p = await point(4, 4); if (key) await page.keyboard.down(key);
      await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 4, p.y + 1); await page.mouse.up();
      if (key) await page.keyboard.up(key);
      const observed = await page.evaluate(() => ({selected: f.grid.getSelectedCells(), selections: f.events.filter(e => e.type === 'cellSelectionChange').length, clicks: f.events.filter(e => e.type === 'cellClick').length}));
      assert.equal(observed.selections, 1, mode); assert.equal(observed.clicks, 1, mode);
      assert.equal(observed.selected.some(([r, c]) => r === 4 && c === 4), mode !== 'ctrl-remove', mode);
      if (mode === 'ctrl-add') assert.ok(observed.selected.some(([r, c]) => r === 0 && c === 0));
    }
  });

  await run('10 Ctrl drag adds range from pointer origin while plain drag replaces', async () => {
    for (const mode of ['add', 'removed-origin', 'plain']) {
      await page.evaluate(mode => { make(columns(), rows()); f.grid.selectCell(0, 0);
        if (mode === 'removed-origin') f.grid.selectRange(0, 1, 0, 1);
        f.events.length = 0;
      }, mode);
      const start = await point(1, 1), end = await point(3, 3);
      if (mode !== 'plain') await page.keyboard.down('Control');
      await page.mouse.move(start.x, start.y); await page.mouse.down(); await page.mouse.move(end.x, end.y); await page.mouse.up();
      if (mode !== 'plain') await page.keyboard.up('Control');
      const selected = await page.evaluate(() => f.grid.getSelectedCells());
      const expected = Array.from({length: 3}, (_, r) => Array.from({length: 3}, (_, c) => [r + 1, c + 1])).flat();
      if (mode !== 'plain') expected.push([0, 0]);
      if (mode === 'removed-origin') expected.push([0, 1], [1, 0]);
      assert.deepEqual(selected.sort(), expected.sort(), mode);
      assert.equal(await page.evaluate(() => f.events.filter(e => e.type === 'cellSelectionChange').length), 2, mode);
    }
  });
});
import {withContractPage as withPage1} from './fixtures/presentation-page.mjs';
await withPage1(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('5 wheel before and after drag initiation keeps viewport and range consistent', async () => {
    const observed = [];
    for (const started of [false, true]) {
      await page.evaluate(() => make(columns(), rows())); await settle();
      const p = await cell(2, 1).boundingBox(), x = p.x + 30, y = p.y + p.height / 2;
      await page.mouse.move(x, y); await page.mouse.down(); if (started) await page.mouse.move(x + 5, y);
      await wheelBy(page, 480);
      await page.waitForFunction(() => f.wrapper.querySelector('.hgx__viewport').scrollTop === 480);
      await settle(8); await page.mouse.up(); await settle();
      observed.push(await page.evaluate(() => ({top: f.wrapper.querySelector('.hgx__viewport').scrollTop, cells: f.grid.getSelectedCells()})));
    }
    assert.equal(observed[0].top, 480);
    assert.equal(observed[1].top, 480);
    assert.ok(observed[0].cells.some(([row, col]) => row === 2 && col === 1), JSON.stringify(observed));
    assert.deepEqual(observed[0].cells, observed[1].cells);
  });

  await run('zero-button pointerover after scroll only extends its active pointer selection', async () => {
    await page.evaluate(() => {
      make(columns(), rows());
      window.selectionPointer = (target, type, pointerId, buttons) => target.dispatchEvent(
        new PointerEvent(type, {bubbles: true, pointerType: 'mouse', pointerId, button: 0, buttons})
      );
      selectionPointer(f.wrapper.querySelector('.hgx__cell'), 'pointerdown', 17, 1);
      f.wrapper.querySelector('.hgx__viewport').scrollTop = 240;
    });
    await settle();
    const observed = await page.evaluate(async () => {
      const target = f.wrapper.querySelector('[data-row-index="12"] [data-column-index="0"]');
      selectionPointer(target, 'pointerover', 18, 0);
      selectionPointer(target, 'pointerover', 17, 2);
      const ignored = f.grid.getSelectedCells();
      selectionPointer(target, 'pointerover', 17, 0);
      const selected = f.grid.getSelectedCells();
      f.wrapper.querySelector('.hgx__viewport').scrollTop = 0;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const initialArea = f.wrapper.querySelector('[data-row-index="1"] [data-column-index="0"]');
      selectionPointer(initialArea, 'pointerover', 17, 0);
      const returned = f.grid.getSelectedCells();
      selectionPointer(initialArea, 'pointerup', 17, 0);
      selectionPointer(initialArea.nextElementSibling, 'pointerover', 17, 0);
      return {ignored, selected, returned, afterRelease: f.grid.getSelectedCells()};
    });
    assert.deepEqual(observed.ignored, []);
    assert.deepEqual(observed.selected, Array.from({length: 13}, (_, row) => [row, 0]));
    assert.deepEqual(observed.returned, [[0, 0], [1, 0]]);
    assert.deepEqual(observed.afterRelease, observed.returned);
  });
});
