import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import {chromium} from 'playwright';

const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)),
  logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []}, server: {host: '127.0.0.1', port: 0, watch: null}});
let browser;
const manual = process.argv.includes('--manual');
try {
  await server.listen();
  browser = await chromium.launch({headless: !manual, channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'});
  const page = await browser.newPage({viewport: {width: 1200, height: 950}}), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__a11y', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><body style="margin:0">'}));
  await page.goto(`${base}/__a11y`);
  await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const frames = new Map(), timers = new Map(), observers = [], listeners = [];
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => {
      const id = raf(time => {frames.delete(id); callback(time);}); frames.set(id, callback); return id;
    };
    window.cancelAnimationFrame = id => {frames.delete(id); caf(id);};
    const timeout = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => {
      const id = timeout(() => {timers.delete(id); callback(...args);}, delay); timers.set(id, callback); return id;
    };
    window.clearTimeout = id => {timers.delete(id); clear(id);};
    for (const key of ['ResizeObserver', 'MutationObserver']) {
      const Original = window[key];
      window[key] = class extends Original {
        constructor(callback) {super((...args) => callback(...args)); this.callback = callback; this.targets = new Set(); observers.push(this);}
        observe(target, options) {this.targets.add(target); return super.observe(target, options);}
        unobserve(target) {this.targets.delete(target); return super.unobserve(target);}
        disconnect() {this.targets.clear(); return super.disconnect();}
      };
    }
    const add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
    const tracked = target => target === window || target === document || target === document.fonts ||
      target instanceof HTMLElement && (target === document.body || target === document.documentElement ||
        target.id.startsWith('a11y-') || ['hgx', 'hgx__head', 'hgx__body', 'hgx__viewport', 'hgx__dimmed'].some(name => target.classList.contains(name)));
    EventTarget.prototype.addEventListener = function(type, callback, options) {
      const capture = typeof options === 'boolean' ? options : !!options?.capture;
      if (tracked(this) && !listeners.some(e => e.target === this && e.type === type && e.callback === callback && e.capture === capture))
        listeners.push({target: this, type, callback, capture});
      return add.call(this, type, callback, options);
    };
    EventTarget.prototype.removeEventListener = function(type, callback, options) {
      const capture = typeof options === 'boolean' ? options : !!options?.capture;
      const index = listeners.findIndex(e => e.target === this && e.type === type && e.callback === callback && e.capture === capture);
      if (index >= 0) listeners.splice(index, 1);
      return remove.call(this, type, callback, options);
    };
    const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id, team: `T${id % 3}`, name: `Name ${id}`, flag: id % 2})));
    const subscriptions = new Set(), subscribe = store.subscribe.bind(store);
    store.subscribe = callback => {subscriptions.add(callback); const dispose = subscribe(callback);
      return () => {subscriptions.delete(callback); dispose();};};
    const fixtures = ['a', 'b'].map(id => {
      const wrapper = document.createElement('div'); wrapper.id = `a11y-${id}`;
      wrapper.style.cssText = 'width:540px;height:300px;margin:10px;position:relative'; document.body.append(wrapper);
      const originalStyle = wrapper.getAttribute('style');
      const grid = new HGridX([{bind: 'id', text: 'ID', fixed: true, width: 80}, {bind: 'id', text: 'Hidden', width: 0},
        {bind: 'team', text: ['Data', 'Team'], width: 150}, {bind: 'name', text: ['Data', 'Name'], width: 280},
        {bind: 'flag', text: 'Flag', width: 80, noSelect: true, displayType: 'checkbox'}], store,
      {headerHeight: [28, 36], overscanRows: 2});
      grid.mount(wrapper);
      return {grid, wrapper, originalStyle, root: wrapper.querySelector('.hgx'), viewport: wrapper.querySelector('.hgx__viewport')};
    });
    const check = (value, message) => {if (!value) throw Error(message);};
    const verify = f => {
      const ref = f.root.getAttribute('aria-activedescendant'), ids = [...f.root.querySelectorAll('.hgx__cell[id]')];
      check(ids.length <= 1 && (ref ? ids.length === 1 && ids[0].id === ref && document.getElementById(ref) === ids[0] : ids.length === 0), 'owned active ID');
      for (const row of f.root.querySelectorAll('.hgx__data-row')) {
        check(row.getAttribute('aria-rowindex') === String(Number(row.dataset.rowIndex) + 1), 'unchanged data row numbering');
        for (const cell of row.children) check(cell.getAttribute('aria-colindex') === String(Number(cell.dataset.columnIndex) + 1) &&
          !cell.hasAttribute('aria-rowindex') && cell.getAttribute('role') === 'gridcell', 'body cell semantics');
      }
      return ref;
    };
    window.a11y = {store, fixtures, verify, check, frames, timers, observers, listeners, subscriptions,
      settle: async () => {for (let i = 0; i < 5; i++) await new Promise(raf);}};
    await a11y.settle();
  });
  if (manual) {
    await page.evaluate(() => {
      document.documentElement.lang = 'ko'; document.title = 'B3 접근성 수동 검증';
      const controls = document.createElement('section');
      controls.innerHTML = '<h1>B3 접근성 수동 검증</h1><p>위쪽 Grid A와 아래쪽 Grid B는 Store를 공유합니다. 셀을 선택한 뒤 Narrator/NVDA로 방향키·가상 경계·다단 Header 발화를 확인하세요. 종료하려면 이 browser 창을 닫으세요.</p>';
      document.body.prepend(controls);
      const [a, b] = a11y.fixtures;
      const button = (text, action) => {const el = document.createElement('button'); el.textContent = text; el.onclick = action; controls.append(el);};
      const focus = f => {if (!f.wrapper.children.length) return; f.grid.selectCell(0, 0); f.grid.ensureCellVisible(0, 0); f.root.focus();};
      button('A 첫 셀 focus', () => focus(a)); button('B 첫 셀 focus', () => focus(b));
      button('A 500행 이름 셀 focus', () => {a.grid.selectCell(500, 3); a.grid.ensureCellVisible(500, 3); a.root.focus();});
      button('A 숨김·표시', () => {a.wrapper.style.display = a.wrapper.style.display === 'none' ? '' : 'none'; a.grid.redrawBody();});
      button('A 이름 열 숨김·복구', () => a.grid.setColumnWidth(3, a.grid.getColumnDefinition(3).width === 0 ? 280 : 0));
      button('A 크기 변경', () => {const small = a.wrapper.style.width !== '400px'; a.wrapper.style.width = small ? '400px' : '540px'; a.wrapper.style.height = small ? '240px' : '300px';});
      button('Store 비우기', () => a11y.store.loadData([]));
      button('Store 1000행 load', () => a11y.store.loadData(Array.from({length: 1000}, (_, id) => ({id, team: `T${id % 3}`, name: `Name ${id}`, flag: id % 2}))));
      button('A destroy', () => a.grid.destroy()); button('B destroy', () => b.grid.destroy());
    });
    console.log('Manual screen reader fixture is ready. Close its browser window to stop. Speech is NOT automatically verified.');
    const close = () => {void browser.close();};
    process.once('SIGINT', close);
    try {await new Promise(resolve => browser.once('disconnected', resolve));}
    finally {process.removeListener('SIGINT', close);}
  } else {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Accessibility.enable');
  const tree = async () => (await cdp.send('Accessibility.getFullAXTree')).nodes.filter(n => !n.ignored);
  const initialTree = await tree(), grids = initialTree.filter(n => n.role?.value === 'grid');
  assert.equal(grids.length, 2);
  assert.deepEqual(grids.map(n => n.name?.value), ['Data grid', 'Data grid'], 'each Grid has its own accessible name');
  await page.evaluate(() => {
    for (const f of a11y.fixtures) {
      a11y.check(f.root.tabIndex === 0 && f.root.querySelectorAll('.hgx__cell[tabindex]').length === 0, 'single data focus target');
      for (const cell of f.root.querySelectorAll('.hgx__header-cell'))
        a11y.check(cell.getAttribute('aria-colindex') === String(Number(cell.dataset.columnStart) + 1), 'Header logical column after hidden gap');
      const filterRow = f.root.querySelector('.hgx__filter-row');
      a11y.check(filterRow.getAttribute('role') === 'row', 'filter row semantics');
      for (const cell of filterRow.children) a11y.check(cell.getAttribute('role') === 'gridcell' && cell.hasAttribute('aria-colindex'), 'filter cell semantics');
      a11y.verify(f);
    }
  });
  assert.equal(initialTree.filter(n => n.role?.value === 'rowgroup').length, 4);
  assert.ok(initialTree.some(n => n.role?.value === 'columnheader' && n.name?.value === 'Data'));
  const descendants = (nodes, id) => {
    const byId = new Map(nodes.map(n => [n.nodeId, n])), result = [];
    const walk = current => {for (const child of byId.get(current)?.childIds ?? []) {if (byId.has(child)) {result.push(byId.get(child)); walk(child);}}};
    walk(id); return result;
  };
  assert.ok(grids.every(g => descendants(initialTree, g.nodeId).some(n => n.role?.value === 'gridcell')), 'AX ownership includes body cells');
  for (const key of ['a', 'b']) await page.locator(`#a11y-${key} .hgx__cell`).first().click();
  const ids = await page.evaluate(() => a11y.fixtures.map(a11y.verify));
  assert.notEqual(ids[0], ids[1]);
  const verifyAXFocus = async key => {
    assert.equal(await page.locator(`#a11y-${key} .hgx`).evaluate(e => document.activeElement === e), true);
    const nodes = await tree();
    const active = await page.locator(`#a11y-${key} .hgx`).getAttribute('aria-activedescendant');
    const documentNode = await cdp.send('DOM.getDocument');
    const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: documentNode.root.nodeId, selector: `[id="${active}"]`});
    const {node} = await cdp.send('DOM.describeNode', {nodeId});
    assert.ok(nodes.some(n => n.role?.value === 'grid' && n.properties?.some(p => p.name === 'activedescendant' &&
      p.value.relatedNodes?.some(r => r.backendDOMNodeId === node.backendNodeId))), 'AX active descendant resolves to the actual owned cell');
  };
  await verifyAXFocus('b');
  await page.evaluate(() => {const f = a11y.fixtures[0]; f.grid.selectCell(500, 3); a11y.check(a11y.verify(f) === null, 'offscreen selection has no stale reference'); f.grid.ensureCellVisible(500, 3);});
  await page.locator('#a11y-a .hgx').focus();
  await page.keyboard.press('ArrowDown');
  assert.deepEqual(await page.evaluate(() => a11y.fixtures[0].grid.getSelectedCells()), [[501, 3]]);
  await verifyAXFocus('a');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  assert.deepEqual(await page.evaluate(() => a11y.fixtures[0].grid.getSelectedCells()), [[501, 0]]);
  await page.keyboard.press('End');
  assert.deepEqual(await page.evaluate(() => a11y.fixtures[0].grid.getSelectedCells()), [[501, 3]]);
  await page.evaluate(() => {a11y.fixtures[0].grid.redrawAll(); a11y.verify(a11y.fixtures[0]);});
  await verifyAXFocus('a');
  await page.evaluate(async () => {
    const f = a11y.fixtures[0]; f.wrapper.style.display = 'none'; f.grid.redrawBody();
    a11y.store.setValue(501, 'name', 'Changed while hidden'); await a11y.settle();
    a11y.check(a11y.verify(f) === null, 'hidden reference cleared');
  });
  assert.equal((await tree()).filter(n => n.role?.value === 'grid').length, 1, 'hidden Grid is absent from AX tree');
  await page.locator('#a11y-b .hgx').focus();
  await page.evaluate(async () => {
    const f = a11y.fixtures[0]; f.wrapper.style.display = ''; f.wrapper.style.width = '400px'; f.wrapper.style.height = '240px';
    await a11y.settle(); a11y.check(!!a11y.verify(f), 'resize/hidden restoration');
    a11y.check(f.root.querySelector('.hgx__cell--active').textContent === 'Changed while hidden', 'latest hidden raw value');
  });
  await verifyAXFocus('b');
  assert.equal((await tree()).filter(n => n.role?.value === 'grid').length, 2);
  await page.evaluate(async () => {
    const [f, other] = a11y.fixtures;
    f.grid.setColumnWidth(3, 0); a11y.check(a11y.verify(f) === null, 'hidden active column clears reference');
    f.grid.setColumnWidth(3, 280); f.grid.selectCell(501, 3); f.grid.ensureCellVisible(501, 3); a11y.verify(f);
    f.grid.showToastMessage('cleanup timer', 10000);
    f.root.querySelector('.hgx__header-option').click();
    f.root.querySelector('[data-action="filter"]').click();
    f.root.querySelector('.hgx__filter-popup-resizer').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, button: 0, clientX: 200, clientY: 200}));
    f.root.querySelector('.hgx__column-resizer').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, button: 0, clientX: 80}));
    f.grid.setColumnWidth(2, 160);
    a11y.store.setValue(501, 'name', 'Queued before destroy');
    f.viewport.scrollTop = 24 * 700; f.viewport.dispatchEvent(new Event('scroll'));
    const late = [...a11y.frames.values()];
    const consumerStyle = f.wrapper.getAttribute('style');
    f.grid.destroy(); f.grid.destroy();
    a11y.check(f.wrapper.children.length === 0 && f.root.getAttribute('aria-activedescendant') === null, 'destroy DOM and reference');
    a11y.check(f.wrapper.getAttribute('style') === consumerStyle, 'consumer wrapper style preserved');
    a11y.check(a11y.subscriptions.size === 1, 'only destroyed Grid unsubscribes');
    for (const callback of late) callback(performance.now());
    a11y.store.setValue(0, 'name', 'Survivor'); await a11y.settle();
    a11y.check(other.wrapper.querySelector('.hgx__cell[data-column-index="3"]').textContent === 'Survivor', 'shared Store survivor updates');
    a11y.check(f.wrapper.children.length === 0, 'destroyed Grid stays empty');
    f.viewport.dispatchEvent(new Event('scroll')); f.root.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
    a11y.store.loadData([]); await a11y.settle(); a11y.check(a11y.verify(other) === null, 'empty load clears active reference');
    a11y.check(other.root.getAttribute('aria-rowcount') === '0', 'empty row count');
  });
  assert.equal((await tree()).filter(n => n.role?.value === 'grid').length, 1);
  assert.ok((await tree()).some(n => n.role?.value === 'StaticText' && n.name?.value === 'No data available'));
  const cleanup = await page.evaluate(async () => {
    const f = a11y.fixtures[1];
    a11y.store.loadData([{id: 1, name: 'Reloaded', team: 'T', flag: true}]); await a11y.settle();
    f.grid.selectCell(0, 0); a11y.verify(f);
    const late = [...a11y.frames.values()], detached = [...a11y.observers];
    f.grid.destroy();
    a11y.check(f.wrapper.getAttribute('style') === f.originalStyle, 'survivor wrapper style preserved');
    for (const callback of late) callback(performance.now());
    for (const observer of detached) observer.callback([], observer);
    a11y.store.setValue(0, 'name', 'After both destroy'); await a11y.settle();
    return {frames: a11y.frames.size, timers: a11y.timers.size, observers: a11y.observers.filter(o => o.targets.size).length,
      listeners: a11y.listeners.length, subscriptions: a11y.subscriptions.size, wrappersEmpty: a11y.fixtures.every(f => !f.wrapper.children.length)};
  });
  assert.deepEqual(cleanup, {frames: 0, timers: 0, observers: 0, listeners: 0, subscriptions: 0, wrappersEmpty: true});
  assert.equal((await tree()).filter(n => n.role?.value === 'grid').length, 0);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({pass: true, browser: await browser.version(), actualAXTree: true, logicalHeaderAndFilterSemantics: true,
    axActiveDescendant: true, twoGridFocusIsolation: true, hiddenResizeLoad: true, lateCallbacksAndCleanup: cleanup,
    screenReaderSpeechVerified: false, pageErrors: 0}));
  }
} finally {await browser?.close(); await server.close();}
