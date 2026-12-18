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
  for (const mode of ['first-fixed', 'prefix-with-hidden']) {
    await page.evaluate(async ({moduleUrl, mode}) => {
      const {HGridX, HGridXStore} = await import(moduleUrl);
      const wrapper = document.createElement('div');
      wrapper.id = 'fixed-reveal-check';
      wrapper.style.cssText = 'width: 300px; height: 300px;';
      document.body.prepend(wrapper);
      const widths = mode === 'first-fixed' ? [100, 100, 0, 100, 100, 200] : [60, 0, 40, 100, 100, 300];
      const boundary = mode === 'first-fixed' ? 0 : 2;
      const grid = new HGridX(widths.map((width, index) => ({bind: 'value', text: String(index), width, fixed: index === boundary})),
        new HGridXStore([{value: 'sample'}]));
      grid.mount(wrapper);
      window.fixedRevealCheck = {grid, wrapper, boundary};
    }, {mode, moduleUrl: '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/')});
    const cell = index => page.locator(`#fixed-reveal-check .hgx__cell[data-column-index="${index}"]`);
    const scroll = () => page.locator('#fixed-reveal-check .hgx__viewport').evaluate(element => element.scrollLeft);
    await page.evaluate(() => window.fixedRevealCheck.grid.setHorizontalScrollPosition(150));
    await cell(0).click();
    assert.equal(await scroll(), 150, 'fixed cell click preserves horizontal offset');
    await page.keyboard.press('ArrowRight');
    const target = mode === 'first-fixed' ? 1 : 2;
    assert.deepEqual(await page.evaluate(() => window.fixedRevealCheck.grid.getSelectedCells()), [[0, target]]);
    if (mode === 'prefix-with-hidden') await page.keyboard.press('ArrowRight');
    assert.equal(await scroll(), 0);
    const visibleTarget = mode === 'first-fixed' ? 1 : 3;
    const geometry = await cell(visibleTarget).evaluate(element => {
      const fixed = [...element.closest('.hgx__body').querySelectorAll('.hgx__cell--fixed')];
      return {left: element.getBoundingClientRect().left, fixedRight: Math.max(...fixed.map(cell => cell.getBoundingClientRect().right))};
    });
    assert.ok(geometry.left >= geometry.fixedRight - 1, 'keyboard target clears fixed region');
    if (mode === 'first-fixed') {
      await page.evaluate(() => window.fixedRevealCheck.grid.setHorizontalScrollPosition(150));
      await cell(3).click({position: {x: 90, y: 10}});
      assert.equal(await scroll(), 100, 'partial cell click reveals left edge beyond fixed region');
      assert.deepEqual(await page.evaluate(() => window.fixedRevealCheck.grid.getSelectedCells()), [[0, 3]]);
    }
    await page.evaluate(() => window.fixedRevealCheck.grid.ensureCellVisible(0, 4));
    const fitting = await cell(4).evaluate(element => {
      const viewport = element.closest('.hgx__viewport');
      return {right: element.getBoundingClientRect().right,
        viewportRight: viewport.getBoundingClientRect().left + viewport.clientWidth};
    });
    assert.ok(fitting.right <= fitting.viewportRight + 1, 'fitting column fully clears right edge');
    await page.evaluate(() => window.fixedRevealCheck.grid.ensureCellVisible(0, 5));
    const lastGeometry = await cell(5).evaluate(element => {
      const viewport = element.closest('.hgx__viewport');
      const fixed = [...element.closest('.hgx__body').querySelectorAll('.hgx__cell--fixed')];
      return {left: element.getBoundingClientRect().left, right: element.getBoundingClientRect().right,
        fixedRight: Math.max(...fixed.map(cell => cell.getBoundingClientRect().right)),
        viewportRight: viewport.getBoundingClientRect().left + viewport.clientWidth};
    });
    assert.ok(lastGeometry.left >= lastGeometry.fixedRight - 1);
    if (lastGeometry.right - lastGeometry.left <= lastGeometry.viewportRight - lastGeometry.fixedRight) {
      assert.ok(lastGeometry.right <= lastGeometry.viewportRight + 1, JSON.stringify(lastGeometry));
    } else {
      assert.ok(lastGeometry.right >= lastGeometry.viewportRight - 1, 'oversized column covers available viewport');
    }
    results.push({mode, fixedClickPreservedScroll: true, keyboardReveal: true, lastColumnReveal: true});
    await page.evaluate(() => { window.fixedRevealCheck.grid.destroy(); window.fixedRevealCheck.wrapper.remove(); });
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), results, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
