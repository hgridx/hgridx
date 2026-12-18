import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from './fixtures/browser-page.mjs';

const browser=await chromium.launch({channel:'msedge',headless:true});
try {
  const page=await browser.newPage();const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await openGridPage(page);
  const results=[];
  for(const lang of ['KO','EN']) {
    await page.evaluate(async ({moduleUrl,lang})=>{
      const {HGridX,HGridXStore}=await import(moduleUrl);
      const wrapper=document.createElement('div');wrapper.id='header-toast-check';
      wrapper.style.cssText='width:700px;height:500px';document.body.prepend(wrapper);
      const store=new HGridXStore([{a:'Beta'},{a:'Alpha'}]);
      const grid=new HGridX([{bind:'a',text:'Name',width:180}],store);
      grid.mount(wrapper);grid.setLanguage(lang.toLowerCase());
      const calls=[];grid.setToastMessageHandler(message=>{calls.push(message);});
      window.headerToast={grid,store,wrapper,calls};
    },{moduleUrl:'/@fs/'+fileURLToPath(new URL('../../src/index.ts',import.meta.url)).replaceAll('\\','/'),lang});
    const root=page.locator('#header-toast-check');
    const open=()=>root.locator('.hgx__header-option').click();
    let count=0;
    const check=async key=>{
      const calls=await page.evaluate(()=>window.headerToast.calls);
      assert.equal(calls.length,++count);assert.equal(calls.at(-1).key,key);assert.equal(calls.at(-1).lang,lang.toLowerCase());
      assert.notEqual(calls.at(-1).text,key);assert.equal(calls.at(-1).durationMs,2500);assert.equal(Object.hasOwn(calls.at(-1),'waitTime'),false);
      assert.equal(await root.locator('.hgx__toast').textContent(),calls.at(-1).text);
      assert.equal(await root.locator('.hgx__toast').isVisible(),true);
    };
    const action=async (name,key)=>{await open();await root.locator(`[data-action="${name}"]`).click();await check(key);};
    await action('sort-asc','sortAscApplied');await action('sort-desc','sortDescApplied');await action('sort-clear','sortCleared');
    await open();await root.locator('[data-action="filter"]').click();
    assert.equal(await page.evaluate(()=>window.headerToast.calls.length),count);
    const popup=root.locator('.hgx__filter-popup');
    await popup.getByRole('button',{name:/^(Clear all|전체 선택 해제)$/}).click();
    await popup.locator('label').filter({hasText:'Alpha'}).locator('input').check();
    await popup.getByRole('button',{name:/^(Apply|적용)$/}).click();await check('filterApplied');
    assert.equal(await page.evaluate(()=>window.headerToast.store.getRowCount()),1);
    await action('filter-clear','filterCleared');
    await action('column-fix','columnFixed');await action('column-release','columnUnfixed');
    await action('column-fix','columnFixed');await action('column-init-fix','layoutRestored');
    await action('column-default','columnReset');await action('column-default-all','allColumnsReset');
    await open();await root.locator('[data-action="filter"]').click();
    await popup.getByRole('button',{name:/^(Clear all|전체 선택 해제)$/}).click();
    await popup.getByRole('button',{name:/^(Apply|적용)$/}).click();await check('noFilterToClear');
    results.push({lang,notifications:count,allActions:true,toastVisible:true});
    await page.evaluate(()=>{window.headerToast.grid.destroy();window.headerToast.wrapper.remove();});
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({browser:await browser.version(),results,pageErrors:errors}));
}finally{await browser.close();}
