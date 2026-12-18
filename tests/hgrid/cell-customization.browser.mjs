import assert from 'node:assert/strict';
import {withContractPage} from './fixtures/presentation-page.mjs';
import {columnVirtualDefaultResponses} from './browser-regression-runner.mjs';

await withContractPage(async ({page, run, settle, cell}) => {
  await run('hidden wrappers and empty data release render resources', async () => {
    assert.deepEqual(await page.evaluate(() => {
      window.liveHooks = 0;
      make([{bind: 'a', cellRenderCallback: () => {liveHooks++; return () => liveHooks--;}}], [{a: 1}, {a: 2}]);
      const states = [liveHooks];
      f.wrapper.style.width = '0px'; f.grid.redrawBody(); states.push(liveHooks);
      f.wrapper.style.width = '602px'; f.grid.redrawBody(); states.push(liveHooks);
      f.store.loadData([]); f.grid.redrawBody(); states.push(liveHooks); f.grid.destroy();
      return states;
    }), [2, 0, 2, 0]);
  });
  await run('property function failures recover and one-shot reentry renders current data', async () => {
    await page.evaluate(() => {
      window.triggerAlign = false; window.triggerDisplay = false;
      make([{bind: 'a', align: () => {if (triggerAlign) throw Error('align failed'); return 'center';},
        displayType: () => {if (triggerDisplay) throw Error('display failed'); return 'number';}}], [{a: 10}]);
      for (const kind of ['align', 'display']) {
        triggerAlign = kind === 'align'; triggerDisplay = kind === 'display';
        let caught = false;
        try { f.grid.redrawBody(); } catch (error) {caught = error.message === `${kind} failed`;}
        if (!caught) throw Error('property error not propagated');
        triggerAlign = triggerDisplay = false; f.grid.redrawBody();
      }
      window.changedOnce = false;
      f.grid.updateColumnDefinition(0, {align: () => {
        if (!changedOnce) {changedOnce = true; f.store.setValue(0, 'a', 20);}
        return 'right';
      }});
    });
    await settle();
    assert.deepEqual(await page.evaluate(() => {
      const c = f.wrapper.querySelector('.hgx__cell'); return [c.textContent, c.style.textAlign];
    }), ['20', 'right']);
  });
  await run('callback destroy handles existing and late cleanup without further rendering', async () => {
    assert.deepEqual(await page.evaluate(() => {
      window.destroyCleaned = 0; window.killNext = false;
      make([{bind: 'a', cellRenderCallback: () => {
        if (killNext) f.grid.destroy();
        return () => {destroyCleaned++;};
      }}], [{a: 'a'}, {a: 'b'}]);
      killNext = true; f.grid.redrawBody();
      return [destroyCleaned, f.wrapper.childElementCount];
    }), [3, 0]);
  });
  await run('raw value, unbound cells and returned listener cleanup', async () => {
    assert.deepEqual(await page.evaluate(() => {
      window.raw = []; window.oldChild = null; window.childClicks = 0;
      make([{bind: 'a', displayType: {type: 'numberFormat', format: '#,###.00'},
        cellRenderCallback: ({cellElement, value}) => {
          raw.push([value, cellElement.textContent]);
          const child = document.createElement('span'), listener = () => childClicks++;
          child.addEventListener('click', listener); oldChild = child; cellElement.replaceChildren(child);
          return () => child.removeEventListener('click', listener);
        }}, {cellRenderCallback: ({value}) => raw.push(value)}], [{a: 1234.5}]);
      const child = oldChild; child.click(); f.grid.destroy(); child.click();
      return [raw, childClicks];
    }), [[[1234.5, '1,234.50'], null], 1]);
  });
  await run('cellRenderCallback renders SVG after base text and cleans before refresh/removal', async () => {
    assert.deepEqual(await page.evaluate(() => {
      window.renderCount = window.cleanupCount = 0;
      make([{bind: 'a', fixed: true, cellRenderCallback: ({cellElement, store, row, value}) => {
        if (cellElement.textContent !== String(value)) throw Error('base value missing');
        renderCount++;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('aria-label', String(store.getValue(row, 'b')));
        cellElement.replaceChildren(svg);
        return () => {cleanupCount++;};
      }}], [{a: 'A', b: 'before'}, {a: 'B', b: 'other'}]);
      const initial = [renderCount, cleanupCount];
      f.store.setValue(0, 'b', 'after'); f.grid.redrawBody();
      const changed = f.wrapper.querySelector('svg').getAttribute('aria-label');
      f.grid.updateColumnDefinition(0, {cellRenderCallback: undefined});
      const text = f.wrapper.querySelector('.hgx__cell').textContent;
      const balanced = renderCount === cleanupCount;
      f.grid.destroy();
      return [initial, changed, text, balanced, renderCount === cleanupCount];
    }), [[2, 0], 'after', 'A', true, true]);
  });
  await run('render and cleanup errors are isolated and restore base display', async () => {
    assert.deepEqual(await page.evaluate(() => {
      make([{bind: 'a', cellRenderCallback: ({cellElement, row}) => {
        if (row === 0) {cellElement.textContent = 'broken'; throw Error('render failure');}
        return () => {throw Error('cleanup failure');};
      }}], [{a: 'first'}, {a: 'second'}]);
      const initial = [...f.wrapper.querySelectorAll('.hgx__cell')].map(c => c.textContent);
      f.grid.redrawBody();
      const sources = f.events.filter(e => e.type === 'error').map(e => e.source);
      const before = sources.length; f.grid.destroy();
      return [initial, sources, f.events.filter(e => e.type === 'error').length === before];
    }), [['first', 'second'], ['cellRenderCallback', 'cellRenderCleanup', 'cellRenderCallback'], true]);
  });
  await run('render callback cleanup balances across recycling, virtualization and destroy', async () => {
    for (const columnVirtualScroll of [false, true]) {
      await page.evaluate(columnVirtualScroll => {
        window.liveRenderCells = new Set(); window.made = window.cleaned = 0;
        const callback = ({cellElement, value}) => {
          if (liveRenderCells.has(cellElement)) throw Error('cleanup missing');
          liveRenderCells.add(cellElement); made++;
          const span = document.createElement('span'); span.textContent = String(value); cellElement.replaceChildren(span);
          return () => {if (!liveRenderCells.delete(cellElement)) throw Error('duplicate cleanup'); cleaned++;};
        };
        make(Array.from({length: 12}, (_, i) => ({bind: 'a', width: 120, fixed: i === 0, cellRenderCallback: callback})), rows(),
          {columnVirtualScroll, overscanRows: 0});
        f.grid.ensureCellVisible(150, 0); f.grid.ensureColumnVisible(11);
      }, columnVirtualScroll);
      await settle();
      assert.equal(await page.evaluate(() => {
        const valid = [...liveRenderCells].every(c => c.isConnected);
        f.grid.destroy(); return valid && made === cleaned && liveRenderCells.size === 0;
      }), true);
    }
  });
  await run('render callback reentry stops stale work and cleans returned resources', async () => {
    await page.evaluate(() => {
      window.reentered = false; window.lateCleanup = 0;
      make([{bind: 'a'}], [{a: 'old'}, {a: 'two'}]);
      f.grid.updateColumnDefinition(0, {cellRenderCallback: ({cellElement}) => {
        if (!reentered) {reentered = true; f.store.loadData([{a: 'new'}]);}
        cellElement.textContent = 'custom'; return () => lateCleanup++;
      }});
    });
    await settle();
    assert.deepEqual(await page.evaluate(() => {
      const count = f.wrapper.querySelectorAll('.hgx__data-row').length;
      f.grid.destroy(); return [count, lateCleanup];
    }), [1, 2]);
  });
  await run('suppression skips render hook and event disabling preserves API rendering', async () => {
    assert.deepEqual(await page.evaluate(() => {
      window.hookCalls = 0;
      make([{bind: 'a', suppress: 1, cellRenderCallback: ({cellElement}) => {
        hookCalls++; cellElement.textContent = 'custom';
      }}], [{a: 'same'}, {a: 'same'}]);
      const initial = [...f.wrapper.querySelectorAll('.hgx__cell')].map(c => c.textContent);
      f.grid.setEnabled(false); hookCalls = 0; f.grid.redrawBody();
      return [initial, hookCalls];
    }), [['custom', ''], 1]);
  });
  await run('function displayType changes text/checkbox and preserves raw values', async () => {
    assert.deepEqual(await page.evaluate(() => {
      make([{bind: 'a', displayType: ({store, row}) => store.getValue(row, 'kind') === 'flag'
        ? 'checkbox' : {type: 'numberFormat', format: '#,###.00'}}], [{a: 1234.5, kind: 'number'}, {a: true, kind: 'flag'}]);
      const before = [f.wrapper.querySelector('.hgx__cell').textContent, f.wrapper.querySelectorAll('input[type=checkbox]').length];
      f.store.setValue(0, 'kind', 'flag'); f.store.setValue(1, 'kind', 'number'); f.grid.redrawBody();
      const after = [...f.wrapper.querySelectorAll('.hgx__cell')].map(c => c.querySelector('input') ? 'checkbox' : c.textContent);
      return [before, after, f.store.getValue(0, 'a')];
    }), [['1,234.50', 1], ['checkbox', ''], 1234.5]);
  });
  await run('mixed checkbox display types never suppress checkbox or bridge text groups', async () => {
    assert.deepEqual(await page.evaluate(() => {
      make([{bind: 'a', suppress: 1, displayType: ({row}) => row === 1 ? 'checkbox' : ''},
        {bind: 'b', suppress: 2}], Array.from({length: 4}, () => ({a: true, b: 'same'})));
      return [...f.wrapper.querySelectorAll('.hgx__data-row')].map(r => [...r.children].map(c =>
        [Boolean(c.querySelector('input')), c.classList.contains('hgx__cell--suppressed')]));
    }), [[[false, false], [false, false]], [[true, false], [false, true]],
      [[false, false], [false, true]], [[false, true], [false, true]]]);
  });
  await run('function editType checkbox keeps its value when displayType is text with suppress', async () => {
    assert.deepEqual(await page.evaluate(() => {
      window.editEvaluations = new Map();
      make([{bind: 'a', suppress: 1, displayType: () => '', editType: ({row}) => {
        editEvaluations.set(row, (editEvaluations.get(row) ?? 0) + 1); return 'checkbox';
      }}], [{a: true}, {a: true}, {a: true}]);
      return [[...f.wrapper.querySelectorAll('.hgx__cell input[type=checkbox]')].map(input => [input.checked, input.disabled]),
        [...editEvaluations.values()]];
    }), [[[true, false], [true, false], [true, false]], [1, 1, 1]]);
  });
  await run('function align follows values, view and editor without changing Header', async () => {
    assert.deepEqual(await page.evaluate(() => {
      make([{bind: 'a', headerAlign: 'center', editType: 'text',
        align: p => {
          if ('cellElement' in p || 'tdElement' in p) throw Error('unexpected DOM parameter');
          return Number(p.store.getValue(p.row, p.bind)) < 0 ? 'left' : 'right';
        }}], [{a: -1}, {a: 2}]);
      const alignments = () => [...f.wrapper.querySelectorAll('.hgx__cell')].map(c => c.style.textAlign);
      const initial = alignments();
      f.store.setValue(0, 'a', 3); f.grid.redrawBody();
      const changed = alignments();
      f.store.setSort([{bind: 'a', direction: 'desc'}]); f.grid.redrawBody();
      f.grid.startEdit(0, 0);
      const editor = f.wrapper.querySelector('.hgx__editor').style.textAlign;
      f.grid.cancelEdit();
      f.grid.updateColumnDefinition(0, {align: () => null});
      const fallback = alignments();
      return {initial, changed, editor, fallback,
        header: f.wrapper.querySelector('.hgx__header-cell').style.textAlign};
    }), {initial: ['left', 'right'], changed: ['right', 'right'], editor: 'right',
      fallback: ['left', 'left'], header: 'center'});
  });
  await run('cell text styles resolve and clear across refresh, recycling and column updates', async () => {
    for (const columnVirtualScroll of [false, true]) {
      await page.evaluate(columnVirtualScroll => {
        window.textStyleCalls = 0;
        make([
          {bind: 'a', fontStyle: 'italic', textDecoration: 'underline'},
          {bind: 'b', fontStyle: ({store, row, bind}) => {
            textStyleCalls++;
            return store.getValue(row, bind) % 2 ? 'oblique' : null;
          }, textDecoration: ({store, row, bind}) => store.getValue(row, bind) % 2 ? 'line-through' : undefined},
          {bind: 'c'}
        ], rows(), {columnVirtualScroll, overscanRows: 0});
      }, columnVirtualScroll);
      const read = (row, col) => cell(row, col).evaluate(node => {
        const style = getComputedStyle(node);
        return [node.style.fontStyle, node.style.textDecorationLine, style.fontStyle, style.textDecorationLine];
      });
      assert.deepEqual(await read(0, 0), ['italic', 'underline', 'italic', 'underline']);
      assert.deepEqual(await read(1, 1), ['oblique', 'line-through', 'oblique', 'line-through']);
      assert.deepEqual(await read(1, 2), ['', '', 'normal', 'none']);
      assert.equal(await page.evaluate(() => textStyleCalls < f.store.getRowCount()), true);
      await page.evaluate(() => f.store.setValue(1, 'b', 2)); await settle();
      assert.deepEqual(await read(1, 1), ['', '', 'normal', 'none']);
      await page.evaluate(() => f.grid.ensureCellVisible(150, 0)); await settle();
      assert.equal(await page.evaluate(() => [...f.wrapper.querySelectorAll('.hgx__data-row')].every(row => {
        const style = row.querySelector('[data-column-index="1"]').style;
        const odd = Number(row.dataset.rowIndex) % 2 === 1;
        return style.fontStyle === (odd ? 'oblique' : '') && style.textDecorationLine === (odd ? 'line-through' : '');
      })), true);
      await page.evaluate(() => f.grid.updateColumnDefinition(0, {fontStyle: 'normal', textDecoration: 'overline'}));
      assert.deepEqual(await read(150, 0), ['normal', 'overline', 'normal', 'overline']);
      await page.evaluate(() => f.grid.updateColumnDefinition(0, {fontStyle: undefined, textDecoration: undefined}));
      assert.deepEqual(await read(150, 0), ['', '', 'normal', 'none']);
    }
  });
  await run('function align survives row recycling and filtering', async () => {
    await page.evaluate(() => {
      make([{bind: 'a', align: ({row}) => row % 2 ? 'right' : 'left'}], rows(), {overscanRows: 0});
      f.grid.ensureCellVisible(150, 0);
    });
    await settle();
    assert.equal(await page.evaluate(() => [...f.wrapper.querySelectorAll('.hgx__data-row')].every(r =>
      r.querySelector('.hgx__cell').style.textAlign === (Number(r.dataset.rowIndex) % 2 ? 'right' : 'left'))), true);
    await page.evaluate(() => {f.store.filterData(row => row.a > 170); f.grid.redrawBody();});
    assert.equal(await page.evaluate(() => f.wrapper.querySelector('.hgx__cell').style.textAlign), 'left');
  });
});

if (process.env.HGRID_COLUMN_VIRTUAL === '1') {
  assert.ok(columnVirtualDefaultResponses() > 0, 'forced column virtualization was not applied');
  console.log(`PASS forced column virtualization responses=${columnVirtualDefaultResponses()}`);
}
