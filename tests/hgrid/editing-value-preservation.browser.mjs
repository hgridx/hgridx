import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/interaction-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('1 untouched text/number preserve original values and explicit input still writes', async () => {
    const failures = await page.evaluate(() => {
      const failures = [];
      for (const [kind, type, value] of [['text', undefined, 'line1\nline2'], ['text', 'string', 'line1\nline2'],
        ['text', undefined, 5], ['text', undefined, true], ['text', undefined, new Date('2026-11-11')],
        ['number', undefined, '007'], ['number', undefined, '5.0'], ['number', 'string', '007']]) {
        const f = make([{bind: 'a', editType: kind}], [{a: value}], {}, type ? {a: type} : {});
        let writes = 0; const setValue = f.store.setValue.bind(f.store); f.store.setValue = (...args) => { writes++; return setValue(...args); };
        const started = f.grid.startEdit(0, 0), committed = f.grid.commitEdit();
        if (!started || !committed || f.store.getValue(0, 'a') !== value || writes || f.store.hasChanges() ||
          !f.events.some(e => e.type === 'editEnd' && e.reason === 'commit' && e.changed === false)) failures.push([kind, type, String(value)]);
        f.grid.startEdit(0, 0, kind === 'number' ? '8' : 'changed');
        if (!f.grid.commitEdit() || writes !== 1 || !f.store.hasChanges()) failures.push(['explicit', kind, type]);
      }
      return failures;
    }); assert.deepEqual(failures, []);
    await page.evaluate(() => make([{bind: 'a', editType: 'text'}, {bind: 'b'}], [{a: 'line1\nline2', b: 'b'}]));
    await cell(0, 0).dblclick(); await page.locator('.hgx__editor input').press('Enter');
    assert.equal(await page.evaluate(() => f.store.hasChanges()), false);
    await cell(0, 0).dblclick(); await cell(0, 1).click();
    assert.equal(await page.evaluate(() => f.store.hasChanges()), false);
    await cell(0, 0).dblclick(); await page.locator('.hgx__editor input').fill('edited');
    await page.locator('.hgx__editor input').press('Enter');
    assert.equal(await page.evaluate(() => f.store.getValue(0, 'a')), 'edited');
  });

  await run('3 numeric checkbox toggles null to 1 to 0 with click and Space', async () => {
    for (const command of ['click', 'Space']) {
      await page.evaluate(() => make([{bind: 'a', editType: 'checkbox'}], [{a: null}], {}, {a: 'number'}));
      if (command === 'Space') await cell(0, 0).click({position: {x: 65, y: 10}});
      for (const value of [1, 0]) {
        if (command === 'click') await page.locator('.hgx__data-row input').click(); else await page.keyboard.press('Space');
        assert.equal(await page.evaluate(() => f.store.getValue(0, 'a')), value);
      }
      assert.equal(await page.evaluate(() => f.events.filter(e => e.type === 'editReject' || e.type === 'error').length), 0);
    }
  });
});
import {withContractPage as withPage1} from './fixtures/presentation-page.mjs';
await withPage1(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('1 disabled checkbox preserves display and Store value', async () => {
    await page.evaluate(() => { make([{bind: 'a', editType: 'checkbox'}], [{a: false}]); f.grid.setEnabled(false); });
    const box = await page.locator('#main .hgx__data-row input').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    assert.deepEqual(await page.evaluate(() => [f.store.getValue(0, 'a'), f.wrapper.querySelector('.hgx__data-row input').checked]), [false, false]);
    await page.evaluate(() => { f.store.setValue(0, 'a', true); f.grid.redrawBody(); });
    assert.equal(await page.locator('#main .hgx__data-row input').isDisabled(), true);
    await page.evaluate(() => f.grid.setEnabled(true)); await page.locator('#main .hgx__data-row input').click();
    assert.equal(await page.evaluate(() => f.store.getValue(0, 'a')), false);
  });

  await run('17 editEnd synchronous start is blocked while microtask starts next row', async () => {
    assert.deepEqual(await page.evaluate(async () => {
      make([{bind: 'a', editType: 'text'}], [{a: 'one'}, {a: 'two'}]); let immediate, later;
      f.grid.on('editEnd', e => { if (e.row === 0 && e.reason === 'commit') { immediate = f.grid.startEdit(1, 0); queueMicrotask(() => { later = f.grid.startEdit(1, 0); }); } });
      f.grid.startEdit(0, 0); f.grid.commitEdit(); await Promise.resolve(); return [immediate, later, f.grid.getEditingCell().row];
    }), [false, true, 1]);
  });
});
