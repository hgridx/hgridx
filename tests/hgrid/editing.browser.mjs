import assert from 'node:assert/strict';
import {withEditingPage} from './fixtures/editing-page.mjs';
import {browserEngine} from './fixtures/cross-browser-input.mjs';

await withEditingPage(async ({page, run, editor, settle}) => {
  await run('doubleclick resolves functional editType once and preserves checkbox commands', async () => {
    assert.deepEqual(await page.evaluate(() => {
      let armed = false, calls = 0, callbacks = 0;
      const f = window.make([{bind: 'a', editType: () => { calls++; if (armed) throw Error('armed'); return 'text'; }}], [{a: 'old'}]);
      f.grid.on('cellDblClick', () => callbacks++);
      armed = true; const before = calls;
      f.wrapper.querySelector('.hgx__cell').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      return [calls - before, f.events.filter(e => e.type === 'error' && e.source === 'editType').length,
        f.grid.isEditing(), f.events.filter(e => e.type === 'editStart').length, callbacks];
    }), [1, 1, false, 0, 1]);
    assert.deepEqual(await page.evaluate(() => {
      let calls = 0;
      const f = window.make([{bind: 'a', editType: () => { calls++; return 'text'; }}], [{a: 'old'}]);
      const before = calls;
      f.wrapper.querySelector('.hgx__cell').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      return [calls - before, f.grid.isEditing()];
    }), [1, true]);
    assert.deepEqual(await page.evaluate(() => {
      let beforeStart = 0, writes = 0;
      const f = window.make([{bind: 'a', editType: () => 'checkbox'}], [{a: false}]);
      f.grid.on('beforeEditStart', () => beforeStart++);
      const setValue = f.store.setValue.bind(f.store);
      f.store.setValue = (...args) => { writes++; return setValue(...args); };
      f.wrapper.querySelector('.hgx__cell').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      return [f.store.getValue(0, 'a'), beforeStart, writes, f.events.length];
    }), [false, 0, 0, 0]);
    await page.locator('.hgx__cell').click({position: {x: 70, y: 10}});
    await page.keyboard.press('Space');
    assert.deepEqual(await page.evaluate(() => [f.store.getValue(0, 'a'), f.events.filter(e => e.type === 'editEnd').length]), [true, 1]);
    await page.locator('.hgx__data-row input').click();
    assert.deepEqual(await page.evaluate(() => [f.store.getValue(0, 'a'), f.events.filter(e => e.type === 'editEnd').length]), [false, 2]);
  });

  await run('CellEditFix checkbox, snapshot, RegExp and number regressions', async () => {
    const observed = {};
    await page.evaluate(() => window.make([{bind: 'a', editType: 'checkbox', width: 180}], [{a: false}]));
    await page.locator('.hgx__data-row [data-column-index="0"]').dblclick({position: {x: 150, y: 10}});
    observed.checkboxMargin = await page.evaluate(() => [window.f.store.getValue(0, 'a'), window.f.events.filter(e => e.type === 'editEnd').length]);
    await page.evaluate(() => window.make([{bind: 'a', editType: 'checkbox', width: 180}], [{a: false}]));
    await page.locator('.hgx__data-row input').dblclick();
    observed.checkboxInput = await page.evaluate(() => [window.f.store.getValue(0, 'a'), window.f.events.filter(e => e.type === 'editEnd').length]);
    observed.snapshot = await page.evaluate(() => {
      let frozen, separate;
      const factory = p => {
        'use strict';
        frozen = Object.isFrozen(p.rowData); separate = p.rowData !== p.store.getRowData(0);
        p.rowData.a = 'X';
        const element = document.createElement('input'); return {element, getValue: () => element.value};
      };
      const f = window.make([{bind: 'a', editType: {type: 'custom', editor: factory}}], [{a: 'old'}]);
      f.grid.startEdit(0, 0);
      return [frozen, separate, f.store.getValue(0, 'a'), f.store.getRowData(0).a, f.store.hasChanges(), f.events.filter(e => e.type === 'error').map(e => e.source)];
    });
    observed.regexp = await page.evaluate(() => {
      const f = window.make([{bind: 'a', editType: ({store}) => ({type: 'text', pattern: store.getValue(0, 'b') === 2 ? /y/i : /x/i})}, {bind: 'b'}], [{a: 'x', b: 0}]);
      f.grid.startEdit(0, 0); f.store.setValue(0, 'b', 1); const same = f.grid.isEditing();
      f.store.setValue(0, 'b', 2); return [same, f.grid.isEditing()];
    });
    observed.numbers = await page.evaluate(() => ['abc', '1-2', '5 ', '', '-', '.', '-.', '5'].map(initial => {
      const f = window.make([{bind: 'a', editType: 'number'}], [{a: 5}], {}, {a: 'number'});
      f.grid.startEdit(0, 0, initial); const committed = f.grid.commitEdit();
      return [committed, f.store.getValue(0, 'a'), f.grid.isEditing(), f.messages.includes('invalidNumber'), f.events.some(e => e.type === 'editReject' && e.reason === 'invalid')];
    }));
    assert.deepEqual(observed, {
      checkboxMargin: [false, 0], checkboxInput: [false, 2],
      snapshot: [true, true, 'old', 'old', false, ['editor']], regexp: [true, false],
      numbers: [
        ...Array.from({length: 3}, () => [false, 5, true, true, true]),
        ...Array.from({length: 4}, () => [true, null, false, false, false]),
        [true, 5, false, false, false]
      ]
    });
  });

  await run('snapshot getter invalidation and function identity remain safe', async () => {
    assert.deepEqual(await page.evaluate(() => {
      let armed = false, called = 0;
      const row = {a: 'old', get extra() { if (armed) { armed = false; window.f.store.loadData([{a: 'new'}]); } return 1; }};
      const f = window.make([{bind: 'a', editType: {type: 'custom', editor: () => { called++; return null; }}}], [row]);
      armed = true;
      return [f.grid.startEdit(0, 0), called, f.grid.isEditing(), f.store.getValue(0, 'a')];
    }), [false, 0, false, 'new']);
    assert.deepEqual(await page.evaluate(() => {
      const stable = p => { const element = document.createElement('input'); return {element, getValue: () => p.value}; };
      const f = window.make([{bind: 'a', editType: ({store}) => ({type: 'custom', editor: store.getValue(0, 'b') < 2 ? stable : p => stable(p)})}, {bind: 'b'}], [{a: 'x', b: 0}]);
      f.grid.startEdit(0, 0); f.store.setValue(0, 'b', 1); const same = f.grid.isEditing();
      f.store.setValue(0, 'b', 2); const changed = f.grid.isEditing();
      f.grid.updateColumnDefinition(0, {editType: () => ({type: 'custom', editor: p => stable(p)})});
      f.grid.startEdit(0, 0); f.store.setValue(0, 'b', 3);
      return [same, changed, f.grid.isEditing()];
    }), [true, false, false]);
  });

  await run('Enter and F2 open once; the next Enter commits text, number, date and custom editors', async () => {
    for (const key of ['Enter', 'F2']) {
      await page.evaluate(() => {
        const custom = p => { const element = document.createElement('input'); element.value = String(p.value); return {element, getValue: () => element.value}; };
        window.make([{bind: 'a', editType: 'text'}, {bind: 'b', editType: 'number'},
          {bind: 'c', editType: 'date'}, {bind: 'd', editType: {type: 'custom', editor: custom}}],
        [{a: 'old', b: 1, c: '2026-11-09', d: 'custom'}]);
      });
      for (let col = 0; col < 4; col++) {
        await page.locator(`.hgx__data-row [data-column-index="${col}"]`).click();
        await page.keyboard.press(key);
        assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true, `${key} starts column ${col}`);
        assert.equal(await editor().count(), 1);
        assert.deepEqual(await page.evaluate(() => window.f.events.filter(e => ['editStart', 'editEnd'].includes(e.type)).slice(-1).map(e => e.type)), ['editStart']);
        await editor().press('Enter');
        assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false, `next Enter commits column ${col}`);
      }
      assert.equal(await page.evaluate(() => window.f.events.filter(e => e.type === 'editStart').length), 4);
      assert.equal(await page.evaluate(() => window.f.events.filter(e => e.type === 'editEnd').length), 4);
    }
  });

  await run('text doubleclick, selection, commit and cancel', async () => {
    await page.evaluate(() => window.make([{bind: 'a', editType: 'text', width: 180}], [{a: 'old'}]));
    await page.locator('.hgx__cell').dblclick();
    assert.deepEqual(await editor().evaluate(input => [input.selectionStart, input.selectionEnd]), [0, 3]);
    await editor().fill('new'); await editor().press('Enter');
    assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), 'new');
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false);
    await page.keyboard.press('F2'); await editor().fill('cancel'); await editor().press('Escape');
    assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), 'new');
    assert.equal(await page.evaluate(() => document.activeElement === window.f.wrapper.firstChild), true);
  });
  await run('text pattern permits incomplete input and validates final value', async () => {
    await page.evaluate(() => {
      const f = window.make([{bind: 'a', editType: {type: 'text', maxLength: 6, pattern: /^[A-Z]{2}[0-9]{4}$/g}}], [{a: ''}]);
      f.grid.startEdit(0, 0);
    });
    await editor().pressSequentially('AB1234'); assert.equal(await editor().inputValue(), 'AB1234');
    await editor().press('Enter'); assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), 'AB1234');
    await page.evaluate(() => { window.f.store.setValue(0, 'a', 'legacy-invalid'); window.f.grid.startEdit(0, 0); });
    await editor().press('Enter'); assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false);
  });
  await run('checkbox types, display-only truthiness, rejection and Space', async () => {
    await page.evaluate(() => window.make([{bind: 'a', editType: 'checkbox', width: 150}, {bind: 'b', displayType: 'checkbox'}],
      [{a: '0', b: 'false'}, {a: 0, b: false}, {a: false, b: false}, {a: 'false', b: false}, {a: null, b: false}]));
    assert.equal(await page.locator('.hgx__data-row').first().locator('input').nth(1).isChecked(), true);
    assert.equal(await page.locator('.hgx__data-row').first().locator('input').nth(1).isDisabled(), true);
    for (let row = 0; row < 5; row++) await page.locator('.hgx__data-row').nth(row).locator('input').first().click();
    assert.deepEqual(await page.evaluate(() => window.f.store.getData().map(row => row.a)), ['1', 1, true, 'true', true]);
    await page.evaluate(() => { window.f.stopValidation = window.f.store.on("beforeValueChange", () => false); });
    await page.locator('.hgx__data-row').first().locator('input').first().click();
    assert.equal(await page.locator('.hgx__data-row').first().locator('input').first().isChecked(), true);
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false);
    await page.evaluate(() => { window.f.stopValidation(); window.f.grid.selectCell(0, 0); });
    await page.locator('.hgx').focus(); await page.keyboard.press('Space');
    assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), '0');
  });
  await run('number rejection, filter and null normalization', async () => {
    await page.evaluate(() => { window.make([{bind: 'a', editType: {type: 'number', min: 0, max: 10}}], [{a: 1}], {}, {a: 'number'}).grid.startEdit(0, 0); });
    await editor().fill('11'); await editor().press('Enter'); assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true);
    assert.equal(await page.evaluate(() => window.f.messages.at(-1)), 'valueOutOfRange');
    await editor().fill('bad'); assert.equal(await editor().inputValue(), '11');
    await editor().fill('1'); await editor().press('Enter'); assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false);
    await page.evaluate(() => window.f.grid.startEdit(0, 0)); await editor().fill('-.'); await editor().press('Enter');
    assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), null);
  });
  await run('date conversion, no change auto commit and invalid existing date', async () => {
    await page.evaluate(() => window.make([{bind: 'a', editType: {type: 'date', dateFormat: 'YY/MM/DD'}}], [{a: '26/11/09'}]).grid.startEdit(0, 0));
    assert.equal(await editor().inputValue(), '2026-11-09');
    await editor().fill('2024-02-29'); await editor().dispatchEvent('change');
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true);
    await editor().press('Enter'); assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), '24/02/29');
    assert.equal(await page.evaluate(() => { window.f.store.setValue(0, 'a', 'invalid'); return window.f.grid.startEdit(0, 0); }), false);
    assert.equal(await page.evaluate(() => window.f.messages.at(-1)), 'invalidDate');
  });
  await run('outside click commits, rejection blocks selection and external focus stays outside', async () => {
    await page.evaluate(() => {
      const f = window.make([{bind: 'a', editType: 'text', width: 180}], [{a: 'A'}, {a: 'B'}]);
      f.grid.selectCell(0, 0); f.grid.startEdit(0, 0); f.stopValidation = f.store.on("beforeValueChange", () => false);
    });
    await editor().fill('deny'); await page.locator('.hgx__data-row').nth(1).locator('.hgx__cell').click();
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true);
    assert.deepEqual(await page.evaluate(() => window.f.grid.getSelectedCells()), [[0, 0]]);
    await page.evaluate(() => { window.f.stopValidation(); });
    await page.locator('.hgx__data-row').nth(1).locator('.hgx__cell').click();
    assert.deepEqual(await page.evaluate(() => window.f.grid.getSelectedCells()), [[1, 0]]);
    await page.evaluate(() => { const input = document.createElement('input'); input.id = 'outside'; document.body.append(input); window.f.grid.startEdit(0, 0); });
    await page.locator('#outside').click(); assert.equal(await page.locator('#outside').evaluate(e => e === document.activeElement), true);
  });
  await run('external values and structural commands cancel or preserve as contracted', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const f = window.make([{bind: 'a', editType: 'text'}, {bind: 'b'}], [{a: 'A', b: 1}, {a: 'B', b: 2}]);
      const output = [];
      f.grid.startEdit(0, 0); f.store.setValue(0, 'b', 3); output.push(f.grid.isEditing());
      f.store.setValue(0, 'a', 'external'); output.push(f.grid.isEditing());
      for (const command of [() => f.store.setSort([{bind: 'a', direction: 'desc'}]), () => f.store.filterData(() => true), () => f.store.loadData([{a: 'C', b: 1}]), () => f.grid.setColumnWidth(0, 160), () => f.grid.setEnabled(false)]) {
        f.grid.startEdit(0, 0); command(); output.push(f.grid.isEditing());
      }
      return output;
    }), [true, false, false, false, false, false, false]);
  });
  await run('registry precedence, shared rules, and unknown name error once', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const factory = label => p => { const e = document.createElement('input'); e.value = label; return {element: e, getValue: () => e.value}; };
      window.api.HGridX.registerEditor('text', factory('global'));
      const f = window.make([{bind: 'a', editType: {type: 'text', maxLength: 2}}, {bind: 'b', editType: 'missing'}], [{a: '', b: ''}], {editors: {text: factory('local')}});
      f.grid.startEdit(0, 0); const first = document.querySelector('.hgx__editor input').value;
      const rejected = f.grid.commitEdit(); f.grid.cancelEdit();
      f.grid.updateColumnDefinition(0, {editType: {type: 'custom', editor: factory('column')}});
      f.grid.startEdit(0, 0); const second = document.querySelector('.hgx__editor input').value; f.grid.cancelEdit();
      f.grid.startEdit(0, 1); f.grid.startEdit(0, 1); f.grid.redrawAll();
      window.api.HGridX.unregisterEditor('text');
      return [first, rejected, second, f.events.filter(e => e.type === 'error' && e.source === 'editType').length];
    }), ['local', false, 'column', 1]);
  });
  await run('scroll follows recycled coordinates, aligns and restores rejected offscreen edit', async () => {
    await page.evaluate(() => {
      const f = window.make([{bind: 'a', fixed: true, width: 160, editType: 'text'}, {bind: 'b', width: 600, editType: 'text'}], Array.from({length: 200}, (_, i) => ({a: `A${i}`, b: `B${i}`})), {columnVirtualScroll: true});
      f.grid.startEdit(3, 0);
    });
    const aligned = () => page.evaluate(() => {
      const f = window.f, cell = f.wrapper.querySelector('[data-row-index="3"] [data-column-index="0"]');
      const a = cell.getBoundingClientRect(), b = document.querySelector('.hgx__editor').getBoundingClientRect();
      return Math.max(Math.abs(a.x-b.x), Math.abs(a.y-b.y), Math.abs(a.width-b.width), Math.abs(a.height-b.height));
    });
    assert.ok(await aligned() <= 1);
    await page.evaluate(() => { const v = window.f.wrapper.querySelector('.hgx__viewport'); v.scrollTop = 24; v.scrollLeft = 100; }); await settle();
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true); assert.ok(await aligned() <= 1);
    await editor().fill('reject'); await page.evaluate(() => { window.f.stopValidation = window.f.store.on("beforeValueChange", () => false); window.f.wrapper.querySelector('.hgx__viewport').scrollTop = 1000; }); await settle();
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true); assert.ok(await aligned() <= 1);
    await page.evaluate(() => { window.f.stopValidation(); window.f.wrapper.querySelector('.hgx__viewport').scrollTop = 1000; }); await settle();
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false);
    assert.equal(await page.evaluate(() => window.f.store.getValue(3, 'a')), 'reject');
  });
  await run('beforeEditStart veto and exception, null factory, reentrant load and destroy', async () => {
    assert.deepEqual(await page.evaluate(() => {
      let f = window.make([{bind: 'a', editType: 'text'}], [{a: 'A'}]);
      f.grid.on('beforeEditStart', () => false); const veto = f.grid.startEdit(0, 0);
      const count = f.events.length;
      f = window.make([{bind: 'a', editType: {type: 'custom', editor: () => null}}], [{a: 'A'}]);
      const absent = f.grid.startEdit(0, 0); const noEvents = f.events.length;
      f = window.make([{bind: 'a', editType: 'text'}], [{a: 'A'}]);
      f.grid.on('beforeEditStart', () => f.store.loadData([{a: 'B'}])); const loaded = f.grid.startEdit(0, 0);
      f = window.make([{bind: 'a', editType: 'text'}], [{a: 'A'}]);
      f.grid.on('editStart', () => f.grid.destroy()); const destroyed = f.grid.startEdit(0, 0);
      return [veto, count, absent, noEvents, loaded, destroyed, f.wrapper.childElementCount];
    }), [false, 0, false, 0, false, false, 0]);
    assert.deepEqual(await page.evaluate(() => {
      let factories = 0, laterHandlers = 0;
      const f = make([{bind: 'a', editType: {type: 'custom', editor: () => { factories++; return null; }}}], [{a: 'A'}]);
      const failure = new Error('beforeEditStart failure');
      f.grid.on('beforeEditStart', () => { throw failure; });
      f.grid.on('beforeEditStart', () => { laterHandlers++; });
      const started = f.grid.startEdit(0, 0);
      return {started, factories, laterHandlers, editing: f.grid.isEditing(), value: f.store.getValue(0, 'a'),
        changed: f.store.hasChanges(), events: f.events.map(e => [e.type, e.source]),
        originalError: f.events[0]?.error === failure, dim: f.wrapper.firstChild.classList.contains('hgx--editing')};
    }), {started: false, factories: 0, laterHandlers: 0, editing: false, value: 'A', changed: false,
      events: [['error', 'beforeEditStart']], originalError: true, dim: false});
  });
  await run('custom popup containsTarget, bubbling keyboard boundary and cleanup', async () => {
    await page.evaluate(() => {
      const popupFactory = p => {
        const element = document.createElement('input'); element.value = String(p.value);
        const popup = document.createElement('button'); popup.id = 'editor-popup'; popup.textContent = 'choose'; document.body.append(popup);
        popup.addEventListener('click', () => { element.value = 'chosen'; });
        element.addEventListener('keydown', e => {
          if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); }
          if (e.key === 'Enter' && element.value === 'hold') e.stopPropagation();
        });
        return {element, getValue: () => element.value, containsTarget: target => popup.contains(target), destroy: () => popup.remove()};
      };
      window.make([{bind: 'a', editType: {type: 'custom', editor: popupFactory}}], [{a: 'A'}]).grid.startEdit(0, 0);
    });
    await page.locator('#editor-popup').click(); assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true);
    await editor().fill('hold'); await editor().press('Enter'); assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true);
    await editor().press('Tab'); assert.equal(await editor().evaluate(e => e === document.activeElement), true);
    await editor().fill('chosen'); await editor().press('Enter');
    assert.equal(await page.locator('#editor-popup').count(), 0);
    assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), 'chosen');
  });
  await run('Tab commits and traverses editable cells in both directions without toggling checkboxes', async () => {
    for (const columnVirtualScroll of [false, true]) {
      await page.evaluate(columnVirtualScroll => {
        const f = make([
          {bind: 'a', text: 'First', editType: ({row}) => row === 1 ? null : 'text'},
          {bind: 'hidden', width: 0, editType: 'text'},
          {bind: 'checked', editType: 'checkbox'},
          {bind: 'b', text: 'Last', editType: ({row}) => row === 0 ? 'text' : null}
        ], [{a: 'A', b: 'B', checked: 0}, {a: 'Skipped'}, {a: 'C'}], {columnVirtualScroll});
        f.store.on('beforeValueChange', (_, {newValue}) => newValue !== 'invalid');
        f.grid.startEdit(0, 0);
      }, columnVirtualScroll);
      await editor().fill('invalid');
      await editor().press('Tab');
      assert.equal(await editor().getAttribute('aria-label'), 'First');
      await editor().fill('updated');
      await editor().press('Tab');
      assert.equal(await editor().getAttribute('aria-label'), 'Last');
      assert.deepEqual(await page.evaluate(() => [f.store.getValue(0, 'a'), f.store.getValue(0, 'checked'), f.grid.getSelectedCells()]),
        ['updated', 0, [[0, 3]]]);
      await editor().press('Tab');
      assert.equal(await editor().inputValue(), 'C');
      await editor().press('Shift+Tab');
      assert.equal(await editor().getAttribute('aria-label'), 'Last');
      await editor().press('Shift+Tab');
      assert.equal(await editor().inputValue(), 'updated');
      await editor().press('Shift+Tab');
      assert.equal(await editor().count(), 0);
      await page.keyboard.press('Tab');
      assert.equal(await editor().getAttribute('aria-label'), 'Last');
      await editor().press('Enter');
      await page.keyboard.press('Shift+Tab');
      assert.equal(await editor().inputValue(), 'updated');
      await editor().press('Enter');
      await page.evaluate(() => f.grid.selectCell(1, 0));
      await page.keyboard.press('Tab');
      assert.equal(await editor().count(), 0);
      assert.deepEqual(await page.evaluate(() => f.grid.getSelectedCells()), [[1, 0]]);
    }
  });
  await run('editor getValue/validate/containsTarget exceptions retain editing and cleanup exceptions are contained', async () => {
    for (const point of ['getValue', 'validate', 'containsTarget', 'focus', 'factory', 'destroy']) {
      const actual = await page.evaluate(point => {
        const factory = () => {
          if (point === 'factory') throw Error(point);
          const element = document.createElement('input'); element.value = 'changed';
          const fail = () => { throw Error(point); };
          return {element, getValue: point === 'getValue' ? fail : () => element.value,
            validate: point === 'validate' ? fail : () => true,
            containsTarget: point === 'containsTarget' ? fail : () => false,
            focus: point === 'focus' ? fail : () => element.focus(), destroy: point === 'destroy' ? fail : () => {}};
        };
        const f = window.make([{bind: 'a', editType: {type: 'custom', editor: factory}}], [{a: 'A'}]);
        const started = f.grid.startEdit(0, 0);
        if (point === 'containsTarget') document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true}));
        else if (started) f.grid.commitEdit();
        const result = {editing: f.grid.isEditing(), errors: f.events.filter(e => e.type === 'error').map(e => e.source), value: f.store.getValue(0, 'a')};
        f.grid.destroy(); return result;
      }, point);
      assert.deepEqual(actual, {editing: ['getValue', 'validate', 'containsTarget'].includes(point), errors: ['editor'], value: point === 'destroy' ? 'changed' : 'A'}, point);
    }
  });
  await run('Store normalized no-op, post-write subscriber error, reentrant validation load', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const factory = () => { const element = document.createElement('input'); element.value = '1'; return {element, getValue: () => element.value}; };
      let f = window.make([{bind: 'a', editType: {type: 'custom', editor: factory}}], [{a: 1}], {}, {a: 'number'});
      let calls = 0; const set = f.store.setValue.bind(f.store); f.store.setValue = (...args) => { calls++; return set(...args); };
      f.grid.startEdit(0, 0); const noOp = f.grid.commitEdit(), changed = f.events.find(e => e.type === 'editEnd').changed;
      f = window.make([{bind: 'a', editType: 'text'}], [{a: 'A'}]);
      f.store.subscribe(() => { throw Error('subscriber'); }); f.grid.startEdit(0, 0);
      document.querySelector('.hgx__editor input').value = 'B'; const saved = f.grid.commitEdit();
      const result = [noOp, changed, calls, saved, f.store.getValue(0, 'a'), f.events.filter(e => e.type === 'error')[0].source];
      f = window.make([{bind: 'a', editType: 'text'}], [{a: 'A'}]);
      f.store.on("beforeValueChange", () => { f.store.loadData([{a: 'loaded'}]); return true; });
      f.grid.startEdit(0, 0); document.querySelector('.hgx__editor input').value = 'B';
      const completed = f.grid.commitEdit();
      return [...result, completed, f.grid.isEditing(), f.store.getValue(0, 'a')];
    }), [true, false, 0, true, 'B', 'setValue', false, false, 'loaded']);
  });
  await run('different-cell commit rejection, dynamic editType cancellation and silent destroy', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const f = window.make([{bind: 'a', editType: p => p.store.getValue(p.row, 'enabled') ? 'text' : null}, {bind: 'enabled'}], [{a: 'A', enabled: true}, {a: 'B', enabled: true}]);
      f.grid.startEdit(0, 0); document.querySelector('.hgx__editor input').value = 'change';
      const stopDeny = f.store.on("beforeValueChange", () => false); const moved = f.grid.startEdit(1, 0), cell = f.grid.getEditingCell();
      stopDeny(); f.store.setValue(0, 'enabled', false); const active = f.grid.isEditing();
      f.grid.startEdit(1, 0); const events = f.events.length; f.grid.destroy();
      return [moved, cell.row, active, f.events.length === events, f.wrapper.childElementCount, f.store.getRowCount()];
    }), [false, 0, false, true, 0, 2]);
  });
  await run('selection mode ignores characters and IME without editing or dimming', async () => {
    for (const virtual of [false, true]) {
      for (const type of ['text', 'number', 'date', 'custom']) {
        await page.evaluate(({virtual, type}) => {
          const editType = type === 'custom' ? {type, editor: api.createTextEditor} : type;
          make([{bind: 'a', editType}], [{a: type === 'number' ? 5 : type === 'date' ? '2026-11-15' : 'old'}], {columnVirtualScroll: virtual});
          f.before = 0; f.writes = 0;
          f.grid.on('beforeEditStart', () => { f.before++; });
          f.store.subscribe((_s, event) => { if (event.type === 'valueChange') f.writes++; });
          f.original = f.store.getValue(0, 'a');
        }, {virtual, type});
        await page.locator('.hgx__cell').click();
        const originalDOM = await page.locator('.hgx').textContent();
        await page.keyboard.type('dabcXYZ123-');
        await page.keyboard.insertText('이한글');
        if (browserEngine === 'webkit') await page.evaluate(() => {
          window.addEventListener('keydown', event => { if (event.key === 'Backspace') event.preventDefault(); }, {once: true});
        });
        await page.keyboard.press('Backspace'); await page.keyboard.press('Delete');
        await page.locator('.hgx').dispatchEvent('keydown', {key: 'Process', keyCode: 229, isComposing: true});
        await page.locator('.hgx').dispatchEvent('keydown', {key: 'Enter', code: 'Enter', keyCode: 229, isComposing: true});
        assert.deepEqual(await page.evaluate(() => ({unchanged: f.store.getValue(0, 'a') === f.original,
          before: f.before, writes: f.writes, events: f.events.length, editing: f.grid.isEditing(),
          dim: f.wrapper.firstChild.classList.contains('hgx--editing'), focused: document.activeElement === f.wrapper.firstChild})),
          {unchanged: true, before: 0, writes: 0, events: 0, editing: false, dim: false, focused: true});
        assert.equal(await editor().count(), 0);
        assert.equal(await page.locator('.hgx').textContent(), originalDOM);
      }
    }
  });

  await run('viewport blank clicks commit and reject without losing focus', async () => {
    await page.evaluate(() => window.make([{bind: 'a', editType: 'text', width: 150}], [{a: 'old'}]).grid.startEdit(0, 0));
    await editor().fill('saved');
    const blank = page.locator('.hgx__viewport');
    await blank.click({position: {x: 250, y: 150}});
    assert.deepEqual(await page.evaluate(() => [window.f.grid.isEditing(), window.f.store.getValue(0, 'a'), window.f.events.filter(e => e.type === 'editEnd').map(e => [e.reason, e.changed])]), [false, 'saved', [['commit', true]]]);
    await page.evaluate(() => { window.f.grid.startEdit(0, 0); window.f.store.on("beforeValueChange", () => false); });
    await editor().fill('rejected');
    await blank.click({position: {x: 250, y: 150}});
    assert.deepEqual(await page.evaluate(() => [window.f.grid.isEditing(), window.f.store.getValue(0, 'a'), document.activeElement === document.querySelector('.hgx__editor input')]), [true, 'saved', true]);
    assert.equal(await page.evaluate(() => window.f.events.at(-1).type), 'editReject');
    await page.evaluate(() => window.make([{bind: 'a', editType: {type: 'number', max: 10}}], [{a: 5}], {}, {a: 'number'}).grid.startEdit(0, 0));
    await editor().fill('11');
    await blank.click({position: {x: 250, y: 150}});
    assert.deepEqual(await page.evaluate(() => [window.f.grid.isEditing(), window.f.store.getValue(0, 'a'), window.f.messages.at(-1), window.f.events.at(-1).reason]), [true, 5, 'valueOutOfRange', 'invalid']);
    assert.equal(await editor().evaluate(e => e === document.activeElement), true);
  });

  await run('horizontal occlusion, scrollbar target, layout changes and disable reentry', async () => {
    await page.addStyleTag({content: '.hgx__viewport {scrollbar-width:auto !important} .hgx__viewport::-webkit-scrollbar {width:12px !important;height:12px !important}'});
    await page.evaluate(() => {
      const f = window.make([{bind: 'a', width: 150, fixed: true}, {bind: 'b', width: 150, editType: 'text'}, {bind: 'c', width: 900}], [{a: 'A', b: 'B', c: 'C'}], {columnVirtualScroll: true});
      f.grid.startEdit(0, 1);
      const viewport = f.wrapper.querySelector('.hgx__viewport');
      const rect = viewport.getBoundingClientRect();
      if (viewport.offsetHeight - viewport.clientHeight <= 2) throw Error(`Horizontal scrollbar missing: ${JSON.stringify({offset: viewport.offsetHeight, client: viewport.clientHeight, scroll: viewport.scrollWidth, width: viewport.clientWidth, style: getComputedStyle(viewport).scrollbarWidth})}`);
      viewport.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true,
        clientX: rect.left + viewport.clientLeft + 20,
        clientY: rect.top + viewport.clientTop + viewport.clientHeight + 2}));
    });
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), true);
    await editor().fill('horizontal');
    await page.evaluate(() => { window.f.wrapper.querySelector('.hgx__viewport').scrollLeft = 160; }); await settle();
    assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false);
    assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'b')), 'horizontal');
    assert.deepEqual(await page.evaluate(() => {
      const f = window.f; f.grid.startEdit(0, 1); f.grid.updateColumnDefinition(1, {bind: 'c'}); const changed = f.grid.isEditing();
      f.grid.startEdit(0, 1); f.grid.on('editEnd', () => f.grid.startEdit(0, 1)); f.grid.setEnabled(false);
      return [changed, f.grid.isEditing()];
    }), [false, false]);
  });
  await run('native horizontal and vertical scrollbar clicks retain the editor', async () => {
    for (const axis of ['horizontal', 'vertical']) {
      await page.evaluate(axis => {
        const rows = Array.from({length: axis === 'vertical' ? 40 : 1}, (_, i) => ({a: `A${i}`, b: 'B'}));
        const f = window.make([{bind: 'a', width: 150, editType: 'text'}, {bind: 'b', width: axis === 'horizontal' ? 900 : 150}], rows);
        f.grid.startEdit(0, 0);
      }, axis);
      await editor().fill('pending');
      const point = await page.locator('.hgx__viewport').evaluate((viewport, axis) => {
        const rect = viewport.getBoundingClientRect();
        if ((axis === 'vertical' ? viewport.offsetWidth - viewport.clientWidth : viewport.offsetHeight - viewport.clientHeight) <= 2) throw Error(`${axis} scrollbar missing`);
        return axis === 'vertical'
          ? {x: rect.left + viewport.clientLeft + viewport.clientWidth + 2, y: rect.top + viewport.clientTop + 10}
          : {x: rect.left + viewport.clientLeft + 10, y: rect.top + viewport.clientTop + viewport.clientHeight + 2};
      }, axis);
      await page.mouse.click(point.x, point.y); await settle();
      assert.deepEqual(await page.evaluate(() => [window.f.grid.isEditing(), window.f.store.getValue(0, 'a'), window.f.events.filter(e => e.type === 'editEnd').length]), [true, 'A0', 0], axis);
      assert.equal(await editor().inputValue(), 'pending');
    }
  });

  await run('number legacy invalid value can close unchanged; editType destroy stops rendering', async () => {
    await page.evaluate(() => window.make([{bind: 'a', editType: 'number'}], [{a: 'legacy-invalid'}]).grid.startEdit(0, 0));
    await editor().press('Enter'); assert.equal(await page.evaluate(() => window.f.grid.isEditing()), false);
    assert.equal(await page.evaluate(() => window.f.store.getValue(0, 'a')), 'legacy-invalid');
    assert.equal(await page.evaluate(() => {
      let armed = false;
      const f = window.make([{bind: 'a', editType: () => { if (armed) { armed = false; window.f.grid.destroy(); } return 'text'; }}], [{a: 'A'}, {a: 'B'}]);
      armed = true; f.grid.redrawAll(); return f.wrapper.childElementCount;
    }), 0);
  });
  await run('latest beforeEditStart value and editing document listener cleanup', async () => {
    assert.deepEqual(await page.evaluate(() => {
      const add = document.addEventListener, remove = document.removeEventListener;
      const listeners = [];
      const capture = options => typeof options === 'object' ? !!options?.capture : !!options;
      document.addEventListener = function(type, handler, options) { listeners.push({type, handler, capture: capture(options)}); return add.call(this, type, handler, options); };
      document.removeEventListener = function(type, handler, options) {
        const index = listeners.findIndex(entry => entry.type === type && entry.handler === handler && entry.capture === capture(options));
        if (index >= 0) listeners.splice(index, 1); return remove.call(this, type, handler, options);
      };
      try {
        const f = window.make([{bind: 'a', editType: 'text'}], [{a: 'old'}]);
        f.grid.on('beforeEditStart', () => { f.store.setValue(0, 'a', 'latest'); });
        f.grid.startEdit(0, 0);
        const initial = document.querySelector('.hgx__editor input').value;
        f.grid.destroy(); const empty = f.wrapper.childElementCount;
        f.store.loadData([{a: 'after destroy'}]);
        return [initial, listeners.length, empty, f.grid.isEditing(), f.store.getRowCount()];
      } finally { document.addEventListener = add; document.removeEventListener = remove; }
    }), ['latest', 0, 0, false, 1]);
  });
});
