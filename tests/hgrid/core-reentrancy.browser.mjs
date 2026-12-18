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
  const pageErrors = [], failures = [], results = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__core_reentrancy', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><html><body></body></html>'}));
  await page.goto(`${base}/__core_reentrancy`);
  await page.addStyleTag({url: `${base}/src/HGridX.css`});
  for (const mode of ['bind', 'value', 'deleteAll', 'deleteRow', 'load', 'emptyLoad', 'hide', 'destroy', 'disable', 'noSelect', 'doubleClick']) {
    await page.evaluate(async mode => {
      window.fixture?.grid.destroy(); document.body.replaceChildren();
      const {HGridX, HGridXStore} = await import('/src/index.ts');
      const store = new HGridXStore([{a: 'old', b: 'new'}, {a: 'two', b: 'second'}]);
      const grid = new HGridX([{bind: 'a', text: 'A', width: 150, noSelect: mode === 'noSelect'}], store);
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
      grid.mount(wrapper);
      const log = [], errors = [];
      let originalEvent;
      for (const type of ['click', 'dblclick']) wrapper.addEventListener(type, event => { originalEvent = event; }, true);
      grid.on('error', event => errors.push(String(event.error)));
      let selected = false;
      grid.on('cellSelectionChange', event => {
        log.push({type: event.type, originalType: event.originalEvent?.type, sameOriginalEvent: event.originalEvent === originalEvent});
        if (selected) return;
        selected = true;
        if (mode === 'bind') grid.updateColumnDefinition(0, {bind: 'b'});
        if (mode === 'value') store.setValue(0, 'a', 'changed');
        if (mode === 'deleteAll') store.deleteAll();
        if (mode === 'deleteRow') store.deleteRow(0);
        if (mode === 'load') store.loadData([{a: 'loaded', b: 'replacement'}]);
        if (mode === 'emptyLoad') store.loadData([]);
        if (mode === 'hide') grid.updateColumnDefinition(0, {width: 0});
        if (mode === 'destroy') grid.destroy();
        if (mode === 'disable') grid.setEnabled(false);
      });
      for (const type of ['cellClick', 'cellDblClick']) grid.on(type, event => log.push({
        type, bind: event.bind, value: event.value, text: event.element.textContent,
        connected: event.element.isConnected, row: event.row, col: event.col,
        originalType: event.originalEvent?.type,
        sameOriginalEvent: event.originalEvent === originalEvent,
        sameElement: event.element === wrapper.querySelector('.hgx__data-row .hgx__cell')
      }));
      window.fixture = {grid, store, wrapper, log, errors};
    }, mode);
    const cell = page.locator('.hgx__data-row .hgx__cell').first();
    if (mode === 'doubleClick') await cell.dblclick(); else await cell.click();
    const result = await page.evaluate(() => ({log: window.fixture.log, errors: window.fixture.errors}));
    try {
      assert.deepEqual(result.errors, []);
      const suppressed = ['deleteAll', 'emptyLoad', 'hide', 'destroy', 'disable'].includes(mode);
      const types = mode === 'doubleClick' ? ['cellSelectionChange', 'cellClick', 'cellSelectionChange', 'cellClick', 'cellDblClick']
        : mode === 'noSelect' ? ['cellClick'] : suppressed ? ['cellSelectionChange'] : ['cellSelectionChange', 'cellClick'];
      assert.deepEqual(result.log.map(event => event.type), types);
      for (const event of result.log) assert.equal(event.sameOriginalEvent, true);
      for (const event of result.log.filter(event => event.type !== 'cellSelectionChange')) {
        assert.equal(event.bind, mode === 'bind' ? 'b' : 'a');
        const value = {bind: 'new', value: 'changed', deleteRow: 'two', load: 'loaded'}[mode] ?? 'old';
        assert.equal(event.value, value);
        assert.equal(event.text, value);
        assert.equal(event.connected, true); assert.equal(event.sameElement, true);
        assert.equal(event.row, 0); assert.equal(event.col, 0);
        assert.equal(event.originalType, event.type === 'cellDblClick' ? 'dblclick' : 'click');
      }
      results.push(mode);
    } catch (error) { failures.push(`${mode}: ${error.message}`); }
  }
  await page.evaluate(() => window.fixture.grid.destroy());
  for (const api of ['resetHeaderOption', 'resetColumnDefinitions', 'updateColumnDefinition']) {
    const result = await page.evaluate(async api => {
      document.body.replaceChildren();
      const {HGridX, HGridXStore} = await import('/src/index.ts');
      const store = new HGridXStore([{a: 'old', b: 'new'}, {a: 'two', b: 'second'}]);
      const a = new HGridX([{bind: 'a', width: 150}], store);
      const b = new HGridX([{bind: 'a', width: 150}], store);
      const wrappers = [a, b].map(grid => {
        const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
        grid.mount(wrapper); return wrapper;
      });
      const settle = async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); };
      a.destroy(); a.destroy();
      store.filterData(row => row.a === 'old'); store.setSort([{bind: 'a', direction: 'desc'}]); await settle();
      const before = {data: store.getData(), sort: store.getSort(), filtered: store.isFiltered(), html: wrappers[1].innerHTML};
      let notifications = 0, callbacks = 0;
      const off = store.subscribe(() => notifications++);
      for (const type of ['headerRender', 'cellSelectionChange', 'filterRow']) {
        a.on(type, () => callbacks++); b.on(type, () => callbacks++);
      }
      if (api === 'updateColumnDefinition') a[api](0, {bind: 'b'}); else a[api]();
      await settle();
      const after = {data: store.getData(), sort: store.getSort(), filtered: store.isFiltered(), html: wrappers[1].innerHTML};
      let mountRejected = false;
      try { a.mount(wrappers[0]); } catch { mountRejected = true; }
      off(); b.destroy();
      // The same APIs must still work before mount and on a live Grid.
      const live = new HGridX([{bind: 'a', width: 150}], store);
      const counts = [];
      for (const mounted of [false, true]) {
        if (mounted) live.mount(wrappers[0]);
        store.filterData(row => row.a === 'old'); store.setSort([{bind: 'a', direction: 'desc'}]);
        if (api === 'updateColumnDefinition') live[api](0, {bind: mounted ? 'a' : 'b'}); else live[api]();
        counts.push({count: store.getRowCount(), sorted: store.isSorted()});
      }
      live.destroy();
      return {before, after, notifications, callbacks, mountRejected, counts, total: store.getTotalRowCount(), wrappersEmpty: wrappers.every(wrapper => wrapper.children.length === 0)};
    }, api);
    try {
      assert.deepEqual(result.after, result.before, 'destroyed Grid must preserve Store and Grid B DOM');
      assert.equal(result.notifications, 0); assert.equal(result.callbacks, 0);
      assert.equal(result.mountRejected, true); assert.equal(result.total, 2);
      assert.equal(result.wrappersEmpty, true);
      assert.deepEqual(result.counts, Array.from({length: 2}, () => ({count: 2, sorted: api !== 'resetHeaderOption'})));
      results.push(api);
    } catch (error) { failures.push(`${api}: ${error.message}`); }
  }
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(failures, []);
  console.log(JSON.stringify({browser: browser.version(), channel, results, pageErrors}));
} finally { await browser?.close(); await server.close(); }
