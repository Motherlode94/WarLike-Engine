import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {cpus,platform,arch} from 'node:os';
import {fixture,profiles,preparePoseBenchmark,runPoseBenchmark} from './animator-pose-benchmark-core.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2),read=(key,fallback)=>args.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??fallback;
const browserMode=args.includes('--browser'),counts=read('counts','1,10,50,100').split(',').map(Number),frames=Number(read('frames','60')),warmup=Number(read('warmup','15')),selected=read('profiles',profiles.join(',')).split(',');
const cases=selected.flatMap(profile=>counts.map(count=>({profile,count,frames,warmup})));
const report={schema:1,fixture,environment:{platform:platform(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,node:process.version},mode:browserMode?'chromium-cpu':'node-cpu',results:[]};
if(!browserMode){
 const bytes=await readFile(path.join(root,fixture)),asset=preparePoseBenchmark(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 for(const options of cases){globalThis.gc?.();const before=process.memoryUsage(),cpu=process.cpuUsage(),result=runPoseBenchmark(asset,options),after=process.memoryUsage(),usage=process.cpuUsage(cpu);report.results.push({...result,processCpuMs:(usage.user+usage.system)/1000,processMemoryBytes:{before,after}});}
}else{
 const {chromium}=await import('playwright');
 // Only the fixture, benchmark module and native JS dependency tree are served.
 const server=createServer(async(req,res)=>{
  try{
   const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
   if(!name){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Animator pose benchmark</title>');return;}
   if(name!==fixture&&name!=='scripts/animator-pose-benchmark-core.mjs'&&!/^js\/[A-Za-z0-9_./-]+\.m?js$/.test(name)){res.writeHead(404).end();return;}
   const file=path.resolve(root,name);if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403).end();return;}
   const data=await readFile(file);res.writeHead(200,{'Content-Type':name.endsWith('.glb')?'model/gltf-binary':'text/javascript'}).end(data);
  }catch(e){if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  report.environment.chromium=browser.version();
  const page=await browser.newPage(),origin='http://127.0.0.1:'+server.address().port;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto(origin);
  report.results=await page.evaluate(async({fixture,cases})=>{
   const {preparePoseBenchmark,runPoseBenchmark}=await import('/scripts/animator-pose-benchmark-core.mjs');
   const response=await fetch('/'+fixture);if(!response.ok)throw Error('Missing fixture');
   const asset=preparePoseBenchmark(await response.arrayBuffer()),results=[];
   for(const options of cases)results.push(runPoseBenchmark(asset,options));
   return results;
  },{fixture,cases});
 }finally{try{await browser?.close();}finally{await new Promise(resolve=>server.close(resolve));}}
}
console.log(JSON.stringify(report,null,2));
