import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {configureBrowser, renameSnapshotApi} from './browser-regression-runner.mjs';
import {createServer} from 'vite';

const engine = process.env.HGRID_BROWSER ?? 'chromium';
const configuration = process.env.HGRID_BROWSER_BASE ? null : configureBrowser();
const root = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/');
const baseline = process.env.HGRID_HIDE_STORE_BASELINE;
const server = await createServer({configFile: false, root, logLevel: 'error',
  plugins: [{name: 'hidestore-baseline', enforce: 'pre', load(id) {
    if (baseline && id.replaceAll('\\', '/').split('?')[0] === `${root}src/HGridX.ts`) return renameSnapshotApi(readFileSync(baseline, 'utf8'));
  }}], optimizeDeps: {noDiscovery: true, entries: []}, server: {host: '127.0.0.1', port: 0, watch: null}});
let browser;
const results = [], errors = [];
try {
  await server.listen();
  browser = await chromium.launch({headless: true,
    ...(engine === 'chromium' ? {channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'} : {})});
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(e.message.replace(/hidestore style \d+/, 'hidestore style')));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__hidestore', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><body>'}));
  await page.goto(`${base}/__hidestore`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    window.failureSerial = 0;
    window.make = (count, mountFailure = false) => {
      window.f?.grid.destroy(); document.body.replaceChildren(); window.armed = mountFailure;
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:402px;height:300px'; document.body.append(wrapper);
      const store = new HGridXStore(Array.from({length: count}, (_, id) => ({id})));
      const grid = new HGridX([{bind: 'id', width: 180, backgroundColor: () => {
        if (armed) throw Error(`hidestore style ${++failureSerial}`); return 'white';
      }}, {bind: 'id', width: 800}], store, {rowHeight: 24});
      const events = [];
      grid.on('verticalScroll', e => events.push({axis: 'v', top: e.scrollTop, left: e.scrollLeft}));
      grid.on('horizontalScroll', e => events.push({axis: 'h', top: e.scrollTop, left: e.scrollLeft}));
      window.f = {grid, wrapper, store, events, mountError: null};
      try { grid.mount(wrapper); } catch (e) { if (!mountFailure) throw e; f.mountError = e.message; }
      f.viewport = wrapper.querySelector('.hgx__viewport');
    };
    window.verify = () => {
      const rows = [...f.wrapper.querySelectorAll('.hgx__data-row')];
      const head = f.wrapper.querySelector('.hgx__head');
      const top = head.getBoundingClientRect().bottom;
      const bottom = f.viewport.getBoundingClientRect().top + f.viewport.clientTop + f.viewport.clientHeight;
      if (!rows.length || rows[0].getBoundingClientRect().top > top + 1 || rows.at(-1).getBoundingClientRect().bottom < bottom - 1) throw Error('viewport gap');
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].children[0].textContent !== String(f.store.getValue(Number(rows[i].dataset.rowIndex), 'id') ?? '')) throw Error('stale row');
        if (i && (Number(rows[i].dataset.rowIndex) !== Number(rows[i - 1].dataset.rowIndex) + 1 ||
          Math.abs(rows[i].getBoundingClientRect().top - rows[i - 1].getBoundingClientRect().bottom) > 1)) throw Error('row gap');
      }
      return {visible: rows.filter(r => r.getBoundingClientRect().bottom > top + 0.5 && r.getBoundingClientRect().top < bottom - 0.5)
        .map(r => Number(r.dataset.rowIndex)), minWidth: head.style.minWidth};
    };
  });
  const frames = n => page.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, n);
  const run = async (name, fn) => {
    errors.length = 0;
    try { await fn(); assert.deepEqual(errors, []); results.push({name, status: 'passed'}); console.log(`PASS ${name}`); }
    catch (e) { results.push({name, status: 'failed', error: String(e)}); console.error(`FAIL ${name}`, e); }
  };
  for (const count of [1000, 1_000_000]) {
    for (const scenario of ['all', 'body', 'native', 'early']) await run(`hide/show ${count}/${scenario}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      await page.evaluate(() => { f.viewport.scrollTop = 2400; }); await frames(5);
      await page.evaluate(scenario => new Promise(resolve => setTimeout(() => {
        f.events.length = 0;
        if (scenario === 'native') f.viewport.scrollTop = 7200;
        if (scenario === 'early') f.viewport.scrollTop = 3000;
        f.wrapper.style.display = 'none';
        if (scenario === 'all' || scenario === 'early') f.grid.redrawAll();
        if (scenario === 'body') f.grid.redrawBody();
        requestAnimationFrame(() => { f.wrapper.style.display = ''; resolve(); });
      }, 0)), scenario); await frames(20);
      const actual = await page.evaluate(() => {
        const state = verify();
        const logical = f.grid.verticalOffset();
        return {...state, top: f.viewport.scrollTop, logical, width: f.viewport.clientWidth, events: f.events};
      });
      assert.equal(actual.minWidth, `${actual.width}px`);
      assert.equal(actual.visible[0], Math.floor(actual.logical / 24));
      assert.equal(actual.top, scenario === 'native' ? 7200 : scenario === 'early' ? 3000 : 2400);
      assert.equal(actual.events.length, scenario === 'native' || scenario === 'early' ? 1 : 0);
      await page.evaluate(() => { f.viewport.scrollTop = 4800; }); await frames(5);
      assert.equal(await page.evaluate(() => { verify(); return f.viewport.scrollTop; }), 4800);
    });
    await run(`persistent hidden and destroy ${count}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      await page.evaluate(() => {
        f.renders = 0; f.observations = 0;
        const render = f.grid.renderBodyNow.bind(f.grid);
        f.grid.renderBodyNow = (...args) => { f.renders++; return render(...args); };
        const observe = f.grid.resizeObserver.observe.bind(f.grid.resizeObserver);
        f.grid.resizeObserver.observe = (...args) => { f.observations++; return observe(...args); };
        f.wrapper.style.display = 'none'; f.grid.redrawBody();
      }); await frames(60);
      const stable = await page.evaluate(() => ({renders: f.renders, observations: f.observations}));
      await frames(10);
      assert.deepEqual(await page.evaluate(() => ({renders: f.renders, observations: f.observations})), stable);
      assert.equal(stable.observations, 1);
      await page.evaluate(() => {
        f.wrapper.style.display = ''; f.grid.redrawBody();
        f.wrapper.style.display = 'none'; f.grid.redrawBody(); f.grid.destroy();
        f.wrapper.style.display = '';
      }); await frames(10);
      assert.deepEqual(await page.evaluate(() => [f.wrapper.children.length, f.grid.resizeFrame, f.grid.scrollFrame, f.grid.renderFrame]), [0, null, null, null]);
    });
    for (const action of ['load', 'insert']) await run(`hidden Store target ${count}/${action}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      await page.evaluate(() => { f.viewport.scrollTop = 2400; }); await frames(5);
      await page.evaluate(action => {
        f.wrapper.style.display = 'none'; f.grid.redrawBody();
        if (action === 'load') f.store.loadData(Array.from({length: 1000}, (_, id) => ({id})));
        else f.store.insertRow(800);
      }, action); await frames(5);
      await page.evaluate(() => { f.wrapper.style.display = ''; }); await frames(5);
      assert.equal(await page.evaluate(() => verify().visible[0]), action === 'load' ? 0 : 800);
    });
    for (const action of ['load', 'sort', 'insert']) for (const order of ['alone', 'before', 'after']) {
      await run(`Store ${count}/${action}/${order}`, async () => {
        await page.evaluate(count => make(count), count); await frames(5);
        const start = action === 'insert' ? 0 : 4800;
        await page.evaluate(start => { f.viewport.scrollTop = start; }, start); await frames(5);
        await page.evaluate(({action, order, count}) => new Promise(resolve => setTimeout(() => {
          f.events.length = 0;
          const move = () => { f.viewport.scrollTop = action === 'insert' ? 2400 : 9600; };
          if (order === 'before') move();
          if (action === 'load') f.store.loadData(Array.from({length: count}, (_, id) => ({id})));
          if (action === 'sort') f.store.setSort([{bind: 'id'}]);
          if (action === 'insert') f.store.insertRow(800);
          if (order === 'after') move();
          resolve();
        }, 0)), {action, order, count}); await frames(8);
        const actual = await page.evaluate(() => ({...verify(), top: f.viewport.scrollTop,
          logical: f.grid.verticalOffset(), events: f.events}));
        assert.equal(actual.visible[0], Math.floor(actual.logical / 24));
        if (order === 'after') assert.equal(actual.top, action === 'insert' ? 2400 : 9600);
        else if (action === 'insert') assert.equal(actual.visible[0], 800);
        else assert.equal(actual.top, 0);
        assert.equal(actual.events.length, action === 'load' ? 0 : 1);
      });
    }
  }
  console.log(JSON.stringify({pass: results.every(r => r.status === 'passed'), engine, browser: browser.version(), results}));
  assert.ok(results.every(r => r.status === 'passed'), 'Hide/show and Store regressions failed');
} finally { await browser?.close(); await server.close(); configuration?.restore(); }
