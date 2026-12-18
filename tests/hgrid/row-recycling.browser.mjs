import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)),
  logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []},
  server: {host: '127.0.0.1', port: 0, strictPort: false, watch: null}});
let browser;
try {
  await server.listen();
  const channel = process.env.HGRID_BROWSER_CHANNEL ?? 'msedge';
  browser = await chromium.launch({headless: true, ...(channel ? {channel} : {})});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__row_recycling', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><html><body></body></html>'}));
  await page.goto(`${base}/__row_recycling`);
  await page.addStyleTag({url: `${base}/src/HGridX.css`});
  const result = await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const check = (condition, message) => { if (!condition) throw new Error(message); };
    const settle = async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); };
    const store = new HGridXStore(Array.from({length: 100000}, (_, id) => ({id, checked: id < 20, group: id < 20 ? 'same' : `group${id}`})));
    const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:300px'; document.body.append(wrapper);
    const grid = new HGridX([
      {bind: 'id', fixed: true, color: ({row}) => row < 20 ? 'red' : row % 2 ? '' : 'invalid-color',
        backgroundColor: ({row}) => row % 2 === 0 ? (row < 20 ? 'blue' : '') : (row < 20 ? 'green' : 'invalid-color')},
      {bind: 'checked', text: 'Checked', displayType: 'checkbox'},
      {bind: 'group', suppress: 1}, {bind: 'id', width: 0},
      {bind: 'id', displayType: 'number', backgroundColor: ({row}) => row % 2 === 0 ? 'yellow' : ''}
    ], store, {overscanRows: 0});
    grid.mount(wrapper); grid.selectCell(0, 0); await settle();
    const viewport = wrapper.querySelector('.hgx__viewport');
    const rows = () => [...wrapper.querySelectorAll('.hgx__data-row')];
    const originalRows = rows(), inputs = originalRows.map(row => row.querySelector('input'));
    const textNodes = originalRows.map(row => row.children[0].firstChild);
    const firstId = originalRows[0].children[0].id;
    const snapshot = () => rows().map(row => ({index: row.dataset.rowIndex, aria: row.getAttribute('aria-rowindex'),
      cells: [...row.children].map(cell => ({text: cell.textContent, checked: cell.querySelector('input')?.checked,
        id: cell.id, row: cell.parentElement.dataset.rowIndex, col: cell.dataset.columnIndex, ariaRow: cell.getAttribute('aria-rowindex'),
        ariaCol: cell.getAttribute('aria-colindex'), selected: cell.getAttribute('aria-selected'),
        classes: [...cell.classList].sort(), style: Object.fromEntries([...cell.style].map(key => [key, cell.style.getPropertyValue(key)]).sort())}))}));
    let created = 0;
    let rowMutations = 0;
    const observer = new MutationObserver(records => { rowMutations += records.length; });
    observer.observe(originalRows[0].parentElement, {childList: true});
    const create = document.createElement.bind(document);
    document.createElement = function(tag, ...args) { if (['div', 'input'].includes(tag)) created++; return create(tag, ...args); };
    try { viewport.scrollTop = 2424; await settle(); } finally { document.createElement = create; observer.disconnect(); }
    check(created === 0, `scroll created ${created} TR/TD/input nodes`);
    check(rowMutations === 0, `full-window jump moved ${rowMutations} rows`);
    check(rows().every(row => originalRows.includes(row)), 'row identity lost');
    for (const row of rows()) {
      const index = Number(row.dataset.rowIndex), cell = row.children[0];
      check(cell.textContent === String(index), 'stale value');
      check(textNodes.includes(cell.firstChild), 'text node identity lost');
      check(cell.style.color === '' && getComputedStyle(cell).backgroundColor === 'rgb(255, 255, 255)', 'stale callback/fixed style');
      check(!cell.classList.contains('hgx__cell--selected') && !cell.classList.contains('hgx__cell--active'), 'stale selection');
      check(cell.getAttribute('aria-selected') === 'false' && cell.getAttribute('aria-rowindex') === null && row.getAttribute('aria-rowindex') === String(index + 1), 'stale ARIA');
      check(inputs.includes(row.children[1].firstElementChild) && !row.children[1].firstElementChild.checked, 'stale checkbox');
      check(row.children[2].textContent === `group${index}` && !row.children[2].classList.contains('hgx__cell--suppressed'), 'stale suppression');
      check(row.children[2].style.borderBottomStyle === '', 'stale border');
      check(row.children[3].dataset.columnIndex === '4', 'hidden column index');
    }
    const normalized = () => snapshot();
    const recycled = normalized(); grid.redrawBody();
    check(JSON.stringify(normalized()) === JSON.stringify(recycled), 'recycled/forced presentation differs');
    viewport.scrollTop = 0; await settle();
    check(rows()[0].children[0].id === firstId && rows()[0].children[0].classList.contains('hgx__cell--active'), 'coordinate ID/active restore');
    check(rows().some(row => row.children[2].classList.contains('hgx__cell--suppressed')), 'suppression restore');
    for (const offset of [2400, 1200000, 2399999, 1200000, 0]) {
      viewport.scrollTop = offset; await settle();
      for (const row of rows()) check(row.children[0].textContent === String(row.dataset.rowIndex), 'reverse/end content');
      const ids = [...wrapper.querySelectorAll('.hgx__cell[id]')];
      check(ids.length <= 1 && ids.every(cell => cell.classList.contains('hgx__cell--active')), 'inactive/duplicate ID');
    }
    viewport.scrollTop = 4800; await settle();
    const clicked = rows()[0].children[0], clickedRow = Number(clicked.parentElement.dataset.rowIndex);
    let event;
    grid.on('cellClick', value => { event = value; });
    clicked.click();
    check(event?.row === clickedRow && event.col === 0 && event.value === clickedRow && event.element === clicked, 'recycled cell event coordinates/value/element');
    const old = rows(); grid.setColumnWidth(3, 80); await settle();
    check(rows().every(row => !old.includes(row) && row.children.length === 5), 'column change reused incompatible rows');
    store.loadData([]); await settle(); check(grid.renderedCellRows.size === 0, 'empty cache');
    store.loadData([{id: 9, checked: false, group: 'loaded'}]); await settle();
    check(rows().length === 1 && rows()[0].children[0].textContent === '9', 'reload');
    grid.destroy(); check(wrapper.children.length === 0 && grid.renderedCellRows.size === 0, 'destroy');
    return {noRowCellInputCreation: true, noFullWindowRowMovement: true, recycledMatchesForced: true, stylesCheckboxSuppression: true,
      selectionAriaAndIds: true, reverseAndEnd: true, delegatedCellEvent: true, columnChangeAndCleanup: true};
  });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: browser.version(), ...result, pageErrors: errors}));
} finally {
  await browser?.close(); await server.close();
}
