import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createBrowserServer, openGridPage} from './fixtures/browser-page.mjs';
import {chromium} from 'playwright';

const server = await createBrowserServer();
let browser;
try {
  await server.listen();
  browser = await chromium.launch({channel:'msedge',headless:true});
  const page = await browser.newPage();
  await openGridPage(page, 'http://127.0.0.1:' + server.httpServer.address().port);
  await page.evaluate(async url => {
    const {HGridX,HGridXStore} = await import(url);
    const wrapper = document.createElement('div');
    wrapper.id = 'filter-indicators'; wrapper.style.cssText = 'width:600px;height:300px';
    document.body.prepend(wrapper);
    const store = new HGridXStore([{name:'Alpha',status:'Open'},{name:'Beta',status:'Closed'}]);
    const grid = new HGridX([{bind:'name',text:'이름',width:220},{bind:'status',text:'상태',width:220}],store);
    grid.mount(wrapper); window.indicatorCheck = {grid,store};
  }, '/@fs/'+fileURLToPath(new URL('../../src/index.ts',import.meta.url)).replaceAll('\\','/'));
  const root = page.locator('#filter-indicators');
  const input = root.locator('.hgx__filter-input').first();
  const option = root.locator('.hgx__header-option').first();
  const icons = root.locator('.hgx__filter-indicator');
  await input.fill('Alpha');
  assert.equal(await icons.count(),0);
  await input.press('Enter');
  await icons.waitFor();
  assert.match(await option.getAttribute('title'),/텍스트 포함 \(Alpha\)/);
  assert.equal(await option.getAttribute('aria-label'),await option.getAttribute('title'));
  await page.evaluate(()=>window.indicatorCheck.store.setSort([{bind: 'name', direction: 'asc'}]));
  await page.waitForFunction(()=>document.querySelector('#filter-indicators .hgx__header-option').textContent==='↑⋮');
  assert.equal(await icons.count(),1);
  await page.evaluate(()=>window.indicatorCheck.grid.redrawAll());
  assert.equal(await icons.count(),1);
  await input.fill(' '); await input.press('Enter');
  await page.waitForFunction(()=>!document.querySelector('#filter-indicators .hgx__filter-indicator'));
  await option.click(); await root.locator('[data-action="filter"]').click();
  const popup = root.locator('.hgx__filter-popup');
  // The default all-values draft has no indicator until Apply.
  assert.equal(await icons.count(),0);
  await popup.locator('.hgx__filter-popup-apply').click();
  await icons.waitFor();
  assert.match(await option.getAttribute('title'),/선택값/);
  assert.equal(await page.evaluate(()=>window.indicatorCheck.store.getRowCount()),2);
  await page.keyboard.press('Escape');
  await option.click(); await root.locator('[data-action="filter-clear"]').click();
  await page.waitForFunction(()=>!document.querySelector('#filter-indicators .hgx__filter-indicator'));
  await input.fill('Alpha'); await input.press('Enter'); await icons.waitFor();
  await page.evaluate(()=>window.indicatorCheck.store.loadData([{name:'Alpha',status:'Open'}]));
  await page.waitForFunction(()=>!document.querySelector('#filter-indicators .hgx__filter-indicator'));
  await page.evaluate(()=>window.indicatorCheck.grid.destroy());
  console.log('Filter indicators: passed');
} finally {
  await browser?.close(); await server.close();
}
