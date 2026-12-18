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
    const wrapper = document.createElement('div'); wrapper.id = 'resize-callback-check';
    wrapper.style.cssText = 'width: 600px; height: 350px;'; document.body.prepend(wrapper);
    const grid = new HGridX([{bind: 'a'}, {bind: 'b', width: 120}], new HGridXStore([{a: 1, b: 2}]));
    grid.mount(wrapper);
    const state = window.resizeCallbackCheck = {grid, events: []};
    grid.on('columnResize', event => {
      const header = wrapper.querySelector(`.hgx__header-cell[data-column-start="${event.col}"]`);
      state.events.push({col: event.col, oldWidth: event.oldWidth, newWidth: event.newWidth,
        model: grid.getColumnDefinition(event.col).width, header: header ? Number.parseFloat(header.style.width) : null});
    });
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const events = () => page.evaluate(() => window.resizeCallbackCheck.events);
  const clear = () => page.evaluate(() => { window.resizeCallbackCheck.events.length = 0; });
  assert.equal(await page.evaluate(() => {
    const {grid, events} = window.resizeCallbackCheck;
    grid.setColumnWidth(0, 150); grid.setColumnWidth(0, 180); grid.setColumnWidth(1, 200);
    return events.length;
  }), 0);
  await settle();
  assert.deepEqual(await events(), [
    {col: 0, oldWidth: 80, newWidth: 180, model: 180, header: 180},
    {col: 1, oldWidth: 120, newWidth: 200, model: 200, header: 200}
  ]);
  await clear();
  const handle = await page.locator('#resize-callback-check .hgx__column-resizer').first().boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + 10); await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 30, handle.y + 10); await settle();
  assert.deepEqual(await events(), []);
  await page.mouse.up(); await settle();
  assert.deepEqual(await events(), [{col: 0, oldWidth: 180, newWidth: 210, model: 210, header: 210}]);
  await clear();
  const cancelHandle = await page.locator('#resize-callback-check .hgx__column-resizer').first().boundingBox();
  await page.mouse.move(cancelHandle.x + cancelHandle.width / 2, cancelHandle.y + 10); await page.mouse.down();
  await page.mouse.move(cancelHandle.x + cancelHandle.width / 2 + 40, cancelHandle.y + 10);
  await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointercancel', {bubbles: true})));
  await page.mouse.up(); await settle();
  assert.deepEqual(await events(), []);
  assert.equal(await page.evaluate(() => window.resizeCallbackCheck.grid.getColumnDefinition(0).width), 210);
  await page.evaluate(() => window.resizeCallbackCheck.grid.setColumnWidth(0, 210)); await settle();
  assert.equal((await events()).length, 1);
  await clear();
  await page.evaluate(() => {
    const {grid} = window.resizeCallbackCheck;
    grid.setColumnWidth(0, 240); grid.setEnabled(false); grid.setColumnWidth(0, 250); grid.setEnabled(true);
  });
  await settle(); assert.deepEqual(await events(), []);
  assert.equal(await page.evaluate(() => window.resizeCallbackCheck.grid.getColumnDefinition(0).width), 250);
  await page.evaluate(() => { window.resizeCallbackCheck.grid.setColumnWidth(0, 260); window.resizeCallbackCheck.grid.destroy(); });
  await settle(); assert.deepEqual(await events(), []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), apiFrameBatching: true, widthsAfterDOM: true,
    pointerCommitOnly: true, pointerCancel: true, equalWidthNotification: true, disableAndDestroyCancel: true, pageErrors: errors}, null, 2));
} finally { await browser.close(); }
