import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)),
  logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []},
  server: {host: '127.0.0.1', port: 0, strictPort: false, watch: null}});
let browser;
try {
  await server.listen();
  const channel = process.env.HGRID_BROWSER_CHANNEL ?? 'msedge';
  browser = await chromium.launch({headless: true, ...(channel ? {channel} : {})});
  const page = await browser.newPage({viewport: {width: 1000, height: 800}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__selection_reconciliation', route => route.fulfill({contentType: 'text/html',
    body: '<!doctype html><html><body style="margin:0"></body></html>'}));
  await page.goto(`${base}/__selection_reconciliation`);
  await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id})));
    const grid = new HGridX(Array.from({length: 3}, (_, col) => ({bind: 'id', text: `C${col}`, width: 120})), store);
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'width:600px;height:300px;margin-top:0.37px'; document.body.append(wrapper);
    grid.mount(wrapper); grid.selectRange(999, 0, 2, 0);
    const state = {grid, store, wrapper, reconciles: 0, enumerations: 0};
    window.selectionReconciliation = state;
    const model = grid.selectedCells;
    const originalReconcile = model.reconcile.bind(model);
    model.reconcile = (...args) => { state.reconciles++; return originalReconcile(...args); };
    state.restoreEnumeration = () => { delete grid.getSelectedCells; delete model.getSelectedCells; };
    const forbidden = () => { state.enumerations++; throw new Error('Unexpected selection enumeration'); };
    grid.getSelectedCells = forbidden; model.getSelectedCells = forbidden;
  });
  const settle = () => page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); });
  const state = () => page.evaluate(() => {
    const {grid, wrapper, reconciles, enumerations} = window.selectionReconciliation;
    const root = wrapper.querySelector('.hgx');
    return {count: grid.selectedCells.count, active: grid.activeCell, anchor: grid.selectionAnchor, reconciles, enumerations,
      selected: [...root.querySelectorAll('.hgx__cell--selected')].map(cell => [Number(cell.parentElement.dataset.rowIndex), Number(cell.dataset.columnIndex)]),
      aria: root.getAttribute('aria-activedescendant')};
  });
  await settle();
  const aligned = async () => {
    const top = await page.locator('.hgx').evaluate(element => element.getBoundingClientRect().top + window.scrollY);
    assert.ok(Math.abs(top - Math.round(top)) < 0.02, `Unaligned root ${top}`);
  };
  await aligned();
  await page.evaluate(() => {
    const fixture = window.selectionReconciliation;
    fixture.rowLookups = fixture.cellQueries = 0;
    const model = fixture.grid.selectedCells, original = model.getRowSelector.bind(model);
    model.getRowSelector = row => {
      fixture.rowLookups++;
      const selected = original(row);
      return col => { fixture.cellQueries++; return selected(col); };
    };
    model.contains = () => { throw new Error('Body must share its row lookup'); };
  });
  await page.locator('.hgx__viewport').evaluate(element => { element.scrollTop = 4800; });
  await page.waitForFunction(() => Number(document.querySelector('.hgx__data-row')?.dataset.rowIndex) > 100);
  const lookup = await page.evaluate(() => {
    const fixture = window.selectionReconciliation;
    const rows = fixture.wrapper.querySelectorAll('.hgx__data-row').length;
    delete fixture.grid.selectedCells.getRowSelector; delete fixture.grid.selectedCells.contains;
    return {rows, lookups: fixture.rowLookups, cellQueries: fixture.cellQueries};
  });
  assert.equal(lookup.lookups, lookup.rows);
  assert.equal(lookup.cellQueries, lookup.rows * 3);
  await aligned();
  await page.evaluate(() => {
    const {wrapper, store} = window.selectionReconciliation;
    wrapper.style.height = '400px'; store.setValue(200, 'id', 10000);
  });
  await settle();
  assert.equal((await state()).reconciles, 0);
  await aligned();
  assert.equal((await state()).count, 3000);
  await page.evaluate(() => window.selectionReconciliation.grid.redrawBody());
  assert.equal((await state()).reconciles, 1);
  await page.evaluate(() => {
    const {wrapper, grid} = window.selectionReconciliation;
    wrapper.style.marginTop = '12.37px'; grid.redrawBody();
  });
  await settle(); await aligned();
  await page.evaluate(() => window.selectionReconciliation.store.setSort([{bind: 'id', direction: 'desc'}]));
  assert.ok((await state()).reconciles > 1, 'same-count sort still reconciles');
  await page.evaluate(() => window.selectionReconciliation.store.filterData(row => row.id < 3));
  await settle();
  assert.equal((await state()).count, 9);
  assert.deepEqual((await state()).active, {row: 0, col: 0});
  assert.deepEqual((await state()).anchor, {row: 0, col: 0});
  assert.equal((await state()).selected.length, 9);
  await page.evaluate(() => window.selectionReconciliation.grid.setColumnWidth(0, 0));
  assert.deepEqual((await state()).active, {row: 2, col: 2});
  assert.deepEqual((await state()).anchor, {row: 0, col: 1});
  await page.evaluate(() => window.selectionReconciliation.grid.updateColumnDefinition(2, {noSelect: true}));
  assert.equal((await state()).count, 3);
  assert.deepEqual((await state()).active, {row: 2, col: 1});
  await page.evaluate(() => window.selectionReconciliation.grid.moveColumnRange({start: 1, count: 1}, 3));
  assert.equal((await state()).count, 0, 'selection stays at display indexes after reorder');
  assert.equal((await state()).active, null);
  assert.equal((await state()).anchor, null);
  assert.equal((await state()).aria, null);
  assert.equal((await state()).enumerations, 0);
  await page.evaluate(() => {
    const fixture = window.selectionReconciliation;
    fixture.store.loadData([{id: 7}, {id: 8}]);
    fixture.restoreEnumeration();
    fixture.events = [];
    fixture.grid.on('cellSelectionChange', event => fixture.events.push(event.selectedCells));
  });
  await settle();
  assert.equal((await state()).count, 0);
  await page.locator('.hgx').focus();
  await page.locator('.hgx').press('Control+a');
  assert.equal((await state()).selected.length, 2);
  await page.locator('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="2"]').click({modifiers: ['Control']});
  assert.deepEqual((await state()).selected, [[0, 2]]);
  const selection = await page.evaluate(() => {
    const {grid, events} = window.selectionReconciliation;
    return {api: grid.getSelectedCells(), event: events.at(-1)};
  });
  assert.deepEqual(selection, {api: [[0, 2]], event: [[0, 2]]});
  await page.evaluate(() => {
    const fixture = window.selectionReconciliation;
    fixture.store.loadData(Array.from({length: 8}, (_, id) => ({id})));
    fixture.grid.resetColumnDefinitions();
    fixture.events.length = 0;
    fixture.grid.selectRange(0, 5, 0, 0);
  });
  const click = col => page.locator(`.hgx__data-row[data-row-index="2"] .hgx__cell[data-column-index="${col}"]`).click({modifiers: ['Control']});
  await click(2);
  const overlap = await page.evaluate(() => {
    const {grid, events} = window.selectionReconciliation;
    return {bands: grid.selectedCells.getBands(), api: grid.getSelectedCells(), event: events.at(-1)};
  });
  assert.deepEqual(overlap.bands, [
    {r0: 0, r1: 1, cols: [[0, 0]]},
    {r0: 2, r1: 2, cols: [[0, 0], [2, 2]]},
    {r0: 3, r1: 5, cols: [[0, 0]]}
  ]);
  assert.deepEqual(overlap.api, [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [2, 2]]);
  assert.deepEqual(overlap.event, overlap.api);
  await click(1); await click(2); await click(2);
  assert.deepEqual(await page.evaluate(() => window.selectionReconciliation.grid.getSelectedCells()),
    [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [2, 1], [2, 2]]);
  await page.evaluate(() => {
    const {grid, store} = window.selectionReconciliation;
    grid.updateColumnDefinition(2, {noSelect: true});
    store.filterData(row => row.id < 3);
  });
  await settle();
  assert.equal((await state()).count, 4);
  assert.deepEqual((await state()).active, {row: 2, col: 1});
  assert.deepEqual((await state()).anchor, {row: 0, col: 0});
  assert.deepEqual((await state()).selected, [[0, 0], [1, 0], [2, 0], [2, 1]]);
  await page.evaluate(() => {
    const {grid, store, wrapper} = window.selectionReconciliation;
    store.loadData(Array.from({length: 1000}, (_, id) => ({id})));
    grid.updateColumnDefinition(0, {color: () => { wrapper.querySelector('.hgx__body').getBoundingClientRect(); return 'red'; }});
    const viewport = wrapper.querySelector('.hgx__viewport');
    viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight;
  });
  await settle();
  await page.evaluate(() => window.selectionReconciliation.grid.redrawBody());
  await settle(); await aligned();
  const bottom = await page.locator('.hgx__viewport').evaluate(element => ({top: element.scrollTop, max: element.scrollHeight - element.clientHeight}));
  assert.ok(Math.abs(bottom.top - bottom.max) < 1, 'layout-reading style callbacks preserve the bottom offset');
  await page.evaluate(() => window.selectionReconciliation.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), noEnumeration: true, viewportReconcileSkipped: true,
    sameCountSort: true, filterAndEndpoints: true, hiddenAndNoSelect: true, reorder: true, reload: true,
    selectAllExitAndCallback: true, normalizedOverlap: true, toggleOrderAndCallback: true, rowLookupReuse: lookup, pageErrors: errors}));
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
