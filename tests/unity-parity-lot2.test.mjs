// Unity parity lot 2 (29 Nov 2026): Capsule and Quad primitives, UI Image,
// Toggle Active State on the runtime's existing `enabled` flag.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {capsuleVerts,quadVerts} from '../js/core/viewport-3d.js';
import {get3dAsset,prefab3d} from '../js/assets/catalog-3d.js';
import {colliderGeometry3d} from '../js/core/collider-3d.js';
import {createSceneItem,sceneCreateItems} from '../js/core/editor-create-catalog.js';
import {activeSelf,setActiveSelf,syncActiveHierarchy} from '../js/core/active-hierarchy.js';
import {canonicalScene} from '../js/core/scene-contract.js';
import {state} from '../js/core/state.js';
import {workspace} from '../js/core/workspaces.js';
import {viewport3dSource} from './viewport-3d-source.mjs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('Capsule mesh fits the unit box with unit normals and round caps',()=>{
 const v=capsuleVerts();assert.equal(v.length%18,0,'whole triangles of position + normal');assert.ok(v.length/6>300);
 let top=-1,bottom=1,maxR=0;
 for(let i=0;i<v.length;i+=6){
  const [x,y,z,nx,ny,nz]=v.subarray(i,i+6);
  assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-5,'unit normal');
  assert.ok(Math.abs(y)<=.5+1e-6&&Math.hypot(x,z)<=.5+1e-6,'inside the unit box');
  top=Math.max(top,y);bottom=Math.min(bottom,y);maxR=Math.max(maxR,Math.hypot(x,z));
  // On a cap, the vertex lies on a hemisphere of radius .5 (x,z) / .25 (y).
  if(Math.abs(y)>.25+1e-6)assert.ok(Math.abs(Math.hypot(x/.5,(Math.abs(y)-.25)/.25,z/.5)-1)<1e-5,'cap is round');
 }
 assert.ok(Math.abs(top-.5)<1e-6&&Math.abs(bottom+.5)<1e-6&&Math.abs(maxR-.5)<1e-6);
 const q=quadVerts();assert.equal(q.length,36);
 for(let i=0;i<q.length;i+=6){assert.equal(q[i+2],0,'flat');assert.deepEqual([...q.subarray(i+3,i+6)],[0,0,-1],'faces the object forward axis')}
});

test('Capsule and Quad are real catalog primitives drawn by the renderer',()=>{
 assert.equal(get3dAsset('primitive-capsule')?.shape,'capsule');assert.equal(get3dAsset('primitive-quad')?.shape,'quad');
 assert.equal(prefab3d('primitive-capsule',1).meshShape,'capsule');
 const js=viewport3dSource();
 assert.match(js,/shape==='capsule'\)drawShape\(capsule,/);assert.match(js,/shape==='quad'\)drawShape\(quad,/);
});

test('Editor creates Capsule (1 × 2 × 1 m, capsule collider), Quad and UI Image',()=>{
 const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode},previousDocument=globalThis.document;
 const element=()=>({replaceChildren(){},append(){},setAttribute(){},classList:{add(){},remove(){},toggle(){}},style:{},dataset:{}});
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null};
 try{
  workspace.mode='3d';state.entities=[];state.selected=[];state.nextId=1;state.playing=false;
  const kinds=sceneCreateItems.flatMap(g=>g.items.map(i=>i[0]));
  for(const kind of ['capsule','quad','ui-image'])assert.ok(kinds.includes(kind),kind);
  assert.ok(createSceneItem('capsule'));const capsule=state.entities.at(-1);
  assert.deepEqual([capsule.w,capsule.h,capsule.depth3d,capsule.name,capsule.assetId],[64,128,64,'Capsule','primitive-capsule']);
  const g=colliderGeometry3d(capsule);assert.equal(g.shape,'capsule');assert.equal(g.radius,.5);assert.equal(g.halfHeight,.5);
  assert.ok(createSceneItem('quad'));const quad=state.entities.at(-1);
  assert.deepEqual([quad.w,quad.h,quad.depth3d,quad.collision3d],[64,64,2,false]);
  // Unity: GameObject > UI > Image without a Canvas creates the Canvas and an EventSystem.
  assert.ok(createSceneItem('ui-image'));{const auto=state.entities.at(-1),host=state.entities.find(e=>e.id===auto.parentId);assert.ok(host?.uiCanvas,'parented to a new Canvas');assert.equal(state.entities.filter(e=>e.eventSystem).length,1);assert.equal(state.entities.length,5)}
  assert.ok(createSceneItem('canvas'));const canvas=state.entities.at(-1);
  assert.ok(createSceneItem('ui-image'));const image=state.entities.at(-1);
  assert.deepEqual([image.parentId,image.uiElement.kind,image.uiElement.color,image.uiRect.sizeDelta],[canvas.id,'image','#ffffff',[100,100]]);
  workspace.mode='2d';assert.equal(createSceneItem('capsule'),false,'3D primitive refused in a 2D project');
 }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode;globalThis.document=previousDocument}
});

test('Toggle Active State uses the existing enabled flag and the scene contract',()=>{
 const menu=read('js/ui/unity-menubar.js'),inspector=read('js/ui/inspector.js'),hierarchy=read('js/ui/hierarchy-view.js');
 assert.match(menu,/function toggleActiveState\(\)/);assert.ok(menu.includes("'Alt+Shift+A'"));
 assert.match(menu,/if\(activate\)delete o\.enabled;else o\.enabled=false/,'active objects carry no extra field: old saves stay byte-identical');
 assert.match(inspector,/activeToggle\.checked=activeSelf\(o\)/);
 assert.match(inspector,/setActiveSelf\(o,activeToggle\.checked\)/);
 assert.match(inspector,/if\(state\.playing\)syncActiveHierarchy\(state\.entities\)/);
 const parent={id:1},child={id:2,parentId:1},branch=[parent,child];
 setActiveSelf(parent,false);syncActiveHierarchy(branch);
 assert.equal(activeSelf(child),true,'the checkbox reflects the local switch');
 assert.equal(child.enabled,false,'the disabled parent suppresses the child');
 setActiveSelf(child,false);syncActiveHierarchy(branch);
 setActiveSelf(parent,true);syncActiveHierarchy(branch);
 assert.equal(child.enabled,false,'the child stays disabled after its parent returns');
 setActiveSelf(child,true);syncActiveHierarchy(branch);
 assert.deepEqual(branch,[{id:1},{id:2,parentId:1}],'no activation fields leak into the restored scene');
 assert.match(hierarchy,/classList\.toggle\('is-inactive',object\.enabled===false\|\|inactiveByParent\.has\(object\.id\)\)/);
 assert.match(read('css/editor-hierarchy.css'),/\.is-inactive>/);
 // The canonical scene already maps this flag to GameObject.active.
 const scene=canonicalScene([{id:1,name:'A',type:'object',x:0,y:0,w:10,h:10},{id:2,name:'B',type:'object',x:0,y:0,w:10,h:10,enabled:false}]);
 const objects=scene.objects||scene.gameObjects||scene.entities;
 assert.deepEqual(objects.map(o=>o.active),[true,false]);
});
