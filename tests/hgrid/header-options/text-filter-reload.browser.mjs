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
    wrapper.id = 'filter-reload-check';
    wrapper.style.cssText = 'width: 600px; height: 300px;';
    document.body.prepend(wrapper);
    const rows = Array.from({length: 100}, (_, index) => ({name: `Person ${index}`}));
    const store = new HGridXStore(rows);
    const grid = new HGridX([{bind: 'name', width: 200}], store);
    grid.mount(wrapper);
    window.filterReloadCheck = {grid, store, rows, callbacks: 0};
    grid.on('filterRow', () => { window.filterReloadCheck.callbacks++; });
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const input = page.locator('#filter-reload-check .hgx__filter-input');
  const state = () => page.evaluate(() => ({rows: window.filterReloadCheck.store.getRowCount(), callbacks: window.filterReloadCheck.callbacks}));
  await input.fill('1');
  assert.deepEqual(await state(), {rows: 100, callbacks: 0});
  await input.press('Enter');
  assert.deepEqual(await state(), {rows: 19, callbacks: 19});
  const results = [];
  for (const commit of ['Enter', 'blur']) {
    await page.evaluate(() => window.filterReloadCheck.store.loadData(window.filterReloadCheck.rows.map(row => ({...row}))));
    assert.equal(await input.inputValue(), '1');
    assert.equal((await state()).rows, 100);
    const before = (await state()).callbacks;
    if (commit === 'Enter') await input.press('Enter');
    else { await input.focus(); await page.locator('#filter-reload-check .hgx').focus(); }
    assert.deepEqual(await state(), {rows: 19, callbacks: before + 19});
    await input.press('Enter');
    await page.locator('#filter-reload-check .hgx').focus();
    assert.deepEqual(await state(), {rows: 19, callbacks: before + 19});
    results.push({commit, rows: 19, retainedInput: true, duplicateCommitSkipped: true});
  }
  await page.evaluate(() => window.filterReloadCheck.store.loadData([]));
  await input.press('Enter');
  assert.equal((await state()).rows, 0);
  await page.evaluate(() => window.filterReloadCheck.store.loadData(window.filterReloadCheck.rows));
  await input.press('Enter');
  assert.equal((await state()).rows, 19);
  await page.evaluate(() => window.filterReloadCheck.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), results, emptyReloadRecovery: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
