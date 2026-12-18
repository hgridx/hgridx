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
    wrapper.id = 'noselect-check';
    wrapper.style.cssText = 'width: 600px; height: 400px;';
    document.body.prepend(wrapper);
    const columns = Array.from({length: 6}, (_, index) => ({bind: 'id', width: index === 3 ? 0 : 100, noSelect: [0, 2, 5].includes(index)}));
    const store = new HGridXStore([{id: 0}, {id: 1}]);
    const grid = new HGridX(columns, store);
    grid.mount(wrapper);
    window.noSelectCheck = {grid, store, selectedCallbacks: 0, clicks: 0, copied: null};
    grid.on('cellSelectionChange', () => window.noSelectCheck.selectedCallbacks++);
    grid.on('cellClick', () => window.noSelectCheck.clicks++);
    navigator.clipboard.writeText = async text => { window.noSelectCheck.copied = text; };
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const cell = (row, col) => page.locator(`#noselect-check .hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
  const selected = () => page.evaluate(() => window.noSelectCheck.grid.getSelectedCells());
  await cell(0, 0).click();
  assert.deepEqual(await selected(), []);
  await cell(0, 1).click();
  const before = await page.evaluate(() => ({row: window.noSelectCheck.store.getRowPosition(), calls: window.noSelectCheck.selectedCallbacks}));
  await cell(1, 2).click({modifiers: ['Control']});
  await cell(1, 2).click({modifiers: ['Shift']});
  assert.deepEqual(await selected(), [[0, 1]]);
  assert.deepEqual(await page.evaluate(() => ({row: window.noSelectCheck.store.getRowPosition(), calls: window.noSelectCheck.selectedCallbacks})), before);
  assert.equal(await page.evaluate(() => window.noSelectCheck.clicks), 4);
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await selected(), [[0, 4]]);
  await page.keyboard.press('Home');
  assert.deepEqual(await selected(), [[0, 1]]);
  await page.keyboard.press('Shift+End');
  assert.deepEqual(await selected(), [[0, 1], [0, 4]]);
  const start = await cell(0, 1).boundingBox(), end = await cell(1, 4).boundingBox();
  await page.mouse.move(start.x + 10, start.y + 10);
  await page.mouse.down();
  await page.mouse.move(end.x + 50, end.y + 10, {steps: 15});
  await page.mouse.up();
  assert.deepEqual(await selected(), [[0, 1], [0, 4], [1, 1], [1, 4]]);
  await page.keyboard.press('Control+c');
  assert.equal(await page.evaluate(() => window.noSelectCheck.copied), '0\t0\n1\t1');
  await page.evaluate(() => {
    const {grid} = window.noSelectCheck;
    grid.selectCell(0, 2);
    grid.selectRange(0, 1, 0, 5);
  });
  assert.deepEqual(await selected(), [[0, 1], [0, 4], [1, 1], [1, 4]]);
  await page.evaluate(() => {
    for (let col = 0; col < 6; col++) window.noSelectCheck.grid.updateColumnDefinition(col, {noSelect: true});
  });
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await selected(), []);
  assert.equal(await page.locator('#noselect-check .hgx__cell--selected').count(), 0);
  assert.equal(await page.locator('#noselect-check .hgx').getAttribute('aria-activedescendant'), null);
  await page.evaluate(() => window.noSelectCheck.grid.updateColumnDefinition(1, {noSelect: false}));
  await cell(1, 1).click();
  assert.deepEqual(await selected(), [[1, 1]]);
  await page.evaluate(() => window.noSelectCheck.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), pointerAndModifiers: true, dragAndCopy: true,
    keyboardSkip: true, apiAndRangeExclusion: true, allColumnsExcluded: true, optionReenabled: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
