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
    wrapper.id = 'number-format-check';
    wrapper.style.cssText = 'width:1000px;height:300px';
    document.body.prepend(wrapper);
    const store = new HGridXStore([{large: 1e21, small: 1e-7, positive: 1.005, negative: -1.235, carry: 999.995}]);
    const grid = new HGridX([
      {bind: 'large', displayType: {type: 'numberFormat', format: '#,###'}},
      {bind: 'small', displayType: {type: 'numberFormat', format: '#.########'}},
      ...['positive', 'negative', 'carry'].map(bind => ({bind, displayType: {type: 'numberFormat', format: '#,###.##'}}))
    ], store);
    grid.mount(wrapper);
    navigator.clipboard.writeText = async text => { window.numberFormatCheck.copied = text; };
    window.numberFormatCheck = {store, grid, wrapper, copied: null};
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const values = () => page.locator('#number-format-check .hgx__cell').allTextContents();
  assert.deepEqual(await values(), ['1,000,000,000,000,000,000,000', '0.00000010', '1.01', '-1.24', '1,000.00']);
  assert.equal(await page.evaluate(() => window.numberFormatCheck.store.hasChanges()), false);
  await page.locator('#number-format-check .hgx').focus();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  assert.equal(await page.evaluate(() => window.numberFormatCheck.copied), '1e+21\t1e-7\t1.005\t-1.235\t999.995');
  await page.evaluate(() => window.numberFormatCheck.store.setValue(0, 'carry', -1234567.235));
  await page.waitForFunction(() => document.querySelector('#number-format-check .hgx__cell[data-column-index="4"]')?.textContent === '-1,234,567.24');
  assert.equal(await page.evaluate(() => window.numberFormatCheck.store.getValue(0, 'carry')), -1234567.235);
  await page.evaluate(() => window.numberFormatCheck.grid.redrawAll());
  assert.equal((await values())[4], '-1,234,567.24');
  await page.evaluate(() => { window.numberFormatCheck.grid.destroy(); window.numberFormatCheck.grid.destroy(); });
  assert.equal(await page.locator('#number-format-check .hgx').count(), 0);
  assert.equal(await page.evaluate(() => window.numberFormatCheck.store.getValue(0, 'carry')), -1234567.235);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), groupingAndExponent: true, rounding: true,
    rawValueCopy: true, updateAndRedraw: true, destroy: true, pageErrors: errors}, null, 2));
} finally { await browser.close(); }
