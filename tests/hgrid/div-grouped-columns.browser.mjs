import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server=await createServer({configFile:false,root:fileURLToPath(new URL('../../',import.meta.url)),logLevel:'error',
  optimizeDeps:{noDiscovery:true,entries:[]},server:{host:'127.0.0.1',port:0,watch:null}});
let browser;
try {
  await server.listen();browser=await chromium.launch({headless:true,channel:process.env.HGRID_BROWSER_CHANNEL??'msedge'});
  const page=await browser.newPage({viewport:{width:1200,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__div_groups',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"></body></html>'}));
  await page.goto(`${base}/__div_groups`);await page.addStyleTag({url:`${base}/src/HGridX.css`});
  await page.evaluate(async()=>{
    const {HGridX,HGridXStore}=await import('/src/index.ts');
    const check=(v,m)=>{if(!v)throw Error(m);},near=(a,b,m)=>check(Math.abs(a-b)<0.15,`${m}: ${a} vs ${b}`);
    const settle=async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);};
    const heights=[25,31,37],fixtures=[];
    const columns=[{bind:'id',text:'ID',width:80,fixed:true},
      {bind:'given',text:['Identity','Name','Given'],width:110},
      {bind:'family',text:['Identity','Name','Family'],width:130},
      {bind:'flag',text:'Flag',width:70,displayType:{type:'numberFormat',format:'#,###.##'}},
      {bind:'current',text:['Numbers','Value','Current'],width:150},
      {bind:'previous',text:['Numbers','Value','Previous'],width:160},
      {bind:'tail',text:'Tail',width:90},
      {bind:'active',text:['Misc','State','Active'],width:140,noDrag:true}];
    for(const fixedIndex of [0,2,1]){
      const wrapper=document.createElement('div');wrapper.style.cssText='width:520px;height:290px;margin-top:0.37px';document.body.append(wrapper);
      const defs=columns.map((c,i)=>({...c,fixed:i===fixedIndex}));
      if(fixedIndex===1){
        defs[0].text=['Identity','Identity','ID'];
        defs[1].text=['Identity','Identity','Given'];
        defs[2].text=['Identity','Identity','Family']; // both spans cross the fixed boundary
      }
      const store=new HGridXStore(Array.from({length:1000},(_,id)=>Object.fromEntries(defs.map(c=>[c.bind,c.bind==='id'?id:c.bind==='flag'?1234.5:`${c.bind}:${id}`]))));
      const grid=new HGridX(defs,store,{headerHeight:heights,rowHeight:24,columnDraggable:true,showFixedHeaderIndicator:false});
      grid.mount(wrapper);const fixture={wrapper,grid,store,viewport:wrapper.querySelector('.hgx__viewport'),events:[]};
      grid.on('columnResize',e=>fixture.events.push(e));fixtures.push(fixture);
    }
    const definitions=f=>Array.from({length:f.grid.getColumnCount()},(_,i)=>f.grid.getColumnDefinition(i));
    const verify=f=>{
      const defs=definitions(f),offsets=[];let total=0,fixed=-1;
      defs.forEach((c,i)=>{offsets.push(total);total+=c.width;if(c.fixed)fixed=i;});
      const fixedWidth=fixed<0?0:offsets[fixed]+defs[fixed].width,visible=defs.map((c,i)=>c.width>0?i:-1).filter(i=>i>=0);
      const view=f.viewport.getBoundingClientRect(),x=view.left+f.viewport.clientLeft,y=view.top+f.viewport.clientTop;
      const rowTops=[0,heights[0],heights[0]+heights[1]],header=f.wrapper.querySelector('.hgx__head');
      const expectedX=(start,end,width)=>start<=fixed?x+(end<=fixed?offsets[start]:Math.max(offsets[start]-f.viewport.scrollLeft,fixedWidth-width)):x+offsets[start]-f.viewport.scrollLeft;
      const headers=[...header.querySelectorAll('.hgx__header-cell')];
      for(const cell of headers){
        const start=Number(cell.dataset.columnStart),end=Number(cell.dataset.columnEnd),row=Number(cell.dataset.headerRowIndex),span=Number(cell.getAttribute('aria-rowspan'));
        const width=defs.slice(start,end+1).reduce((n,c)=>n+c.width,0),r=cell.getBoundingClientRect();
        near(r.width,width,'group width');near(r.height,heights.slice(row,row+span).reduce((a,b)=>a+b,0),'span height');
        near(r.left,expectedX(start,end,width),`Header x ${cell.dataset.headerText} row ${row}`);near(r.top,y+rowTops[row],`Header y ${cell.dataset.headerText}`);
        check(!('colSpan'in cell)&&!('rowSpan'in cell),'native span property');
      }
      near(header.getBoundingClientRect().height,93+(f.grid.isHeaderOptionOpen()?28:0),'Header height');
      const filters=[...header.querySelectorAll('.hgx__filter-cell')];
      check(filters.length===(f.grid.isHeaderOptionOpen()?visible.length:0),'filter count');
      filters.forEach((cell,j)=>{const i=visible[j],r=cell.getBoundingClientRect();near(r.width,defs[i].width,'filter width');near(r.left,expectedX(i,i,defs[i].width),'filter x');near(r.top,y+93,'filter y');});
      const bodyRows=[...f.wrapper.querySelectorAll('.hgx__data-row')];
      check(bodyRows.length>0&&bodyRows.length<50,'bounded virtual rows');
      let previous;
      for(const row of bodyRows){
        const index=Number(row.dataset.rowIndex),rect=row.getBoundingClientRect();
        near(rect.height,24,'Body row height');
        if(previous){check(index===previous.index+1,'row order');near(rect.top,previous.bottom,'row gap');}
        previous={index,bottom:rect.bottom};
        if(!f.grid.columnVirtualScroll)check(row.children.length===visible.length,'Body columns');
        const rendered=new Set([...row.children].map(cell=>Number(cell.dataset.columnIndex)));
        for(const i of visible){
          const left=expectedX(i,i,defs[i].width);
          if(i<=fixed || left+defs[i].width>x+fixedWidth && left<x+f.viewport.clientWidth)check(rendered.has(i),'visible Body column coverage');
        }
        const rowIndex = Number(row.dataset.rowIndex);
        for (const cell of row.children) {
          const i = Number(cell.dataset.columnIndex);
          const r = cell.getBoundingClientRect();
          check(visible.includes(i), 'logical visible column');
          near(r.width, defs[i].width, 'Body width');
          near(r.left, expectedX(i, i, defs[i].width), 'Body x');
          check(cell.textContent === f.grid.getDisplayValue(rowIndex, i), 'Body value/order');
        }
      }
      check(bodyRows[0].getBoundingClientRect().top<=y+header.getBoundingClientRect().height+0.15&&previous.bottom>=y+f.viewport.clientHeight-0.15,'virtual viewport coverage');
      return {visible,headers,fixedWidth};
    };
    await settle();fixtures.forEach(verify);
    const first=fixtures[0];for(const label of ['ID','Flag','Tail'])check(first.wrapper.querySelector(`[data-header-text="${label}"]`).getAttribute('aria-rowspan')==='3',`expected ${label} span`);
    const crossing=fixtures[2].wrapper.querySelector('[data-header-row-index="0"][data-header-text="Identity"]');
    check(crossing.getAttribute('aria-colspan')==='3'&&crossing.getAttribute('aria-rowspan')==='2','expected rectangular group span');
    window.divGroups={fixtures,verify,definitions,check,near,settle};
  });
  await page.evaluate(async()=>{
    const {fixtures,verify,settle,check}=window.divGroups;
    for(const f of fixtures){
      for(const left of [0,73,250,9999]){f.viewport.scrollLeft=left;f.viewport.scrollTop=1440;await settle();verify(f);}
      const r=f.viewport.getBoundingClientRect();
      const hit=document.elementFromPoint(r.left+20,r.top+70)?.closest('.hgx__header-cell');
      if(f===fixtures[0]||f===fixtures[1])check(hit?.dataset.headerText==='ID','fixed rowspan hit target');
      else check(document.elementFromPoint(r.left+20,r.top+40)?.closest('.hgx__header-cell')?.dataset.headerText==='Identity','crossing rectangular span hit target');
      f.viewport.scrollLeft=0;f.viewport.scrollTop=0;await settle();verify(f);
      f.grid.closeHeaderOption();await settle();verify(f);f.grid.openHeaderOption();await settle();verify(f);
    }
    fixtures[0].grid.setColumnWidth(2,155);await settle();verify(fixtures[0]);
    check(fixtures[1].grid.getColumnDefinition(2).width===130,'other Grid resized');
  });
  async function resize(selector,delta,reopen=false){
    const handle=page.locator('.hgx').first().locator(selector).first(),box=await handle.boundingBox();assert.ok(box,selector);
    const y=box.y+box.height/2;
    // Reopen intentionally wins the overlap after hiding a neighboring column.
    // Pick an exposed point of the requested handle; boundary coverage is tested separately.
    const x=await handle.evaluate((element,{box,y})=>{
      for(let x=box.x+0.25;x<box.x+box.width;x+=0.25)if(element.contains(document.elementFromPoint(x,y)))return x;
      return null;
    },{box,y});
    assert.notEqual(x,null,`covered handle: ${selector}`);
    await page.evaluate(()=>{const f=window.divGroups.fixtures[0];f.events.length=0;window.divGroups.beforeWidths=window.divGroups.definitions(f).map(c=>c.width);});
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+delta,y,{steps:4});
    await page.evaluate(()=>{const {fixtures,definitions,check,beforeWidths}=window.divGroups,f=fixtures[0];check(JSON.stringify(definitions(f).map(c=>c.width))===JSON.stringify(beforeWidths),'width changed during pointermove');check(f.events.length===0,'early resize callback');check(f.wrapper.querySelector('.hgx__resize-guide').style.display!=='none','missing guide');});
    await page.mouse.up();
    await page.evaluate(async()=>{const {fixtures,verify,settle,check}=window.divGroups;await settle();verify(fixtures[0]);check(fixtures[0].events.length===1,'resize callback count');});
  }
  await resize('.hgx__header-row:first-child [data-header-text="Identity"] .hgx__column-resizer',27);
  await page.evaluate(async()=>{
    const {fixtures,verify,settle,check}=window.divGroups,f=fixtures[0];check(f.grid.getColumnDefinition(2).width===182,'group resize last leaf');check(f.grid.getColumnDefinition(1).width===110,'group resize changed first leaf');
    f.grid.setColumnWidth(2,0);await settle();verify(f);
  });
  await resize('.hgx__header-row:first-child [data-header-text="Flag"] .hgx__column-reopen',13,true);
  await page.evaluate(async()=>{
    const {fixtures,verify,settle,check}=window.divGroups,f=fixtures[0];check(f.grid.getColumnDefinition(1).width===110&&f.grid.getColumnDefinition(2).width===13,'hidden boundary prioritizes reopen');
    f.grid.setColumnWidth(2,0);
    f.grid.setColumnWidth(1,0);await settle();verify(f);check(!f.wrapper.querySelector('[data-header-text="Identity"]'),'fully hidden group');
  });
  await resize('.hgx__header-row:first-child [data-header-text="Flag"] .hgx__column-reopen',45,true);
  await page.evaluate(()=>{const {fixtures,check,near}=window.divGroups;near(fixtures[0].grid.getColumnDefinition(2).width,45,'reopen delta of last hidden');check(fixtures[0].grid.getColumnDefinition(1).width===0,'reopen last hidden first');});
  await resize('.hgx__header-row:first-child [data-header-text="Identity"] .hgx__column-reopen',55,true);
  await page.evaluate(async()=>{
    const {fixtures,verify,settle,check,near}=window.divGroups,f=fixtures[0];near(f.grid.getColumnDefinition(1).width,55,'reopen delta');
    f.grid.setColumnWidth(1,110);f.grid.setColumnWidth(2,130);await settle();verify(f);
    const order=()=>Array.from({length:8},(_,i)=>f.grid.getColumnBind(i));
    const drag=(source,target,right)=>{
      const transfer=new DataTransfer(),rect=target.getBoundingClientRect(),x=rect.left+rect.width*(right?0.8:0.2);
      const child=document.createElement('span');target.append(child);
      source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:transfer}));
      child.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:transfer,clientX:x}));
      child.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer,clientX:x}));
      source.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:transfer}));child.remove();
    };
    const header=(text,row=0)=>f.wrapper.querySelector(`[data-header-row-index="${row}"][data-header-text="${text}"]`);
    let original=JSON.stringify(order());
    check(!header('ID').draggable&&!header('Misc').draggable,'fixed/noDrag source');
    for(const source of ['ID','Misc']){drag(header(source),header('Identity'),true);await settle();check(JSON.stringify(order())===original,'invalid source moved');verify(f);}
    drag(header('Numbers'),header('ID'),false);await settle();check(JSON.stringify(order())===original,'crossed fixed prefix');verify(f);
    drag(header('Identity'),header('Given',2),true);await settle();check(JSON.stringify(order())===original,'self interior drop');verify(f);
    window.divGroups.drag=drag;
  });
  const root=page.locator('.hgx').first();
  await root.locator('.hgx__header-row').first().locator('[data-header-text="Identity"]').dragTo(
    root.locator('.hgx__header-row').first().locator('[data-header-text="Flag"]'),{targetPosition:{x:65,y:12}});
  await page.evaluate(async()=>{
    const {fixtures,verify,settle,check,drag}=window.divGroups,f=fixtures[0];await settle();verify(f);
    check(Array.from({length:8},(_,i)=>f.grid.getColumnBind(i)).join(',')==='id,flag,given,family,current,previous,tail,active','native group drag order');
    const source=f.wrapper.querySelector('[data-header-row-index="0"][data-header-text="Numbers"]');
    const target=f.wrapper.querySelector('[data-header-row-index="2"][data-header-text="Family"]');
    drag(source,target,false);await settle();verify(f);
    check(Array.from({length:8},(_,i)=>f.grid.getColumnBind(i)).join(',')==='id,flag,given,current,previous,family,tail,active','lower-row target group order');
    const flagIndex = f.grid.getColumnIndex('flag');
    check(flagIndex === 1, 'getColumnIndex after Header drag');
    const flagCell = f.wrapper.querySelector('.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="1"]');
    check(flagCell?.textContent === '1,234.50' && f.grid.getDisplayValue(0, flagIndex) === flagCell.textContent,
      'getDisplayValue matches the formatted cell after Header drag');
    check(!f.wrapper.querySelector('.hgx__header-cell--dragging,.hgx__header-cell--drop-left,.hgx__header-cell--drop-right'),'stale drag shading');
    f.viewport.scrollLeft=9999;f.viewport.scrollTop=24000;await settle();verify(f);f.grid.redrawAll();await settle();verify(f);
    const fixed=fixtures[1];fixed.grid.setColumnWidth(0,0);await settle();verify(fixed);fixed.grid.setColumnWidth(0,99);await settle();verify(fixed);
    fixed.wrapper.style.display='none';fixed.grid.setColumnWidth(1,145);fixed.wrapper.style.display='';await settle();verify(fixed);
    const narrow=fixtures[2];narrow.viewport.scrollLeft=0;narrow.viewport.scrollTop=0;
    for(const width of [0.5,1,5,12,16,17]){
      narrow.grid.setColumnWidth(1,width);await settle();verify(narrow);
      const neighbor=narrow.wrapper.querySelectorAll('.hgx__filter-cell')[2],r=neighbor.getBoundingClientRect();
      const hit=document.elementFromPoint(r.left+3,r.top+r.height/2)?.closest('.hgx__filter-cell');
      check(hit===neighbor,'narrow filter input escaped into neighboring column');
      const leaf=narrow.wrapper.querySelector('[data-header-row-index="2"][data-column-start="2"]'),leafRect=leaf.getBoundingClientRect();
      const target=document.elementFromPoint(leafRect.left+3,leafRect.top+leafRect.height/2);
      check(target?.closest('.hgx__header-cell')===leaf,`narrow fixed Header text covered neighboring target: width ${width}, leaf ${leafRect.left}, hit ${target?.outerHTML}, rect ${JSON.stringify(target?.getBoundingClientRect())}, parent ${target?.parentElement?.outerHTML}`);
    }
    f.grid.setColumnWidth(6, 0);
    const saved = JSON.parse(JSON.stringify(f.grid.getColumnState()));
    const grouped = fixtures[1];
    grouped.grid.applyColumnState(saved);
    await settle();
    verify(grouped);
    check(JSON.stringify(grouped.grid.getColumnState()) === JSON.stringify(saved), 'grouped layout JSON restoration');

    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const host = document.createElement('div');
    host.style.cssText = 'width:520px;height:290px';
    document.body.append(host);
    const originalColumns = [...saved].sort((a, b) => a.index - b.index).map(({bind}) => ({bind, width: 100}));
    const restored = new HGridX(originalColumns, new HGridXStore([{id: 1}]));
    restored.mount(host);
    restored.applyColumnState(saved);
    await settle();
    check(JSON.stringify(restored.getColumnState()) === JSON.stringify(saved), 'layout JSON restoration');
    check(!host.querySelector('.hgx__cell[data-column-index="6"]'), 'restored hidden column rendered');
    restored.destroy();

    const partial = new HGridX([
      {bind: 'a', fixed: true, editType: 'text'}, {bind: 'b'}, {bind: 'c'}, {bind: 'd'}
    ], new HGridXStore([{a: 'original', b: 2, c: 3, d: 4}]));
    partial.mount(host);
    await settle();
    const before = JSON.stringify(partial.getColumnState());
    partial.applyColumnState([{index: 4, bind: 'd', width: 100, fixed: true}]);
    check(JSON.stringify(partial.getColumnState()) === before, 'out-of-range layout entry ignored');
    check(partial.startEdit(0, 0) && partial.isEditing(), 'editing started before layout restoration');
    partial.applyColumnState([{index: 2, bind: 'c', width: 100, fixed: false}]);
    check(!partial.isEditing() && partial.getDisplayValue(0, 1) === 'original', 'layout restoration cancels editing');
    const state = partial.getColumnState();
    check(state.map(({bind}) => bind).join(',') === 'c,a,b,d' && state.every(({fixed}) => !fixed),
      'partial layout clears the omitted fixed column');
    partial.destroy();
    host.remove();
    for(const fixture of fixtures){fixture.grid.destroy();check(fixture.wrapper.children.length===0,'destroy cleanup');}
  });
  await page.evaluate(async () => {
    const {HGridX, HGridXStore} = await import('/src/index.ts');
    const host = document.createElement('div');
    host.style.cssText = 'width: 400px; height: 180px';
    document.body.append(host);
    const store = new HGridXStore([{checked: false, a: 'A', b: 'B'}]);
    const grid = new HGridX([
      {bind: 'checked', text: 'Selected', width: 80, align: 'center', displayType: 'checkbox'},
      {bind: 'a', text: ['Group', 'Shared'], width: 100},
      {bind: 'b', text: ['Group', 'Shared'], width: 100}
    ], store, {columnDraggable: true, headerHeight: [24, 32]});
    if (grid.getHeaderContentElement(0) !== null) throw Error('Header content exists before mount');
    const events = {click: 0, doubleClick: 0, nativeDrag: 0};
    grid.on('headerClick', () => { events.click++; });
    grid.on('headerDblClick', () => { events.doubleClick++; });
    host.addEventListener('dragstart', () => { events.nativeDrag++; });
    grid.on('headerRender', () => {
      const content = grid.getHeaderContentElement(grid.getColumnIndex('checked'));
      if (!content) return;
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('aria-label', 'Select test row');
      checkbox.checked = store.getValue(0, 'checked');
      checkbox.addEventListener('change', () => store.setValue(0, 'checked', checkbox.checked));
      content.replaceChildren(checkbox);
    });
    grid.mount(host);
    window.headerCheckboxFixture = {grid, store, host, events, initialContent: grid.getHeaderContentElement(0)};
  });

  const headerCheckbox = page.getByRole('checkbox', {name: 'Select test row'});
  const bodyCheckbox = page.locator('.hgx__cell[data-column-index="0"] input[type="checkbox"]');
  const headerBox = await headerCheckbox.boundingBox();
  const bodyBox = await bodyCheckbox.boundingBox();
  assert.ok(headerBox && bodyBox);
  assert.equal(headerBox.width, bodyBox.width);
  assert.equal(headerBox.height, bodyBox.height);
  const centerX = ({x, width}) => x + width / 2;
  assert.ok(Math.abs(centerX(headerBox) - centerX(bodyBox)) <= 0.5);
  const headerCell = page.locator('.hgx__header-cell[data-column-start="0"]');
  const headerCellBox = await headerCell.boundingBox();
  assert.ok(headerCellBox);
  assert.ok(Math.abs(headerBox.y + headerBox.height / 2 - headerCellBox.y - headerCellBox.height / 2) <= 0.5);
  assert.equal(await headerCell.locator('.hgx__column-resizer').count(), 1);

  await headerCheckbox.click();
  await page.waitForFunction(() => document.querySelector('.hgx__cell input[type="checkbox"]').checked);
  await headerCheckbox.press('Space');
  await page.waitForFunction(() => !document.querySelector('.hgx__cell input[type="checkbox"]').checked);
  await headerCheckbox.dblclick();
  await page.mouse.move(centerX(headerBox), headerBox.y + headerBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(centerX(headerBox) + 120, headerBox.y + headerBox.height / 2, {steps: 8});
  await page.mouse.up();

  const state = await page.evaluate(() => {
    const {grid, store, host, events, initialContent} = window.headerCheckboxFixture;
    const shared = grid.getHeaderContentElement(1);
    const merged = shared === grid.getHeaderContentElement(2) && shared?.textContent === 'Shared';
    const invalid = [-1, 0.5, 3].every(index => grid.getHeaderContentElement(index) === null);
    const columnStayed = grid.getColumnIndex('checked') === 0;
    store.setValue(0, 'checked', true);
    grid.setColumnWidth(0, 110);
    const resizedContent = grid.getHeaderContentElement(0);
    const rebuilt = resizedContent !== initialContent && !initialContent.isConnected && resizedContent.firstElementChild.checked;
    grid.setColumnWidth(0, 0);
    const hidden = grid.getHeaderContentElement(0) === null;
    grid.setColumnWidth(0, 80);
    const shown = grid.getHeaderContentElement(0).firstElementChild.checked;
    grid.destroy();
    const destroyed = grid.getHeaderContentElement(0) === null;
    host.remove();
    return {merged, invalid, columnStayed, rebuilt, hidden, shown, destroyed, ...events};
  });
  assert.deepEqual(state, {merged: true, invalid: true, columnStayed: true, rebuilt: true, hidden: true, shown: true,
    destroyed: true, click: 0, doubleClick: 0, nativeDrag: 0});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({pass:true,threeLevelSpans:true,unequalHeaderHeights:true,fixedAndCrossingGroups:true,scrollHitTargets:true,groupResize:true,hiddenReopen:true,nativeAndDelegatedGroupDrag:true,fixedNoDragAndSelfGuards:true,filterHiddenAndDestroy:true,pageErrors:0}));
} finally {await browser?.close();await server.close();}
