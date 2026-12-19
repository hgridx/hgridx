import assert from 'node:assert/strict';
import {browserEngine, dragByMouse} from '../fixtures/cross-browser-input.mjs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from '../fixtures/browser-page.mjs';

const browser = await chromium.launch({headless: true});
try {
  const errors = [];
  const newPage = async () => {
    const page = await browser.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await openGridPage(page);
    await page.locator('.hgx__cell').first().waitFor();
    return page;
  };
  const sharedPage = browserEngine === 'webkit' ? null : await newPage();
  const results = [];
  for (const mode of ['unique', 'duplicate', 'unbound']) {
    const page = sharedPage ?? await newPage();
    await page.evaluate(async ({moduleUrl, mode}) => {
      const {HGridX, HGridXStore} = await import(moduleUrl);
      const wrapper = document.createElement('div');
      wrapper.id = 'column-reset-check';
      wrapper.style.cssText = 'width: 700px; height: 500px;';
      document.body.prepend(wrapper);
      const columns = ['A', 'B', 'C'].map((text, index) => ({text,
        bind: mode === 'unbound' ? undefined : mode === 'duplicate' ? 'same' : text, width: 120 + index * 20}));
      const grid = new HGridX(columns, new HGridXStore([{A: 'a', B: 'b', C: 'c', same: 'shared'}]), {columnDraggable: true});
      grid.mount(wrapper);
      window.columnResetCheck = {grid, wrapper};
    }, {mode, moduleUrl: '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/')});
    const clickAfterDrag = locator => browserEngine === 'webkit' ? locator.dispatchEvent('click') : locator.click();
    const reset = async action => {
      if (mode === 'unbound') {
        assert.equal(await page.locator('#column-reset-check .hgx__header-option').count(), 0,
          'unbound columns intentionally expose no filter/menu controls');
        // Keep reset identity coverage through the existing command; no opener is rendered.
        await page.evaluate(action => window.columnResetCheck.grid.handleOptionAction(action, 0), action);
      } else {
        // Preserve the drag/reset sequence on one Grid when WebKit loses native pointer input after drag.
        await clickAfterDrag(page.locator('#column-reset-check .hgx__header-option').first());
        await clickAfterDrag(page.locator(`#column-reset-check [data-action="${action}"]`));
      }
    };
    const headers = page.locator('#column-reset-check .hgx__header-cell');
    await dragByMouse(page, headers.filter({hasText: 'B'}), headers.filter({hasText: 'A'}), {x: 5, y: 10});
    assert.deepEqual(await headers.allTextContents(), ['B', 'A', 'C']);
    await page.evaluate(() => window.columnResetCheck.grid.setColumnWidth(0, 250));
    await reset('column-default');
    assert.deepEqual(await headers.allTextContents(), ['B', 'A', 'C']);
    const attrs = await page.evaluate(() => [0, 1, 2].map(index => window.columnResetCheck.grid.getColumnDefinition(index)));
    assert.deepEqual(attrs.map(column => column.width), [140, 120, 160]);
    const cells = await page.locator('#column-reset-check .hgx__cell').allTextContents();
    assert.deepEqual(cells, mode === 'unique' ? ['b', 'a', 'c'] : mode === 'duplicate' ? ['shared', 'shared', 'shared'] : ['', '', '']);
    await reset('column-default-all');
    assert.deepEqual(await headers.allTextContents(), ['A', 'B', 'C']);
    await dragByMouse(page, headers.filter({hasText: 'B'}), headers.filter({hasText: 'A'}), {x: 5, y: 10});
    await reset('column-default');
    assert.deepEqual(await headers.allTextContents(), ['B', 'A', 'C']);
    results.push({mode, currentReset: true, fullReset: true, reorderAfterFullReset: true});
    await page.evaluate(() => { window.columnResetCheck.grid.destroy(); window.columnResetCheck.wrapper.remove(); });
    if (!sharedPage) await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), results, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}

