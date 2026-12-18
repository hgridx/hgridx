import assert from 'node:assert/strict';
import {mkdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {configureBrowser} from './browser-regression-runner.mjs';

const argument = process.argv[2];
const stage = argument === undefined || argument.endsWith('.mjs') ? 'all' : argument;
if (!['all', 'A1', 'A2', 'A3', 'A4', 'A5'].includes(stage)) throw new Error(`Unknown scrollfix stage: ${stage}`);
const root = fileURLToPath(new URL('../../', import.meta.url));
const snapshot = process.env.HGRID_SCROLLFIX_SNAPSHOT;
const server = await createServer({configFile:false,root,logLevel:'error',
  plugins: snapshot ? [{name:'scrollfix-snapshot',enforce:'pre',load(id) {
    for (const name of ['HGridX.ts','HGridX.css']) if (id.replaceAll('\\','/').split('?')[0] === `${root.replaceAll('\\','/')}src/${name}`)
      return readFileSync(`${snapshot}-${name}`,'utf8');
  }}] : [],
  optimizeDeps:{noDiscovery:true,entries:[]},server:{host:'127.0.0.1',port:0,watch:null}});
let browser;
const configuration = process.env.HGRID_BROWSER_BASE ? null : configureBrowser();
const webkit = process.env.HGRID_BROWSER === 'webkit';
try {
  await server.listen();
  browser = await chromium.launch({headless:true});
  const errors=[];
  const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  const openPage = async () => {
    const page = await browser.newPage({viewport:{width:1200,height:900}});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/__scrollfix',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:20px"></body></html>'}));
    await page.goto(`${base}/__scrollfix`);await page.addStyleTag({url:`${base}/src/HGridX.css`});
    await page.evaluate(async()=>{
      const {HGridX,HGridXStore}=await import('/src/index.ts');
      const settle=async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);};
      window.make=async(columns,options={})=>{
        window.f?.grid.destroy();document.body.replaceChildren();
        const wrapper=document.createElement('div');wrapper.style.cssText='width:520px;height:280px';document.body.append(wrapper);
        const store=new HGridXStore(Array.from({length:1000},(_,id)=>Object.fromEntries(columns.map(c=>[c.bind,true]))));
        const grid=new HGridX(columns,store,{rowHeight:24,headerHeight:32,columnDraggable:true,...options});grid.mount(wrapper);
        window.f={wrapper,grid,store,viewport:wrapper.querySelector('.hgx__viewport'),events:[]};
        grid.on('columnResize',e=>window.f.events.push(e));await settle();
      };
      window.settle=settle;
      window.textRect=cell=>{
        const range=document.createRange();range.selectNodeContents(cell.querySelector('.hgx__header-text')??cell.firstChild);
        return range.getBoundingClientRect();
      };
    });
    if (webkit) await page.evaluate(() => {
      document.addEventListener('dragstart', event => {
        if (event.isTrusted) window.nativeHeaderDrag = true;
      }, true);
    });
    return page;
  };
  let page = await openPage();
  if(stage==='all'||stage==='A1') {
    console.log('RUN scrollfix A1');
    await page.evaluate(async()=>{
      await make([{bind:'a',text:['Grp','A'],width:100},{bind:'b',text:['Grp','B'],width:100},
        {bind:'c',text:'Span',width:100},{bind:'d',text:['Mixed','Left'],width:100,headerAlign:'left'},
        {bind:'e',text:['Mixed','Right'],width:100,headerAlign:'right'}],{headerHeight:[28,36]});
      for(const cell of f.wrapper.querySelectorAll('.hgx__header-cell')) {
        const r=cell.getBoundingClientRect(),t=textRect(cell),align=getComputedStyle(cell).textAlign;
        if(['Left','Right'].includes(cell.dataset.headerText)) {
          if(align!==cell.dataset.headerText.toLowerCase())throw Error('explicit alignment changed');
        } else if(Math.abs((t.left-r.left)-(r.right-parseFloat(getComputedStyle(cell).borderRightWidth)-t.right))>1)throw Error(`A1 uncentered ${cell.dataset.headerText}: ${t.left-r.left}/${r.right-t.right}, ${align}`);
      }
      await make([{bind:'id',text:['Identity','Identity','ID'],width:80},
        {bind:'given',text:['Identity','Identity','Given'],width:110,fixed:true},
        {bind:'family',text:['Identity','Identity','Family'],width:130},
        {bind:'tail',text:'Tail',width:700}],{headerHeight:[25,31,37]});
      for(const left of [0,73,120,250]) {
        f.viewport.scrollLeft=left;await settle();
        const cell=f.wrapper.querySelector('[data-header-row-index="0"]'),t=textRect(cell),v=f.viewport.getBoundingClientRect();
        if(t.left<v.left||t.right>v.right)throw Error(`A1 Identity invisible at ${left}`);
      }
      await make([{bind:'long',text:'A very long Header title '.repeat(10),width:100}]);
      const cell=f.wrapper.querySelector('.hgx__header-cell'),text=cell.querySelector('.hgx__header-text')??cell;
      const css=getComputedStyle(text);
      if(css.overflowX!=='hidden'||css.textOverflow!=='ellipsis'||text.scrollWidth<=text.clientWidth)throw Error('long Header ellipsis missing');
    });
  }
  if(stage==='all'||stage==='A2') {
    console.log('RUN scrollfix A2');
    await page.evaluate(async()=>{
      for(const rowHeight of [8,14,15,24,25,40,100]) {
        await make([...['left','center','right'].map((align,i)=>({bind:`c${i}`,text:align,width:100,align,displayType:'checkbox'})),
          {bind:'editable',text:'Editable',width:100,editType:'checkbox'}],{rowHeight});
        const verify=()=>{for(const cell of f.wrapper.querySelector('.hgx__data-row').children) {
          const input=cell.querySelector('input'),r=cell.getBoundingClientRect(),b=input.getBoundingClientRect();
          if(Math.abs(b.top-r.top-Math.max(0,(rowHeight-14)/2))>0.5)throw Error(`A2 checkbox offset ${rowHeight}: ${b.top-r.top}`);
          const top=b.top-r.top,bottom=r.bottom-parseFloat(getComputedStyle(cell).borderBottomWidth)-b.bottom;
          if(Math.abs(top-bottom)>0.5)throw Error(`A2 checkbox asymmetric ${rowHeight}: ${top}/${bottom}`);
          if(b.top<r.top||b.bottom>r.bottom||b.left<r.left||b.right>r.right)throw Error('checkbox outside cell border box');
          const align=getComputedStyle(cell).textAlign;
          const expected=align==='left'?r.left+8:align==='right'?r.right-9-b.width:r.left+(r.width-1-b.width)/2;
          if(Math.abs(b.left-expected)>0.5)throw Error(`checkbox horizontal ${align}`);
        }};
        verify();const row=f.wrapper.querySelector('.hgx__data-row');
        f.viewport.scrollTop=rowHeight;await settle();
        if(!row.isConnected)throw Error('row was not recycled');verify();f.grid.redrawAll();await settle();verify();
      }
    });
  }
  if(stage==='all'||stage==='A4') {
    console.log('RUN scrollfix A4');
    await page.evaluate(async()=>{await make([{bind:'a',text:'A',width:100},{bind:'b',text:'B',width:100}]);f.grid.openHeaderOption();await settle();});
    await page.locator('.hgx__filter-input').first().focus();await page.keyboard.press('Tab');
    await page.evaluate(()=>{
      const button=document.activeElement,css=getComputedStyle(button),r=button.getBoundingClientRect(),c=button.parentElement.getBoundingClientRect();
      if(!button.matches('.hgx__header-option:focus-visible'))throw Error('keyboard focus missing');
      const extent=parseFloat(css.outlineOffset)+parseFloat(css.outlineWidth);
      if(r.right+extent>c.right||r.bottom+extent>c.bottom||r.left-extent<c.left||r.top-extent<c.top)throw Error('A4 clipped outline');
      if(button.textContent!=='⋮'||r.width<20)throw Error('option icon changed');
    });
    await page.locator('.hgx__header-option').first().click();
    await page.keyboard.press('Tab');
    await page.evaluate(()=>{
      const b=document.querySelector('.hgx__option-menu button[data-action]:not(:disabled)');
      b.focus();if(!b.matches(':focus-visible')||getComputedStyle(b).outlineOffset!=='1px')throw Error('other popup focus changed');
    });
  }
  if(stage==='all'||stage==='A3') {
    console.log('RUN scrollfix A3');
    const results=[];
    for(const kind of ['normal','fixed','hidden','last'])for(const dx of [-6,-4,-2,-1,1,2,4,6,9]) {
      if (webkit && await page.evaluate(() => window.nativeHeaderDrag === true)) {
        // A native drag can consume the next pointer input on the same WebKit page.
        await page.close();
        page = await openPage();
      }
      await page.evaluate(async kind=>{await make(['A','B','C','D'].map((text,i)=>({bind:text,text,width:kind==='hidden'&&i===1?0:100,fixed:kind==='fixed'&&i===0})));},kind);
      const point=await page.evaluate(({kind,dx})=>{
        const cells=[...f.wrapper.querySelectorAll('.hgx__header-cell')],cell=kind==='last'?cells.at(-1):kind==='hidden'?cells[1]:cells[0],r=cell.getBoundingClientRect();
        return {x:(kind==='hidden'?r.left:r.right)+dx,y:r.top+r.height/2};
      },{kind,dx});
      await page.mouse.move(point.x,point.y);await page.mouse.down();await page.mouse.move(point.x+30,point.y,{steps:5});
      const guide=await page.evaluate(()=>f.wrapper.querySelector('.hgx__resize-guide').style.display!=='none');
      await page.mouse.up();await page.evaluate(()=>settle());
      const actual=await page.evaluate(()=>{
        const defs=Array.from({length:4},(_,i)=>f.grid.getColumnDefinition(i));
        return {widths:['A','B','C','D'].map(bind=>defs.find(c=>c.bind===bind).width),events:f.events.length,order:defs.map(c=>c.bind)};
      });
      const active=dx>=-4&&dx<=(kind==='normal'?-1:2),target=kind==='last'?3:kind==='hidden'?1:0;
      const expected=[100,kind==='hidden'?0:100,100,100];if(active)expected[target]+=30;
      assert.deepEqual(actual.widths,expected,`A3 ${kind} dx ${dx}`);
      assert.equal(actual.events,active?1:0,`callback ${kind} ${dx}`);assert.equal(guide,active,`guide ${kind} ${dx}`);
      results.push({kind,dx,...actual});
    }
    console.log(JSON.stringify({boundaryResults:results}));
    if(!snapshot)await page.evaluate(async()=>{
      for(const width of [0.5,0.99,1,5,12,16,17]) {
        await make([{bind:'a',text:'A',width:100},{bind:'b',text:'B',width:0},
          {bind:'c',text:'Long narrow Header',width,fixed:true},{bind:'d',text:'D',width:100}]);
        const narrow=f.wrapper.querySelector('[data-column-start="2"]'),neighbor=f.wrapper.querySelector('[data-column-start="3"]');
        if(narrow.classList.contains('hgx__header-cell--subpixel')!==(width<1))throw Error('subpixel exception threshold');
        if(width<1)for(const [selector,side] of [['.hgx__column-resizer','right'],['.hgx__column-reopen','left']]) {
          if(getComputedStyle(narrow.querySelector(selector))[side]!=='0px')throw Error('subpixel handle escaped');
        }
        const r=neighbor.getBoundingClientRect();
        if(document.elementFromPoint(r.left+3,r.top+r.height/2)?.closest('.hgx__header-cell')!==neighbor)throw Error(`narrow neighbor covered ${width}`);
        f.grid.setColumnWidth(2,100);await settle();
        if(f.wrapper.querySelector('.hgx__header-cell--subpixel'))throw Error('stale subpixel exception');
      }
    });
  }
  if(stage==='all'||stage==='A5') {
    console.log('RUN scrollfix A5');
    await page.evaluate(async()=>{
      await make([{bind:'id',text:'ID',width:80,fixed:true},
        {bind:'given',text:['Identity','Name','Given'],width:110},
        {bind:'family',text:['Identity','Name','Family'],width:130},
        {bind:'flag',text:'Flag',width:70},
        {bind:'current',text:['Numbers','Value','Current'],width:150},
        {bind:'previous',text:['Numbers','Value','Previous'],width:160}],{headerHeight:[25,31,37]});
      const source=f.wrapper.querySelector('[data-header-text="Numbers"]'),target=f.wrapper.querySelector('[data-header-text="Flag"]');
      const transfer=new DataTransfer(),r=target.getBoundingClientRect();
      source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:transfer}));
      target.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:transfer,clientX:r.left+r.width*0.2}));
      if(!target.classList.contains('hgx__header-cell--drop-left'))throw Error('A5 drop shading missing');
    });
    mkdirSync(new URL('../../test-results/1106-scrollfix/',import.meta.url),{recursive:true});
    await page.screenshot({path:fileURLToPath(new URL(`../../test-results/1106-scrollfix/drop-${process.env.HGRID_SCROLLFIX_LABEL??'current'}.png`,import.meta.url)),clip:{x:20,y:20,width:520,height:130}});
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({pass:true,stage,snapshot:snapshot??'current',browser:await browser.version()}));
} finally {
  configuration?.restore();
  try { await browser?.close(); }
  finally { await server.close(); }
}
