import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)),
  logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []},
  server: {host: '127.0.0.1', port: 5199, strictPort: false, watch: null}});
let browser;
try {
  await server.listen();
  const channel = process.env.HGRID_BROWSER_CHANNEL ?? 'msedge';
  browser = await chromium.launch({headless: true, ...(channel ? {channel} : {})});
  const page = await browser.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__datastore_upgrade', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><html><body></body></html>'}));
  await page.goto(`${base}/__datastore_upgrade`);
  await page.addStyleTag({url: `${base}/src/HGridX.css`});
  const result = await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const check = (condition, message) => {if (!condition) throw Error(message);};
    const settle = async () => {for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);};
    const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
    const rows = Array.from({length: 100}, (_, id) => ({id, value: ['c', 'a', 'b', 10, 2][id % 5]}));
    const store = new HGridXStore(rows);
    const grid = new HGridX([{bind: 'id', text: 'ID'}, {bind: 'value', text: 'Value'}], store);
    grid.mount(wrapper);
    grid.selectCell(80, 0); grid.ensureCellVisible(80, 0); await settle();
    const viewport = wrapper.querySelector('.hgx__viewport');
    check(viewport.scrollTop > 0 && grid.getSelectedCells().length === 1, 'selection/scroll setup');
    store.setValue(1, 'id', 101);
    store.addRow();
    store.filterData(row => row.id !== 0);
    store.setSort([{bind: 'id', direction: 'desc'}]);
    await settle();
    let counts = 0, views = 0;
    const off = store.subscribe((_store, event) => {if (event.type === 'viewChanged') views++;});
    store.on("rowCountChange", () => counts++);
    store.deleteAll(); await settle();
    check(viewport.scrollTop === 0, 'deleteAll scroll reset');
    check(grid.getSelectedCells().length === 0 && store.getRowPosition() === -1, 'deleteAll selection reset');
    check(!!wrapper.querySelector('.hgx__empty-row'), 'empty rendering');
    check(store.getUpdatedDataObject().deletedData.length === 100, 'hidden original included');
    check(store.getUpdatedDataObject().deletedData[1].id === 1, 'original value instead of overlay');
    check(counts === 1 && views === 1, 'one count and view');
    off();
    store.reset(); await settle();
    check(store.getRowCount() === 100 && wrapper.querySelector('.hgx__data-row .hgx__cell').textContent === '0', 'reset original rendering');
    store.setSort([{bind: 'id', direction: 'desc'}]); await settle();
    const countBefore = counts;
    let batches = 0;
    const stopBatch = store.subscribe((_store, event) => {if (event.type === 'batchChanged') batches++;});
    store.batch(source => {
      check(source.getSourceIndex(0) === 99, 'source index follows sorted view');
      check(source.deleteRows([0, 2, 2, -1]) === 2, 'batch deletes entry indexes once');
      source.setValue(0, 'value', 'updated');
      check(source.getChangedColumns(0).join() === 'value', 'dirty column query');
    });
    await settle();
    check(batches === 1 && counts === countBefore + 1, 'batch and count notifications');
    check(store.getSourceIndex(0) === 98 && store.getTotalRowCount() === 98, 'remaining source index and count');
    check(store.getChangedIndexes().deleted.join() === '97,99', 'deleted indexes follow payload order');
    check(wrapper.querySelector('.hgx__data-row .hgx__cell').textContent === '98', 'batch deletion rendered');
    stopBatch(); store.reset(); await settle();
    grid.openHeaderOption();
    // The public option mode creates the trigger; use real DOM actions below.
    window.upgradeGrid = {grid, store};
    return {deleted: 100, scrollTop: viewport.scrollTop, restored: store.getRowCount()};
  });
  await page.locator('.hgx__header-option').nth(1).click();
  await page.locator('[data-action="filter"]').click();
  const values = await page.locator('.hgx__filter-popup input[type="checkbox"]').evaluateAll(inputs => inputs.map(input => input.dataset.value));
  assert.deepEqual(values, ['2', '10', 'a', 'b', 'c']);
  await page.evaluate(() => {
    const {grid, store} = window.upgradeGrid;
    grid.destroy();
    if (store.getRowCount() !== 100) throw Error('Grid destroy must preserve external Store');
    store.dispose(); store.loadData([{id: 1}]);
    if (store.getRowCount() !== 0) throw Error('Disposed Store must remain empty');
  });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({channel, ...result, filterValues: values, pageErrors: errors}));
} finally {
  await browser?.close();
  await server.close();
}
