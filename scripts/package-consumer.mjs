import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {relative, resolve} from 'node:path';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import ts from 'typescript';
import {configureBrowser} from '../tests/hgrid/browser-regression-runner.mjs';

const root = process.cwd();
mkdirSync('test-results', {recursive: true});
const directory = mkdtempSync(resolve('test-results/consumer-'));
const run = args => execFileSync(process.execPath, args, {cwd: directory, stdio: 'inherit'});
const packed = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--json', '--pack-destination', directory], {encoding: 'utf8'}))[0];
assert.ok(packed.files.some(file => file.path === 'dist/types/index.d.ts'));
const declarationNames = ['HGridX', 'HGridXStore', 'HGridXTheme',
  'widgets/HGridXWidget', 'widgets/HGridXPagingWidget', 'widgets/HGridXInfiniteWidget'];
for (const name of declarationNames) {
  assert.ok(packed.files.some(file => file.path === `dist/types/${name}.d.ts`), `Missing declaration for ${name}`);
}
assert.deepEqual(packed.files.map(file => file.path)
  .filter(path => /^dist\/types\/(?:widgets\/)?(?:HGrid(?!X)|HDataStore).*\.d\.ts$/.test(path)), []);
assert.ok(packed.files.some(file => file.path === 'dist/hgridx.css'));
assert.ok(!packed.files.some(file => /^(src|tests|reference|playground)\//.test(file.path)));
assert.ok(!packed.files.some(file => file.path === 'docs/api-migration-history.md'));
for (const name of ['usage', 'product-scope', 'cell-editing', 'widgets', 'infinite-widget', 'theme', 'css-variables']) {
  for (const folder of ['docs', 'docs/en']) {
    const path = `${folder}/${name}.md`;
    assert.ok(packed.files.some(file => file.path === path), `Missing package guide: ${path}`);
  }
}
assert.equal(packed.name, '@hgridx/core');
const installed = resolve(directory, 'node_modules', packed.name);
mkdirSync(installed, {recursive: true});
execFileSync('tar', ['-xzf', packed.filename, '--strip-components=1', '-C', relative(directory, installed).replaceAll('\\', '/')], {cwd: directory});
const declarationEntry = resolve(installed, 'dist/types/index.d.ts');
const program = ts.createProgram([declarationEntry], {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext});
const checker = program.getTypeChecker();
const entrySymbol = checker.getSymbolAtLocation(program.getSourceFile(declarationEntry));
const publicExports = checker.getExportsOfModule(entrySymbol);
assert.deepEqual(publicExports.map(symbol => symbol.name).filter(name => /HGrid(?!X)|HDataStore|^HGRID_THEME_/.test(name)), []);
for (const exported of publicExports) {
  const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
  assert.ok(symbol.getDocumentationComment(checker).length, `Missing package JSDoc: ${exported.name}`);
}
for (const {path} of packed.files.filter(file => /^dist\/types\/.*\.d\.ts$/.test(file.path))) {
  const filename = resolve(installed, path);
  const source = ts.createSourceFile(filename, readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest);
  function checkJSDoc(node) {
    for (const doc of node.jsDoc ?? []) {
      const line = source.getLineAndCharacterOfPosition(doc.getStart(source)).line + 1;
      assert.doesNotMatch(doc.getText(source), /\p{Script=Hangul}/u, `Hangul in package JSDoc: ${path}:${line}`);
    }
    ts.forEachChild(node, checkJSDoc);
  }
  checkJSDoc(source);
}
assert.ok(packed.files.some(file => file.path === 'CHANGELOG.md'));

writeFileSync(resolve(directory, 'package.json'), JSON.stringify({type: 'module'}));
writeFileSync(resolve(directory, 'runtime-exports.mjs'), `
import assert from 'node:assert/strict';
import * as api from '@hgridx/core';
const renamedExports = ['HGridX', 'HGridXStore', 'HGridXWidget', 'HGridXPagingWidget', 'HGridXInfiniteWidget',
  'createHGridXTheme', 'getHGridXColorContrast', 'HGRIDX_THEME_PRESETS', 'HGRIDX_THEME_COLOR_VARIABLES'];
for (const name of renamedExports) assert.ok(Object.hasOwn(api, name), 'Missing runtime export: ' + name);
assert.deepEqual(Object.keys(api).filter(name => /HGrid(?!X)|HDataStore|^HGRID_THEME_/.test(name)), []);
`);
run([resolve(directory, 'runtime-exports.mjs')]);
writeFileSync(resolve(directory, 'tsconfig.json'), JSON.stringify({compilerOptions: {target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, noEmit: true}, include: ['*.ts']}));
writeFileSync(resolve(directory, 'obsolete-exports.ts'), `
// @ts-expect-error old Grid class name was removed.
import {HGrid} from '@hgridx/core';
// @ts-expect-error old Grid options type was removed.
import type {HGridOptions} from '@hgridx/core';
// @ts-expect-error old Widget class name was removed.
import {HGridWidget} from '@hgridx/core';
// @ts-expect-error old theme factory name was removed.
import {createHGridTheme} from '@hgridx/core';
// @ts-expect-error old theme constant name was removed.
import {HGRID_THEME_PRESETS} from '@hgridx/core';
// @ts-expect-error old Store class name was removed.
import {HDataStore} from '@hgridx/core';
// @ts-expect-error old Store reader type was removed.
import type {HDataStoreReader} from '@hgridx/core';
// @ts-expect-error old Store row type was removed.
import type {HDataStoreRowType} from '@hgridx/core';
`);
writeFileSync(resolve(directory, 'consumer.ts'), `
import {HGridX, HGridXStore, HGridXWidget, HGridXPagingWidget, HGridXInfiniteWidget, type HGridXViewportInfo, type HGridXPagingWidgetOptions, type HGridXColumn, type HGridXToastHandler, type HGridXToastMessage,
  type HGridXLanguage, type HGridXStoreEventMap, type HGridXMessageKey, type HGridXWidgetHandle} from '@hgridx/core';
import '@hgridx/core/style.css';
type Row = {name: string; score: number};
const store = new HGridXStore<Row>([{name: 'Ada', score: 7}]);
const columns: HGridXColumn<Row>[] = [{bind: 'name', fixed: true}, {bind: 'score', editType: 'number'}];
const grid = new HGridX(columns, store, {toastDurationMs: 500, overscanRows: 2});
function verifyPublicTypes() {
// @ts-expect-error old options are removed.
new HGridX(columns, store, {toastPopupSecond: 2});
const currentTheme: Readonly<import('@hgridx/core').HGridXThemeOptions> = grid.getTheme();
const enabled: boolean = grid.isEnabled();
const display: string | null = grid.getDisplayValue(0, grid.getColumnIndex('name'));
const headerContent: HTMLElement | null = grid.getHeaderContentElement(grid.getColumnIndex('name'));
const active = grid.getActiveCell();
const ranges = grid.getSelectedRanges();
const layout: readonly import('@hgridx/core').HGridXColumnState[] = grid.getColumnState();
const filters: readonly import('@hgridx/core').HGridXFilterState[] = grid.getFilterState();
grid.clearSelection();
grid.applyColumnState(layout);
grid.setFilterState(filters);
// @ts-expect-error Current theme snapshots are readonly.
currentTheme.preset = 'teal';
if (active) {
  // @ts-expect-error Active cell coordinates are readonly.
  active.row = 0;
}
// @ts-expect-error Selection range entries are readonly.
ranges[0].endRow = 10;
// @ts-expect-error Column state entries are readonly.
layout[0].width = 100;
// @ts-expect-error Filter state values are deeply readonly.
filters[0].values?.push('label:2');
// @ts-expect-error A display column coordinate must be numeric.
grid.getDisplayValue(0, 'name');
// @ts-expect-error A display column coordinate must be numeric.
grid.getHeaderContentElement('name');
const initial: import('@hgridx/core').HGridXInitialOptions = grid.getInitialOptions();
// @ts-expect-error Initial constructor options are readonly.
initial.theme = {preset: 'teal'};
if (initial.theme) {
  // @ts-expect-error Nested options are readonly.
  initial.theme.preset = 'teal';
}
if (typeof initial.headerHeight === 'object') {
  // @ts-expect-error Initial option arrays are readonly.
  initial.headerHeight[0] = 12;
}
new HGridXWidget(columns, store, {toolbar: false, footer: false, gridOptions: {headerHeight: 80}});
// @ts-expect-error Widget area flags are booleans.
new HGridXWidget(columns, store, {toolbar: 'no'});
// @ts-expect-error Grid options belong inside gridOptions.
new HGridXWidget(columns, store, {headerHeight: 80});
// @ts-expect-error unprefixed Store type was replaced.
type OldStoreType = import('@hgridx/core').RowType;
// @ts-expect-error old Store type DataType is absent.
type OldDataType = import('@hgridx/core').DataType;
// @ts-expect-error old Store type DataTypeMap is absent.
type OldDataTypeMap = import('@hgridx/core').DataTypeMap;
// @ts-expect-error old Store type SortInfo is absent.
type OldSortInfo = import('@hgridx/core').SortInfo;
// @ts-expect-error old Store type UpdatedDataObject is absent.
type OldUpdatedDataObject = import('@hgridx/core').UpdatedDataObject;
// @ts-expect-error old Store type ColumnChangeEvent is absent.
type OldColumnChangeEvent = import('@hgridx/core').ColumnChangeEvent;
// @ts-expect-error old Store type StoreChangeEvent is absent.
type OldStoreChangeEvent = import('@hgridx/core').StoreChangeEvent;
// @ts-expect-error old selection event was replaced.
grid.on('cellSelected', () => {});
// @ts-expect-error old Store event was replaced.
store.on('columnChanged', () => {});
// @ts-expect-error old Grid event viewportChanged is absent.
grid.on('viewportChanged', () => {});
// @ts-expect-error old Grid event afterHeaderCreated is absent.
grid.on('afterHeaderCreated', () => {});
// @ts-expect-error old Grid event headerFilter is absent.
grid.on('headerFilter', () => {});
// @ts-expect-error old Store event loaded is absent.
store.on('loaded', () => {});
// @ts-expect-error old Store event beforeColumnChange is absent.
store.on('beforeColumnChange', () => {});
// @ts-expect-error old Store event rowCountChanged is absent.
store.on('rowCountChanged', () => {});
// @ts-expect-error old Grid method was replaced.
grid.setEnableEvent(false);
// @ts-expect-error old Store method was replaced.
store.setEnableEvent(false);
// @ts-expect-error old column color field was replaced.
const oldColor: HGridXColumn<Row> = {bind: 'score', bgColor1: 'red'};
// @ts-expect-error use object sort descriptors.
store.setSort(['score DESC']);
// @ts-expect-error old sort method was replaced.
store.getSortInfo();
// @ts-expect-error old localization method is absent.
grid.setToastMessages('en', {});
// @ts-expect-error old Grid header option method is absent.
grid.isHeaderOptionOpened();
// @ts-expect-error old value reader is absent.
store.getOrgValue(0, 'score');
// @ts-expect-error old Store sort method is absent.
store.sortData(['score DESC']);
// @ts-expect-error built-in message keys use descriptive names.
const oldMessage: HGridXMessageKey = 'HOV001';
const subscription = new HGridXPagingWidget<Row>([{bind: 'score', backgroundColor: ({store}) => {
  // @ts-expect-error style callbacks receive a reader.
  store.setValue(0, 'score', 99);
  return store.getRowType(0) === 'U' ? 'red' : undefined;
}}], []);
subscription.on('pageChange', event => {
  const page: number = event.page;
  // @ts-expect-error paging payload has no addedCount.
  void event.addedCount;
  void page;
});
// @ts-expect-error misspelled Widget event is rejected.
subscription.on('pageChanged', () => {});
// @ts-expect-error old Widget filter method is absent.
subscription.setFilterOpened(true);

const range: Readonly<HGridXViewportInfo> | null = grid.getViewportInfo(); void range;
grid.on('viewportChange', event => {const count: number | undefined = event.viewport?.viewRowCount; void count;});
// @ts-expect-error loader must provide done.
new HGridXInfiniteWidget<Row>([], {loader: async () => ({rows: []})});
// @ts-expect-error cursor must retain its generic type.
new HGridXInfiniteWidget<Row, number>([], {loader: async () => ({rows: [], done: true, nextCursor: 'bad'})});
const widgetOptions: HGridXPagingWidgetOptions<Row> = {slots: {topLeft: document.createElement('button')}, page: 2};
const paging = new HGridXPagingWidget(columns, [], widgetOptions);
// @ts-expect-error paging methods preserve row types.
paging.setData([{name: 1, score: 2}]);
const remote = new HGridXPagingWidget(columns, {page: 3, loader: async () => ({rows: [], total: 0})});
const widget = new HGridXWidget(columns, store);
const infinite = new HGridXInfiniteWidget(columns, {loader: async () => ({rows: [], done: true})});
const handle: HGridXWidgetHandle<Row> = widget;
for (const view of [paging, remote, widget, infinite, handle]) view.redraw();
const reset: Promise<void> = remote.reset();
void reset;
// @ts-expect-error the old method is absent from the Widget API.
widget.refresh();
// @ts-expect-error the old method is absent from the Paging Widget API.
paging.refresh();
// @ts-expect-error the old method is absent from the Infinite Widget API.
infinite.refresh();
// @ts-expect-error the old method is absent from the Widget handle.
handle.refresh();
// @ts-expect-error the initial page is numeric.
new HGridXPagingWidget(columns, [], {page: '2'});
// @ts-expect-error Widget slots accept HTMLElements only.
new HGridXWidget(columns, store, {slots: {topLeft: '<input>'}});
// @ts-expect-error Widget summary names are checked in packed declarations.
new HGridXWidget(columns, store, {summary: ['average']});
new HGridX(columns, store, {columnDraggable: true, columnVirtualScroll: false, selectionBackgroundColor: '#fff', selectionTextColor: '#000'});
const toast: HGridXToastHandler = (message: HGridXToastMessage) => ({message: message.text, durationMs: message.durationMs});
grid.setToastMessageHandler(toast); grid.setToastMessageHandler(null);
const language: HGridXLanguage = 'en'; grid.setLanguage(language);
const offGrid: () => void = grid.on('verticalScroll', event => {
  const top: number = event.scrollTop; void top;
  // @ts-expect-error redundant axis property was removed.
  event.moveType;
}); offGrid();
grid.on('headerRender', event => {
  const cells: readonly object[] = event.headerCells; void cells;
  // @ts-expect-error old Header payload name was removed.
  event.headerCellObjList;
});
const offStore: () => void = store.on('beforeValueChange', (current, event: HGridXStoreEventMap['beforeValueChange']) => {
  const value: number = current.getRowCount(); void value; return event.newValue !== null;
}); offStore();
store.on('valueChange', (current, event) => {const row: number = event.row; void [row, current];});
store.on('load', current => {const rows: Row[] = current.getData(); void rows;});
store.off('rowCountChange', () => {});
// @ts-expect-error a toast handler must be a function or null in packed declarations.
grid.setToastMessageHandler('not a function');
// @ts-expect-error old toast duration field is absent.
const oldToast: HGridXToastHandler = (message: {waitTime: number}) => {};
// @ts-expect-error hook return values must be boolean or void.
store.on('beforeValueChange', () => 'allow');
// @ts-expect-error Store event typos are rejected.
store.on('columnChange', () => {});
// @ts-expect-error Store payloads retain their event-specific types.
store.on('valueChange', (_store, event: {row: string}) => {});
// @ts-expect-error replaced Store setters are absent.
store.setCanColumnChange(() => false);
// @ts-expect-error previous option names are absent.
new HGridX(columns, store, {isColumnVirtualScroll: true});
// @ts-expect-error previous drag option is absent.
new HGridX(columns, store, {isHeaderCellDraggable: true});
// @ts-expect-error previous selection option is absent.
new HGridX(columns, store, {selectedBgColor: '#fff'});
// @ts-expect-error previous selection text option is absent.
new HGridX(columns, store, {selectedColor: '#000'});
// @ts-expect-error old Grid selection background option is absent.
new HGridX(columns, store, {selectionBackground: '#fff'});
// @ts-expect-error old Grid selection text option is absent.
new HGridX(columns, store, {selectionText: '#000'});
// @ts-expect-error old theme primary option is absent.
grid.setTheme({primary: '#2563EB'});
// @ts-expect-error old theme color key is absent.
type OldHeaderBackground = import('@hgridx/core').HGridXThemeColors['headerBackground'];
}
grid.on('cellClick', event => {const row: number = event.row; void row;});
grid.on('filterRow', event => event.rowData.score > 0);
// @ts-expect-error typo must be rejected through the packed declarations.
grid.on('cellClik', () => {});
grid.mount(document.querySelector<HTMLElement>('#grid')!);
const slot = document.createElement('div'), input = document.createElement('input'); input.value = 'kept'; slot.append(input);
let slotEvents = 0; input.addEventListener('input', () => slotEvents++);
const widget = new HGridXWidget(columns, store, {slots: {topLeft: slot}});
widget.mount(document.querySelector<HTMLElement>('#widget')!);
const nextPage = document.createElement('button');
nextPage.type = 'button'; nextPage.textContent = 'page two';
const paging = new HGridXPagingWidget<Row>([{bind: 'name'}, {bind: 'score'}], [{name: 'Ada', score: 7}, {name: 'Grace', score: 9}], {pageSize: 1,
  slots: {topLeft: nextPage}});
nextPage.addEventListener('click', () => paging.setPage(2));
paging.mount(document.querySelector<HTMLElement>('#paging')!);
const remoteOptions: import('@hgridx/core').HGridXRemotePagingWidgetOptions<Row> = {
  loader: async ({page, pageSize, signal}: import('@hgridx/core').HGridXPagingLoadRequest): Promise<import('@hgridx/core').HGridXPagingLoadResult<Row>> =>
    ({rows: page === 1 && pageSize > 0 && !signal.aborted ? [{name: 'Remote', score: 1}] : [], total: 1})
};
const remote = new HGridXPagingWidget<Row>([{bind: 'name'}], remoteOptions);
const remoteState: Readonly<import('@hgridx/core').HGridXPagingState> = remote.getState();
if (remoteState.total !== null) throw new Error('Expected an unloaded remote page.');
remote.destroy();
const infinite = new HGridXInfiniteWidget<Row, number>([{bind: 'name'}, {bind: 'score'}], {initialCursor: 0,
  loader: async ({cursor, signal}) => ({rows: signal.aborted ? [] : [{name: 'Loaded ' + cursor, score: 8}], done: true, total: 1})});
infinite.mount(document.querySelector<HTMLElement>('#infinite')!);
(window as any).consumer = {grid, store, widget, paging, infinite, slot, input, slotEvents: () => slotEvents};
`);
const readme = readFileSync(resolve(installed, 'README.md'), 'utf8').replaceAll('\r\n', '\n');
const koreanReadme = readFileSync(resolve(installed, 'README.ko.md'), 'utf8').replaceAll('\r\n', '\n');
const usage = readFileSync(resolve(installed, 'docs/en/usage.md'), 'utf8').replaceAll('\r\n', '\n');
const quickStart = readme.split('\n## Quick start\n')[1]?.split('\n## ')[0];
const koreanQuickStart = koreanReadme.split('\n## 시작하기\n')[1]?.split('\n## ')[0];
const readHtml = markdown => markdown?.match(/```html\n([\s\S]*?)\n```/)?.[1];
const exampleHtml = readHtml(quickStart);
const koreanExampleHtml = readHtml(koreanQuickStart);
assert.ok(exampleHtml && koreanExampleHtml, 'Both READMEs must provide runnable HTML');
const writeExample = (name, markdown, html = exampleHtml) => {
  const code = markdown?.match(/```ts\n([\s\S]*?)\n```/)?.[1];
  assert.ok(code, `Missing TypeScript example: ${name}`);
  writeFileSync(resolve(directory, `${name}.ts`), code);
  writeFileSync(resolve(directory, `${name}.html`), `<!doctype html><meta charset="utf-8">\n${html.replace('./main.ts', `./${name}.ts`)}`);
};
writeExample('quick-start', quickStart);
writeExample('quick-start-ko', koreanQuickStart, koreanExampleHtml);
for (const [name, heading] of [
  ['sort-filter', 'Sort and filter'],
  ['edit-changes', 'Cell editing and changed rows'],
  ['paging-example', 'Local pagination widget'],
  ['selection-example', 'Read selected cells'],
  ['csv-example', 'Export CSV'],
]) {
  writeExample(name, usage.split(`\n### ${heading}\n`)[1]?.split('\n### ')[0]);
}
run([resolve(root, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.json']);
writeFileSync(resolve(directory, 'index.html'), '<!doctype html><div id="grid" style="width:500px;height:240px;--hgx-fixed-pin-size:12px;--hgx-fixed-pin-opacity:.3"></div><div id="widget" style="width:500px;height:260px"></div><div id="paging" style="width:500px;height:260px"></div><div id="infinite" style="width:500px;height:260px"></div><script type="module" src="/consumer.ts"></script>');
const configuration = configureBrowser();
const server = await createServer({configFile: false, root: directory, logLevel: 'error', server: {host: '127.0.0.1', port: 0}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({headless: true});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.goto(base);
  await page.locator('.hgx__data-row').first().waitFor();
  assert.equal(await page.locator('.hgx__cell').first().textContent(), 'Ada');
  assert.deepEqual(await page.locator('#grid .hgx__header-cell--fixed').evaluate(element => {
    const pin = getComputedStyle(element, '::before'); return [pin.width, pin.opacity];
  }), ['12px', '0.3']);
  await page.locator('#grid .hgx__cell[data-column-index="1"]').dblclick();
  await page.locator('#grid .hgx__editor input').fill('19');
  await page.locator('#grid .hgx__editor input').press('Enter');
  assert.equal(await page.evaluate(() => window.consumer.store.getValue(0, 'score')), 19);
  assert.equal(await page.locator('#widget .hgx-widget').evaluate(node => getComputedStyle(node).display), 'flex');
  await page.evaluate(() => window.consumer.widget.grid.selectCell(0, 1));
  await page.waitForFunction(() => document.querySelector('#widget .hgx-widget__summary')?.textContent.includes('SUM 19'));
  const filter = page.getByRole('button', {name: 'Open filters', exact: true}).and(page.locator('#widget button'));
  assert.deepEqual(await filter.evaluate(button => {
    const style = getComputedStyle(button);
    const widget = button.closest('.hgx-widget');
    const bar = widget.querySelector('.hgx-widget__bottom');
    const value = bar.querySelector('.hgx-widget__summary-value');
    return [style.color, style.backgroundColor, getComputedStyle(bar).backgroundColor, getComputedStyle(value).fontVariantNumeric];
  }), ['rgb(37, 99, 235)', 'rgba(0, 0, 0, 0)', 'rgb(246, 249, 254)', 'tabular-nums']);
  await filter.evaluate(button => {
    const host = button.closest('.hgx-widget').parentElement;
    host.style.setProperty('--hgx-accent-color', '#503687');
    host.style.setProperty('--hgx-muted-text-color', '#41505e');
  });
  assert.equal(await filter.evaluate(button => getComputedStyle(button).color), 'rgb(80, 54, 135)');
  assert.equal(await page.locator('#widget .hgx-widget__summary-label').first().evaluate(node => getComputedStyle(node).color), 'rgb(65, 80, 94)');
  await filter.click();
  assert.equal(await page.getByRole('button', {name: 'Close filters', exact: true}).getAttribute('aria-expanded'), 'true');
  await page.locator('#paging').getByRole('button', {name: 'page two'}).click();
  assert.equal(await page.locator('#paging [data-page-status]').textContent(), '2 / 2');
  assert.equal(await page.locator('#paging .hgx__cell').first().textContent(), 'Grace');
  assert.deepEqual(await page.evaluate(() => {
    const c = window.consumer; c.widget.destroy(); c.input.dispatchEvent(new Event('input'));
    return [c.slot.parentNode === null, c.input.value, c.slotEvents(), c.store.getRowCount()];
  }), [true, 'kept', 1, 1]);
  await page.waitForFunction(() => window.consumer.infinite.getState().done);
  assert.equal(await page.locator('#infinite .hgx__cell').first().textContent(), 'Loaded 0');
  await page.evaluate(() => window.consumer.store.appendData([{name: 'Appended', score: 3}]));
  await page.waitForFunction(() => window.consumer.grid.getViewportInfo()?.viewRowCount === 2);
  assert.deepEqual(await page.evaluate(() => [window.consumer.store.getRowType(0), window.consumer.store.getRowType(1)]), ['U', 'O']);
  await page.evaluate(() => {window.consumer.grid.destroy(); window.consumer.paging.destroy(); window.consumer.infinite.destroy(); window.consumer.store.dispose();});
  assert.equal(await page.locator('.hgx').count(), 0);

  const firstColumn = page.locator('.hgx__cell[data-column-index="0"]');
  for (const [example, names] of [
    ['quick-start', ['Ada', 'Grace']],
    ['quick-start-ko', ['Ada', 'Grace']],
    ['sort-filter', ['Grace', 'Ada']],
    ['paging-example', ['Grace']],
  ]) {
    await page.goto(`${base}/${example}.html`);
    await firstColumn.first().waitFor();
    assert.deepEqual(await firstColumn.allTextContents(), names, example);
  }
  await page.goto(`${base}/edit-changes.html`);
  await page.locator('.hgx__cell[data-column-index="1"]').dblclick();
  const editLog = page.waitForEvent('console', {predicate: message => message.type() === 'log'});
  await page.locator('.hgx__editor input').fill('99');
  await page.locator('.hgx__editor input').press('Enter');
  assert.deepEqual(await (await editLog).args()[0].jsonValue(), [{name: 'Ada', score: 99}]);

  const selectedLog = page.waitForEvent('console', {predicate: message => message.type() === 'log'});
  await page.goto(`${base}/selection-example.html`);
  assert.deepEqual(await (await selectedLog).args()[0].jsonValue(), [90, 95]);
  await page.goto(`${base}/csv-example.html`);
  const download = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Download CSV'}).click();
  const file = await download;
  assert.equal(file.suggestedFilename(), 'scores.csv');
  const csv = readFileSync(await file.path(), 'utf8');
  assert.equal(csv, '\uFEFFName,Score\r\nAda,90');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({packedConsumer: true, declarations: true, cssExport: true, editing: true, widget: true, paging: true, infinite: true, append: true, viewport: true, slots: true, cleanup: true, documentedExamples: 7}));
} finally {
  await browser?.close(); await server.close(); configuration.restore();
}
