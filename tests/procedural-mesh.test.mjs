import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateExpression,validateRecipe,recipeValues,buildProceduralMesh,proceduralMeshToGlb,proceduralRecipeOfGlb,PROCEDURAL_SCHEMA} from '../js/core/procedural-mesh.js';
import {parseGlb} from '../js/assets/real-models-3d.js';

const recipe=(parts,params=[])=>({schema:PROCEDURAL_SCHEMA,name:'Test',params,parts});
const triangles=mesh=>mesh.batches.flatMap(b=>{const out=[];for(let i=0;i<b.positions.length;i+=9)out.push([0,3,6].map(k=>b.positions.slice(i+k,i+k+3)));return out});
// Every face of a convex closed shape looks away from its centre (front faces are counter-clockwise, as in glTF).
function outward(mesh,centre){
 let bad=0;for(const [a,b,c] of triangles(mesh)){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const m=[(a[0]+b[0]+c[0])/3-centre[0],(a[1]+b[1]+c[1])/3-centre[1],(a[2]+b[2]+c[2])/3-centre[2]];if(Math.hypot(...n)>1e-12&&n[0]*m[0]+n[1]*m[1]+n[2]*m[2]<=0)bad++}
 return bad;
}

test('expressions: parameters, operators, functions; nothing else runs', () => {
 assert.equal(evaluateExpression('height*0.5+1',{height:4}),3);
 assert.equal(evaluateExpression('-(a-b)/2',{a:1,b:5}),2);
 assert.equal(evaluateExpression('max(2, min(a, 9))',{a:12}),9);
 assert.ok(Math.abs(evaluateExpression('sin(90)')-1)<1e-12);
 for(const bad of ['alert(1)','a.b','constructor','1/0','x','(1+2','1 2'])assert.throws(()=>evaluateExpression(bad,{a:1}),bad);
});

test('recipes: validation, values clamped to the parameter range', () => {
 assert.throws(()=>validateRecipe({name:'x'}),/schema/);
 assert.throws(()=>validateRecipe(recipe([{type:'teapot'}])),/inconnu/);
 assert.throws(()=>validateRecipe(recipe([],[{id:'sin',value:1}])),/Paramètre invalide/);
 const r=recipe([],[{id:'h',value:2,min:1,max:5}]);
 assert.deepEqual(recipeValues(r,{h:9}),{h:5});assert.deepEqual(recipeValues(r,{h:'x'}),{h:2});
});

test('primitives are closed and face outwards (box, cylinder, cone, sphere, lathe, sweep)', () => {
 const cases=[
  [{type:'box',size:[2,1,3]},[0,0,0]],
  [{type:'cylinder',radius:.5,height:2,segments:10},[0,1,0]],
  [{type:'cylinder',radius:.5,radiusTop:0,height:1,segments:7},[0,.3,0]],
  [{type:'sphere',radius:1,segments:10,rings:7},[0,0,0]],
  [{type:'revolve',profile:[[0,0],[1,0],[1,2],[0,2]],segments:12},[0,1,0]],
  [{type:'extrude',shape:{rect:[.4,.2]},path:[[0,0,0],[3,0,0]]},[1.5,0,0]],
  [{type:'extrude',shape:{circle:.3,segments:9},path:{line:2,axis:'z'}},[0,0,1]],
 ];
 for(const [part,centre] of cases){const mesh=buildProceduralMesh(recipe([part]));assert.equal(outward(mesh,centre),0,JSON.stringify(part))}
 const box=buildProceduralMesh(recipe([{type:'box',size:[2,1,3],at:[1,.5,0]}]));
 assert.deepEqual(box.bounds.size,[2,1,3]);assert.deepEqual(box.bounds.min,[0,0,-1.5]);
});

