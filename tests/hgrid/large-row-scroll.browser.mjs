import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium, firefox, webkit} from 'playwright';
import {createServer} from 'vite';

const engine = process.env.HGRID_BROWSER ?? 'chromium', baseline = process.env.HGRID_LARGE_ROW_BASELINE;
const browserType = {chromium, firefox, webkit}[engine];
const browser = await browserType.launch({headless: true, ...(engine === 'chromium' ? {channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'} : {})});
const servers = [], results = [], errors = [];
const root = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/');
const page = await browser.newPage({viewport: {width: 1100, height: 800}});
page.on('pageerror', error => errors.push(error.message));
const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const run = async (name, fn) => {
  try { await fn(); assert.deepEqual(errors, []); results.push({name, status: 'passed'}); console.log(`PASS large rows ${name}`); }
  catch (error) { results.push({name, status: 'failed', error: String(error)}); console.error(`FAIL large rows ${name}`, error); }
};
async function fixture(cap) {
  const server = await createServer({configFile: false, root, logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []},
    plugins: [{name: 'large-row-internal-fixture', enforce: 'pre', load(id) {
      const path = id.replaceAll('\\', '/').split('?')[0];
      if (baseline && path === `${root}src/HGridX.ts`) return readFileSync(baseline, 'utf8');
      if (cap && path === `${root}src/largeRowScroll.ts`) return readFileSync(path, 'utf8').replace(/MAX_SCROLL_HEIGHT = [\d_]+/, `MAX_SCROLL_HEIGHT = ${cap}`);
    }}], server: {host: '127.0.0.1', port: 0, watch: null}});
  servers.push(server); await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.goto(`${base}/__large_rows`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    window.make = (count, rowHeight = 24, options = {}) => {
      window.f?.grid.destroy(); document.body.replaceChildren();
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:602px;height:300px'; document.body.append(wrapper);
      const store = new HGridXStore(Array.from({length: count}, (_, id) => ({id, value: id})), {id: 'number', value: 'number'});
      const grid = new HGridX([{bind: 'id', width: 120, fixed: true}, {bind: 'value', width: 800, editType: 'number'}], store, {rowHeight, ...options});
      const events = []; grid.on('verticalScroll', e => events.push({scrollTop: e.scrollTop}));
      grid.on('horizontalScroll', e => events.push({scrollTop: e.scrollTop, horizontal: true}));
      grid.mount(wrapper); window.f = {wrapper, store, grid, events, viewport: wrapper.querySelector('.hgx__viewport'), count, rowHeight};
    };
    window.visible = () => {
      const head = f.wrapper.querySelector('.hgx__head').getBoundingClientRect(), v = f.viewport.getBoundingClientRect();
      return [...f.wrapper.querySelectorAll('.hgx__data-row')].filter(row => {
        const r = row.getBoundingClientRect(); return r.bottom > head.bottom + 1 && r.top < v.top + f.viewport.clientTop + f.viewport.clientHeight - 1;
      }).map(row => Number(row.dataset.rowIndex));
    };
    window.verify = () => {
      const rows = [...f.wrapper.querySelectorAll('.hgx__data-row')], v = f.viewport.getBoundingClientRect();
      const head = f.wrapper.querySelector('.hgx__head').getBoundingClientRect();
      if (!rows.length || rows.length > 100) throw Error('bounded DOM rows');
      for (let i = 0; i < rows.length; i++) {
        if (i && (Number(rows[i].dataset.rowIndex) !== Number(rows[i - 1].dataset.rowIndex) + 1 ||
          Math.abs(rows[i].getBoundingClientRect().top - rows[i - 1].getBoundingClientRect().bottom) > 1)) throw Error('row gap/index');
        if (rows[i].children[0].textContent !== String(f.store.getValue(Number(rows[i].dataset.rowIndex), 'id'))) throw Error('row data');
      }
      if (rows[0].getBoundingClientRect().top > head.bottom + 1 || rows.at(-1).getBoundingClientRect().bottom < v.top + f.viewport.clientTop + f.viewport.clientHeight - 1) throw Error('viewport gap ' + JSON.stringify({first: rows[0].getBoundingClientRect().top, last: rows.at(-1).getBoundingClientRect().bottom, head: head.bottom, bottom: v.top + f.viewport.clientTop + f.viewport.clientHeight, physical: f.viewport.scrollTop, height: f.viewport.scrollHeight, indexes: [rows[0].dataset.rowIndex, rows.at(-1).dataset.rowIndex]}));
    };
  });
}

try {
  await page.route('**/__large_rows', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><html><body style="margin:20px"></body></html>'}));
  await fixture();
  const matrices = baseline ? [[1_500_000, 24]] : [[100_000, 24], [333_333, 24], [200_000, 40], [1_000_000, 24], [1_500_000, 24], [1_500_000, 40], [3_000_000, 24], [3_000_000, 40]];
  for (const [count, height] of matrices) await run(`actual ${count} rows x ${height}: native bottom, API, keys and edit`, async () => {
    await page.evaluate(({count, height}) => make(count, height), {count, height}); await settle();
    for (const fraction of [0, 0.5, 1]) {
      await page.evaluate(fraction => { f.viewport.scrollTop = (f.viewport.scrollHeight - f.viewport.clientHeight) * fraction; }, fraction); await settle();
      assert.ok(await page.evaluate(() => Math.abs(f.wrapper.querySelector('.hgx__head').getBoundingClientRect().top - f.viewport.getBoundingClientRect().top - f.viewport.clientTop) <= 1), 'sticky Header remains at viewport top');
    }
    await page.evaluate(() => { f.viewport.scrollTop = f.viewport.scrollHeight; }); await settle();
    await page.waitForFunction(() => !!f.wrapper.querySelector(`.hgx__data-row[data-row-index="${f.count - 1}"]`));
    assert.equal(await page.locator(`.hgx__data-row[data-row-index="${count - 1}"]`).count(), 1);
    assert.ok(await page.evaluate(() => {
      verify(); const last = f.wrapper.querySelector(`.hgx__data-row[data-row-index="${f.count - 1}"]`).getBoundingClientRect(), v = f.viewport.getBoundingClientRect();
      const gap = last.bottom - (v.top + f.viewport.clientTop + f.viewport.clientHeight);
      if (Math.abs(gap) >= 1) throw Error(`bottom gap ${gap}, physical ${f.viewport.scrollTop}, height ${f.viewport.scrollHeight}, head ${f.wrapper.querySelector('.hgx__head').getBoundingClientRect().height}`);
      return true;
    }));
    assert.ok(await page.evaluate(() => f.viewport.scrollHeight <= 8_000_000 + (f.count * f.rowHeight <= 8_000_000 ? f.wrapper.querySelector('.hgx__head').getBoundingClientRect().height : 0)));
    const physical = await page.evaluate(() => f.viewport.scrollTop);
    await page.evaluate(() => f.grid.selectCell(0, 0)); assert.equal(await page.evaluate(() => f.viewport.scrollTop), physical, 'selectCell does not reveal');
    await page.evaluate(() => { f.grid.ensureCellVisible(0, 0); f.grid.ensureCellVisible(f.count - 1, 0); verify(); });
    assert.equal(await page.locator(`.hgx__data-row[data-row-index="${count - 1}"]`).count(), 1);
    await page.evaluate(() => { f.grid.selectCell(0, 0); f.wrapper.querySelector('.hgx').focus(); });
    await page.keyboard.press('Control+End'); await settle();
    assert.equal(await page.evaluate(() => visible().at(-1)), count - 1);
    await page.evaluate(() => { f.grid.selectCell(f.count - 50, 0); f.grid.ensureCellVisible(f.count - 50, 0); f.wrapper.querySelector('.hgx').focus(); });
    for (let i = 0; i < 12; i++) { await page.keyboard.press('PageDown'); await settle(); }
    assert.equal(await page.evaluate(() => visible().at(-1)), count - 1);
    assert.equal(await page.evaluate(() => f.grid.startEdit(f.count - 1, 1)), true); await settle();
    assert.ok(await page.evaluate(() => {
      const cell = f.wrapper.querySelector(`.hgx__data-row[data-row-index="${f.count - 1}"] [data-column-index="1"]`).getBoundingClientRect();
      const editor = f.wrapper.querySelector('.hgx__editor').getBoundingClientRect();
      return f.grid.isEditing() && ['top', 'left', 'width', 'height'].every(key => Math.abs(cell[key] - editor[key]) <= 1);
    }));
    await page.locator('.hgx__editor input').fill('42'); await page.locator('.hgx__editor input').press('Enter');
    assert.equal(await page.evaluate(() => f.store.getValue(f.count - 1, 'value')), 42);
    assert.ok(await page.evaluate(() => {
      const content = f.wrapper.querySelector('.hgx__table'), v = f.viewport.getBoundingClientRect();
      const budget = 8_000_000 + (f.count * f.rowHeight <= 8_000_000 ? f.wrapper.querySelector('.hgx__head').getBoundingClientRect().height : 0);
      const violations = [...content.querySelectorAll('*'), content].map(e => { const r = e.getBoundingClientRect(); return {name: e.className, height: r.height, position: r.top - v.top - f.viewport.clientTop + f.viewport.scrollTop, css: e.style.cssText}; }).filter(r => r.height > budget || r.position > budget);
      if (violations.length) throw Error(JSON.stringify({budget, violations}));
      return true;
    }), 'physical element heights and positions stay bounded');
  });

  if (!baseline) {
    await run('native bottom during resize reaches the logical end in either task order', async () => {
      for (const height of [455, 200]) for (const resizeFirst of [false, true]) {
        await page.evaluate(() => { make(1_000_000); f.viewport.scrollTop = 1_000_000; }); await settle(); await settle();
        await page.evaluate(({height, resizeFirst}) => {
          if (resizeFirst) f.wrapper.style.height = `${height}px`;
          f.viewport.scrollTop = f.viewport.scrollHeight;
          if (!resizeFirst) f.wrapper.style.height = `${height}px`;
        }, {height, resizeFirst}); await settle(); await settle();
        assert.equal(await page.evaluate(() => { verify(); return visible().at(-1); }), 999_999);
        assert.ok(await page.evaluate(() => Math.abs(f.viewport.scrollTop - (f.viewport.scrollHeight - f.viewport.clientHeight)) < 1));
      }
    });
    await run('native scroll wins over simultaneous viewport resize in either task order', async () => {
      for (const resizeFirst of [false, true]) {
        await page.evaluate(() => { make(1_000_000); f.viewport.scrollTop = 1_000_000; }); await settle(); await settle();
        const expected = await page.evaluate(resizeFirst => {
          const oldHeight = f.viewport.clientHeight;
          const header = f.wrapper.querySelector('.hgx__head').getBoundingClientRect().height;
          const logical = 2_000_000 * (24_000_000 - oldHeight + header) / (8_000_000 - oldHeight);
          if (resizeFirst) f.wrapper.style.height = '455px';
          f.viewport.scrollTop = 2_000_000;
          if (!resizeFirst) f.wrapper.style.height = '455px';
          return logical * (8_000_000 - f.viewport.clientHeight) / (24_000_000 - f.viewport.clientHeight + header);
        }, resizeFirst); await settle(); await settle();
        assert.ok(Math.abs(await page.evaluate(() => { verify(); return f.viewport.scrollTop; }) - expected) < 1);
      }
      await page.evaluate(() => make(1_000_000)); await settle();
      await page.evaluate(async () => {
        for (let i = 1; i <= 20; i++) {
          f.wrapper.style.height = `${300 + i * 5}px`;
          f.viewport.scrollTop += 100_000;
          await new Promise(requestAnimationFrame);
        }
      }); await settle(); await settle();
      assert.ok(Math.abs(await page.evaluate(() => { verify(); return f.viewport.scrollTop; }) - 2_000_000) < 100);
      await page.evaluate(() => { make(1_000_000); f.grid.ensureCellVisible(999_999, 0); }); await settle(); await settle();
      const expected = await page.evaluate(() => {
        const oldHeight = f.viewport.clientHeight;
        const header = f.wrapper.querySelector('.hgx__head').getBoundingClientRect().height;
        const logical = (f.viewport.scrollTop - 3000) * (24_000_000 - oldHeight + header) / (8_000_000 - oldHeight);
        f.viewport.scrollTop -= 3000; f.wrapper.style.height = '455px';
        return logical * (8_000_000 - f.viewport.clientHeight) / (24_000_000 - f.viewport.clientHeight + header);
      }); await settle(); await settle();
      const after = await page.evaluate(() => { verify(); return {top: f.viewport.scrollTop, last: visible().at(-1)}; });
      assert.ok(Math.abs(after.top - expected) < 1);
      assert.ok(after.last < 999_999, 'native movement away from bottom must be retained');
    });
    await run('resize preserves the logical top or bottom, including restoreScroll goals', async () => {
      await page.evaluate(() => { make(1_000_000); f.grid.ensureCellVisible(f.count - 1, 0); }); await settle();
      for (const height of [455, 300, 455, 280]) {
        await page.evaluate(height => { f.wrapper.style.height = `${height}px`; }, height); await settle(); await settle();
        assert.equal(await page.evaluate(() => { verify(); return visible().at(-1); }), 999_999);
      }
      await page.evaluate(() => { f.grid.ensureCellVisible(500_100, 0); f.grid.ensureCellVisible(500_000, 0); f.grid.restoreScroll(); }); await settle();
      const first = await page.evaluate(() => visible()[0]);
      for (const height of [455, 280, 400]) {
        await page.evaluate(height => { f.wrapper.style.height = `${height}px`; }, height); await settle(); await settle();
        assert.equal(await page.evaluate(() => { verify(); return visible()[0]; }), first);
      }
    });
    await run('mixed native wheels preserve both axis distances in normal and large modes', async () => {
      const distances = [];
      for (const count of [1000, 1_000_000]) {
        await page.evaluate(count => make(count), count); await settle();
        const measured = [];
        for (const dx of [0, 1, -3, 40]) {
          await page.evaluate(() => { f.grid.ensureCellVisible(600, 0); f.grid.ensureCellVisible(500, 0); f.grid.setHorizontalScrollPosition(100); }); await settle();
          const before = await page.evaluate(() => ({first: visible()[0], left: f.viewport.scrollLeft}));
          await page.mouse.move(250, 150); await page.mouse.wheel(dx, 120);
          await page.waitForFunction(first => visible()[0] !== first, before.first); await settle();
          measured.push(await page.evaluate(before => ({rows: visible()[0] - before.first, dx: f.viewport.scrollLeft - before.left}), before));
          assert.equal(measured.at(-1).rows, 5); await page.evaluate(() => verify());
        }
        distances.push(measured);
      }
      assert.deepEqual(distances[1], distances[0]);
      for (const edge of [0, 999_999]) {
        await page.evaluate(edge => { f.grid.ensureCellVisible(edge, 0); f.grid.setHorizontalScrollPosition(100); }, edge); await settle();
        await page.mouse.wheel(40, edge ? 120 : -120); await settle(); await settle();
        assert.equal(await page.evaluate(() => f.viewport.scrollLeft), 140);
      }
      assert.equal(await page.evaluate(() => {
        f.grid.setHorizontalScrollPosition(Number.MAX_SAFE_INTEGER);
        f.wrapper.style.setProperty('--hgx-overscroll-behavior', 'auto');
        const event = new WheelEvent('wheel', {deltaX: 40, deltaY: 120, cancelable: true});
        f.viewport.dispatchEvent(event); return event.defaultPrevented;
      }), false, 'a wheel blocked at both axes remains native');
    });
    await page.evaluate(() => f.grid.destroy()); await fixture(4096);
    await run('wheel 120px x300 each way is exact, contiguous and callback positions are logical', async () => {
      await page.evaluate(() => { make(6000); f.grid.ensureCellVisible(3000, 0); f.grid.ensureCellVisible(2900, 0); }); await settle();
      await page.mouse.move(200, 150); await page.mouse.wheel(0, 120); await settle();
      assert.equal(await page.evaluate(() => visible()[0]), 2905);
      await page.mouse.wheel(0, -120); await settle(); assert.equal(await page.evaluate(() => visible()[0]), 2900);
      await page.evaluate(async () => {
        const initial = visible()[0];
        for (const direction of [1, -1]) for (let i = 1; i <= 300; i++) {
          const e = new WheelEvent('wheel', {deltaY: direction * 120, cancelable: true, bubbles: true}); f.viewport.dispatchEvent(e);
          if (!e.defaultPrevented) throw Error('wheel not handled');
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const expected = initial + (direction > 0 ? i * 5 : (300 - i) * 5);
          if (visible()[0] !== expected) throw Error(`wheel row ${direction}/${i}: ${visible()[0]} != ${expected}`);
          verify();
          if (Math.abs(f.events.at(-1).scrollTop - expected * 24) > 1e-6) throw Error('logical callback');
        }
      });
    });

    await run('native midpoint is deterministic and Grid never rewrites user scrollTop', async () => {
      await page.evaluate(() => make(6000)); await settle();
      const observed = [];
      for (const fraction of [0.5, 0.2, 0.5, 0.8, 0.5]) {
        observed.push(await page.evaluate(async fraction => {
          f.viewport.scrollTop = (f.viewport.scrollHeight - f.viewport.clientHeight) * fraction;
          const physical = f.viewport.scrollTop, descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop'); let writes = 0;
          Object.defineProperty(f.viewport, 'scrollTop', {configurable: true, get() { return descriptor.get.call(this); }, set(value) { writes++; descriptor.set.call(this, value); }});
          try { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); verify(); return {physical, actual: f.viewport.scrollTop, writes, first: visible()[0]}; }
          finally { delete f.viewport.scrollTop; }
        }, fraction));
      }
      assert.deepEqual(observed.filter((_, i) => i % 2 === 0).map(o => o.first), Array(3).fill(observed[0].first));
      const midpointFirst = await page.evaluate(() => Math.floor((f.count * f.rowHeight - (f.viewport.clientHeight - f.wrapper.querySelector('.hgx__head').getBoundingClientRect().height)) / (2 * f.rowHeight)));
      assert.ok(Math.abs(observed[0].first - midpointFirst) <= 1);
      for (const o of observed) { assert.equal(o.actual, o.physical); assert.equal(o.writes, 0); }
    });

    await run('small logical targets survive projection rounding and restore snaps to row boundaries', async () => {
      await page.evaluate(() => { make(6000); f.grid.ensureCellVisible(3000, 0); f.grid.ensureCellVisible(2900, 0); }); await settle();
      await page.evaluate(async () => {
        const initial = f.events.at(-1).scrollTop;
        for (let i = 1; i <= 100; i++) {
          f.viewport.dispatchEvent(new WheelEvent('wheel', {deltaY: 0.25, bubbles: true, cancelable: true}));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          if (Math.abs(f.events.at(-1).scrollTop - initial - i * 0.25) > 1e-6) throw Error('small movement lost'); verify();
        }
        const before = f.events.at(-1).scrollTop;
        f.grid.restoreScroll(); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (Math.abs(f.events.at(-1).scrollTop - Math.floor(before / 24) * 24) > 1e-6) throw Error('restore row boundary');
        for (const [deltaMode, deltaY, distance] of [[1, 2, 48], [2, 1, f.viewport.clientHeight - f.wrapper.querySelector('.hgx__head').getBoundingClientRect().height]]) {
          const previous = f.events.at(-1).scrollTop;
          const event = new WheelEvent('wheel', {deltaY, deltaMode, cancelable: true});
          f.viewport.dispatchEvent(event);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          if (!event.defaultPrevented || Math.abs(f.events.at(-1).scrollTop - previous - distance) > 1e-6) throw Error('wheel deltaMode');
          verify();
        }
      });
    });

    await run('mode transitions, Store operations, hidden resize, selection and wheel lifecycle', async () => {
      await page.evaluate(() => { make(1000); f.grid.ensureCellVisible(800, 0); }); await settle();
      await page.evaluate(() => { f.grid.selectCell(790, 0); f.store.insertRow(795); f.store.deleteRow(795); f.store.setSort([{bind: 'id', direction: 'desc'}]); f.grid.ensureCellVisible(800, 0); verify(); });
      await page.evaluate(() => f.store.filterData((_r, i) => i < 30)); await settle();
      assert.equal(await page.evaluate(() => f.wrapper.querySelector('.hgx__table').style.height), '');
      assert.equal(await page.evaluate(() => { const e = new WheelEvent('wheel', {deltaY: 24, cancelable: true}); f.viewport.dispatchEvent(e); return e.defaultPrevented; }), false);
      await page.evaluate(() => { f.store.resetFilter(); f.grid.ensureCellVisible(800, 0); }); await settle();
      assert.equal(await page.evaluate(() => f.wrapper.querySelector('.hgx__table').style.height), '4096px');
      const start = await page.locator('.hgx__data-row').filter({has: page.locator('[data-column-index="0"]')}).nth(12).locator('[data-column-index="0"]').boundingBox();
      await page.mouse.move(start.x + 20, start.y + 10); await page.mouse.down(); await page.mouse.move(start.x + 20, start.y + 58); await page.mouse.up();
      assert.ok(await page.evaluate(() => f.grid.getSelectedCells().length > 1));
      await page.evaluate(() => { f.wrapper.style.display = 'none'; f.grid.redrawBody(); f.grid.ensureCellVisible(900, 0); f.wrapper.style.display = ''; f.wrapper.style.height = '360px'; }); await settle();
      await page.evaluate(() => { f.grid.ensureCellVisible(900, 0); verify(); f.store.loadData([{id: 7, value: 7}]); }); await settle();
      assert.equal(await page.evaluate(() => f.viewport.scrollTop), 0);
      await page.evaluate(() => { make(50); }); await settle();
      assert.deepEqual(await page.evaluate(() => [new WheelEvent('wheel', {deltaY: 120, cancelable: true})].map(e => { f.viewport.dispatchEvent(e); return e.defaultPrevented; })), [false]);
      await page.evaluate(() => make(1000)); await settle();
      assert.deepEqual(await page.evaluate(() => [
        {deltaY: 120, ctrlKey: true}, {deltaX: 120}, {deltaY: 120, shiftKey: true}
      ].map(init => { const e = new WheelEvent('wheel', {...init, cancelable: true}); f.viewport.dispatchEvent(e); return e.defaultPrevented; })), [false, false, false]);
      await page.evaluate(() => { f.grid.ensureCellVisible(0, 0); }); await settle();
      assert.equal(await page.evaluate(() => {
        f.wrapper.style.setProperty('--hgx-overscroll-behavior', 'auto');
        const event = new WheelEvent('wheel', {deltaY: -120, cancelable: true});
        f.viewport.dispatchEvent(event); return event.defaultPrevented;
      }), false);
    });

    await run('horizontal callbacks carry logical vertical position and fractional layout remains covered', async () => {
      await page.evaluate(() => { make(1000, 24.5, {headerHeight: [30.25]}); f.grid.ensureCellVisible(600, 0); f.grid.ensureCellVisible(500, 0); f.viewport.scrollLeft = 200; }); await settle();
      assert.ok(await page.evaluate(() => { verify(); const e = f.events.findLast(e => e.horizontal); return e && Math.abs(e.scrollTop - 500 * 24.5) < 1e-6; }));
    });
  }
  await page.evaluate(() => f.grid.destroy());
  console.log(JSON.stringify({pass: results.every(r => r.status === 'passed'), engine, browser: browser.version(), results, pageErrors: errors}));
  assert.ok(results.every(r => r.status === 'passed')); assert.deepEqual(errors, []);
} finally { await browser.close(); await Promise.all(servers.map(server => server.close())); }
