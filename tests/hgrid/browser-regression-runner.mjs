import {chromium, firefox, webkit} from 'playwright';
import {relative} from 'node:path';
import {fileURLToPath} from 'node:url';

let virtualDefaultResponses = 0;
const activeBrowsers = new Set();
const engineRequirements = [
  {files: /(?:div-accessibility-lifecycle|active-cell-attributes|editing-ime)\.browser\.mjs$/, engines: ['chromium'], reason: 'CDP requires Chromium'},
  {files: /filter-copy-fallback\.browser\.mjs$/, engines: ['chromium', 'firefox'], reason: 'hgrid.test host mapping requires Chromium or Firefox'},
];
export function columnVirtualDefaultResponses() { return virtualDefaultResponses; }

export function renameSnapshotApi(source) {
  return source.replace(/\bHDataStore/g, 'HGridXStore')
    .replace(/\b(create|get)?HGrid(?!X)/g, '$1HGridX')
    .replace(/\bHGRID_THEME_/g, 'HGRIDX_THEME_');
}

export function configureBrowser() {
  const engine = process.env.HGRID_BROWSER ?? 'chromium';
  if (!['chromium', 'firefox', 'webkit'].includes(engine)) throw new Error(`Unknown HGRID_BROWSER: ${engine}`);
  const channel = process.env.HGRID_BROWSER_CHANNEL ?? 'msedge';
  const originalLaunch = chromium.launch;
  const browserType = {chromium, firefox, webkit}[engine];
  const launch = browserType.launch.bind(browserType);
  const previousNoProxy = process.env.NO_PROXY;
  const entries = (previousNoProxy ?? '').split(',').map(value => value.trim()).filter(Boolean);
  for (const host of ['127.0.0.1', 'hgrid.test']) if (!entries.includes(host)) entries.push(host);
  process.env.NO_PROXY = entries.join(',');
  chromium.launch = options => {
    const {channel: ignoredChannel, ...rest} = options ?? {};
    return launch({...rest, ...(engine === 'chromium' && channel ? {channel} : {})}).then(browser => {
      activeBrowsers.add(browser);
      browser.once('disconnected', () => activeBrowsers.delete(browser));
      if (process.env.HGRID_COLUMN_VIRTUAL !== '1') return browser;
      const install = async target => {
        await target.route('**/src/HGridX.ts*', async route => {
          // Browser host-resolver rules do not apply to Playwright's HTTP client.
          const url = new URL(route.request().url());
          if (url.hostname === 'hgrid.test') url.hostname = '127.0.0.1';
          const response = await route.fetch({url: url.href});
          const source = await response.text();
          const token = 'this.columnVirtualScroll = options.columnVirtualScroll ?? false;';
          if (!source.includes(token)) throw Error('Column virtual test default was not applied');
          virtualDefaultResponses++;
          await route.fulfill({response, body: source.replace(token, token.replace('false', 'true'))});
        });
        return target;
      };
      const newContext = browser.newContext.bind(browser), newPage = browser.newPage.bind(browser);
      browser.newContext = async (...args) => install(await newContext(...args));
      browser.newPage = async (...args) => install(await newPage(...args));
      return browser;
    });
  };
  return {engine, channel: engine === 'chromium' ? channel : null, restore() {
    chromium.launch = originalLaunch;
    if (previousNoProxy === undefined) delete process.env.NO_PROXY;
    else process.env.NO_PROXY = previousNoProxy;
  }};
}

export async function runBrowserFiles(files, base, engine) {
  const results = [];
  for (const file of files) {
    const url = new URL(file, base);
    const label = relative(fileURLToPath(new URL('../../', import.meta.url)), fileURLToPath(url)).replaceAll('\\', '/');
    const requirement = engineRequirements.find(({files}) => files.test(file));
    if (requirement && !requirement.engines.includes(engine)) {
      results.push({file: label, status: 'unsupported', reason: requirement.reason});
      continue;
    }
    console.log(`RUN ${label}`);
    const previousBrowsers = new Set(activeBrowsers);
    try {
      await import(url.href);
      results.push({file: label, status: 'passed'});
    } catch (error) {
      console.error(`FAIL ${label}`, error);
      results.push({file: label, status: 'failed', error: String(error)});
      process.exitCode = 1;
    } finally {
      // A fixture may fail before reaching its own try/finally (for example newPage).
      // Only close browsers launched by this file, preserving any caller-owned browser.
      for (const browser of activeBrowsers) {
        if (previousBrowsers.has(browser)) continue;
        try { await browser.close(); }
        catch (error) {
          console.error(`CLEANUP FAIL ${label}`, error);
          const result = results.at(-1);
          if (result?.status === 'passed') Object.assign(result, {status: 'failed', error: `Browser cleanup: ${error}`});
          process.exitCode = 1;
        }
      }
    }
  }
  return results;
}
