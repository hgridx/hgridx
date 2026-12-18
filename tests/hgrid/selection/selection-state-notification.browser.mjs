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
    wrapper.id = 'selection-sync-check';
    wrapper.style.cssText = 'width: 500px; height: 400px;';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
    const grid = new HGridX([{bind: 'id', width: 100}, {bind: 'id', width: 100}, {bind: 'id', width: 100, noSelect: true}], store);
    grid.mount(wrapper);
    window.selectionSyncCheck = {grid, store, wrapper, events: [], callbackErrors: []};
    grid.on('error', event => window.selectionSyncCheck.callbackErrors.push(String(event.error)));
    grid.on('cellSelectionChange', event => {
      const {grid, store} = window.selectionSyncCheck;
      window.selectionSyncCheck.events.push({row: event.row, col: event.col, selected: event.selectedCells,
        currentSelection: grid.getSelectedCells(), position: store.getRowPosition(), origin: event.originalEvent?.type ?? null,
        connected: event.element?.isConnected ?? null,
        active: event.element?.classList.contains('hgx__cell--active') ?? null,
        aria: wrapper.querySelector('.hgx').getAttribute('aria-activedescendant'), elementId: event.element?.id ?? null});
    });
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const events = () => page.evaluate(() => window.selectionSyncCheck.events);
  const cell = (row, col) => page.locator(`#selection-sync-check .hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
  const activeCell = () => page.evaluate(() => window.selectionSyncCheck.grid.getActiveCell());
  const assertRangeCoverage = async () => {
    const {ranges, cells} = await page.evaluate(() => {
      const {grid} = window.selectionSyncCheck;
      return {ranges: grid.getSelectedRanges(), cells: grid.getSelectedCells()};
    });
    const expanded = new Set();
    for (const {startRow, endRow, startCol, endCol} of ranges) {
      for (let row = startRow; row <= endRow; row++) {
        for (let col = startCol; col <= endCol; col++) expanded.add(`${row},${col}`);
      }
    }
    assert.ok(cells.length > 1);
    assert.deepEqual(expanded, new Set(cells.map(cell => cell.join(','))));
  };
  await cell(1, 0).click();
  assert.deepEqual(await activeCell(), {row: 1, col: 0});
  assert.equal((await events()).length, 1);
  await page.keyboard.press('ArrowDown');
  assert.equal((await events()).length, 2);
  assert.equal((await events()).at(-1).row, 2);
  assert.deepEqual(await activeCell(), {row: 2, col: 0});
  await page.evaluate(() => window.selectionSyncCheck.grid.selectCell(2, 1));
  assert.equal((await events()).length, 3);
  assert.equal((await events()).at(-1).origin, null);
  await page.evaluate(() => window.selectionSyncCheck.grid.selectRange(0, 2, 0, 1));
  assert.equal((await events()).length, 4);
  assert.equal((await events()).at(-1).selected.length, 6);
  await cell(0, 0).click();
  const beforeDrag = (await events()).length;
  const start = await cell(0, 0).boundingBox(), end = await cell(2, 1).boundingBox();
  await page.mouse.move(start.x + 10, start.y + 10);
  await page.mouse.down();
  await page.mouse.move(end.x + 50, end.y + 10, {steps: 15});
  await page.mouse.up();
  assert.ok((await events()).length > beforeDrag);
  const dragEvent = (await events()).at(-1);
  assert.equal(dragEvent.row, 2);
  assert.equal(dragEvent.selected.length, 6);
  assert.equal(dragEvent.origin, 'pointerover');
  const beforeExcluded = (await events()).length;
  await cell(1, 2).click();
  await page.evaluate(() => window.selectionSyncCheck.grid.selectCell(-1, 999));
  assert.equal((await events()).length, beforeExcluded);
  await cell(2, 1).click({modifiers: ['Control']});
  assert.equal((await events()).length, beforeExcluded + 1);
  await assertRangeCoverage();
  await cell(0, 0).click();
  await cell(2, 1).click({modifiers: ['Shift']});
  await assertRangeCoverage();
  await page.evaluate(() => window.selectionSyncCheck.grid.selectCell(99, 0));
  const offscreen = (await events()).at(-1);
  assert.equal(offscreen.position, 99);
  assert.equal(offscreen.connected, null);
  await page.locator('#selection-sync-check .hgx').focus();
  await page.keyboard.press('ArrowUp');
  const revealed = (await events()).at(-1);
  assert.equal(revealed.row, 98);
  assert.equal(revealed.connected, true);
  assert.equal(revealed.active, true);
  for (const event of await events()) {
    assert.equal(event.position, event.row);
    assert.deepEqual(event.selected, event.currentSelection);
    if (event.connected) {
      assert.equal(event.active, true);
      assert.equal(event.aria, event.elementId);
    }
  }
  const cleared = await page.evaluate(() => {
    const {grid, wrapper, events} = window.selectionSyncCheck;
    const active = grid.getActiveCell();
    const ranges = grid.getSelectedRanges();
    const before = events.length;
    grid.clearSelection();
    grid.clearSelection();
    return {active, ranges, gridActive: grid.getActiveCell(), selected: wrapper.querySelectorAll('.hgx__cell--selected').length,
      aria: wrapper.querySelector('.hgx').getAttribute('aria-activedescendant'), calls: events.slice(before).map(event => event.selected)};
  });
  assert.deepEqual(cleared, {active: {row: 98, col: 0}, ranges: [{startRow: 98, endRow: 98, startCol: 0, endCol: 0}],
    gridActive: null, selected: 0, aria: null, calls: [[]]});
  assert.deepEqual(await page.evaluate(() => window.selectionSyncCheck.callbackErrors), []);
  await page.evaluate(() => window.selectionSyncCheck.grid.destroy());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: await browser.version(), apiKeyboardClickAndDrag: true,
    currentRowAndPayloadSynchronized: true, callbacksAfterDOMAndReveal: true, noDuplicateClickNotifications: true,
    offscreenApiAndKeyboardReveal: true, pageErrors: errors}, null, 2));
} finally {
  await browser.close();
}

// Selection cost, style fallback and callback state
{
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await openGridPage(page);
        const attributes = await page.evaluate(async (moduleUrl) => {
            const { HGridX, HGridXStore } = await import(moduleUrl);
            const wrapper = document.createElement('div');
            wrapper.id = 'followup-regression';
            wrapper.style.cssText = 'width:1300px;height:800px';
            document.body.prepend(wrapper);
            const store = new HGridXStore(Array.from({ length: 500 }, () => ({ a: 'x', unrelated: 0, flag: false })));
            let styleCalls = 0;
            const grid = new HGridX(Array.from({ length: 20 }, (_, col) => ({ bind: 'a', width: 60,
                fixed: col === 0, suppress: col === 0 ? 1 : undefined,
                color: ({ store }) => { styleCalls++; return store.getValue(499, 'flag') ? null : '#123456'; },
                backgroundColor: ({store, row}) => { styleCalls++; return store.getValue(499, 'flag') ? undefined : (row % 2 === 0 ? '#abcdef' : 'rgba(12, 34, 56, 0.5)'); }
            })), store, { rowHeight: 24, overscanRows: 0 });
            grid.mount(wrapper);
            grid.selectCell(1, 1);
            // Settle initial ResizeObserver/layout work before measuring Store refreshes.
            for (let frame = 0; frame < 4; frame++) {
                await new Promise(resolve => requestAnimationFrame(resolve));
            }
            const count = wrapper.querySelectorAll('.hgx__cell').length;
            const mutations = [];
            const observer = new MutationObserver(records => mutations.push(...records));
            const takeMutations = () => [...mutations.splice(0), ...observer.takeRecords()];
            observer.observe(wrapper, { attributes: true, childList: true, subtree: true });
            styleCalls = 0;
            store.setValue(499, 'unrelated', 1);
            await new Promise(resolve => requestAnimationFrame(resolve));
            const unchanged = takeMutations();
            const summary = records => records.reduce((result, record) => {
                const key = record.type === 'attributes' ? record.attributeName : record.type;
                result[key] = (result[key] ?? 0) + 1;
                return result;
            }, {});
            const calls = styleCalls;
            store.setValue(499, 'flag', true);
            await new Promise(resolve => requestAnimationFrame(resolve));
            const changed = takeMutations();
            const cell = wrapper.querySelector('.hgx__data-row[data-row-index="1"] .hgx__cell[data-column-index="1"]');
            const fixed = wrapper.querySelector('.hgx__data-row[data-row-index="1"] .hgx__cell[data-column-index="0"]');
            const cleared = cell.style.color === '' && cell.style.backgroundColor === '' && fixed.style.backgroundColor === '' && getComputedStyle(fixed).backgroundColor === 'rgb(255, 255, 255)';
            store.setValue(499, 'unrelated', 2);
            await new Promise(resolve => requestAnimationFrame(resolve));
            const unchangedCleared = takeMutations();
            observer.disconnect();
            let queries = 0, updates = 0;
            const find = grid.findRenderedCell.bind(grid), update = grid.updateRenderedCellSelection.bind(grid);
            grid.findRenderedCell = (...args) => { queries++; return find(...args); };
            grid.updateRenderedCellSelection = (...args) => { updates++; return update(...args); };
            const callbacks = [];
            grid.on('error', event => callbacks.push({ error: String(event.error) }));
            grid.on('cellSelectionChange', event => {
                const active = wrapper.querySelector('.hgx__cell--active');
                callbacks.push({ count: event.selectedCells.length, row: event.row, col: event.col,
                    selected: active?.getAttribute('aria-selected'),
                    aria: wrapper.firstElementChild.getAttribute('aria-activedescendant') === active?.id,
                    headers: wrapper.querySelectorAll('.hgx__header-cell--selected').length });
            });
            window.followup = { grid, wrapper, callbacks,
                reset() { queries = 0; updates = 0; callbacks.length = 0; },
                metrics() { return { queries, updates, count: grid.getSelectedCells().length, rendered: count, callbacks: [...callbacks] }; } };
            grid.selectRange(0, 499, 0, 19);
            window.followup.reset();
            return { rendered: count, calls, unchanged: summary(unchanged), changed: summary(changed),
                cleared, unchangedCleared: summary(unchangedCleared) };
        }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
        const cell = (row, col) => page.locator(`#followup-regression .hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
        await cell(0, 0).click({ modifiers: ['Control'] });
        const ctrl = await page.evaluate(async () => window.followup.metrics());
        await page.evaluate(async () => { window.followup.grid.selectRange(0, 499, 0, 19); window.followup.reset(); });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        await cell(1, 1).click();
        const normal = await page.evaluate(async () => window.followup.metrics());
        console.log(JSON.stringify({ browser: await browser.version(), attributes, ctrl, normal }, null, 2));
        assert.deepEqual(attributes.unchanged, {});
        assert.deepEqual(attributes.unchangedCleared, {});
        assert.equal(attributes.calls, attributes.rendered * 2);
        assert.ok(attributes.changed.style > 0);
        assert.equal(attributes.changed.class, undefined);
        assert.equal(attributes.changed['aria-selected'], undefined);
        assert.equal(attributes.cleared, true);
        assert.equal(ctrl.count, 9999);
        // Native click validates its DOM target before and after selection dispatch.
        assert.ok(ctrl.queries <= 5);
        assert.ok(ctrl.updates <= 2);
        assert.deepEqual(ctrl.callbacks, [{ count: 9999, row: 0, col: 0, selected: 'false', aria: true, headers: 1 }]);
        assert.equal(normal.count, 1);
        assert.ok(normal.queries <= normal.rendered + 3);
        assert.ok(normal.updates <= normal.rendered);
        assert.deepEqual(normal.callbacks, [{ count: 1, row: 1, col: 1, selected: 'true', aria: true, headers: 1 }]);
        assert.equal(await cell(0, 0).getAttribute('aria-selected'), 'false');
        assert.equal(await cell(1, 1).getAttribute('aria-selected'), 'true');
        await page.evaluate(async () => { window.followup.grid.ensureCellVisible(100, 0); window.followup.grid.ensureCellVisible(1, 1); });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        assert.equal(await cell(1, 1).getAttribute('aria-selected'), 'true');
        await page.evaluate(async () => window.followup.grid.destroy());
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        assert.deepEqual(errors, []);
    }
    finally {
        await browser.close();
    }
}
// Pointer selection boundaries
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
        await test('drag', async () => {
            await mount(columns);
            await drag(await point(cell(0, 0)), await point(cell(1, 1)));
            const s = await state();
            assert.deepEqual(s.cells, [[0, 0], [0, 1], [1, 0], [1, 1]]);
            assert.deepEqual(s.calls.map(c => [c.row, c.col, c.count]), [[0, 0, 1], [1, 1, 4]]);
            assert.ok(s.calls.every(c => c.row === c.rowPosition && c.aria === c.expectedId && c.selected === 'true'));
            await mount(columns);
            const box = await cell(0, 0).boundingBox();
            await drag({ x: box.x + box.width - 1, y: box.y + box.height / 2 }, { x: box.x + box.width + 1, y: box.y + box.height / 2 });
            assert.deepEqual(await selected(), [[0, 0], [0, 1]]);
            assert.deepEqual((await state()).calls.map(c => c.count), [1, 2]);
        });
        await test('selection-boundaries', async () => {
            await mount(columns);
            await cell(0, 0).click();
            assert.equal((await state()).calls.length, 1);
            await cell(1, 1).click({ modifiers: ['Shift'] });
            assert.equal((await selected()).length, 4);
            await cell(0, 1).click({ modifiers: ['Control'] });
            assert.equal((await selected()).length, 3);
            await page.evaluate(async () => window.columnState.grid.setEnabled(false));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            await drag(await point(cell(0, 0)), await point(cell(1, 2)));
            assert.equal((await selected()).length, 3);
            await page.evaluate(async () => window.columnState.grid.setEnabled(true));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            await cell(0, 0).hover();
            await page.evaluate(() => {
                document.addEventListener('pointerdown', event => {
                    window.selectionPointerId = event.pointerId;
                }, { capture: true, once: true });
            });
            await page.mouse.down();
            const pointerId = await page.evaluate(() => window.selectionPointerId);
            assert.ok(Number.isInteger(pointerId), 'the mouse pointerdown was captured');
            await cell(0, 0).dispatchEvent('pointercancel', { buttons: 0, pointerId });
            await page.mouse.move((await point(cell(1, 2))).x, (await point(cell(1, 2))).y);
            assert.equal(await page.evaluate(async () => window.columnState.grid.pendingSelection), null);
            await page.mouse.up();
            for (const ending of ['destroy', 'disable']) {
                await mount(columns);
                await page.evaluate(async (ending) => window.columnState.grid.on('cellSelectionChange', () => ending === 'destroy' ? window.columnState.grid.destroy() : window.columnState.grid.setEnabled(false)), ending);
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                await drag(await point(cell(0, 0)), await point(cell(1, 1)));
                assert.equal((await state()).calls.length, 1);
                assert.equal(await page.evaluate(async () => window.columnState.grid.pendingSelection), null);
            }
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
        assert.deepEqual(pageErrors, []);
        console.log(JSON.stringify({ browser: await browser.version(), results, pageErrors }, null, 2));
    }
    finally {
        await browser?.close();
    }
}
// Ctrl/Meta anchors shared by pointer and keyboard
{
    const directory = new URL('../../../src/', import.meta.url);
    let browser;
    let moduleUrl = '/@fs/' + fileURLToPath(new URL('index.ts', directory)).replaceAll('\\', '/');
    try {
        browser = await chromium.launch({ channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', headless: true });
        const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await openGridPage(page);
        const mount = () => page.evaluate(async (moduleUrl) => {
            const { HGridX, HGridXStore } = await import(moduleUrl);
            window.anchorCheck?.grid.destroy();
            window.anchorCheck?.wrapper.remove();
            const wrapper = document.createElement('div');
            wrapper.id = 'anchor-check';
            wrapper.style.cssText = 'width:600px;height:500px';
            document.body.prepend(wrapper);
            const store = new HGridXStore(Array.from({ length: 8 }, (_, row) => ({ a: row, b: row, c: row })));
            const grid = new HGridX([{ bind: 'a', width: 120 }, { bind: 'b', width: 120 }, { bind: 'c', width: 120 }], store, { rowHeight: 24 });
            grid.mount(wrapper);
            const calls = [];
            grid.on('cellSelectionChange', event => calls.push({ row: event.row, col: event.col, count: event.selectedCells.length,
                currentRow: store.getRowPosition(), aria: wrapper.querySelector('[role="grid"]').getAttribute('aria-activedescendant'),
                active: event.element?.classList.contains('hgx__cell--active'), id: event.element?.id }));
            window.anchorCheck = { grid, store, wrapper, calls };
        }, moduleUrl);
        const cell = (row, col) => page.locator(`#anchor-check .hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
        const selected = () => page.evaluate(async () => window.anchorCheck.grid.getSelectedCells());
        const results = [];
        for (const modifier of ['Control', 'Meta']) {
            await mount();
            await cell(0, 0).click();
            await cell(3, 1).click({ modifiers: [modifier] });
            assert.deepEqual(await selected(), [[0, 0], [3, 1]]);
            await cell(4, 2).click({ modifiers: ['Shift'] });
            {
                assert.deepEqual(await selected(), [[3, 1], [3, 2], [4, 1], [4, 2]]);
            }
            assert.deepEqual(await page.evaluate(async () => window.anchorCheck.calls.map(c => c.count)), [1, 2, 4]);
            assert.equal(await page.evaluate(async () => window.anchorCheck.calls.every(c => c.row === c.currentRow && c.aria === c.id && c.active)), true);
            await cell(5, 2).click({ modifiers: [modifier] });
            await cell(3, 1).click({ modifiers: [modifier] });
            await cell(4, 1).click({ modifiers: ['Shift'] });
            assert.deepEqual(await selected(), [[4, 1], [4, 2], [5, 1], [5, 2]]);
            await mount();
            await cell(0, 0).click();
            await cell(3, 1).click({ modifiers: [modifier] });
            await page.keyboard.press('Shift+ArrowDown');
            assert.deepEqual(await selected(), [[3, 1], [4, 1]]);
            await page.keyboard.press('Shift+ArrowUp');
            assert.deepEqual(await selected(), [[3, 1]]);
            results.push({ modifier, passed: true });
        }
        assert.deepEqual(errors, []);
        assert.equal(results.length, 2);
        console.log(JSON.stringify({ browser: await browser.version(), results, pageErrors: errors }, null, 2));
    }
    finally {
        await browser?.close();
    }
}
