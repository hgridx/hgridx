import assert from 'node:assert/strict';
import {withContractPage as withPage0} from './fixtures/interaction-page.mjs';
await withPage0(async ({page, errors, results, settle, cell, point, run, menu, filter}) => {
  await run('explicit line breaks fit flat and grouped header labels', async () => {
    for (const grouped of [false, true]) {
      const title = grouped ? 'Group\nSales\nTotal' : 'Sales\nTotal';
      const headerHeight = grouped ? 52 : 32;
      await page.evaluate(({grouped, title, headerHeight}) => {
        make([
          {bind: 'a', text: grouped ? [title, 'First'] : title, width: 100},
          {bind: 'b', text: grouped ? [title, 'Second'] : 'Long single line label', width: 100}
        ], [{a: 1, b: 2}], grouped ? {headerHeight: [headerHeight, 32]} : {});
      }, {grouped, title, headerHeight});
      const labels = page.locator('.hgx__header-text');
      assert.deepEqual(await labels.first().evaluate(label => {
        const node = label.firstChild;
        const lines = node.textContent.split('\n');
        let offset = 0;
        const tops = lines.map(line => {
          const range = document.createRange();
          range.setStart(node, offset);
          range.setEnd(node, offset + 1);
          offset += line.length + 1;
          return range.getBoundingClientRect().top;
        });
        return {
          text: label.textContent,
          visibleLines: label.clientHeight / parseFloat(getComputedStyle(label).lineHeight),
          increasing: tops.every((top, index) => index === 0 || top > tops[index - 1]),
          height: label.parentElement.getBoundingClientRect().height,
          colspan: label.parentElement.getAttribute('aria-colspan')
        };
      }), {text: title, visibleLines: grouped ? 3 : 2, increasing: true, height: headerHeight, colspan: grouped ? '2' : '1'});
      assert.equal(await labels.nth(1).evaluate(label => getComputedStyle(label).whiteSpace), 'nowrap');
    }
  });

  await run('8 final resize handle does not enlarge scroll width and still resizes', async () => {
    for (const grouped of [false, true]) for (const fixed of [false, true]) for (const count of [4, 8]) {
      await page.evaluate(({grouped, fixed, count}) => make(Array.from({length: count}, (_, i) => ({bind: 'a', text: grouped ? ['Group', String(i)] : String(i), width: 100, fixed: fixed && i === 0})), [{a: 'x'}], {}, {}, 'height:200px'), {grouped, fixed, count});
      await settle();
      assert.deepEqual(await page.evaluate(count => { const v = f.wrapper.querySelector('.hgx__viewport'); return [v.scrollWidth, Math.max(v.clientWidth, count * 100)]; }, count), count === 4 ? [600, 600] : [800, 800]);
      await page.evaluate(() => { const v = f.wrapper.querySelector('.hgx__viewport'); v.scrollLeft = v.scrollWidth; }); await settle();
      const handle = page.locator(`.hgx__column-resizer[data-resize-column-index="${count - 1}"]`).last(), box = await handle.boundingBox(); assert.ok(box);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2); await page.mouse.up();
      assert.equal(await page.evaluate(index => f.grid.getColumnDefinition(index).width, count - 1), 120);
    }
  });
});
