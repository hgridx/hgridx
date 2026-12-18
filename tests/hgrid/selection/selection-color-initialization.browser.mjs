import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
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
    window.colorChecks = [];
    for (const [name, options] of [['default', {}], ['custom', {selectionBackgroundColor: '#123456', selectionTextColor: '#fedcba'}]]) {
      const wrapper = document.createElement('div');
      wrapper.id = `color-check-${name}`;
      wrapper.style.cssText = 'width: 400px; height: 160px; margin: 20px;';
      document.body.prepend(wrapper);
      const store = new HGridXStore([{name: 'Color sample'}]);
      const grid = new HGridX([{bind: 'name', width: 200}], store, {...options, rowHeight: 38});
      grid.mount(wrapper);
      window.colorChecks.push({name, grid, store});
    }
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const results = [];
  for (const stage of ['mount', 'redraw', 'reload']) {
    if (stage !== 'mount') await page.evaluate(stage => {
      for (const {grid, store} of window.colorChecks) {
        if (stage === 'redraw') grid.redrawAll();
        else { store.loadData([]); store.loadData([{name: 'Reloaded color sample'}]); }
      }
    }, stage);
    for (const name of ['default', 'custom']) {
      const cell = page.locator(`#color-check-${name} .hgx__cell`).first();
      await cell.click();
      const result = await cell.evaluate(element => {
        const css = getComputedStyle(element);
        return {selected: element.classList.contains('hgx__cell--selected'), background: css.backgroundColor, color: css.color,
          rowHeight: getComputedStyle(element.closest('.hgx')).getPropertyValue('--hgx-row-height').trim(),
          actualRowHeight: element.parentElement.getBoundingClientRect().height};
      });
      assert.equal(result.selected, true);
      assert.equal(result.background, name === 'custom' ? 'rgb(18, 52, 86)' : 'rgb(37, 99, 235)');
      assert.equal(result.color, name === 'custom' ? 'rgb(254, 220, 186)' : 'rgb(255, 255, 255)');
      assert.equal(result.rowHeight, '38px');
      assert.equal(result.actualRowHeight, 38);
      results.push({stage, name, ...result});
    }
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), results, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
