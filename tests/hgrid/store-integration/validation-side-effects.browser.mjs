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
  const results = await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore} = await import(moduleUrl);
    const results = [];
    for (const outcome of ['allow', 'deny', 'throw']) {
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'width:600px;height:300px';
      document.body.prepend(wrapper);
      const store = new HGridXStore([{a: 1, b: 1}]);
      const grid = new HGridX([{bind: 'a'}, {bind: 'b'}], store);
      grid.mount(wrapper);
      const events = [], callbacks = [];
      store.subscribe((_store, event) => events.push(event.bind));
      store.on("valueChange", (_store, event) => callbacks.push(event.bind));
      store.on("beforeValueChange", current => {
        current.setValue(0, 'b', 99);
        if (outcome === 'throw') throw new Error('validation failure');
        return outcome === 'allow';
      });
      let thrown = null;
      try { store.setValue(0, 'a', 2); } catch (error) { thrown = error.message; }
      await new Promise(resolve => requestAnimationFrame(resolve));
      results.push({outcome, events, callbacks, thrown,
        values: [...wrapper.querySelectorAll('.hgx__cell')].map(cell => cell.textContent)});
      grid.destroy();
      wrapper.remove();
    }
    return results;
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  for (const result of results) {
    const allowed = result.outcome === 'allow';
    assert.deepEqual(result.values, [allowed ? '2' : '1', '99']);
    assert.deepEqual(result.events, allowed ? ['b', 'a'] : ['b']);
    assert.deepEqual(result.callbacks, allowed ? ['a'] : []);
    assert.equal(result.thrown, result.outcome === 'throw' ? 'validation failure' : null);
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), results, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
