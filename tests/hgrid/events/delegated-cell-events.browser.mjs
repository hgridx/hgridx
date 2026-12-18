import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from '../fixtures/browser-page.mjs';
import {browserEngine} from '../fixtures/cross-browser-input.mjs';

const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openGridPage(page);
  await page.locator('.hgx__cell').first().waitFor();
  await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore} = await import(moduleUrl);
    const wrapper = document.createElement('div');
    wrapper.id = 'delegate-check';
    wrapper.style.cssText = 'width: 500px; height: 300px;';
    document.body.prepend(wrapper);
    const original = EventTarget.prototype.addEventListener;
    const registrations = [];
    EventTarget.prototype.addEventListener = function(type, listener, options) {
      const role = this instanceof Element && ['hgx__head', 'hgx__body', 'hgx__header-cell', 'hgx__filter-cell', 'hgx__cell']
        .find(name => this.classList.contains(name));
      if (role && ['click', 'dblclick', 'pointerdown', 'pointerenter', 'pointerover', 'pointerout'].includes(type)) registrations.push({role, tag: this.tagName, type});
      return original.call(this, type, listener, options);
    };
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
    const grid = new HGridX([{bind: 'id', text: ['Group', 'ID']}, {bind: 'id', text: ['Group', 'Other']}], store, {overscanRows: 0});
    grid.mount(wrapper);
    window.delegateCheck = {grid, store, events: [], registrations, original};
    for (const type of ['cellClick', 'cellDblClick', 'headerClick', 'headerDblClick', 'cellSelectionChange']) {
      grid.on(type, event => window.delegateCheck.events.push({type, row: event.row, col: event.col, value: event.value,
        text: event.text, cellTag: event.element?.tagName, targetTag: event.originalEvent?.target?.tagName}));
    }
    const span = document.createElement('span'); span.id = 'body-child'; span.textContent = 'child';
    wrapper.querySelector('.hgx__cell').append(span);
    const label = document.createElement('span'); label.id = 'header-child'; label.textContent = 'nested';
    wrapper.querySelector('.hgx__header-text').append(label);
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  await page.locator('#body-child').click();
  await page.locator('#body-child').dblclick();
  await page.locator('#header-child').click();
  await page.locator('#header-child').dblclick();
  const events = await page.evaluate(() => window.delegateCheck.events);
  assert.ok(events.some(event => event.type === 'cellClick' && event.row === 0 && event.col === 0 && event.value === 0 && event.cellTag === 'DIV' && event.targetTag === 'SPAN'));
  assert.equal(events.filter(event => event.type === 'cellDblClick').length, 1);
  assert.ok(events.some(event => event.type === 'headerClick' && event.text === 'Group' && event.row === 0 && event.col === 0 && event.cellTag === 'DIV'));
  assert.equal(events.filter(event => event.type === 'headerDblClick').length, 1);
  const beforeControls = events.filter(event => event.type.startsWith('header')).length;
  await page.locator('#delegate-check .hgx__filter-input').first().click();
  assert.equal(await page.evaluate(() => window.delegateCheck.events.filter(event => event.type.startsWith('header')).length), beforeControls);
  await page.locator('#delegate-check .hgx__viewport').evaluate(element => element.scrollTop = 1200);
  await page.waitForFunction(() => Number(document.querySelector('#delegate-check .hgx__data-row')?.dataset.rowIndex) > 40);
  await page.locator('#delegate-check .hgx__cell').first().click();
  const latest = await page.evaluate(() => window.delegateCheck.events.filter(event => event.type === 'cellClick').at(-1));
  assert.ok(latest.row > 40);
  assert.equal(latest.value, latest.row);
  await page.evaluate(() => window.delegateCheck.grid.redrawAll());
  const registrations = await page.evaluate(() => window.delegateCheck.registrations);
  assert.equal(registrations.filter(item => ['hgx__header-cell', 'hgx__filter-cell', 'hgx__cell'].includes(item.role)).length, 0);
  // Header delegates resize pointerdown and handle hover alongside the two Header callbacks.
  assert.deepEqual(registrations.filter(item => item.role === 'hgx__head').map(item => item.type).sort(),
    ['click', 'dblclick', 'pointerdown', 'pointerout', 'pointerover']);
  assert.equal(registrations.filter(item => item.role === 'hgx__body').length, 4);
  assert.deepEqual(await page.evaluate(() => {
    const {grid} = window.delegateCheck;
    const cell = document.querySelector('#delegate-check .hgx__cell');
    let calls = 0;
    const handler = () => {calls++;};
    const cleanup = grid.on('cellClick', handler);
    grid.on('cellClick', handler);
    const click = () => cell.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    click(); const twice = calls;
    cleanup(); cleanup(); click(); const once = calls;
    grid.off('cellClick', handler); click();
    window.delegateCheck.cleanup = cleanup;
    return [twice, once, calls];
  }), [2, 3, 3]);
  const disabledBefore = await page.evaluate(() => window.delegateCheck.events.length);
  await page.evaluate(() => window.delegateCheck.grid.setEnabled(false));
  await page.locator('#delegate-check .hgx__cell').first().click();
  assert.equal(await page.evaluate(() => window.delegateCheck.events.length), disabledBefore);
  await page.evaluate(() => {
    window.delegateCheck.grid.destroy();
    window.delegateCheck.cleanup();
    window.delegateCheck.grid.on('cellClick', () => {throw Error('destroyed registration');})();
    EventTarget.prototype.addEventListener = window.delegateCheck.original;
  });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), nestedTargets: true, headerControlsIsolated: true,
    virtualRowsAndRedraw: true, cellListeners: 0, headerListeners: registrations.filter(item => item.role === 'hgx__head').length, bodyListeners: 4, disabledEvents: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}

