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
  const page = await browser.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__directional_overscan', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><html><body></body></html>'}));
  await page.goto(`${base}/__directional_overscan`);
  await page.addStyleTag({url: `${base}/src/HGridX.css`});
  const result = await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const {virtualRowRange, structuralHitTestRowRange} = await import('/src/virtualRowRange.ts');
    const check = (condition, message) => { if (!condition) throw Error(message); };
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); };
    const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:300px;margin-top:0.37px'; document.body.append(wrapper);
    const store = new HGridXStore(Array.from({length: 100000}, (_, id) => ({id, group: Math.floor(id / 5), checked: id % 2 === 0})));
    const grid = new HGridX([{bind: 'id', fixed: true, backgroundColor: ({row}) => row % 2 === 0 ? 'yellow' : ''},
      {bind: 'group', suppress: 1}, {bind: 'checked', displayType: 'checkbox'}], store);
    grid.mount(wrapper); grid.selectRange(100, 99999, 0, 2); await settle();
    const viewport = wrapper.querySelector('.hgx__viewport');
    let callbacks = 0; grid.on('verticalScroll', () => { callbacks++; });
    const snapshot = (before, after) => {
      const height = viewport.clientHeight - grid.headerHeight;
      const expected = virtualRowRange(store.getRowCount(), 24, height, viewport.scrollTop, before, after);
      const rows = [...wrapper.querySelectorAll('.hgx__data-row')];
      check(rows.length === expected.end - expected.start, 'row count/allocation');
      check(Number(rows[0].dataset.rowIndex) === expected.start && Number(rows.at(-1).dataset.rowIndex) + 1 === expected.end, 'directional range');
      const rect = viewport.getBoundingClientRect(), first = rows[0].getBoundingClientRect(), last = rows.at(-1).getBoundingClientRect();
      check(first.top <= rect.top + grid.headerHeight + 2 && last.bottom >= rect.bottom - 2, 'viewport gap');
      for (const [offset, row] of rows.entries()) {
        const index = Number(row.dataset.rowIndex);
        check(index === expected.start + offset && row.children[0].textContent === String(store.getValue(index, 'id')), 'content/order');
        check(row.children[2].firstElementChild.checked === store.getValue(index, 'checked'), 'checkbox');
        for (const cell of row.children) {
          const selected = index >= 100;
          check(cell.classList.contains('hgx__cell--selected') === selected && cell.getAttribute('aria-selected') === String(selected), 'selection/ARIA');
        }
      }
      const structural = structuralHitTestRowRange(store.getRowCount(), 24, wrapper.clientHeight - grid.headerHeight, viewport.scrollTop, 10);
      check(grid.structuralRange.start === structural.start && grid.structuralRange.end === structural.end, 'structural hit testing changed');
      return {start: expected.start, end: expected.end, count: rows.length, top: viewport.scrollTop, callbacks};
    };
    const scroll = (offset, before, after) => new Promise((resolve, reject) => {
      viewport.addEventListener('scroll', () => requestAnimationFrame(() => {
        try { resolve(snapshot(before, after)); } catch (error) { reject(error); }
      }), {once: true});
      viewport.scrollTop = offset;
    });
    const down = await scroll(4800, 2, 10);
    const up = await scroll(2400, 10, 2);
    await settle(); const restored = snapshot(10, 10);
    check(restored.callbacks === up.callbacks && restored.top === up.top && restored.count === up.count + 8, 'restore moved position/emitted event');
    await scroll(2424, 10, 10); await settle(); snapshot(10, 10);
    await scroll(7200, 2, 10);
    grid.ensureCellVisible(1000, 0); const apiTop = viewport.scrollTop; snapshot(10, 10);
    await settle(); snapshot(10, 10); check(viewport.scrollTop === apiTop, 'stale restore overrode API');
    await scroll(4800, 10, 2); store.setValue(200, 'id', -200); await settle(); snapshot(10, 10);
    await scroll(7200, 2, 10); grid.setEnabled(false); await settle(); grid.setEnabled(true); snapshot(10, 10);
    await scroll(2400, 10, 2); wrapper.style.display = 'none'; await settle();
    wrapper.style.display = ''; await settle(); snapshot(10, 10);
    await scroll(7200, 2, 10); wrapper.style.height = '350px'; await settle(); snapshot(10, 10);
    await scroll(2400, 10, 2); store.loadData([]); await settle();
    check(grid.renderedCellRows.size === 0 && grid.overscanRestoreFrame === null, 'empty/stale restore');
    store.loadData(Array.from({length: 1000}, (_, id) => ({id, group: id, checked: false}))); await settle();
    // Loaded state has no selection; check the final edge and cleanup directly.
    grid.ensureCellVisible(999, 0); await settle();
    check(wrapper.querySelector('.hgx__data-row:last-child').dataset.rowIndex === '999', 'last row');
    viewport.scrollTop = 2400; viewport.dispatchEvent(new Event('scroll')); await new Promise(requestAnimationFrame);
    grid.destroy(); await settle(); check(wrapper.children.length === 0 && grid.overscanRestoreFrame === null, 'destroy');
    return {down, up, restored, apiStoreResizeHidden: true, emptyEndDestroy: true, structuralRangeUnchanged: true};
  });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: browser.version(), ...result, pageErrors: errors}));
} finally { await browser?.close(); await server.close(); }
