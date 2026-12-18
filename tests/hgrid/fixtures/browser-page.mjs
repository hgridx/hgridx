import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

export const repository = new URL('../../../', import.meta.url);

export function createBrowserServer(port = 0) {
  return createServer({
    configFile: false,
    root: fileURLToPath(repository),
    logLevel: 'error',
    optimizeDeps: {noDiscovery: true, entries: []},
    // Start automatic fixture ports above the default development ports.
    server: {host: '127.0.0.1', port: port || 5300, strictPort: port !== 0, watch: null},
  });
}

export async function openGridPage(page, base = process.env.HGRID_BROWSER_BASE) {
  if (!base) throw new Error('Run this file with npm run test:browser:file');
  const url = new URL('/__grid_fixture', base).href;
  const route = request => request.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><meta charset="utf-8">
      <link rel="stylesheet" href="/src/HGridX.css">
      <body style="margin:0">
        <div id="grid" style="width:320px;height:100px"></div>
        <script type="module">
          import {HGridX, HGridXStore} from '/src/index.ts';
          const store = new HGridXStore([{value: 'Ready'}]);
          const grid = new HGridX([{bind: 'value'}], store);
          grid.mount(document.querySelector('#grid'));
        </script>
      </body>`,
  });
  await page.route(url, route);
  try {
    await page.goto(url);
  } finally {
    await page.unroute(url, route);
  }
}
