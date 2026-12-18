import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/presentation-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('16 one-time style exception propagates and next invalidation repairs Body', async () => {
    for (const command of ['redraw', 'scroll']) {
      await page.evaluate(() => {
        window.armed = false;
        make([{bind: 'a', backgroundColor: () => { if (armed) { armed = false; throw Error('BugFix6 color once'); } return 'white'; }}, {bind: 'b'}], rows());
      }); await settle();
      const before = errors.length;
      const caught = await page.evaluate(command => { armed = true;
        if (command === 'scroll') { f.wrapper.querySelector('.hgx__viewport').scrollTop = 480; return null; }
        try { f.grid.redrawAll(); } catch (error) { return error.message; } return 'missing';
      }, command); await settle(8);
      if (command === 'redraw') assert.equal(caught, 'BugFix6 color once');
      else assert.deepEqual(errors.splice(before), ['BugFix6 color once']);
        await page.evaluate(() => f.grid.redrawBody()); await settle();
      assert.ok(await page.locator('#main .hgx__data-row').count() > 5, command);
      assert.ok(await page.evaluate(() => {
        const rows = [...f.wrapper.querySelectorAll('.hgx__data-row')], viewport = f.wrapper.querySelector('.hgx__viewport');
        const rect = viewport.getBoundingClientRect(), head = f.wrapper.querySelector('.hgx__head').getBoundingClientRect();
        return rows.every((row, i) => Number(row.dataset.rowIndex) === Number(rows[0].dataset.rowIndex) + i) &&
          rows[0].getBoundingClientRect().top <= head.bottom + 1 &&
          rows.at(-1).getBoundingClientRect().bottom >= rect.top + viewport.clientTop + viewport.clientHeight - 1;
      }), `recovered viewport coverage ${command}`);
      assert.equal(await page.evaluate(() => f.wrapper.querySelector('.hgx__viewport').scrollTop), command === 'scroll' ? 480 : 0);
    }
  });
});
