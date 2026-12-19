import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/interaction-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('9 Grid registers column binds on mount, loaded and definition changes', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const failures = [];
      for (const load of [false, true]) for (const kind of ['text', 'number', 'checkbox']) {
        const f = make([{bind: 'a', editType: kind}], []);
        if (load) f.store.loadData([]); f.store.addRow();
        const started = f.grid.startEdit(0, 0, kind === 'text' ? 'x' : kind === 'number' ? '5' : undefined);
        const committed = kind === 'checkbox' ? started : f.grid.commitEdit();
        if (!started || !committed || f.store.getValue(0, 'a') !== (kind === 'text' ? 'x' : kind === 'number' ? 5 : true)) failures.push([load, kind]);
      }
      const f = make([{bind: 'extra', editType: 'text'}], [{a: 'first'}, {a: 'second', extra: 'visible'}]);
      f.grid.redrawBody();
      if (f.wrapper.querySelector('.hgx__data-row[data-row-index="1"] .hgx__cell').textContent !== 'visible') failures.push('display');
      f.grid.startEdit(1, 0, 'edited'); if (!f.grid.commitEdit() || f.store.getValue(1, 'extra') !== 'edited') failures.push('edit');
      f.grid.updateColumnDefinition(0, {bind: 'added'}); f.grid.startEdit(0, 0, 'new');
      if (!f.grid.commitEdit() || f.store.getValue(0, 'added') !== 'new') failures.push('definition');
      f.store.loadData([]); f.store.addRow(); f.grid.resetColumnDefinitions(); f.grid.startEdit(0, 0, 'restored');
      if (!f.grid.commitEdit() || f.store.getValue(0, 'extra') !== 'restored') failures.push('restore');
      return failures;
    }), []);
  });

  for (const columnVirtualScroll of [false, true]) {
    await run(`computed bind renders and refreshes cells (columnVirtualScroll=${columnVirtualScroll})`, async () => {
      await page.evaluate(columnVirtualScroll => {
        const bind = ({store, row, col, bind}) => {
          if (col !== 0 || bind !== undefined || row >= store.getRowCount()) throw new Error('Invalid bind context');
          return Number(store.getValue(row, 'a')) * Number(store.getValue(0, 'rate'));
        };
        make([{text: 'Total', bind, noFilter: true, suppress: 1, displayType: 'number', editType: 'number',
          color: ({bind}) => bind === undefined ? 'red' : 'blue'}],
        [{a: 3, rate: 2}, {a: 3, rate: 2}, {a: 5, rate: 2}], {columnVirtualScroll});
        f.grid.openHeaderOption();
        window.copies = [];
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async text => copies.push(text)}});
      }, columnVirtualScroll);
      await settle();
      assert.deepEqual(await page.locator('.hgx__cell').allTextContents(), ['6', '', '10']);
      assert.equal(await cell(0, 0).evaluate(element => element.style.color), 'red');
      assert.equal(await page.locator('.hgx__filter-input, .hgx__header-option').count(), 0);
      await page.evaluate(() => f.store.setValue(0, 'rate', 4));
      await settle();
      assert.deepEqual(await page.locator('.hgx__cell').allTextContents(), ['12', '', '20']);
      await cell(2, 0).click();
      await page.keyboard.press('Control+c');
      await settle();
      assert.deepEqual(await page.evaluate(() => {
        const event = f.events.find(event => event.type === 'cellClick');
        return [event.value, event.bind, copies, f.grid.startEdit(2, 0),
          f.grid.getColumnBind(0), typeof f.grid.getColumnDefinition(0).bind];
      }), [20, undefined, ['20'], false, '', 'function']);
      await page.evaluate(() => f.grid.updateColumnDefinition(0, {bind: 'a', noFilter: false}));
      await settle();
      assert.equal(await cell(2, 0).textContent(), '5');
      assert.equal(await page.locator('.hgx__filter-input').count(), 1);
      await page.evaluate(() => f.grid.resetColumnDefinitions());
      await settle();
      assert.equal(await cell(2, 0).textContent(), '20');
    });

    await run(`computed header filters use all source rows and append candidates (columnVirtualScroll=${columnVirtualScroll})`, async () => {
      await page.evaluate(columnVirtualScroll => {
        make([{bind: 'team'}, {
          text: 'Total',
          bind: ({store, row, col, purpose}) => {
            if (col !== 1 || !['render', 'filter'].includes(purpose)) throw Error('Invalid bind context');
            const data = store.getRowData(row);
            return data.qty == null ? null : data.qty * Number(store.getValue(row, 'price'));
          }
        }], [
          {id: 'a', team: 'Red', qty: 2, price: 6},
          {id: 'b', team: 'Red', qty: 4, price: 6},
          {id: 'c', team: 'Blue', qty: 3, price: 4},
          {id: 'd', team: 'Blue', qty: null, price: 4}
        ], {columnVirtualScroll});
        f.store.setSort([{bind: 'id', direction: 'desc'}]);
        f.grid.openHeaderOption();
      }, columnVirtualScroll);
      const displayed = () => page.evaluate(() => f.store.getData().map(row => row.id));
      const input = col => page.locator(`.hgx__filter-input[data-column-index="${col}"]`);
      const search = async (col, value) => {
        await input(col).fill(value);
        await input(col).press('Enter');
      };
      await search(0, 'Red');
      await search(1, '12');
      assert.deepEqual(await displayed(), ['a']);
      await search(0, '');
      assert.deepEqual(await displayed(), ['c', 'a']);
      await search(0, 'Red');
      assert.deepEqual(await displayed(), ['a']);
      await search(0, '');
      await search(1, '');
      assert.deepEqual(await displayed(), ['d', 'c', 'b', 'a']);

      await page.locator('.hgx__header-option[data-column-index="1"]').click();
      const options = page.locator('.hgx__option-menu');
      assert.equal(await options.locator('[data-action="sort-asc"]').isVisible(), false);
      await options.locator('[data-action="filter"]').click();
      const labels = page.locator('.hgx__filter-popup-list label');
      assert.deepEqual((await labels.allTextContents()).slice(0, 2), ['12', '24']);
      assert.equal(await labels.count(), 3);
      await page.getByRole('button', {name: 'Clear all', exact: true}).click();
      await labels.filter({hasText: /^12$/}).locator('input').check();
      await page.locator('.hgx__filter-popup-apply').click();
      assert.deepEqual(await displayed(), ['c', 'a']);
      await settle();
      assert.deepEqual(await page.locator('.hgx__data-row .hgx__cell[data-column-index="1"]').allTextContents(), ['12', '12']);
      await page.evaluate(() => f.store.appendData([
        {id: 'e', team: 'Red', qty: 6, price: 2},
        {id: 'f', team: 'Red', qty: 1, price: 2}
      ]));
      assert.deepEqual(await displayed(), ['e', 'c', 'a']);

      await page.evaluate(() => f.grid.updateColumnDefinition(1, {bind: ({row}) => row + 100}));
      assert.deepEqual(await displayed(), ['f', 'e', 'd', 'c', 'b', 'a']);
      await search(1, '100');
      assert.deepEqual(await displayed(), ['a']);
      await page.evaluate(() => f.grid.updateColumnDefinition(1, {noFilter: true}));
      assert.deepEqual(await displayed(), ['f', 'e', 'd', 'c', 'b', 'a']);
      assert.equal(await input(1).count(), 0);
    });
  }
});
