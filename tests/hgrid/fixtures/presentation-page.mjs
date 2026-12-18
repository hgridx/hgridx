import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createBrowserServer} from './browser-page.mjs';

export async function withContractPage(runCases) {
const server = await createBrowserServer();
let browser;
try {
  await server.listen(); browser = await chromium.launch({headless: true, channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', ignoreDefaultArgs: ['--hide-scrollbars']});
  const page = await browser.newPage({viewport: {width: 1400, height: 1000}}), errors = [], results = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__presentation_contracts', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><html><body style="margin:20px"></body></html>'}));
  await page.goto(`${base}/__presentation_contracts`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.evaluate(async () => {
    window.api = await import('/src/index.ts'); window.fixtures = [];
    window.make = (columns, rows, options = {}) => {
      fixtures.forEach(f => f.grid.destroy()); fixtures.length = 0; document.body.replaceChildren();
      const wrapper = document.createElement('div'); wrapper.id = 'main'; wrapper.style.cssText = 'width:602px;height:320px'; document.body.append(wrapper);
      const store = new api.HGridXStore(rows), grid = new api.HGridX(columns, store, options), events = [], messages = [];
      for (const name of ['editStart', 'editEnd', 'error', 'cellSelectionChange']) grid.on(name, event => events.push(event));
      grid.setToastMessageHandler(message => { messages.push(message); return false; });
      grid.mount(wrapper); window.f = {grid, store, wrapper, events, messages}; fixtures.push(f); return f;
    };
    window.rows = () => Array.from({length: 200}, (_, a) => ({a, b: a, c: a, d: a, e: a}));
    window.columns = () => ['a', 'b', 'c', 'd', 'e'].map(bind => ({bind, text: bind, width: 100}));
  });
  const settle = (frames = 4) => page.evaluate(async frames => { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); }, frames);
  const cell = (row, col) => page.locator(`#main .hgx__data-row[data-row-index="${row}"] [data-column-index="${col}"]`);
  const run = async (name, fn) => {
    const before = errors.length;
    try { await fn(); assert.deepEqual(errors.slice(before), []); results.push({name, status: 'passed'}); console.log(`PASS presentation contracts ${name}`); }
    catch (error) { results.push({name, status: 'failed', error: String(error)}); console.error(`FAIL presentation contracts ${name}`, error); }
  };
  const menu = async (index = 0) => {
    await page.evaluate(() => f.grid.openHeaderOption()); await settle();
    await page.locator(`#main .hgx__header-option[data-column-index="${index}"]`).click();
  };
  const filter = async () => { await menu(); await page.locator('#main [data-action="filter"]').click(); };

  await runCases({page, errors, results, settle, cell, run, menu, filter});
  await page.evaluate(() => fixtures.forEach(f => f.grid.destroy()));
  console.log(JSON.stringify({pass: results.every(r => r.status === 'passed'), browser: browser.version(), results, pageErrors: errors}));
  assert.equal(results.every(r => r.status === 'passed'), true, 'presentation contracts scenarios');
} finally { await browser?.close(); await server.close(); }

}
