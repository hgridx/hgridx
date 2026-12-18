import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const seeds = Number(process.env.HGRID_EDIT_FUZZ_SEEDS ?? 6);
const steps = Number(process.env.HGRID_EDIT_FUZZ_STEPS ?? 400);
const port = Number(process.env.HGRID_EDIT_FUZZ_PORT ?? 5198);
if (![seeds, steps, port].every(n => Number.isInteger(n) && n > 0) || port === 5174 || port > 65535) throw Error('Invalid fuzz configuration');
const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../', import.meta.url)),
  logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []},
  plugins: [{name: 'editing-fuzz', configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (request.url !== '/__editing-fuzz') return next();
      response.setHeader('Content-Type', 'text/html'); response.end('<!doctype html><html><body></body></html>');
    });
  }}], server: {host: '127.0.0.1', port, strictPort: true, watch: null}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({headless: true, channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge'});
  const page = await browser.newPage(); const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${port}`;
  await page.goto(`${base}/__editing-fuzz`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const listeners = [];
    const add = document.addEventListener, remove = document.removeEventListener;
    const capture = options => typeof options === 'object' ? !!options?.capture : !!options;
    document.addEventListener = function(type, handler, options) {
      const cap = capture(options);
      if (!listeners.some(e => e.type === type && e.handler === handler && e.capture === cap)) listeners.push({type, handler, capture: cap});
      return add.call(this, type, handler, options);
    };
    document.removeEventListener = function(type, handler, options) {
      const index = listeners.findIndex(e => e.type === type && e.handler === handler && e.capture === capture(options));
      if (index >= 0) listeners.splice(index, 1);
      return remove.call(this, type, handler, options);
    };
    const rows = () => Array.from({length: 40}, (_, i) => ({a: `a${i}`, b: i, c: false, d: `d${i}`, e: 'x'}));
    const ensure = (condition, message) => { if (!condition) throw Error(message); };
    let f;
    const cleanup = () => {
      if (!f) return;
      // Grid.destroy intentionally releases an active session without editEnd.
      const editing = Number(f.grid.isEditing()), ends = f.ends;
      ensure(f.starts - f.ends === editing, 'pre-destroy event balance');
      f.grid.destroy();
      ensure(listeners.length === 0, `destroy listeners: ${listeners.map(e => e.type)}`);
      ensure(!document.querySelector('.fuzz-popup,.hgx__editor'), 'destroy DOM leak');
      ensure(f.ends === ends && !f.grid.isEditing(), 'destroy must be silent');
      f = null;
    };
    const make = virtual => {
      cleanup(); document.body.replaceChildren();
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:520px;height:230px'; document.body.append(wrapper);
      const popupEditor = p => {
        const element = document.createElement('input'); element.value = String(p.value ?? '');
        const popup = document.createElement('button'); popup.className = 'fuzz-popup'; popup.textContent = 'choose';
        popup.onclick = () => p.commit(); document.body.append(popup);
        return {element, getValue: () => element.value, containsTarget: target => popup.contains(target), destroy: () => popup.remove()};
      };
      const store = new HGridXStore(rows(), {b: 'number', c: 'boolean'});
      const grid = new HGridX([
        {bind: 'a', width: 140, fixed: true, editType: 'text'},
        {bind: 'b', width: 140, editType: {type: 'number', min: 0, max: 1000}},
        {bind: 'c', width: 140, editType: 'checkbox'},
        {bind: 'd', width: 140, editType: {type: 'custom', editor: popupEditor}},
        {bind: 'e', width: 140, editType: ({row}) => row % 3 === 0 ? null : {type: 'text', maxLength: 4}}
      ], store, {columnVirtualScroll: virtual});
      f = {grid, store, wrapper, starts: 0, ends: 0, errors: [], rejected: false};
      grid.on('editStart', () => f.starts++); grid.on('editEnd', () => f.ends++);
      grid.on('error', event => f.errors.push(String(event.error)));
      grid.setToastMessageHandler(() => false); grid.mount(wrapper);
    };
    window.fuzzBegin = seed => {
      let state = seed;
      const random = max => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) % max; };
      make(random(2) === 1);
      window.fuzzStep = () => {
        const op = random(25), row = random(Math.max(1, f.store.getRowCount())), col = random(5);
        const description = {op, row, col};
        window.fuzzAction = description;
        if (random(100) < 2) { description.remount = true; make(random(2) === 1); return description; }
        const {grid, store, wrapper} = f;
        const viewport = wrapper.querySelector('.hgx__viewport');
        const input = wrapper.querySelector('.hgx__editor input');
        switch (op) {
          case 0: case 1: grid.startEdit(row, col, [undefined, 'x', '5', '-'][random(4)]); break;
          case 2: if (input) { input.value = ['', 'abc', '12', '-', '2000', 'x1', 'toolong', '5'][random(8)]; input.dispatchEvent(new Event('input', {bubbles: true})); } break;
          case 3: grid.commitEdit(); break;
          case 4: grid.cancelEdit(); break;
          case 5: viewport.scrollTop = random(1400); viewport.scrollLeft = random(300); break;
          case 6: grid.setColumnWidth(col, 90 + random(100)); break;
          case 7: grid.redrawAll(); break;
          case 8: grid.updateColumnDefinition(col, {editType: ['text', 'number', null, undefined][random(4)]}); break;
          case 9: store.setSort([{bind: ['a', 'b'][random(2)], direction: random(2) ? 'asc' : 'desc'}]); break;
          case 10: store.filterData((_data, index) => index % 2 === 0); break;
          case 11: store.resetFilter(); break;
          case 12: store.loadData(rows()); break;
          case 13: store.deleteRow(row); break;
          case 14: store.insertRow(row); break;
          case 15: store.setValue(row, ['a', 'b', 'c', 'd', 'e'][col], col === 1 ? random(100) : col === 2 ? !!random(2) : 'next'); break;
          case 16: f.rejected = !f.rejected; f.stopValidation?.(); f.stopValidation = store.on("beforeValueChange", () => !f.rejected); break;
          case 17: store.suspendEvents(); store.setValue(row, 'a', 'batch'); store.resumeEvents(); break;
          case 18: case 19: case 20: {
            const cells = [...wrapper.querySelectorAll('.hgx__data-row .hgx__cell')];
            const headers = [...wrapper.querySelectorAll('[role="columnheader"]')];
            const target = op === 18 ? cells[random(Math.max(1, cells.length))] : op === 19 ? headers[random(Math.max(1, headers.length))] : random(2) ? viewport : document.body;
            if (target) {
              const coordinates = {};
              if (target === viewport) {
                const rect = viewport.getBoundingClientRect(), inside = !!random(2);
                const scaleX = rect.width / viewport.offsetWidth, scaleY = rect.height / viewport.offsetHeight;
                coordinates.clientX = inside ? rect.left + (viewport.clientLeft + viewport.clientWidth / 2) * scaleX : rect.right;
                coordinates.clientY = inside ? rect.top + (viewport.clientTop + viewport.clientHeight - 1) * scaleY : rect.bottom;
                Object.assign(description, {viewportInside: inside, ...coordinates});
              }
              target.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true, button: 0, pointerId: 1, ...coordinates}));
              target.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, button: 0, pointerId: 1, ...coordinates}));
              target.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, ...coordinates}));
            }
            break;
          }
          case 21: {
            const cell = wrapper.querySelector(`.hgx__data-row [data-column-index="${col}"]`);
            cell?.dispatchEvent(new MouseEvent('dblclick', {bubbles: true})); break;
          }
          case 22: {
            const key = ['Enter', 'Escape', 'F2', ' ', 'x', '5', 'Tab', 'ArrowDown', 'Process'][random(9)];
            const target = input ?? wrapper.querySelector('.hgx');
            target.dispatchEvent(new KeyboardEvent('keydown', {key, keyCode: key === 'Process' ? 229 : 0, bubbles: true, cancelable: true})); break;
          }
          case 23: grid.selectCell(row, col); break;
          case 24: wrapper.querySelector('.hgx__data-row input[type="checkbox"]')?.click(); break;
        }
        return description;
      };
    };
    window.fuzzCheck = async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise(resolve => setTimeout(resolve, 20));
      const editing = f.grid.isEditing(), cell = f.grid.getEditingCell(), root = f.wrapper.querySelector('.hgx');
      ensure(document.querySelectorAll('.hgx__editor').length === Number(editing), 'overlay count');
      ensure(root.classList.contains('hgx--editing') === editing && !!cell === editing, 'session flags');
      ensure(f.starts - f.ends === Number(editing), 'event balance');
      const expected = editing ? ['click:true', 'keydown:false', 'mousedown:true', 'pointerdown:true'] : [];
      ensure(JSON.stringify(listeners.map(e => `${e.type}:${e.capture}`).sort()) === JSON.stringify(expected), 'document listeners');
      ensure(editing || !document.querySelector('.fuzz-popup'), 'popup leak');
      ensure(f.errors.length === 0, `error events: ${f.errors}`);
      if (editing) {
        ensure(root.contains(document.activeElement) || !!document.activeElement?.closest('.fuzz-popup'), 'editor focus');
        const rendered = f.wrapper.querySelector(`.hgx__data-row[data-row-index="${cell.row}"] [data-column-index="${cell.col}"]`);
        if (rendered) {
          const a = rendered.getBoundingClientRect(), b = document.querySelector('.hgx__editor').getBoundingClientRect();
          ensure(['left', 'top', 'width', 'height'].every(key => Math.abs(a[key] - b[key]) <= 1), `editor bounds: ${JSON.stringify({a: a.toJSON(), b: b.toJSON()})}`);
        }
      }
    };
    window.fuzzCleanup = cleanup;
  });
  for (let seed = 1; seed <= seeds; seed++) {
    const history = [];
    await page.evaluate(seed => window.fuzzBegin(seed), seed);
    for (let step = 0; step < steps; step++) {
      try {
        const action = await page.evaluate(() => window.fuzzStep());
        await page.evaluate(() => window.fuzzCheck()); assert.deepEqual(errors, []);
        history.push(action);
        if (history.length > 12) history.shift();
      } catch (error) {
        const action = await page.evaluate(() => window.fuzzAction).catch(() => null);
        throw new Error(`seed=${seed} step=${step} action=${JSON.stringify(action)} history=${JSON.stringify(history)}`, {cause: error});
      }
    }
    await page.evaluate(() => window.fuzzCleanup()); console.log(`PASS editing fuzz seed=${seed} steps=${steps}`);
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({seeds, steps, pageErrors: errors, browser: browser.version()}));
} finally { await browser?.close(); await server.close(); }
