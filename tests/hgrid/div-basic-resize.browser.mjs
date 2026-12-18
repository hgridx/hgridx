import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server = await createServer({configFile:false,root:fileURLToPath(new URL('../../',import.meta.url)),logLevel:'error',
  optimizeDeps:{noDiscovery:true,entries:[]},server:{host:'127.0.0.1',port:0,watch:null}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({headless:true,channel:process.env.HGRID_BROWSER_CHANNEL??'msedge'});
  const page = await browser.newPage({viewport:{width:1100,height:900}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__div_resize',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"></body></html>'}));
  await page.goto(`${base}/__div_resize`);await page.addStyleTag({url:`${base}/src/HGridX.css`});
  await page.evaluate(async()=>{
    const {HGridX,HGridXStore}=await import('/src/index.ts');
    const check=(v,m)=>{if(!v)throw Error(m);};
    const settle=async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);};
    const fixtures=[];
    for(const count of [0,1,10000]){
      const wrapper=document.createElement('div');wrapper.style.cssText='width:480px;height:240px;margin-top:0.37px';document.body.append(wrapper);
      const store=new HGridXStore(Array.from({length:count},(_,id)=>({id,name:`${id}: `+'long text '.repeat(30),score:id*2})));
      const grid=new HGridX([{bind:'id',text:'ID',width:90},{bind:'name',text:'Name',width:210},{bind:'score',text:'Score',width:300}],store,{rowHeight:24,overscanRows:10});
      grid.mount(wrapper);const fixture={wrapper,store,grid,viewport:wrapper.querySelector('.hgx__viewport'),resizes:[]};fixtures.push(fixture);
      grid.on('columnResize',p=>fixture.resizes.push(p));
    }
    await settle();
    const verify=f=>{
      const {wrapper,grid,store,viewport}=f, headers=[...wrapper.querySelectorAll('.hgx__header-row:first-child > .hgx__header-cell')];
      const widths=Array.from({length:3},(_,i)=>grid.getColumnDefinition(i).width),visible=widths.map((w,i)=>w>0?i:-1).filter(i=>i>=0);
      check(!wrapper.querySelector('table,thead,tbody,tr,th,td,colgroup,col'),'native table element remains');
      check(headers.length===visible.length,'visible Header count');
      const content=wrapper.querySelector('.hgx__table');check(Math.abs(content.getBoundingClientRect().width-widths.reduce((a,b)=>a+b,0))<0.1,'content width');
      const rows=[...wrapper.querySelectorAll('.hgx__data-row')],head=wrapper.querySelector('.hgx__head');
      if(store.getRowCount()===0){
        const empty=wrapper.querySelector('.hgx__empty-cell'),viewportRect=viewport.getBoundingClientRect();
        const range=document.createRange();range.selectNodeContents(empty);
        const text=range.getBoundingClientRect();
        const centerX=viewportRect.left+viewport.clientLeft+viewport.clientWidth/2;
        const centerY=(head.getBoundingClientRect().bottom+viewportRect.top+viewport.clientTop+viewport.clientHeight)/2;
        check(rows.length===0&&Math.abs(empty.getBoundingClientRect().width-viewport.clientWidth)<1,'empty visible width');
        check(Math.abs(text.left+text.width/2-centerX)<1&&Math.abs(text.top+text.height/2-centerY)<2,
          `empty body center at scrollLeft ${viewport.scrollLeft}: expected ${centerX}, ${centerY}, got ${text.left+text.width/2}, ${text.top+text.height/2}`);
        check(viewport.scrollHeight===viewport.clientHeight,'empty message creates vertical scrolling');
        return;
      }
      check(rows.length>0&&rows.length<60,'bounded rows');
      let previous;
      for(const row of rows){
        const index=Number(row.dataset.rowIndex),r=row.getBoundingClientRect();
        check(Math.abs(r.height-24)<0.1,'row height');if(previous)check(index===previous.index+1&&Math.abs(r.top-previous.bottom)<0.1,'row gap');previous={index,bottom:r.bottom};
        check(row.children.length===visible.length,'visible Body count');
        for(let j=0;j<visible.length;j++){
          const i=visible[j],cell=row.children[j],h=headers[j].getBoundingClientRect(),b=cell.getBoundingClientRect();
          check(Math.abs(b.width-widths[i])<0.1&&Math.abs(h.width-widths[i])<0.1&&Math.abs(h.left-b.left)<0.1,'column width/alignment');
          check(cell.textContent===String(store.getValue(index,grid.getColumnBind(i))),'recycled content');
          check(!('colSpan' in cell)&&!('rowSpan' in cell),'fake table property');
          const css=getComputedStyle(cell);check(css.overflowX==='hidden'&&css.textOverflow==='ellipsis','clipping style');
        }
      }
      check(Math.abs(headers[0].getBoundingClientRect().top-viewport.getBoundingClientRect().top-viewport.clientTop)<0.1,'sticky Header');
      if(store.getRowCount()>rows.length){
        const top=viewport.getBoundingClientRect().top+viewport.clientTop+head.getBoundingClientRect().height,bottom=viewport.getBoundingClientRect().top+viewport.clientTop+viewport.clientHeight;
        check(rows[0].getBoundingClientRect().top<=top+0.1&&previous.bottom>=bottom-0.1,'viewport coverage');
      }
    };
    fixtures.forEach(verify);window.divResize={fixtures,verify,settle,check};
  });
  await page.evaluate(async()=>{
    const {fixtures,verify,settle,check}=window.divResize,f=fixtures[2];
    const empty=fixtures[0];
    empty.viewport.scrollLeft=empty.viewport.scrollWidth;await settle();verify(empty);
    empty.wrapper.style.height='300px';await settle();verify(empty);
    empty.wrapper.style.width='700px';await settle();verify(empty);
    empty.grid.openHeaderOption();await settle();verify(empty);
    for(const [col,width] of [[0,137],[1,0],[1,73],[2,410]]){f.grid.setColumnWidth(col,width);await settle();verify(f);}
    for(const top of [2400,2424,24000,240000,0]){f.viewport.scrollTop=top;await settle();verify(f);}
    f.viewport.scrollLeft=f.viewport.scrollWidth;await settle();verify(f);f.viewport.scrollLeft=0;await settle();
    check(fixtures[1].grid.getColumnDefinition(0).width===90,'other Grid width changed');
    check(f.resizes.length===4,'API resize callback count');
    f.resizes.length=0;
  });
  const handle=page.locator('.hgx').nth(2).locator('.hgx__header-row').first().locator('.hgx__column-resizer').first();
  const box=await handle.boundingBox();assert.ok(box);
  const x=box.x+box.width/4,y=box.y+box.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+45,y,{steps:4});
  await page.evaluate(()=>{const {fixtures,check}=window.divResize,f=fixtures[2];check(f.grid.getColumnDefinition(0).width===137,'pointermove changed width');check(f.wrapper.querySelector('.hgx__resize-guide').style.display!=='none','guide missing');check(f.resizes.length===0,'early resize notification');});
  await page.mouse.up();
  await page.evaluate(async()=>{
    const {fixtures,verify,settle,check}=window.divResize,f=fixtures[2];await settle();verify(f);
    check(f.grid.getColumnDefinition(0).width===182,'pointerup width');check(f.resizes.length===1,'pointer resize callback count');
    f.viewport.scrollTop=4800;await settle();verify(f);f.grid.redrawAll();await settle();verify(f);
    fixtures[0].store.loadData([{id:1,name:'one',score:2}]);await settle();verify(fixtures[0]);fixtures[0].store.loadData([]);await settle();verify(fixtures[0]);
    f.store.loadData([]);await settle();verify(f);
    for(const fixture of fixtures){fixture.grid.destroy();check(fixture.wrapper.children.length===0,'destroy DOM');}
  });
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({pass:true,rows:[0,1,10000],unequalWidths:true,apiResize:true,pointerGuideAndCommit:true,hiddenRestore:true,horizontalScroll:true,recyclingCoverage:true,emptyLoadDestroy:true,pageErrors:0}));
} finally {await browser?.close();await server.close();}
