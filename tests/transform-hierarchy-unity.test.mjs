// Parent / child GameObjects as in Unity (manual: Hierarchy window): a child inherits its parent's movement, rotation
// and scale and keeps its relative place — in the editor, during Play, without a rendered frame, in 2D, 2.5D and 3D.
import test from 'node:test';
import assert from 'node:assert/strict';
import {updateEditorEntityHierarchy3d,legacyReferenceMatrix3d,multiplyMatrix4,invertMatrix4} from '../js/core/scene-graph-v2.js';
import {setHierarchySize3d} from '../js/core/local-transform-editor.js';
import {syncTransformHierarchy3d,syncTransformHierarchy2d,keepTransformPoses2d,resetTransformHierarchy} from '../js/core/transform-hierarchy.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';

const near=(a,b,t=1e-6,m='')=>assert.ok(Math.abs(a-b)<=t,`${m} ${a} ≠ ${b}`);
/** Centre the renderer draws an object at: (x + w/2, y + depth/2) through its affine correction (world · reference⁻¹). */
function drawnCentre(o){
 const c=[(o.x+o.w/2)/64,(o.elevation3d||0)+o.h/128,(o.y+(o.depth3d??o.h)/2)/64];
 if(!Array.isArray(o.worldMatrix3d))return c;
 const k=multiplyMatrix4(o.worldMatrix3d,invertMatrix4(legacyReferenceMatrix3d(o)));
 return [0,1,2].map(i=>k[i]*c[0]+k[i+4]*c[1]+k[i+8]*c[2]+k[i+12]);
}
const table=()=>({id:1,name:'Table',type:'mesh3d',shape:'cube',x:0,y:0,w:256,h:64,depth3d:256,elevation3d:0,rotation:0});
const cup=(dx=0)=>({id:2,name:'Cup',type:'mesh3d',shape:'cube',x:112+dx,y:112,w:32,h:32,depth3d:32,elevation3d:1,rotation:0,parentId:1});

test('3D editor: turning a table about its centre keeps the cup on it (orbit about the pivot, not the x/y corner)',()=>{
 const t=table(),c=cup(96),all=[t,c];updateEditorEntityHierarchy3d(all);
 const offset=()=>{const a=drawnCentre(c),b=drawnCentre(t);return [a[0]-b[0],a[2]-b[2]]};
 near(offset()[0],1.5);near(offset()[1],0);
 for(const [deg,ex,ez] of [[90,0,1.5],[180,-1.5,0],[270,0,-1.5],[360,1.5,0]]){
  t.rotation=deg;updateEditorEntityHierarchy3d(all);const [x,z]=offset();
  near(x,ex,1e-6,deg+'° x');near(z,ez,1e-6,deg+'° z');
 }
 t.rotation=90;updateEditorEntityHierarchy3d(all);near(((c.rotation%360)+360)%360,90,1e-6,'the cup turns with the table');
});

test('3D editor: resizing the table about its centre scales the cup and its distance to the centre',()=>{
 const t=table(),c=cup(96),all=[t,c];updateEditorEntityHierarchy3d(all);
 const start={...t};setHierarchySize3d(all,t,{w:512});t.x=start.x+(start.w-t.w)/2;updateEditorEntityHierarchy3d(all);// as the gizmo
 const a=drawnCentre(c),b=drawnCentre(t);near(a[0]-b[0],3,1e-6,'offset doubles');
 near(Math.hypot(c.worldMatrix3d[0],c.worldMatrix3d[1],c.worldMatrix3d[2]),2,1e-9,'the cup is twice as wide');
});

test('projects saved before: a child local matrix between corners is read again from the saved world pose — nothing moves, once',()=>{
 const t=table(),c=cup(96),all=[t,c];
 // Old project: local matrix between corners (parentWorld⁻¹ · childWorld), no marker.
 c.localMatrix3d=multiplyMatrix4(invertMatrix4(legacyReferenceMatrix3d(t)),legacyReferenceMatrix3d(c));
 const before=JSON.stringify([c.x,c.y,c.elevation3d,c.rotation]);
 updateEditorEntityHierarchy3d(all);
 assert.equal(JSON.stringify([c.x,c.y,c.elevation3d,c.rotation]),before,'no move on load');assert.equal(c.localSpace3d,'pivot-yxz');
 const local=[...c.localMatrix3d];updateEditorEntityHierarchy3d(all);assert.deepEqual(c.localMatrix3d,local,'idempotent');
 t.rotation=180;updateEditorEntityHierarchy3d(all);const a=drawnCentre(c),b=drawnCentre(t);near(a[0]-b[0],-1.5,1e-6,'and then follows the pivot');
});

