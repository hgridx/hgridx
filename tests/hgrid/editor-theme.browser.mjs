import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/presentation-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('2 editor inherits theme and public edit/focus overrides', async () => {
    await page.evaluate(() => { make([{bind: 'a', editType: 'text'}], [{a: 'x'}], {theme: {primaryColor: '#B91C1C'}}); f.grid.startEdit(0, 0); });
    const colors = await page.locator('.hgx__editor').evaluate(e => { const c = getComputedStyle(e); return [c.boxShadow, c.backgroundColor, c.color]; });
    assert.match(colors[0], /rgb\(185, 28, 28\)/);
    await page.evaluate(() => { const root = f.wrapper.querySelector('.hgx'); root.style.setProperty('--hgx-focus-color', '#123456'); root.style.setProperty('--hgx-edit-background-color', '#112233'); root.style.setProperty('--hgx-edit-text-color', '#445566'); });
    assert.deepEqual(await page.locator('.hgx__editor').evaluate(e => { const c = getComputedStyle(e); return [c.boxShadow.includes('rgb(18, 52, 86)'), c.backgroundColor, c.color]; }), [true, 'rgb(17, 34, 51)', 'rgb(68, 85, 102)']);
  });
});