test('repeat along a path and by steps; same seed, same model', () => {
 const fence=recipe([{type:'repeat',count:'n',path:[[0,0,0],['len',0,0]],part:{type:'box',size:[.1,1,.1]}}],[{id:'n',value:5},{id:'len',value:4}]);
 const mesh=buildProceduralMesh(fence);
 assert.equal(triangles(mesh).length,5*12);assert.ok(Math.abs(mesh.bounds.size[0]-4.1)<1e-9);
 const rocky=recipe([{type:'sphere',radius:1,noise:.3}]);rocky.seed=4;
 assert.deepEqual(buildProceduralMesh(rocky).batches[0].positions,buildProceduralMesh(rocky).batches[0].positions);
 rocky.seed=5;const other=buildProceduralMesh(rocky);rocky.seed=4;assert.notDeepEqual(other.batches[0].positions,buildProceduralMesh(rocky).batches[0].positions);
 assert.throws(()=>buildProceduralMesh(recipe([{type:'repeat',count:512,step:[1,0,0],part:{type:'sphere',segments:128,rings:128}}])),/trop détaillé/);
});

test('GLB: read back by the engine loader, one material per colour, recipe kept for later edits', () => {
 const r=recipe([{type:'box',size:[1,1,1],color:'#ff0000'},{type:'cylinder',radius:.2,height:2,at:[2,0,0],color:'#00ff00'}],[{id:'h',value:2}]);
 const mesh=buildProceduralMesh(r),glb=proceduralMeshToGlb(mesh,{recipe:r,name:'Test'});
 const parsed=parseGlb(glb);
 assert.ok(parsed&&parsed.parts?.length>=1,'the engine parses it');
 const kept=proceduralRecipeOfGlb(glb);assert.equal(kept.recipe.name,'Test');assert.deepEqual(kept.values,{h:2});
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,new DataView(glb).getUint32(12,true))));
 assert.equal(json.materials.length,2);assert.equal(json.meshes[0].primitives.length,2);
});

test('the example generators of assets/procedural build and stay small', () => {
 const index=JSON.parse(readFileSync(new URL('../assets/procedural/index.json',import.meta.url),'utf8'));
 assert.ok(index.recipes.length>=6);
 for(const file of index.recipes){
  const r=JSON.parse(readFileSync(new URL('../assets/procedural/'+file,import.meta.url),'utf8'));
  const mesh=buildProceduralMesh(r);assert.ok(mesh.vertexCount<20000,file+': '+mesh.vertexCount);
  assert.ok(mesh.bounds.size.every(v=>v>0)&&mesh.bounds.min[1]>-0.15*mesh.bounds.size[1],file+' stands on the ground: '+JSON.stringify(mesh.bounds));
  // The extremes of every parameter still build.
  for(const p of r.params)for(const v of [p.min,p.max])buildProceduralMesh(r,{[p.id]:v});
  assert.ok(parseGlb(proceduralMeshToGlb(mesh,{recipe:r})).parts.length>=1,file);
 }
});

import {setProceduralValue,getProceduralValue,proceduralModelOf} from '../js/core/procedural-runtime.js';
import {model3dById} from '../js/assets/real-models-3d.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {evaluateDataExpression,dataNodePorts,dataOperations} from '../js/core/blueprint-ports.js';
import {sequenceInstructions} from '../js/core/logic-sequences.js';
const column=()=>({schema:PROCEDURAL_SCHEMA,name:'Pilier',params:[{id:'height',value:2,min:1,max:6}],parts:[{type:'box',size:[1,'height',1],at:[0,'height/2',0]}]});
const pillar=()=>({id:1,name:'Pilier',type:'mesh3d',x:0,y:0,w:64,h:128,depth3d:64,elevation3d:0,proceduralModel:{recipe:column(),values:{height:2}}});

