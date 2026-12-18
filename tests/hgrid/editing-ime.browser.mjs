import assert from 'node:assert/strict';
import {withEditingPage} from './fixtures/editing-page.mjs';

await withEditingPage(async ({page, run, editor}) => {
  await run('explicit entry keeps one input through multiple Korean syllables and commits once', async () => {
    const cdp = await page.context().newCDPSession(page);
    for (const virtual of [false, true]) {
      for (const custom of [false, true]) {
        for (const trigger of ['Enter', 'F2', 'doubleclick', 'api']) {
          await page.evaluate(({virtual, custom}) => {
            make([{bind: 'a', editType: custom ? {type: 'custom', editor: api.createTextEditor} : 'text'}], [{a: 'old'}], {columnVirtualScroll: virtual});
            f.writes = 0; f.store.subscribe((_s, event) => { if (event.type === 'valueChange') f.writes++; });
          }, {virtual, custom});
          const cell = page.locator('.hgx__cell');
          if (trigger === 'doubleclick') await cell.dblclick();
          else {
            await cell.click();
            if (trigger === 'api') assert.equal(await page.evaluate(() => f.grid.startEdit(0, 0)), true);
            else await page.keyboard.press(trigger);
          }
          assert.equal(await page.evaluate(() => f.wrapper.firstChild.classList.contains('hgx--editing')), true);
          await page.evaluate(() => { f.input = document.querySelector('.hgx__editor input'); });
          await cdp.send('Input.imeSetComposition', {text: '한', selectionStart: 1, selectionEnd: 1});
          await cdp.send('Input.insertText', {text: '한'});
          assert.equal(await editor().inputValue(), '한');
          await cdp.send('Input.imeSetComposition', {text: '글', selectionStart: 1, selectionEnd: 1});
          await editor().dispatchEvent('keydown', {key: 'Enter', code: 'Enter', keyCode: 229, isComposing: true});
          assert.deepEqual(await page.evaluate(() => [f.grid.isEditing(), f.writes, f.events.map(e => e.type),
            document.activeElement === f.input, f.wrapper.firstChild.classList.contains('hgx--editing')]), [true, 0, ['editStart'], true, true]);
          await cdp.send('Input.insertText', {text: '글'});
          assert.equal(await editor().inputValue(), '한글');
          assert.equal(await page.evaluate(() => document.querySelector('.hgx__editor input') === f.input), true);
          await editor().press('Enter');
          assert.deepEqual(await page.evaluate(() => [f.store.getValue(0, 'a'), f.writes, f.grid.isEditing(),
            f.events.map(e => e.type), f.events.at(-1).newValue, f.wrapper.firstChild.classList.contains('hgx--editing')]),
            ['한글', 1, false, ['editStart', 'editEnd'], '한글', false]);
          await page.keyboard.insertText('무시');
          assert.equal(await page.evaluate(() => f.grid.isEditing()), false);
          assert.equal(await page.evaluate(() => f.store.getValue(0, 'a')), '한글');
        }
      }
    }
    await cdp.detach();
  });

});
