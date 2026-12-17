// Shared by the WS.* browser tests: export a scene as a real Web game, serve it,
// open it in Chromium and press « Jouer ». The game runs the bundled engine;
// tests reach its modules with globalThis.__WARLIKE_IMPORT__.
//   WARLIKE_CHROMIUM=/path/to/chrome  uses another Chromium (as the other browser tests do).
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';

const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.ogg':'audio/ogg','.hdr':'application/octet-stream'};

/** Exports entities as a standalone game folder. */
export async function exportScene({entities,mode='2d',id='ws-test',title='WS test',camera={x:0,y:0,zoom:1},project={}}){
 const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
 const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
 const built=await exportGamePackage({entities,camera,mode,project:{...freshGameProject(),id,title,...project}},{fetcher});
 const output=await mkdtemp(path.join(tmpdir(),id+'-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip);let offset=0;
 while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),begin=offset+30+length+more,file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,begin,size));offset=begin+size}
 return output;
}
/** Serves a folder on 127.0.0.1; resolves to {server,origin}. */
export async function serve(folder){
 const server=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(file!==folder&&!file.startsWith(folder+path.sep)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(await readFile(file))}catch{res.writeHead(404).end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
export const launch=({hardware=false}={})=>chromium.launch({headless:!hardware,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:hardware?[]:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
/** Inspect the actual exported player's context; never infer GPU from launch flags. */
export async function inspectBenchmarkGpu(page){
 return page.evaluate(()=>{
  const canvas=document.querySelector('#canvas3d');
  const gl=canvas?.getContext('webgl')||canvas?.getContext('webgl2');
  if(!gl)return {verified:false,reason:'No WebGL context',renderer:null};
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null;
  const vendor=ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):null;
  const software=/swiftshader|llvmpipe|softpipe|software|basic render|lavapipe|warp\b/i.test(renderer||'');
  return {renderer,vendor,version:gl.getParameter(gl.VERSION),software,verified:!!renderer&&!software&&/nvidia|geforce|quadro|radeon|amd|intel|apple|adreno|mali|powervr|arc\b/i.test(renderer),userAgent:navigator.userAgent};
 });
}
/** Opens the game, blocks every outside request, presses « Jouer » and waits for the runtime. */
export async function play(context,origin,{errors=[]}={}){
 const page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,async()=>(await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js')).runtimeSession.phase==='ready');
 return page;
}
/** Polls a page function until it returns a truthy value. */
export async function until(page,fn,arg=null,{timeout=30000}={}){
 const end=Date.now()+timeout;for(;;){const value=await page.evaluate(fn,arg);if(value)return value;if(Date.now()>end)throw Error('Attente dépassée : '+String(fn).slice(0,160));await page.waitForTimeout(60)}
}
/** Fields of the first WarScript of an object, read from the running game. */
export const scriptFields=(page,id)=>page.evaluate(async id=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.id===id);return o?.warScripts?.[0]?.runtime?{fields:o.warScripts[0].runtime.fields,error:o.warScripts[0].runtime.error}:null},id);
