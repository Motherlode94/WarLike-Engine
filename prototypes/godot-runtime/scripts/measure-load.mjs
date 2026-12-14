#!/usr/bin/env node
// Measures what can be measured without a project pack: download, compile and instantiate of the
// Godot web (no-threads) runtime in headless Chromium. usage: measure-load.mjs <runtime-dir> [runs]
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {launch} from '../../../scripts/ws-export-browser.mjs';
const [,,dir,runs='3']=process.argv;
const types={'.wasm':'application/wasm','.js':'text/javascript','.html':'text/html'};
const server=createServer(async(req,res)=>{try{const f=path.join(dir,path.basename(new URL(req.url,'http://x').pathname)||'index.html');const b=await readFile(f);res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}});
await new Promise(d=>server.listen(0,'127.0.0.1',d));
const results=[];
for(let i=0;i<Number(runs);i++){
 const browser=await launch(),page=await (await browser.newContext()).newPage();page.setDefaultTimeout(120000);
 const logs=[];page.on('console',m=>logs.push(m.type()+': '+m.text().slice(0,160)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/godot.html');
 const r=await page.evaluate(async()=>{
  const t=performance.now(),out={};
  await new Promise((res,rej)=>{const s=document.createElement('script');s.src='/godot.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)});out.scriptMs=performance.now()-t;
  const c=document.createElement('canvas');document.body.append(c);
  const engine=new Engine({executable:'/godot',canvas:c});
  const t1=performance.now();await engine.init('/godot');out.initMs=performance.now()-t1;
  const entry=performance.getEntriesByType('resource').find(e=>e.name.endsWith('godot.wasm'));out.wasmTransfer=entry?.transferSize??null;
  out.heapMB=performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null;
  out.startWithoutPack=await engine.start({args:[]}).then(()=>'started',e=>String(e.message||e).slice(0,100));
  return out;
 });
 results.push(r);await browser.close();
}
console.log(JSON.stringify({runs:results,logs:[]},null,1));
server.close();
