// CERT.05 — isolated browser geometry loader, without editor or GPU rendering.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {realModels3d} from '../js/assets/real-models-3d.js';

const root=new URL('../',import.meta.url);
const items=['kenney','warlike'].flatMap(part=>realModels3d.filter(x=>
  x.url?.includes('/'+part+'/') && x.triangles>=100 && x.triangles<900 &&
  !x.url.includes('2d')).slice(0,25));
for(const name of ["tank","scout-jeep","military-truck","patrol-4x4","rocket-launcher","fuel-tanker"]) {
  items.push(realModels3d.find(x=>x.url==='./assets/free/warlike/originals-kit2/'+name+'.glb'));
}
const ids=items.map(x=>x.id);
const files=new Map();
for(const item of items) {
  const path=item.url.slice(1);
  files.set(path,await readFile(new URL(item.url,root)));
}
assert.equal(files.size,56);
assert.equal(new Set(ids).size,56);
const report={models:items.map(x=>({id:x.id,path:x.url,bytes:files.get(x.url.slice(1)).length})),
  bytes:[...files.values()].reduce((s,b)=>s+b.length,0),cases:[]};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
report.chromium=browser.version();
try {
  for(const n of [10,25,50,56]) {
    const context=await browser.newContext({serviceWorkers:'block'});
    const requests=new Map(), errors=[];
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url()),path=url.pathname;
      if(url.origin!=='http://cert.local')return route.abort();
      if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>CERT.05</title>'});
      if(files.has(path)){
        requests.set(path,(requests.get(path)||0)+1);
        return route.fulfill({body:files.get(path),contentType:'model/gltf-binary'});
      }
      if(!/^\/(js|script-editor)\/[\w./-]+\.js$/.test(path))return route.abort();
      try{return await route.fulfill({contentType:'text/javascript',body:await readFile(new URL(path.slice(1),root))})}
      catch(e){errors.push(e.message);return route.abort()}
    });
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://cert.local/');
    const row=await page.evaluate(async ids=>{
      const lib=await import('/js/assets/real-models-3d.js');
      let workers=0,decoded=0;
      const WorkerClass=window.Worker;
      window.Worker=class extends WorkerClass {
        constructor(...args){
          super(...args);
          workers++;
          this.addEventListener('message',e=>{if(e.data.ok)decoded++});
        }
      };
      const objects=Array.from({length:10000},(_,i)=>({model3dId:ids[i%ids.length]}));
      const start=performance.now();
      const scheduled=lib.prefetchSceneModels(objects);
      const scheduleMs=performance.now()-start;
      const geometry=await Promise.all(ids.map(id=>lib.getModelGeometry(id)));
      const coldMs=performance.now()-start;
      const workerDecodes=decoded;
      const warmStart=performance.now();
      const rescheduled=lib.prefetchSceneModels(objects);
      const copies=await Promise.all(objects.map(o=>lib.getModelGeometry(o.model3dId)));
      const warmMs=performance.now()-warmStart;
      const warmDecodes=decoded-workerDecodes;
      const shared=copies.every((g,i)=>g===geometry[i%ids.length]);
      const valid=geometry.every(g=>g.triangleCount>0 && g.parts.length &&
        g.parts.every(p=>p.vertices.length>0 && p.vertices.every(Number.isFinite)));
      const bad=lib.registerLocalModel(new File(['broken'],'invalid.glb'));
      const rejected=await lib.getModelGeometry(bad.id).then(()=>false,()=>true);
      const sample=lib.model3dById(ids[0]);
      const bytes=await fetch(sample.url+'?retry').then(r=>r.arrayBuffer());
      bad.file=new File([bytes],'retry.glb');
      const recovered=(await lib.getModelGeometry(bad.id)).triangleCount===geometry[0].triangleCount;
      return {unique:ids.length,scheduled,scheduleMs,coldMs,rescheduled,warmMs,shared,valid,
        workerDecodes,warmDecodes,workers,triangles:geometry.reduce((s,g)=>s+g.triangleCount,0),rejected,recovered};
    },ids.slice(0,n));
    assert.deepEqual(errors,[]);
    assert.equal(row.warmDecodes,0);
    assert.ok(row.workers>=1 && row.workers<=3);
    assert.equal(row.triangles,items.slice(0,n).reduce((sum,m)=>sum+m.triangles,0));
    assert.equal(requests.size,n);
    assert.equal([...requests.values()].reduce((a,b)=>a+b,0),n+1);
    assert.equal(row.scheduled,n);
    assert.equal(row.rescheduled,0);
    assert.equal(row.workerDecodes,n);
    assert.ok(row.shared && row.valid && row.rejected && row.recovered);
    report.cases.push(row);
    await context.close();
  }
  console.log(JSON.stringify(report,null,2));
} finally {await browser.close()}