// Suppression boundaries and sort/reset consistency
{
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await openGridPage(page);
        const moduleUrl = '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/');
        const mount = async (mode) => page.evaluate(async ({ moduleUrl, mode }) => {
            const { HGridX, HGridXStore } = await import(moduleUrl);
            window.displayState?.grid.destroy();
            window.displayState?.wrapper.remove();
            const wrapper = document.createElement('div');
            wrapper.id = 'display-state';
            wrapper.style.cssText = `width:600px;height:${mode === 'suppress' ? 160 : 400}px`;
            document.body.prepend(wrapper);
            const store = new HGridXStore(mode === 'suppress' ? Array.from({ length: 8 }, () => ({ a: 'same', b: true })) : [{ a: 1, b: 2 }, { a: 2, b: 1 }]);
            let styleCalls = 0;
            const grid = new HGridX([{ bind: 'a', text: 'A', width: 150, suppress: mode === 'suppress' ? 1 : undefined,
                    color: () => { styleCalls++; return 'blue'; } }, { bind: 'b', text: 'B', width: 150, displayType: mode === 'suppress' ? 'checkbox' : undefined }], store, { overscanRows: mode === 'suppress' ? 20 : 0, rowHeight: 24 });
            grid.mount(wrapper);
            window.displayState = { grid, store, wrapper, calls: [], styleCalls: () => styleCalls };
        }, { moduleUrl, mode });
        const cell = (row, col) => page.locator(`#display-state .hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
        const option = () => page.locator('#display-state .hgx__header-option').first();
        const action = async (name) => { await option().click(); await page.locator(`#display-state [data-action="${name}"]`).click(); };
        await mount('suppress');
        await page.evaluate(async () => {
            const state = window.displayState;
            state.rows = [...state.wrapper.querySelectorAll('.hgx__data-row')];
            state.cells = [...state.wrapper.querySelectorAll('.hgx__cell')];
            state.range = { ...state.grid.renderedRange };
            state.beforeCalls = state.styleCalls();
        });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        await cell(2, 0).hover();
        await page.mouse.wheel(0, 24);
        await page.waitForFunction(() => window.displayState.wrapper.querySelector('.hgx__viewport').scrollTop >= 24);
        await page.waitForFunction(() => window.displayState.wrapper.querySelector('.hgx__data-row[data-row-index="1"] .hgx__cell[data-column-index="0"]').textContent === 'same');
        assert.equal(await cell(0, 0).evaluate(async (e) => e.style.borderBottomStyle), '');
        await page.mouse.wheel(0, -24);
        await page.waitForFunction(() => window.displayState.wrapper.querySelector('.hgx__viewport').scrollTop === 0);
        await page.waitForFunction(() => window.displayState.wrapper.querySelector('.hgx__data-row[data-row-index="1"] .hgx__cell[data-column-index="0"]').textContent === '');
        assert.equal(await cell(0, 0).evaluate(async (e) => e.style.borderBottomStyle), 'none');
        assert.equal(await page.evaluate(async () => {
            const s = window.displayState;
            return s.cells.every((cell, i) => cell === [...s.wrapper.querySelectorAll('.hgx__cell')][i]) &&
                s.range.start === s.grid.renderedRange.start && s.range.end === s.grid.renderedRange.end && s.beforeCalls === s.styleCalls();
        }), true);
        for (const batch of [false, true]) {
            await mount('sort');
            await action('sort-desc');
            assert.equal(await option().getAttribute('title'), 'Sorted DESC');
            await page.evaluate(async (batch) => {
                const { store } = window.displayState;
                if (batch)
                    store.suspendEvents();
                store.resetSort();
                await new Promise(resolve => requestAnimationFrame(resolve));
                if (batch)
                    store.resumeEvents();
            }, batch);
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            assert.equal(await option().getAttribute('title'), 'Column options');
            assert.equal(await option().textContent(), '⋮');
            assert.deepEqual(await page.evaluate(async () => [...window.displayState.store].map(row => row.a)), [1, 2]);
        }
        for (const mode of ['api', 'column-default-all', 'column-init-fix']) {
            await mount('sort');
            await page.evaluate(async () => window.displayState.grid.updateColumnDefinition(0, { bind: 'b' }));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            await action('sort-asc');
            assert.equal(await option().getAttribute('title'), 'Sorted ASC');
            if (mode === 'api') {
                await page.evaluate(async () => window.displayState.grid.resetColumnDefinitions());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            }
            else {
                if (mode === 'column-init-fix')
                    await action('column-fix');
                await action(mode);
            }
            assert.equal(await option().getAttribute('title'), 'Column options');
            assert.equal(await option().textContent(), '⋮');
            assert.equal(await cell(0, 0).textContent(), mode === 'column-default-all' ? '1' : '2');
            assert.deepEqual(await page.evaluate(async () => [...window.displayState.store].map(row => row.b)), mode === 'column-default-all' ? [2, 1] : [1, 2]);
            assert.equal(await page.evaluate(async () => window.displayState.store.isSorted()), mode !== 'column-default-all');
            await action('sort-asc');
            assert.equal(await cell(0, 0).textContent(), '1');
        }
        await mount('selection');
        await cell(0, 0).hover();
        await page.mouse.down();
        assert.equal(await page.evaluate(async () => Boolean(window.displayState.grid.pendingSelection?.event.target)), true);
        await page.evaluate(async () => { window.displayState.grid.destroy(); window.displayState.grid.destroy(); });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        await page.mouse.up();
        assert.deepEqual(await page.evaluate(async () => ({ pending: window.displayState.grid.pendingSelection, selecting: window.displayState.grid.selectingCells,
            children: window.displayState.wrapper.children.length })), { pending: null, selecting: false, children: 0 });
        for (const type of ['cellSelectionChange', 'error', 'filterRow']) {
            await mount('selection');
            await page.evaluate(async (type) => {
                const s = window.displayState;
                if (type === 'error')
                    s.grid.on('cellSelectionChange', () => { throw new Error('expected callback failure'); });
                s.grid.on(type, () => { s.calls.push('first'); s.grid.destroy(); });
                s.grid.on(type, () => s.calls.push('second'));
            }, type);
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            if (type === 'filterRow') {
                const input = page.locator('#display-state .hgx__filter-input').first();
                await input.fill('1');
                await input.press('Enter');
            }
            else
                await cell(0, 0).click();
            assert.deepEqual(await page.evaluate(async () => window.displayState.calls), ['first']);
            assert.equal(await page.locator('#display-state').evaluate(async (e) => e.children.length), 0);
        }
        assert.deepEqual(errors, []);
        console.log(JSON.stringify({ browser: await browser.version(), sameWindowSuppression: true, externalResetAndBatch: true,
            bindResetPaths: 3, pendingSelectionReleased: true, destroyStopsCallbacks: true, pageErrors: errors }));
    }
    finally {
        await browser.close();
    }
}
// Column binding, reopen, grouped resize and filter row geometry
{
    const base = (process.env.HGRID_BROWSER_BASE);
    const sourceDirectory = new URL('../../../src/', import.meta.url);
    const sourceUrl = '/@fs/' + fileURLToPath(sourceDirectory).replaceAll('\\', '/');
    let moduleUrl = sourceUrl + 'index.ts', cssUrl = sourceUrl + 'HGridX.css';
    let browser;
    const results = [];
    try {
        browser = await chromium.launch({ channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', headless: true });
        const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
        const pageErrors = [];
        page.on('pageerror', error => pageErrors.push(error.message));
        await page.route('**/__column_blank', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body></body></html>' }));
        await page.goto(`${base}/__column_blank`);
        await page.addStyleTag({ url: base + cssUrl });
        const mount = async (columns, rows = [{ a: 2, b: 1, c: 3 }, { a: 1, b: 2, c: 4 }], options = {}) => page.evaluate(async ({ moduleUrl, columns, rows, options }) => {
            const { HGridX, HGridXStore } = await import(moduleUrl);
            window.columnState?.grid?.destroy();
            window.columnState?.wrapper?.remove();
            const wrapper = document.createElement('div');
            wrapper.id = 'column-state';
            wrapper.style.cssText = 'width:700px;height:400px;margin:20px';
            document.body.prepend(wrapper);
            const store = new HGridXStore(rows);
            const grid = new HGridX(columns, store, { rowHeight: 24, ...options });
            grid.mount(wrapper);
            const calls = [];
            grid.on('cellSelectionChange', event => calls.push({ row: event.row, col: event.col, count: event.selectedCells.length,
                rowPosition: store.getRowPosition(), active: wrapper.querySelector('.hgx__cell--active')?.dataset.columnIndex,
                aria: wrapper.querySelector('[role="grid"]').getAttribute('aria-activedescendant'),
                expectedId: event.element?.id, selected: event.element?.getAttribute('aria-selected') }));
            window.columnState = { grid, store, wrapper, calls };
        }, { moduleUrl, columns, rows, options });
        const columns = [{ bind: 'a', text: 'A', width: 120 }, { bind: 'b', text: 'B', width: 120 }, { bind: 'c', text: 'C', width: 120 }];
        const cell = (row, col) => page.locator(`#column-state .hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
        const header = col => page.locator(`#column-state .hgx__header-cell[data-column-start="${col}"]`).first();
        const selected = () => page.evaluate(async () => window.columnState.grid.getSelectedCells());
        const state = () => page.evaluate(async () => ({ cells: window.columnState.grid.getSelectedCells(), calls: window.columnState.calls }));
        const point = async (locator) => { const box = await locator.boundingBox(); assert.ok(box); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
        const test = async (name, run) => {
            console.log(`RUN ${name}`);
            {
                await run();
                results.push({ name, passed: true });
            }
        };
        const drag = async (from, to) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 1 }); await page.mouse.up(); };
        await test('sort-bind', async () => {
            await mount(columns);
            const option = () => page.locator('#column-state .hgx__header-option').first();
            await option().click();
            await page.locator('#column-state [data-action="sort-asc"]').click();
            assert.equal(await option().getAttribute('title'), 'Sorted ASC');
            await page.evaluate(async () => window.columnState.grid.updateColumnDefinition(0, { bind: 'a', width: 140 }));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            assert.equal(await option().getAttribute('title'), 'Sorted ASC');
            await page.evaluate(async () => window.columnState.grid.updateColumnDefinition(1, { text: 'Updated' }));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            assert.equal(await option().getAttribute('title'), 'Sorted ASC');
            await page.evaluate(async () => window.columnState.grid.updateColumnDefinition(0, { bind: 'b' }));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            assert.equal(await option().getAttribute('title'), 'Column options');
            assert.equal(await option().textContent(), '⋮');
            assert.deepEqual(await page.evaluate(async () => [...window.columnState.store].map(row => row.a)), [1, 2]);
            assert.equal(await page.evaluate(async () => window.columnState.store.isSorted()), true);
            assert.equal(await cell(0, 0).textContent(), '2');
        });
        const resize = async (handle, delta, ending = 'up') => {
            const p = await point(handle);
            await page.mouse.move(p.x, p.y);
            await page.mouse.down();
            await page.mouse.move(p.x + delta, p.y, { steps: 1 });
            if (ending === 'cancel')
                await handle.dispatchEvent('pointercancel', { pointerId: 1 });
            if (ending === 'destroy') {
                await page.evaluate(async () => window.columnState.grid.destroy());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            }
            await page.mouse.up();
        };
        await test('reopen', async () => {
            await mount([{ ...columns[0], width: 0 }, columns[1], columns[2]]);
            assert.equal(await header(1).locator('.hgx__column-reopen').count(), 1);
            assert.equal(await header(2).locator('.hgx__column-reopen').count(), 0);
            await resize(header(1).locator('.hgx__column-reopen'), 40);
            assert.equal(await page.evaluate(async () => window.columnState.grid.getColumnDefinition(0).width), 40);
            await page.evaluate(async () => { window.columnState.grid.setColumnWidth(0, 0); window.columnState.grid.setColumnWidth(1, 0); });
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            await resize(header(2).locator('.hgx__column-reopen'), 45);
            assert.deepEqual(await page.evaluate(async () => [0, 1, 2].map(i => window.columnState.grid.getColumnDefinition(i).width)), [0, 45, 120]);
            assert.equal(await header(2).locator('.hgx__column-reopen').count(), 0);
            await resize(header(1).locator('.hgx__column-reopen'), 35);
            assert.equal(await page.evaluate(async () => window.columnState.grid.getColumnDefinition(0).width), 35);
        });
        await test('merged-resize', async () => {
            for (const multi of [false, true]) {
                await mount([{ bind: 'a', text: multi ? ['Group', 'A'] : 'Same', width: 120 }, { bind: 'b', text: multi ? ['Group', 'B'] : 'Same', width: 140 }]);
                const merged = page.locator('#column-state .hgx__header-cell[aria-colspan="2"]');
                assert.equal(await merged.count(), 1);
                const handle = merged.locator('.hgx__column-resizer');
                assert.equal(await handle.count(), 1);
                await resize(handle, 30, 'cancel');
                assert.deepEqual(await page.evaluate(async () => [0, 1].map(i => window.columnState.grid.getColumnDefinition(i).width)), [120, 140]);
                await resize(handle, 30);
                assert.deepEqual(await page.evaluate(async () => [0, 1].map(i => window.columnState.grid.getColumnDefinition(i).width)), [120, 170]);
                assert.equal(await page.locator('#column-state .hgx__resize-guide').evaluate(async (e) => getComputedStyle(e).display), 'none');
                await resize(page.locator('#column-state .hgx__header-cell[aria-colspan="2"] .hgx__column-resizer'), 20, 'destroy');
                assert.equal(await page.locator('#column-state').evaluate(async (e) => e.children.length), 0);
            }
        });
        await test('product-css', async () => {
            await mount(columns);
            const measure = () => page.locator('#column-state .hgx__filter-row').evaluate(async (row) => ({ height: row.getBoundingClientRect().height, cells: [...row.children].map(cell => ({ height: cell.getBoundingClientRect().height, box: getComputedStyle(cell).boxSizing })) }));
            const isolated = await measure();
            assert.equal(isolated.height, 28);
            assert.ok(isolated.cells.every(cell => cell.height === 28 && cell.box === 'border-box'));
            await page.addStyleTag({ content: '* { box-sizing: border-box; }' });
            assert.deepEqual(await measure(), isolated);
        });
        assert.deepEqual(pageErrors, []);
        console.log(JSON.stringify({ browser: await browser.version(), results, pageErrors }, null, 2));
    }
    finally {
        await browser?.close();
    }
}
// Store sort snapshots and Header synchronization
{
    const base = (process.env.HGRID_BROWSER_BASE);
    const source = new URL('../../../src/', import.meta.url);
    let sourceUrl = '/@fs/' + fileURLToPath(source).replaceAll('\\', '/');
    let browser;
    const results = [];
    try {
        browser = await chromium.launch({ channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', headless: true });
        const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await openGridPage(page, base);
        const columns = [{ bind: 'a', text: 'A', width: 150 }, { bind: 'b', text: 'B', width: 150 }, { bind: 'a', text: 'A copy', width: 150 }, { bind: 'c', text: 'Hidden C', width: 0 }];
        const rows = [{ id: 1, a: 2, b: 1, c: 3 }, { id: 2, a: 1, b: 2, c: 1 }, { id: 3, a: 1, b: 1, c: 2 }];
        const mount = async (sort = []) => page.evaluate(async ({ sourceUrl, columns, rows, sort }) => {
            const { HGridX, HGridXStore } = await import(sourceUrl + 'index.ts');
            window.sortSync?.grid.destroy();
            window.sortSync?.wrapper.remove();
            const store = new HGridXStore(rows);
            if (sort.length) {
                store.setSort(sort);
                await new Promise(resolve => requestAnimationFrame(resolve));
            }
            const grid = new HGridX(columns, store, { columnDraggable: true });
            const wrapper = document.createElement('div');
            wrapper.id = 'sort-sync';
            wrapper.style.cssText = 'width:800px;height:400px';
            document.body.prepend(wrapper);
            grid.mount(wrapper);
            window.sortSync = { grid, store, wrapper };
        }, { sourceUrl, columns, rows, sort });
        const root = page.locator('#sort-sync');
        const options = () => root.locator('.hgx__header-option');
        const indicators = () => options().evaluateAll(async (elements) => elements.map(e => ({ title: e.title, text: e.textContent })));
        const expected = directions => directions.map(direction => ({ title: direction ? direction === 'ASC' ? 'Sorted ASC' : 'Sorted DESC' : 'Column options', text: direction === 'ASC' ? '↑⋮' : direction === 'DESC' ? '↓⋮' : '⋮' }));
        const check = async (directions) => assert.deepEqual(await indicators(), expected(directions));
        const ids = () => page.evaluate(async () => [...window.sortSync.store].map(row => row.id));
        const command = async (col, action) => { await options().nth(col).click(); await root.locator(`[data-action="${action}"]`).click(); };
        const sort = async (descriptors) => {
            await page.evaluate(descriptors => window.sortSync.store.setSort(descriptors), descriptors);
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        };
        const test = async (name, run) => {
            console.log(`RUN ${name}`);
            {
                await run();
                results.push({ name, passed: true });
            }
        };
        await test('snapshot-api', async () => {
            await mount();
            assert.equal(await page.evaluate(async () => typeof window.sortSync.store.getSort), 'function');
            await sort([{bind: 'a', direction: 'asc'},{bind: 'b', direction: 'desc'}]);
            assert.deepEqual(await page.evaluate(async () => window.sortSync.store.getSort()), [{ bind: 'a', direction: 'asc' }, { bind: 'b', direction: 'desc' }]);
        });
        await test('external-single', async () => {
            await mount();
            await command(0, 'sort-asc');
            await sort([{bind: 'b', direction: 'desc'}]);
            await check([null, 'DESC', null]);
            assert.deepEqual(await ids(), [2, 1, 3]);
            await sort([{bind: 'b', direction: 'asc'}]);
            await check([null, 'ASC', null]);
            assert.deepEqual(await ids(), [1, 3, 2]);
            await sort([{bind: 'a', direction: 'desc'}]);
            await check(['DESC', null, 'DESC']);
            assert.deepEqual(await ids(), [1, 2, 3]);
            await sort([{bind: 'a', direction: 'asc'}]);
            await check(['ASC', null, 'ASC']);
            assert.deepEqual(await ids(), [2, 3, 1]);
        });
        {
            await test('multi-and-duplicate-binds', async () => {
                await mount();
                await sort([{bind: 'a', direction: 'asc'},{bind: 'b', direction: 'desc'}]);
                await check(['ASC', 'DESC', 'ASC']);
                assert.deepEqual(await ids(), [2, 3, 1]);
                await sort([{bind: 'b', direction: 'asc'},{bind: 'a', direction: 'desc'}]);
                await check(['DESC', 'ASC', 'DESC']);
                assert.deepEqual(await ids(), [1, 3, 2]);
                await page.evaluate(async () => window.sortSync.store.filterData(row => row.id !== 3));
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check(['DESC', 'ASC', 'DESC']);
                assert.deepEqual(await ids(), [1, 2]);
                await page.evaluate(async () => window.sortSync.store.resetFilter());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check(['DESC', 'ASC', 'DESC']);
                assert.deepEqual(await ids(), [1, 3, 2]);
                await sort([{bind: 'c', direction: 'desc'}]);
                await check([null, null, null]);
                assert.deepEqual(await ids(), [1, 3, 2]);
                await options().first().click();
                assert.equal(await root.locator('[data-action="sort-clear"]').isDisabled(), false);
                await page.keyboard.press('Escape');
                await sort([{bind: 'unknown', direction: 'asc'}]);
                await check([null, null, null]);
                assert.deepEqual(await ids(), [1, 2, 3]);
            });
            await test('pre-sorted-mount-and-open-menu', async () => {
                await mount([{bind: 'a', direction: 'desc'},{bind: 'b', direction: 'asc'}]);
                await check(['DESC', 'ASC', 'DESC']);
                await options().first().click();
                const asc = root.locator('[data-action="sort-asc"]'), desc = root.locator('[data-action="sort-desc"]'), clear = root.locator('[data-action="sort-clear"]');
                assert.equal(await desc.getAttribute('aria-pressed'), 'true');
                assert.equal(await asc.getAttribute('aria-pressed'), 'false');
                await page.evaluate(async () => { const s = window.sortSync; s.input = s.wrapper.querySelector('.hgx__filter-input'); s.menu = s.wrapper.querySelector('.hgx__option-menu'); s.input.value = 'keep-draft'; s.input.focus(); });
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await sort([{bind: 'a', direction: 'asc'}]);
                await check(['ASC', null, 'ASC']);
                assert.equal(await asc.getAttribute('aria-pressed'), 'true');
                assert.equal(await desc.getAttribute('aria-pressed'), 'false');
                assert.equal(await clear.isDisabled(), false);
                assert.equal(await page.evaluate(async () => { const s = window.sortSync; return s.input === s.wrapper.querySelector('.hgx__filter-input') && s.menu === s.wrapper.querySelector('.hgx__option-menu') && document.activeElement === s.input && s.input.value === 'keep-draft'; }), true);
                await page.evaluate(async () => { window.sortSync.input.value = ''; });
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await page.evaluate(async () => window.sortSync.store.resetSort());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check([null, null, null]);
                assert.equal(await asc.getAttribute('aria-pressed'), 'false');
                assert.equal(await desc.getAttribute('aria-pressed'), 'false');
                assert.equal(await clear.isDisabled(), true);
                await sort([{bind: 'b', direction: 'desc'}]);
                assert.equal(await clear.isDisabled(), false);
                assert.equal(await asc.getAttribute('aria-pressed'), 'false');
                assert.equal(await desc.getAttribute('aria-pressed'), 'false');
                await page.keyboard.press('Escape');
            });
            await test('load-and-batch-final-state', async () => {
                await mount([{bind: 'a', direction: 'asc'}]);
                await page.evaluate(async () => window.sortSync.store.loadData([{ id: 1, a: 2, b: 1, c: 3 }, { id: 2, a: 1, b: 2, c: 1 }]));
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check([null, null, null]);
                assert.deepEqual(await ids(), [1, 2]);
                await sort([{bind: 'b', direction: 'desc'}]);
                await options().nth(1).click();
                await page.evaluate(async () => { const s = window.sortSync.store; s.suspendEvents(); s.resetSort(); // Suppression boundaries and sort/reset consistency
                await new Promise(resolve => requestAnimationFrame(resolve)); s.setSort([{bind: 'a', direction: 'desc'}]); // Suppression boundaries and sort/reset consistency
                await new Promise(resolve => requestAnimationFrame(resolve)); });
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check([null, 'DESC', null]);
                await page.evaluate(async () => window.sortSync.store.resumeEvents());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check(['DESC', null, 'DESC']);
                assert.deepEqual(await ids(), [1, 2]);
                assert.equal(await root.locator('[data-action="sort-desc"]').getAttribute('aria-pressed'), 'false');
                await page.evaluate(async () => { const s = window.sortSync.store; s.suspendEvents(); s.loadData([{ id: 3, a: 3, b: 1, c: 3 }, { id: 4, a: 4, b: 2, c: 4 }]); // Suppression boundaries and sort/reset consistency
                await new Promise(resolve => requestAnimationFrame(resolve)); s.setSort([{bind: 'b', direction: 'desc'}]); // Suppression boundaries and sort/reset consistency
                await new Promise(resolve => requestAnimationFrame(resolve)); s.resumeEvents(); });
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check([null, 'DESC', null]);
                assert.deepEqual(await ids(), [4, 3]);
                assert.equal(await root.locator('[data-action="sort-desc"]').getAttribute('aria-pressed'), 'true');
                await page.evaluate(async () => { const s = window.sortSync.store; s.suspendEvents(); s.loadData([{ id: 5, a: 1, b: 1, c: 1 }]); // Suppression boundaries and sort/reset consistency
                await new Promise(resolve => requestAnimationFrame(resolve)); s.resumeEvents(); });
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check([null, null, null]);
                assert.equal(await root.locator('[data-action="sort-clear"]').isDisabled(), true);
                await page.keyboard.press('Escape');
            });
            await test('bind-reorder-reset-and-menu-commands', async () => {
                await mount([{bind: 'b', direction: 'desc'}]);
                await page.evaluate(async () => window.sortSync.grid.updateColumnDefinition(0, { bind: 'b' }));
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check(['DESC', 'DESC', null]);
                await page.evaluate(async () => window.sortSync.grid.resetColumnDefinitions());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check([null, 'DESC', null]);
                assert.deepEqual(await ids(), [2, 1, 3]);
                const headers = root.locator('.hgx__header-cell');
                await dragByMouse(page, headers.filter({ hasText: 'B' }), headers.filter({ hasText: 'A copy' }), {x: 145, y: 10});
                assert.deepEqual(await page.evaluate(async () => [0, 1, 2].map(i => window.sortSync.grid.getColumnBind(i))), ['a', 'a', 'b']);
                await check([null, null, 'DESC']);
                await page.evaluate(async () => window.sortSync.grid.resetColumnDefinitions());
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await check([null, 'DESC', null]);
                await command(0, 'column-fix');
                await command(0, 'column-init-fix');
                await check([null, 'DESC', null]);
                assert.deepEqual(await ids(), [2, 1, 3]);
                await command(0, 'column-default');
                await check([null, 'DESC', null]);
                await sort([{bind: 'a', direction: 'asc'},{bind: 'b', direction: 'desc'}]);
                await command(2, 'column-default');
                await check([null, null, null]);
                assert.deepEqual(await ids(), [1, 2, 3]);
                await sort([{bind: 'a', direction: 'desc'},{bind: 'b', direction: 'asc'}]);
                await command(1, 'column-default-all');
                await check([null, null, null]);
                assert.deepEqual(await ids(), [1, 2, 3]);
            });
        }
        assert.deepEqual(errors, []);
        console.log(JSON.stringify({ browser: await browser.version(), results, pageErrors: errors }, null, 2));
    }
    finally {
        await browser?.close();
    }
}
// Column identity across reorder and layout restoration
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
      await test('column-id: duplicate bind text drafts, real drag, Restore layout and public definition', async () => {
          await mount();
          await inputs().nth(0).fill('Ada');
          await inputs().nth(1).fill('Grace');
          await page.evaluate(() => window.filterState.grid.redrawAll());
          assert.deepEqual(await drafts(), ['Ada', 'Grace']);
          await reorder();
          assert.deepEqual(await drafts(), ['Grace', 'Ada']);
          await command(0, 'column-fix');
          await command(0, 'column-init-fix');
          assert.deepEqual(await drafts(), ['Ada', 'Grace']);
          assert.deepEqual(await page.evaluate(() => [0, 1].map(index => window.filterState.grid.getColumnDefinition(index))), columns);
      });
      await test('column-id: checkbox selections are independent and follow reordered/restored columns', async () => {
          await mount();
          await select(0, 'Ada');
          await openFilter(1);
          assert.deepEqual(await checked(), [{ value: 'Ada', checked: true }, { value: 'Grace', checked: true }]);
          await popup().locator('.hgx__filter-popup-close').click();
          await select(1, 'Grace');
          await openFilter(0);
          assert.deepEqual(await checked(), [{ value: 'Ada', checked: true }, { value: 'Grace', checked: false }]);
          await popup().locator('.hgx__filter-popup-close').click();
          await reorder();
          await openFilter(0);
          assert.deepEqual(await checked(), [{ value: 'Ada', checked: false }, { value: 'Grace', checked: true }]);
          await popup().locator('.hgx__filter-popup-close').click();
          await command(0, 'column-fix');
          await command(0, 'column-init-fix');
          await openFilter(0);
          assert.deepEqual(await checked(), [{ value: 'Ada', checked: true }, { value: 'Grace', checked: false }]);
          await popup().locator('.hgx__filter-popup-close').click();
      });
      await test('column-id: pending resize follows identity through same-frame reorder and Restore layout', async () => {
          await mount();
          await page.evaluate(() => {
              const { grid } = window.filterState;
              grid.setColumnWidth(1, 240);
              grid.moveColumnRange({ start: 1, count: 1 }, 0);
              grid.setColumnWidth(0, 260);
          });
          await page.waitForFunction(() => window.filterState.resizes.length === 1);
          assert.deepEqual(await page.evaluate(() => window.filterState.resizes), [{ col: 0, oldWidth: 180, newWidth: 260, text: 'Second', domWidth: '260px' }]);
          await page.evaluate(() => {
              const state = window.filterState;
              state.resizes.length = 0;
              state.grid.setColumnWidth(0, 280);
              state.grid.handleOptionAction('column-init-fix', 0);
          });
          await page.waitForFunction(() => window.filterState.resizes.length === 1);
          assert.deepEqual(await page.evaluate(() => window.filterState.resizes), [{ col: 1, oldWidth: 260, newWidth: 180, text: 'Second', domWidth: '180px' }]);
      });
      await page.evaluate(() => window.filterState.grid.destroy());
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ passed: results.length, results, pageErrors: errors }, null, 2));
  }
  finally {
      await browser.close();
  }

}
