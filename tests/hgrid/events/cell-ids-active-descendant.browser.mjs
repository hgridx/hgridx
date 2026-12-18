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
    window.ariaCheck = [];
    for (let index = 0; index < 2; index++) {
      const wrapper = document.createElement('div');
      wrapper.id = `aria-check-${index}`;
      wrapper.style.cssText = 'width: 400px; height: 250px;';
      document.body.prepend(wrapper);
      const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
      const grid = new HGridX([{bind: 'id'}], store, {overscanRows: 0});
      grid.mount(wrapper);
      window.ariaCheck.push({grid, store, wrapper, root: wrapper.querySelector('.hgx')});
    }
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  assert.equal(await page.locator('#aria-check-0 .hgx__cell[id], #aria-check-1 .hgx__cell[id]').count(), 0);
  const state = () => page.evaluate(() => window.ariaCheck.map(({root}) => {
    const id = root.getAttribute('aria-activedescendant');
    const element = id && document.getElementById(id);
    return {id, valid: !!element && root.contains(element), active: !!element && element.classList.contains('hgx__cell--active')};
  }));
  for (let index = 0; index < 2; index++) await page.locator(`#aria-check-${index} .hgx__cell`).first().click();
  const ids = await page.locator('#aria-check-0 .hgx__cell[id], #aria-check-1 .hgx__cell[id]').evaluateAll(cells => cells.map(cell => cell.id));
  assert.equal(ids.length, 2); assert.equal(new Set(ids).size, 2);
  const initial = await state();
  assert.notEqual(initial[0].id, initial[1].id);
  assert.ok(initial.every(item => item.valid && item.active));
  await page.evaluate(() => window.ariaCheck[1].grid.redrawAll());
  assert.equal((await state())[1].id, initial[1].id);
  await page.locator('#aria-check-1 .hgx__viewport').evaluate(element => element.scrollTop = 1200);
  await page.waitForFunction(() => Number(document.querySelector('#aria-check-1 .hgx__data-row')?.dataset.rowIndex) > 0);
  assert.equal((await state())[1].id, null);
  await page.locator('#aria-check-1 .hgx__viewport').evaluate(element => element.scrollTop = 0);
  await page.waitForFunction(() => document.querySelector('#aria-check-1 .hgx')?.hasAttribute('aria-activedescendant'));
  assert.equal((await state())[1].id, initial[1].id);
  await page.evaluate(() => window.ariaCheck[1].grid.selectCell(99, 0));
  assert.equal((await state())[1].id, null);
  await page.locator('#aria-check-1 .hgx').focus();
  await page.keyboard.press('ArrowUp');
  assert.equal((await state())[1].valid, true);
  assert.equal((await state())[1].active, true);
  await page.evaluate(() => { window.ariaCheck[1].wrapper.style.height = '0px'; window.ariaCheck[1].grid.redrawBody(); });
  assert.equal((await state())[1].id, null);
  await page.evaluate(() => { window.ariaCheck[1].wrapper.style.height = '250px'; window.ariaCheck[1].grid.redrawBody(); });
  assert.equal((await state())[1].valid, true);
  await page.evaluate(() => window.ariaCheck[1].store.loadData([{id: 10}]));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  assert.equal((await state())[1].id, null);
  await page.locator('#aria-check-1 .hgx__cell').click();
  await page.evaluate(() => window.ariaCheck[1].grid.destroy());
  assert.equal((await state())[1].id, null);
  assert.equal((await state())[0].valid, true);
  await page.evaluate(() => window.ariaCheck[0].grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), uniqueIds: true, correctGridLookup: true,
    virtualScrollClearAndRestore: true, offscreenKeyboardReveal: true, hiddenAndLoadCleanup: true,
    destroyIsolation: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
