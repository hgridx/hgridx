import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium, firefox, webkit} from 'playwright';
import {createServer} from 'vite';

const engine = process.env.HGRID_BROWSER ?? 'chromium';
const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)), logLevel: 'error',
  optimizeDeps: {noDiscovery: true, entries: []}, server: {host: '127.0.0.1', port: 0, watch: null}});
let browser;
const results = [], errors = [];
try {
  await server.listen();
  browser = await {chromium, firefox, webkit}[engine].launch({headless: true,
    ...(engine === 'chromium' ? {channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'} : {})});
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(e.message.replace(/verifyfix2 style \d+/, 'verifyfix2 style')));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__verifyfix2', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><body>'}));
  await page.goto(`${base}/__verifyfix2`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    window.failureSerial = 0;
    window.make = (count, mountFailure = false) => {
      window.f?.grid.destroy(); document.body.replaceChildren(); window.armed = mountFailure;
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:602px;height:300px'; document.body.append(wrapper);
      const store = new HGridXStore(Array.from({length: count}, (_, id) => ({id, value: id})));
      const grid = new HGridX([{bind: 'id', width: 180, backgroundColor: () => { if (armed) throw Error(`verifyfix2 style ${++failureSerial}`); return 'white'; }},
        {bind: 'value', width: 800}], store, {rowHeight: 24});
      const events = [];
      grid.on('verticalScroll', e => events.push(['v', e.scrollTop]));
      grid.on('horizontalScroll', e => events.push(['h', e.scrollLeft]));
      window.f = {grid, store, wrapper, events};
      try { grid.mount(wrapper); } catch (e) { if (!mountFailure) throw e; }
      f.viewport = wrapper.querySelector('.hgx__viewport');
    };
    window.verify = () => {
      const rows = [...f.wrapper.querySelectorAll('.hgx__data-row')];
      const top = f.wrapper.querySelector('.hgx__head').getBoundingClientRect().bottom;
      const bottom = f.viewport.getBoundingClientRect().top + f.viewport.clientTop + f.viewport.clientHeight;
      if (!rows.length || rows[0].getBoundingClientRect().top > top + 1 || rows.at(-1).getBoundingClientRect().bottom < bottom - 1) throw Error('viewport gap');
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].children[0].textContent !== String(f.store.getValue(Number(rows[i].dataset.rowIndex), 'id') ?? '')) throw Error('stale row');
        if (i && (Number(rows[i].dataset.rowIndex) !== Number(rows[i - 1].dataset.rowIndex) + 1 ||
          Math.abs(rows[i].getBoundingClientRect().top - rows[i - 1].getBoundingClientRect().bottom) > 1)) throw Error('row gap');
      }
      return rows.filter(r => r.getBoundingClientRect().bottom > top + 0.5 && r.getBoundingClientRect().top < bottom - 0.5).map(r => Number(r.dataset.rowIndex));
    };
  });
  const frames = n => page.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, n);
  const run = async (name, fn) => {
    errors.length = 0;
    try { await fn(); assert.deepEqual(errors, []); results.push({name, status: 'passed'}); console.log(`PASS ${name}`); }
    catch (e) { results.push({name, status: 'failed', error: String(e)}); console.error(`FAIL ${name}`, e); }
  };
  for (const count of [1000, 1_000_000]) {
    for (const start of [0, 2400]) await run(`return to last successful position ${count}/${start}`, async () => {
      await page.evaluate(({count, start}) => { make(count); f.viewport.scrollTop = start; }, {count, start}); await frames(5);
      const before = await page.evaluate(() => { f.events.length = 0; return verify(); });
      await page.evaluate(start => { armed = true; f.viewport.scrollTop = start + 500; }, start); await frames(5);
      assert.deepEqual(errors.splice(0), ['verifyfix2 style']);
      await page.evaluate(start => { armed = false; f.viewport.scrollTop = start; }, start); await frames(5);
      assert.deepEqual(await page.evaluate(() => verify()), before);
      assert.deepEqual(await page.evaluate(() => f.events), [], 'failed excursion returning to the last notified position emits no duplicate');
    });
    for (const recovery of ['redrawBody', 'redrawAll', 'value', 'resize']) await run(`non-scroll recovery ${count}/${recovery}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      await page.evaluate(() => { armed = true; f.viewport.scrollTop = 500; }); await frames(5);
      assert.deepEqual(errors.splice(0), ['verifyfix2 style']);
      await page.evaluate(recovery => {
        armed = false;
        if (recovery === 'value') f.store.setValue(0, 'value', -1);
        else if (recovery === 'resize') f.wrapper.style.height = '455px';
        else f.grid[recovery]();
      }, recovery); await frames(5); await page.evaluate(() => verify());
      await page.evaluate(() => { f.viewport.scrollTop = 0; }); await frames(5);
      assert.equal(await page.evaluate(() => verify()[0]), 0);
      await page.evaluate(() => { f.viewport.scrollTop = 700; f.viewport.scrollLeft = 40; }); await frames(5);
      const events = await page.evaluate(() => f.events);
      assert.deepEqual(events.slice(-2).map(e => e[0]), ['v', 'h']);
      const size = events.length; await frames(5); assert.equal(await page.evaluate(() => f.events.length), size);
    });
    const actions = count === 1000 ? ['width', 'column', 'load'] : ['width', 'column', 'sort', 'filter', 'insert', 'wheel'];
    for (const action of actions) await run(`single failure report ${count}/${action}`, async () => {
      await page.evaluate(count => { make(count); f.viewport.scrollTop = 2400; }, count); await frames(5);
      const thrown = await page.evaluate(action => {
        armed = true;
        try {
          if (action === 'width') f.grid.setColumnWidth(0, 200);
          if (action === 'column') f.grid.updateColumnDefinition(0, {width: 200});
          if (action === 'load') f.store.loadData(Array.from({length: 1000}, (_, id) => ({id, value: id})));
          if (action === 'sort') f.store.setSort([{bind: 'id', direction: 'desc'}]);
          if (action === 'filter') f.store.filterData(row => row.id < 900_000);
          if (action === 'insert') f.store.insertRow(1);
          if (action === 'wheel') f.viewport.dispatchEvent(new WheelEvent('wheel', {deltaY: 120, cancelable: true}));
        } catch (e) { return e.message; }
        return null;
      }, action); await frames(60);
      assert.equal(Number(thrown !== null) + errors.length, 1); errors.splice(0);
      await page.evaluate(() => { armed = false; f.grid.redrawAll(); verify(); }); await frames(5);
    });
    for (const mountFailure of [false, true]) await run(`mount recovery ${count}/${mountFailure}`, async () => {
      await page.evaluate(({count, mountFailure}) => make(count, mountFailure), {count, mountFailure}); await frames(5);
      errors.splice(0);
      await page.evaluate(() => { armed = true; f.viewport.scrollTop = 500; }); await frames(5);
      assert.deepEqual(errors.splice(0), ['verifyfix2 style']);
      await page.evaluate(() => { armed = false; f.viewport.scrollTop = 0; f.grid.redrawAll(); }); await frames(5);
      assert.equal(await page.evaluate(() => f.viewport.scrollTop), 0);
      assert.equal(await page.evaluate(() => verify()[0]), 0);
    });
    await run(`new scroll and wrapper resize retry a persistent failure ${count}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      const initial = await page.evaluate(() => { armed = true; f.viewport.scrollTop = 500; return failureSerial; });
      await frames(60); assert.deepEqual(errors.splice(0), ['verifyfix2 style']);
      assert.equal(await page.evaluate(() => failureSerial), initial + 1);
      await page.evaluate(() => { f.viewport.scrollTop = 1000; }); await frames(60);
      assert.deepEqual(errors.splice(0), ['verifyfix2 style']);
      assert.equal(await page.evaluate(() => failureSerial), initial + 2);
      await page.evaluate(() => { f.wrapper.style.height = '455px'; }); await frames(60);
      assert.deepEqual(errors.splice(0), ['verifyfix2 style']);
      assert.equal(await page.evaluate(() => failureSerial), initial + 3);
      await page.evaluate(() => { armed = false; f.grid.redrawAll(); verify(); }); await frames(5);
    });
  }
  console.log(JSON.stringify({pass: results.every(r => r.status === 'passed'), engine, results}));
  assert.ok(results.every(r => r.status === 'passed'), 'VerifyFix2 regressions failed');
} finally { await browser?.close(); await server.close(); }
