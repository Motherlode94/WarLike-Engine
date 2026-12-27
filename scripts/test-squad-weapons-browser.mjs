// Squads in the editor and in an exported game (Chromium): one soldier copied, a different weapon for each one, chosen in
// the Inspector (« Weapon »). WARLIKE_CHROMIUM: browser. Pictures: .validation-tools/squad-weapons/
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play} from './ws-export-browser.mjs';
import {createCleanStarterScene3d} from '../js/core/clean-starter-scene.js';
import {ensureBundledModels} from '../js/assets/real-models-3d.js';
import {allAssets3d,prefab3d} from '../js/assets/catalog-3d.js';
import {holdAsset,holdableAssets,heldBy} from '../js/core/held-object.js';
import {duplicateEntitySubtrees} from '../js/core/scene-graph-v2.js';
await ensureBundledModels();
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/squad-weapons');await mkdir(out,{recursive:true});
const soldiers=allAssets3d().filter(a=>a.animatorController==='warlike-soldier-controller'),weapons=holdableAssets(allAssets3d(),['Socket_Weapon']);
const only=process.env.WARLIKE_WEAPONS?.split(','),armed=weapons.filter(w=>only?only.includes(w.taxonomy.variant):w.attach.animator?.armed!==false),errors=[];
/** 8 × 3 copies of ONE soldier, each with its weapon. */
const squad=(soldier,list,pose)=>{
 let entities=[{...prefab3d(soldier.id,1000,0,0),rotation:-35}],next=1001;({entities,nextId:next}=holdAsset(entities,[1000],list[0],next));
 for(let i=1;i<list.length;i++){entities=duplicateEntitySubtrees(entities,[1000],next).entities;next=Math.max(...entities.map(o=>o.id))+1}
 const men=entities.filter(o=>o.animatorGraph&&!o.socket3d);men.forEach((o,i)=>{Object.assign(o,{x:(i%8*1.5-5.8)*64,y:(Math.floor(i/8)*2.6-3)*64});for(const p of o.animatorGraph.parameters)if(p.name===pose)p.default=true;({entities}=holdAsset(entities,[o.id],list[i],next))});
 assert.equal(new Set(men.map(o=>heldBy(entities,o.id).model3dId)).size,list.length);return entities;
};
const browser=await launch();
try{
 const jobs=(process.env.WARLIKE_JOBS||'japan:aim:0,france::24,russia:aim:48').split(',').map(j=>j.split(':'));
 for(const [nation,pose,from] of jobs){
  const scene=createCleanStarterScene3d().filter(o=>o.type!=='player'),camera=scene.find(o=>o.sceneCamera3d);Object.assign(camera,{x:0,y:7.6*64,elevation3d:4.6,rotation:180,rotationX3d:28,rotationZ3d:0});
  for(const o of scene)if(/sol|ground|plane|plateforme/i.test(o.name)||o.assetId==='primitive-platform')Object.assign(o,{x:-60*64,y:-60*64,w:120*64,depth3d:120*64});
  const folder=await exportScene({entities:[...scene,...squad(soldiers.find(s=>s.id.includes(nation)),armed.slice(+from,+from+24),pose)],mode:'3d',id:'squad'}),{server,origin}=await serve(folder);
  const page=await play(await browser.newContext({viewport:{width:1700,height:950}}),origin,{errors});await page.waitForTimeout(+(process.env.WARLIKE_WAIT||20000));await page.screenshot({path:path.join(out,nation+'-'+(pose||'repos')+'.png')});await page.close();server.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS squad-weapons-browser');
}finally{await browser.close()}
