import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/interaction-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('4 structural shrink synchronizes selected Header and ARIA', async () => {
    for (const command of ['filter', 'delete', 'partial']) {
      await page.evaluate(command => {
        make(columns(), rows()); f.grid.selectRange(command === 'partial' ? 1 : 5, 6, 1, 1);
        if (command === 'filter') f.store.filterData(r => r.a < 3);
        else f.store.deleteRows(command === 'partial' ? [3, 4, 5, 6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      }, command); await settle();
      for (const redraw of [false, true]) {
        if (redraw) { await page.evaluate(() => { f.grid.redrawBody(); f.store.resetFilter(); }); await settle(); }
        assert.deepEqual(await page.evaluate(() => {
          const selected = f.grid.getSelectedCells(), keys = new Set(selected.map(([r, c]) => `${r}:${c}`));
          for (const cell of f.wrapper.querySelectorAll('.hgx__data-row .hgx__cell')) {
            const expected = keys.has(`${cell.parentElement.dataset.rowIndex}:${cell.dataset.columnIndex}`);
            if (cell.classList.contains('hgx__cell--selected') !== expected || (cell.getAttribute('aria-selected') === 'true') !== expected) throw Error('selection DOM/ARIA mismatch');
          }
          const expected = [...new Set(selected.map(([, c]) => c))];
          const actual = [...f.wrapper.querySelectorAll('.hgx__header-cell--selected')].map(e => Number(e.dataset.columnStart));
          return {expected, actual};
        }), command === 'partial' ? {expected: [1], actual: [1]} : {expected: [], actual: []});
      }
    }
  });

  await run('5 inactive shared Grid preserves active Grid row position', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const f = make(columns(), rows()), other = document.createElement('div'); other.style.cssText = 'width:602px;height:200px'; document.body.append(other);
      const second = new api.HGridX(columns(), f.store); second.mount(other); fixtures.push({grid: second});
      f.grid.selectCell(5, 1); f.store.setSort([{bind: 'a', direction: 'desc'}]); const sorted = f.store.getRowPosition();
      f.store.filterData(r => r.a < 3); return [sorted, f.store.getRowPosition()];
    }), [5, -1]);
  });
});
import {withContractPage as withPage1} from './fixtures/presentation-page.mjs';
await withPage1(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('3 column reconciliation synchronizes active row and empty selection', async () => {
    assert.deepEqual(await page.evaluate(() => {
      make(columns(), rows()); f.grid.selectRange(1, 2, 1, 4);
      f.grid.updateColumnDefinition(4, {noSelect: true}); f.grid.setColumnWidth(1, 0); f.grid.setColumnWidth(2, 0); f.grid.setColumnWidth(3, 0);
      const empty = [f.grid.getSelectedCells().length, f.store.getRowPosition()];
      f.grid.setColumnWidth(1, 100); f.grid.selectCell(5, 1);
      f.wrapper.querySelector('.hgx').dispatchEvent(new KeyboardEvent('keydown', {key: 'a', ctrlKey: true, bubbles: true}));
      f.grid.updateColumnDefinition(1, {noSelect: true});
      return [...empty, f.store.getRowPosition()];
    }), [0, -1, 0]);
  });
});