// Header height cache and delegated drag/resize
{
  const base = process.env.HGRID_BROWSER_BASE;
  const sourceUrl = '/@fs/' + fileURLToPath(new URL('../../../src/', import.meta.url)).replaceAll('\\', '/');
  const browser = await chromium.launch({ channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', headless: true });
  const results = [];
  try {
      const errors = [];
      const openHeaderPage = async () => {
          const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
          page.on('pageerror', error => errors.push(error.message));
          await page.route('**/__header_headerGeometry_blank', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' }));
          await page.goto(`${base}/__header_headerGeometry_blank`);
          await page.addStyleTag({ url: `${base}${sourceUrl}HGridX.css` });
          return page;
      };
      const page = await openHeaderPage();
      await page.evaluate(() => {
          const types = new Set(['dragstart', 'dragend', 'dragover', 'dragleave', 'drop', 'pointerdown', 'pointerover', 'pointerout']);
          const add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
          const registrations = [];
          EventTarget.prototype.addEventListener = function (type, listener, options) {
              if (types.has(type))
                  registrations.push({ target: this, type, listener, active: true });
              return add.call(this, type, listener, options);
          };
          EventTarget.prototype.removeEventListener = function (type, listener, options) {
              for (const registration of registrations)
                  if (registration.target === this && registration.type === type && registration.listener === listener)
                      registration.active = false;
              return remove.call(this, type, listener, options);
          };
          window.headerGeometryRegistrations = registrations;
      });
      const defaultColumns = [{ bind: 'a', text: 'A', width: 150 }, { bind: 'b', text: 'B', width: 160 }, { bind: 'c', text: 'C', width: 170 }];
      const mount = (columns = defaultColumns, options = {}, targetPage = page) => targetPage.evaluate(async ({ columns, options, sourceUrl }) => {
          window.headerGeometry?.grid.destroy();
          window.headerGeometry?.wrapper.remove();
          const { HGridX, HGridXStore } = await import(sourceUrl + 'index.ts');
          const wrapper = document.createElement('div');
          wrapper.id = 'header-headerGeometry';
          wrapper.style.cssText = 'width:700px;height:350px;margin:20px';
          document.body.prepend(wrapper);
          const rows = Array.from({ length: 200 }, (_, id) => Object.fromEntries([['id', id], ...columns.map(column => [column.bind, `${column.bind}-${id}`])]));
          const store = new HGridXStore(rows);
          const grid = new HGridX(columns, store, { columnDraggable: true, overscanRows: 0, rowHeight: 24, ...options });
          grid.mount(wrapper);
          const head = wrapper.querySelector('.hgx__head'), original = head.getBoundingClientRect.bind(head);
          const state = { grid, store, wrapper, head, reads: 0, original, resizes: [] };
          head.getBoundingClientRect = (...args) => { state.reads++; return original(...args); };
          grid.on('columnResize', event => state.resizes.push({ col: event.col, oldWidth: event.oldWidth, newWidth: event.newWidth }));
          window.headerGeometry = state;
      }, { columns, options, sourceUrl });
      const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      const settle = async () => { for (let index = 0; index < 4; index++)
          await frame(); };
      const test = async (name, run) => { console.log(`RUN ${name}`); await run(); results.push(name); };
      const root = page.locator('#header-headerGeometry');
      const binds = (targetPage = page) => targetPage.evaluate(() => [0, 1, 2].map(index => window.headerGeometry.grid.getColumnBind(index)));
      const assertHeight = async () => {
          const state = await page.evaluate(() => ({ cached: window.headerGeometry.grid.getHeaderHeight(), actual: window.headerGeometry.original().height }));
          assert.ok(Math.abs(state.cached - state.actual) < 0.01, JSON.stringify(state));
          return state.cached;
      };
      await test('height: Body, Store values and vertical navigation reuse the Header measurement', async () => {
          await mount();
          await settle();
          await page.evaluate(() => {
              const state = window.headerGeometry;
              state.reads = 0;
              for (let index = 0; index < 4; index++)
                  state.grid.redrawBody();
              state.store.setValue(0, 'a', 'updated');
          });
          await settle();
          await page.evaluate(() => { const state = window.headerGeometry; state.grid.ensureCellVisible(80, 1); state.grid.ensureCellVisible(90, 1); });
          await settle();
          assert.equal(await page.evaluate(() => window.headerGeometry.reads), 0);
          assert.ok(await root.locator('[data-row-index="90"]').count() > 0);
      });
      await test('height: open/close and grouped Header redraw synchronously refresh the cache', async () => {
          await mount([{ bind: 'a', text: ['Group', 'A'], width: 150 }, { bind: 'b', text: ['Group', 'B'], width: 160 }, { bind: 'c', text: ['Other', 'C'], width: 170 }]);
          await page.evaluate(() => window.headerGeometry.grid.closeHeaderOption());
          await settle();
          const initial = await assertHeight();
          await page.evaluate(() => window.headerGeometry.grid.openHeaderOption());
          const opened = await assertHeight();
          assert.ok(opened > initial);
          await page.evaluate(() => window.headerGeometry.grid.closeHeaderOption());
          assert.equal(await assertHeight(), initial);
          await page.evaluate(() => window.headerGeometry.grid.updateColumnDefinition(0, { text: ['Group', 'Middle', 'A'] }));
          assert.ok(await assertHeight() > initial);
      });
      await test('height: Header CSS and wrapper hide/restore trigger observation and recover viewport rows', async () => {
          await mount();
          await settle();
          const initial = await assertHeight();
          await page.evaluate(() => { window.headerGeometry.head.querySelector('.hgx__header-row').style.height = '80px'; });
          await settle();
          const enlarged = await assertHeight();
          assert.ok(enlarged > initial + 20);
          await page.evaluate(() => { window.headerGeometry.wrapper.style.display = 'none'; });
          await settle();
          assert.equal(await root.locator('.hgx__body tr').count(), 0);
          await page.evaluate(() => { window.headerGeometry.wrapper.style.display = ''; window.headerGeometry.wrapper.style.height = '240px'; });
          await settle();
          assert.equal(await assertHeight(), enlarged);
          assert.ok(await root.locator('.hgx__cell').count() > 0);
      });
      await test('height: explicit redraw recovers a hidden Grid when ResizeObserver is unavailable', async () => {
          await page.evaluate(() => { window.savedStage5Observer = window.ResizeObserver; window.ResizeObserver = undefined; });
          try {
              await mount();
              await page.evaluate(() => { window.headerGeometry.wrapper.style.display = 'none'; window.headerGeometry.grid.redrawAll(); });
              await page.evaluate(() => { window.headerGeometry.wrapper.style.display = ''; window.headerGeometry.grid.redrawAll(); });
              assert.ok(await assertHeight() > 0);
              assert.ok(await root.locator('.hgx__cell').count() > 0);
          }
          finally {
              await page.evaluate(() => { window.ResizeObserver = window.savedStage5Observer; });
          }
      });
      await test('delegation: listener count stays constant across redraw and Header descendants have no interaction listeners', async () => {
          await mount(Array.from({ length: 30 }, (_, index) => ({ bind: `c${index}`, text: `C${index}`, width: 40 })));
          await page.evaluate(() => { for (let index = 0; index < 5; index++)
              window.headerGeometry.grid.redrawAll(); });
          const counts = await page.evaluate(() => {
              const head = window.headerGeometry.head;
              const active = window.headerGeometryRegistrations.filter(item => item.active && (item.target === head || head.contains(item.target)));
              return { head: active.filter(item => item.target === head).map(item => item.type).sort(), children: active.filter(item => item.target !== head).map(item => item.type) };
          });
          assert.deepEqual(counts.head, ['dragend', 'dragleave', 'dragover', 'dragstart', 'drop', 'pointerdown', 'pointerover', 'pointerout'].sort());
          assert.deepEqual(counts.children, []);
      });
      await test('delegation: native group drag moves leaves and fixed/noDrag sources stay protected', async () => {
          const dragPage = browserEngine === 'webkit' ? await openHeaderPage() : page;
          const headers = dragPage.locator('#header-headerGeometry .hgx__header-row').first().locator('.hgx__header-cell');
          try {
              await mount([{ bind: 'a', text: ['Group', 'A'], width: 150 }, { bind: 'b', text: ['Group', 'B'], width: 160 }, { bind: 'c', text: ['Other', 'C'], width: 170 }], {}, dragPage);
              await headers.nth(0).dragTo(headers.nth(1), { targetPosition: { x: 160, y: 12 } });
              assert.deepEqual(await binds(dragPage), ['c', 'a', 'b']);
              await mount([{ bind: 'a', text: 'Fixed', width: 150, fixed: true }, { bind: 'b', text: 'No drag', width: 160, noDrag: true }, { bind: 'c', text: 'Free', width: 170 }], {}, dragPage);
              assert.deepEqual(await headers.evaluateAll(cells => cells.map(cell => cell.draggable)), [false, false, true]);
              await headers.nth(2).dragTo(headers.nth(0), { targetPosition: { x: 10, y: 12 } });
              assert.deepEqual(await binds(dragPage), ['a', 'b', 'c']);
          } finally {
              if (dragPage !== page) await dragPage.close();
          }
      });
      await test('delegation: nested drag targets resolve their Header and lower-row drop boundaries', async () => {
          await mount([{ bind: 'a', text: ['Alpha', 'A'], width: 150 }, { bind: 'b', text: ['Beta', 'B'], width: 160 }, { bind: 'c', text: ['Gamma', 'C'], width: 170 }]);
          const handled = await page.evaluate(() => {
              const state = window.headerGeometry, source = state.head.querySelectorAll('.hgx__header-row')[0].children[0];
              const target = state.head.querySelectorAll('.hgx__header-row')[1].children[2];
              const child = document.createElement('i');
              source.prepend(child);
              const inner = document.createElement('i');
              target.prepend(inner);
              const dataTransfer = new DataTransfer();
              child.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer }));
              const rect = target.getBoundingClientRect(), options = { bubbles: true, cancelable: true, dataTransfer, clientX: rect.right - 4 };
              const over = new DragEvent('dragover', options);
              inner.dispatchEvent(over);
              inner.dispatchEvent(new DragEvent('drop', options));
              return over.defaultPrevented;
          });
          assert.equal(handled, true);
          assert.deepEqual(await binds(), ['b', 'c', 'a']);
      });
      await test('delegation: nested group resizer commits the last leaf once, hidden reopen targets the hidden leaf', async () => {
          await mount([{ bind: 'a', text: ['Hidden', 'A'], width: 0 }, { bind: 'b', text: ['Group', 'B'], width: 150 }, { bind: 'c', text: ['Group', 'C'], width: 170 }]);
          await settle();
          const resize = async (className, delta, ending = 'pointerup') => page.evaluate(({ className, delta, ending }) => {
              const state = window.headerGeometry, group = state.head.querySelector('.hgx__header-row .hgx__header-cell[data-column-start="1"]');
              const handle = group.querySelector(className), child = document.createElement('i');
              handle.append(child);
              child.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 100 }));
              document.dispatchEvent(new PointerEvent('pointermove', { clientX: 100 + delta }));
              const interim = [0, 1, 2].map(index => state.grid.getColumnDefinition(index).width);
              document.dispatchEvent(new PointerEvent(ending, { clientX: 100 + delta }));
              return interim;
          }, { className, delta, ending });
          assert.deepEqual(await resize('.hgx__column-resizer', 30), [0, 150, 170]);
          await settle();
          assert.deepEqual(await page.evaluate(() => window.headerGeometry.resizes), [{ col: 2, oldWidth: 170, newWidth: 200 }]);
          await resize('.hgx__column-reopen', 45);
          await settle();
          assert.deepEqual(await page.evaluate(() => window.headerGeometry.resizes.at(-1)), { col: 0, oldWidth: 0, newWidth: 45 });
          await resize('.hgx__column-resizer', 60, 'pointercancel');
          await settle();
          assert.equal(await page.evaluate(() => window.headerGeometry.grid.getColumnDefinition(2).width), 200);
          assert.equal(await page.evaluate(() => window.headerGeometry.resizes.length), 2);
      });
      await test('delegation: real mouse resize keeps the guide during movement and commits one callback on release', async () => {
          await mount();
          await settle();
          const handle = root.locator('.hgx__header-row').first().locator('.hgx__column-resizer').first();
          const rect = await handle.boundingBox();
          assert.ok(rect);
          const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + 35, y, { steps: 4 });
          assert.equal(await page.evaluate(() => window.headerGeometry.grid.getColumnDefinition(0).width), 150);
          assert.equal(await root.locator('.hgx__resize-guide').isVisible(), true);
          await page.mouse.up();
          await settle();
          assert.deepEqual(await page.evaluate(() => window.headerGeometry.resizes), [{ col: 0, oldWidth: 150, newWidth: 185 }]);
      });
      await test('delegation: disable and destroy cancel active resize, detach Header listeners and ignore old DOM', async () => {
          await mount();
          await settle();
          const result = await page.evaluate(() => {
              const state = window.headerGeometry, head = state.head;
              const handle = head.querySelector('.hgx__column-resizer');
              const start = () => { handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 100 })); document.dispatchEvent(new PointerEvent('pointermove', { clientX: 200 })); };
              start();
              state.grid.setEnabled(false);
              document.dispatchEvent(new PointerEvent('pointerup', { clientX: 200 }));
              const width = state.grid.getColumnDefinition(0).width;
              state.grid.setEnabled(true);
              const current = head.querySelector('.hgx__column-resizer');
              current.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 100 }));
              state.grid.destroy();
              document.dispatchEvent(new PointerEvent('pointermove', { clientX: 300 }));
              document.dispatchEvent(new PointerEvent('pointerup', { clientX: 300 }));
              handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 100 }));
              return { width, resizes: state.resizes.length, listeners: window.headerGeometryRegistrations.filter(item => item.active && item.target === head).length, children: state.wrapper.children.length };
          });
          assert.deepEqual(result, { width: 150, resizes: 0, listeners: 0, children: 0 });
          await settle();
      });
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ passed: results.length, results, pageErrors: errors }, null, 2));
  }
  finally {
      await browser.close();
  }

}

