import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import {chromium} from 'playwright';

const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)),
  logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []}, server: {host: '127.0.0.1', port: 0, watch: null}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({headless: true, channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'});
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__nested', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><body style="margin:0">'}));
  await page.goto(`${base}/__nested`);
  await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'width:420px;height:280px;margin:20px';
    document.body.append(wrapper);
    const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id, name: `N${id}`, other: `O${id}`})));
    const grid = new HGridX([{bind: 'id', text: 'ID', fixed: true, width: 80},
      {bind: 'other', text: 'Hidden', width: 0}, {bind: 'name', text: ['Group', 'Name'], width: 180},
      {bind: 'other', text: ['Group', 'Other'], width: 220, noSelect: true}], store, {overscanRows: 2});
    const events = [], failures = [];
    for (const type of ['cellSelectionChange', 'cellClick', 'cellDblClick', 'headerClick', 'headerDblClick']) grid.on(type, event => {
      const check = (v, m) => {if (!v) failures.push(m);};
      check(event.grid === grid && Object.isFrozen(event), 'snapshot');
      check(event.element instanceof HTMLElement && event.element.tagName === 'DIV' && wrapper.contains(event.element), 'owned div');
      if (type.startsWith('cell')) {
        check(Number(event.element.parentElement.dataset.rowIndex) === event.row && Number(event.element.dataset.columnIndex) === event.col, 'logical coordinates');
        if (type === 'cellSelectionChange') check(store.getRowPosition() === event.row && event.element.classList.contains('hgx__cell--active'), 'state before selection callback');
        else check(event.value === store.getValue(event.row, grid.getColumnDefinition(event.col).bind), 'latest raw');
      }
      events.push({type, row: event.row, col: event.col, target: event.originalEvent?.target?.tagName, value: event.value});
    });
    grid.mount(wrapper);
    const addIcon = element => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '18'); svg.setAttribute('height', '18'); svg.style.verticalAlign = 'top';
      const rect = document.createElementNS(svg.namespaceURI, 'rect');
      rect.setAttribute('width', '18'); rect.setAttribute('height', '18'); rect.setAttribute('fill', 'teal');
      svg.append(rect); element.append(svg);
    };
    window.nested = {grid, store, wrapper, events, failures, addIcon};
    addIcon(wrapper.querySelector('.hgx__cell[data-column-index="2"]'));
    addIcon(wrapper.querySelector('.hgx__header-cell[data-column-start="2"][data-header-row-index="1"]') ??
      [...wrapper.querySelectorAll('.hgx__header-cell')].find(e => e.dataset.headerText === 'Name'));
  });
  const state = () => page.evaluate(() => ({events: nested.events, failures: nested.failures, selected: nested.grid.getSelectedCells()}));
  await page.locator('.hgx__cell svg rect').click();
  assert.deepEqual((await state()).selected, [[0, 2]], 'SVG child selects its owning cell');
  assert.deepEqual((await state()).events.map(e => e.type), ['cellSelectionChange', 'cellClick']);
  await page.locator('.hgx__cell svg rect').dblclick();
  assert.equal((await state()).events.filter(e => e.type === 'cellDblClick').length, 1);
  await page.locator('.hgx__header-cell svg rect').click();
  await page.locator('.hgx__header-cell svg rect').dblclick();
  assert.equal((await state()).events.filter(e => e.type === 'headerDblClick').length, 1);
  await page.evaluate(async () => {
    nested.grid.ensureCellVisible(500, 2);
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const cell = nested.wrapper.querySelector('.hgx__data-row[data-row-index="500"] .hgx__cell[data-column-index="2"]');
    nested.addIcon(cell); nested.events.length = 0;
  });
  await page.locator('.hgx__data-row[data-row-index="500"] svg rect').click();
  assert.deepEqual((await state()).selected, [[500, 2]]);
  assert.equal((await state()).events.at(-1).value, 'N500');
  const before = (await state()).events.length;
  await page.evaluate(() => nested.grid.setEnabled(false));
  await page.locator('.hgx__data-row[data-row-index="500"] svg rect').click();
  assert.equal((await state()).events.length, before);
  await page.evaluate(() => {nested.grid.setEnabled(true); nested.grid.redrawAll();});
  await page.evaluate(() => {
    const old = nested.wrapper.querySelector('.hgx__cell');
    nested.grid.redrawBody();
    const count = nested.events.length;
    old.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    if (count !== nested.events.length) nested.failures.push('detached dispatch');
  });
  assert.deepEqual((await state()).failures, []);
  await page.evaluate(async () => {
    nested.wrapper.style.height = '600px';
    nested.grid.setColumnWidth(2, 190);
    nested.grid.setHorizontalScrollPosition(70);
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  });
  const option = page.locator('.hgx__header-option[data-column-index="2"]');
  const headerEvents = () => page.evaluate(() => nested.events.filter(e => e.type.startsWith('header')).length);
  const headersBefore = await headerEvents();
  await option.click();
  await page.locator('[data-action="filter"]').click();
  const popup = await page.locator('.hgx__filter-popup').boundingBox();
  const overlay = await page.locator('.hgx__dimmed').boundingBox();
  assert.ok(popup && overlay && popup.x >= overlay.x - 1 && popup.y >= overlay.y - 1 &&
    popup.x + popup.width <= overlay.x + overlay.width + 1 && popup.y + popup.height <= overlay.y + overlay.height + 1,
    'grouped scrolled Header popup stays inside its overlay');
  await page.locator('.hgx__filter-search').fill('N500');
  await page.locator('.hgx__filter-search').press('Control+a');
  assert.deepEqual((await state()).selected, [[500, 2]], 'popup input does not run Grid select-all');
  await page.getByRole('button', {name: 'Close filter values popup', exact: true}).click();
  assert.equal(await headerEvents(), headersBefore, 'option controls do not emit Header cell callbacks');
  await option.click();
  await page.locator('[data-action="sort-desc"]').click();
  assert.equal(await page.evaluate(() => nested.store.getValue(0, 'name')), 'N999');
  assert.deepEqual((await state()).failures, []);
  await page.evaluate(() => nested.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({pass: true, svgChildSelectionAndCallbacks: true, groupedHeader: true, recycledCoordinates: true,
    domBeforeCallback: true, disabledAndDetached: true, groupedScrolledPopupAndSort: true, pageErrors: 0}));
} finally {await browser?.close(); await server.close();}
