import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createBrowserServer, openGridPage} from './fixtures/browser-page.mjs';
import {configureBrowser} from './browser-regression-runner.mjs';

const configuration = configureBrowser();
const server = await createBrowserServer();
let browser;
const checks = [];
try {
  await server.listen();
  browser = await chromium.launch({headless: true});
  const page = await browser.newPage({viewport: {width: 1280, height: 1000}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await openGridPage(page, base);
  await page.locator('#grid .hgx__cell').first().waitFor();
  await page.addStyleTag({content: '.hgx * {transition: none !important;}'});
  const moduleUrl = '/@fs/' + fileURLToPath(new URL('../../src/index.ts', import.meta.url)).replaceAll('\\', '/');
  await page.evaluate(async moduleUrl => {
    const {HGridX, HGridXStore, createHGridXTheme} = await import(moduleUrl);
    const check = (value, message) => {if (!value) throw Error(message);};
    const rgb = value => {const element = document.createElement('span'); element.style.color = value;
      document.body.append(element); const result = getComputedStyle(element).color; element.remove(); return result;};
    const settle = async () => {for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);};
    const host = document.createElement('section'); host.id = 'theme-fixtures'; document.body.prepend(host);
    host.style.fontFamily = 'Georgia';
    const make = (options = {}) => {
      const wrapper = document.createElement('div'); wrapper.style.cssText = 'width:600px;height:250px;margin-bottom:12px'; host.append(wrapper);
      const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id, name: `Person ${id}`, custom: id, flag: true})));
      const grid = new HGridX([{bind: 'id', text: ['Person', 'ID'], width: 90, fixed: true},
        {bind: 'name', text: ['Person', 'Name'], width: 240},
        {bind: 'custom', text: 'Custom', width: 180, color: '#654321', backgroundColor: ({row}) => row % 2 === 0 ? '#ffeedd' : '#eefaff'},
        {bind: 'flag', text: 'Flag', width: 160, displayType: 'checkbox'}], store, {columnDraggable: true, ...options});
      return {wrapper, store, grid};
    };
    const first = make({theme: {preset: 'teal'}}), second = make();
    // Pre-mount replacement must own a snapshot, rather than retaining this mutable input.
    const beforeMount = {preset: 'violet', fontFamily: 'serif', headerFontWeight: 700, cellFontWeight: 500};
    first.grid.setTheme(beforeMount); beforeMount.preset = 'blue';
    first.grid.mount(first.wrapper); second.grid.mount(second.wrapper); await settle();
    const root = first.wrapper.querySelector('.hgx'), other = second.wrapper.querySelector('.hgx');
    const cell = first.wrapper.querySelector('.hgx__cell'), header = first.wrapper.querySelector('.hgx__header-cell');
    const otherCell = other.querySelector('.hgx__cell'), otherHeader = other.querySelector('.hgx__header-cell');
    check([other, otherCell, otherHeader, other.querySelector('.hgx__filter-input')]
      .every(node => getComputedStyle(node).fontFamily === 'Georgia'), 'unthemed Grid inherits host font');
    second.grid.showToastMessage('Inherited font', 100);
    check(getComputedStyle(other.querySelector('.hgx__toast')).fontFamily === 'Georgia', 'toast inherits host font');
    check(getComputedStyle(other).fontSize === '13px' && getComputedStyle(otherHeader).fontSize === '14px', 'default font sizes preserved');
    check(getComputedStyle(otherCell).paddingLeft === '8px' && getComputedStyle(otherHeader).paddingRight === '8px', 'default padding preserved');
    const blue = createHGridXTheme({preset: 'blue'}).colors;
    check(getComputedStyle(otherHeader).backgroundColor === rgb(blue.headerBackgroundColor), 'default Header background matches blue');
    check(getComputedStyle(otherHeader).color === rgb(blue.headerTextColor), 'default Header text matches blue');
    const heights = [otherCell.getBoundingClientRect().height, otherHeader.getBoundingClientRect().height];
    second.wrapper.style.setProperty('--hgx-font-size', '15px');
    second.wrapper.style.setProperty('--hgx-font-size-header', '16px');
    second.wrapper.style.setProperty('--hgx-cell-padding-inline', '10px');
    second.wrapper.style.setProperty('--hgx-header-padding-inline', '12px');
    check(getComputedStyle(otherCell).fontSize === '15px' && getComputedStyle(otherHeader).fontSize === '16px', 'independent font sizes');
    check(getComputedStyle(otherCell).paddingLeft === '10px' && getComputedStyle(otherHeader).paddingRight === '12px', 'independent padding');
    check(JSON.stringify(heights) === JSON.stringify([otherCell.getBoundingClientRect().height, otherHeader.getBoundingClientRect().height]), 'density does not change JS heights');
    for (const suffix of ['font-size', 'font-size-header', 'cell-padding-inline', 'header-padding-inline']) second.wrapper.style.removeProperty(`--hgx-${suffix}`);
    const fixedHeader = root.querySelector('.hgx__header-cell--fixed-end');
    check(fixedHeader && fixedHeader.dataset.columnEnd === '0', 'fixed Header boundary');
    check(getComputedStyle(fixedHeader).backgroundColor === rgb(createHGridXTheme({preset: 'violet'}).colors.headerBackgroundColor), 'fixed Header uses normal background');
    const pin = () => getComputedStyle(fixedHeader, '::before');
    check(pin().width === '10px' && pin().maskImage !== 'none', 'fixed Header pin');
    check(pin().position === 'absolute' && pin().top === '3px' && pin().right === '6px', 'fixed Header pin in top-right corner');
    check(getComputedStyle(fixedHeader).borderRightColor === rgb(createHGridXTheme({preset: 'violet'}).colors.strongBorderColor), 'fixed Header boundary color');
    check(getComputedStyle(fixedHeader).backgroundImage === 'none' && getComputedStyle(cell).backgroundImage === 'none', 'fixed stripes removed');
    const unmarked = make({showFixedHeaderIndicator: false});
    unmarked.grid.mount(unmarked.wrapper);
    check(!unmarked.wrapper.querySelector('.hgx__header-cell--fixed, .hgx__header-cell--fixed-end'), 'fixed Header marking disabled');
    unmarked.grid.destroy(); unmarked.wrapper.remove();
    check(getComputedStyle(cell).fontFamily === 'serif' && getComputedStyle(header).fontFamily === 'serif', 'pre-mount font family');
    check(getComputedStyle(first.wrapper.querySelector('.hgx__filter-input')).fontFamily === 'serif', 'filter input font family');
    check(getComputedStyle(first.wrapper.querySelector('.hgx__header-option')).fontFamily === 'serif', 'option button font family');
    check(getComputedStyle(other).fontFamily !== 'serif', 'font family leaked to other Grid');
    first.wrapper.style.setProperty('--hgx-font-family', 'monospace');
    check(getComputedStyle(cell).fontFamily === 'monospace', 'CSS family must beat theme');
    const fontSnapshot = root.style.cssText;
    try { first.grid.setTheme({fontFamily:' '}); throw Error('invalid font accepted'); }
    catch(error) { check(error instanceof TypeError, 'invalid font error'); }
    check(root.style.cssText === fontSnapshot, 'invalid font partially applied');
    first.wrapper.style.removeProperty('--hgx-font-family');
    check(root.style.getPropertyValue('--hgx-theme-accent-color') === createHGridXTheme({preset: 'violet'}).colors.accentColor, 'pre-mount snapshot');
    check(getComputedStyle(header).fontWeight === '700' && getComputedStyle(cell).fontWeight === '500', 'font weights');
    first.wrapper.style.setProperty('--hgx-font-weight-header', '400');
    first.wrapper.style.setProperty('--hgx-font-weight-cell', '600');
    check(getComputedStyle(header).fontWeight === '400' && getComputedStyle(cell).fontWeight === '600', 'CSS font weights must beat generated weights');
    first.wrapper.style.removeProperty('--hgx-font-weight-header');
    first.wrapper.style.removeProperty('--hgx-font-weight-cell');
    check(!other.style.getPropertyValue('--hgx-theme-accent-color'), 'other Grid mutated');
    for (const value of [1, 425, 610, 425.5, 1000]) {
      first.grid.setTheme({headerFontWeight: value, cellFontWeight: value});
      check(root.style.getPropertyValue('--hgx-theme-font-weight-header') === String(value), 'Header weight rounded');
      check(root.style.getPropertyValue('--hgx-theme-font-weight-cell') === String(value), 'cell weight rounded');
      check(Number(getComputedStyle(header).fontWeight) === value && Number(getComputedStyle(cell).fontWeight) === value, 'numeric CSS weight');
    }
    first.grid.setTheme({preset: 'violet', headerFontWeight: 700, cellFontWeight: 500});
    first.wrapper.style.setProperty('--hgx-surface-background-color', '#ffefcc');
    check(getComputedStyle(header).backgroundColor === rgb('#ffefcc'), 'CSS override must beat generated palette');
    first.wrapper.style.setProperty('--hgx-header-background-color', '#cceeff');
    check(getComputedStyle(header).backgroundColor === rgb('#cceeff'), 'Header background overrides common surface');
    root.querySelector('.hgx__header-option').click();
    check(getComputedStyle(root.querySelector('.hgx__option-menu button[data-action]')).backgroundColor === rgb('#ffefcc'), 'Header override leaves button surface independent');
    root.querySelector('.hgx__option-menu-close').click();
    first.wrapper.style.removeProperty('--hgx-header-background-color');
    first.wrapper.style.removeProperty('--hgx-surface-background-color');
    first.grid.selectCell(0, 0); root.focus();
    const selected = first.grid.getSelectedCells(), custom = first.wrapper.querySelector('.hgx__cell[data-column-index="2"]');
    const body = first.wrapper.querySelector('.hgx__body');
    const originalRows = [...body.children];
    const geometry = [cell.getBoundingClientRect().height, header.getBoundingClientRect().height, cell.getBoundingClientRect().width];
    const allDefinitions = Array.from({length: 4}, (_, i) => first.grid.getColumnDefinition(i));
    for (const preset of ['blue', 'teal', 'indigo', 'violet', 'slate']) {
      first.grid.setTheme({preset, headerFontWeight: 600, cellFontWeight: 400});
      const palette = createHGridXTheme({preset}).colors;
      check(getComputedStyle(cell).backgroundColor === rgb(palette.selectionBackgroundColor), `${preset}: selection background`);
      check(getComputedStyle(cell).color === rgb(palette.selectionTextColor), `${preset}: selection text`);
      check(getComputedStyle(header).backgroundColor === rgb(palette.selectionHeaderBackgroundColor), `${preset}: selected Header`);
      check(pin().backgroundColor === getComputedStyle(fixedHeader).color, `${preset}: selected Header pin follows text color`);
      check(custom.style.color === 'rgb(101, 67, 33)' && custom.style.backgroundColor === 'rgb(255, 238, 221)', 'column callbacks overwritten');
      check(first.wrapper.querySelector('.hgx__cell') === cell && first.wrapper.querySelector('.hgx__header-cell') === header, 'theme recreated DOM');
      check(originalRows.every((row, i) => body.children[i] === row), 'theme recreated rows');
      check(document.activeElement === root, 'focus moved');
      check(JSON.stringify(first.grid.getSelectedCells()) === JSON.stringify(selected), 'selection changed');
      check(JSON.stringify(allDefinitions) === JSON.stringify(Array.from({length: 4}, (_, i) => first.grid.getColumnDefinition(i))), 'column definitions changed');
      check(JSON.stringify(geometry) === JSON.stringify([cell.getBoundingClientRect().height, header.getBoundingClientRect().height, cell.getBoundingClientRect().width]), 'geometry changed');
    }
    const snapshot = root.style.cssText;
    for (const value of [0, 1001, NaN, Infinity, '425']) {
      try {first.grid.setTheme({preset: 'teal', cellFontWeight: value}); throw Error('invalid theme accepted');}
      catch (error) {check(error instanceof TypeError, 'wrong invalid input error');}
      check(root.style.cssText === snapshot, 'invalid input partially applied');
    }
    first.wrapper.style.setProperty('--hgx-selection-background-color', '#123456');
    check(getComputedStyle(cell).backgroundColor === rgb('#123456'), 'selection CSS override');
    first.grid.setTheme({headerFontWeight: 700});
    check(!root.style.getPropertyValue('--hgx-theme-accent-color') && !root.style.getPropertyValue('--hgx-theme-font-weight-cell'), 'replacement retained omitted settings');
    first.grid.setTheme({});
    check(![...root.style].some(key => key.startsWith('--hgx-theme-')), 'theme clear retained generated variables');
    check(first.wrapper.style.getPropertyValue('--hgx-selection-background-color') === '#123456', 'clear removed consumer CSS');
    check(getComputedStyle(cell).backgroundColor === rgb('#123456'), 'CSS-only selection');
    first.wrapper.style.removeProperty('--hgx-selection-background-color');
    // A constructor selection option must override both theme and public CSS.
    const explicit = make({selectionBackgroundColor: '#abcdef', selectionTextColor: '#123456', theme: {preset: 'teal'}});
    explicit.grid.mount(explicit.wrapper); explicit.grid.selectCell(0, 0);
    explicit.wrapper.style.setProperty('--hgx-selection-background-color', '#ff0000');
    const explicitCell = explicit.wrapper.querySelector('.hgx__cell');
    check(getComputedStyle(explicitCell).backgroundColor === rgb('#abcdef') && getComputedStyle(explicitCell).color === rgb('#123456'), 'selection options priority');
    explicit.grid.destroy();
    Object.assign(window, {themeCheck: {first, second, host, root, other, check, rgb, settle, createHGridXTheme}});
  }, moduleUrl);
  checks.push('presets, pre-mount snapshot, CSS priority, DOM/focus/geometry, atomic validation, replacement/clear, selection options');

  await page.evaluate(async () => {
    const {first: {wrapper, grid, store}, root, other, check, rgb, settle, createHGridXTheme} = window.themeCheck;
    const viewport = wrapper.querySelector('.hgx__viewport');
    viewport.scrollTop = 480; viewport.scrollLeft = 100; await settle();
    store.setSort([{bind: 'id', direction: 'desc'}]); store.filterData(row => row.id >= 10); await settle();
    const row = wrapper.querySelector('.hgx__data-row');
    const original = [viewport.scrollTop, viewport.scrollLeft, row, store.getRowCount(), JSON.stringify(store.getSort())];
    grid.setTheme({preset: 'teal', headerFontWeight: 500, cellFontWeight: 700}); await settle();
    check(viewport.scrollTop === original[0] && viewport.scrollLeft === original[1], 'scroll changed');
    check(wrapper.querySelector('.hgx__data-row') === original[2] && store.getRowCount() === original[3] && JSON.stringify(store.getSort()) === original[4], 'Store state/row changed');
    const fixed = wrapper.querySelector('.hgx__cell--fixed:not(.hgx__cell--selected)');
    check(fixed.style.backgroundColor === '' && getComputedStyle(fixed).backgroundColor === rgb('#FFFFFF'), 'recycled fixed default');
    wrapper.style.setProperty('--hgx-background-color', '#ffeecc');
    check(getComputedStyle(fixed).backgroundColor === rgb('#ffeecc'), 'fixed CSS-only override');
    wrapper.style.removeProperty('--hgx-background-color');
    grid.openHeaderOption();
    check(getComputedStyle(wrapper.querySelector('.hgx__filter-input')).fontWeight !== '700', 'body weight propagated to input');
    // Test a popup created after the theme, followed by a theme change while it remains open.
    wrapper.querySelector('.hgx__header-option[data-column-index="1"]').click();
    wrapper.querySelector('[data-action="filter"]').click();
    const popup = wrapper.querySelector('.hgx__filter-popup');
    const input = popup.querySelector('input'); input.focus();
    grid.setTheme({preset: 'violet', fontFamily: 'monospace', headerFontWeight: 400, cellFontWeight: 700});
    check(wrapper.querySelector('.hgx__filter-popup') === popup && document.activeElement === input, 'open popup/focus replaced');
    check(getComputedStyle(popup).fontFamily === 'monospace' && getComputedStyle(input).fontFamily === 'monospace', 'open popup family update');
    check(getComputedStyle(popup.querySelector('button')).fontFamily === 'monospace', 'popup button family');
    check(getComputedStyle(popup).color === rgb(createHGridXTheme({preset: 'violet'}).colors.textColor), 'open popup did not update');
    check(getComputedStyle(input).borderColor === rgb(createHGridXTheme({preset: 'violet'}).colors.focusColor), 'focused input must use focus role');
    wrapper.style.setProperty('--hgx-border-color', '#123456');
    check(getComputedStyle(popup).borderColor === rgb('#123456'), 'popup border role');
    check(getComputedStyle(popup.querySelector('.hgx__filter-popup-list')).borderColor === rgb('#123456'), 'list border role');
    wrapper.style.removeProperty('--hgx-border-color');
    check(getComputedStyle(popup).fontWeight !== '700', 'body weight propagated to popup');
    grid.showToastMessage('Theme toast', 5000);
    check(getComputedStyle(wrapper.querySelector('.hgx__toast')).fontFamily === 'monospace', 'toast family');
    check(getComputedStyle(wrapper.querySelector('.hgx__toast')).backgroundColor === rgb(createHGridXTheme({preset: 'violet'}).colors.toastBackgroundColor), 'toast palette');
    check(!other.style.getPropertyValue('--hgx-theme-accent-color'), 'other Grid inherited theme');
    grid.closeFilterPopup();
    store.loadData([]); await settle();
    const empty = wrapper.querySelector('.hgx__empty-cell');
    check(getComputedStyle(empty).fontWeight === '700', 'empty font weight');
    check(getComputedStyle(empty).fontFamily === 'monospace', 'empty family');
    grid.setTheme(); check(getComputedStyle(empty).fontWeight !== '700', 'empty weight clear');
    check(!root.style.getPropertyValue('--hgx-theme-font-family') && getComputedStyle(empty).fontFamily === 'Georgia', 'family clear');
    grid.destroy(); grid.setTheme({primaryColor: 'bad'}); grid.destroy();
    window.themeCheck.second.grid.destroy(); window.themeCheck.host.remove();
  });
  checks.push('scroll/sort/filter, recycled fixed cells, grouped Header, popup focus, toast, independent weights, empty, destroy');

  assert.deepEqual(errors, []);
  console.log(JSON.stringify({pass: true, engine: configuration.engine, browser: await browser.version(), checks, pageErrors: errors}, null, 2));
} finally {
  await browser?.close(); await server.close(); configuration.restore();
}
