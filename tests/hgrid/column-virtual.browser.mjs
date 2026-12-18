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
  const page = await browser.newPage({viewport:{width:1400,height:1000}}), errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__column_virtual',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"></body></html>'}));
  await page.goto(`${base}/__column_virtual`);await page.addStyleTag({url:`${base}/src/HGridX.css`});
  const result = await page.evaluate(async()=>{
    const {HGridX,HGridXStore}=await import('/src/index.ts');
    const check=(value,message)=>{if(!value)throw Error(message);};
    const near=(a,b,message)=>check(Math.abs(a-b)<0.2,`${message}: ${a} / ${b}`);
    const settle=async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);};
    const defs=Array.from({length:100},(_,col)=>({bind:`c${col}`,text:[`G${Math.floor(col/5)}`,`C${col}`],width:90,
      fixed:col===1,suppress:col===40?1:col===41?2:0,displayType:col===42?'checkbox':undefined}));
    const data=Array.from({length:1000},(_,row)=>Object.fromEntries(defs.map((c,col)=>[c.bind,col===40?Math.floor(row/8):col===41?Math.floor(row/4):col===42?row%2===0:`${row}:${col}`])));
    const fixtures=[];
    const make=(option,columns=defs)=>{
      const wrapper=document.createElement('div');wrapper.style.cssText='width:1200px;height:320px';document.body.append(wrapper);
      const store=new HGridXStore(data),grid=new HGridX(columns,store,{rowHeight:24,overscanRows:10,columnDraggable:true,...option});
      let headerPayload;grid.on('headerRender',e=>headerPayload=e);grid.mount(wrapper);
      const f={wrapper,grid,store,root:wrapper.querySelector('.hgx'),viewport:wrapper.querySelector('.hgx__viewport'),headerPayload};fixtures.push(f);return f;
    };
    const off=make({columnVirtualScroll:false}),on=make({columnVirtualScroll:true});
    const omitted=make({});
    // The suite can override unspecified defaults; explicit false is invariant.
    check(off.wrapper.querySelector('.hgx__data-row').children.length===100,'explicit false DOM');
    if(!omitted.grid.columnVirtualScroll)check(omitted.wrapper.querySelector('.hgx__data-row').children.length===100,'omitted default DOM');
    const small=make({columnVirtualScroll:true},defs.slice(0,15));
    check(small.wrapper.querySelector('.hgx__data-row').children.length===15,'small grid renders every column');
    const cell=(f,row,col)=>f.wrapper.querySelector(`.hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
    const verify=f=>{
      const columns=Array.from({length:f.grid.getColumnCount()},(_,i)=>f.grid.getColumnDefinition(i));
      let x=0,fixed=-1;const offsets=columns.map((c,i)=>{const start=x;x+=c.width;if(c.fixed)fixed=i;return start;});
      const view=f.viewport.getBoundingClientRect(), origin=view.left+f.viewport.clientLeft;
      const fixedWidth=fixed<0?0:offsets[fixed]+columns[fixed].width;
      const rows=[...f.wrapper.querySelectorAll('.hgx__data-row')];
      for(const row of rows){
        const rendered=new Set([...row.children].map(c=>Number(c.dataset.columnIndex)));
        for(let col=0;col<columns.length;col++){
          const width=columns[col].width;
          if(!width){check(!rendered.has(col),'hidden cell absent');continue;}
          const visible=col<=fixed || offsets[col]+width>f.viewport.scrollLeft+fixedWidth && offsets[col]<f.viewport.scrollLeft+f.viewport.clientWidth;
          if(visible)check(rendered.has(col),`visible cell missing ${col}`);
        }
        for(const c of row.children){
          const col=Number(c.dataset.columnIndex), rect=c.getBoundingClientRect();
          near(rect.width,columns[col].width,'cell width');
          near(rect.left,origin+offsets[col]-(col<=fixed?0:f.viewport.scrollLeft),'cell x');
          check(c.getAttribute('aria-colindex')===String(col+1),'logical aria column');
        }
      }
      check(f.root.getAttribute('aria-colcount')===String(columns.length),'full aria count');
      const ref=f.root.getAttribute('aria-activedescendant');
      check(!ref || f.root.contains(document.getElementById(ref)),'live active descendant');
      check(f.wrapper.querySelectorAll('.hgx__header-cell').length===columns.filter(c=>c.width>0).length+new Set(columns.filter(c=>c.width>0).map(c=>c.text[0])).size,'all grouped headers');
      return rows;
    };
    await settle();verify(on);
    check(on.headerPayload.headerCells.length===off.headerPayload.headerCells.length,'full Header callback');
    check(!cell(on,0,99),'offscreen cell absent');
    const events=[];on.grid.on('cellSelectionChange',e=>events.push(e));on.grid.selectCell(0,99);
    check(events.at(-1).element===null && events.at(-1).col===99 && events.at(-1).row===0,'offscreen API payload');
    check(on.grid.getSelectedCells()[0][1]===99,'offscreen state survives');
    on.grid.ensureColumnVisible(99);
    check(cell(on,0,99) && on.root.getAttribute('aria-activedescendant')===cell(on,0,99).id,'synchronous reveal and active ID');
    on.grid.setHorizontalScrollPosition(0);
    check(!on.root.hasAttribute('aria-activedescendant'),'active ID removed');
    on.grid.ensureColumnVisible(99);check(on.root.getAttribute('aria-activedescendant')===cell(on,0,99).id,'active ID restored');
    check(off.viewport.scrollLeft===0,'independent grids');
    // Native diagonal movement is merged into one render in the scroll frame.
    await settle();
    let calls=0, scrollCalls=0;const render=on.grid.renderBodyNow;on.grid.renderBodyNow=function(...args){calls++;if(this.renderingScroll)scrollCalls++;return render.apply(this,args);};
    for(const [top,left] of [[240,3600],[480,7200],[504,200],[0,0],[2400,3600]]){
      const before=calls, scrollBefore=scrollCalls;on.viewport.scrollTop=top;on.viewport.scrollLeft=left;await settle();verify(on);
      check(scrollCalls-scrollBefore===1 && calls-before<=2,`one input render plus optional row overscan restore: ${calls-before}/${scrollCalls-scrollBefore}`);
    }
    // Compare suppression including dependencies outside the rendered window.
    off.viewport.scrollTop=on.viewport.scrollTop;off.viewport.scrollLeft=on.viewport.scrollLeft;await settle();
    for(const c of on.wrapper.querySelectorAll('.hgx__cell')){
      const r=Number(c.parentElement.dataset.rowIndex),col=Number(c.dataset.columnIndex),other=cell(off,r,col);
      check(c.textContent===other.textContent,'same suppression content');
      check(c.classList.contains('hgx__cell--suppressed')===other.classList.contains('hgx__cell--suppressed'),'same suppression class');
      check(c.style.borderBottomStyle===other.style.borderBottomStyle,'same suppression border');
    }
    on.grid.setHorizontalScrollPosition(0);on.store.setValue(100,'c90','updated outside window');await settle();
    check(!cell(on,100,90),'value update does not materialize offscreen cell');
    on.grid.ensureColumnVisible(90);check(cell(on,100,90)?.textContent==='updated outside window','latest Store value on reveal');
    // Keyboard callback observes the revealed cell, including End/Home/modifiers.
    on.grid.ensureCellVisible(0,0);on.grid.setHorizontalScrollPosition(0);on.grid.selectCell(0,12);
    on.grid.on('cellSelectionChange',e=>{if(e.originalEvent instanceof KeyboardEvent)check(e.element && e.element.isConnected,'keyboard callback follows render');});
    on.root.focus({preventScroll:true});
    for(const [key,ctrlKey] of [['End',false],['Home',false],['ArrowRight',true],['ArrowLeft',true],['End',true],['Home',true]]){
      on.root.dispatchEvent(new KeyboardEvent('keydown',{key,ctrlKey,bubbles:true,cancelable:true}));verify(on);
    }
    for(const action of [()=>on.grid.setColumnWidth(15,0),()=>on.grid.setColumnWidth(15,180),()=>on.grid.updateColumnDefinition(16,{width:130}),()=>on.grid.setColumnWidth(99,140)]){
      action();verify(on);
    }
    on.wrapper.style.width='600px';await settle();verify(on);
    on.wrapper.style.width='1200px';await settle();verify(on);
    // Full Header DOM remains a resize/reorder target beyond the Body range.
    on.grid.setHorizontalScrollPosition(0);
    const resizing=on.wrapper.querySelector('.hgx__header-cell[data-column-start="90"] .hgx__column-resizer');
    check(resizing,'offscreen Header resize handle');
    const resizeCol=Number(resizing.dataset.resizeColumnIndex),beforeWidth=on.grid.getColumnDefinition(resizeCol).width;
    resizing.dispatchEvent(new PointerEvent('pointerdown',{button:0,clientX:100,bubbles:true}));
    document.dispatchEvent(new PointerEvent('pointermove',{clientX:140,bubbles:true}));
    document.dispatchEvent(new PointerEvent('pointerup',{clientX:140,bubbles:true}));
    check(on.grid.getColumnDefinition(resizeCol).width===beforeWidth+40,'pointer resize commits');verify(on);
    const source=on.wrapper.querySelector('.hgx__header-cell[data-header-row-index="0"][data-column-start="15"]');
    const target=on.wrapper.querySelector('.hgx__header-cell[data-header-row-index="0"][data-column-start="50"]');
    const moved=on.grid.getColumnDefinition(15).bind,rect=target.getBoundingClientRect(),transfer=new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:transfer}));
    target.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:transfer,clientX:rect.right-1}));
    target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer,clientX:rect.right-1}));
    check(on.grid.getColumnDefinition(15).bind!==moved,'Header reorder commits');verify(on);
    // Drag through two visible cells at the overscan edge (no pointer capture).
    on.grid.setHorizontalScrollPosition(3600);on.grid.ensureCellVisible(0,0);
    const rows=verify(on),first=[...rows[0].children].find(c=>c.getBoundingClientRect().left>on.viewport.getBoundingClientRect().left+200);
    const last=first.nextElementSibling;check(first&&last,'drag cells');
    first.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}));
    last.dispatchEvent(new PointerEvent('pointerover',{button:0,buttons:1,bubbles:true}));
    document.dispatchEvent(new PointerEvent('pointerup',{button:0,bubbles:true}));
    check(on.grid.getSelectedCells().length>=2,'Body range drag');
    on.grid.selectRange(0,1,0,99);check(on.grid.getSelectedCells().length===200,'full Store-based range');
    on.root.dispatchEvent(new KeyboardEvent('keydown',{key:'a',ctrlKey:true,bubbles:true,cancelable:true}));
    check(on.grid.getSelectedCells().length===100000,'select all independent of DOM');
    for(const f of fixtures){f.grid.destroy();check(!f.wrapper.children.length,'destroy removes owned DOM');f.wrapper.remove();}
    await settle();return {pass:true,fixtures:4,coverage:'Body bounds, full Header, fixed alignment, native diagonal, suppress, API/keyboard/ARIA, latest values, mutations, drag, range/all, independence/destroy'};
  });
  assert.deepEqual(errors,[]);console.log(JSON.stringify(result));
} finally {await browser?.close();await server.close();}
