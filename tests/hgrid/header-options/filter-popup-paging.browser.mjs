import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from '../fixtures/browser-page.mjs';

const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage(); const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await openGridPage(page); await page.locator('.hgx__cell').first().waitFor();
  await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore} = await import(moduleUrl);
    const wrapper = document.createElement('div'); wrapper.id = 'paged-popup-check';
    wrapper.style.cssText = 'width: 600px; height: 500px;'; document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 1000}, (_, index) => ({value: `item-${String(index).padStart(4, '0')}`})));
    const grid = new HGridX([{bind: 'value', text: 'Value', width: 200}], store); grid.mount(wrapper);
    window.pagedPopupCheck = {grid, store};
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const popup = page.locator('#paged-popup-check .hgx__filter-popup');
  const labels = popup.locator('label'), checkboxes = popup.locator('.hgx__filter-popup-list input');
  const search = popup.locator('.hgx__filter-search'), more = popup.locator('.hgx__filter-popup-more');
  const open = async () => {
    await page.locator('#paged-popup-check .hgx__header-option').click();
    await page.locator('#paged-popup-check [data-action="filter"]').click();
  };
  await open();
  await page.evaluate(() => {document.body.style.paddingBottom = '100vh';});
  const list = popup.locator('.hgx__filter-popup-list');
  await list.hover();
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(() => document.querySelector('#paged-popup-check .hgx__filter-popup-list').scrollTop > 0);
  const overlay = page.locator('#paged-popup-check .hgx__dimmed');
  const header = popup.locator('.hgx__filter-popup-header');
  const assertContained = async () => {
    const scrollBefore = await page.evaluate(() => [
      window.scrollY, document.querySelector('#paged-popup-check .hgx__viewport').scrollTop
    ]);
    await page.mouse.wheel(0, 160);
    await page.waitForTimeout(120);
    assert.deepEqual(await page.evaluate(() => [
      window.scrollY, document.querySelector('#paged-popup-check .hgx__viewport').scrollTop
    ]), scrollBefore);
  };
  for (const atEnd of [false, true]) {
    if (atEnd) {
      await list.evaluate(element => {element.scrollTop = element.scrollHeight;});
      await list.hover();
      await assertContained();
    }
    await header.hover();
    await assertContained();
    const box = await overlay.boundingBox();
    const point = {x: box.x + box.width - 5, y: box.y + box.height - 5};
    assert.ok(await overlay.evaluate((node, {x, y}) => document.elementFromPoint(x, y) === node, point));
    await page.mouse.move(point.x, point.y);
    await assertContained();
  }
  assert.equal(await labels.count(), 20); assert.equal(await checkboxes.count(), 20);
  await more.click(); assert.equal(await labels.count(), 40);
  await more.click(); assert.equal(await labels.count(), 60);
  await search.fill('item-0999'); assert.equal(await labels.count(), 1);
  assert.equal(await checkboxes.first().isChecked(), true);
  await checkboxes.first().uncheck();
  await search.fill(''); assert.equal(await labels.count(), 20);
  await search.fill('ITEM-0999'); assert.equal(await checkboxes.first().isChecked(), false);
  await search.fill('item-0'); assert.equal(await labels.count(), 20);
  await more.click(); assert.equal(await labels.count(), 40);
  await search.fill('not-present'); assert.equal(await labels.count(), 0); assert.equal(await more.isVisible(), false);
  await search.fill('item-0999');
  await popup.getByRole('button', {name: 'Clear all', exact: true}).click();
  await search.fill('item-0500'); assert.equal(await checkboxes.first().isChecked(), false);
  await checkboxes.first().check(); await popup.locator('.hgx__filter-popup-apply').click();
  assert.equal(await page.evaluate(() => window.pagedPopupCheck.store.getRowCount()), 1);
  assert.equal(await page.evaluate(() => window.pagedPopupCheck.store.getValue(0, 'value')), 'item-0500');
  await open(); assert.equal(await labels.count(), 20);
  await search.fill('item-0500'); assert.equal(await checkboxes.first().isChecked(), true);
  await popup.getByRole('button', {name: 'Select all', exact: true}).click();
  await search.fill('item-0999'); assert.equal(await checkboxes.first().isChecked(), true);
  await popup.locator('.hgx__filter-popup-apply').click();
  assert.equal(await page.evaluate(() => window.pagedPopupCheck.store.getRowCount()), 1000);
  await open(); await search.fill('item-0999'); await checkboxes.first().uncheck();
  await popup.getByRole('button', {name: 'Close filter values popup', exact: true}).click();
  await open(); await search.fill('item-0999'); assert.equal(await checkboxes.first().isChecked(), true);
  await popup.locator('.hgx__filter-popup-apply').click();
  await page.evaluate(() => window.pagedPopupCheck.grid.destroy());
  assert.deepEqual(pageErrors, []);
  console.log(JSON.stringify({browser: await browser.version(), initialCheckboxAndLabelCount: 20, moreCounts: [40, 60],
    fullDistinctSearchPaged: true, draftsAcrossSearch: true, unrenderedSelectionAndApply: true,
    selectAllIncludesUnrendered: true, closeDiscardsDraft: true, pageErrors}, null, 2));
} finally { await browser.close(); }
