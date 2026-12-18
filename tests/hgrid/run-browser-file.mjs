import {pathToFileURL} from 'node:url';
import {configureBrowser, runBrowserFiles} from './browser-regression-runner.mjs';
import {createBrowserServer, repository} from './fixtures/browser-page.mjs';

export async function runPublicBrowserFiles(files, base) {
  const port = Number(process.env.HGRID_BROWSER_PORT ?? 5194);
  if (!Number.isInteger(port) || port < 1 || port > 65535 || port === 5174) throw new Error('Use a validation port other than 5174');
  const previousBase = process.env.HGRID_BROWSER_BASE;
  const configuration = configureBrowser();
  let server;
  try {
    server = await createBrowserServer(port);
    await server.listen();
    process.env.HGRID_BROWSER_BASE = `http://127.0.0.1:${port}`;
    const results = await runBrowserFiles(files, base, configuration.engine);
    return {engine: configuration.engine, channel: configuration.channel, results};
  } finally {
    configuration.restore();
    await server?.close();
    if (previousBase === undefined) delete process.env.HGRID_BROWSER_BASE;
    else process.env.HGRID_BROWSER_BASE = previousBase;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error('Usage: npm run test:browser:file -- tests/hgrid/<feature>.browser.mjs');
  console.log(JSON.stringify(await runPublicBrowserFiles(files, repository), null, 2));
}
