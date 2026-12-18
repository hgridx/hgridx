import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/interaction-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('11 scale/zoom preserve fractional Header, editor, final row and resize coordinates', async () => {
    for (const style of ['', 'transform:scale(0.8);transform-origin:top left', 'transform:scale(1.5);transform-origin:top left', 'zoom:1.25']) {
      await page.evaluate(style => make([{bind: 'a', text: ['G', 'A'], width: 160, editType: 'text'}, {bind: 'b', text: ['G', 'B'], width: 160, editType: 'text'}], Array.from({length: 20}, (_, i) => ({a: `a${i}`, b: `b${i}`})), {headerHeight: [30.25, 30.25]}, {}, `height:260px;${style}`), style);
      await settle(); await page.evaluate(() => f.grid.startEdit(3, 1));
      assert.ok(await page.evaluate(() => {
        const c = f.wrapper.querySelector('.hgx__data-row[data-row-index="3"] [data-column-index="1"]').getBoundingClientRect();
        const e = f.wrapper.querySelector('.hgx__editor').getBoundingClientRect(); const scale = c.height / 24;
        const root = f.wrapper.querySelector('.hgx'), r = root.getBoundingClientRect(), css = getComputedStyle(root);
        const hole = {x: (e.left - r.left) / scale, y: (e.top - r.top) / scale, width: e.width / scale, height: e.height / scale};
        return ['left', 'top', 'width', 'height'].every(key => Math.abs(c[key] - e[key]) / scale < 1) &&
          Object.entries(hole).every(([key, value]) => Math.abs(parseFloat(css.getPropertyValue(`--hgx-edit-dim-${key}`)) - value) < 1);
      }), `editor ${style}`);
      await page.locator('.hgx__editor input').fill('saved'); await page.locator('.hgx__editor input').press('Enter');
      assert.equal(await page.evaluate(() => f.store.getValue(3, 'b')), 'saved');
      await cell(3, 1).dblclick(); assert.equal(await page.evaluate(() => f.grid.isEditing()), true); await page.evaluate(() => f.grid.cancelEdit());
      await page.evaluate(() => { const v = f.wrapper.querySelector('.hgx__viewport'); v.scrollTop = v.scrollHeight; }); await settle();
      assert.ok(await page.evaluate(() => {
        const v = f.wrapper.querySelector('.hgx__viewport'), rect = v.getBoundingClientRect(), last = f.wrapper.querySelector('.hgx__data-row[data-row-index="19"]').getBoundingClientRect();
        const scale = last.height / 24; return last.bottom <= rect.top + (v.clientTop + v.clientHeight) * scale + scale;
      }), `last row ${style}`);
      await page.evaluate(() => { f.wrapper.querySelector('.hgx__viewport').scrollTop = 0; }); await settle();
      const handle = page.locator('.hgx__column-resizer[data-resize-column-index="1"]').last(), box = await handle.boundingBox();
      const scale = box.height / await handle.evaluate(node => parseFloat(getComputedStyle(node).height));
      const dx = Math.round(20 * scale);
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y); await page.mouse.down();
      await page.mouse.move(x + dx, y); await page.mouse.up();
      assert.ok(Math.abs(await page.evaluate(() => f.grid.getColumnDefinition(1).width) - (160 + dx / scale)) < 1, `resize ${style}`);
      await page.evaluate(() => f.grid.openHeaderOption());
      await page.locator('.hgx__header-option').first().click();
      const withinRoot = selector => page.evaluate(selector => {
        const root = f.wrapper.querySelector('.hgx').getBoundingClientRect(), rect = f.wrapper.querySelector(selector).getBoundingClientRect();
        return rect.left >= root.left - 1 && rect.top >= root.top - 1 && rect.right <= root.right + 1 && rect.bottom <= root.bottom + 1;
      }, selector);
      assert.ok(await withinRoot('.hgx__option-menu'), `menu ${style}`);
      await page.locator('.hgx__option-menu [data-action="filter"]').click();
      assert.ok(await withinRoot('.hgx__filter-popup'), `filter ${style}`);
      const popup = await page.locator('.hgx__filter-popup').boundingBox();
      const grip = await page.locator('.hgx__filter-popup-resizer').boundingBox();
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2); await page.mouse.down();
      await page.mouse.move(grip.x + grip.width / 2 + dx, grip.y + grip.height / 2); await page.mouse.up();
      const enlarged = await page.locator('.hgx__filter-popup').boundingBox();
      assert.ok(Math.abs((enlarged.width - popup.width - dx) / scale) < 1, `filter resize ${style}`);
    }
  });
});
