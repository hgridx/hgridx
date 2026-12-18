import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server=await createServer({configFile:false,root:fileURLToPath(new URL('../../',import.meta.url)),logLevel:'error',
  optimizeDeps:{noDiscovery:true,entries:[]},server:{host:'127.0.0.1',port:0,watch:null}});
let browser;
try {
  await server.listen();browser=await chromium.launch({headless:true,channel:process.env.HGRID_BROWSER_CHANNEL??'msedge'});
  const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route('**/__div_display',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"></body></html>'}));
  await page.goto(`${base}/__div_display`);await page.addStyleTag({url:`${base}/src/HGridX.css`});
  await page.evaluate(async()=>{
    const {HGridX,HGridXStore}=await import('/src/index.ts');
    const check=(v,m)=>{if(!v)throw Error(m);},settle=async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);};
    const amounts=[1.005,-1.235,9.999,1e21,1e-7,null,'bad',Infinity,-0.004,'1234567.5'];
    const numbers=[1234.5,'1200',null,'','abc','12x',0],masks=['ABCDE','1',0,false,null,'1234'];
    const flags=[true,false,0,1,'false','',null],tones=['red','','not-a-color',undefined];
    const rows=Array.from({length:1000},(_,id)=>({id,a:`G${Math.floor(id/8)}`,b:`S${Math.floor(id/4)%2}`,flag:flags[id%flags.length],n:numbers[id%numbers.length],amount:amounts[id%amounts.length],mask:masks[id%masks.length],hidden:`key-${id}`,tone:tones[id%4],signal:0}));
    const original=rows.map(r=>({...r})),store=new HGridXStore(rows,{id:'number'}),audit=[];
    let reader;
    const color = p => {
      reader ??= p.store;
      audit.push({valid: p.store === reader && p.store !== store && typeof p.store.setValue === 'undefined' &&
        p.col === 0 && p.bind === 'id' && Number.isInteger(p.row) && p.row >= 0 && p.row < p.store.getRowCount(), row: p.row});
      return p.store.getValue(p.row, 'tone');
    };
    const bg=(p,odd)=>p.store.getValue(999,'signal')?(odd?'pink':'yellow'):null;
    const columns=[{bind:'id',text:'ID',width:80,fixed:true,color,backgroundColor: p => bg(p, p.row % 2 !== 0)},
      {bind:'a',text:['Hierarchy','Group'],width:115,suppress:1},
      {bind:'b',text:['Hierarchy','Sub'],width:115,suppress:2},
      {bind:'flag',text:['Value','Flag'],width:80,align:'center',displayType:'checkbox',suppress:1},
      {bind:'n',text:['Value','Number'],width:140,displayType:'number'},
      {bind:'amount',text:['Value','Amount'],width:260,displayType:{type:'numberFormat',format:'#,###.##'}},
      {bind:'mask',text:['Value','Mask'],width:100,displayType:{type:'stringFormat',format:'@@-@@'}},
      {bind:'hidden',text:'Hidden',width:0,suppress:1}];
    const wrapper=document.createElement('div');wrapper.style.cssText='width:900px;height:320px;margin-top:0.37px';document.body.append(wrapper);
    const grid=new HGridX(columns,store,{rowHeight:24,overscanRows:2,headerHeight:[27,35]});grid.mount(wrapper);
    const viewport=wrapper.querySelector('.hgx__viewport');
    const money=new Map([['1.005','1.01'],['-1.235','-1.24'],['9.999','10.00'],['1e+21','1,000,000,000,000,000,000,000.00'],['1e-7','0.00'],['bad','bad'],['Infinity','Infinity'],['-0.004','0.00'],['1234567.5','1,234,567.50'],['-999.995','-1,000.00']]);
    const masked=new Map([['ABCDE','AB-CD'],['1','1_-__'],['1234','12-34']]);
    const definitions=()=>Array.from({length:grid.getColumnCount()},(_,i)=>grid.getColumnDefinition(i));
    const bodyRows=()=>[...wrapper.querySelectorAll('.hgx__data-row')];
    const expectedText=(value,type)=>{
      if(type==='number'){return value==null||value===''||!Number.isFinite(Number(value))||typeof value==='boolean'?'':Number(value).toLocaleString();}
      if(type==='numberFormat'){if(value==null||value==='')return '';check(money.has(String(value)),`unlisted money expectation ${value}`);return money.get(String(value));}
      if(type==='stringFormat'){if(!value)return '';check(masked.has(value),`unlisted mask expectation ${value}`);return masked.get(value);}
      return value==null?'':String(value);
    };
    const verify=()=>{
      const rendered=bodyRows(),defs=definitions(),first=Number(rendered[0]?.dataset.rowIndex),firstVisible=Math.floor(viewport.scrollTop/24),signal=store.getValue(999,'signal');
      check(!wrapper.querySelector('table,td,tr'),'native table remains');
      if(store.getRowCount()===0){check(!rendered.length&&wrapper.querySelector('.hgx__empty-cell'),'empty state');return;}
      check(rendered.length>0&&rendered.length<40,`bounded rendered rows: ${rendered.length}, count=${store.getRowCount()}, display=${getComputedStyle(wrapper).display}`);
      const flagIsKey=defs[3].displayType!=='checkbox'&&defs[3].suppress>0&&defs[3].width>0;
      const suppressed=(r,bind)=>{
        if(r===first||r===firstVisible||r===0)return false;
        const equal=key=>Object.is(store.getValue(r,key),store.getValue(r-1,key));
        if(bind==='flag')return flagIsKey&&equal('flag');
        return equal('a')&&(bind==='a'||equal('b')&&(!flagIsKey||equal('flag')));
      };
      for(const [index,row]of rendered.entries()){
        const r=Number(row.dataset.rowIndex);check(r===first+index,'row order');
        check(Math.abs(row.getBoundingClientRect().height-24)<0.15,'row height');
        check(row.children.length===defs.filter(c=>c.width>0).length,'visible column count');
        for(const cell of row.children){
          const c=Number(cell.dataset.columnIndex),def=defs[c],value=store.getValue(r,def.bind),type=typeof def.displayType==='string'?def.displayType:def.displayType?.type;
          const suppress=def.suppress>0&&type!=='checkbox'&&['a','b','flag'].includes(def.bind)&&suppressed(r,def.bind);
          check(cell.classList.contains('hgx__cell--suppressed')===suppress,`suppression ${r}:${def.bind}`);
          const border=['a','b','flag'].includes(def.bind)&&r<first+rendered.length-1&&suppressed(r+1,def.bind)?'none':'';
          check(cell.style.borderBottomStyle===border,`suppression border ${r}:${def.bind}`);
          if(type==='checkbox'){
            const input=cell.querySelector('input');check(input?.type==='checkbox'&&input.disabled&&input.checked===Boolean(value),`checkbox ${r}`);
            check(input.getAttribute('aria-label')==='Flag','checkbox label');
            const a=input.getBoundingClientRect(),b=cell.getBoundingClientRect();check(a.top>=b.top-0.15&&a.bottom<=b.bottom+0.15,'checkbox clipped vertically');
          }else check(!cell.querySelector('input')&&cell.textContent===expectedText(suppress?'':value,type),`text ${r}:${def.bind}: ${cell.textContent}`);
          if(def.bind==='id'){
            const tone=store.getValue(r,'tone');check(cell.style.color===(tone==='red'?'red':''),`color ${r}`);
            check(cell.style.backgroundColor===(signal?(r%2?'pink':'yellow'):''),`fixed/background ${r}`);
          }
        }
      }
      check(audit.every(x=>x.valid),'style callback params');
    };
    const snapshot=()=>bodyRows().map(row=>({row:row.dataset.rowIndex,cells:[...row.children].map(cell=>({col:cell.dataset.columnIndex,text:cell.textContent,checked:cell.querySelector('input')?.checked,disabled:cell.querySelector('input')?.disabled,classes:[...cell.classList].sort(),styles:Object.fromEntries([...cell.style].sort().map(k=>[k,cell.style.getPropertyValue(k)]))}))}));
    const readOnly=()=>({cud:JSON.stringify(store.getUpdatedDataObject()),rows:Array.from(store,r=>({...r}))});
    const unchanged=before=>{check(JSON.stringify(store.getUpdatedDataObject())===before.cud,'renderer changed CUD');const actual=[...store];check(actual.length===before.rows.length,'renderer changed count');before.rows.forEach((r,i)=>Object.keys(r).forEach(k=>check(Object.is(r[k],actual[i][k]),`renderer changed raw ${i}:${k}`)));};
    await settle();verify();check(original.every((r,i)=>Object.keys(r).every(k=>Object.is(r[k],store.getRowData(i)[k]))),'initial raw changed');check(Array.from({length:1000},(_,i)=>store.getRowType(i)).every(t=>t==='O'),'initial CUD');
    window.divDisplay={grid,store,wrapper,viewport,audit,verify,snapshot,readOnly,unchanged,settle,check,bodyRows};
  });
  await page.evaluate(async()=>{
    const s=window.divDisplay,{grid,store,viewport,verify,snapshot,readOnly,unchanged,settle,check,bodyRows}=s;
    const baseline=readOnly();grid.redrawBody();await settle();verify();unchanged(baseline);
    viewport.scrollTop=101*24;await settle();verify();const old=bodyRows();viewport.scrollTop=201*24;await settle();verify();check(bodyRows().every(row=>old.includes(row)),'rows not recycled');
    for(const top of [201*24+2,202*24,500*24,23999,201*24]){viewport.scrollTop=top;await settle();verify();}
    const rows=bodyRows(),inputs=rows.map(r=>r.querySelector('input')),texts=rows.map(r=>r.children[0].firstChild),head=s.wrapper.querySelector('.hgx__head');
    store.setValue(200,'tone','not-a-color');store.setValue(201,'amount',-999.995);store.setValue(202,'a','split');store.setValue(999,'signal',1);await settle();verify();
    check(bodyRows().every((row,i)=>row===rows[i]&&row.querySelector('input')===inputs[i]&&row.children[0].firstChild===texts[i]),'values replaced unchanged nodes');check(s.wrapper.querySelector('.hgx__head')===head,'values replaced Header');
    const updated=readOnly(),incremental=snapshot();grid.redrawBody();await settle();verify();check(JSON.stringify(snapshot())===JSON.stringify(incremental),'incremental/forced mismatch');unchanged(updated);
    store.setValue(999,'signal',0);store.setValue(201,'flag',false);await settle();verify();
    grid.updateColumnDefinition(3,{displayType:'number'});await settle();verify();check(!s.wrapper.querySelector('.hgx__cell[data-column-index="3"] input'),'checkbox not cleared on type change');
    grid.updateColumnDefinition(3,{displayType:'checkbox'});await settle();verify();
    store.setSort([{bind: 'id', direction: 'desc'}]);await settle();verify();store.filterData(row=>row.id%2===0);await settle();verify();
    const transformed=readOnly(),rendered=snapshot();grid.redrawAll();await settle();verify();check(JSON.stringify(snapshot())===JSON.stringify(rendered),'view redraw mismatch');unchanged(transformed);
    store.resetFilter();store.resetSort();await settle();verify();viewport.scrollTop=0;await settle();
    store.suspendEvents();const added=store.insertRow(1);for(const [key,value]of Object.entries({id:5000,a:'G0',b:'S0',flag:'false',n:1234.5,amount:9.999,mask:'1234',hidden:'new',tone:'',signal:0}))store.setValue(added,key,value);store.deleteRow(4);store.resumeEvents();await settle();verify();
    const structural=readOnly();grid.redrawAll();await settle();verify();unchanged(structural);
    s.wrapper.style.display='none';store.setValue(0,'amount',1.005);grid.redrawBody();s.wrapper.style.display='';await settle();verify();
    store.suspendEvents();store.loadData([{id:7,a:'Only',b:'One',flag:true,n:'1200',amount:-1.235,mask:'ABCDE',hidden:'x',tone:'red',signal:0}]);store.resumeEvents();await settle();verify();check(viewport.scrollTop===0,'batch load did not reset scroll');
    store.loadData([]);await settle();verify();
    for(let i=1;i<grid.getColumnCount();i++)grid.setColumnWidth(i,0);grid.setColumnWidth(0,5);await settle();
    const empty=s.wrapper.querySelector('.hgx__empty-cell');
    check(Math.abs(empty.getBoundingClientRect().width-viewport.clientWidth)<0.15,'empty fills viewport with one narrow column');
    grid.destroy();check(s.wrapper.children.length===0,'destroy DOM');
  });
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({pass:true,formats:true,hierarchicalSuppression:true,checkboxTruthinessAndReuse:true,callbackAndOffscreenValues:true,rawAndCudPreserved:true,recycledAndForcedEquivalent:true,sortFilterStructuralAndBatchLoad:true,hiddenAndNarrowEmpty:true,pageErrors:0}));
} finally {await browser?.close();await server.close();}
