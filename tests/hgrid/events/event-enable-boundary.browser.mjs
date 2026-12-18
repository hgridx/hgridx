import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from '../fixtures/browser-page.mjs';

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
    wrapper.id = 'event-control-check';
    wrapper.style.cssText = 'width: 600px; height: 500px;';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({name: `Person ${id}`, id})));
    const grid = new HGridX([{bind: 'name', text: 'Name', width: 200}, {bind: 'id', text: 'ID', width: 150}], store, {columnDraggable: true});
    grid.mount(wrapper);
    const state = window.eventControlCheck = {grid, store, filters: 0, callbacks: 0, listeners: new Map()};
    for (const type of ['cellSelectionChange', 'cellClick', 'headerRender', 'columnResize', 'verticalScroll', 'horizontalScroll']) grid.on(type, () => { state.callbacks++; });
    grid.on('filterRow', () => { state.filters++; });
    const add = document.addEventListener.bind(document), remove = document.removeEventListener.bind(document);
    state.add = add; state.remove = remove;
    document.addEventListener = (type, handler, options) => {
      if (['pointermove', 'pointerup', 'pointercancel'].includes(type)) {
        if (!state.listeners.has(type)) state.listeners.set(type, new Set());
        state.listeners.get(type).add(handler);
      }
      return add(type, handler, options);
    };
    document.removeEventListener = (type, handler, options) => { state.listeners.get(type)?.delete(handler); return remove(type, handler, options); };
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const enable = async value => {
    assert.equal(await page.evaluate(enabled => {
      const {grid} = window.eventControlCheck;
      grid.setEnabled(enabled);
      return grid.isEnabled();
    }, value), value);
  };
  const state = () => page.evaluate(() => ({rows: window.eventControlCheck.store.getRowCount(), filters: window.eventControlCheck.filters,
    callbacks: window.eventControlCheck.callbacks, pointers: [...window.eventControlCheck.listeners.values()].reduce((n, set) => n + set.size, 0)}));
  const root = page.locator('#event-control-check .hgx');
  const nameInput = page.locator('#event-control-check .hgx__filter-input').first();
  await enable(false);
  await nameInput.fill('1'); await nameInput.press('Enter'); await root.focus();
  assert.deepEqual(await state(), {rows: 100, filters: 0, callbacks: 0, pointers: 0});
  await page.locator('#event-control-check .hgx__header-option').first().click();
  assert.equal(await page.locator('#event-control-check .hgx__option-menu:visible').count(), 0);
  await enable(true);
  assert.equal(await nameInput.inputValue(), '');
  await nameInput.fill('1'); await nameInput.press('Enter');
  assert.equal((await state()).rows, 19);
  assert.equal((await state()).filters, 19);
  await page.evaluate(() => { window.eventControlCheck.grid.resetHeaderOption(); window.eventControlCheck.grid.openHeaderOption(); });
  await page.locator('#event-control-check .hgx__header-option').first().click();
  await page.locator('#event-control-check [data-action="filter"]').click();
  await page.evaluate(() => {
    window.eventControlCheck.apply = document.querySelector('#event-control-check .hgx__filter-popup-apply');
    window.eventControlCheck.checkbox = document.querySelector('#event-control-check .hgx__filter-popup-list input');
  });
  const popup = page.locator('#event-control-check .hgx__filter-popup');
  const handle = await page.locator('#event-control-check .hgx__filter-popup-resizer').boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down(); await page.mouse.move(handle.x + 35, handle.y + 35);
  const resized = await popup.evaluate(element => [element.style.width, element.style.height]);
  await enable(false);
  const disabled = await state();
  assert.equal(disabled.pointers, 0);
  await page.mouse.move(900, 700); await page.mouse.up();
  await page.evaluate(() => {
    window.eventControlCheck.checkbox.checked = false;
    window.eventControlCheck.checkbox.dispatchEvent(new Event('change', {bubbles: true}));
    window.eventControlCheck.apply.click();
  });
  assert.deepEqual(await popup.evaluate(element => [element.style.width, element.style.height]), resized);
  assert.equal(await popup.isVisible(), false);
  assert.deepEqual(await state(), disabled);
  await enable(true);
  const width = await page.evaluate(() => window.eventControlCheck.grid.getColumnDefinition(0).width);
  const columnHandle = await page.locator('#event-control-check .hgx__column-resizer').first().boundingBox();
  await page.mouse.move(columnHandle.x + columnHandle.width / 2, columnHandle.y + 10);
  await page.mouse.down(); await page.mouse.move(columnHandle.x + 50, columnHandle.y + 10);
  await enable(false); await page.mouse.up();
  assert.equal(await page.evaluate(() => window.eventControlCheck.grid.getColumnDefinition(0).width), width);
  assert.equal((await state()).pointers, 0);
  await enable(true);
  const firstCell = await page.locator('#event-control-check .hgx__cell').first().boundingBox();
  await page.mouse.move(firstCell.x + 5, firstCell.y + 10); await page.mouse.down();
  await page.mouse.move(firstCell.x + 15, firstCell.y + 10);
  await enable(false);
  const beforeMove = await page.evaluate(() => window.eventControlCheck.grid.getSelectedCells());
  const callbacks = (await state()).callbacks;
  await page.mouse.move(firstCell.x + 250, firstCell.y + 60); await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => window.eventControlCheck.grid.getSelectedCells()), beforeMove);
  assert.equal((await state()).callbacks, callbacks);
  assert.equal((await state()).pointers, 0);
  const headers = page.locator('#event-control-check .hgx__header-cell');
  await headers.first().dragTo(headers.nth(1), {targetPosition: {x: 140, y: 10}});
  assert.deepEqual(await page.evaluate(() => [0, 1].map(index => window.eventControlCheck.grid.getColumnBind(index))), ['name', 'id']);
  await enable(true);
  await page.locator('#event-control-check .hgx__header-option').first().click();
  await page.locator('#event-control-check [data-action="filter"]').click();
  await page.locator('#event-control-check .hgx__filter-popup-list input').first().uncheck();
  await page.locator('#event-control-check .hgx__filter-popup-apply').click();
  assert.equal((await state()).rows, 99);
  assert.equal(await page.evaluate(() => {
    const {grid, add, remove} = window.eventControlCheck;
    grid.destroy(); document.addEventListener = add; document.removeEventListener = remove;
    return grid.isEnabled();
  }), false);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), disabledTextAndCallbacks: true, textReenabled: true,
    popupResizeAndStaleApplyCanceled: true, columnResizeCanceled: true, selectionAndReorderCanceled: true,
    checkboxReenabled: true, pageErrors: errors}, null, 2));
} finally { await browser.close(); }
