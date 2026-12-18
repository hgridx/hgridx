import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/presentation-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('8 column definitions copy display/edit objects while preserving factories', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const display = {type: 'numberFormat', format: '#,##0.00'};
      const factory = p => { const element = document.createElement('input'); return {element, getValue: () => p.value}; };
      make([{bind: 'a', displayType: display, editType: {type: 'custom', editor: factory}}], [{a: 1234.5}]);
      f.grid.getColumnDefinition(0).displayType.format = '0'; f.grid.redrawAll();
      const first = f.wrapper.querySelector('.hgx__cell').textContent;
      const next = {type: 'numberFormat', format: '#,##0.00'}, edit = {type: 'custom', editor: factory};
      f.grid.updateColumnDefinition(0, {displayType: next, editType: edit}); next.format = '0'; edit.type = 'checkbox';
      f.grid.getColumnDefinition(0).editType.type = 'checkbox'; f.grid.redrawAll(); f.grid.startEdit(0, 0);
      return [first, f.wrapper.querySelector('.hgx__cell').textContent, f.grid.isEditing(), f.grid.getColumnDefinition(0).editType.editor === factory];
    }), ['1,234.50', '1,234.50', true, true]);
  });

  await run('12 number and numberFormat exclude coercion-only values', async () => {
    assert.deepEqual(await page.evaluate(() => {
      make([{bind: 'a', displayType: 'number'}, {bind: 'a', displayType: {type: 'numberFormat', format: '#,##0.00'}}], ['', true, false, '0x10'].map(a => ({a})));
      return [...f.wrapper.querySelectorAll('.hgx__cell')].map(e => e.textContent);
    }), Array(8).fill(''));
  });
});
