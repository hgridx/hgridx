import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from '../fixtures/browser-page.mjs';

const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await openGridPage(page);
  await page.locator('.hgx__cell').first().waitFor();
  await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore} = await import(moduleUrl);
    const wrapper = document.createElement('div');
    wrapper.id = 'checkbox-callback-check';
    wrapper.style.cssText = 'width: 600px; height: 500px;';
    document.body.prepend(wrapper);
    const store = new HGridXStore(Array.from({length: 10}, (_, id) => ({id, name: `Person ${id}`})));
    const grid = new HGridX([{bind: 'name', text: 'Name', width: 200}], store);
    grid.mount(wrapper);
    window.checkboxCallbackCheck = {grid, store, calls: 0, checkedRows: [], acceptedRows: [], errors: []};
    window.checkboxCallbackCheck.reject = () => { window.checkboxCallbackCheck.calls++; return false; };
    grid.on('filterRow', window.checkboxCallbackCheck.reject);
  }, '/@fs/' + fileURLToPath(new URL('../../../src/index.ts', import.meta.url)).replaceAll('\\', '/'));
  const open = async () => {
    await page.locator('#checkbox-callback-check .hgx__header-option').click();
    await page.locator('#checkbox-callback-check [data-action="filter"]').click();
  };
  const popup = page.locator('#checkbox-callback-check .hgx__filter-popup');
  const apply = popup.locator('.hgx__filter-popup-apply');
  await open(); await apply.click();
  assert.equal(await page.evaluate(() => window.checkboxCallbackCheck.store.getRowCount()), 0);
  assert.equal(await page.evaluate(() => window.checkboxCallbackCheck.calls), 10);
  await page.evaluate(() => {
    const state = window.checkboxCallbackCheck;
    state.grid.off('filterRow', state.reject);
    state.store.resetFilter();
    state.store.setSort([{bind: 'id', direction: 'desc'}]);
    state.grid.on('filterRow', () => { throw new Error('expected filter callback error'); });
    state.grid.on('filterRow', event => {
      state.checkedRows.push(event.rowIndex);
      return event.rowData.id === 2;
    });
    state.grid.on('filterRow', event => { state.acceptedRows.push(event.rowIndex); });
    state.grid.on('error', event => state.errors.push(event.source));
  });
  await open();
  await popup.getByRole('button', {name: 'Clear all', exact: true}).click();
  for (const id of [1, 2]) await popup.locator('label').filter({hasText: `Person ${id}`}).locator('input').check();
  await apply.click();
  const result = await page.evaluate(() => ({rows: [...window.checkboxCallbackCheck.store].map(row => row.id),
    checked: window.checkboxCallbackCheck.checkedRows, accepted: window.checkboxCallbackCheck.acceptedRows,
    errors: window.checkboxCallbackCheck.errors, sorted: window.checkboxCallbackCheck.store.isSorted()}));
  assert.deepEqual(result, {rows: [2], checked: [1, 2], accepted: [2], errors: ['filterRow', 'filterRow'], sorted: true});
  await page.evaluate(() => window.checkboxCallbackCheck.store.resetFilter());
  const input = page.locator('#checkbox-callback-check .hgx__filter-input');
  await input.fill('Person 1;Person 2'); await input.press('Enter');
  assert.equal(await page.evaluate(() => window.checkboxCallbackCheck.store.getValue(0, 'id')), 2);
  assert.equal(await page.evaluate(() => window.checkboxCallbackCheck.store.getRowCount()), 1);
  assert.equal(await page.evaluate(() => window.checkboxCallbackCheck.errors.length), 4);
  await page.evaluate(() => window.checkboxCallbackCheck.store.resetFilter());
  await open();
  await page.evaluate(() => window.checkboxCallbackCheck.store.resetFilter());
  const beforeDisabledApply = await page.evaluate(() => {
    const state = window.checkboxCallbackCheck;
    return {rows: [...state.store].map(row => row.id), checked: [...state.checkedRows],
      accepted: [...state.acceptedRows], errors: [...state.errors], calls: state.calls};
  });
  await page.evaluate(() => {
    window.checkboxCallbackCheck.oldApply = document.querySelector('#checkbox-callback-check .hgx__filter-popup-apply');
    window.checkboxCallbackCheck.grid.setEnabled(false);
    window.checkboxCallbackCheck.oldApply.click();
  });
  assert.equal(await page.evaluate(() => window.checkboxCallbackCheck.store.getRowCount()), 10);
  assert.deepEqual(await page.evaluate(() => {
    const state = window.checkboxCallbackCheck;
    return {rows: [...state.store].map(row => row.id), checked: [...state.checkedRows],
      accepted: [...state.acceptedRows], errors: [...state.errors], calls: state.calls};
  }), beforeDisabledApply);
  await page.evaluate(() => window.checkboxCallbackCheck.grid.destroy());
  assert.deepEqual(pageErrors, []);
  console.log(JSON.stringify({browser: await browser.version(), rejectAllCallback: true, valueAndCallbackIntersection: true,
    falseShortCircuitAndErrorIsolation: true, sortedViewPreserved: true, textParity: true, disabledApplyIgnored: true, pageErrors}, null, 2));
} finally { await browser.close(); }

