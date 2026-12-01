// Opens diagnostic.html in a real browser and reads its own verdict: every check of the page must be good.
// Usage: node scripts/test-diagnostic-browser.mjs   (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(import.meta.dirname,'..'),mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css'};
const server=createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const errors=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage(),origin='http://127.0.0.1:'+server.address().port,outside=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,300))});
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();outside.push(url.href);return route.abort()});
 await page.goto(origin+'/diagnostic.html',{waitUntil:'load'});await page.waitForFunction(()=>!!globalThis.__diagnostic,null,{timeout:120000});
 const out=await page.evaluate(()=>({...globalThis.__diagnostic,storage:Object.keys(localStorage).length,report:document.getElementById('report').value,rows:document.querySelectorAll('tbody tr').length}));
 if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'diagnostic.png'),fullPage:true});
 const failed=out.results.filter(r=>r.status==='fail');
 assert.deepEqual(failed,[],'every check of the diagnostic page is good in this browser');
 assert.ok(out.verdict.passed>=18,'the page ran its checks: '+out.verdict.passed);assert.equal(out.rows,out.results.length);assert.ok(out.report.includes('[bon]')&&out.report.includes('Carte graphique · Rendu'));
 const pace=out.results.filter(r=>r.group==='Cadence');
 assert.ok(pace.length>=8,'the real pace is measured: the method, the engine and its two paths, three candidates ('+pace.length+')');assert.deepEqual(pace.filter(r=>/erreur|aucune image/.test(r.detail)),[],'and every measurement ran');
 assert.ok(pace.filter(r=>/images par seconde/.test(r.detail)).length>=7);assert.equal(await page.locator('#diagnostic canvas').count(),0,'the measuring canvases are removed from the page');
 assert.equal(out.storage,0,'the page writes nothing in the storage of the browser');assert.deepEqual(outside,[],'and asks nothing outside the site');assert.deepEqual(errors,[]);
 console.log(out.report);console.log(JSON.stringify({result:'PASS',passed:out.verdict.passed}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1800),errors}));process.exitCode=1}
finally{await browser?.close();server.close()}
