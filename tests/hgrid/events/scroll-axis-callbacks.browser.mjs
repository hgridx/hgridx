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
    wrapper.id = 'scroll-callback-check'; wrapper.style.cssText = 'width: 300px; height: 300px;';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id})));
    const grid = new HGridX([{bind: 'id', width: 100, fixed: true}, {bind: 'id', width: 700}], store, {overscanRows: 0});
    grid.mount(wrapper);
    const state = window.scrollCallbackCheck = {grid, store, wrapper, events: [], first: wrapper.querySelector('.hgx__data-row')};
    for (const type of ['verticalScroll', 'horizontalScroll']) grid.on(type, event => state.events.push({type, hasMoveType: Object.hasOwn(event, "moveType"),
      top: event.scrollTop, left: event.scrollLeft, firstRow: Number(wrapper.querySelector('.hgx__data-row')?.dataset.rowIndex)}));
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  const events = () => page.evaluate(() => window.scrollCallbackCheck.events);
  const clear = () => page.evaluate(() => { window.scrollCallbackCheck.events.length = 0; });
  const viewport = page.locator('#scroll-callback-check .hgx__viewport');
  await settle(); await clear();
  await viewport.evaluate(element => element.scrollLeft = 40); await settle();
  assert.deepEqual(await events(), [{type: 'horizontalScroll', hasMoveType: false, top: 0, left: 40, firstRow: 0}]);
  assert.equal(await page.evaluate(() => window.scrollCallbackCheck.first === window.scrollCallbackCheck.wrapper.querySelector('.hgx__data-row')), true);
  await clear();
  await viewport.evaluate(element => element.scrollTop = 50); await settle();
  assert.deepEqual(await events(), [{type: 'verticalScroll', hasMoveType: false, top: 50, left: 40, firstRow: 2}]);
  await clear();
  await viewport.evaluate(element => {
    element.scrollTop = 80; element.scrollLeft = 70; element.dispatchEvent(new Event('scroll'));
    element.scrollTop = 100; element.scrollLeft = 90; element.dispatchEvent(new Event('scroll'));
  });
  await settle();
  assert.deepEqual(await events(), [
    {type: 'verticalScroll', hasMoveType: false, top: 100, left: 90, firstRow: 4},
    {type: 'horizontalScroll', hasMoveType: false, top: 100, left: 90, firstRow: 4}
  ]);
  await clear();
  await viewport.evaluate(element => {
    element.scrollLeft = 110; element.dispatchEvent(new Event('scroll'));
    element.scrollLeft = 90; element.dispatchEvent(new Event('scroll'));
  });
  await settle(); assert.deepEqual(await events(), []);
  await page.evaluate(() => window.scrollCallbackCheck.grid.setHorizontalScrollPosition(120));
  await settle(); assert.equal((await events())[0].type, 'horizontalScroll');
  assert.equal((await events()).length, 1);
  await clear();
  await page.evaluate(() => window.scrollCallbackCheck.grid.ensureCellVisible(40, 0));
  await settle(); assert.equal((await events())[0].type, 'verticalScroll');
  assert.equal((await events()).length, 1);
  await clear();
  await page.evaluate(() => window.scrollCallbackCheck.grid.setEnabled(false));
  await viewport.evaluate(element => { element.scrollTop = 700; element.scrollLeft = 150; });
  await settle(); assert.deepEqual(await events(), []);
  await page.evaluate(() => window.scrollCallbackCheck.grid.setEnabled(true));
  await settle(); assert.deepEqual(await events(), []);
  await viewport.evaluate(element => element.scrollLeft = 160); await settle();
  assert.equal((await events()).length, 1); assert.equal((await events())[0].type, 'horizontalScroll');
  await clear();
  await page.evaluate(() => window.scrollCallbackCheck.store.loadData([{id: 0}]));
  await settle(); assert.deepEqual(await events(), []);
  await viewport.evaluate(element => { element.scrollLeft = 170; element.dispatchEvent(new Event('scroll')); });
  await page.evaluate(() => window.scrollCallbackCheck.grid.destroy());
  await settle();
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), independentAxes: true, mixedLatestFrame: true,
    noMovementIgnored: true, horizontalDOMRetained: true, apiScrolls: true, disabledAndLoadNoReplay: true, pageErrors: errors}, null, 2));
} finally { await browser.close(); }