// Combined text/value filters and UI reset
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
      const filterRows = [
          { id: 1, name: 'Ada', team: 'Platform', other: 'Grace' },
          { id: 2, name: 'Ada', team: 'Research', other: 'Grace' },
          { id: 3, name: 'Grace', team: 'Platform', other: 'Ada' },
          { id: 4, name: 'Linus', team: 'Platform', other: 'Ada' }
      ];
      const filterFixture = { columns: [{ text: 'Name', bind: 'name', width: 160 },
              { text: 'Team', bind: 'team', width: 180 }], rows: filterRows };
      const ids = () => page.evaluate(() => [...window.filterState.store].map(row => row.id));
      const commitText = async (text) => { await inputs().first().fill(text); await inputs().first().press('Enter'); await nextFrame(); };
      const selectValues = async (index, values) => {
          await openFilter(index);
          for (const checkbox of await checks().all())
              await checkbox.setChecked(values.includes(await checkbox.getAttribute('data-value')));
          await popup().locator('.hgx__filter-popup-apply').click();
          await nextFrame();
      };
      await test('combined: text tokens OR, same-column and cross-column AND, and empty conditions', async () => {
          await mount(filterFixture);
          await commitText(' Ada ; Grace ; ');
          assert.deepEqual(await ids(), [1, 2, 3]);
          await selectValues(0, ['Ada']);
          await selectValues(1, ['Platform']);
          assert.deepEqual(await ids(), [1]);
          await commitText('Grace');
          assert.deepEqual(await ids(), []);
          await selectValues(0, []);
          assert.deepEqual(await ids(), [3]);
          await commitText('');
          assert.deepEqual(await ids(), [1, 3, 4]);
          await selectValues(1, []);
          assert.deepEqual(await ids(), [1, 2, 3, 4]);
          assert.equal(await page.evaluate(() => window.filterState.store.isFiltered()), false);
      });
      await test('combined: checkbox Apply preserves uncommitted text and IME Enter does not commit', async () => {
          await mount(filterFixture);
          await openFilter(1);
          await inputs().first().evaluate(input => { input.value = 'Grace'; input.dispatchEvent(new Event('input', { bubbles: true })); });
          for (const checkbox of await checks().all())
              await checkbox.setChecked(await checkbox.getAttribute('data-value') === 'Platform');
          await popup().locator('.hgx__filter-popup-apply').click();
          assert.deepEqual(await ids(), [1, 3, 4]);
          await inputs().first().focus();
          await inputs().first().evaluate(input => {
              input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
              input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true }));
          });
          assert.deepEqual(await ids(), [1, 3, 4]);
          await inputs().first().evaluate(input => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
          await inputs().first().press('Enter');
          assert.deepEqual(await ids(), [3]);
          await page.evaluate(() => { window.filterState.grid.closeHeaderOption(); window.filterState.grid.openHeaderOption(); });
          assert.deepEqual(await drafts(), ['Grace', '']);
      });
      await test('combined: Filter Clear clears UI and rejects an old popup Apply and input blur', async () => {
          await mount(filterFixture);
          await commitText('Ada');
          await selectValues(1, ['Platform']);
          await openFilter(1);
          await page.evaluate(() => {
              const state = window.filterState;
              state.oldInput = state.wrapper.querySelector('.hgx__filter-input');
              state.oldApply = state.wrapper.querySelector('.hgx__filter-popup-apply');
              state.grid.handleOptionAction('filter-clear', 0);
              state.oldApply.click();
              state.oldInput.dispatchEvent(new FocusEvent('blur'));
          });
          assert.deepEqual(await ids(), [1, 2, 3, 4]);
          assert.deepEqual(await drafts(), ['', '']);
          assert.equal(await popup().isVisible(), false);
          await openFilter(1);
          assert.ok((await checked()).every(item => item.checked));
      });
      await test('combined: Reset column clears only its conditions and bind change invalidates its popup', async () => {
          await mount(filterFixture);
          await commitText('Ada');
          await selectValues(0, ['Ada']);
          await selectValues(1, ['Platform']);
          await command(0, 'column-default');
          assert.deepEqual(await ids(), [1, 3, 4]);
          assert.deepEqual(await drafts(), ['', '']);
          await commitText('Ada');
          await openFilter(0);
          await page.evaluate(() => {
              const state = window.filterState, oldApply = state.wrapper.querySelector('.hgx__filter-popup-apply');
              state.grid.updateColumnDefinition(0, { bind: 'other' });
              oldApply.click();
          });
          assert.deepEqual(await ids(), [1, 3, 4]);
          assert.deepEqual(await drafts(), ['', '']);
          assert.equal(await popup().isVisible(), false);
      });
      for (const reset of ['resetColumnDefinitions', 'resetHeaderOption', 'Reset all']) {
          await test(`combined: ${reset} clears all applied conditions and popup drafts`, async () => {
              await mount(filterFixture);
              await commitText('Ada');
              await selectValues(1, ['Platform']);
              await openFilter(1);
              await page.evaluate(reset => {
                  const state = window.filterState, oldApply = state.wrapper.querySelector('.hgx__filter-popup-apply');
                  if (reset === 'Reset all')
                      state.grid.handleOptionAction('column-default-all', 0);
                  else
                      state.grid[reset]();
                  oldApply.click();
                  if (reset === 'resetHeaderOption')
                      state.grid.openHeaderOption();
              }, reset);
              assert.deepEqual(await ids(), [1, 2, 3, 4]);
              assert.deepEqual(await drafts(), ['', '']);
              assert.equal(await popup().isVisible(), false);
              await openFilter(1);
              assert.ok((await checked()).every(item => item.checked));
          });
      }
      await test('combined: load keeps drafts until a commit, and next Grid commit replaces external filtering', async () => {
          await mount(filterFixture);
          await commitText('Ada');
          await selectValues(1, ['Platform']);
          await page.evaluate(rows => window.filterState.store.loadData(rows), filterRows);
          await nextFrame();
          assert.deepEqual(await ids(), [1, 2, 3, 4]);
          assert.deepEqual(await drafts(), ['Ada', '']);
          await inputs().first().press('Enter');
          assert.deepEqual(await ids(), [1]);
          await page.evaluate(() => window.filterState.store.filterData(row => row.id === 4));
          await nextFrame();
          assert.deepEqual(await ids(), [4]);
          await inputs().first().press('Enter');
          assert.deepEqual(await ids(), [1]);
      });
      await test('combined: duplicate bind intersections follow real reorder and Restore layout', async () => {
          await mount({ rows: filterRows });
          await selectValues(0, ['Ada', 'Grace']);
          await selectValues(1, ['Grace', 'Linus']);
          assert.deepEqual(await ids(), [3]);
          await reorder();
          await command(0, 'column-fix');
          await command(0, 'column-init-fix');
          assert.deepEqual(await ids(), [3]);
          await openFilter(0);
          assert.deepEqual((await checked()).filter(item => item.checked).map(item => item.value), ['Ada', 'Grace']);
          await popup().locator('.hgx__filter-popup-close').click();
          await selectValues(1, []);
          assert.deepEqual(await ids(), [1, 2, 3]);
      });
      await page.evaluate(() => window.filterState.grid.destroy());
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ passed: results.length, results, pageErrors: errors }, null, 2));
  }
  finally {
      await browser.close();
  }

}
