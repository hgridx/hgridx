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
  await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore} = await import(moduleUrl);
    const wrapper = document.createElement('div');
    wrapper.id = 'row-position-check';
    wrapper.style.cssText = 'width:600px;height:500px';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 10}, (_, id) => ({id})));
    const grid = new HGridX([{bind: 'id'}], store);
    grid.mount(wrapper);
    window.rowPositionCheck = {store, grid, wrapper, callbacks: 0};
    grid.on('cellSelectionChange', () => window.rowPositionCheck.callbacks++);
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const snapshot = () => page.evaluate(() => {
    const {store, grid, wrapper, callbacks} = window.rowPositionCheck;
    const active = wrapper.querySelector('.hgx__cell--active');
    return {position: store.getRowPosition(), selected: grid.getSelectedCells(), callbacks,
      activeRow: active ? Number(active.parentElement.dataset.rowIndex) : -1, value: active?.textContent ?? null,
      aria: wrapper.querySelector('.hgx').getAttribute('aria-activedescendant'), id: active?.id ?? null,
      selectedDom: wrapper.querySelectorAll('.hgx__cell--selected').length};
  });
  const assertActive = async (row, cells, callbacks) => {
    const state = await snapshot();
    assert.equal(state.position, row);
    assert.equal(state.activeRow, row);
    assert.deepEqual(state.selected, cells);
    assert.equal(state.selectedDom, cells.length);
    assert.equal(state.aria, state.id);
    assert.equal(state.callbacks, callbacks);
    return state;
  };
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await page.locator('#row-position-check .hgx__data-row[data-row-index="8"] .hgx__cell').click();
  await page.evaluate(() => window.rowPositionCheck.store.deleteRow(3));
  await frame();
  assert.equal((await assertActive(8, [[8, 0]], 1)).value, '9');
  await page.keyboard.press('ArrowUp');
  await assertActive(7, [[7, 0]], 2);
  await page.evaluate(() => window.rowPositionCheck.store.setSort([{bind: 'id', direction: 'desc'}]));
  await frame();
  await assertActive(7, [[7, 0]], 2);
  await page.evaluate(() => {
    const {store, grid} = window.rowPositionCheck;
    store.loadData(Array.from({length: 10}, (_, id) => ({id})));
    grid.selectRange(6, 9, 0, 0);
    store.filterData(row => row.id < 8);
  });
  await frame();
  await assertActive(7, [[6, 0], [7, 0]], 3);
  await page.evaluate(() => window.rowPositionCheck.store.filterData(() => false));
  await frame();
  await assertActive(-1, [], 3);
  await page.evaluate(() => {
    const {store} = window.rowPositionCheck;
    store.suspendEvents();
    store.loadData([{id: 10}, {id: 11}]);
    store.resumeEvents();
  });
  await frame();
  await assertActive(-1, [], 3);
  await page.evaluate(() => { window.rowPositionCheck.grid.destroy(); window.rowPositionCheck.wrapper.remove(); });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), displayIndexSelection: true,
    deleteSortAndKeyboard: true, filterFallbackAndEmpty: true, loadedBatch: true,
    ariaAndCallbackCounts: true, pageErrors: errors}, null, 2));
} finally { await browser.close(); }