test('procedural objects: a new value rebuilds the model, keeps the spot, real size; same values reuse the model', () => {
 const o=pillar();
 assert.equal(setProceduralValue(o,'height',4),4);
 assert.ok(model3dById(o.model3dId)?.file,'a model of the session');
 assert.deepEqual([o.w,o.h,o.depth3d,o.x+o.w/2,o.y+o.depth3d/2],[64,256,64,32,32]);
 const first=o.model3dId;setProceduralValue(o,'height',2);setProceduralValue(o,'height',4);assert.equal(o.model3dId,first,'cached');
 assert.equal(setProceduralValue(o,'height',99),6,'clamped to the parameter range');assert.equal(getProceduralValue(o,'height'),6);
 assert.throws(()=>setProceduralValue(o,'width',1),/Paramètre inconnu/);
 assert.throws(()=>setProceduralValue({name:'Caisse'},'height',1),/pas un modèle procédural/);
 assert.equal(proceduralModelOf({proceduralModel:{recipe:{}}}),null);
});

test('WarScript Procedural.Set / Get and Blueprint « Modèle procédural » nodes', () => {
 const o=pillar(),s={id:2,name:'Script',type:'object',x:0,y:0,w:10,h:10,visible:false,warScripts:[{scriptId:'p',enabled:true,values:{},unityAxes:true}]};
 const source=`using UnityEngine;
public class Grow : MonoBehaviour {
    public float before; public float after;
    void Start() {
        GameObject p = GameObject.Find("Pilier");
        before = Procedural.Get(p, "height");
        after = Procedural.Set(p, "height", 5f);
    }
}`;
 const ctx={mode:'3d',entities:[o,s],project:{id:'p',scripts:[{id:'p',name:'Grow.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,ctx);rt.late();
 assert.deepEqual(rt.errors,[]);
 const f=s.warScripts[0].runtime.fields;assert.deepEqual([f.before,f.after],[2,5]);assert.equal(o.h,320);
 assert.ok(dataOperations.proceduralValue);assert.ok(sequenceInstructions.includes('proceduralSet'));
 const expr={$expr:'proceduralValue',type:dataNodePorts({kind:'data',op:'proceduralValue'}).outputs[0].type,property:'height',inputs:{object:{entityId:1}}};
 assert.equal(evaluateDataExpression(expr,{entities:[o]}),5);
});

import {carryRegisteredComponents} from '../js/core/component-import.js';
test('scene JSON import keeps a valid procedural recipe, drops an invalid one', () => {
 const ok={},bad={};
 carryRegisteredComponents({proceduralModel:{recipe:column(),values:{height:3}}},ok);
 assert.deepEqual(ok.proceduralModel,{recipe:column(),values:{height:3}});
 carryRegisteredComponents({proceduralModel:{recipe:{schema:'x'}}},bad);
 assert.equal(bad.proceduralModel,undefined);
});

import {importedModels3d} from '../js/assets/real-models-3d.js';
test('a script animating a parameter keeps a bounded number of models (older ones are released)', () => {
 const r=column();r.params[0].max=1000;const o={id:5,name:'Animé',type:'mesh3d',x:0,y:0,w:64,h:64,depth3d:64,proceduralModel:{recipe:r,values:{height:2}}};
 const session=()=>[...importedModels3d.values()].filter(a=>a.sessionOnly).length,before=session();
 for(let i=0;i<100;i++)setProceduralValue(o,'height',3+i*.5);
 assert.ok(session()-before<=65,'models kept: '+(session()-before));
 assert.ok(model3dById(o.model3dId),'the model in use is never released');
});

test('loft: ordered sections, parameter expressions, caps, transforms and GLB recipe roundtrip',()=>{
 const ring=y=>[[-1,y,-1],[-1,y,1],[1,y,1],[1,y,-1]];
 const part={type:'loft',sections:[ring(0),ring('height')],color:'#abcdef'};
 const r=recipe([part],[{id:'height',value:2,min:1,max:4}]);
 const mesh=buildProceduralMesh(r);
 assert.deepEqual(mesh.bounds.size,[2,2,2]);assert.equal(mesh.vertexCount,48);
 assert.equal(outward(mesh,[0,1,0]),0);
 assert.deepEqual(buildProceduralMesh(r,{height:4}).bounds.size,[2,4,2]);
 assert.equal(buildProceduralMesh(recipe([{...part,sections:[ring(0),ring(2)],caps:false}])).vertexCount,24);
 assert.equal(buildProceduralMesh(recipe([{...part,sections:[ring(0),ring(2)],closed:false}])).vertexCount,18);
 assert.deepEqual(buildProceduralMesh(recipe([{...part,sections:[ring(0),ring(2)],at:[3,0,0],scale:[2,1,1]}])).bounds.min,[1,0,-1]);
 const glb=proceduralMeshToGlb(mesh,{recipe:r});
 assert.deepEqual(proceduralRecipeOfGlb(glb).recipe,r);
 assert.ok(parseGlb(glb).parts.length);
});
test('loft: malformed topology, invalid expressions and cumulative mesh limits are rejected',()=>{
 const ring=[[0,0,0],[1,0,0],[0,0,1]],top=ring.map(([x,y,z])=>[x,y+1,z]);
 const valid={type:'loft',sections:[ring,top]};
 for(const sections of [[],[ring],[ring,top.slice(1)],[ring,[[0,0,0],[1,0,0],[0,1]]],[ring,[[0,0,0],[1,0,0],[0,0,null]]],Array(257).fill(ring),Array(2).fill(Array(257).fill([0,0,0]))]){
  assert.throws(()=>validateRecipe(recipe([{...valid,sections}])),/Loft/);
 }
 assert.throws(()=>validateRecipe(recipe([{...valid,closed:'false'}])),/Loft/);
 assert.throws(()=>buildProceduralMesh(recipe([{...valid,sections:[ring,[[0,0,0],[1,0,0],[0,'1/0',1]]]}])),/non fini/);
 const large=Array.from({length:256},(_,j)=>Array.from({length:256},(_,i)=>[Math.cos(i*Math.PI/128),j,Math.sin(i*Math.PI/128)]));
 assert.throws(()=>buildProceduralMesh(recipe([{type:'loft',sections:large}])),/trop détaillé/);
 assert.throws(()=>buildProceduralMesh(recipe([{type:'repeat',count:512,part:{type:'loft',sections:Array.from({length:30},(_,y)=>ring.map(([x,_,z])=>[x,y,z]))}}])),/trop détaillé/);
});

test('box bevel: optional, parametric, bounded and compatible with the original sharp box',()=>{
 const sharp={type:'box',size:[2,3,4]};
 const plain=buildProceduralMesh(recipe([sharp]));
 assert.deepEqual(buildProceduralMesh(recipe([{...sharp,bevel:0}])),plain);
 const r=recipe([{...sharp,bevel:'edge'}],[{id:'edge',value:.12,min:0,max:.5}]);
 for(const size of [[2,3,4],[4,2,3],[4,3,2],[2,2,2]])for(const edge of [.01,.12,.25,.4,.5]){
  const mesh=buildProceduralMesh(recipe([{...sharp,size,bevel:edge}]));
  assert.deepEqual(mesh.bounds.size,size);assert.equal(outward(mesh,[0,0,0]),0);
  assert.ok(mesh.batches.every(b=>b.positions.every(Number.isFinite)));
 }
 assert.ok(buildProceduralMesh(r).vertexCount>plain.vertexCount);
 const mesh=buildProceduralMesh(r);
 assert.ok(mesh.batches[0].positions.some((v,i,a)=>i%3===0&&Math.abs(v-(1-.24))<1e-12&&a[i+1]===1.5));
 assert.deepEqual(proceduralRecipeOfGlb(proceduralMeshToGlb(mesh,{recipe:r})).recipe,r);
 assert.deepEqual(buildProceduralMesh(recipe([{...sharp,bevel:-1}])),plain);
 assert.deepEqual(buildProceduralMesh(recipe([{...sharp,bevel:1}])).batches,buildProceduralMesh(recipe([{...sharp,bevel:.5}])).batches);
});
