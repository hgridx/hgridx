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
    wrapper.id = 'select-all-check';
    wrapper.style.cssText = 'width: 600px; height: 350px;';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
    const grid = new HGridX([{bind: 'id', noSelect: true}, {bind: 'id'}, {bind: 'id', width: 0}, {bind: 'id'}], store);
    grid.mount(wrapper);
    window.selectAllCheck = {grid, store, copied: null, events: []};
    window.selectAllCheck.handler = event => window.selectAllCheck.events.push({row: event.row, position: store.getRowPosition(), cells: event.selectedCells});
    grid.on('cellSelectionChange', window.selectAllCheck.handler);
    navigator.clipboard.writeText = async text => { window.selectAllCheck.copied = text; };
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const root = page.locator('#select-all-check .hgx');
  await root.focus();
  await page.keyboard.press('Control+a');
  const state = await page.evaluate(() => ({cells: window.selectAllCheck.grid.getSelectedCells(), events: window.selectAllCheck.events}));
  assert.equal(state.cells.length, 200);
  assert.equal(state.events.length, 1);
  assert.deepEqual(state.events[0].cells, state.cells);
  assert.equal(state.events[0].position, state.events[0].row);
  await page.keyboard.press('Control+c');
  assert.equal(await page.evaluate(() => window.selectAllCheck.copied), Array.from({length: 100}, (_, id) => `${id}\t${id}`).join('\n'));
  await page.locator('#select-all-check .hgx__viewport').evaluate(element => element.scrollTop = 1800);
  await page.waitForFunction(() => Number(document.querySelector('#select-all-check .hgx__data-row')?.dataset.rowIndex) > 50);
  const visible = await page.locator('#select-all-check .hgx__cell').evaluateAll(cells => cells.every(cell =>
    cell.classList.contains('hgx__cell--selected') === [1, 3].includes(Number(cell.dataset.columnIndex))));
  assert.equal(visible, true);
  await page.keyboard.press('Meta+a');
  assert.equal(await page.evaluate(() => window.selectAllCheck.events.length), 2);
  await page.evaluate(() => window.selectAllCheck.store.filterData(row => row.id < 2));
  assert.deepEqual(await page.evaluate(() => window.selectAllCheck.grid.getSelectedCells()), [[0, 1], [0, 3], [1, 1], [1, 3]]);
  await root.focus();
  await page.keyboard.press('ArrowDown');
  assert.deepEqual(await page.evaluate(() => window.selectAllCheck.grid.getSelectedCells()), [[1, 1]]);
  await page.keyboard.press('Control+a');
  await page.locator('#select-all-check .hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="3"]').click({modifiers: ['Control']});
  assert.deepEqual(await page.evaluate(() => window.selectAllCheck.grid.getSelectedCells()), [[0, 3]]);
  for (const modifier of ['Control', 'Meta']) {
    await root.focus();
    await page.keyboard.press(`${modifier}+a`);
    await page.locator('#select-all-check .hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="3"]').click({modifiers: [modifier]});
    assert.deepEqual(await page.evaluate(() => window.selectAllCheck.grid.getSelectedCells()), [[0, 3]]);
    assert.equal(await page.locator('#select-all-check .hgx__cell--selected').count(), 1);
    assert.equal(await page.locator('#select-all-check .hgx__cell[aria-selected="true"]').count(), 1);
    assert.equal(await page.locator('#select-all-check .hgx__header-cell').evaluateAll(cells =>
      cells.every(cell => cell.classList.contains('hgx__header-cell--selected') ===
        (Number(cell.dataset.columnStart) <= 3 && Number(cell.dataset.columnEnd) >= 3))), true);
    await page.keyboard.press(`${modifier}+c`);
    assert.equal(await page.evaluate(() => window.selectAllCheck.copied), '0');
  }
  await page.locator('#select-all-check .hgx__header-option').nth(1).click();
  await page.locator('#select-all-check [data-action="filter"]').click();
  const search = page.locator('#select-all-check .hgx__filter-search');
  await search.fill('abc');
  const before = await page.evaluate(() => window.selectAllCheck.events.length);
  await search.press('Control+a');
  assert.equal(await page.evaluate(() => window.selectAllCheck.events.length), before);
  assert.equal(await search.evaluate(element => element.selectionEnd - element.selectionStart), 3);
  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    const {grid, store} = window.selectAllCheck;
    store.loadData(Array.from({length: 100000}, (_, id) => ({id})));
    // Measure select-all/copy independently of the deferred load render.
    await new Promise(resolve => requestAnimationFrame(resolve));
    grid.off('cellSelectionChange', window.selectAllCheck.handler);
    grid.getSelectedCells = () => { throw new Error('unexpected coordinate expansion'); };
  });
  await root.focus();
  await page.keyboard.press('Control+a');
  await page.evaluate(() => window.selectAllCheck.grid.redrawAll());
  assert.deepEqual(await page.evaluate(() => ({all: window.selectAllCheck.grid.allSelected, stored: window.selectAllCheck.grid.selectedCells.size})), {all: true, stored: 0});
  await page.keyboard.press('Control+c');
  assert.equal(await page.evaluate(() => window.selectAllCheck.copied.split('\n').length), 100000);
  await page.evaluate(() => window.selectAllCheck.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), CtrlAndCmdA: true, fullViewCopy: true,
    virtualScrollSelection: true, filterAndOrdinarySelectionTransitions: true, nativeInputSelectAll: true,
    compact100000RowSelectionAndCopy: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
