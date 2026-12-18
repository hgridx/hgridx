import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/presentation-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('4 no-bind-only copy leaves clipboard and notifications unchanged', async () => {
    await page.evaluate(() => {
      make([{text: 'NoBind', width: 100}, {bind: 'a', width: 100}], [{a: 'value'}]); window.copies = [];
      Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async text => copies.push(text)}});
      f.grid.selectCell(0, 0); f.wrapper.querySelector('.hgx').focus();
    });
    await page.keyboard.press('Control+c'); await settle();
    assert.deepEqual(await page.evaluate(() => [copies, f.messages.length]), [[], 0]);
    await page.evaluate(() => f.grid.selectCell(0, 1)); await page.keyboard.press('Control+c'); await settle();
    assert.deepEqual(await page.evaluate(() => [copies, f.messages.map(m => m.key)]), [['value'], ['clipboardCopied']]);
  });
});
