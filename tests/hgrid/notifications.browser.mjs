import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/presentation-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('14 toast handler exceptions emit error and leave the completed menu closed', async () => {
    await page.evaluate(() => { make([{bind: 'a'}], [{a: 2}, {a: 1}]); f.grid.setToastMessageHandler(() => { throw Error('BugFix6 toast'); }); });
    await menu(); await page.locator('[data-action="sort-asc"]').click();
    assert.deepEqual(await page.evaluate(() => [f.store.getData().map(r => r.a), f.events.filter(e => e.type === 'error').map(e => e.source)]), [[1, 2], ['toast']]);
    assert.equal(await page.locator('.hgx__option-menu').isVisible(), false); assert.equal(await page.locator('.hgx__dimmed').isVisible(), false);
  });

  await run('15 invalid toast delays use default or safe timeout upper bound', async () => {
    assert.deepEqual(await page.evaluate(() => {
      make([{bind: 'a'}], [{a: 1}]); const original = window.setTimeout, waits = []; let id = 2_000_000_000;
      window.setTimeout = (_fn, delay) => { waits.push(delay); return id++; };
      try { for (const wait of [NaN, Infinity, 3e9, -1, 25]) f.grid.showToastMessage('x', wait); }
      finally { window.setTimeout = original; }
      return waits;
    }), [2500, 2500, 2147483647, 0, 25]);
  });
});
