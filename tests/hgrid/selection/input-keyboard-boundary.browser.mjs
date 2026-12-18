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
    wrapper.id = 'keyboard-check';
    wrapper.style.cssText = 'width: 600px; height: 420px;';
    document.body.prepend(wrapper);
    const columns = ['a', 'b', 'c', 'd', 'e'].map((bind, index) => ({bind, width: 180, fixed: index === 0}));
    const grid = new HGridX(columns, new HGridXStore([{a: 'abc', b: 'abc'}]));
    grid.mount(wrapper);
    window.keyboardCheck = {grid, copies: 0, keys: []};
    navigator.clipboard.writeText = async () => { window.keyboardCheck.copies++; };
    document.addEventListener('keydown', event => {
      window.keyboardCheck.keys.push({key: event.key, prevented: event.defaultPrevented});
    });
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  await page.locator('#keyboard-check .hgx__cell[data-column-index="1"]').click();
  await page.locator('#keyboard-check .hgx__header-option').first().click();
  await page.locator('#keyboard-check [data-action="filter"]').click();
  const search = page.locator('#keyboard-check .hgx__filter-search');
  await search.fill('abc');
  await search.press('End');
  await search.press('ArrowLeft');
  const cursor = await search.evaluate(element => element.selectionStart);
  assert.equal(cursor, 2);
  await search.press('Control+a');
  await search.press('Control+c');
  await search.press('Meta+c');
  const inputState = await page.evaluate(() => ({selected: window.keyboardCheck.grid.getSelectedCells(),
    copies: window.keyboardCheck.copies, keys: window.keyboardCheck.keys.filter(item => ['ArrowLeft', 'c'].includes(item.key))}));
  assert.deepEqual(inputState.selected, [[0, 1]]);
  assert.equal(inputState.copies, 0);
  assert.ok(inputState.keys.length >= 3);
  assert.ok(inputState.keys.every(item => !item.prevented));
  await search.press('Tab');
  assert.equal(await search.evaluate(element => document.activeElement === element), false);
  await page.keyboard.press('Escape');
  await page.locator('#keyboard-check .hgx__cell[data-column-index="1"]').click();
  await page.keyboard.press('ArrowLeft');
  assert.deepEqual(await page.evaluate(() => window.keyboardCheck.grid.getSelectedCells()), [[0, 0]]);
  await page.keyboard.press('Control+c');
  assert.equal(await page.evaluate(() => window.keyboardCheck.copies), 1);
  const viewport = page.locator('#keyboard-check .hgx__viewport');
  const selection = () => page.evaluate(() => window.keyboardCheck.grid.getSelectedCells());
  await page.keyboard.press('End');
  assert.deepEqual(await selection(), [[0, 4]]);
  assert.ok(await viewport.evaluate(element => element.scrollLeft > 0));
  await page.keyboard.press('Home');
  assert.deepEqual(await selection(), [[0, 0]]);
  assert.equal(await viewport.evaluate(element => element.scrollLeft), 0);
  await page.evaluate(() => window.keyboardCheck.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), searchCursorAfterLeft: cursor, inputState,
    nativeTab: true, escapeClosesPopup: true, gridNavigationAndCopy: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
