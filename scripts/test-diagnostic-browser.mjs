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
 await page.goto(origin+'/diagnostic.html',{waitUntil:'load'});await page.waitForFunction(()=>!!globalThis.__diagnostic,null,{timeout:180000});
 const out=await page.evaluate(()=>({...globalThis.__diagnostic,storage:Object.keys(localStorage).length,report:document.getElementById('report').value,rows:document.querySelectorAll('tbody tr').length}));
 if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'diagnostic.png'),fullPage:true});
 const failed=out.results.filter(r=>r.status==='fail');
 assert.deepEqual(failed,[],'every check of the diagnostic page is good in this browser');
 assert.ok(out.verdict.passed>=18,'the page ran its checks: '+out.verdict.passed);assert.equal(out.rows,out.results.length);assert.ok(out.report.includes('[bon]')&&out.report.includes('Carte graphique · Rendu'));
 const pace=out.results.filter(r=>r.group==='Cadence');
 assert.ok(pace.length>=7,'the real pace is measured: the method, the scene alone, the engine left to itself, its three paths, the layers without bloom ('+pace.length+')');assert.deepEqual(pace.filter(r=>/erreur|aucune image/.test(r.detail)),[],'and every measurement ran');
 assert.ok(pace.filter(r=>/images par seconde/.test(r.detail)).length>=6);
 const operations=out.results.filter(r=>r.group==='Opérations');assert.equal(operations.length,9,'the cost of each canvas operation: method, reference, seven groups');
 assert.deepEqual(operations.filter(r=>/erreur/.test(r.detail)),[],'every operation ran: '+JSON.stringify(operations.filter(r=>/erreur/.test(r.detail))));assert.ok(operations.slice(2).every(r=>/\d+ \/ [\d.]+/.test(r.detail)));assert.match(pace.find(r=>/comme en jeu/.test(r.name)).detail,/chemin gardé par le moteur après comparaison : (canvas|calques de la page|carte graphique puis recopie)/,'left to itself the engine settles on a path');
 // The two still pictures: the same image by the canvas path and by the layers of the page.
 const stills=page.locator('#preview [data-preview]');assert.equal(await stills.count(),2);assert.equal(await page.locator('#preview [data-preview="layers"] [data-warlike-post-layer]').count(),5,'the layers of the page are really used on the right, the glow of the Bloom among them');
 const shots=[];for(const side of ['canvas','layers']){const png=await page.locator('#preview [data-preview="'+side+'"]').screenshot();if(process.env.WARLIKE_SHOTS)await (await import('node:fs/promises')).writeFile(path.join(process.env.WARLIKE_SHOTS,'diagnostic-'+side+'.png'),png);shots.push(png.toString('base64'))}
 const lab=await context.newPage();await lab.setContent('<p></p>');
 const gap=await lab.evaluate(async([a,b])=>{const load=async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);return {w:c.width,h:c.height,d:g.getImageData(0,0,c.width,c.height).data}};const A=await load(a),B=await load(b);if(A.w!==B.w||A.h!==B.h)return {same:false};let sum=0,max=0,lit=0;for(let i=0;i<A.d.length;i+=4){const d=Math.max(Math.abs(A.d[i]-B.d[i]),Math.abs(A.d[i+1]-B.d[i+1]),Math.abs(A.d[i+2]-B.d[i+2]));sum+=d;if(d>max)max=d;lit+=A.d[i]+A.d[i+1]+A.d[i+2]}return {same:true,mean:Math.round(sum/(A.w*A.h)*100)/100,max,light:Math.round(lit/(A.w*A.h*3))}},shots);await lab.close();
 assert.ok(gap.same&&gap.light>30&&gap.mean<2&&gap.max<=12,'the two still pictures are the same image: '+JSON.stringify(gap));
 assert.equal(out.storage,0,'the page writes nothing in the storage of the browser');assert.deepEqual(outside,[],'and asks nothing outside the site');assert.deepEqual(errors,[]);
 console.log(out.report);console.log(JSON.stringify({result:'PASS',passed:out.verdict.passed,stills:gap}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1800),errors}));process.exitCode=1}
finally{await browser?.close();server.close()}
