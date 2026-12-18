import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {browserEngine} from './cross-browser-input.mjs';

export async function withFilterCopyPage(runCases, {insecure = false} = {}) {
  const server = await createServer({configFile: false, root: fileURLToPath(new URL('../../../', import.meta.url)),
    logLevel: 'error', optimizeDeps: {noDiscovery: true, entries: []},
    plugins: [{name: 'filter-copy-fixture', configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url !== '/__filter_copy') return next();
        response.setHeader('Content-Type', 'text/html');
        response.end('<!doctype html><html><body></body></html>');
      });
    }}],
    server: {host: '127.0.0.1', port: 5195, allowedHosts: ['hgrid.test'], watch: null}});
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({headless: true, channel: process.env.HGRID_BROWSER_CHANNEL ?? 'msedge',
      ...(insecure && browserEngine === 'firefox' && {firefoxUserPrefs: {'network.dns.localDomains': 'hgrid.test'}}),
      ...(insecure && browserEngine === 'chromium' && {args: ['--host-resolver-rules=MAP hgrid.test 127.0.0.1', '--no-proxy-server']})});
    const page = await browser.newPage();
    const errors = [], failures = [], results = [];
    page.on('pageerror', error => errors.push(error.message));
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    await page.goto(`${base}/__filter_copy`);
    await page.addStyleTag({url: `${base}/src/HGridX.css`});
    await runCases({page, base, results, failures});
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    console.log(JSON.stringify({browser: browser.version(), results, errors}));
  } finally { await browser?.close(); await server.close(); }
}

export async function verifyCopyModes({page, base, results, failures}, modes) {
  for (const mode of modes) {
    const fallback = mode.startsWith('fallback');
    await page.goto(`${fallback ? base.replace('127.0.0.1', 'hgrid.test') : base}/__filter_copy`);
    await page.addStyleTag({url: `${fallback ? base.replace('127.0.0.1', 'hgrid.test') : base}/src/HGridX.css`});
    const environment = await page.evaluate(async mode => {
      const {HGridX, HGridXStore} = await import('/src/index.ts');
      const grid = new HGridX([{bind: 'a', width: 180}], new HGridXStore([{a:'first'}, {a:'second'}, {a:'third'}]));
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:240px'; document.body.append(wrapper); grid.mount(wrapper);
      const fixture = window.fixture = {grid, toasts: [], copied: []};
      grid.setToastMessageHandler(message => { fixture.toasts.push(message.key); });
      if (mode === 'fallback-false') document.execCommand = () => false;
      if (mode === 'fallback-throw') document.execCommand = () => { throw Error('copy failed'); };
      if (mode.startsWith('api')) navigator.clipboard.writeText = async text => {
        fixture.copied.push(text);
        if (mode === 'api-failure') throw Error('clipboard rejected');
      };
      return {secure: isSecureContext, clipboard: !!navigator.clipboard};
    }, mode);
    await page.locator('.hgx__data-row .hgx__cell').first().click();
    await page.keyboard.press('Control+c');
    await page.waitForFunction(() => window.fixture.toasts.length === 1);
    const afterCopy = await page.evaluate(() => ({focused: document.activeElement === document.querySelector('.hgx'),
      temporary: document.querySelectorAll('textarea').length, toasts: window.fixture.toasts, copied: window.fixture.copied}));
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    const selected = await page.evaluate(() => window.fixture.grid.getSelectedCells());
    await page.evaluate(() => window.fixture.grid.destroy());
    try {
      assert.equal(environment.clipboard, !fallback, 'fallback uses a naturally insecure HTTP origin');
      assert.equal(environment.secure, !fallback);
      assert.equal(afterCopy.temporary, 0); assert.equal(afterCopy.focused, true);
      assert.deepEqual(afterCopy.toasts, [mode.endsWith('success') ? 'clipboardCopied' : 'clipboardCopyFailed']);
      if (!fallback) assert.deepEqual(afterCopy.copied, ['first']);
      assert.deepEqual(selected, [[2, 0]]); results.push(mode);
    } catch (error) { failures.push(`${mode}: ${error.message}`); }
  }
}
