import assert from 'node:assert/strict';
import {verifyCopyModes, withFilterCopyPage} from './fixtures/filter-copy-page.mjs';

await withFilterCopyPage(async ({page, base, results, failures}) => {
  for (const mode of ['load', 'delete', 'nested']) {
    await page.evaluate(async mode => {
      window.fixture?.grid.destroy(); document.body.replaceChildren();
      const {HGridX, HGridXStore} = await import('/src/index.ts');
      const store = new HGridXStore([{a: 'A'}, {a: 'B'}, {a: 'A-two'}]);
      const grid = new HGridX([{bind: 'a', width: 180}], store);
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
      grid.mount(wrapper); grid.openHeaderOption();
      const fixture = window.fixture = {grid, store, calls: 0, errors: []};
      grid.on('error', event => fixture.errors.push(String(event.error)));
      grid.on('filterRow', () => {
        if (++fixture.calls !== 1) return;
        if (mode === 'load') store.loadData([{a: 'A-new'}, {a: 'B-new'}]);
        if (mode === 'delete') store.deleteRow(0);
        if (mode === 'nested') store.filterData(row => row.a === 'B');
      });
    }, mode);
    const input = page.locator('.hgx__filter-input').first();
    await input.fill('A'); await input.press('Enter');
    const first = await page.evaluate(() => ({data: window.fixture.store.getData(), calls: window.fixture.calls}));
    await input.press('Enter');
    const second = await page.evaluate(() => ({data: window.fixture.store.getData(), calls: window.fixture.calls}));
    await input.press('Enter'); await input.blur();
    const last = await page.evaluate(() => ({data: window.fixture.store.getData(), calls: window.fixture.calls, errors: window.fixture.errors}));
    try {
      assert.equal(first.calls, 1);
      assert.deepEqual(first.data, mode === 'load' ? [{a:'A-new'}, {a:'B-new'}] : mode === 'delete' ? [{a:'B'}, {a:'A-two'}] : [{a:'B'}]);
      assert.deepEqual(second.data, mode === 'load' ? [{a:'A-new'}] : mode === 'delete' ? [{a:'A-two'}] : [{a:'A'}, {a:'A-two'}]);
      assert.equal(second.calls, mode === 'nested' ? 3 : 2);
      assert.equal(last.calls, second.calls, 'successful Enter/blur deduplicates');
      assert.deepEqual(last.errors, []); results.push(`filter-${mode}`);
    } catch (error) { failures.push(`${mode}: ${error.message}`); }
  }
  await page.evaluate(async () => {
    window.fixture.grid.destroy(); document.body.replaceChildren();
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const fixture = window.fixture = {armed: false, resets: 0};
    const row = {a: 'A', get id() { if (fixture.armed) { fixture.armed = false; fixture.store.filterData(row => row.a === 'B'); } return 2; }};
    const store = fixture.store = new HGridXStore([row, {a: 'B', id: 1}]);
    store.setSort([{bind: 'id', direction: 'asc'}]);
    const reset = store.resetFilter.bind(store);
    store.resetFilter = () => { fixture.resets++; return reset(); };
    const grid = fixture.grid = new HGridX([{bind: 'a', width: 180}], store);
    const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
    grid.mount(wrapper); grid.openHeaderOption();
  });
  const clearInput = page.locator('.hgx__filter-input').first();
  await clearInput.fill('A'); await clearInput.press('Enter');
  await clearInput.fill(''); await page.evaluate(() => { window.fixture.armed = true; });
  await clearInput.press('Enter');
  assert.deepEqual(await page.evaluate(() => window.fixture.store.getData().map(row => row.a)), ['B']);
  await clearInput.press('Enter');
  assert.deepEqual(await page.evaluate(() => window.fixture.store.getData().map(row => row.a)), ['B', 'A']);
  const resets = await page.evaluate(() => window.fixture.resets);
  await clearInput.press('Enter'); await clearInput.blur();
  assert.equal(await page.evaluate(() => window.fixture.resets), resets);
  results.push('reset-filter-retry');
  for (const mode of ['redraw', 'load', 'value']) {
    for (const destroyAt of ['color', 'background']) {
      await page.evaluate(async ({mode, destroyAt}) => {
        window.fixture.grid.destroy(); document.body.replaceChildren();
        const {HGridX, HGridXStore} = await import('/src/index.ts');
        const fixture = window.fixture = {armed: false, after: 0, ended: false, caught: null};
        const store = fixture.store = new HGridXStore([{a: 1}, {a: 2}]);
        const callback = point => () => {
          if (fixture.ended) fixture.after++;
          if (fixture.armed && point === destroyAt) { fixture.armed = false; fixture.grid.destroy(); fixture.ended = true; }
          return 'red';
        };
        const grid = fixture.grid = new HGridX([{bind: 'a', color: callback('color'), backgroundColor: callback('background')}], store);
        const wrapper = fixture.wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
        grid.mount(wrapper); fixture.armed = true;
        try {
          if (mode === 'redraw') grid.redrawAll();
          else if (mode === 'load') store.loadData([{a: 3}, {a: 4}]);
          else store.setValue(0, 'a', 5);
        } catch (error) { fixture.caught = error.message; }
      }, {mode, destroyAt});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const actual = await page.evaluate(() => {
        const f = window.fixture; f.grid.destroy();
        return {caught: f.caught, after: f.after, ended: f.ended, children: f.wrapper.childElementCount, count: f.store.getRowCount(),
          cells: f.grid.renderedCellRows.size, frame: f.grid.renderFrame, subscription: f.grid.unsubscribe, observer: f.grid.resizeObserver};
      });
      assert.deepEqual(actual, {caught: null, after: 0, ended: true, children: 0, count: 2, cells: 0, frame: null, subscription: null, observer: null});
      results.push(`destroy-${mode}-${destroyAt}`);
    }
  }
  await page.evaluate(async () => {
    window.fixture.grid.destroy(); document.body.replaceChildren();
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const failure = new Error('style failure'); let armed = false;
    const grid = new HGridX([{bind: 'a', color: () => { if (armed) throw failure; return 'red'; }}], new HGridXStore([{a: 1}]));
    const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
    grid.mount(wrapper); armed = true;
    let caught; try { grid.redrawAll(); } catch (error) { caught = error; }
    if (caught !== failure) throw new Error('style callback exception was swallowed or replaced');
    grid.destroy();
  });
  results.push('style-exception-propagation');
  await page.evaluate(() => window.fixture.grid.destroy());
  await verifyCopyModes({page, base, results, failures}, ['api-success', 'api-failure']);
});
