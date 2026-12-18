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
    wrapper.id = 'boundary-check';
    wrapper.style.cssText = 'width: 300px; height: 300px;';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
    const grid = new HGridX(Array.from({length: 7}, (_, index) => ({bind: 'id', width: [2, 6].includes(index) ? 0 : 100,
      noSelect: [0, 4].includes(index)})), store);
    grid.mount(wrapper);
    window.boundaryCheck = {grid, store, events: []};
    grid.on('cellSelectionChange', event => window.boundaryCheck.events.push({row: event.row, col: event.col,
      position: store.getRowPosition(), selected: event.selectedCells,
      connected: event.element?.isConnected, active: event.element?.classList.contains('hgx__cell--active')}));
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const root = page.locator('#boundary-check .hgx');
  let checked = 0;
  for (const modifier of ['Control', 'Meta']) {
    for (const scenario of [
      {key: 'ArrowUp', row: 0, col: 3, count: 4},
      {key: 'ArrowDown', row: 99, col: 3, count: 97},
      {key: 'ArrowLeft', row: 3, col: 1, count: 2},
      {key: 'ArrowRight', row: 3, col: 5, count: 2}
    ]) {
      for (const shift of [false, true]) {
        await page.evaluate(() => {
          window.boundaryCheck.grid.selectCell(3, 3);
          window.boundaryCheck.events.length = 0;
        });
        await root.focus();
        await page.keyboard.press(`${modifier}+${shift ? 'Shift+' : ''}${scenario.key}`);
        const events = await page.evaluate(() => window.boundaryCheck.events);
        assert.equal(events.length, 1);
        const event = events[0];
        assert.equal(event.row, scenario.row);
        assert.equal(event.col, scenario.col);
        assert.equal(event.position, scenario.row);
        assert.equal(event.connected, true);
        assert.equal(event.active, true);
        assert.equal(event.selected.length, shift ? scenario.count : 1);
        assert.ok(event.selected.every(([, col]) => [1, 3, 5].includes(col)));
        checked++;
      }
    }
  }
  await page.evaluate(() => window.boundaryCheck.grid.selectCell(3, 3));
  await page.keyboard.press('ArrowDown');
  assert.deepEqual(await page.evaluate(() => window.boundaryCheck.grid.getSelectedCells()), [[4, 3]]);
  await page.locator('#boundary-check .hgx__header-option').first().click();
  await page.locator('#boundary-check [data-action="filter"]').click();
  const search = page.locator('#boundary-check .hgx__filter-search');
  await search.fill('123');
  const before = await page.evaluate(() => window.boundaryCheck.events.length);
  await search.press('Control+ArrowLeft');
  await search.press('Meta+ArrowRight');
  assert.equal(await page.evaluate(() => window.boundaryCheck.events.length), before);
  await page.evaluate(() => window.boundaryCheck.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), modifierAndShiftCases: checked,
    virtualTargetsRenderedBeforeCallback: true, hiddenAndNoSelectSkipped: true, ordinaryArrowAndInputBoundary: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}
