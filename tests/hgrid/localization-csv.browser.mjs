import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const source = '/@fs/' + fileURLToPath(new URL('../../src/', import.meta.url)).replaceAll('\\', '/');
const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage({acceptDownloads: true});
  const base = process.env.HGRID_BROWSER_BASE;
  await page.route('**/__localization_csv', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><div id="host" style="width:280px;height:220px"></div>'}));
  await page.goto(base + '/__localization_csv');
  await page.addStyleTag({url: base + source + 'HGridX.css'});
  await page.evaluate(async source => {
    window.api = await import(source);
    const store = new api.HGridXStore([{a: null}, {a: '(빈 값)'}, {a: 'content'}]);
    const grid = new api.HGridX([{bind: 'a', editType: 'text'}], store, {language: 'en', toastPosition: 'bottom-right'});
    window.f = {grid, store};
    grid.mount(document.querySelector('#host'));
    grid.openHeaderOption();
    grid.showToastMessage('A long message '.repeat(4), 60000);
  }, source + 'index.ts');
  const toast = page.locator('.hgx__toast');
  const input = page.locator('.hgx__filter-input');
  assert.equal(await toast.getAttribute('data-position'), 'bottom-right');
  for (const position of ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right']) {
    await page.evaluate(position => f.grid.setToastPosition(position), position);
    const box = await toast.boundingBox();
    const root = await page.locator('.hgx').boundingBox();
    assert.ok(box.x >= root.x && box.x + box.width <= root.x + root.width);
    const horizontal = position.endsWith('-left') ? box.x - root.x
      : position.endsWith('-right') ? root.x + root.width - box.x - box.width
      : box.x + box.width / 2 - root.x - root.width / 2;
    assert.ok(Math.abs(horizontal - (position.endsWith('-center') ? 0 : 12)) <= 1);
    if (position.startsWith('top-')) assert.ok(box.y >= (await input.boundingBox()).y + (await input.boundingBox()).height);
    else assert.ok(Math.abs(root.y + root.height - box.y - box.height - 12) <= 1);
    assert.equal(await toast.getAttribute('data-position'), position);
  }
  await page.evaluate(() => {f.grid.selectCell(0, 0); document.querySelector('.hgx').focus();});
  await toast.click();
  await toast.waitFor({state: 'hidden'});
  assert.deepEqual(await page.evaluate(() => f.grid.getSelectedCells()), [[0, 0]]);
  assert.equal(await page.locator('.hgx').evaluate(grid => grid === document.activeElement), true);
  await page.evaluate(() => f.grid.showToastMessage('Automatic dismissal', 100));
  await toast.waitFor({state: 'hidden'});
  await page.locator('.hgx__header-option').click();
  await page.locator('[data-action="filter"]').click();
  const popup = page.locator('.hgx__filter-popup');
  await popup.getByRole('button', {name: 'Clear all'}).click();
  await popup.locator('label').filter({hasText: '(Blank)'}).locator('input').check();
  const search = popup.getByRole('searchbox');
  await search.focus();
  for (const [language, placeholder] of [['ZH', '搜索值'], ['JA', '値を検索'], ['KO', '값 검색']]) {
    await page.evaluate(language => f.grid.setLanguage(language), language);
    assert.equal(await search.getAttribute('placeholder'), placeholder);
    assert.equal(await search.evaluate(node => node === document.activeElement), true);
    assert.equal(await popup.locator('input[type="checkbox"]:checked').count(), 1);
  }
  await popup.getByRole('button', {name: '적용', exact: true}).click();
  assert.deepEqual(await page.evaluate(() => [...f.store]), [{a: null}]);
  await page.evaluate(() => {
    f.grid.setLocaleMessages('vi', {noData: 'Không có dữ liệu'});
    f.grid.setLanguage('vi');
    f.store.loadData([]);
  });
  await page.waitForFunction(() => document.querySelector('.hgx__empty-cell')?.textContent === 'Không có dữ liệu');
  assert.equal(await page.evaluate(() => f.grid.getMessage('columnOptions')), '열 옵션');
  await page.evaluate(() => f.grid.setNoDataMessage({vi: 'Trống', ja: '空'}));
  assert.equal(await page.locator('.hgx__empty-cell').textContent(), 'Trống');
  await page.evaluate(() => f.grid.setLanguage('ja'));
  assert.equal(await page.locator('.hgx__empty-cell').textContent(), '空');
  const csv = '\ufeffa\r\n"hello, world"';
  await page.evaluate(() => {
    f.store.loadData([{a: 'hello, world'}]);
    f.grid.selectCell(0, 0);
    f.grid.startEdit(0, 0);
  });
  const editor = page.locator('.hgx__editor input');
  await editor.fill('uncommitted draft');
  await page.evaluate(() => f.grid.setLanguage('EN'));
  assert.equal(await editor.inputValue(), 'uncommitted draft');
  assert.equal(await editor.evaluate(node => node === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => f.grid.getSelectedCells()), [[0, 0]]);
  const pending = page.waitForEvent('download');
  await page.evaluate(() => {
    api.downloadCsv(f.grid.exportCsv(), 'export.csv');
  });
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'export.csv');
  assert.equal(await readFile(await download.path(), 'utf8'), csv);
  assert.equal(await page.evaluate(() => {
    f.grid.destroy();
    try { f.grid.exportCsv(); } catch (error) { return /destroyed/.test(error.message); }
    return false;
  }), true);
  await page.evaluate(() => {
    const widget = new api.HGridXPagingWidget([{bind: 'a'}], [{a: 1}], {
      gridOptions: {language: 'en', messages: {en: {openFilter: 'Show filters'}}}
    });
    widget.mount(document.querySelector('#host'));
    window.widget = widget;
  });
  await page.getByRole('button', {name: 'Show filters'}).waitFor();
  assert.equal(await page.evaluate(() => { widget.grid.setLanguage('EN'); return widget.grid.getLanguage(); }), 'en');
  await page.evaluate(() => widget.grid.showToastMessage('Default placement', 60000));
  assert.equal(await toast.getAttribute('data-position'), 'top-center');
  await page.evaluate(() => widget.grid.setLanguage('ja'));
  await page.getByRole('button', {name: 'フィルターを開く'}).waitFor();
  await page.getByRole('navigation', {name: 'ローカルページ'}).waitFor();
  await page.evaluate(() => widget.grid.setLocaleMessages('ja', {openFilter: 'フィルター表示'}));
  await page.getByRole('button', {name: 'フィルター表示'}).waitFor();
  console.log('PASS toast placement, live translation, stable blank selection and CSV download');
} finally { await browser.close(); }
