import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdirSync, writeFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const base = process.env.HGRID_BROWSER_BASE ?? 'http://127.0.0.1:5194';
const source = '/@fs/' + fileURLToPath(new URL('../../src/', import.meta.url)).replaceAll('\\', '/');
const browser = await chromium.launch({headless: true, ...(!process.env.HGRID_BROWSER || process.env.HGRID_BROWSER === 'chromium' ? {args: ['--enable-precise-memory-info']} : {})});
const results = [], costs = [];
const unsupported = [];
try {
  const page = await browser.newPage({viewport: {width: 1000, height: 900}});
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/__widgets', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>'}));
  await page.goto(`${base}/__widgets`);
  const containmentSupported = await page.evaluate(() => CSS.supports('overscroll-behavior', 'contain'));
  if (!containmentSupported) unsupported.push('computed overscroll-behavior is not supported by this browser');
  await page.addStyleTag({url: `${base}${source}HGridX.css`});
  await page.addStyleTag({url: `${base}${source}widgets/Widget.css`});
  await page.evaluate(async url => {
    window.api = await import(url); window.owned = [];
    window.host = (width = 640) => {const node = document.createElement('div'); node.style.cssText = `width:${width}px;height:360px`; document.body.append(node); return node;};
    window.make = (options = {}, rows = [{a: 1, b: 'x'}, {a: 2, b: ''}, {a: 3, b: null}], columns = [{bind: 'a', width: 160, editType: 'number'}, {bind: 'b', width: 160}]) => {
      const store = new api.HGridXStore(rows, {a: 'number'}), mount = host();
      const widget = new api.HGridXWidget(columns, store, options); owned.push(widget);
      widget.mount(mount); window.f = {widget, store, host: mount}; return f;
    };
    window.clean = () => {owned.forEach(widget => widget.destroy()); owned.length = 0; document.body.replaceChildren();};
  }, `${source}index.ts`);
  const settle = () => page.evaluate(async () => {for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);});
  const summary = () => page.locator('.hgx-widget__summary').first().textContent();
  const run = async (name, fn) => {await page.evaluate(() => clean()); await fn(); await settle(); assert.deepEqual(errors, [], name); results.push(name); console.log(`PASS Widget ${name}`);};

  await run('Widget controls inherit host typography and honor theme and public colors', async () => {
    const result = await page.evaluate(() => {
      const mount = host();
      mount.style.fontFamily = 'Georgia';
      const title = document.createElement('strong'); title.textContent = 'Orders';
      const widget = new api.HGridXPagingWidget([{bind: 'a'}], [{a: 1}], {slots: {topLeft: title}});
      owned.push(widget);
      widget.mount(mount);
      const root = mount.querySelector('.hgx-widget');
      const nodes = [root, title, ...root.querySelectorAll('.hgx-widget__filter,.hgx-widget__summary,.hgx-widget__paging select')];
      const fonts = () => nodes.map(node => getComputedStyle(node).fontFamily);
      const inherited = fonts();
      widget.grid.setTheme({fontFamily: 'monospace', primaryColor: '#823456'});
      const themed = fonts();
      const select = root.querySelector('select');
      const control = getComputedStyle(select);
      const color = value => {
        const sample = document.createElement('span');
        sample.style.color = value;
        root.append(sample);
        const result = getComputedStyle(sample).color;
        sample.remove();
        return result;
      };
      const {colors} = api.createHGridXTheme({primaryColor: '#823456'});
      const palette = [getComputedStyle(root).color === color(colors.textColor), control.borderTopColor === color(colors.controlBorderColor),
        control.backgroundColor === color(colors.surfaceBackgroundColor)];
      mount.style.setProperty('--hgx-font-family', 'serif');
      mount.style.setProperty('--hgx-control-border-color', '#123456');
      return {inherited, themed, overridden: fonts(), palette, size: getComputedStyle(root).fontSize,
        borderOverride: control.borderTopColor === color('#123456')};
    });
    assert.deepEqual(result, {inherited: Array(5).fill('Georgia'), themed: Array(5).fill('monospace'),
      overridden: Array(5).fill('serif'), palette: [true, true, true], size: '13px', borderOverride: true});
  });

  await run('invalid Grid and Widget keys leave the host and Store untouched', async () => {
    const result = await page.evaluate(() => {
      const mount = host(), store = new api.HGridXStore(), subscribe = store.subscribe.bind(store);
      let subscriptions = 0;
      store.subscribe = listener => {subscriptions++; return subscribe(listener);};
      const errors = [
        {headerHeight: 80}, {gridOptions: {title: 'Wrong level'}}, {gridOptions: {headerHieght: 80}}, {pageSize: 1}
      ].map(options => {
        try {new api.HGridXWidget([{bind: 'a'}], store, options).mount(mount);}
        catch (error) {return [error.name, error.message];}
        return null;
      });
      return {errors, subscriptions, children: mount.childElementCount};
    });
    assert.deepEqual(result, {subscriptions: 0, children: 0, errors: [
      ['TypeError', 'headerHeight is a Grid option; pass it in gridOptions.'],
        ['TypeError', 'Unknown Grid option: title.'],
      ['TypeError', 'Unknown Grid option: headerHieght.'],
      ['TypeError', 'pageSize is not supported by HGridXWidget.']
    ]});
  });

  await run('Paging constructor errors leave no Grid or Widget DOM', async () => {
    const result = await page.evaluate(() => {
      const mount = host();
      const columns = [{bind: 'a', editType: 'text'}];
      const loader = async () => ({rows: [], total: 0});
      const messages = [[{a: 'one'}], {loader}].map(input => {
        try { new api.HGridXPagingWidget(columns, input).mount(mount); }
        catch (error) { return error.message; }
        return null;
      });
      return {messages, children: mount.childElementCount, rendered: document.querySelectorAll('.hgx, .hgx-widget').length};
    });
    assert.deepEqual(result, {
      messages: Array(2).fill('Paging widgets are read-only; editType declarations are not supported.'),
      children: 0, rendered: 0
    });
  });

  await run('hidden common areas skip slots, selection subscriptions and summary reads', async () => {
    const initial = await page.evaluate(() => {
      const store = new api.HGridXStore([{a: 1}]), mount = host();
      const topLeft = document.createElement('span'), bottomRight = document.createElement('span');
      const widget = new api.HGridXWidget([{bind: 'a'}], store, {
        toolbar: false, footer: false, summary: ['total', 'count', 'sum'],
        filterButton: true, csvButton: true, slots: {topLeft, bottomRight}
      });
      owned.push(widget);
      const subscribed = [];
      const on = widget.grid.on.bind(widget.grid);
      widget.grid.on = (name, handler) => {subscribed.push(name); return on(name, handler);};
      let reads = 0;
      widget.grid.getSelectedCells = () => {reads++; return [];};
      widget.mount(mount);
      widget.grid.selectCell(0, 0);
      window.hiddenAreas = {widget, mount, topLeft, bottomRight, reads: () => reads};
      const root = mount.querySelector('.hgx-widget');
      return {children: [...root.children].map(child => child.className), height: root.clientHeight,
        bodyHeight: root.firstElementChild.clientHeight, detached: !topLeft.parentNode && !bottomRight.parentNode,
        selectionSubscription: subscribed.includes('cellSelectionChange')};
    });
    assert.deepEqual(initial, {children: ['hgx-widget__body'], height: 360, bodyHeight: 360, detached: true, selectionSubscription: false});
    await settle();
    assert.deepEqual(await page.evaluate(() => {
      const {widget, mount, topLeft, bottomRight, reads} = hiddenAreas;
      widget.destroy();
      return [reads(), mount.childElementCount, topLeft.parentNode, bottomRight.parentNode];
    }), [0, 0, null, null]);

    await page.evaluate(() => {
      const paging = new api.HGridXPagingWidget([{bind: 'a'}], [{a: 1}, {a: 2}], {footer: false, pageSize: 1});
      owned.push(paging);
      paging.mount(host());
    });
    assert.equal(await page.locator('.hgx-widget__bottom').count(), 0);
    await page.locator('[data-page-action="next"]').click();
    assert.equal(await page.locator('[data-page-status]').textContent(), '2 / 2');
  });

  await run('local page snapshots, listener isolation and read-only callback Store', async () => {
    const result = await page.evaluate(() => {
      const events = [], errors = [], readers = new Set();
      const rows = [{a: 1}, {a: 2}, {a: 3}];
      const widget = new api.HGridXPagingWidget([{bind: 'a', backgroundColor: ({store}) => {
        readers.add(store); return null;
      }}], rows, {pageSize: 1});
      owned.push(widget);
      const listener = event => events.push([event.page, event.pageSize, event.total, Object.isFrozen(event), event.widget === widget]);
      const stop = widget.on('pageChange', () => {throw Error('widget listener');});
      widget.grid.on('error', ({source, error}) => errors.push([source, error.message]));
      widget.on('pageChange', listener);
      widget.mount(host());
      widget.setPage(1);
      widget.grid.setEnabled(false);
      widget.setPage(2);
      widget.grid.setEnabled(true);
      stop();
      widget.setPageSize(2);
      widget.setData(rows);
      widget.off('pageChange', listener);
      widget.setPage(2);
      widget.on('pageChange', listener);
      widget.destroy();
      widget.setPage(1);
      const [reader] = readers;
      return {events, errors, readerCount: readers.size, writeMethod: typeof reader.setValue, frozen: Object.isFrozen(reader)};
    });
    assert.deepEqual(result, {
      events: [[1, 1, 3, true, true], [2, 1, 3, true, true], [1, 2, 3, true, true], [1, 2, 3, true, true]],
      errors: [['widget:pageChange', 'widget listener'], ['widget:pageChange', 'widget listener']],
      readerCount: 1, writeMethod: 'undefined', frozen: true
    });
  });

  await run('destroy inside a paging listener stops further delivery', async () => {
    const events = await page.evaluate(() => {
      const events = [];
      const widget = new api.HGridXPagingWidget([{bind: 'a'}], [{a: 1}, {a: 2}], {pageSize: 1});
      owned.push(widget);
      widget.mount(host());
      widget.on('pageChange', event => {events.push(event.page); widget.destroy();});
      widget.on('pageChange', () => events.push('late listener'));
      widget.setPage(2);
      widget.setPage(1);
      return events;
    });
    assert.deepEqual(events, [2]);
  });

  await run('local paging publishes the latest pre-mount state once on mount', async () => {
    const result = await page.evaluate(() => {
      const widget = new api.HGridXPagingWidget([{bind: 'a'}], [{a: 1}, {a: 2}, {a: 3}], {pageSize: 1});
      owned.push(widget);
      const events = [];
      widget.on('pageChange', ({page, pageSize, total}) => events.push([page, pageSize, total]));
      widget.setPage(2);
      widget.setPageSize(2);
      widget.setData([{a: 10}, {a: 20}, {a: 30}, {a: 40}]);
      widget.setPage(2);
      const beforeMount = events.slice();
      const mount = host();
      widget.mount(mount);
      return {beforeMount, events, cells: [...mount.querySelectorAll('.hgx__cell')].map(cell => cell.textContent)};
    });
    assert.deepEqual(result, {beforeMount: [], events: [[2, 2, 4]], cells: ['30', '40']});
  });

  await run('a local reset propagates a render failure synchronously', async () => {
    const caught = await page.evaluate(async () => {
      const failure = new Error('local reset style failure');
      let armed = false;
      const widget = new api.HGridXPagingWidget([{bind: 'a', backgroundColor: () => {
        if (armed) {armed = false; throw failure;}
        return undefined;
      }}], [{a: 1}, {a: 2}], {page: 2, pageSize: 1});
      owned.push(widget);
      widget.mount(host());
      armed = true;
      let completion;
      try {completion = widget.reset();}
      catch (error) {return error === failure;}
      await completion?.catch(() => {});
      return false;
    });
    assert.equal(caught, true);
  });

  await run('remote page events report applied results and ignore superseded replies', async () => {
    const result = await page.evaluate(async () => {
      const events = [], requests = [];
      const widget = new api.HGridXPagingWidget([{bind: 'a'}], {
        pageSize: 1,
        loader: ({page}) => new Promise((resolve, reject) => requests.push({page, resolve, reject}))
      });
      owned.push(widget);
      widget.on('pageChange', event => events.push([event.type, event.page, widget.getState().loading]));
      widget.on('loadError', event => events.push([event.type, event.page, event.error === widget.getState().error]));
      widget.mount(host());
      const initial = widget.reload();
      await Promise.resolve();
      requests.shift().resolve({rows: [{a: 1}], total: 3});
      await initial;
      widget.setPage(2);
      await Promise.resolve();
      const stale = requests.shift();
      widget.setPage(3);
      await Promise.resolve();
      requests.shift().reject(new Error('failed request'));
      await new Promise(requestAnimationFrame);
      stale.resolve({rows: [{a: 2}], total: 3});
      const retry = widget.retry();
      await Promise.resolve();
      requests.shift().resolve({rows: [{a: 3}], total: 3});
      await retry;
      widget.setPage(2);
      await Promise.resolve();
      const superseded = requests.shift();
      widget.setPage(3);
      await Promise.resolve();
      requests.shift().resolve({rows: [{a: 3}], total: 3});
      superseded.resolve({rows: [{a: 2}], total: 3});
      await new Promise(requestAnimationFrame);
      return events;
    });
    assert.deepEqual(result, [['pageChange', 1, false], ['loadError', 3, true], ['pageChange', 3, false]]);
  });

  await run('local initial page, clamping, and reset through an already selected first page', async () => {
    const result = await page.evaluate(async () => {
      const columns = [{bind: 'a'}], rows = [{a: 1}, {a: 2}, {a: 3}];
      const widget = new api.HGridXPagingWidget(columns, rows, {page: 2, pageSize: 1});
      const capped = new api.HGridXPagingWidget(columns, rows, {page: 20, pageSize: 1});
      const empty = new api.HGridXPagingWidget(columns, [], {page: 20, pageSize: 1});
      owned.push(widget, capped, empty);
      const invalid = [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1].map(page => {
        try {new api.HGridXPagingWidget(columns, rows, {page});} catch (error) {return error.name;}
      });
      await widget.reset();
      const initial = [widget.getState().page, capped.getState().page, empty.getState().page];
      const mount = host(), events = [];
      widget.on('pageChange', ({page}) => events.push(page));
      widget.mount(mount);
      const cell = () => mount.querySelector('.hgx__cell').textContent;
      const firstDisplay = cell();
      await widget.reset();
      widget.setFilterOpen(true);
      widget.grid.selectCell(0, 0);
      await widget.reset();
      const status = mount.querySelector('[data-page-status]');
      status.textContent = 'old';
      widget.redraw();
      const final = [cell(), status.textContent, widget.grid.isHeaderOptionOpen(), widget.grid.getSelectedCells().length];
      widget.destroy();
      await widget.reset();
      return {initial, invalid, firstDisplay, events, final};
    });
    assert.deepEqual(result, {
      initial: [2, 3, 1],
      invalid: ['RangeError', 'RangeError', 'RangeError', 'RangeError'],
      firstDisplay: '2',
      events: [2, 1, 1],
      final: ['1', '1 / 3', true, 0]
    });
  });

  await run('remote reset supersedes an identical request and preserves the applied page until success', async () => {
    const result = await page.evaluate(async () => {
      let criteria = 'old';
      const requests = [], events = [];
      const widget = new api.HGridXPagingWidget([{bind: 'a'}], {
        page: 3, pageSize: 1,
        loader: target => new Promise((resolve, reject) => requests.push({...target, criteria, resolve, reject}))
      });
      owned.push(widget);
      widget.on('pageChange', ({page, total}) => events.push(['pageChange', page, total]));
      widget.on('loadError', ({page, error}) => events.push(['loadError', page, error.message]));
      widget.setPage(2);
      await widget.reset();
      const mount = host();
      widget.mount(mount);
      const initial = widget.retry();
      await Promise.resolve();
      const beforeFirstPage = widget.getState();
      requests[0].resolve({rows: [{a: 3}], total: 5});
      await initial;
      const firstRequestCount = requests.length;
      const old = widget.reset();
      await Promise.resolve();
      criteria = 'new';
      const failed = widget.reset();
      await Promise.resolve();
      const pending = [widget.getState(), mount.querySelector('.hgx__cell').textContent, requests[1].signal.aborted];
      requests[2].reject(new Error('offline'));
      await failed;
      requests[1].resolve({rows: [{a: 99}], total: 99});
      await old;
      const failure = [widget.getState().page, widget.getState().total, widget.getState().error.message];
      const reset = widget.reset();
      await Promise.resolve();
      const cleared = widget.getState().error;
      requests[3].resolve({rows: [{a: 7}], total: 1});
      await reset;
      widget.destroy();
      await widget.reset();
      return {beforeFirstPage, firstRequestCount, pending, failure, cleared, events,
        targets: requests.map(({page, pageSize, criteria}) => [page, pageSize, criteria])};
    });
    assert.deepEqual(result, {
      beforeFirstPage: {page: 1, pageSize: 1, total: null, loading: true, error: null},
      firstRequestCount: 1,
      pending: [{page: 3, pageSize: 1, total: 5, loading: true, error: null}, '3', true],
      failure: [3, 5, 'offline'],
      cleared: null,
      events: [['pageChange', 3, 5], ['loadError', 1, 'offline'], ['pageChange', 1, 1]],
      targets: [[3, 1, 'old'], [1, 1, 'old'], [1, 1, 'new'], [1, 1, 'new']]
    });
  });

  await run('remote initial page recovers to the last page or applies an empty result', async () => {
    for (const total of [2, 0]) {
      const actual = await page.evaluate(async total => {
        const pages = [], events = [];
        const widget = new api.HGridXPagingWidget([{bind: 'a'}], {
          page: 3, pageSize: 1,
          loader: async ({page}) => {
            pages.push(page);
            return {rows: page <= total ? [{a: page}] : [], total};
          }
        });
        owned.push(widget);
        widget.on('pageChange', ({page}) => events.push(page));
        widget.mount(host());
        await widget.retry();
        return {pages, events, state: widget.getState()};
      }, total);
      const appliedPage = total || 1;
      assert.deepEqual(actual, {
        pages: total ? [3, 2] : [3], events: [appliedPage],
        state: {page: appliedPage, pageSize: 1, total, loading: false, error: null}
      });
    }
  });

  await run('filter button, controlled region, host height and scoped containment', async () => {
    await page.evaluate(() => make()); await settle();
    assert.equal(await page.locator('.hgx-widget__filter').getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('.hgx__filter-input').count(), 0);
    assert.equal(await page.locator('.hgx-widget__filter svg').count(), 1);
    assert.deepEqual(await page.evaluate(() => {
      const top = f.host.querySelector('.hgx-widget__top').getBoundingClientRect();
      const bottom = f.host.querySelector('.hgx-widget__bottom').getBoundingClientRect();
      const actions = f.host.querySelector('.hgx-widget__actions').getBoundingClientRect();
      return [top.height, bottom.height, top.bottom - actions.bottom];
    }), [40, 40, 0]);
    assert.deepEqual(await page.evaluate(() => {
      const widget = f.host.querySelector('.hgx-widget').getBoundingClientRect();
      const grid = f.host.querySelector('.hgx').getBoundingClientRect();
      return [grid.left - widget.left, widget.right - grid.right];
    }), [0, 0]);
    assert.equal(await page.evaluate(() => {
      const button = f.host.querySelector('.hgx-widget__filter'); return f.host.querySelector('.hgx-widget__body').id === button.getAttribute('aria-controls');
    }), true);
    assert.deepEqual(await page.evaluate(() => [Math.round(f.host.querySelector('.hgx-widget').getBoundingClientRect().height),
      getComputedStyle(f.host.querySelector('.hgx__viewport')).getPropertyValue('overscroll-behavior')]), [360, containmentSupported ? 'contain' : '']);
    const closed = page.getByRole('button', {name: 'Open filters', exact: true});
    assert.equal(await closed.locator('.hgx-widget__filter-arrow').evaluate(node => getComputedStyle(node).translate), '0px 2px');
    await page.keyboard.press('Tab');
    assert.equal(await page.getByRole('button', {name: 'Export CSV'}).evaluate(node => document.activeElement === node), true);
    await page.keyboard.press('Tab');
    assert.deepEqual(await closed.evaluate(node => {
      const style = getComputedStyle(node);
      return [document.activeElement === node, style.outlineWidth, style.outlineOffset];
    }), [true, '2px', '2px']);
    await closed.press('Enter');
    assert.equal(await page.locator('.hgx__toast:visible').textContent(), 'Filters opened.');
    const opened = page.getByRole('button', {name: 'Close filters', exact: true});
    assert.equal(await opened.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await opened.locator('.hgx-widget__filter-arrow').evaluate(node => {
      const style = getComputedStyle(node);
      return [style.translate, style.transform];
    }), ['0px -2px', 'matrix(-1, 0, 0, -1, 0, 0)']);
    assert.equal(await page.locator('.hgx__filter-input').count(), 2);
    await opened.press('Space');
    assert.equal(await page.locator('.hgx__toast:visible').textContent(), 'Filters closed.');
    assert.equal(await closed.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('.hgx__filter-input').count(), 0);
    await page.evaluate(() => {const mount = host(); const store = new api.HGridXStore([{a: 1}]); const grid = new api.HGridX([{bind: 'a'}], store); owned.push(grid); grid.mount(mount); window.direct = mount;});
    assert.equal(await page.evaluate(() => getComputedStyle(direct.querySelector('.hgx__viewport')).getPropertyValue('overscroll-behavior')), containmentSupported ? 'contain' : '');
  });

  await run('scroll chaining defaults to containment and can be enabled per screen', async () => {
    if (containmentSupported) {
      const styles = await page.evaluate(() => {
        const value = host => getComputedStyle(host.querySelector('.hgx__viewport')).overscrollBehavior;
        const defaultWidget = make().host;
        const chainingWidget = make({gridOptions: {allowScrollChaining: true}}).host;
        const containedWidget = make({gridOptions: {allowScrollChaining: false}}).host;
        const before = [value(defaultWidget), value(chainingWidget), value(containedWidget)];
        chainingWidget.style.setProperty('--hgx-overscroll-behavior', 'contain');
        containedWidget.style.setProperty('--hgx-overscroll-behavior', 'auto');
        return [...before, value(chainingWidget), value(containedWidget)];
      });
      assert.deepEqual(styles, ['contain', 'auto', 'contain', 'contain', 'auto']);
    }
    for (const large of [false, true]) {
      for (const [allowScrollChaining, override, chains] of [[false, null, false], [true, null, true],
        [false, 'auto', true], [true, 'contain', false]]) {
        for (const atBottom of [false, true]) {
          await page.evaluate(({large, allowScrollChaining, override, atBottom}) => {
            clean();
            const outer = document.createElement('section');
            outer.id = 'scroll-parent';
            outer.style.cssText = 'width:320px;height:250px;overflow:auto';
            const head = document.createElement('div'), mount = document.createElement('div'), tail = document.createElement('div');
            head.style.height = '100px';
            mount.style.height = '200px';
            tail.style.height = '450px';
            outer.append(head, mount, tail);
            document.body.append(outer);
            const store = new api.HGridXStore(Array.from({length: large ? 10_000 : 100}, (_, a) => ({a})));
            const grid = new api.HGridX([{bind: 'a'}], store, {allowScrollChaining, rowHeight: large ? 1000 : 24});
            owned.push(grid);
            grid.mount(mount);
            if (override) mount.style.setProperty('--hgx-overscroll-behavior', override);
            outer.scrollTop = 100;
            const viewport = mount.querySelector('.hgx__viewport');
            if (atBottom) viewport.scrollTop = viewport.scrollHeight;
          }, {large, allowScrollChaining, override, atBottom});
          await settle();
          const viewport = page.locator('#scroll-parent .hgx__viewport');
          const context = `large=${large}, chaining=${allowScrollChaining}, override=${override}, bottom=${atBottom}`;
          assert.ok(await viewport.evaluate((node, bottom) => bottom
            ? Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop) <= 1
            : node.scrollTop === 0, atBottom), context);
          await page.mouse.move(900, 400);
          await viewport.hover();
          await page.mouse.wheel(0, atBottom ? 120 : -120);
          if (chains) {
            await page.waitForFunction(atBottom => {
              const top = document.querySelector('#scroll-parent').scrollTop;
              return atBottom ? top > 100 : top < 100;
            }, atBottom, {timeout: 3000}).catch(error => {
              throw new Error(context, {cause: error});
            });
          } else {
            await settle();
            assert.equal(await page.locator('#scroll-parent').evaluate(node => node.scrollTop), 100, context);
          }
        }
      }
    }
  });

  await run('CSV button downloads the current Grid data and shares the filter toolbar', async () => {
    await page.evaluate(() => make());
    const csv = page.getByRole('button', {name: 'Export CSV'});
    const [sameTop, sameHeight, height, gap, csvDecoration, filterDecoration] = await csv.evaluate(button => {
      const filterButton = button.parentElement.querySelector('.hgx-widget__filter');
      const filter = filterButton.getBoundingClientRect();
      const bounds = button.getBoundingClientRect();
      const underline = label => getComputedStyle(label).textDecorationLine;
      return [filter.top === bounds.top, filter.height === bounds.height, bounds.height, filter.left - bounds.right,
        underline(button.querySelector('.hgx-widget__csv-label')),
        underline(filterButton.querySelector('.hgx-widget__filter-label'))];
    });
    assert.deepEqual([sameTop, sameHeight, height, csvDecoration, filterDecoration], [true, true, 24, 'underline', 'underline']);
    assert.ok(Math.abs(gap - 4) < 0.01, `CSV toolbar gap: ${gap}px`);
    const popup = page.locator('.hgx-widget__csv-confirm');
    const confirm = popup.locator('.hgx-widget__csv-download');
    await csv.click();
    assert.equal(await popup.getByRole('button', {name: 'Cancel', exact: true}).count(), 1);
    assert.equal(await confirm.textContent(), 'OK');
    const anchor = await csv.boundingBox();
    assert.ok((await popup.boundingBox()).y >= anchor.y + anchor.height);
    await page.keyboard.press('Escape');
    await popup.waitFor({state: 'hidden'});
    assert.equal(await csv.evaluate(button => document.activeElement === button), true);
    await csv.click();
    await page.evaluate(() => f.widget.grid.setLanguage('en'));
    assert.equal(await popup.getByRole('button', {name: 'Cancel', exact: true}).count(), 1);
    assert.equal(await confirm.textContent(), 'OK');
    const downloadPromise = page.waitForEvent('download');
    await confirm.click();
    assert.equal(await page.locator('.hgx__toast:visible').textContent(), 'CSV download started.');
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), 'hgridx.csv');
    assert.equal(await readFile(await download.path(), 'utf8'), '\ufeffa,b\r\n1,x\r\n2,\r\n3,');
    const filename = async () => {
      const pending = page.waitForEvent('download');
      await page.locator('.hgx-widget__csv').click();
      await confirm.click();
      return (await pending).suggestedFilename();
    };
    await page.evaluate(() => {clean(); make({csvFilename: ' orders.csv '});});
    assert.equal(await filename(), 'orders.csv');
    await page.evaluate(() => {
      clean();
      window.csvName = 'orders-first.csv';
      make({csvFilename: () => csvName, gridOptions: {language: 'EN'}});
    });
    assert.equal(await filename(), 'orders-first.csv');
    await page.evaluate(() => {window.csvName = 'orders-next.csv';});
    assert.equal(await filename(), 'orders-next.csv');
    await page.evaluate(() => {window.csvName = '  ';});
    assert.equal(await filename(), 'hgridx.csv');
    await page.evaluate(() => {window.csvName = 123;});
    await page.locator('.hgx-widget__csv').click();
    await confirm.click();
    assert.ok(await page.getByText('Could not export CSV.', {exact: true}).isVisible());
  });

  await run('filter and summary follow the Grid theme, with a compact gap and CSS separator', async () => {
    const readStyles = () => page.evaluate(() => {
      const find = suffix => f.host.querySelector('.hgx-widget__' + suffix);
      const bottom = find('bottom'), filter = find('filter'), body = find('body').getBoundingClientRect();
      const selection = find('selection-summary');
      return {
        csv: getComputedStyle(find('csv')).backgroundColor,
        filter: getComputedStyle(filter).backgroundColor,
        bottom: getComputedStyle(bottom).backgroundColor,
        topGap: body.top - filter.getBoundingClientRect().bottom,
        bottomGap: bottom.getBoundingClientRect().top - body.bottom,
        bottomBorder: getComputedStyle(bottom).borderTopWidth,
        dividerWidth: getComputedStyle(find('summary-total')).borderInlineEndWidth,
        selectionBackgroundColor: selection && getComputedStyle(selection).backgroundColor
      };
    });
    const colors = preset => page.evaluate(preset => {
      const {summaryBackgroundColor: summaryBackground, hoverBackgroundColor: hoverBackground} = api.createHGridXTheme({preset}).colors;
      const rgb = hex => 'rgb(' + hex.slice(1).match(/../g).map(channel => parseInt(channel, 16)).join(', ') + ')';
      return {summaryBackground: rgb(summaryBackground), hover: rgb(hoverBackground)};
    }, preset);
    await page.evaluate(() => {
      const action = document.createElement('button');
      action.textContent = '저장';
      make({gridOptions: {theme: {preset: 'teal'}}, slots: {bottomRight: action}});
    }); await settle();
    const teal = await colors('teal');
    await page.mouse.move(0, 0);
    const transparent = 'rgba(0, 0, 0, 0)';
    assert.deepEqual(await readStyles(), {csv: transparent, filter: transparent, bottom: teal.summaryBackground, topGap: 2, bottomGap: 0, bottomBorder: '0px',
      dividerWidth: '0px', selectionBackgroundColor: null});
    assert.equal(await summary(), 'Total rows 3');
    const heights = () => page.evaluate(() => ['body', 'bottom', 'summary-total'].map(suffix => {
      const {top, height} = f.host.querySelector('.hgx-widget__' + suffix).getBoundingClientRect();
      return [top, height];
    }));
    const beforeSelection = await heights();
    await page.evaluate(() => f.widget.grid.selectCell(0, 0)); await settle();
    assert.deepEqual(await heights(), beforeSelection);
    assert.equal((await readStyles()).dividerWidth, '1px');
    assert.equal((await readStyles()).selectionBackgroundColor, teal.hover);
    assert.equal(await page.getByRole('button', {name: '저장'}).evaluate(button => {
      const bottom = button.closest('.hgx-widget__bottom');
      const selection = bottom.querySelector('.hgx-widget__selection-summary').getBoundingClientRect();
      const bounds = button.getBoundingClientRect();
      return selection.right < bounds.left && selection.top < bounds.bottom && bounds.top < selection.bottom;
    }), true);
    const hoverAction = async suffix => {
      const button = page.locator(`.hgx-widget__${suffix}`);
      await button.hover();
      const appearance = await button.evaluate((node, suffix) => [
        getComputedStyle(node).backgroundColor,
        getComputedStyle(node.querySelector(`.hgx-widget__${suffix}-label`)).textDecorationThickness
      ], suffix);
      await page.mouse.move(0, 0);
      return appearance;
    };
    assert.deepEqual(await hoverAction('csv'), [teal.hover, '2px']);
    assert.deepEqual(await hoverAction('filter'), [teal.hover, '2px']);
    await page.evaluate(() => {f.widget.setFilterOpen(true); f.widget.grid.setTheme({preset: 'violet'});});
    const violet = await colors('violet');
    assert.equal((await readStyles()).filter, transparent);
    assert.equal((await readStyles()).bottom, violet.summaryBackground);
    assert.deepEqual(await hoverAction('filter'), [violet.hover, '2px']);
    await page.evaluate(() => f.host.style.setProperty('--hgx-soft-accent-color', '#fedcba'));
    assert.equal((await readStyles()).filter, transparent);
    assert.equal((await readStyles()).bottom, 'rgb(254, 220, 186)');
    await page.evaluate(() => {f.host.style.removeProperty('--hgx-soft-accent-color'); f.widget.setFilterOpen(false); f.widget.grid.setTheme();});
    const blue = await colors('blue');
    assert.equal((await readStyles()).filter, transparent);
    assert.equal((await readStyles()).bottom, blue.summaryBackground);
  });

  await run('pointer, keyboard, API selection, edit and column changes update logical summaries', async () => {
    await page.evaluate(() => make()); await settle();
    assert.equal(await summary(), 'Total rows 3');
    await page.locator('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="0"]').click();
    await page.keyboard.press('Shift+ArrowDown'); await settle();
    assert.equal(await summary(), 'Total rows 3 Selected 2 SUM 3 AVG 1.5');
    for (const [language, expected] of [
      ['zh', '总行数 3 已选单元格 2 SUM 3 AVG 1.5'],
      ['ja', '総行数 3 選択セル 2 SUM 3 AVG 1.5'],
      ['en', 'Total rows 3 Selected 2 SUM 3 AVG 1.5'],
      ['ko', '전체 행 3 선택 셀 2 SUM 3 AVG 1.5']
    ]) {
      await page.evaluate(language => f.widget.grid.setLanguage(language), language);
      await settle();
      assert.equal(await summary(), expected, language);
    }
    await page.evaluate(() => {f.widget.grid.setLanguage(); f.widget.grid.selectRange(0, 2, 0, 1);}); await settle();
    assert.equal(await summary(), 'Total rows 3 Selected 6 SUM 6 AVG 2');
    await page.evaluate(() => f.store.setValue(0, 'a', 11)); await settle();
    assert.equal(await summary(), 'Total rows 3 Selected 6 SUM 16 AVG 5.33');
    await page.evaluate(() => f.widget.grid.startEdit(0, 0));
    await page.locator('.hgx__editor input').fill('5'); await page.locator('.hgx__editor input').press('Enter');
    await page.evaluate(() => f.widget.grid.selectCell(0, 0)); await settle();
    assert.equal(await summary(), 'Total rows 3 Selected 1 SUM 5 AVG 5');
    await page.evaluate(() => f.widget.grid.updateColumnDefinition(0, {bind: 'b'})); await settle();
    assert.equal(await summary(), 'Total rows 3 Selected 1 SUM — AVG —');
    await page.evaluate(() => {f.store.filterData(row => row.a > 2); f.store.setSort([{bind: 'a', direction: 'desc'}]);}); await settle();
    assert.match(await summary(), /^Total rows 2(?: Selected|$)/);
    await page.evaluate(() => {f.store.loadData([{a: 9, b: 'z'}]);}); await settle();
    assert.equal(await summary(), 'Total rows 1');
  });

  await run('slots preserve user state and events through destroy and reuse', async () => {
    assert.deepEqual(await page.evaluate(async () => {
      const top = document.createElement('div'), input = document.createElement('input'), bottom = document.createElement('div');
      const title = document.createElement('strong'), button = document.createElement('button');
      title.textContent = 'Title'; button.textContent = 'Action'; top.append(title, button, input);
      let calls = 0; input.value = 'kept'; input.addEventListener('input', () => calls++); bottom.textContent = 'footer';
      const mount = host(), sibling = document.createElement('span'); sibling.textContent = 'existing'; sibling.style.position = 'absolute'; mount.append(sibling);
      const store = new api.HGridXStore([{a: 1}]);
      let widget = new api.HGridXWidget([{bind: 'a'}], store, {slots: {topLeft: top, bottomRight: bottom}, filterButton: false, summary: false});
      widget.mount(mount);
      const order = [...mount.querySelector('.hgx-widget__top-left .hgx-widget__slot > div').children].map(node => node.textContent);
      widget.destroy(); widget.destroy(); input.dispatchEvent(new Event('input'));
      const detached = !top.parentNode && !bottom.parentNode;
      widget = new api.HGridXWidget([{bind: 'a'}], store, {slots: {topLeft: top, bottomRight: bottom}, filterButton: false, summary: []}); owned.push(widget); widget.mount(mount);
      input.dispatchEvent(new Event('input'));
      return [order, detached, input.value, calls, sibling.parentNode === mount, !!mount.querySelector('.hgx-widget__bottom'), store.getRowCount()];
    }), [['Title', 'Action', ''], true, 'kept', 2, true, true, 1]);
  });

  await run('slot preflight rejects every invalid ownership case without moving siblings', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const store = new api.HGridXStore([{a: 1}]), failures = [];
      for (const kind of ['duplicate', 'attached', 'self', 'ancestor', 'string']) {
        const mount = host(), free = document.createElement('div'), attached = document.createElement('div'); document.body.append(attached);
        const ancestor = document.createElement('section'); if (kind === 'ancestor') ancestor.append(mount);
        const bad = kind === 'duplicate' ? free : kind === 'attached' ? attached : kind === 'self' ? mount : kind === 'ancestor' ? ancestor : 'html';
        const widget = new api.HGridXWidget([{bind: 'a'}], store, {slots: {topLeft: free, bottomRight: bad}});
        try {widget.mount(mount);} catch {failures.push([kind, free.parentNode === null, !mount.querySelector('.hgx-widget'), kind !== 'attached' || attached.parentNode === document.body]);}
      }
      return failures;
    }), ['duplicate', 'attached', 'self', 'ancestor', 'string'].map(kind => [kind, true, true, true]));
  });

  await run('mount failure, callback destroy and pending frames release only owned resources', async () => {
    assert.deepEqual(await page.evaluate(async () => {
      const mount = host(), top = document.createElement('input'), bottom = document.createElement('div'), store = new api.HGridXStore([{a: 1}]);
      const widget = new api.HGridXWidget([{bind: 'a'}], store, {slots: {topLeft: top, bottomRight: bottom}});
      const mountGrid = widget.grid.mount.bind(widget.grid);
      widget.grid.mount = target => {mountGrid(target); throw Error('injected mount failure');};
      let failed = false; try {widget.mount(mount);} catch {failed = true;}
      const destroyed = new api.HGridXWidget([{bind: 'a', cellRenderCallback: () => destroyed.destroy()}], store, {slots: {topLeft: top}});
      destroyed.mount(mount); destroyed.redraw(); store.setValue(0, 'a', 2);
      await new Promise(requestAnimationFrame);
      return [failed, !top.parentNode, !bottom.parentNode, mount.childElementCount, store.getValue(0, 'a')];
    }), [true, true, true, 0, 2]);
    await page.evaluate(() => {
      const button = document.createElement('button'); button.textContent = '종료';
      make({slots: {topLeft: button}});
      button.onclick = () => f.widget.destroy();
    });
    await page.getByRole('button', {name: '종료'}).click(); await settle();
    assert.equal(await page.locator('.hgx-widget').count(), 0);
  });

  await run('shared Store subscriptions, coalescing, manual redraw and Total-only fast path', async () => {
    assert.deepEqual(await page.evaluate(async () => {
      const store = new api.HGridXStore([{a: 1}]); const subscribe = store.subscribe.bind(store); let active = 0;
      store.subscribe = listener => {active++; const stop = subscribe(listener); let stopped = false; return () => {if (!stopped) {active--; stopped = true; stop();}};};
      const first = new api.HGridXWidget([{bind: 'a'}], store), second = new api.HGridXWidget([{bind: 'a'}], store, {summary: ['total']});
      const a = host(), b = host(); first.mount(a); second.mount(b); owned.push(first, second);
      let queries = 0; second.grid.getSelectedCells = () => {queries++; throw Error('Total-only selection queried');};
      second.grid.selectCell(0, 0); first.destroy();
      store.suspendEvents(); store.addRow(); second.redraw();
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      const text = b.querySelector('.hgx-widget__summary').textContent; const subscribed = active;
      store.resumeEvents(); second.destroy(); store.addRow();
      return [queries, text, subscribed, active, store.getRowCount()];
    }), [0, 'Total rows 2', 2, 0, 3]);
    await page.evaluate(() => {make(); f.queries = 0; const read = f.widget.grid.getSelectedCells.bind(f.widget.grid); f.widget.grid.getSelectedCells = () => {f.queries++; return read();};}); await settle();
    await page.evaluate(() => {f.queries = 0; for (let i = 0; i < 30; i++) f.store.setValue(0, 'a', i + 2);}); await settle();
    assert.equal(await page.evaluate(() => f.queries), 1);
  });

  await run('narrow layout wraps slots and keeps the summary height and scroll access', async () => {
    const state = await page.evaluate(async () => {
      const top = document.createElement('div'); top.textContent = '사용자 슬롯 내용'; top.style.width = '220px';
      const bottom = document.createElement('div'); bottom.textContent = '사용자 하단 내용'; bottom.style.width = '220px';
      const mount = host(250), store = new api.HGridXStore([{a: 1234567890}]);
      const widget = new api.HGridXWidget([{bind: 'a'}], store, {slots: {topLeft: top, bottomRight: bottom}}); owned.push(widget); widget.mount(mount);
      const output = mount.querySelector('.hgx-widget__summary');
      const body = mount.querySelector('.hgx-widget__body');
      const readHeights = () => [output, body, bottom].map(node => node.getBoundingClientRect().height);
      await new Promise(requestAnimationFrame);
      const beforeSelection = readHeights();
      widget.grid.selectCell(0, 0);
      await new Promise(requestAnimationFrame);
      const filter = mount.querySelector('.hgx-widget__filter').getBoundingClientRect(), slot = top.getBoundingClientRect();
      const summary = output.getBoundingClientRect(), footer = bottom.getBoundingClientRect();
      output.scrollLeft = output.scrollWidth;
      const lastValue = output.querySelector('.hgx-widget__summary-item:last-child strong').getBoundingClientRect();
      const canReadLastValue = output.scrollLeft > 0 && lastValue.right <= summary.right;
      const stableHeights = readHeights().every((height, index) => height === beforeSelection[index]);
      const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return [overlap(filter, slot), overlap(summary, footer), body.getBoundingClientRect().height > 0,
        getComputedStyle(top.parentNode).overflow, stableHeights, canReadLastValue];
    });
    assert.deepEqual(state, [false, false, true, 'visible', true, true]);
  });

  await run('100000 selected cells include offscreen values and record allocation costs', async () => {
    for (const virtual of [false, true]) {
      await page.evaluate(() => clean());
      await page.evaluate(virtual => {
        const columns = Array.from({length: 10}, (_, col) => ({bind: `c${col}`, width: 100}));
        const rows = Array.from({length: 10000}, () => Object.fromEntries(columns.map((column, col) => [column.bind, col + 1])));
        make({gridOptions: {columnVirtualScroll: virtual}}, rows, columns); f.readCosts = [];
        const read = f.widget.grid.getSelectedCells.bind(f.widget.grid);
        f.widget.grid.getSelectedCells = () => {const start = performance.now(), cells = read(); f.readCosts.push(performance.now() - start); return cells;};
      }, virtual); await settle();
      await page.evaluate(() => {f.readCosts.length = 0; f.heapBefore = performance.memory?.usedJSHeapSize ?? null; f.start = performance.now(); f.widget.grid.selectRange(0, 9999, 0, 9);}); await settle();
      assert.equal(await summary(), 'Total rows 10,000 Selected 100,000 SUM 550,000 AVG 5.5');
      costs.push(await page.evaluate(virtual => ({virtual, cells: 100000, durationMs: performance.now() - f.start,
        selectionMaterializationsMs: f.readCosts, heapBefore: f.heapBefore, heapAfter: performance.memory?.usedJSHeapSize ?? null,
        renderedCells: f.host.querySelectorAll('.hgx__cell').length}), virtual));
    }
  });

  await run('custom pagination replaces controls, preserves remote retry and detaches on destroy', async () => {
    const result = await page.evaluate(async () => {
      const mount = host();
      const pagination = document.createElement('button');
      const bottomRight = document.createElement('span');
      let fail = true;
      const widget = new api.HGridXPagingWidget([{bind: 'a'}], {
        pageSize: 1, slots: {pagination, bottomRight},
        loader: async ({page}) => {
          if (fail) throw new Error('offline');
          return {rows: [{a: page}], total: 3};
        }
      });
      owned.push(widget);
      pagination.onclick = () => widget.setPage(widget.getState().page + 1);
      const errors = new Promise(resolve => widget.on('loadError', resolve));
      widget.mount(mount);
      await errors;
      const retry = mount.querySelector('[data-page-retry]');
      const output = [
        mount.querySelector('.hgx-widget__paging').contains(pagination),
        mount.querySelector('.hgx-widget__bottom').contains(bottomRight),
        mount.querySelector('[data-page-action], .hgx-widget__paging select') === null,
        !retry.hidden
      ];
      fail = false;
      const recovered = new Promise(resolve => widget.on('pageChange', resolve));
      retry.click();
      await recovered;
      const change = new Promise(resolve => widget.on('pageChange', resolve));
      pagination.click();
      await change;
      output.push(widget.getState().page, retry.hidden);
      widget.destroy();
      output.push(pagination.parentNode === null, bottomRight.parentNode === null);
      return output;
    });
    assert.deepEqual(result, [true, true, true, true, 2, true, true, true]);
  });

  await run('paging clamps bounds, resets transforms/selection/scroll and keeps local filter scope', async () => {
    await page.evaluate(() => {
      const rows = Array.from({length: 5}, (_, i) => ({a: `Row ${i + 1}`, b: i + 1})); const mount = host();
      const button = document.createElement('button'); button.textContent = '페이지 버튼';
      const widget = new api.HGridXPagingWidget([{bind: 'a', width: 400}, {bind: 'b', width: 400}], Object.freeze(rows), {
        pageSize: 2, pageSizeOptions: [2, 4], slots: {topLeft: button}
      });
      button.onclick = () => widget.setPage(2);
      owned.push(widget); widget.mount(mount); window.p = {widget, host: mount, rows};
    }); await settle();
    assert.equal(await page.locator('[data-page-status]').textContent(), '1 / 3');
    assert.match(await summary(), /^Total rows 5(?: |$)/);
    await page.getByRole('button', {name: '페이지 버튼'}).click();
    assert.equal(await page.locator('[data-page-status]').textContent(), '2 / 3');
    await page.locator('[data-page-action="next"]').click(); assert.equal(await page.locator('[data-page-status]').textContent(), '3 / 3');
    await page.locator('[data-page-action="previous"]').click(); assert.equal(await page.locator('[data-page-status]').textContent(), '2 / 3');
    await page.locator('[data-page-action="last"]').click(); assert.equal(await page.locator('[data-page-status]').textContent(), '3 / 3');
    await page.locator('[data-page-action="first"]').click(); assert.equal(await page.locator('[data-page-status]').textContent(), '1 / 3');
    const pageNumbers = page.locator('.hgx-widget__page-numbers');
    await pageNumbers.getByRole('button', {name: '3', exact: true}).click();
    assert.equal(await pageNumbers.locator('[aria-current="page"]').textContent(), '3');
    assert.equal(await page.locator('[data-page-status]').textContent(), '3 / 3');
    await page.locator('.hgx-widget__paging select').selectOption('4'); assert.equal(await page.locator('[data-page-status]').textContent(), '1 / 2');
    await page.evaluate(() => p.widget.setPageSize(2));
    await page.evaluate(() => {p.widget.setPage(1); p.widget.setFilterOpen(true); p.widget.grid.selectCell(0, 0); p.widget.grid.setHorizontalScrollPosition(100);});
    await page.locator('.hgx__header-option').first().click(); await page.locator('[data-action="sort-desc"]').click();
    await page.locator('.hgx__filter-input').first().fill('missing'); await page.locator('.hgx__filter-input').first().press('Enter'); await settle();
    assert.equal(await page.locator('.hgx__data-row').count(), 0);
    assert.equal(await page.locator('[data-page-status]').textContent(), '1 / 3'); assert.match(await summary(), /^Total rows 5(?: |$)/);
    await page.evaluate(() => p.widget.setPage(2)); await settle();
    assert.equal(await page.locator('.hgx__filter-input').first().inputValue(), '');
    assert.equal(await page.locator('.hgx-widget__filter').getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await page.locator('.hgx__cell[data-column-index="0"]').allTextContents(), ['Row 3', 'Row 4']);
    assert.deepEqual(await page.evaluate(() => [p.widget.grid.getSelectedCells().length, p.host.querySelector('.hgx__viewport').scrollLeft, p.host.querySelector('.hgx__viewport').scrollTop]), [0, 0, 0]);
    await page.evaluate(() => p.widget.setPage(999)); assert.equal(await page.locator('[data-page-status]').textContent(), '3 / 3');
    assert.deepEqual(await page.locator('.hgx__cell[data-column-index="0"]').allTextContents(), ['Row 5']);
    await page.evaluate(() => p.widget.setPage(-10)); assert.equal(await page.locator('[data-page-status]').textContent(), '1 / 3');
    await page.evaluate(() => p.widget.setPageSize(7));
    assert.equal(await page.locator('.hgx-widget__paging select').inputValue(), '7');
    assert.equal(await page.locator('.hgx-widget__paging option[value="7"]').count(), 1);
    await page.evaluate(() => {p.widget.setData([]);}); await settle();
    assert.equal(await page.locator('[data-page-status]').textContent(), '0 / 0');
    assert.equal(await page.locator('[data-page-action]:disabled').count(), 4);
    assert.equal(await summary(), 'Total rows 0');
    await page.evaluate(() => {p.widget.setData(Array.from({length: 6}, (_, i) => ({a: `N${i + 1}`, b: i}))); p.widget.setPageSize(2); p.widget.setPage(3);});
    assert.deepEqual(await page.locator('.hgx__cell[data-column-index="0"]').allTextContents(), ['N5', 'N6']);
    await page.evaluate(() => p.widget.setData([{a: 'Only', b: 9}])); assert.equal(await page.locator('[data-page-status]').textContent(), '1 / 1');
    assert.equal(await page.evaluate(() => p.rows.map(row => row.a).join(',')), 'Row 1,Row 2,Row 3,Row 4,Row 5');
    await page.evaluate(() => {p.widget.setData(Array.from({length: 120}, (_, i) => ({a: `V${i}`, b: i}))); p.widget.setPageSize(50);
      const viewport = p.host.querySelector('.hgx__viewport'); viewport.scrollTop = 220; viewport.scrollLeft = 100; viewport.dispatchEvent(new Event('scroll'));
    }); await settle();
    assert.ok(await page.evaluate(() => p.host.querySelector('.hgx__viewport').scrollTop) > 0);
    await page.evaluate(() => p.widget.setPage(2)); await settle();
    assert.deepEqual(await page.evaluate(() => [p.host.querySelector('.hgx__viewport').scrollTop, p.host.querySelector('.hgx__viewport').scrollLeft]), [0, 0]);
  });

  await run('paging read-only checkbox, own Store disposal, repeated mount and button cleanup', async () => {
    assert.deepEqual(await page.evaluate(async () => {
      const top = document.createElement('input'), mount = host(); let store;
      const widget = new api.HGridXPagingWidget([{bind: 'a', displayType: 'checkbox', cellRenderCallback: params => {store = params.store;}}], [{a: true}], {slots: {topLeft: top}});
      widget.mount(mount); const checkbox = mount.querySelector('input[type="checkbox"]');
      let rejected = false; try {widget.mount(host());} catch {rejected = true;}
      const kept = !!mount.querySelector('.hgx-widget');
      widget.destroy(); widget.destroy(); widget.setData([{a: false}]); widget.setPageSize(0); widget.redraw();
      await new Promise(requestAnimationFrame);
      return [checkbox.disabled, rejected, kept, store.getRowCount(), !top.parentNode, mount.childElementCount];
    }), [true, true, true, 0, true, 0]);
  });

  await run('hidden regions, summary ordering, pre-mount filter state and slot button redraw', async () => {
    await page.evaluate(() => make({filterButton: false, csvButton: false, summary: false}));
    assert.equal(await page.locator('.hgx-widget__top,.hgx-widget__bottom').count(), 0);
    await page.evaluate(() => {clean(); const mount = host(), store = new api.HGridXStore([{a: 1}]);
      const button = document.createElement('button'); button.textContent = 'add silently';
      const widget = new api.HGridXWidget([{bind: 'a'}], store, {summary: ['avg', 'total'], slots: {topLeft: button}});
      button.onclick = () => {store.suspendEvents(); store.addRow(); widget.redraw();};
      owned.push(widget); widget.setFilterOpen(true); widget.mount(mount);
    }); await settle();
    assert.equal(await page.locator('.hgx-widget__filter').getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('.hgx__filter-input').count(), 1);
    assert.equal(await summary(), 'Total rows 1');
    await page.getByRole('button', {name: 'add silently'}).click(); await settle();
    assert.equal(await summary(), 'Total rows 2');
  });

  await run('paging render callback reentry keeps the newest page and destroy stays terminal', async () => {
    for (const action of ['page', 'destroy']) {
      await page.evaluate(() => clean());
      const state = await page.evaluate(async action => {
        let widget, armed = false;
        const top = document.createElement('input'), mount = host();
        widget = new api.HGridXPagingWidget([{bind: 'a', cellRenderCallback: params => {
          if (armed && params.value === 'R3') {armed = false; if (action === 'page') widget.setPage(3); else widget.destroy();}
        }}], Array.from({length: 6}, (_, i) => ({a: `R${i + 1}`})), {pageSize: 2, slots: {topLeft: top}});
        owned.push(widget); widget.mount(mount); armed = true; widget.setPage(2);
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        return [mount.querySelector('[data-page-status]')?.textContent ?? null,
          [...mount.querySelectorAll('.hgx__cell')].map(cell => cell.textContent), top.parentNode === null];
      }, action);
      assert.deepEqual(state, action === 'page' ? ['3 / 3', ['R5', 'R6'], false] : [null, [], true]);
    }
  });

  await page.evaluate(() => clean());
  await run('remote paging commits the latest validated page and preserves it on failure', async () => {
    await page.evaluate(() => {
      window.requests = [];
      window.remote = new api.HGridXPagingWidget([{bind: 'a', width: 160}], {
        pageSize: 2, pageSizeOptions: [2, 3], gridOptions: {language: 'EN'},
        loader: args => new Promise((resolve, reject) => requests.push({...args, resolve, reject}))
      });
      owned.push(remote);
      remote.mount(host());
    });
    const nav = page.locator('.hgx-widget__paging');
    const status = nav.locator('[data-page-status]');
    const loadStatus = nav.locator('[data-page-load-status]');
    const values = () => page.locator('.hgx__cell').allTextContents();
    const state = () => page.evaluate(() => remote.getState());
    const request = index => page.evaluate(i => {
      const {page, pageSize, signal} = requests[i];
      return [page, pageSize, signal.aborted];
    }, index);
    const resolve = async (index, total, numbers) => {
      await page.evaluate(([i, total, numbers]) => requests[i].resolve({total, rows: numbers.map(a => ({a}))}), [index, total, numbers]);
      await settle();
    };
    const reject = async index => {
      await page.evaluate(i => requests[i].reject(new Error('Offline')), index);
      await settle();
    };

    assert.deepEqual(await request(0), [1, 2, false]);
    assert.equal(await loadStatus.textContent(), 'Loading');
    await reject(0);
    assert.equal((await state()).total, null);
    assert.equal(await loadStatus.textContent(), 'Could not load data');
    await nav.locator('[data-page-retry]').click();
    await resolve(1, 7, [1, 2]);
    assert.equal(await status.textContent(), '1 / 4');
    assert.deepEqual(await values(), ['1', '2']);
    await page.evaluate(() => remote.grid.selectRange(0, 0, 0, 0));

    await nav.locator('[data-page-action="next"]').click();
    await page.evaluate(() => remote.setPage(2));
    assert.equal(await page.evaluate(() => requests.length), 3);
    await nav.locator('[data-page-action="last"]').click();
    assert.deepEqual(await request(2), [2, 2, true]);
    assert.deepEqual(await request(3), [4, 2, false]);
    await resolve(3, 7, [7]);
    await resolve(2, 7, [3, 4]);
    assert.deepEqual(await values(), ['7']);
    assert.equal(await status.textContent(), '4 / 4');
    assert.equal(await page.evaluate(() => remote.grid.getSelectedCells().length), 0);

    await nav.locator('select').selectOption('3');
    assert.deepEqual(await request(4), [1, 3, false]);
    await reject(4);
    assert.deepEqual(await values(), ['7']);
    assert.equal(await nav.locator('select').inputValue(), '2');
    assert.equal(await status.textContent(), '4 / 4');
    assert.equal((await state()).total, 7);
    await page.evaluate(() => {window.retryCompletion = remote.retry();});
    assert.deepEqual(await request(5), [1, 3, false]);
    await resolve(5, 7, [1, 2, 3]);
    await page.evaluate(() => retryCompletion);
    assert.equal(await nav.locator('select').inputValue(), '3');
    assert.equal(await status.textContent(), '1 / 3');

    await page.evaluate(() => remote.setPage(2));
    await nav.locator('[data-page-action="last"]').click();
    await resolve(7, 5, []);
    assert.deepEqual(await request(8), [2, 3, false]);
    await resolve(8, 5, [4, 5]);
    await reject(6);
    assert.equal(await status.textContent(), '2 / 2');
    assert.equal((await state()).error, null);
    assert.deepEqual(await values(), ['4', '5']);
    await page.evaluate(() => {void remote.reload();});
    await resolve(9, 2, []);
    await resolve(10, -1, []);
    assert.equal(await loadStatus.textContent(), 'Could not load data');
    assert.deepEqual(await values(), ['4', '5']);
    await page.evaluate(() => {void remote.reload();});
    await resolve(11, 0, []);
    assert.equal(await status.textContent(), '0 / 0');
    assert.deepEqual(await values(), []);
    assert.equal(await nav.locator('[data-page-action]:disabled').count(), 4);

    await page.evaluate(() => {void remote.reload();});
    await page.evaluate(() => remote.destroy());
    assert.deepEqual(await request(12), [1, 3, true]);
    await resolve(12, 1, [99]);
    assert.equal(await nav.count(), 0);
    assert.equal((await state()).total, 0);
  });

  assert.deepEqual(errors, []);
  mkdirSync('test-results', {recursive: true}); writeFileSync(`test-results/widget-selection-cost-${process.env.HGRID_BROWSER ?? 'chromium'}.json`, JSON.stringify({browser: await browser.version(), costs}, null, 2));
  console.log(JSON.stringify({browser: await browser.version(), results, costs, unsupported, pageErrors: errors}, null, 2));
} finally {await browser.close();}
