import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
const server = await createServer({configFile:false,root:fileURLToPath(new URL('../../',import.meta.url)),logLevel:'error',
  optimizeDeps:{noDiscovery:true,entries:[]},server:{host:'127.0.0.1',port:5199,strictPort:false,watch:null}});
let browser;
try {
 await server.listen(); browser=await chromium.launch({headless:true,channel:process.env.HGRID_BROWSER_CHANNEL??'msedge'});
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const base=`http://127.0.0.1:${server.httpServer.address().port}`;
 await page.route('**/__b1_attributes',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
 await page.goto(`${base}/__b1_attributes`);await page.addStyleTag({url:`${base}/src/HGridX.css`});
 const initial=await page.evaluate(async()=>{
  const {HGridX,HGridXStore}=await import('/src/index.ts');
  const check=(value,message)=>{if(!value)throw Error(message);};
  const settle=async()=>{for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);};
  const store=new HGridXStore(Array.from({length:1000},(_,id)=>({id})));
  const fixtures=Array.from({length:2},(_,i)=>{
   const wrapper=document.createElement('div');wrapper.id=`b1-grid-${i}`;wrapper.style.cssText='width:400px;height:300px';document.body.append(wrapper);
   const grid=new HGridX([{bind:'id'},{bind:'id',width:0},{bind:'id'}],store,{overscanRows:0});grid.mount(wrapper);
   return {wrapper,grid,root:wrapper.querySelector('.hgx'),viewport:wrapper.querySelector('.hgx__viewport')};
  });
  const verify=f=>{
   const ids=[...f.wrapper.querySelectorAll('.hgx__cell[id]')],ref=f.root.getAttribute('aria-activedescendant');
   check(ids.length<=1,'more than one cell ID');
   check(ids.length?!!ref&&ids[0].id===ref&&document.getElementById(ref)===ids[0]&&ids[0].classList.contains('hgx__cell--active'):ref===null,'invalid active descendant');
   for(const row of f.wrapper.querySelectorAll('.hgx__data-row')){
    check(row.getAttribute('aria-rowindex')===String(Number(row.dataset.rowIndex)+1),'TR row index');
    for(const cell of row.children)check(!cell.hasAttribute('aria-rowindex')&&cell.getAttribute('role')==='gridcell'&&cell.hasAttribute('aria-colindex')&&cell.hasAttribute('aria-selected'),'cell ARIA');
   }
   return ref;
  };
  await settle();fixtures.forEach(verify);
  const f=fixtures[0];let cellIds=0,cellRowIndices=0,rows=0;
  const observer=new MutationObserver(records=>{for(const r of records){if(r.target.matches('.hgx__cell')){if(r.attributeName==='id')cellIds++;else cellRowIndices++;}else if(r.target.matches('.hgx__data-row'))rows++;}});
  observer.observe(f.root,{subtree:true,attributes:true,attributeFilter:['id','aria-rowindex']});
  f.viewport.scrollTop=2400;await settle();observer.disconnect();verify(f);
  check(rows>0&&cellIds===0&&cellRowIndices===0,'unexpected per-cell attribute writes');
  f.grid.selectCell(100,2);f.root.focus({preventScroll:true});fixtures[1].grid.selectCell(0,0);
  const firstId=verify(f),secondId=verify(fixtures[1]);check(firstId!==secondId,'cross-grid duplicate ID');
  window.b1Attributes={fixtures,store,verify,check,settle,firstId,secondId};
  return {inactiveCellIdWrites:cellIds,inactiveCellRowIndexWrites:cellRowIndices,rowWrites:rows};
 });
 await page.keyboard.press('ArrowDown');
 await page.evaluate(async()=>{
  const s=window.b1Attributes,{fixtures,verify,check,settle}=s,f=fixtures[0];
  check(JSON.stringify(f.grid.getSelectedCells())==='[[101,2]]','keyboard selection');check(document.activeElement===f.root,'root focus');
  const id=verify(f);check(id!==s.firstId,'keyboard ID unchanged');s.activeId=id;
  const old=document.getElementById(id);f.grid.redrawBody();check(old.id==='','detached forced ID');check(verify(f)===id,'redraw ID stability');
  const recycled=document.getElementById(id);f.viewport.scrollTop=4800;await settle();check(recycled.id===''&&verify(f)===null,'recycled stale ID');
  f.viewport.scrollTop=2400;await settle();check(verify(f)===id,'virtual ID restore');check(verify(fixtures[1])===s.secondId,'other Grid changed');
  f.wrapper.style.display='none';f.grid.redrawBody();check(verify(f)===null,'hidden ID cleanup');
  f.wrapper.style.display='';f.grid.redrawBody();check(verify(f)===id,'hidden restore');f.root.focus({preventScroll:true});
 });
 const cdp=await page.context().newCDPSession(page);await cdp.send('Accessibility.enable');
 const ax=await cdp.send('Accessibility.getFullAXTree');
 const axProof=await page.evaluate(()=>({id:window.b1Attributes.activeId}));
 const active=ax.nodes.find(n=>n.role?.value==='gridcell'&&n.properties?.some(p=>p.name==='selected'&&p.value?.value===true)&&n.name?.value==='101');
 assert.ok(active,'active gridcell missing from accessibility tree');
 const owner=ax.nodes.find(n=>n.role?.value==='grid'&&n.properties?.some(p=>p.name==='activedescendant'&&p.value?.relatedNodes?.some(r=>r.backendDOMNodeId===active.backendDOMNodeId)));
 assert.ok(owner,'AX active descendant does not own active gridcell');
 await cdp.detach();
 await page.evaluate(async()=>{
  const {fixtures,store,verify,check,settle}=window.b1Attributes,f=fixtures[0];
  const old=document.getElementById(f.root.getAttribute('aria-activedescendant'));
  store.loadData([{id:9}]);await settle();fixtures.forEach(verify);check(old.id==='','load stale ID');
  fixtures.forEach(f=>f.grid.selectCell(0,0));const second=verify(fixtures[1]);
  const root=f.root,cell=document.getElementById(root.getAttribute('aria-activedescendant'));
  f.grid.destroy();check(!root.hasAttribute('aria-activedescendant')&&cell.id===''&&f.grid.activeDescendantCell===null,'destroy cleanup');
  check(verify(fixtures[1])===second,'destroy isolation');fixtures[1].grid.destroy();
 });
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:browser.version(),...initial,activeOnlyIds:true,rowAria:true,keyboardRootFocus:true,coordinateIdRestore:true,recycleHiddenLoadDestroy:true,multipleGrids:true,accessibilityTree:{role:active.role.value,name:active.name.value,ownedActiveDescendant:true},pageErrors:errors}));
} finally {await browser?.close();await server.close();}
