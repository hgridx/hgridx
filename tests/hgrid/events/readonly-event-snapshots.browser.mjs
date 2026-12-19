import assert from 'node:assert/strict';
import {dragByMouse} from '../fixtures/cross-browser-input.mjs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from '../fixtures/browser-page.mjs';

const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage(); const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await openGridPage(page); await page.locator('.hgx__cell').first().waitFor();
  await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore} = await import(moduleUrl);
    const wrapper = document.createElement('div'); wrapper.id = 'snapshot-check';
    wrapper.style.cssText = 'width: 600px; height: 350px;'; document.body.prepend(wrapper);
    const rows = Array.from({length: 3}, (_, id) => ({id, detail: {code: `value-${id}`}}));
    const grid = new HGridX([{bind: 'id', text: 'ID'}, {bind: 'detail', text: 'Detail'}], new HGridXStore(rows));
    grid.mount(wrapper);
    const state = window.snapshotCheck = {grid, rows, errors: [], selections: [], headers: [], filterRows: [], values: []};
    grid.on('error', function(event) { 'use strict'; event.source = 'corrupt'; });
    grid.on('error', event => state.errors.push({source: event.source, frozen: Object.isFrozen(event)}));
    grid.on('cellSelectionChange', event => event.selectedCells.push([999, 999]));
    grid.on('cellSelectionChange', function(event) { 'use strict'; event.selectedCells[0][0] = 999; });
    grid.on('cellSelectionChange', function(event) { 'use strict'; event.row = 999; });
    grid.on('cellSelectionChange', event => state.selections.push({event, frozen: Object.isFrozen(event),
      listFrozen: Object.isFrozen(event.selectedCells), tupleFrozen: Object.isFrozen(event.selectedCells[0]),
      gridFrozen: Object.isFrozen(event.grid), originalFrozen: Object.isFrozen(event.originalEvent)}));
    grid.on('headerRender', event => event.headerCells.push({col: 999}));
    grid.on('headerRender', function(event) { 'use strict'; event.headerCells[0].col = 999; });
    grid.on('headerRender', event => state.headers.push({count: event.headerCells.length,
      col: event.headerCells[0].col, listFrozen: Object.isFrozen(event.headerCells),
      itemFrozen: Object.isFrozen(event.headerCells[0]), domFrozen: Object.isFrozen(event.headerCells[0].element)}));
    grid.on('cellClick', function(event) { 'use strict'; event.value = 'corrupt'; });
    grid.on('cellClick', event => {
      if (event.col === 1) state.values.push({same: event.value === rows[event.row].detail, frozen: Object.isFrozen(event.value)});
    });
    grid.on('filterRow', function(event) { 'use strict'; event.rowIndex = 999; });
    grid.on('filterRow', event => { state.filterRows.push({index: event.rowIndex, same: event.rowData === rows[event.rowIndex], frozen: Object.isFrozen(event.rowData)}); return false; });
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const cell = (row, col) => page.locator(`#snapshot-check .hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
  await cell(0, 0).click(); await cell(1, 0).click(); await page.keyboard.press('Control+a');
  const snapshots = await page.evaluate(() => window.snapshotCheck.selections.map(item => ({cells: item.event.selectedCells, row: item.event.row,
    frozen: item.frozen, listFrozen: item.listFrozen, tupleFrozen: item.tupleFrozen, gridFrozen: item.gridFrozen, originalFrozen: item.originalFrozen})));
  assert.deepEqual(snapshots[0].cells, [[0, 0]]); assert.deepEqual(snapshots[1].cells, [[1, 0]]); assert.equal(snapshots[2].cells.length, 6);
  assert.ok(snapshots.every(item => item.frozen && item.listFrozen && item.tupleFrozen && !item.gridFrozen && !item.originalFrozen));
  await page.evaluate(() => window.snapshotCheck.grid.redrawAll());
  const header = await page.evaluate(() => window.snapshotCheck.headers.at(-1));
  assert.deepEqual(header, {count: 2, col: 0, listFrozen: true, itemFrozen: true, domFrozen: false});
  await cell(0, 1).click();
  assert.deepEqual(await page.evaluate(() => window.snapshotCheck.values), [{same: true, frozen: false}]);
  const input = page.locator('#snapshot-check .hgx__filter-input').first();
  await input.fill('1'); await input.press('Enter');
  assert.deepEqual(await page.evaluate(() => window.snapshotCheck.filterRows), [{index: 1, same: true, frozen: false}]);
  const errors = await page.evaluate(() => window.snapshotCheck.errors);
  assert.ok(errors.every(error => error.frozen));
  assert.equal(errors.filter(error => error.source === 'cellSelectionChange').length, 12);
  assert.equal(errors.filter(error => error.source === 'headerRender').length, 2);
  assert.equal(errors.filter(error => error.source === 'filterRow').length, 1);
  await page.evaluate(() => window.snapshotCheck.grid.destroy());
  assert.deepEqual(pageErrors, []);
  console.log(JSON.stringify({browser: await browser.version(), selectionAndHeaderSnapshots: true, mutationErrorsIsolated: true,
    retainedSnapshotStable: true, fullSelectionSnapshot: true, filterAndErrorPayloads: true, liveReferencesPreserved: true, pageErrors}, null, 2));
} finally { await browser.close(); }

// Presentation dependencies, DOM reuse and lifecycle
{
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await openGridPage(page);
        const result = await page.evaluate(async (moduleUrl) => {
            const { HGridX, HGridXStore } = await import(moduleUrl);
            const check = (value, message) => {
                if (!value)
                    throw new Error(message);
            };
            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'width:700px;height:500px';
            document.body.prepend(wrapper);
            const store = new HGridXStore(Array.from({ length: 100 }, (_, id) => ({ id, flag: false, group: String(id), checked: true })));
            const grid = new HGridX([{ bind: 'group', suppress: 1, color: ({ store }) => store.getValue(99, 'flag') ? 'red' : 'blue',
                    backgroundColor: ({store, row}) => row % 2 === 0 ? (store.getValue(2, 'flag') ? 'green' : 'white') : (store.getValue(99, 'flag') ? 'yellow' : 'gray') },
                { bind: 'checked', displayType: 'checkbox' }], store, { overscanRows: 0 });
            grid.mount(wrapper);
            // Initial observation is separate from the Store value refresh under test.
            for (let frame = 0; frame < 4; frame++) {
                await new Promise(resolve => requestAnimationFrame(resolve));
            }
            const cell = (row, col) => wrapper.querySelector(`.hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
            const input = cell(0, 1).firstChild;
            const mutations = [];
            const observer = new MutationObserver(records => mutations.push(...records));
            const takeMutations = () => [...mutations.splice(0), ...observer.takeRecords()];
            observer.observe(wrapper.querySelector('.hgx__body'), { childList: true, subtree: true });
            store.setValue(99, 'id', 199);
            await new Promise(resolve => requestAnimationFrame(resolve));
            check(takeMutations().length === 0, 'independent offscreen change replaced nodes');
            store.setValue(99, 'flag', true);
            await new Promise(resolve => requestAnimationFrame(resolve));
            check(cell(0, 0).style.color === 'red', 'offscreen style');
            check(cell(1, 0).style.backgroundColor === 'yellow', 'odd background');
            store.setValue(2, 'flag', true);
            await new Promise(resolve => requestAnimationFrame(resolve));
            check(cell(0, 0).style.backgroundColor === 'green', 'visible dependency');
            check(takeMutations().length === 0, 'unchanged presentation replaced nodes');
            store.setValue(1, 'group', '0');
            await new Promise(resolve => requestAnimationFrame(resolve));
            check(cell(0, 0).style.borderBottomStyle === 'none', 'merge border');
            store.setValue(1, 'group', '1');
            await new Promise(resolve => requestAnimationFrame(resolve));
            check(cell(0, 0).style.borderBottomStyle === '', 'split border');
            store.setValue(0, 'checked', false);
            await new Promise(resolve => requestAnimationFrame(resolve));
            check(cell(0, 1).firstChild === input && !input.checked, 'checkbox identity');
            observer.disconnect();
            const cacheMatches = () => {
                const cells = [...grid.renderedCellRows.values()].flat().filter(Boolean);
                check(cells.length === wrapper.querySelectorAll('.hgx__cell').length && cells.every(e => e.isConnected), 'cache mismatch');
            };
            cacheMatches();
            grid.ensureCellVisible(70, 0);
            cacheMatches();
            grid.redrawAll();
            cacheMatches();
            grid.setColumnWidth(0, 0);
            cacheMatches();
            grid.setColumnWidth(0, 120);
            cacheMatches();
            wrapper.style.display = 'none';
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            store.setValue(0, 'group', 'hidden change');
            await new Promise(resolve => requestAnimationFrame(resolve));
            wrapper.style.display = 'block';
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            cacheMatches();
            store.loadData([]);
            await new Promise(resolve => requestAnimationFrame(resolve));
            cacheMatches();
            store.loadData([{ id: 0, flag: false, group: 'new', checked: true }]);
            await new Promise(resolve => requestAnimationFrame(resolve));
            cacheMatches();
            grid.destroy();
            grid.destroy();
            check(grid.renderedCellRows.size === 0, 'destroy cache');
            const selectionStore = new HGridXStore(Array.from({ length: 500 }, () => ({ a: 'x' })));
            const selection = new HGridX(Array.from({ length: 20 }, () => ({ bind: 'a', width: 60 })), selectionStore);
            selection.mount(wrapper);
            selection.selectRange(0, 499, 0, 19);
            let queries = 0, writes = 0;
            const find = selection.findRenderedCell.bind(selection), update = selection.updateRenderedCellSelection.bind(selection);
            selection.findRenderedCell = (...args) => { queries++; return find(...args); };
            selection.updateRenderedCellSelection = (...args) => { writes++; return update(...args); };
            window.selectionMetrics = { selection, wrapper, metrics: () => ({ queries, writes, count: selection.getSelectedCells().length }) };
            return { presentation: true, cache: true };
        }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
        const target = page.locator('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]').first();
        await target.click({ modifiers: ['Control'] });
        const metrics = await page.evaluate(async () => window.selectionMetrics.metrics());
        assert.equal(metrics.count, 9999);
        // Includes the two DOM target checks around native click dispatch.
        assert.ok(metrics.queries <= 5, JSON.stringify(metrics));
        assert.ok(metrics.writes <= 2, JSON.stringify(metrics));
        assert.equal(await target.getAttribute('aria-selected'), 'false');
        await page.evaluate(async () => window.selectionMetrics.selection.destroy());
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        const sortResults = [];
        for (const mode of ['api', 'column-default-all', 'column-init-fix']) {
            await page.evaluate(async (moduleUrl) => {
                const { HGridX, HGridXStore } = await import(moduleUrl);
                const wrapper = document.createElement('div');
                wrapper.id = 'sort-identity-regression';
                wrapper.style.cssText = 'width:700px;height:500px';
                document.body.prepend(wrapper);
                const store = new HGridXStore([{ A: 'a', B: 2, C: 'c' }, { A: 'b', B: 1, C: 'd' }]);
                const grid = new HGridX(['A', 'B', 'C'].map(bind => ({ bind, text: bind, width: 150 })), store, { columnDraggable: true });
                grid.mount(wrapper);
                window.columnOrder = { grid, store, wrapper };
            }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            const root = page.locator('#sort-identity-regression');
            const headers = root.locator('.hgx__header-cell');
            await root.locator('.hgx__header-option').nth(1).click();
            await root.locator('[data-action="sort-asc"]').click();
            await dragByMouse(page, headers.filter({hasText: 'B'}), headers.filter({hasText: 'C'}), {x: 145, y: 10});
            assert.equal(await root.locator('.hgx__header-option').nth(2).getAttribute('title'), 'Sorted ASC');
            if (mode === 'api') {
                await page.evaluate(async () => window.columnOrder.grid.resetColumnDefinitions());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            }
            else {
                if (mode === 'column-init-fix') {
                    await root.locator('.hgx__header-option').first().click();
                    await root.locator('[data-action="column-fix"]').click();
                }
                await root.locator('.hgx__header-option').first().click();
                await root.locator(`[data-action="${mode}"]`).click();
            }
            assert.deepEqual(await page.evaluate(async () => [0, 1, 2].map(i => window.columnOrder.grid.getColumnDefinition(i).bind)), ['A', 'B', 'C']);
            const sorted = root.locator('.hgx__header-option').nth(1);
            assert.equal(await sorted.getAttribute('title'), mode === 'column-default-all' ? 'Column options' : 'Sorted ASC');
            assert.equal(await sorted.textContent(), mode === 'column-default-all' ? '⋮' : '↑⋮');
            assert.equal(await root.locator('.hgx__header-option').nth(2).getAttribute('title'), 'Column options');
            assert.deepEqual(await page.evaluate(async () => [...window.columnOrder.store].map(row => row.B)), mode === 'column-default-all' ? [2, 1] : [1, 2]);
            sortResults.push(mode);
            await page.evaluate(async () => { window.columnOrder.grid.destroy(); window.columnOrder.wrapper.remove(); });
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        }
        assert.deepEqual(errors, []);
        console.log(JSON.stringify({ browser: await browser.version(), ...result, metrics, sortResults }));
    }
    finally {
        await browser.close();
    }
}
