// Exported games ship only the 2D sprites and WarLike Originals models they use, in a real browser:
//  - a 2D game: placed survival sprite and Tiny Town tile are drawn; a sprite named in a script is kept;
//    unused sprites are not in the game; the catalog files shrink;
//  - a 3D game: its WarLike Originals model is kept and drawn, the others are not shipped.
import assert from 'node:assert/strict';
import {readFile,stat,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
import {survivalSprites2d} from '../js/assets/survival-sprites-2d.js';
import {lifeTownSprites} from '../js/assets/life-sprites-2d.js';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {prefab3d} from '../js/assets/catalog-3d.js';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/export-catalogs');
await mkdir(output,{recursive:true});
const checks=[],report={test:'export-catalogs-browser',result:'FAIL',checks};
const size=async file=>(await stat(file)).size;
let browser,games=[];
try{
 browser=await launch();
 // ---- 2D ---------------------------------------------------------------------------------------------------------
 const [placed,scripted,unused]=survivalSprites2d,tile=lifeTownSprites[10];
 const folder2d=await exportScene({mode:'2d',id:'catalogs-2d',title:'Catalogues 2D',
  entities:[{id:1,name:'Arbre',type:'prefab',assetId:placed.id,x:200,y:200,w:200,h:200},{id:2,name:'Tuile',type:'prefab',assetId:tile.id,x:480,y:240,w:128,h:128}],
  project:{scripts:[{id:'spawner',name:'Spawner.wls',language:'warscript',source:`// Instantiate("${scripted.id}") at runtime\npublic class Spawner : MonoBehaviour {}`}]}});
 const files2d=[['js/assets/survival-sprites-2d.js'],['js/assets/life-sprites-2d.js']];
 for(const entry of files2d)entry.push(await size(path.join(root,entry[0])),await size(path.join(folder2d,entry[0])));
 for(const [file,full,shipped] of files2d)assert.ok(shipped<full/2,file+': '+full+' → '+shipped);
 checks.push('2D export: '+files2d.map(([f,a,b])=>`${path.basename(f)} ${(a/1024).toFixed(0)} Ko → ${(b/1024).toFixed(0)} Ko`).join(', '));
 const server2d=await serve(folder2d);games.push(server2d);
 const context=await browser.newContext({viewport:{width:1280,height:800}}),errors=[];
 const page=await play(context,server2d.origin,{errors});
 await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.playing});
 const seen=await page.evaluate(async ids=>{const {getAsset,imageFor}=await globalThis.__WARLIKE_IMPORT__('js/assets/catalog.js');
  const images=[ids.placed,ids.tile].map(id=>imageFor(id));await Promise.all(images.map(img=>img.decode().catch(()=>{})));
  return {placed:!!getAsset(ids.placed),tile:!!getAsset(ids.tile),scripted:!!getAsset(ids.scripted),unused:!!getAsset(ids.unused),sizes:images.map(img=>[img.naturalWidth,img.naturalHeight])}},{placed:placed.id,tile:tile.id,scripted:scripted.id,unused:unused.id});
 assert.deepEqual({placed:seen.placed,tile:seen.tile,scripted:seen.scripted,unused:seen.unused},{placed:true,tile:true,scripted:true,unused:false},JSON.stringify(seen));
 assert.ok(seen.sizes.every(([w,h])=>w>0&&h>0),'sprite images decode: '+JSON.stringify(seen.sizes));
 await page.waitForTimeout(800);await page.screenshot({path:path.join(output,'game-2d.png')});
 const drawn=await page.evaluate(()=>{const c=document.querySelector('#canvas2d,canvas');const x=document.createElement('canvas');x.width=c.width;x.height=c.height;const g=x.getContext('2d');g.drawImage(c,0,0);const d=g.getImageData(0,0,x.width,x.height).data;const colors=new Set();for(let i=0;i<d.length;i+=4*97)colors.add(d[i]>>4<<8|d[i+1]>>4<<4|d[i+2]>>4);return colors.size});
 assert.ok(drawn>12,'the sprites are drawn (distinct colours on the game canvas: '+drawn+')');
 assert.deepEqual(errors,[]);
 checks.push(`2D game: placed survival sprite and Tiny Town tile drawn (${seen.sizes.map(s=>s.join('×')).join(', ')} px images), sprite named in a script kept, unused sprite not shipped`);
 await context.close();
 // ---- 3D ---------------------------------------------------------------------------------------------------------
 const model=warlikeOriginalModels3d[2],other=warlikeOriginalModels3d[5];
 const crate=prefab3d(model.id,1,0,0);
 const folder3d=await exportScene({mode:'3d',id:'catalogs-3d',title:'Catalogue 3D',entities:[crate]});
 const full=await size(path.join(root,'js/assets/warlike-original-models.js')),shipped=await size(path.join(folder3d,'js/assets/warlike-original-models.js'));
 assert.ok(shipped<full/4,'warlike-original-models.js: '+full+' → '+shipped);
 const glb=model.url.slice(2),otherGlb=other.url.slice(2);
 assert.ok(await size(path.join(folder3d,glb))>0,'the used GLB is shipped');
 assert.equal(await stat(path.join(folder3d,otherGlb)).then(()=>true,()=>false),false,'an unused WarLike GLB is not shipped');
 const server3d=await serve(folder3d);games.push(server3d);
 const context3d=await browser.newContext({viewport:{width:1280,height:800}}),errors3d=[];
 const game=await play(context3d,server3d.origin,{errors:errors3d});
 await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.playing});
 const loaded=await game.evaluate(async ids=>{const m=await globalThis.__WARLIKE_IMPORT__('js/assets/real-models-3d.js');const g=await m.getModelGeometry(ids.used);return {used:!!m.model3dById(ids.used),other:!!m.model3dById(ids.other),triangles:g.triangleCount}},{used:model.id,other:other.id});
 assert.ok(loaded.used&&!loaded.other&&loaded.triangles>10,JSON.stringify(loaded));
 await game.waitForTimeout(1500);await game.screenshot({path:path.join(output,'game-3d.png')});
 assert.deepEqual(errors3d,[]);
 checks.push(`3D game: warlike-original-models.js ${(full/1024).toFixed(0)} Ko → ${(shipped/1024).toFixed(1)} Ko; « ${model.name} » kept and loaded (${loaded.triangles} triangles), other WarLike models and GLB not shipped`);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();for(const g of games)g.server.close();
}
