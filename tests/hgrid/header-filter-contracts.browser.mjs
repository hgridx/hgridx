import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/presentation-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('saved Header filters restore inputs, checked values and indicators', async () => {
    await page.evaluate(() => make([{bind: 'a'}, {bind: 'b'}],
      [{a: 'keep', b: 'blue one'}, {a: 'drop', b: 'blue two'}, {a: 'keep', b: 'red'}]));
    const text = page.locator('.hgx__filter-input[data-column-index="1"]');
    await text.fill('blue');
    await text.press('Enter');
    await filter();
    await page.getByRole('button', {name: 'Clear all', exact: true}).click();
    await page.locator('.hgx__filter-popup-list label').filter({hasText: /^keep$/}).locator('input').check();
    await page.locator('.hgx__filter-popup-apply').click();
    assert.equal(await page.evaluate(() => f.store.getRowCount()), 1);
    const restored = await page.evaluate(() => {
      const saved = JSON.parse(JSON.stringify(f.grid.getFilterState()));
      make([{bind: 'a'}, {bind: 'b'}], [{a: 'keep', b: 'blue one'}, {a: 'drop', b: 'blue two'}, {a: 'keep', b: 'red'}]);
      f.grid.closeHeaderOption();
      f.grid.setFilterState(saved);
      return [f.grid.isHeaderOptionOpen(), f.store.getRowCount()];
    });
    assert.deepEqual(restored, [false, 1]);
    await page.evaluate(() => f.grid.openHeaderOption());
    assert.equal(await text.inputValue(), 'blue');
    assert.equal(await page.locator('.hgx__header-option--filtered').count(), 2);
    await filter();
    assert.equal(await page.locator('.hgx__filter-popup-list label').filter({hasText: /^keep$/}).locator('input').isChecked(), true);
    const remaining = await page.evaluate(() => {
      f.grid.setFilterState(f.grid.getFilterState().filter(entry => entry.bind === 'a'));
      return {state: f.grid.getFilterState(), rows: f.store.getRowCount()};
    });
    assert.deepEqual(remaining, {state: [{index: 0, bind: 'a', values: ['label:keep']}], rows: 2});
    assert.equal(await text.inputValue(), '');
    assert.equal(await page.locator('.hgx__header-option--filtered').count(), 1);
    await page.evaluate(() => f.grid.setFilterState([]));
    assert.equal(await text.inputValue(), '');
    assert.equal(await page.locator('.hgx__header-option--filtered').count(), 0);
    assert.equal(await page.evaluate(() => f.store.getRowCount()), 3);
  });

  await run('destroyed Grid leaves checkbox criteria but stops calling its filter handlers', async () => {
    await page.evaluate(() => {
      make([{bind: 'a'}, {bind: 'id'}], [{a: 'keep', id: 1}, {a: 'keep', id: 2}, {a: 'drop', id: 3}]);
      f.calls = 0;
      f.grid.on('filterRow', ({rowData}) => { f.calls++; return rowData.id !== 2; });
    });
    await filter();
    await page.getByRole('button', {name: 'Clear all', exact: true}).click();
    await page.locator('.hgx__filter-popup-list label').filter({hasText: /^keep$/}).locator('input').check();
    await page.locator('.hgx__filter-popup-apply').click();
    assert.equal(await page.evaluate(() => f.store.getRowCount()), 1);
    assert.deepEqual(await page.evaluate(() => {
      f.grid.destroy();
      const before = f.calls;
      f.store.appendData([{a: 'keep', id: 5}, {a: 'drop', id: 4}]);
      return [f.calls - before, Array.from({length: f.store.getRowCount()}, (_, row) => f.store.getValue(row, 'id'))];
    }), [0, [1, 2, 5]]);
  });

  await run('append batched with sort refreshes Header sort indicators', async () => {
    await page.evaluate(() => {
      make([{bind: 'a'}], Array.from({length: 80}, (_, a) => ({a: a + 1})));
      f.grid.openHeaderOption();
      f.grid.selectRange(21, 21, 0, 0);
      f.wrapper.querySelector('.hgx__viewport').scrollTop = 500;
    });
    await settle();
    const anchor = await page.evaluate(() => f.store.getValue(f.grid.getViewportInfo().visibleStartRow, 'a'));
    await page.evaluate(() => {
      f.store.batch(store => { store.appendData([{a: 0}]); store.setSort([{bind: 'a', direction: 'asc'}]); });
    });
    await settle();
    assert.deepEqual(await page.evaluate(() => f.store.getSort()), [{bind: 'a', direction: 'asc'}]);
    assert.equal(await page.locator('.hgx__header-option').getAttribute('title'), 'Sorted ASC');
    assert.deepEqual(await page.evaluate(() => f.grid.getSelectedCells().map(([row]) => f.store.getValue(row, 'a'))), [22]);
    assert.equal(await page.evaluate(() => f.store.getValue(f.grid.getViewportInfo().visibleStartRow, 'a')), anchor);
  });

  await run('append batched with filter reset allows the same Header filter to be reapplied', async () => {
    await page.evaluate(() => {
      make([{bind: 'a'}], [{a: 'keep'}, {a: 'drop'}]);
    });
    const input = page.locator('.hgx__filter-input');
    await input.fill('keep');
    await input.press('Enter');
    assert.equal(await page.evaluate(() => f.store.getRowCount()), 1);
    await page.evaluate(() => f.store.batch(store => { store.appendData([{a: 'keep'}]); store.resetFilter(); }));
    assert.equal(await page.evaluate(() => f.store.getRowCount()), 3);
    await input.press('Enter');
    assert.equal(await page.evaluate(() => f.store.getRowCount()), 2);
  });

  await run('9 unrepresentable Header sort retains previous sort and emits no success', async () => {
    await page.evaluate(() => { make([{bind: 'first name'}, {bind: 'x'}], [{'first name': 'b', x: 2}, {'first name': 'a', x: 1}]); f.store.setSort([{bind: 'x', direction: 'asc'}]); });
    await menu(); await page.locator('#main [data-action="sort-desc"]').click();
    assert.deepEqual(await page.evaluate(() => [f.store.getSort(), f.messages.length]), [[{bind: 'x', direction: 'asc'}], 0]);
  });

  await run('10 opening a second Grid menu closes the first popup and dimmed', async () => {
    await page.evaluate(() => {
      make([{bind: 'a'}], [{a: 1}]); const wrapper = document.createElement('div'); wrapper.id = 'other'; wrapper.style.cssText = 'width:602px;height:320px'; document.body.append(wrapper);
      const grid = new api.HGridX([{bind: 'a'}], new api.HGridXStore([{a: 2}])); grid.mount(wrapper); grid.openHeaderOption(); fixtures.push({grid});
    });
    await menu(); await page.locator('#other .hgx__header-option').click();
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.hgx__option-menu')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.closest('.hgx').parentElement.id)), ['other']);
    assert.equal(await page.locator('#main .hgx__dimmed').isVisible(), false);
  });

  await run('11 no-bind Header provides no ineffective filter controls', async () => {
    await page.evaluate(() => { make([{text: 'NoBind'}, {bind: 'a'}], [{a: 1}]); f.grid.openHeaderOption(); });
    assert.deepEqual(await page.evaluate(() => [...f.wrapper.querySelectorAll('.hgx__filter-cell')].map(e => e.querySelectorAll('input,button').length)), [0, 2]);
  });

  await run('13 equal labels share one filter item, blank title and popup resize lifecycle', async () => {
    await page.evaluate(() => make([{bind: 'a'}], [1, '1', true, 'true', null, undefined, ''].map(a => ({a}))));
    await filter();
    const labels = page.locator('#main .hgx__filter-popup-list label');
    assert.equal(await labels.count(), 3);
    const blankLabel = await labels.filter({hasText: /Blank/}).textContent(); assert.equal(blankLabel, '(Blank)');
    await page.getByRole('button', {name: 'Clear all', exact: true}).click();
    await labels.filter({hasText: /^1$/}).locator('input').check(); await page.locator('.hgx__filter-popup-apply').click();
    assert.deepEqual(await page.evaluate(() => f.store.getData().map(r => r.a)), [1, '1']);
    await filter(); assert.equal(await labels.filter({hasText: /^1$/}).locator('input').isChecked(), true);
    await page.locator('.hgx__filter-search').fill('1'); assert.equal(await labels.count(), 1);
    await page.getByRole('button', {name: 'Select all', exact: true}).click(); await page.locator('.hgx__filter-search').fill('');
    assert.equal(await labels.locator('input:checked').count(), 3);
    await page.getByRole('button', {name: 'Clear all', exact: true}).click(); await labels.filter({hasText: /Blank/}).locator('input').check();
    await page.locator('.hgx__filter-popup-apply').click();
    assert.equal(await page.evaluate(() => f.store.getRowCount()), 3);
    assert.match(await page.locator('#main .hgx__header-option').getAttribute('title'), /Selected values \(\(Blank\)\)/);
    await filter(); await page.evaluate(() => { f.wrapper.style.width = '180px'; f.wrapper.style.height = '120px'; }); await settle(8);
    assert.equal(await page.locator('.hgx__filter-popup').isVisible(), false);
    await page.evaluate(() => make([{bind: 'constructor'}], [{}, {constructor: 'own'}]));
    await filter(); await page.getByRole('button', {name: 'Clear all', exact: true}).click();
    await page.locator('.hgx__filter-popup-list label').filter({hasText: /Blank/}).locator('input').check();
    await page.locator('.hgx__filter-popup-apply').click();
    assert.deepEqual(await page.evaluate(() => [f.store.getRowCount(), f.store.getValue(0, 'constructor') === undefined]), [1, true]);
  });
});