// Scheduled rendering and event DOM consistency
{
  const base = process.env.HGRID_BROWSER_BASE;
  const sourceUrl = '/@fs/' + fileURLToPath(new URL('../../../src/', import.meta.url)).replaceAll('\\', '/');
  const browser = await chromium.launch({ channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', headless: true });
  const results = [];
  try {
      const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/__filter_blank', route => route.fulfill({ contentType: 'text/html',
          body: '<!doctype html><html><head></head><body></body></html>' }));
      await page.goto(`${base}/__filter_blank`);
      await page.addStyleTag({ url: `${base}${sourceUrl}HGridX.css` });
      const columns = [{ text: 'First', bind: 'name', width: 120 }, { text: 'Second', bind: 'name', width: 180 }];
      const rows = [{ name: 'Ada' }, { name: 'Grace' }];
      const mount = (fixture = {}) => page.evaluate(async ({ columns, rows, sourceUrl }) => {
          window.filterState?.grid.destroy();
          window.filterState?.wrapper.remove();
          const { HGridX, HGridXStore } = await import(sourceUrl + 'index.ts');
          const wrapper = document.createElement('div');
          wrapper.id = 'filter-state';
          wrapper.style.cssText = 'width:700px;height:350px;margin:20px';
          document.body.prepend(wrapper);
          const store = new HGridXStore(rows, { id: 'number', name: 'string', team: 'string', other: 'string' });
          const grid = new HGridX(columns, store, { columnDraggable: true, rowHeight: 24 });
          grid.mount(wrapper);
          const resizes = [];
          grid.on('columnResize', event => resizes.push({ col: event.col, oldWidth: event.oldWidth, newWidth: event.newWidth,
              text: grid.getColumnDefinition(event.col)?.text,
              domWidth: wrapper.querySelector('.hgx__cell[data-column-index="' + event.col + '"]')?.style.width }));
          window.filterState = { grid, store, wrapper, resizes };
      }, { columns, rows, sourceUrl, ...fixture });
      const root = page.locator('#filter-state');
      const inputs = () => root.locator('.hgx__filter-input');
      const drafts = () => inputs().evaluateAll(elements => elements.map(element => element.value));
      const headers = () => root.locator('.hgx__header-row').first().locator('.hgx__header-cell');
      const option = index => root.locator('.hgx__header-option').nth(index);
      const command = async (index, action) => { await option(index).click(); await root.locator(`[data-action="${action}"]`).click(); };
      const openFilter = async (index) => { await command(index, 'filter'); };
      const popup = () => root.locator('.hgx__filter-popup');
      const checks = () => popup().locator('.hgx__filter-popup-list input[type="checkbox"]');
      const checked = () => checks().evaluateAll(elements => elements.map(element => ({ value: element.dataset.value, checked: element.checked })));
      const select = async (index, value) => {
          await openFilter(index);
          for (const checkbox of await checks().all())
              await checkbox.setChecked(await checkbox.getAttribute('data-value') === value);
          await popup().locator('.hgx__filter-popup-apply').click();
      };
      const reorder = async () => {
          await headers().nth(1).dragTo(headers().nth(0), { targetPosition: { x: 3, y: 12 } });
          assert.deepEqual(await page.evaluate(() => [0, 1].map(index => window.filterState.grid.getColumnDefinition(index).text)), ['Second', 'First']);
      };
      const test = async (name, run) => { console.log(`RUN ${name}`); await run(); results.push(name); };
      const instrument = async () => {
          await nextFrame();
          await nextFrame();
          return page.evaluate(() => {
              const state = window.filterState;
              state.grid.pixelAlignment.dispose();
              state.renderCounts = { header: 0, body: 0, values: 0 };
              for (const [method, counter] of [['renderHeader', 'header'], ['renderBodyNow', 'body'], ['refreshRenderedRows', 'values']]) {
                  const original = state.grid[method].bind(state.grid);
                  state.grid[method] = (...args) => { state.renderCounts[counter]++; return original(...args); };
              }
          });
      };
      const nextFrame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      await test('scheduler: N Store edits render values once and preserve focused Header input', async () => {
          await mount();
          await instrument();
          await inputs().first().focus();
          const before = await page.evaluate(() => {
              const state = window.filterState;
              state.input = state.wrapper.querySelector('.hgx__filter-input');
              state.input.value = 'draft';
              state.input.dispatchEvent(new Event('input', { bubbles: true }));
              state.firstCell = state.wrapper.querySelector('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]');
              for (let value = 1; value <= 100; value++)
                  state.store.setValue(0, 'name', `Changed ${value}`);
              return { data: state.store.getValue(0, 'name'), dom: state.firstCell.textContent, counts: { ...state.renderCounts } };
          });
          assert.deepEqual(before, { data: 'Changed 100', dom: 'Ada', counts: { header: 0, body: 0, values: 0 } });
          await nextFrame();
          assert.deepEqual(await page.evaluate(() => {
              const state = window.filterState;
              return { dom: state.firstCell.textContent, counts: state.renderCounts,
                  focus: document.activeElement === state.input, value: state.input.value,
                  identity: state.firstCell === state.wrapper.querySelector('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]') };
          }), { dom: 'Changed 100', counts: { header: 0, body: 0, values: 1 }, focus: true, value: 'draft', identity: true });
      });
      await test('scheduler: N added rows and mixed values render Body once', async () => {
          await mount();
          await instrument();
          const before = await page.evaluate(() => {
              const state = window.filterState;
              for (let value = 0; value < 40; value++) {
                  const row = state.store.addRow();
                  state.store.setValue(row, 'name', `Created ${value}`);
              }
              return { count: state.store.getRowCount(), counts: { ...state.renderCounts } };
          });
          assert.deepEqual(before, { count: 42, counts: { header: 0, body: 0, values: 0 } });
          await nextFrame();
          assert.deepEqual(await page.evaluate(() => {
              const state = window.filterState;
              return { counts: state.renderCounts, last: state.wrapper.querySelector('.hgx__data-row[data-row-index="41"] .hgx__cell[data-column-index="0"]')?.textContent,
                  aria: state.wrapper.querySelector('[role="grid"]').getAttribute('aria-rowcount') };
          }), { counts: { header: 0, body: 1, values: 0 }, last: 'Created 39', aria: '42' });
      });
      await test('scheduler: menu sort renders once before its completion handler', async () => {
          await mount();
          await instrument();
          await page.evaluate(() => {
              const state = window.filterState;
              state.completed = [];
              state.grid.setToastMessageHandler(() => state.completed.push({ counts: { ...state.renderCounts },
                  first: state.wrapper.querySelector('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]')?.textContent }));
          });
          await command(0, 'sort-desc');
          await nextFrame();
          assert.deepEqual(await page.evaluate(() => window.filterState.completed), [{ counts: { header: 0, body: 1, values: 0 }, first: 'Grace' }]);
          assert.deepEqual(await page.evaluate(() => window.filterState.renderCounts), { header: 0, body: 1, values: 0 });
      });
      await test('scheduler: public redraw is synchronous and destroy drops queued work', async () => {
          await mount();
          await instrument();
          const synchronous = await page.evaluate(() => {
              const state = window.filterState;
              state.store.setValue(0, 'name', 'Immediate');
              state.grid.redrawBody();
              return { counts: { ...state.renderCounts }, first: state.wrapper.querySelector('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]')?.textContent };
          });
          assert.deepEqual(synchronous, { counts: { header: 0, body: 1, values: 0 }, first: 'Immediate' });
          await nextFrame();
          assert.deepEqual(await page.evaluate(() => window.filterState.renderCounts), synchronous.counts);
          await page.evaluate(() => { const state = window.filterState; state.store.addRow(); state.grid.destroy(); });
          await nextFrame();
          assert.deepEqual(await page.evaluate(() => ({ children: window.filterState.wrapper.children.length, counts: window.filterState.renderCounts })), { children: 0, counts: synchronous.counts });
      });
      await test('scheduler: stale click coordinates never dispatch a null element after pending load', async () => {
          await mount();
          await instrument();
          const result = await page.evaluate(() => {
              const { grid, store, wrapper } = window.filterState;
              const rows = Array.from({ length: 100 }, (_, id) => ({ name: `Before ${id}` }));
              store.loadData(rows);
              grid.redrawBody();
              grid.ensureCellVisible(80, 0);
              const received = [];
              grid.on('cellClick', event => received.push({ type: event.type, text: event.element?.textContent }));
              grid.on('cellDblClick', event => received.push({ type: event.type, text: event.element?.textContent }));
              const old = wrapper.querySelector('.hgx__data-row[data-row-index="80"] .hgx__cell[data-column-index="0"]');
              assertCell(old);
              store.loadData(rows.map((_, id) => ({ name: `After ${id}` })));
              old.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
              const absentCount = received.length;
              const retained = wrapper.querySelector('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]');
              store.loadData([{ name: 'Current' }]);
              retained.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
              const retainedEvent = received.at(-1);
              grid.on('cellSelectionChange', () => { store.loadData([]); grid.redrawBody(); });
              wrapper.querySelector('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
              return { absentCount, retainedEvent, total: received.length };
              function assertCell(cell) { if (!cell)
                  throw new Error('row 80 must be rendered before load'); }
          });
          assert.deepEqual(result, { absentCount: 0, retainedEvent: { type: 'cellDblClick', text: 'Current' }, total: 1 });
      });
      await test('scheduler: reload permits the same coordinate to regain selected, active and ARIA state', async () => {
          await mount();
          await instrument();
          const cell = () => root.locator('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]');
          await cell().click();
          await page.evaluate(async () => {
              const { store } = window.filterState;
              store.loadData([]);
              await new Promise(resolve => requestAnimationFrame(resolve));
              store.loadData([{ name: 'Reloaded' }, { name: 'Other' }]);
              await new Promise(resolve => requestAnimationFrame(resolve));
          });
          await cell().click();
          assert.deepEqual(await cell().evaluate(element => ({ selected: element.classList.contains('hgx__cell--selected'),
              active: element.classList.contains('hgx__cell--active'), ariaSelected: element.getAttribute('aria-selected'),
              activeDescendant: element.closest('[role="grid"]').getAttribute('aria-activedescendant') === element.id,
              header: element.closest('.hgx').querySelector('.hgx__header-cell[data-column-start="0"]').classList.contains('hgx__header-cell--selected') })), { selected: true, active: true, ariaSelected: 'true', activeDescendant: true, header: true });
      });
      await page.evaluate(() => window.filterState.grid.destroy());
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ passed: results.length, results, pageErrors: errors }, null, 2));
  }
  finally {
      await browser.close();
  }

}
