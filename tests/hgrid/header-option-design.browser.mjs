import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {openGridPage} from './fixtures/browser-page.mjs';

const browser=await chromium.launch({channel:'msedge',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1100,height:800}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await openGridPage(page);
  await page.evaluate(async moduleUrl=>{
    const {HGridX,HGridXStore}=await import(moduleUrl);
    const wrapper=document.createElement('div');wrapper.id='header-design-check';
    wrapper.style.cssText='width:700px;height:500px;margin:24px;background:white';document.body.prepend(wrapper);
    const store=new HGridXStore([{name:'홍길동',score:20},{name:'김하나',score:10}]);
    const grid=new HGridX([{bind:'name',text:'고객명',width:200},{bind:'score',text:'점수',width:180}],store);
    grid.mount(wrapper);window.headerDesign={grid,store,wrapper};
  },'/@fs/'+fileURLToPath(new URL('../../src/index.ts',import.meta.url)).replaceAll('\\','/'));
  const root=page.locator('#header-design-check');
  const menu=root.locator('.hgx__option-menu');
  const action=name=>menu.locator(`[data-action="${name}"]`);
  const open=()=>root.locator('.hgx__header-option').first().click();
  await open();
  assert.equal(await menu.getAttribute('aria-label'),'Column options: 고객명');
  assert.equal(await menu.locator('.hgx__option-menu-column-name').textContent(),'고객명');
  assert.equal(await menu.locator('[role="group"]').count(),4);
  assert.equal(await action('sort-clear').isDisabled(),true);
  assert.equal(await action('filter-clear').isDisabled(),true);
  const layout=await menu.evaluate(element=>{
    const rect=element.getBoundingClientRect();
    const asc=element.querySelector('[data-action="sort-asc"]').getBoundingClientRect();
    const desc=element.querySelector('[data-action="sort-desc"]').getBoundingClientRect();
    const clear=element.querySelector('[data-action="sort-clear"]').getBoundingClientRect();
    const items=element.querySelector('.hgx__option-menu-items');
    return {width:rect.width,height:rect.height,sortSameRow:asc.top===desc.top && desc.top===clear.top,
      buttonHeight:asc.height,scroll:items.scrollHeight>items.clientHeight};
  });
  assert.equal(layout.width,220);assert.ok(layout.height<=250);assert.equal(layout.sortSameRow,true);
  assert.equal(layout.buttonHeight,26);assert.equal(layout.scroll,false);
  if(process.env.HGRID_MENU_SCREENSHOT)await menu.screenshot({path:process.env.HGRID_MENU_SCREENSHOT});
  await action('sort-asc').click();await open();
  assert.equal(await action('sort-asc').getAttribute('aria-pressed'),'true');
  assert.equal(await action('sort-clear').isEnabled(),true);
  await action('column-default').click();
  assert.equal(await page.evaluate(()=>window.headerDesign.store.isSorted()),false);
  assert.deepEqual(await page.evaluate(()=>[...window.headerDesign.store].map(row=>row.name)),['홍길동','김하나']);
  await open();assert.equal(await action('sort-asc').getAttribute('aria-pressed'),'false');
  await action('sort-desc').click();await open();await action('column-default-all').click();
  assert.equal(await page.evaluate(()=>window.headerDesign.store.isSorted()),false);
  assert.deepEqual(await page.evaluate(()=>[...window.headerDesign.store].map(row=>row.name)),['홍길동','김하나']);
  await page.evaluate(()=>window.headerDesign.store.filterData(row=>row.score===10));
  await open();assert.equal(await action('filter').textContent(),'Filter · Active');
  assert.equal(await action('filter-clear').isEnabled(),true);
  await action('filter-clear').click();await open();
  assert.equal(await action('filter-clear').isDisabled(),true);
  const menuOrigin=await menu.boundingBox();
  await action('filter').click();
  const popup=root.locator('.hgx__filter-popup');
  await popup.waitFor();
  const popupRect=await popup.boundingBox();
  assert.ok(Math.abs(popupRect.x-menuOrigin.x)<1);assert.ok(Math.abs(popupRect.y-menuOrigin.y)<1);
  assert.equal(popupRect.width,220);assert.equal(popupRect.height,300);
  const applyRect=await popup.locator('.hgx__filter-popup-apply').boundingBox();
  assert.equal(applyRect.height,24);assert.equal(applyRect.width,60);
  assert.ok(Math.abs(applyRect.x+applyRect.width/2-(popupRect.x+popupRect.width/2))<1);
  const moreStyle=await popup.locator('.hgx__filter-popup-more').evaluate(element=>{
    const style=getComputedStyle(element);return {line:style.textDecorationLine,border:style.borderTopWidth,background:style.backgroundColor};
  });
  assert.equal(moreStyle.line,'underline');assert.equal(moreStyle.border,'0px');assert.equal(moreStyle.background,'rgba(0, 0, 0, 0)');
  assert.equal(await popup.evaluate(element=>getComputedStyle(element).borderRadius),'8px');
  assert.equal(await popup.locator('.hgx__filter-popup-title .hgx__option-menu-column-name').textContent(),'고객명');
  if(process.env.HGRID_FILTER_SCREENSHOT)await popup.screenshot({path:process.env.HGRID_FILTER_SCREENSHOT});
  await page.keyboard.press('Escape');
  await open();await action('column-fix').click();await open();
  assert.equal(await action('column-release').isVisible(),true);
  assert.equal(await action('column-fix').isVisible(),false);
  assert.equal(await action('column-init-fix').isVisible(),true);
  assert.equal(await action('column-release').evaluate(element=>element.getBoundingClientRect().top),
    await action('column-init-fix').evaluate(element=>element.getBoundingClientRect().top));
  assert.equal(await menu.locator('.hgx__option-menu-items').evaluate(element=>element.scrollHeight>element.clientHeight),false);
  await action('column-init-fix').click();
  await page.evaluate(()=>window.headerDesign.grid.setColumnWidth(0,250));
  await open();await action('column-default').click();
  assert.equal(await page.evaluate(()=>window.headerDesign.grid.getColumnDefinition(0).width),200);
  await open();await action('column-default-all').click();
  await open();await page.keyboard.press('Escape');assert.equal(await menu.isVisible(),false);
  const longName='Customer account name with a very long descriptive column label';
  await page.evaluate(text=>window.headerDesign.grid.updateColumnDefinition(0,{text}),longName);
  await open();
  const name=menu.locator('.hgx__option-menu-column-name');
  assert.equal(await name.getAttribute('title'),longName);
  assert.equal(await name.evaluate(element=>getComputedStyle(element).textOverflow),'ellipsis');
  assert.equal(await name.evaluate(element=>element.scrollWidth>element.clientWidth),true);
  assert.equal(await menu.getAttribute('aria-label'),`Column options: ${longName}`);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{window.headerDesign.wrapper.style.width='180px';window.headerDesign.wrapper.style.height='180px';});
  await open();
  assert.equal(await menu.evaluate(element=>element.getBoundingClientRect().width<=180),true);
  const edgeOrigin=await menu.boundingBox();await action('filter').click();await popup.waitFor();
  const edge=await popup.evaluate((element,origin)=>{
    const rect=element.getBoundingClientRect(),overlay=element.parentElement,box=overlay.getBoundingClientRect();
    return {x:rect.left-box.left,y:rect.top-box.top,
      expectedX:Math.min(Math.max(0,origin.x-box.left),Math.max(0,overlay.clientWidth-rect.width)),
      expectedY:Math.min(Math.max(0,origin.y-box.top),Math.max(0,overlay.clientHeight-rect.height)),
      width:rect.width,height:rect.height,overlayWidth:overlay.clientWidth,overlayHeight:overlay.clientHeight};
  },edgeOrigin);
  assert.ok(Math.abs(edge.x-edge.expectedX)<1);assert.ok(Math.abs(edge.y-edge.expectedY)<1);
  assert.ok(edge.width<=edge.overlayWidth);assert.ok(edge.height<=edge.overlayHeight);
  const longFilterName=popup.locator('.hgx__option-menu-column-name');
  assert.equal(await longFilterName.getAttribute('title'),longName);
  assert.equal(await longFilterName.evaluate(element=>element.scrollWidth>element.clientWidth),true);
  await page.evaluate(()=>window.headerDesign.grid.destroy());assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:await browser.version(),layout,buttonStates:true,actions:true,smallWrapper:true,pageErrors:errors}));
}finally{await browser.close();}
