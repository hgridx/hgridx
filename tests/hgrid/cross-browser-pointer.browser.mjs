import assert from 'node:assert/strict';
import {browserEngine} from './fixtures/cross-browser-input.mjs';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {configureBrowser} from './browser-regression-runner.mjs';

const issue = process.env.HGRID_POINTER_CASE;
if (issue && !['B1', 'B2'].includes(issue)) throw new Error(`Unknown HGRID_POINTER_CASE: ${issue}`);
const configuration = configureBrowser();
const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)),
  logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []},
  server: {host: '127.0.0.1', port: 0, watch: null}});
let browser;
const results = [];
try {
  await server.listen();
  browser = await chromium.launch({headless: true});
  const errors = [];
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const openPage = async () => {
    const page = await browser.newPage({viewport: {width: 1100, height: 900}});
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/__pointer_check', route => route.fulfill({contentType: 'text/html',
      body: '<!doctype html><html><body style="margin:20px"><p id="selection-text">Selected text for native drag regression</p><div id="fixture" style="width:700px;height:500px"></div></body></html>'}));
    await page.goto(`${base}/__pointer_check`);
    await page.addStyleTag({url: `${base}/src/HGridX.css`});
    if (browserEngine === 'webkit') await page.evaluate(() => {
      document.addEventListener('dragstart', event => { if (event.isTrusted) window.nativeHeaderDrag = true; }, true);
    });
    return page;
  };
  let page = await openPage();

  for (const selected of issue === 'B1' ? [] : [false, true]) {
    for (const ending of ['pointerup', 'pointercancel', 'Escape', 'destroy', 'lostpointercapture', 'dragstart', 'close', 'reopen', 'disable']) {
      await page.evaluate(async () => {
        window.pointerCheck?.grid.destroy();
        const {HGridX, HGridXStore} = await import('/src/index.ts');
        const grid = new HGridX([{bind: 'name', text: 'Name', width: 200}], new HGridXStore([{name: 'Ada'}]));
        grid.mount(document.querySelector('#fixture'));
        window.pointerCheck = {grid};
      });
      await page.locator('#fixture .hgx__header-option').click();
      await page.locator('#fixture [data-action="filter"]').click();
      const popup = page.locator('#fixture .hgx__filter-popup');
      const handle = page.locator('#fixture .hgx__filter-popup-resizer');
      await page.evaluate(selected => {
        const selection = getSelection();
        selection.removeAllRanges();
        if (selected) {
          const range = document.createRange();
          range.setStartBefore(document.querySelector('#selection-text'));
          range.setEndAfter(document.querySelector('.hgx__filter-popup-resizer'));
          selection.addRange(range);
          if (selection.isCollapsed) throw Error('Selection fixture is empty');
        }
        document.querySelector('.hgx__filter-popup-resizer').addEventListener('pointerdown', event => {
          window.pointerCheck.pointerId = event.pointerId;
        }, {once: true});
        const add = document.addEventListener.bind(document), remove = document.removeEventListener.bind(document);
        const listeners = new Map();
        document.addEventListener = (type, listener, options) => {
          if (['pointermove', 'pointerup', 'pointercancel', 'dragstart'].includes(type)) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(listener);
          }
          return add(type, listener, options);
        };
        document.removeEventListener = (type, listener, options) => {
          listeners.get(type)?.delete(listener);
          return remove(type, listener, options);
        };
        Object.assign(window.pointerCheck, {add, remove, listeners, popup: document.querySelector('.hgx__filter-popup')});
      }, selected);
      const box = await handle.boundingBox(), initial = await popup.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (const distance of [10, 25, 40]) {
        await page.mouse.move(x + distance, y + distance, {steps: 3});
        const size = await popup.boundingBox();
        assert.ok(Math.abs(size.width - initial.width - distance) < 1, `${selected}/${ending}: continuous width at ${distance}`);
        assert.ok(Math.abs(size.height - initial.height - distance) < 1, `${selected}/${ending}: continuous height at ${distance}`);
      }
      if (ending === 'pointerup') await page.mouse.up();
      else if (ending === 'Escape') await page.keyboard.press('Escape');
      else await page.evaluate(ending => {
        const {grid} = window.pointerCheck;
        const handle = document.querySelector('.hgx__filter-popup-resizer');
        if (ending === 'destroy') {grid.destroy(); grid.destroy();}
        else if (ending === 'disable') grid.setEnabled(false);
        else if (ending === 'close') grid.closeFilterPopup();
        else if (ending === 'reopen') grid.openFilterPopup(0);
        else if (ending === 'dragstart') handle.dispatchEvent(new DragEvent('dragstart', {bubbles: true}));
        else {
          // The real mouse pointer is captured by this handle.
          const pointerId = window.pointerCheck.pointerId;
          if (ending === 'lostpointercapture') {
            if (!handle.hasPointerCapture(pointerId)) throw Error('Real mouse capture missing');
            handle.releasePointerCapture(pointerId);
          } else handle.dispatchEvent(new PointerEvent('pointercancel', {bubbles: true, pointerId}));
        }
      }, ending);
      // A pending capture loss is delivered at the next pointer event.
      await page.mouse.move(x + 40, y + 40);
      const before = await page.evaluate(() => [window.pointerCheck.popup.style.width, window.pointerCheck.popup.style.height]);
      await page.mouse.move(x + 100, y + 100, {steps: 3});
      await page.mouse.up();
      const after = await page.evaluate(() => {
        const {popup, listeners, add, remove} = window.pointerCheck;
        document.addEventListener = add;
        document.removeEventListener = remove;
        return {size: [popup.style.width, popup.style.height], remaining: [...listeners.values()].reduce((n, set) => n + set.size, 0),
          captured: popup.querySelector('.hgx__filter-popup-resizer').hasPointerCapture(window.pointerCheck.pointerId)};
      });
      assert.deepEqual(after.size, before, `${selected}/${ending}: resize continued after end`);
      assert.equal(after.remaining, 0, `${selected}/${ending}: listener leak`);
      assert.equal(after.captured, false, `${selected}/${ending}: capture leak`);
      results.push({issue: 'B2', selected, ending, pass: true});
    }
  }
  const mountHeader = async (kind = 'normal') => {
    if (browserEngine === 'webkit' && await page.evaluate(() => window.nativeHeaderDrag === true)) {
      await page.close();
      page = await openPage();
    }
    await page.mouse.move(1000, 800);
    await page.evaluate(async kind => {
      getSelection().removeAllRanges();
      window.pointerCheck?.grid.destroy();
      const {HGridX, HGridXStore} = await import('/src/index.ts');
      const columns = ['A', 'B', 'C', 'D'].map((bind, index) => ({bind,
        text: kind === 'group' ? [index < 2 ? 'AB' : 'CD', bind] : bind,
        width: kind === 'hidden' && index === 1 ? 0 : 100,
        fixed: kind === 'fixed' && index === 0, noDrag: kind === 'noDrag' && index === 0}));
      const grid = new HGridX(columns, new HGridXStore([{A: 1, B: 2, C: 3, D: 4}]), {columnDraggable: true});
      grid.mount(document.querySelector('#fixture'));
      window.pointerCheck = {grid};
      await new Promise(requestAnimationFrame);
    }, kind);
  };
  const widths = () => page.evaluate(() => Array.from({length: 4}, (_, index) => window.pointerCheck.grid.getColumnDefinition(index).width));
  const order = () => page.evaluate(() => Array.from({length: 4}, (_, index) => window.pointerCheck.grid.getColumnDefinition(index).bind));
  for (const kind of issue === 'B2' ? [] : ['normal', 'hidden', 'fixed', 'last']) {
    // Sample both handle and ordinary Header hits around each visual boundary.
    for (const offset of [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5]) {
      await mountHeader(kind);
      const point = await page.evaluate(({kind, offset, fractional}) => {
        const cells = [...document.querySelectorAll('#fixture .hgx__header-row:first-child > .hgx__header-cell')];
        const cell = kind === 'hidden' ? cells[1] : kind === 'last' ? cells.at(-1) : cells[0];
        const rect = cell.getBoundingClientRect();
        const x = (kind === 'hidden' ? rect.left : rect.right) + offset, y = rect.top + rect.height / 2;
        const hitX = fractional ? x : Math.floor(x), hitY = fractional ? y : Math.floor(y);
        const hit = document.elementFromPoint(hitX, hitY);
        const handle = hit?.closest('.hgx__column-resizer, .hgx__column-reopen');
        return {x: hitX, y: hitY, column: handle ? Number(handle.dataset.resizeColumnIndex) : null,
          reopen: handle?.classList.contains('hgx__column-reopen'), hit: hit?.className};
      }, {kind, offset, fractional: browserEngine === 'chromium'});

      const before = await widths();
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      await page.mouse.move(point.x + 30, point.y, {steps: 6});
      assert.equal(await page.locator('#fixture .hgx__resize-guide').isVisible(), point.column !== null, `${kind}/${offset}: guide/hit mismatch`);
      assert.deepEqual(await widths(), before, 'Header width must wait for pointerup');
      await page.mouse.up();
      const expected = [...before];
      if (point.column !== null) expected[point.column] = point.reopen ? 30 : before[point.column] + 30;
      assert.deepEqual(await widths(), expected, `${kind}/${offset}: resize/reopen width`);
      assert.deepEqual(await order(), ['A', 'B', 'C', 'D'], 'Resize reordered columns');
      results.push({issue: 'B1', kind, offset, column: point.column, hit: point.hit,
        widths: expected, order: ['A', 'B', 'C', 'D'], pass: true});
    }
  }
  for (const action of issue === 'B2' ? [] : ['redraw', 'disable-enable', 'destroy']) {
    await mountHeader();
    const handle = page.locator('#fixture .hgx__column-resizer').first();
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    assert.equal(await handle.evaluate(element => element.parentElement.draggable), false);
    await page.evaluate(action => {
      const {grid} = window.pointerCheck;
      const retained = document.querySelector('#fixture .hgx__header-cell');
      window.pointerCheck.retained = retained;
      if (action === 'redraw') grid.redrawAll();
      else if (action === 'disable-enable') {grid.setEnabled(false); grid.setEnabled(true);}
      else grid.destroy();
      if (!retained.draggable) throw Error('Transient draggable state survived cleanup');
    }, action);
    if (action !== 'destroy') {
      // No mouse move between replacement and pointerdown.
      await page.mouse.down();
      await page.mouse.move(x + 30, y, {steps: 6});
      await page.mouse.up();
      assert.equal((await widths())[0], 130, `${action}: stationary pointer resize`);
      const header = page.locator('#fixture .hgx__header-cell').first();
      const rect = await header.boundingBox();
      await page.mouse.move(rect.x + 30, rect.y + rect.height / 2);
      assert.equal(await header.evaluate(element => element.draggable), true);
    }
    results.push({issue: 'B1', action, pass: true});
  }
  for (const kind of issue === 'B2' ? [] : ['normal', 'group', 'fixed', 'noDrag']) {
    await mountHeader(kind);
    const headers = page.locator('#fixture .hgx__header-row').first().locator(':scope > .hgx__header-cell');
    const source = await headers.first().boundingBox(), target = await headers.last().boundingBox();
    await page.mouse.move(source.x + 30, source.y + source.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width - 20, target.y + target.height / 2, {steps: 12});
    await page.mouse.up();
    const expected = kind === 'normal' ? ['B', 'C', 'D', 'A'] : kind === 'group' ? ['C', 'D', 'A', 'B'] : ['A', 'B', 'C', 'D'];
    assert.deepEqual(await order(), expected, `${kind}: ordinary Header drag contract`);
    results.push({issue: 'B1', kind, ordinaryDrag: true, pass: true});
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({engine: configuration.engine, browser: await browser.version(), results, pageErrors: errors}, null, 2));
} finally {
  await browser?.close();
  await server.close();
  configuration.restore();
}
