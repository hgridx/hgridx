import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)), logLevel: 'error',
  optimizeDeps: {noDiscovery: true, entries: []}, server: {host: '127.0.0.1', port: 0, watch: null}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({headless: true, channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'});
  const page = await browser.newPage(), errors = [], results = [];
  page.on('pageerror', e => errors.push(e.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__verifyfix', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><body style="margin:20px">'}));
  await page.goto(`${base}/__verifyfix`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    window.make = (color = () => 'white', count = 100) => {
      window.f?.grid.destroy(); document.body.replaceChildren();
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:602px;height:320px'; document.body.append(wrapper);
      const store = new HGridXStore(Array.from({length: count}, (_, a) => ({a, b: a})));
      const grid = new HGridX([{bind: 'a', width: 180, backgroundColor: color}, {bind: 'b', width: 180}], store), selected = [];
      window.f = {grid, store, wrapper, selected}; grid.on('cellSelectionChange', e => selected.push(e)); grid.mount(wrapper);
    };
  });
  const frames = n => page.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, n);
  const cell = (r, c = 0) => page.locator(`.hgx__data-row[data-row-index="${r}"] [data-column-index="${c}"]`);
  const run = async (name, fn) => {
    try { await fn(); assert.deepEqual(errors, []); results.push({name, status: 'passed'}); console.log(`PASS VerifyFix ${name}`); }
    catch (e) { results.push({name, status: 'failed', error: String(e)}); console.error(`FAIL VerifyFix ${name}`, e); }
  };
  await run('persistent render error stops; next explicit invalidation and Store change recover', async () => {
    const first = await page.evaluate(() => {
      window.armed = true;
      try { make(() => {
        if (armed) { f.store.setValue(0, 'b', f.store.getValue(0, 'b') + 1); throw Error('persistent style failure'); }
        return 'white';
      }); }
      catch (e) { return e.message; }
    });
    assert.equal(first, 'persistent style failure');
    await frames(60);
    assert.ok(errors.length <= 1, `mount must not retry each frame: ${errors.length}`); errors.splice(0);
    await page.evaluate(() => { armed = false; f.grid.redrawAll(); }); await frames(4);
    assert.equal(await cell(0).textContent(), '0');
    await page.evaluate(() => { armed = true; f.store.setValue(0, 'a', 123); }); await frames(60);
    assert.deepEqual(errors.splice(0), ['persistent style failure']);
    await page.evaluate(() => { armed = false; f.store.setValue(0, 'a', 456); }); await frames(4);
    assert.equal(await cell(0).textContent(), '456');
  });
  await run('ordinary redraw preserves external Store position; structural reconciliation still writes', async () => {
    for (const action of ['redrawAll', 'redrawBody', 'width', 'enable']) {
      const position = await page.evaluate(action => {
        make(); f.grid.selectCell(5, 0); f.store.setRowPosition(9);
        if (action === 'width') f.grid.setColumnWidth(0, 160);
        else if (action === 'enable') f.grid.setEnabled(true);
        else f.grid[action]();
        return f.store.getRowPosition();
      }, action);
      assert.equal(position, 9, action); await frames(3);
      assert.equal(await page.evaluate(() => f.store.getRowPosition()), 9, `${action} after frame`);
    }
    for (const action of ['sort', 'filter', 'insert', 'delete']) {
      assert.equal(await page.evaluate(action => {
        make(); f.grid.selectCell(5, 0); f.store.setRowPosition(9);
        if (action === 'sort') f.store.setSort([{bind: 'a', direction: 'desc'}]);
        if (action === 'filter') f.store.filterData(row => row.a < 20);
        if (action === 'insert') f.store.insertRow(1);
        if (action === 'delete') f.store.deleteRow(1);
        return f.store.getRowPosition();
      }, action), 5, action);
    }
  });
  await run('mixed wheel stops safely when a pending style callback destroys the Grid', async () => {
    await page.evaluate(() => {
      window.armed = false;
      make(() => { if (armed) f.grid.destroy(); return 'white'; }, 1_000_000);
      f.grid.ensureCellVisible(999_999, 0);
    }); await frames(4);
    assert.equal(await page.evaluate(() => {
      armed = true; f.store.setValue(0, 'a', 123);
      f.wrapper.querySelector('.hgx__viewport').dispatchEvent(new WheelEvent('wheel', {deltaX: 40, deltaY: 120, cancelable: true}));
      return f.wrapper.children.length;
    }), 0);
  });
  await run('drag release inside or outside never consumes programmatic click; jitter emits once', async () => {
    for (const outside of [false, true]) {
      await page.evaluate(() => make()); await frames(4);
      const a = await cell(1).boundingBox(), b = await cell(3).boundingBox();
      await page.mouse.move(a.x + 20, a.y + 12); await page.mouse.down();
      await page.mouse.move(b.x + 20, b.y + 12);
      if (outside) await page.mouse.move(800, 500);
      await page.mouse.up();
      await page.evaluate(() => { f.selected.length = 0; f.wrapper.querySelector('[data-row-index="5"] [data-column-index="0"]').click(); });
      assert.deepEqual(await page.evaluate(() => [f.grid.getSelectedCells(), f.selected.length]), [[[5, 0]], 1]);
    }
    await page.evaluate(() => make()); await frames(4);
    const a = await cell(1).boundingBox();
    await page.mouse.move(a.x + 20, a.y + 12); await page.mouse.down(); await page.mouse.move(a.x + 24, a.y + 12); await page.mouse.up();
    assert.equal(await page.evaluate(() => f.selected.length), 1);
    assert.deepEqual(await page.evaluate(() => {
      make();
      const cell = row => f.wrapper.querySelector(`[data-row-index="${row}"] [data-column-index="0"]`);
      cell(1).dispatchEvent(new PointerEvent('pointerdown', {button: 0, bubbles: true, clientX: 40, clientY: 100}));
      cell(3).dispatchEvent(new PointerEvent('pointermove', {bubbles: true, clientX: 40, clientY: 148}));
      document.dispatchEvent(new PointerEvent('pointerup'));
      f.selected.length = 0;
      cell(5).dispatchEvent(new MouseEvent('click', {bubbles: true, detail: 1}));
      return [f.grid.getSelectedCells(), f.selected.length];
    }), [[[5, 0]], 1], 'unrelated synthetic click in the same task is independent');
  });
  await page.evaluate(() => f.grid.destroy());
  console.log(JSON.stringify({pass: results.every(r => r.status === 'passed'), browser: browser.version(), results, pageErrors: errors}));
  assert.ok(results.every(r => r.status === 'passed')); assert.deepEqual(errors, []);
} finally { await browser?.close(); await server.close(); }
