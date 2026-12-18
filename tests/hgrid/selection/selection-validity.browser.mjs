import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from '../fixtures/browser-page.mjs';

const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openGridPage(page);
  await page.locator('.hgx__cell').first().waitFor();
  await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore} = await import(moduleUrl);
    const wrapper = document.createElement('div');
    wrapper.id = 'selection-check';
    wrapper.style.cssText = 'width: 500px; height: 400px;';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 6}, (_, id) => ({id})));
    const grid = new HGridX([{bind: 'id'}, {bind: 'id', width: 0}, {bind: 'id'}], store);
    grid.mount(wrapper);
    window.selectionCheck = {grid, store, wrapper};
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const root = page.locator('#selection-check .hgx');
  const nextFrame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  const state = () => page.evaluate(() => {
    const root = window.selectionCheck.wrapper.querySelector('.hgx');
    return {selected: window.selectionCheck.grid.getSelectedCells(),
      rendered: [...root.querySelectorAll('.hgx__cell--selected')].map(cell => [Number(cell.parentElement.dataset.rowIndex), Number(cell.dataset.columnIndex)]),
      active: [...root.querySelectorAll('.hgx__cell--active')].map(cell => [Number(cell.parentElement.dataset.rowIndex), Number(cell.dataset.columnIndex)]),
      aria: root.getAttribute('aria-activedescendant')};
  });
  await page.locator('#selection-check .hgx__data-row[data-row-index="5"] .hgx__cell[data-column-index="2"]').click();
  await page.evaluate(() => {
    const {grid} = window.selectionCheck;
    grid.selectCell(-1, 999);
    grid.selectRange(0, Infinity, 0, 2);
  });
  assert.deepEqual((await state()).selected, [[5, 2]]);
  await page.evaluate(() => window.selectionCheck.store.filterData(row => row.id === 0));
  await nextFrame();
  assert.deepEqual(await state(), {selected: [], rendered: [], active: [], aria: null});
  await root.press('ArrowDown');
  assert.deepEqual((await state()).selected, []);
  await page.evaluate(() => {
    const {grid, store} = window.selectionCheck;
    store.resetFilter();
    grid.selectRange(0, 5, 0, 2);
    store.filterData(row => row.id < 2);
  });
  await nextFrame();
  assert.deepEqual((await state()).selected, [[0, 0], [0, 2], [1, 0], [1, 2]]);
  assert.deepEqual((await state()).rendered, (await state()).selected);
  await root.press('ArrowLeft');
  assert.deepEqual((await state()).selected, [[1, 0]]);
  await page.evaluate(() => {
    const {grid, store} = window.selectionCheck;
    grid.selectRange(0, 1, 0, 2);
    store.deleteRow(1);
  });
  await nextFrame();
  assert.deepEqual((await state()).selected, [[0, 0], [0, 2]]);
  await root.press('Shift+ArrowLeft');
  assert.deepEqual((await state()).selected, [[0, 0]]);
  await page.evaluate(() => window.selectionCheck.grid.setColumnWidth(0, 0));
  assert.deepEqual(await state(), {selected: [], rendered: [], active: [], aria: null});
  await page.evaluate(() => {
    const {grid, store} = window.selectionCheck;
    grid.selectCell(0, 2);
    store.loadData([]);
  });
  await nextFrame();
  assert.deepEqual(await state(), {selected: [], rendered: [], active: [], aria: null});
  await page.evaluate(() => window.selectionCheck.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), invalidInputIgnored: true, filterCleanup: true,
    partialSelectionRetained: true, deleteAndKeyboardRecovery: true, hiddenColumnCleanup: true, emptyLoadCleanup: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
