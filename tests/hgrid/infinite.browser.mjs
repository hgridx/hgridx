import assert from 'node:assert/strict';
import {wheelBy} from './fixtures/cross-browser-input.mjs';
import {fileURLToPath} from 'node:url';
import {mkdirSync, writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const base = process.env.HGRID_BROWSER_BASE ?? 'http://127.0.0.1:5194';
const source = '/@fs/' + fileURLToPath(new URL('../../src/', import.meta.url)).replaceAll('\\', '/');
const browser = await chromium.launch({headless: true});
const results = [], costs = [];
try {
  const page = await browser.newPage({viewport: {width: 1000, height: 850}}), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/__infinite', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><body></body>'}));
  await page.goto(`${base}/__infinite`);
  await page.addStyleTag({url: `${base}${source}HGridX.css`}); await page.addStyleTag({url: `${base}${source}widgets/Widget.css`});
  await page.evaluate(async url => {
    window.api = await import(url); window.owned = [];
    window.host = () => {const node = document.createElement('div'); node.style.cssText = 'width:420px;height:240px'; document.body.append(node); return node;};
    window.clean = () => {owned.forEach(item => item.destroy?.()); owned.forEach(item => item.dispose?.()); owned.length = 0; document.body.replaceChildren(); window.f = null;};
    window.grid = (rows, options = {}, columns = [{bind: 'n', width: 600}]) => {
      const store = new api.HGridXStore(rows), mount = host(), grid = new api.HGridX(columns, store, {rowHeight: 20, ...options});
      owned.push(grid, store); grid.mount(mount); window.f = {store, grid, host: mount}; return f;
    };
    window.infinite = (loader, options = {}) => {
      const mount = host(), widget = new api.HGridXInfiniteWidget([{bind: 'n', width: 160}], {loader, ...options});
      owned.push(widget); widget.mount(mount); window.f = {widget, grid: widget.grid, host: mount}; return f;
    };
  }, `${source}index.ts`);
  const settle = () => page.evaluate(async () => {for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);});
  const run = async (name, fn) => {await page.evaluate(() => clean()); await fn(); await settle(); assert.deepEqual(errors, [], name); results.push(name); console.log(`PASS Infinite ${name}`);};

  await run('missing Infinite loader leaves no Grid or Widget DOM', async () => {
    const result = await page.evaluate(() => {
      const mount = host();
      let message = null;
      try { new api.HGridXInfiniteWidget([{bind: 'n'}]).mount(mount); }
      catch (error) { message = error.message; }
      return {message, children: mount.childElementCount, rendered: document.querySelectorAll('.hgx, .hgx-widget').length};
    });
    assert.deepEqual(result, {message: 'Infinite Widget requires a loader.', children: 0, rendered: 0});
  });

  await run('automatic loading works without a toolbar or footer', async () => {
    await page.evaluate(() => infinite(async () => ({rows: [{n: 1}], done: true}), {toolbar: false, footer: false}));
    assert.equal(await page.locator('.hgx-widget__top,.hgx-widget__bottom').count(), 0);
    assert.equal(await page.locator('.hgx-widget__loading').count(), 0);
    await page.waitForFunction(() => f.widget.getState().done);
    assert.equal(await page.locator('.hgx__cell').first().textContent(), '1');
  });

  await run('load events reflect committed state and ignore obsolete replies', async () => {
    const result = await page.evaluate(async () => {
      const events = [], requests = [];
      const widget = new api.HGridXInfiniteWidget([{bind: 'n'}], {
        loader: () => new Promise((resolve, reject) => requests.push({resolve, reject}))
      });
      owned.push(widget);
      widget.grid.on('error', ({source, error}) => events.push([source, error.message]));
      widget.on('load', () => {throw new Error('infinite listener');});
      widget.on('load', event => events.push([event.type, event.addedCount, event.loaded, event.total, event.done,
        widget.getState().loading, Object.isFrozen(event)]));
      widget.on('loadError', event => events.push([event.type, event.error === widget.getState().error]));
      widget.mount(host());
      const first = widget.loadMore();
      await Promise.resolve();
      requests.shift().resolve({rows: [], done: false, total: 1});
      await first;

      const failed = widget.loadMore();
      await Promise.resolve();
      requests.shift().reject(new Error('loader failed'));
      await failed;

      const stale = widget.retry();
      await Promise.resolve();
      const staleReply = requests.shift();
      widget.reset();
      let current = widget.loadMore();
      await Promise.resolve();
      const currentReply = requests.shift();
      staleReply.resolve({rows: [{n: 99}], done: true, total: 1});
      await stale;
      currentReply.resolve({rows: [{n: 1}], done: true, total: 1});
      await current;

      widget.reset();
      current = widget.loadMore();
      await Promise.resolve();
      const afterDestroy = requests.shift();
      widget.destroy();
      afterDestroy.resolve({rows: [{n: 2}], done: true, total: 1});
      await current;
      return events;
    });
    assert.deepEqual(result, [['widget:load', 'infinite listener'], ['load', 0, 0, 1, false, false, true], ['loadError', true],
      ['widget:load', 'infinite listener'], ['load', 1, 1, 1, true, false, true]]);
  });

  await run('visible rows exclude overscan; events cover scroll/resize/header/hide and deduplicate', async () => {
    await page.evaluate(() => {grid(Array.from({length: 100}, (_, n) => ({n}))); f.events = [];
      f.grid.on('viewportChange', event => f.events.push(event.viewport)); f.grid.redrawAll();}); await settle();
    assert.deepEqual(await page.evaluate(() => {const info = f.grid.getViewportInfo(); return [info.visibleStartRow, info.visibleEndRowExclusive < f.host.querySelectorAll('.hgx__data-row').length, Object.isFrozen(info)];}), [0, true, true]);
    await page.evaluate(() => {f.grid.redrawAll(); f.grid.redrawAll();}); await settle();
    assert.equal(await page.evaluate(() => f.events.length), 1);
    await page.evaluate(() => {const viewport = f.host.querySelector('.hgx__viewport'); viewport.scrollTop = 63; viewport.dispatchEvent(new Event('scroll'));}); await settle();
    assert.equal(await page.evaluate(() => f.grid.getViewportInfo().visibleStartRow), 3);
    const before = await page.evaluate(() => f.grid.getViewportInfo().visibleEndRowExclusive);
    await page.evaluate(() => f.host.style.height = '320px'); await settle();
    assert.ok(await page.evaluate(() => f.grid.getViewportInfo().visibleEndRowExclusive) > before);
    await page.evaluate(() => f.grid.closeHeaderOption()); await settle();
    assert.ok(await page.evaluate(() => f.events.length) >= 3);
    await page.evaluate(() => f.host.style.display = 'none'); await settle();
    assert.equal(await page.evaluate(() => f.grid.getViewportInfo()), null);
    assert.equal(await page.evaluate(() => f.events.at(-1)), null);
    await page.evaluate(() => f.host.style.display = 'block'); await settle();
    assert.ok(await page.evaluate(() => f.grid.getViewportInfo()));
    await page.evaluate(() => f.grid.destroy()); assert.equal(await page.evaluate(() => f.grid.getViewportInfo()), null);
  });

  await run('append sorted rows preserves identity selection, fractional anchor and horizontal scroll', async () => {
    for (const virtual of [false, true]) {
      await page.evaluate(() => clean());
      await page.evaluate(virtual => {grid(Array.from({length: 100}, (_, n) => ({n: n + 10})), {columnVirtualScroll: virtual});
        f.store.setSort([{bind: 'n', direction: 'asc'}]); f.grid.redrawAll(); f.grid.selectRange(10, 12, 0, 0);
        f.host.querySelector('.hgx__viewport').scrollTop = 207.5; f.grid.setHorizontalScrollPosition(70);
      }, virtual); await settle();
      const before = await page.evaluate(() => {const v = f.host.querySelector('.hgx__viewport'); return [v.scrollTop, v.scrollLeft];});
      await page.evaluate(() => f.store.appendData([{n: -2}, {n: -1}])); await settle();
      assert.deepEqual(await page.evaluate(() => f.grid.getSelectedCells().map(([row]) => f.store.getValue(row, 'n'))), [20, 21, 22]);
      const after = await page.evaluate(() => {const v = f.host.querySelector('.hgx__viewport'); return [v.scrollTop, v.scrollLeft];});
      assert.ok(Math.abs(after[0] - before[0] - 40) < 1); assert.equal(after[1], before[1]);
      await page.evaluate(() => f.store.batch(current => {current.appendData([{n: -4}]); current.appendData([{n: -3}]);})); await settle();
      assert.deepEqual(await page.evaluate(() => f.grid.getSelectedCells().map(([row]) => f.store.getValue(row, 'n'))), [20, 21, 22]);
      await page.evaluate(() => f.store.batch(current => {current.deleteRow(f.grid.getSelectedCells().at(-1)[0]); current.appendData([{n: -10}]);})); await settle();
      assert.deepEqual(await page.evaluate(() => [f.grid.getSelectedCells().map(([row]) => f.store.getValue(row, 'n')), f.store.getValue(f.store.getRowPosition(), 'n')]), [[20, 21], 21]);
    }
  });

  await run('editing veto prevents append even with events suspended, then caller retries', async () => {
    await page.evaluate(() => {grid([{n: 1}], {}, [{bind: 'n', editType: 'number'}]); f.grid.startEdit(0, 0);});
    assert.deepEqual(await page.evaluate(() => {f.store.suspendEvents(); let blocked = false; try {f.store.appendData([{n: 2}]);} catch {blocked = true;}
      f.store.resumeEvents(); return [blocked, f.store.getRowCount(), f.grid.isEditing()];}), [true, 1, true]);
    await page.locator('.hgx__editor input').fill('5'); await page.locator('.hgx__editor input').press('Enter');
    await page.evaluate(() => f.store.appendData([{n: 2}])); await settle();
    assert.deepEqual(await page.evaluate(() => [f.store.getValue(0, 'n'), f.store.getRowType(0), f.store.getRowType(1)]), [5, 'U', 'O']);
  });

  await run('append observer reentry before Grid delivery preserves selection identities', async () => {
    await page.evaluate(() => {
      const store = new api.HGridXStore(Array.from({length: 100}, (_, n) => ({n: n + 10}))); store.setSort([{bind: 'n', direction: 'asc'}]);
      let armed = true; store.subscribe((_s, event) => {if (event.type === 'appendChanged' && armed) {armed = false; store.appendData([{n: -2}]);}});
      const mount = host(), grid = new api.HGridX([{bind: 'n'}], store, {rowHeight: 20}); owned.push(grid, store); grid.mount(mount);
      window.f = {store, grid, host: mount}; grid.selectRange(10, 12, 0, 0); store.appendData([{n: -1}]);
    }); await settle();
    assert.deepEqual(await page.evaluate(() => f.grid.getSelectedCells().map(([row]) => f.store.getValue(row, 'n'))), [20, 21, 22]);
  });

  await run('100000 selected cells remap without selecting appended rows; duplicate objects remain distinct', async () => {
    await page.evaluate(() => {const same = {n: 2}; grid(Array.from({length: 10000}, () => same), {}, Array.from({length: 10}, () => ({bind: 'n', width: 60})));
      f.grid.selectRange(0, 9999, 0, 9); f.store.setSort([{bind: 'n', direction: 'asc'}]); f.grid.redrawAll(); f.start = performance.now();
      f.store.appendData([{n: 1}]);
    }); await settle();
    const cost = await page.evaluate(() => ({milliseconds: performance.now() - f.start, cells: f.grid.getSelectedCells().length,
      minRow: f.grid.getSelectedCells()[0][0], lastRow: f.grid.getSelectedCells().at(-1)[0]}));
    assert.deepEqual([cost.cells, cost.minRow, cost.lastRow], [100000, 1, 10000]); costs.push(cost);
    await page.evaluate(() => {f.grid.selectCell(0, 0); f.host.querySelector('.hgx').focus();});
    await page.keyboard.press('Control+a');
    await page.evaluate(() => f.store.appendData([{n: 3}])); await settle();
    assert.equal(await page.evaluate(() => f.grid.getSelectedCells().length), 100010);
  });

  await run('proportional scrolling append keeps logical anchor and visible end reaches last row', async () => {
    await page.evaluate(() => {grid(Array.from({length: 400010}, (_, n) => ({n}))); f.grid.ensureCellVisible(390000, 0);}); await settle();
    const before = await page.evaluate(() => f.grid.getViewportInfo());
    await page.evaluate(() => f.store.appendData([{n: 400010}])); await settle();
    assert.equal(await page.evaluate(() => f.grid.getViewportInfo().visibleStartRow), before.visibleStartRow);
    await page.evaluate(() => f.grid.ensureCellVisible(400010, 0)); await settle();
    assert.equal(await page.evaluate(() => f.grid.getViewportInfo().visibleEndRowExclusive), 400011);
  });

  await run('automatic fill is bounded to two, hidden hosts wait, and explicit resume is bounded', async () => {
    await page.evaluate(() => {window.calls = 0; const mount = host(); mount.style.display = 'none';
      const widget = new api.HGridXInfiniteWidget([{bind: 'n'}], {loader: async () => {calls++; return {rows: [{n: calls}], done: false};}});
      owned.push(widget); widget.mount(mount); window.f = {widget, grid: widget.grid, host: mount};}); await settle();
    assert.equal(await page.evaluate(() => calls), 0);
    await page.evaluate(() => f.host.style.display = 'block'); await settle(); await settle();
    assert.equal(await page.evaluate(() => calls), 2); assert.equal(await page.evaluate(() => f.widget.getState().paused), true);
    await page.evaluate(() => f.widget.loadMore()); await settle(); await settle();
    assert.equal(await page.evaluate(() => calls), 4);
    assert.match(await page.locator('.hgx-widget__summary').textContent(), /^Total rows —(?: |$)/);
    assert.equal(await page.evaluate(() => f.widget.getState().loaded), 4);
  });

  await run('single in-flight request, reset aborts and ignores reversed late responses', async () => {
    await page.evaluate(() => {window.requests = []; infinite(request => new Promise(resolve => requests.push({...request, resolve})), {initialCursor: 'start'});}); await settle();
    assert.equal(await page.evaluate(() => requests.length), 1);
    await page.evaluate(() => {f.widget.loadMore(); f.widget.retry(); f.widget.redraw(); f.widget.grid.redrawAll();}); await settle();
    assert.equal(await page.evaluate(() => requests.length), 1);
    await page.evaluate(() => f.widget.reset()); await settle();
    assert.deepEqual(await page.evaluate(() => [requests.length, requests[0].signal.aborted, requests[1].cursor]), [2, true, 'start']);
    await page.evaluate(() => requests[1].resolve({rows: [{n: 20}], nextCursor: 'new', done: true, total: 1})); await settle();
    await page.evaluate(() => requests[0].resolve({rows: [{n: 10}], done: true, total: 100})); await settle();
    assert.deepEqual(await page.evaluate(() => [f.widget.getState().loaded, f.widget.getState().total, f.widget.getState().done]), [1, 1, true]);
    assert.deepEqual(await page.locator('.hgx__cell').allTextContents(), ['20']);
    assert.match(await page.locator('.hgx-widget__summary').textContent(), /^Total rows 1(?: |$)/);
  });

  await run('error/manual retry preserves cursor; empty nonterminal response pauses, terminal empty stops', async () => {
    await page.evaluate(() => {window.requests = []; infinite(async request => {requests.push(request.cursor);
      if (requests.length === 1) throw Error('failure');
      if (requests.length === 2) return {rows: [], nextCursor: 1, done: false};
      return {rows: [], done: true, total: 0};
    }, {initialCursor: 0});}); await settle(); await settle();
    assert.equal(await page.evaluate(() => requests.length), 1);
    await page.evaluate(() => f.widget.retry()); await settle(); await settle();
    assert.deepEqual(await page.evaluate(() => requests), [0, 0]);
    assert.equal(await page.evaluate(() => f.widget.getState().paused), true);
    await page.evaluate(() => f.widget.loadMore()); await settle();
    assert.deepEqual(await page.evaluate(() => [requests, f.widget.getState().done, f.widget.getState().loaded]), [[0, 0, 1], true, 0]);
  });

  await run('scrolling fetches each remaining batch once and preserves the viewport anchor', async () => {
    await page.evaluate(() => {
      window.requests = [];
      const status = document.createElement('output');
      const widget = new api.HGridXInfiniteWidget([{bind: 'n', cellRenderCallback: ({store}) => { f.store = store; }}], {
        initialCursor: 0,
        summary: false,
        slots: {bottomRight: status},
        loader: ({cursor, limit}) => new Promise(resolve => requests.push({cursor, limit, resolve}))
      });
      widget.on('load', ({loaded}) => {status.value = String(loaded);});
      const mount = host();
      owned.push(widget);
      window.f = {widget, grid: widget.grid, host: mount};
      widget.mount(mount);
    });
    const viewport = page.locator('.hgx__viewport');
    const status = page.locator('.hgx-widget__bottom output');
    assert.equal(await page.locator('.hgx-widget__loading').count(), 0);
    const position = () => viewport.evaluate(node => [node.scrollTop, f.grid.getViewportInfo().visibleStartRow]);
    const scrollToEnd = async cursor => {
      await viewport.hover();
      const distance = await viewport.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop);
      const step = 120;
      for (let attempt = 0; attempt <= Math.ceil(distance / step); attempt++) {
        const {top, end, requested} = await viewport.evaluate((node, cursor) => ({
          top: node.scrollTop, end: node.scrollHeight - node.clientHeight,
          requested: cursor !== undefined && requests.some(request => request.cursor === cursor)
        }), cursor);
        if (requested || end - top <= 1) return;
        await wheelBy(page, Math.min(end - top, step), step);
        await page.waitForFunction(({top, cursor}) => {
          const node = f.host.querySelector('.hgx__viewport');
          return node.scrollTop > top || requests.some(request => request.cursor === cursor);
        }, {top, cursor});
        await settle();
      }
      assert.fail(`Wheel did not reach the end or request cursor ${cursor}`);
    };
    for (const cursor of [0, 50, 100, 150, 200]) {
      if (cursor) await scrollToEnd(cursor);
      await page.waitForFunction(cursor => requests.some(request => request.cursor === cursor), cursor);
      const before = await position();
      const loaded = Math.min(cursor + 50, 230);
      await page.evaluate(({cursor, loaded}) => {
        const request = requests.at(-1);
        request.resolve({rows: Array.from({length: loaded - cursor}, (_, n) => ({n: cursor + n})),
          nextCursor: loaded, done: loaded === 230, total: 230});
      }, {cursor, loaded});
      await page.waitForFunction(loaded => f.widget.getState().loaded === loaded && !f.widget.getState().loading, loaded);
      await settle();
      if (cursor) assert.deepEqual(await position(), before);
      assert.deepEqual(await page.evaluate(() => requests.map(({cursor, limit}) => [cursor, limit])),
        Array.from({length: cursor / 50 + 1}, (_, index) => [index * 50, 50]));
      assert.equal(await status.textContent(), String(loaded));
    }
    assert.deepEqual(await page.evaluate(() => Array.from({length: f.store.getRowCount()}, (_, row) =>
      [f.store.getValue(row, 'n'), f.store.getRowType(row)])), Array.from({length: 230}, (_, n) => [n, 'O']));
    assert.equal(await page.evaluate(() => f.widget.getState().done), true);
    await scrollToEnd();
    await page.waitForFunction(() => f.grid.getViewportInfo().visibleEndRowExclusive === 230);
    await settle();
    assert.equal(await page.evaluate(() => requests.length), 5);
  });

  await run('filter applies to accumulated rows and cannot create an unbounded fill loop', async () => {
    await page.evaluate(() => {window.calls = 0; infinite(async () => {calls++; return {rows: [{n: calls}], done: false, total: 100};});}); await settle(); await settle();
    await page.evaluate(() => f.widget.setFilterOpen(true));
    await page.locator('.hgx__filter-input').fill('missing'); await page.locator('.hgx__filter-input').press('Enter'); await settle(); await settle();
    const count = await page.evaluate(() => calls); assert.ok(count <= 4);
    await settle(); assert.equal(await page.evaluate(() => calls), count);
    assert.equal(await page.locator('.hgx__data-row').count(), 0);
    assert.match(await page.locator('.hgx-widget__summary').textContent(), /^Total rows 100(?: |$)/);
    assert.equal(await page.evaluate(() => f.widget.getState().loaded), count);
  });

  await run('invalid results are atomic; destroy aborts/ignores late data and returns slots', async () => {
    for (const result of [null, {rows: {}, done: true}, {rows: [], done: false, total: null},
      {rows: [{n: 1}], done: true, total: 0}, {rows: ['bad'], done: true}]) {
      await page.evaluate(() => clean());
      await page.evaluate(result => {
        infinite(async () => result);
        f.failures = [];
        f.widget.on('loadError', ({error}) => {
          const state = f.widget.getState();
          f.failures.push([error instanceof Error, error === state.error, state.loaded, state.loading]);
        });
      }, result); await settle();
      assert.deepEqual(await page.evaluate(() => f.failures), [[true, true, 0, false]]);
    }
    await page.evaluate(() => {clean(); const slot = document.createElement('input'); slot.value = 'kept'; window.slot = slot; window.requests = [];
      infinite(request => new Promise(resolve => requests.push({...request, resolve})), {slots: {topLeft: slot}});
    }); await settle();
    await page.evaluate(() => {f.widget.destroy(); f.widget.destroy(); requests[0].resolve({rows: [{n: 1}], done: true});}); await settle();
    assert.deepEqual(await page.evaluate(() => [requests[0].signal.aborted, !slot.parentNode, slot.value, document.querySelectorAll('.hgx-widget').length]), [true, true, 'kept', 0]);
  });

  await run('redraw schedules loading after a silent viewport change', async () => {
    await page.evaluate(() => {
      const rows = Array.from({length: 40}, (_, n) => ({n}));
      window.requests = [];
      infinite(request => {
        requests.push(request.cursor);
        if (requests.length === 1) return {rows, nextCursor: 40, done: false, total: 41};
        return new Promise(() => {});
      }, {limit: 40, threshold: 0});
    }); await settle();
    assert.equal(await page.evaluate(() => requests.length), 1);
    const viewRowCount = await page.evaluate(() => {
      f.viewportChanges = 0;
      f.grid.on('viewportChange', () => f.viewportChanges++);
      f.grid.setEnabled(false);
      f.widget.store.suspendEvents();
      f.widget.store.filterData(row => row.n === 0);
      f.widget.redraw();
      return f.grid.getViewportInfo().viewRowCount;
    });
    assert.equal(viewRowCount, 1);
    await settle();
    assert.deepEqual(await page.evaluate(() => [requests.slice(1), f.viewportChanges]), [[40], 0]);
  });

  await run('post-commit observer error never replays appended data or cursor', async () => {
    await page.evaluate(() => {
      window.calls = 0;
      const widget = new api.HGridXInfiniteWidget([{bind: 'n'}], {loader: async () => {
        calls++; return {rows: [{n: calls}], nextCursor: calls, done: calls === 2, total: 2};
      }});
      // Exercise an internal observer failure without exposing the Store through a public callback.
      const stop = widget.store.subscribe((_store, event) => {
        if (event.type === 'appendChanged' && widget.getState().loaded === 1) {
          stop();
          throw Error('observer after append');
        }
      });
      const mount = host(); owned.push(widget); widget.mount(mount); window.f = {widget, grid: widget.grid, host: mount};
    }); await settle(); await settle();
    assert.deepEqual(await page.evaluate(() => [calls, f.widget.getState().loaded, f.widget.getState().done, f.widget.getState().error !== null]), [2, 2, true, true]);
    assert.deepEqual(await page.locator('.hgx__cell').allTextContents(), ['1', '2']);
    await page.evaluate(() => f.widget.retry()); await settle(); assert.equal(await page.evaluate(() => calls), 2);
  });

  await run('reset during result validation cannot apply data from the old generation', async () => {
    await page.evaluate(() => {window.requests = []; infinite(request => new Promise(resolve => requests.push({...request, resolve})));}); await settle();
    await page.evaluate(() => requests[0].resolve({get rows() {f.widget.reset(); return [{n: 99}];}, done: true, total: 100})); await settle();
    assert.deepEqual(await page.evaluate(() => [requests.length, f.widget.getState().loaded, f.widget.getState().total]), [2, 0, null]);
    await page.evaluate(() => requests[1].resolve({rows: [{n: 7}], done: true, total: 1})); await settle();
    assert.deepEqual(await page.locator('.hgx__cell').allTextContents(), ['7']);
  });

  await run('reset from a rendered getter cannot publish an old generation finally error', async () => {
    await page.evaluate(() => {
      window.calls = 0; let widget, reset = false;
      widget = new api.HGridXInfiniteWidget([{bind: 'n'}], {loader: async () => {
        calls++;
        return {rows: calls === 1 ? [{get n() {if (!reset) {reset = true; widget.reset(); throw Error('old generation render');} return 99;}}] : [{n: 7}], done: true, total: 1};
      }});
      const mount = host(); owned.push(widget); widget.mount(mount); window.f = {widget, grid: widget.grid, host: mount};
    }); await settle(); await settle();
    assert.deepEqual(await page.evaluate(() => [calls, f.widget.getState().loaded, f.widget.getState().error]), [2, 1, null]);
    assert.deepEqual(await page.locator('.hgx__cell').allTextContents(), ['7']);
  });

  await page.evaluate(() => clean());
  mkdirSync('test-results', {recursive: true});
  writeFileSync('test-results/infinite-selection-cost.json', JSON.stringify(costs, null, 2));
  console.log(JSON.stringify({browser: await browser.version(), results, costs, pageErrors: errors}, null, 2));
} finally {await browser.close();}
