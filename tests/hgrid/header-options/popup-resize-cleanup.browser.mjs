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
  const results = [];
  for (const ending of ['pointerup', 'pointercancel', 'close', 'destroy']) {
    await page.evaluate(async moduleUrl => {
      const {HGridX, HGridXStore} = await import(moduleUrl);
      const wrapper = document.createElement('div');
      wrapper.id = 'resize-check';
      wrapper.style.cssText = 'width: 600px; height: 420px;';
      document.body.prepend(wrapper);
      const grid = new HGridX([{bind: 'name', text: 'Name', width: 200}], new HGridXStore([{name: 'Ada'}]));
      grid.mount(wrapper);
      window.resizeCheck = {grid, wrapper};
      const add = document.addEventListener.bind(document);
      const remove = document.removeEventListener.bind(document);
      const listeners = new Map();
      document.addEventListener = (type, listener, options) => {
        if (['pointermove', 'pointerup', 'pointercancel'].includes(type)) {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type).add(listener);
        }
        return add(type, listener, options);
      };
      document.removeEventListener = (type, listener, options) => {
        listeners.get(type)?.delete(listener);
        return remove(type, listener, options);
      };
      Object.assign(window.resizeCheck, {listeners, add, remove});
    }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
    await page.locator('#resize-check .hgx__header-option').click();
    await page.locator('#resize-check [data-action="filter"]').click();
    const popup = page.locator('#resize-check .hgx__filter-popup');
    const handle = await page.locator('#resize-check .hgx__filter-popup-resizer').boundingBox();
    assert.ok(handle);
    const start = await popup.boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2 + 40, handle.y + handle.height / 2 + 30);
    const resized = await popup.boundingBox();
    assert.ok(resized.width > start.width && resized.height > start.height);
    await page.evaluate(() => { window.resizeCheck.popup = document.querySelector('#resize-check .hgx__filter-popup'); });
    if (ending === 'pointerup') await page.mouse.up();
    else if (ending === 'pointercancel') await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointercancel', {bubbles: true})));
    else if (ending === 'close') await page.keyboard.press('Escape');
    else await page.evaluate(() => { window.resizeCheck.grid.destroy(); window.resizeCheck.grid.destroy(); });
    const before = await page.evaluate(() => [window.resizeCheck.popup.style.width, window.resizeCheck.popup.style.height]);
    await page.mouse.move(800, 600);
    await page.mouse.up();
    const result = await page.evaluate(() => ({
      size: [window.resizeCheck.popup.style.width, window.resizeCheck.popup.style.height],
      remaining: [...window.resizeCheck.listeners.values()].reduce((count, set) => count + set.size, 0)
    }));
    assert.deepEqual(result.size, before);
    assert.equal(result.remaining, 0);
    results.push({ending, resized: true, remainingListeners: result.remaining, unchangedAfterMove: true});
    await page.evaluate(() => {
      const {grid, wrapper, add, remove} = window.resizeCheck;
      grid.destroy();
      wrapper.remove();
      document.addEventListener = add;
      document.removeEventListener = remove;
    });
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), results, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
