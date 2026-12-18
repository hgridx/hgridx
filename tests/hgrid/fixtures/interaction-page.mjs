import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createBrowserServer} from './browser-page.mjs';

export async function withContractPage(runCases) {
const server = await createBrowserServer();
let browser;
try {
  await server.listen();
  browser = await chromium.launch({headless: true, channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', ignoreDefaultArgs: ['--hide-scrollbars']});
  const page = await browser.newPage({viewport: {width: 1400, height: 1000}}), errors = [], results = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__interaction_contracts', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><html><body style="margin:20px"></body></html>'}));
  await page.goto(`${base}/__interaction_contracts`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
  await page.addStyleTag({content: '.hgx__viewport::-webkit-scrollbar{width:12px;height:12px}'});
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts'); window.api = {HGridX, HGridXStore}; window.fixtures = [];
    window.make = (columns, rows, options = {}, types = {}, style = '') => {
      for (const f of fixtures) f.grid.destroy(); fixtures.length = 0; document.body.replaceChildren();
      const wrapper = document.createElement('div'); wrapper.style.cssText = `width:602px;height:320px;${style}`; document.body.append(wrapper);
      const store = new HGridXStore(rows, types), grid = new HGridX(columns, store, options), events = [];
      for (const name of ['cellSelectionChange', 'cellClick', 'editStart', 'editEnd', 'editReject', 'error']) grid.on(name, e => events.push(e));
      grid.mount(wrapper); window.f = {wrapper, store, grid, events}; fixtures.push(f); return f;
    };
    window.rows = () => Array.from({length: 12}, (_, a) => ({a, b: a, c: a, d: a, e: a}));
    window.columns = () => ['a', 'b', 'c', 'd', 'e'].map(bind => ({bind, text: bind, width: 100}));
  });
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const cell = (row, col) => page.locator(`.hgx__data-row[data-row-index="${row}"] [data-column-index="${col}"]`).first();
  const point = async (row, col) => { const box = await cell(row, col).boundingBox(); assert.ok(box); return {x: box.x + 35, y: box.y + box.height / 2}; };
  const run = async (name, fn) => {
    try { await fn(); assert.deepEqual(errors, []); results.push({name, status: 'passed'}); console.log(`PASS interaction contracts ${name}`); }
    catch (error) { results.push({name, status: 'failed', error: String(error)}); console.error(`FAIL interaction contracts ${name}`, error); }
  };

  await runCases({page, errors, results, settle, cell, point, run});
  await page.evaluate(() => fixtures.forEach(f => f.grid.destroy()));
  console.log(JSON.stringify({pass: results.every(r => r.status === 'passed'), browser: browser.version(), results, pageErrors: errors}));
  assert.equal(results.every(r => r.status === 'passed'), true, 'interaction contracts scenarios'); assert.deepEqual(errors, []);
} finally { await browser?.close(); await server.close(); }

}
