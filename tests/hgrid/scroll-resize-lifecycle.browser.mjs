import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium, firefox, webkit} from 'playwright';
import {createServer} from 'vite';
import {renameSnapshotApi} from './browser-regression-runner.mjs';

const engine = process.env.HGRID_BROWSER ?? 'chromium';
const root = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/');
const baseline = process.env.HGRID_VERIFYFIX3_BASELINE;
const server = await createServer({configFile: false, root, logLevel: 'error',
  plugins: [{name: 'verifyfix3-baseline', enforce: 'pre', load(id) {
    if (baseline && id.replaceAll('\\', '/').split('?')[0] === `${root}src/HGridX.ts`) return renameSnapshotApi(readFileSync(baseline, 'utf8'));
  }}], optimizeDeps: {noDiscovery: true, entries: []}, server: {host: '127.0.0.1', port: 0, watch: null}});
let browser;
const results = [], errors = [];
try {
  await server.listen();
  browser = await {chromium, firefox, webkit}[engine].launch({headless: true,
    ...(engine === 'chromium' ? {channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'} : {})});
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(e.message.replace(/verifyfix3 style \d+/, 'verifyfix3 style')));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__verifyfix3', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><body>'}));
  await page.goto(`${base}/__verifyfix3`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    window.failureSerial = 0;
    window.make = (count, mountFailure = false) => {
      window.f?.grid.destroy(); document.body.replaceChildren(); window.armed = mountFailure;
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:402px;height:300px'; document.body.append(wrapper);
      const store = new HGridXStore(Array.from({length: count}, (_, id) => ({id})));
      const grid = new HGridX([{bind: 'id', width: 180, backgroundColor: () => {
        if (armed) throw Error(`verifyfix3 style ${++failureSerial}`); return 'white';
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
        if (rows[i].children[0].textContent !== String(f.store.getValue(Number(rows[i].dataset.rowIndex), 'id'))) throw Error('stale row');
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
    await run(`failed mount has normal resize observers ${count}`, async () => {
      const sizes = [];
      for (const failed of [false, true]) {
        await page.evaluate(({count, failed}) => make(count, failed), {count, failed}); await frames(60);
        assert.deepEqual(errors, [], 'initial observation must not retry a failed mount');
        assert.equal(await page.evaluate(() => f.mountError !== null), failed);
        await page.evaluate(() => { armed = false; f.grid.redrawAll(); }); await frames(5);
        const states = [];
        for (const [height, width] of [[700, 402], [700, 900], [250, 500]]) {
          await page.evaluate(({height, width}) => { f.wrapper.style.height = `${height}px`; f.wrapper.style.width = `${width}px`; }, {height, width});
          await frames(5); states.push(await page.evaluate(() => verify()));
        }
        sizes.push(states);
      }
      assert.deepEqual(sizes[1], sizes[0]);
    });
    await run(`failed mount retries once on actual resize and cleans up on destroy ${count}`, async () => {
      await page.evaluate(count => make(count, true), count); await frames(60);
      assert.deepEqual(errors.splice(0), []);
      const initial = await page.evaluate(() => failureSerial);
      await page.evaluate(() => { f.wrapper.style.height = '455px'; }); await frames(60);
      assert.deepEqual(errors.splice(0), ['verifyfix3 style']);
      assert.equal(await page.evaluate(() => failureSerial), initial + 1);
      await page.evaluate(() => { armed = false; f.wrapper.style.height = '700px'; }); await frames(5);
      await page.evaluate(() => verify());
      await page.evaluate(() => { f.grid.destroy(); armed = true; f.wrapper.style.height = '500px'; f.wrapper.style.width = '900px'; }); await frames(60);
      assert.equal(await page.evaluate(() => f.wrapper.children.length), 0);
      assert.equal(await page.evaluate(() => failureSerial), initial + 1);
    });
    for (const scenario of ['A', 'B']) await run(`latest native position wins after failure ${count}/${scenario}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      if (scenario === 'A') {
        await page.evaluate(() => { armed = true; f.viewport.scrollTop = 500; }); await frames(5);
        assert.deepEqual(errors.splice(0), ['verifyfix3 style']);
        await page.evaluate(async () => {
          armed = false; f.viewport.scrollTop = 1000;
          await new Promise(requestAnimationFrame); f.viewport.scrollTop = 3000;
        });
      } else {
        await page.evaluate(() => { f.viewport.scrollTop = 500; }); await frames(5);
        assert.equal(await page.evaluate(() => { armed = true; try { f.grid.redrawAll(); } catch { return true; } return false; }), true);
        await page.evaluate(async () => {
          f.viewport.scrollTop = 0;
          await new Promise(requestAnimationFrame); armed = false; f.viewport.scrollTop = 3000;
        });
      }
      await frames(5);
      assert.equal(await page.evaluate(() => { verify(); return f.viewport.scrollTop; }), 3000);
    });
    await run(`explicit reveal after native input keeps its API target ${count}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      await page.evaluate(() => { armed = true; f.viewport.scrollTop = 500; }); await frames(5);
      assert.deepEqual(errors.splice(0), ['verifyfix3 style']);
      const expected = await page.evaluate(async () => {
        armed = false; f.viewport.scrollTop = 1000;
        await new Promise(requestAnimationFrame); f.viewport.scrollTop = 3000;
        f.grid.ensureCellVisible(200, 0); return f.viewport.scrollTop;
      }); await frames(5);
      assert.equal(await page.evaluate(() => { verify(); return f.viewport.scrollTop; }), expected);
      assert.ok((await page.evaluate(() => verify().visible)).includes(200));
    });
    await run(`explicit retry keeps the same target as a failed API ${count}`, async () => {
      await page.evaluate(count => make(count), count); await frames(5);
      assert.equal(await page.evaluate(() => {
        armed = true; try { f.grid.ensureCellVisible(800, 0); } catch { return true; } return false;
      }), true);
      await page.evaluate(async () => {
        armed = false; f.viewport.scrollTop = 1000;
        await new Promise(requestAnimationFrame); f.viewport.scrollTop = 3000;
        f.grid.ensureCellVisible(800, 0);
      }); await frames(5);
      assert.ok((await page.evaluate(() => verify().visible)).includes(800));
    });
  }
  for (const order of ['together', 'resize-first', 'task', 'none']) {
    for (const axis of ['v', 'h', 'both']) await run(`resize keeps scroll notifications ${order}/${axis}`, async () => {
      await page.evaluate(() => make(1000)); await frames(5);
      await page.evaluate(async ({order, axis}) => {
        f.events.length = 0;
        if (order !== 'task') await new Promise(requestAnimationFrame);
        f.wrapper.style.height = '200px';
        if (order === 'resize-first') await new Promise(requestAnimationFrame);
        if (order !== 'none') {
          if (axis !== 'h') f.viewport.scrollTop = 3000;
          if (axis !== 'v') f.viewport.scrollLeft = 300;
        }
      }, {order, axis}); await frames(30);
      const actual = await page.evaluate(() => { verify(); return f.events; });
      assert.deepEqual(actual.map(e => e.axis), order === 'none' ? [] : axis === 'both' ? ['v', 'h'] : [axis]);
      for (const e of actual) { assert.equal(e.top, axis === 'h' ? 0 : 3000); assert.equal(e.left, axis === 'v' ? 0 : 300); }
    });
  }
  console.log(JSON.stringify({pass: results.every(r => r.status === 'passed'), engine, browser: browser.version(), results}));
  assert.ok(results.every(r => r.status === 'passed'), 'VerifyFix3 regressions failed');
} finally { await browser?.close(); await server.close(); }