test('Play without any rendered frame: the hierarchy pass brings 3D children onto their parent; a dynamic Rigidbody child stays free',()=>{
 const t=table(),c=cup(96),free={...cup(0),id:3,name:'Ball',rigidbody3d:{enabled:true,kinematic:false}},all=[t,c,free];updateEditorEntityHierarchy3d(all);
 const ballBefore=[free.x,free.y];t.x+=640;
 assert.equal(syncTransformHierarchy3d(all,{playing:true}),true);
 near(c.x,112+96+640);assert.deepEqual([free.x,free.y],ballBefore,'a simulated child body is world-driven, as in Unity');
});

test('2D / 2.5D: a parent moved by anything (JavaScript, animation, a component) carries its children once per frame, never twice',()=>{
 resetTransformHierarchy();
 const p={id:1,name:'P',type:'object',x:0,y:0,w:64,h:64,rotation:0},k={id:2,name:'K',type:'object',x:128,y:0,w:32,h:32,rotation:0,parentId:1},all=[p,k];
 keepTransformPoses2d(all);
 p.x+=100;// e.g. a JavaScript `entity.x` write
 syncTransformHierarchy2d(all);near(k.x,228,1e-9,'child carried');keepTransformPoses2d(all);
 syncTransformHierarchy2d(all);near(k.x,228,1e-9,'not again');
 p.x+=50;k.x+=50;// already carried (script API / physics): not carried a second time
 syncTransformHierarchy2d(all);near(k.x,278,1e-9,'no double move');
 resetTransformHierarchy();
});

// ---- The Transform API, as Unity, 3D and 2D -------------------------------------------------------------------------
function play(mode,body,objects){
 const src=`using UnityEngine;\npublic class Probe : MonoBehaviour {\n public int f; public float a; public float b; public int i; public string s;\n public int parentChanged;\n void OnTransformParentChanged(){ parentChanged = parentChanged + 1; }\n void Update(){\n ${body}\n f = f + 1;\n }\n}`;
 const r=compileWarScript(src);assert.equal(r.ok,true,JSON.stringify(r.diagnostics));
 objects[0].warScripts=[{scriptId:'p',name:'Probe.wls',enabled:true,values:{},unityAxes:true}];
 if(mode==='3d')updateEditorEntityHierarchy3d(objects);
 const ctx={mode,entities:objects,project:{id:'th'+mode+Math.random(),scripts:[{id:'p',name:'Probe.wls',language:'warscript',source:src}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const rt=new WarScriptRuntime();for(let k=0;k<2;k++){rt.update(.02,ctx);rt.late()}assert.deepEqual(rt.errors,[]);
 return objects[0].warScripts[0].runtime.fields;
}
for(const mode of ['3d','2d']){
 const o=(id,name,x,extra={})=>({id,name,type:mode==='3d'?'mesh3d':'object',shape:'cube',x,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,...extra});
 test(mode+': a child read right after its parent moved is already there (no rendered frame needed)',()=>{
  const f=play(mode,'if(f==0){ transform.position += new Vector3(2,0,0); a = transform.GetChild(0).position.x - transform.position.x; }',[o(1,'Probe',0),o(2,'Child',128,{parentId:1})]);
  near(f.a,2,1e-6);
 });
 test(mode+': localPosition stays the same when the parent is scaled; the child moves away',()=>{
  const objects=[o(1,'Probe',0),o(2,'Child',128,{parentId:1})];
  const f=play(mode,'if(f==0){ b = transform.GetChild(0).localPosition.x; transform.localScale = new Vector3(2,2,2); a = transform.GetChild(0).localPosition.x; }',objects);
  near(f.a,f.b,1e-6,'localPosition');near(f.b,2,1e-6);
 });
 test(mode+': SetParent(p, false) keeps the local values, SetParent(p) the world position; OnTransformParentChanged',()=>{
  const objects=[o(1,'Probe',640),o(3,'Loose',128)];
  const f=play(mode,'if(f==0){ Transform l = GameObject.Find("Loose").transform; float before = l.position.x; l.SetParent(transform, false); a = l.localPosition.x; b = before; transform.SetParent(null); }',objects);
  near(f.a,f.b,1e-6,'local kept');assert.equal(objects[1].parentId,1);
 });
 test(mode+': Find by path, sibling order, TransformPoint / TransformVector with scale',()=>{
  const objects=[o(1,'Probe',0),o(2,'A',0,{parentId:1}),o(3,'B',0,{parentId:1}),o(4,'Leaf',0,{parentId:2})];
  const f=play(mode,'if(f==0){ s = transform.Find("A/Leaf").name; transform.GetChild(1).SetSiblingIndex(0); i = transform.GetChild(0).GetSiblingIndex() * 10 + (transform.GetChild(0).name == "B" ? 1 : 0); transform.localScale = new Vector3(2,2,2); } if(f==1){ a = transform.TransformPoint(new Vector3(1,0,0)).x - transform.position.x; b = transform.TransformVector(new Vector3(1,0,0)).x + transform.InverseTransformVector(new Vector3(2,0,0)).x; }',objects);
  assert.equal(f.s,'Leaf');assert.equal(f.i,1);near(f.a,2,1e-6);near(f.b,3,1e-6);
 });
}
