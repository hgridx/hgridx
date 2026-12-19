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
    wrapper.id = 'inferred-sort-check';
    wrapper.style.cssText = 'width:600px;height:400px';
    document.body.prepend(wrapper);
    const store = new HGridXStore([{name: 'c'}, {name: 'a'}, {name: 'b'}]);
    const grid = new HGridX([{bind: 'name', text: 'Name'}], store);
    grid.mount(wrapper);
    const messages = [];
    grid.setToastMessageHandler(message => { messages.push(message.key); return false; });
    window.inferredSortCheck = {grid, store, messages, wrapper};
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const option = page.locator('#inferred-sort-check .hgx__header-option');
  const sort = async action => {
    await option.click();
    await page.locator(`#inferred-sort-check [data-action="${action}"]`).click();
  };
  const snapshot = () => page.evaluate(() => {
    const {store, wrapper, messages} = window.inferredSortCheck;
    return {values: [...store].map(row => row.name),
      rendered: [...wrapper.querySelectorAll('.hgx__cell')].map(cell => cell.textContent),
      sorted: store.isSorted(), info: store.getSort(), message: messages.at(-1)};
  });
  for (const action of ['sort-asc', 'sort-asc', 'sort-desc', 'sort-clear']) {
    await sort(action);
    const state = await snapshot();
    const values = action === 'sort-asc' ? ['a', 'b', 'c'] : action === 'sort-desc' ? ['c', 'b', 'a'] : ['c', 'a', 'b'];
    assert.deepEqual(state.values, values);
    assert.deepEqual(state.rendered, values);
    assert.equal(state.sorted, action !== 'sort-clear');
    assert.equal(state.message, action === 'sort-asc' ? 'sortAscApplied' : action === 'sort-desc' ? 'sortDescApplied' : 'sortCleared');
    assert.deepEqual(state.info, action === 'sort-clear' ? [] : [{bind: 'name', direction: action === 'sort-asc' ? 'asc' : 'desc'}]);
    assert.equal(await option.getAttribute('title'), action === 'sort-clear' ? 'Column options' : action === 'sort-asc' ? 'Sorted ASC' : 'Sorted DESC');
  }
  await page.evaluate(() => window.inferredSortCheck.store.loadData([
    {name: null}, {name: '11'}, {name: 10}, {name: undefined}, {name: 2}, {name: NaN}, {name: '2'}
  ]));
  for (const action of ['sort-asc', 'sort-desc']) {
    await sort(action);
    const state = await snapshot();
    const values = action === 'sort-asc' ? [2, 10, '11', '2'] : ['2', '11', 10, 2];
    assert.deepEqual(state.values, [...values, null, undefined, NaN]);
    assert.deepEqual(state.rendered, [...values.map(String), '', '', 'NaN']);
  }
  await page.evaluate(() => { window.inferredSortCheck.grid.destroy(); window.inferredSortCheck.wrapper.remove(); });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), headerSortAndClear: true,
    unchangedOrderToast: true, mixedTypeGroupsAndMissingLast: true, pageErrors: errors}, null, 2));
} finally { await browser.close(); }
