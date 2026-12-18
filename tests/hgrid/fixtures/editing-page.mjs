import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createBrowserServer} from './browser-page.mjs';
import {browserEngine} from './cross-browser-input.mjs';

export async function withEditingPage(runCases) {
  const server = await createBrowserServer(5196);
  let browser;
  try {
    await server.listen();
    // Playwright Firefox headless hides scrollbars with a user-agent style.
    browser = await chromium.launch({headless: browserEngine !== 'firefox',
      channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge', ignoreDefaultArgs: ['--hide-scrollbars'],
      ...(browserEngine === 'firefox' && {firefoxUserPrefs: {
        'ui.useOverlayScrollbars': 0,
        'widget.windows.window_occlusion_tracking.enabled': false
      }})});
    const page = await browser.newPage(); const errors = [], results = [];
    page.on('pageerror', error => errors.push(error.message));
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    await page.route('**/__editing', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><html><body></body></html>'}));
    await page.goto(`${base}/__editing`); await page.addStyleTag({url: `${base}/src/HGridX.css`});
    await page.evaluate(async () => {
      const api = await import('/src/index.ts'); window.api = api;
      window.make = (columns, rows, options = {}, types = {}) => {
        window.f?.grid.destroy(); document.body.replaceChildren();
        const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper);
        const store = new api.HGridXStore(rows, types), grid = new api.HGridX(columns, store, options);
        const events = [], messages = [];
        for (const name of ['editStart', 'editEnd', 'editReject', 'error']) grid.on(name, event => events.push({...event}));
        grid.setToastMessageHandler(message => { messages.push(message.key); return false; });
        grid.mount(wrapper); window.f = {grid, store, wrapper, events, messages}; return window.f;
      };
    });
    const run = async (name, fn) => { await fn(); assert.deepEqual(errors, [], name); results.push(name); console.log(`PASS editing: ${name}`); };
    const editor = () => page.locator('.hgx__editor input');
    const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

    await runCases({page, run, editor, settle});
    await page.evaluate(() => window.f.grid.destroy());
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({browser: browser.version(), results, pageErrors: errors}));
  } finally { await browser?.close(); await server.close(); }
}
