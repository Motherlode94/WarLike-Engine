// « Weapon »: one soldier model for a whole squad, only what each one holds changes. Every soldier × every weapon.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prefab3d,get3dAsset,allAssets3d} from '../js/assets/catalog-3d.js';
import {ensureBundledModels,parseGlb} from '../js/assets/real-models-3d.js';
import {holdAsset,dropHeld,heldBy,holdableAssets} from '../js/core/held-object.js';
import {duplicateEntitySubtrees} from '../js/core/scene-graph-v2.js';
import {restingAnimatorState} from '../js/core/animator-graph.js';
import {sampleEntityRigPose,setHeldObjects,secondHandOf,carryOf,heldAnchor,skeletalClips} from '../js/core/skeletal-animation.js';
import {registerAnimationLibrary,animationSetsOf} from '../js/core/animation-sets.js';
await ensureBundledModels();
const soldiers=allAssets3d().filter(a=>a.animatorController==='warlike-soldier-controller'),weapons=holdableAssets(allAssets3d(),['Socket_Weapon']),W='warlike-tactical-weapon-',japan=soldiers.find(a=>a.id.includes('japan'));
const load=m=>{const b=readFileSync(new URL('../'+m.url.slice(2),import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
registerAnimationLibrary('warlike-weapon-animations',load(get3dAsset('warlike-weapon-animations')).rig);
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
 assert.equal(squad[4].animatorGraph.parameters.find(p=>p.name==='armed').default,true);assert.deepEqual(squad.map(o=>o.animationSet.set),['Precision','MachineGun','Launcher','Pistol','Melee']);assert.equal(squad[0].animatorGraph.parameters.find(p=>p.name==='armed').default,true,'les copies ne partagent pas leur Animator');
 // The whole squad at once, then nothing in the hands; a name given by the author is kept.
 heldBy(entities,1).name='Arme du chef';({entities}=holdAsset(entities,squad.map(o=>o.id),get3dAsset(W+'carbine'),next));assert.ok(squad.every(o=>heldBy(entities,o.id).model3dId===W+'carbine'));assert.equal(heldBy(entities,1).name,'Arme du chef');
 assert.equal(dropHeld(entities,squad.map(o=>o.id),'Socket_Weapon').entities.length,5);assert.ok(squad.every(o=>!o.animationSet&&o.animatorGraph.parameters.find(p=>p.name==='armed').default===false),'mains vides : posture normale');
});
test('every nation soldier with every weapon: barrel straight, both hands on the weapon, nothing through the head',()=>{
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),len=a=>Math.hypot(...a);
 const near=(p,a,b)=>{const d=sub(b,a),t=Math.max(0,Math.min(1,sub(p,a).reduce((s,v,i)=>s+v*d[i],0)/(d.reduce((s,v)=>s+v*v,0)||1)));return len(p.map((v,i)=>v-a[i]-d[i]*t))};
 const shapes=new Map(weapons.map(w=>{const g=load(w),points=[];for(const p of g.parts)for(let i=0;i<p.vertices.length;i+=60)points.push([0,1,2].map(k=>p.vertices[i+k]*g.normalizationScale+g.normalizationCenter[k]-(w.nativePrefab.components.socket3d.offset[k])));return [w,points]}));let couples=0;const bad=[];
 for(const s of soldiers){const g=load(s),rig=g.rig,ix=Object.fromEntries(rig.nodes.map((n,i)=>[n.name,i]));
  for(const w of weapons){const entities=holdAsset([prefab3d(s.id,1,0,0)],[1],w,2).entities,[owner,object]=entities,clips=skeletalClips(owner,rig);setHeldObjects(new Map([[1,[object]]]));couples++;
   for(const name of ['Aim','Attack','Aim_Walk','Reload','Idle_Rifle','Walk_Rifle','Run_Rifle','Crouch_Rifle']){const clip=clips.find(c=>c.name===name);if(!clip){assert.ok(name==='Reload'&&/Melee|Throw|Shield/.test(owner.animationSet.set),w.name+' '+name);continue}
    const p=sampleEntityRigPose(owner,g,{samples:[{clip,time:clip.duration*.35,weight:1,loop:true}]},entities),at=n=>p.world[ix[n]].slice(12,15),{matrix:m,offset}=heldAnchor(owner,rig,p,object),to=v=>{const l=v.map((x,k)=>x+offset[k]);return [0,1,2].map(k=>m[k]*l[0]+m[4+k]*l[1]+m[8+k]*l[2]+m[12+k])},label=s.nativePrefab.name+' × '+w.name+' · '+name,set=owner.animationSet.set;
    if(name==='Aim'&&!/Melee|Throw/.test(set)){const e=Math.acos(Math.min(1,m[10]/len([m[8],m[9],m[10]])))*180/Math.PI;if(e>4)bad.push(label+' : canon de travers '+e.toFixed(1))}
    const grip=to(object.socket3d.offset.map(v=>-v)),palm=side=>{const e=at(side+'ForeArm'),h=at(side+'Hand');return h.map((v,i)=>v+(v-e[i])*.36)};
    if(carryOf(object)&&len(sub(palm('Right'),grip))>.02)bad.push(label+' : main droite à '+(len(sub(palm('Right'),grip))*100).toFixed(1)+' cm');
    const second=secondHandOf(object);if(second&&name!=='Reload'){const gap=near(palm('Left'),grip,to(second.position));if(gap>.035)bad.push(label+' : main gauche à '+(gap*100).toFixed(1)+' cm')}
    const head=at('Head'),top=[head[0],head[1]+.13,head[2]+.02];let clear=9;for(const v of shapes.get(w))clear=Math.min(clear,near(to(v),head,top));if(clear<.07)bad.push(label+' : arme dans la tête ('+(clear*100).toFixed(1)+' cm)');
   }}}
 setHeldObjects(null);assert.equal(couples,16*weapons.length);assert.ok(weapons.length>=80);if(process.env.SHOW)console.log(bad.join('\n'));assert.deepEqual(bad.slice(0,12),[],bad.length+' défauts');
});
test('the animation database serves every humanoid, and only the clips of the chosen kind of weapon change',()=>{
 const id='warlike-weapon-animations';assert.deepEqual(animationSetsOf(id).map(s=>s[0]),['Rifle','Precision','Pistol','Launcher','MachineGun','Melee','Throw','Shield']);
 for(const model of ['warlike-military-fluvia-rifleman','warlike-meshy-characters-nations-japan-jsdf-soldier-japan-jsdf-soldier-animated','quaternius-ual1-mannequin']){
  const g=load(get3dAsset(model)),owner={id:1,name:model,model3dId:model,w:64,h:115,depth3d:40},own=skeletalClips(owner,g.rig);assert.equal(own,g.rig.animations,'sans jeu : rien ne change');
  for(const [set] of animationSetsOf(id)){owner.animationSet={library:id,set};const clips=skeletalClips(owner,g.rig);assert.notEqual(clips,own);const aim=clips.find(c=>c.name==='Aim');assert.ok(aim&&aim!==own.find(c=>c.name==='Aim'),model+' '+set);assert.equal(clips.find(c=>c.name==='Jump'),own.find(c=>c.name==='Jump'));assert.equal(skeletalClips(owner,g.rig),clips,'calculé une fois');const pose=sampleEntityRigPose(owner,g,{samples:[{clip:aim,time:.3,weight:1,loop:true}]},[owner]);assert.ok(pose.world.every(m=>m.every(Number.isFinite)))}
  if(!own.some(c=>c.name==='Idle_Rifle')&&own.some(c=>c.name==='Idle'))assert.notEqual(skeletalClips(owner,g.rig).find(c=>c.name==='Idle'),own.find(c=>c.name==='Idle'),'Idle remplacé quand il n’y a pas de Idle_Rifle');
 }
});
