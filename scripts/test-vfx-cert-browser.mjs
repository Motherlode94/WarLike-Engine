// Dedicated VFX acceptance probe. Run after building the runtime bundle:
// npm run build:runtime && node scripts/test-vfx-cert-browser.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {launch,serve,exportScene,play,until} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/vfx-cert');
await mkdir(out,{recursive:true});
const browser=await launch(),errors=[],report=[],servers=[],folders=[];
async function probe(page,{bundled=false,source=null}={}){
 return page.evaluate(async({bundled,source})=>{
  const load=async file=>bundled?globalThis.__WARLIKE_IMPORT__(file):import('/'+file);
  const {fxRuntime,resetFxRuntime,particleTextureImage,drawFx2d}=await load('js/core/fx-runtime.js');
  const {defaultParticleSystem,particleSystemSettings,spawnParticle,updateParticleAppearance}=await load('js/core/particle-system.js');
  const {createFxRenderer3d}=await load('js/core/fx-renderer-3d.js');
  if(!source){const atlas=document.createElement('canvas');atlas.width=32;atlas.height=16;const c=atlas.getContext('2d');c.fillStyle='#ff0000';c.fillRect(0,0,16,16);c.fillStyle='#00ff00';c.fillRect(16,0,16,16);source=atlas.toDataURL('image/png')}
  const settings=particleSystemSettings({...defaultParticleSystem(),textureDataUrl:source,tilesX:2,tilesY:1,textureTint:false,startSize:16,startSpeed:0,startLifetime:2,fadeOut:false,sizeOverLifetime:'constant',blendMode:'alpha',rateOverTime:0});
  if(settings.textureDataUrl!==source)throw Error('PNG refused');
  // Wait for the production decode cache, with a bounded timeout.
  const end=performance.now()+5000;while(!particleTextureImage(source)){if(performance.now()>end)throw Error('PNG decode timeout');await new Promise(r=>setTimeout(r,25))}
  const canvas2=document.createElement('canvas'),canvas3=document.createElement('canvas');canvas2.width=canvas2.height=canvas3.width=canvas3.height=256;
  const ctx=canvas2.getContext('2d'),gl=canvas3.getContext('webgl',{preserveDrawingBuffer:true,alpha:true,antialias:false});if(!gl)throw Error('WebGL unavailable');
  const renderer=createFxRenderer3d(gl),saved=fxRuntime.particles,savedRings=fxRuntime.rings,savedShake=fxRuntime.shake;
  const frames=[],camera={eye:[0,0,5],right:[1,0,0],up:[0,1,0],forward:[0,0,-1],fieldOfView:60,nearClip:.1,farClip:300};
  try{
   fxRuntime.rings=[];fxRuntime.shake=0;
   for(const age of [.25,1.25]){
    const p2=spawnParticle(settings,{x:0,y:0,z:0},'2d',()=>.5),p3=spawnParticle(settings,{x:0,y:0,z:0},'3d',()=>.5);
    for(const p of [p2,p3]){p.age=age;updateParticleAppearance(p)}
    fxRuntime.particles=[p2];ctx.clearRect(0,0,256,256);drawFx2d(ctx,{x:128,y:128,zoom:1},256,256);
    const pixel2=Array.from(ctx.getImageData(128,128,1,1).data);
    fxRuntime.particles=[p3];gl.viewport(0,0,256,256);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);renderer.draw(camera,256,256);
    const rgba=new Uint8Array(4);gl.readPixels(128,128,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    frames.push({frame:p3.renderFrame,pixel2,pixel3:Array.from(rgba),glError:gl.getError(),drawCalls:renderer.stats.drawCalls,canvas2:canvas2.toDataURL(),canvas3:canvas3.toDataURL()});
   }
   fxRuntime.particles=[];renderer.draw(camera,256,256);
  }finally{fxRuntime.particles=saved;fxRuntime.rings=savedRings;fxRuntime.shake=savedShake;renderer.dispose()}
  return {source,frames};
 },{bundled,source});
}
async function check(label,result){
 for(let i=0;i<result.frames.length;i++){const f=result.frames[i],c=i===0?0:1,other=1-c;
  assert.equal(f.frame,i,label+' frame');assert.equal(f.glError,0,label+' WebGL error');assert.equal(f.drawCalls,1,label+' draw calls');
  for(const pixels of [f.pixel2,f.pixel3]){assert.ok(pixels[c]>100&&pixels[other]<30&&pixels[2]<30,label+' atlas color '+JSON.stringify(pixels))}
  for(const key of ['canvas2','canvas3'])await writeFile(path.join(out,label+'-'+i+'-'+key+'.png'),Buffer.from(f[key].split(',')[1],'base64'));
  report.push({label,frame:f.frame,pixel2:f.pixel2,pixel3:f.pixel3,glError:f.glError,drawCalls:f.drawCalls});
 }
}
try{
 const local=await serve(root);servers.push(local.server);
 const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(local.origin+'/vfx-probe.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>VFX probe</title>'}));
 await page.goto(local.origin+'/vfx-probe.html');
 const raw=await probe(page);await check('source-modules',raw);await context.close();
 for(const mode of ['2d','3d']){
  const {defaultParticleSystem}=await import('../js/core/particle-system.js');
  const particleSystem={...defaultParticleSystem(),textureDataUrl:raw.source,tilesX:2,tilesY:1,textureTint:false,rateOverTime:20,startLifetime:2,startSpeed:0,startSize:16};
  const entities=[{id:1,name:'VFX certification emitter',type:mode==='3d'?'mesh3d':'object',x:64,y:64,w:32,h:32,depth3d:32,elevation3d:1,enabled:true,color:'#ffffff',visible:true,collision3d:false,collision2d:false,particleSystem}];
  const folder=await exportScene({entities,mode,id:'vfx-cert-'+mode,title:'VFX certification'});folders.push(folder);
  const host=await serve(folder);servers.push(host.server);
  const ctx=await browser.newContext({viewport:{width:1280,height:800}}),game=await play(ctx,host.origin,{errors});
  const state=await until(game,async source=>{
   const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js'),{fxRuntime}=await globalThis.__WARLIKE_IMPORT__('js/core/fx-runtime.js');
   const emitter=state.entities.find(o=>o.id===1);
   return emitter?.particleSystem?.textureDataUrl===source&&fxRuntime.particles.some(p=>p.ownerId===1&&p.textureDataUrl===source)?{count:fxRuntime.particles.filter(p=>p.ownerId===1).length}:null;
  },raw.source);
  report.push({label:'offline-'+mode,count:state.count,embedded:true});
  await check('bundle-'+mode,await probe(game,{bundled:true,source:raw.source}));
  await game.screenshot({path:path.join(out,'offline-'+mode+'.png')});
  await ctx.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS VFX source and offline bundle atlas probes');
}finally{
 await writeFile(path.join(out,'report.json'),JSON.stringify({report,errors},null,2));
 await browser.close();for(const server of servers)await new Promise(resolve=>server.close(resolve));for(const folder of folders)await rm(folder,{recursive:true,force:true});
}
