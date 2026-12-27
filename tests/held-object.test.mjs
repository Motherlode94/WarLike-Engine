// « Weapon »: one soldier model for a whole squad, only what each one holds changes. Every soldier × every weapon.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prefab3d,get3dAsset,allAssets3d} from '../js/assets/catalog-3d.js';
import {ensureBundledModels,parseGlb} from '../js/assets/real-models-3d.js';
import {holdAsset,dropHeld,heldBy,holdableAssets} from '../js/core/held-object.js';
import {duplicateEntitySubtrees} from '../js/core/scene-graph-v2.js';
import {restingAnimatorState} from '../js/core/animator-graph.js';
import {sampleEntityRigPose,setHeldObjects,secondHandOf} from '../js/core/skeletal-animation.js';
await ensureBundledModels();
const soldiers=allAssets3d().filter(a=>a.animatorController==='warlike-soldier-controller'),weapons=holdableAssets(allAssets3d(),['Socket_Weapon']),W='warlike-tactical-weapon-',japan=soldiers.find(a=>a.id.includes('japan'));
test('the soldiers carry the name of their nation, all different',()=>{assert.equal(soldiers.length,16);assert.ok(soldiers.some(a=>a.nativePrefab.name==='Soldat · Japon'));assert.equal(new Set(soldiers.map(a=>a.nativePrefab.name)).size,16);assert.ok(soldiers.every(a=>/^\S+ · \S/.test(a.nativePrefab.name)))});
test('a squad: the same soldier copied, then a different weapon for each; the soldiers do not change',()=>{
 let entities=[{...prefab3d(japan.id,1,100,200),warScripts:[{scriptId:'x'}]}],next=2;
 ({entities,nextId:next}=holdAsset(entities,[1],get3dAsset(W+'roller-rifle'),next));const first=heldBy(entities,1);assert.equal(first.parentId,1);assert.equal(entities[0].animatorGraph.parameters.find(p=>p.name==='armed').default,true);assert.equal(restingAnimatorState(entities[0].animatorGraph).id,'armed');
 for(let i=0;i<4;i++){const made=duplicateEntitySubtrees(entities,[1],next);entities=made.entities;next=Math.max(...entities.map(o=>o.id))+1}
 const squad=entities.filter(o=>o.animatorGraph&&o.warScripts);assert.equal(squad.length,5);assert.equal(entities.length,10);const before=JSON.stringify(squad[2].warScripts)+squad[2].model3dId;
 for(const [i,w] of ['sniper-rifle','light-machine-gun','rocket-launcher','service-pistol','combat-knife'].entries()){
  const old=heldBy(entities,squad[i].id),made=holdAsset(entities,[squad[i].id],get3dAsset(W+w),next);assert.equal(made.nextId,next,'remplacée, pas ajoutée');entities=made.entities;const now=heldBy(entities,squad[i].id),want=get3dAsset(W+w).nativePrefab.components;
  assert.equal(now.id,old.id);assert.equal(now.model3dId,W+w);assert.deepEqual([now.w,now.h,now.depth3d,now.socket3d.offset],[want.w,want.h,want.depth3d,want.socket3d.offset]);assert.equal(now.name,get3dAsset(W+w).nativePrefab.name);
 }
 assert.equal(entities.length,10);assert.equal(JSON.stringify(squad[2].warScripts)+squad[2].model3dId,before);
 assert.equal(squad[4].animatorGraph.parameters.find(p=>p.name==='armed').default,false,'couteau : posture normale');assert.equal(squad[0].animatorGraph.parameters.find(p=>p.name==='armed').default,true,'les copies ne partagent pas leur Animator');
 // The whole squad at once, then nothing in the hands; a name given by the author is kept.
 heldBy(entities,1).name='Arme du chef';({entities}=holdAsset(entities,squad.map(o=>o.id),get3dAsset(W+'carbine'),next));assert.ok(squad.every(o=>heldBy(entities,o.id).model3dId===W+'carbine'));assert.equal(heldBy(entities,1).name,'Arme du chef');
 assert.equal(dropHeld(entities,squad.map(o=>o.id),'Socket_Weapon').entities.length,5);
});
test('every nation soldier with every weapon: barrel straight, free hand on the weapon, nothing through the head',()=>{
 const load=m=>{const b=readFileSync(new URL('../'+m.url.slice(2),import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))},sub=(a,b)=>a.map((v,i)=>v-b[i]),len=a=>Math.hypot(...a);
 const near=(p,a,b)=>{const d=sub(b,a),t=Math.max(0,Math.min(1,sub(p,a).reduce((s,v,i)=>s+v*d[i],0)/(d.reduce((s,v)=>s+v*v,0)||1)));return len(p.map((v,i)=>v-a[i]-d[i]*t))};
 const shapes=new Map(weapons.map(w=>{const g=load(w),points=[];for(const p of g.parts)for(let i=0;i<p.vertices.length;i+=60)points.push([0,1,2].map(k=>p.vertices[i+k]*g.normalizationScale+g.normalizationCenter[k]));return [w,points]}));let couples=0;
 for(const s of soldiers){const g=load(s),rig=g.rig,ix=Object.fromEntries(rig.nodes.map((n,i)=>[n.name,i])),owner=prefab3d(s.id,1,0,0);
  for(const w of weapons){const object=prefab3d(w.id,2,0,0);object.socket3d.targetId=1;setHeldObjects(new Map([[1,[object]]]));couples++;
   for(const name of ['Aim','Attack','Idle_Rifle','Walk_Rifle','Run_Rifle','Crouch_Rifle']){const clip=rig.animations.find(c=>c.name===name),p=sampleEntityRigPose(owner,g,{samples:[{clip,time:clip.duration*.35,weight:1,loop:true}]},[owner,object]),at=n=>p.world[ix[n]].slice(12,15),m=p.world[ix.Socket_Weapon],to=v=>[0,1,2].map(k=>m[k]*v[0]+m[4+k]*v[1]+m[8+k]*v[2]+m[12+k]),label=s.nativePrefab.name+' × '+w.name+' · '+name;
    if(name==='Aim')assert.ok(Math.acos(Math.min(1,m[10]/len([m[8],m[9],m[10]])))*180/Math.PI<2,label+' : canon de travers');
    const second=secondHandOf(object);if(second){const e=at('LeftForeArm'),h=at('LeftHand'),palm=h.map((v,i)=>v+(v-e[i])*.36),gap=near(palm,to([0,0,0]),to(second.position.map((v,i)=>v+object.socket3d.offset[i])));assert.ok(gap<.02,label+' : main gauche à '+(gap*100).toFixed(1)+' cm')}
    const head=at('Head'),top=[head[0],head[1]+.13,head[2]+.02];for(const v of shapes.get(w))assert.ok(near(to(v),head,top)>.085,label+' : l’arme traverse la tête');
   }}}
 setHeldObjects(null);assert.equal(couples,16*weapons.length);assert.ok(weapons.length>=80);
});
