import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {componentChoices,componentRemovalBlockers,removeObjectComponent,addObjectComponent} from '../js/core/component-definitions.js';
import {componentBrowserMatches,componentBrowserCategory,orderComponentBrowserOptions,unityComponentCategory,unityComponentCategories} from '../js/ui/component-browser.js';

test('Add Component exposes every Web component supported by the active mode',()=>{
 const source=readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8');
 assert.match(source,/const options=componentChoices\(workspace\.mode\)/);
 // The only entries left out are legacy ones (kept readable on old objects, replaced by their Unity component).
 assert.match(source,/componentChoices\(workspace\.mode\)\.filter\(d=>!d\.legacy\)/);
 for(const mode of ['2d','3d']){
  const choices=componentChoices(mode);
  assert.ok(choices.length>12);
  for(const id of ['webScripts','warScripts','sequence','animatorGraph','fxEmitter']){
   assert.ok(choices.some(d=>d.id===id),mode+' '+id);
  }
 }
});
test('search is accent-aware in French and searches descriptions/category/IDs',()=>{
 const options=componentChoices('3d');
 const fx=options.find(d=>d.id==='fxEmitter');
 assert.ok(fx);
 assert.equal(componentBrowserMatches(fx,'emetteur'),true);
 assert.equal(componentBrowserMatches(fx,'FXEMITTER'),true);
 assert.equal(componentBrowserMatches(fx,'ne correspond pas'),false);
 assert.equal(componentBrowserCategory(fx),fx.category);
});
test('suggested components appear first without hiding the others',()=>{
 const items=orderComponentBrowserOptions(componentChoices('3d'));
 assert.ok(items.findIndex(x=>x.id==='rigidbody3d')<items.findIndex(x=>x.id==='windZone'));
 assert.equal(items.length,componentChoices('3d').length);
 assert.equal(new Set(items.map(x=>x.id)).size,items.length);
});
test('component category and runtime are explicit',()=>{
 assert.equal(componentBrowserCategory({id:'rigidbody3d',name:'Rigidbody 3D'}),'Physique');
 assert.equal(componentBrowserCategory({id:'warScripts',name:'WarScript'}),'Scripts');
 const source=readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8');
 assert.match(source,/option\.runtime==='dotnet'/);
 assert.match(source,/Les composants déjà présents restent intacts/);
});

test('Unity categories separate physics, layout, animation and editable gameplay components',()=>{
 const options=componentChoices('3d').map(x=>({...x,runtime:'web'}));
 assert.equal(unityComponentCategory(options.find(x=>x.id==='rigidbody3d')),'Physics');
 assert.equal(unityComponentCategory(options.find(x=>x.id==='uiRect')),'Layout');
 assert.equal(unityComponentCategory(options.find(x=>x.id==='animatorGraph')),'Animation');
 const categories=unityComponentCategories(options);
 assert.ok(categories.includes('Physics')&&categories.includes('Rendering')&&categories.includes('Scripts'));
 assert.equal(new Set(options.map(x=>x.id)).size,options.length);
});
test('Add Component has category drill-down and no Script Studio navigation masquerading as component',()=>{
 const source=readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8');
 assert.match(source,/component-browser-folder/);
 assert.match(source,/activeCategory=category/);
 assert.match(source,/activeCategory=null;render\(\)/);
 assert.doesNotMatch(source,/options\.push\(\{id:'script'/);
 assert.match(source,/button\.onclick=\(\)=>attach\(option\)/);
});

test('2D constraints and force fields are in Physics 2D, not miscellaneous',()=>{
 for(const id of ['joint2d','effector2d'])assert.equal(unityComponentCategory(componentChoices('2d').find(d=>d.id===id)),'Physics 2D');
});

test('native catalogue keeps the Rigidbody, never confused with prefabs',()=>{
 const source=readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8');
 assert.match(source,/nativePrimaryKinds=new Set\(\['Rigidbody'\]\)/);
 assert.match(source,/owner\.csharpComponents\.push\(\{kind,/);
 assert.doesNotMatch(source,/prefab3d|createPrefab|prefabLibrary/);
});
test('catalogue has only Unity categories: no Movement, Vehicles or Gameplay',()=>{
 const source=readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/^\s*(Vehicles|Movement|Gameplay):\[/m);
 for(const [id,category] of [['navMeshSurface','Navigation'],['spriteRenderer2d','Rendering'],['tilemap2d','Tilemap'],['collider2d','Physics 2D'],['data-Rigidbody','Physics']])assert.equal(unityComponentCategory({id,name:id}),category);
 assert.match(source,/Physics:\['boxCollider','sphereCollider','capsuleCollider','meshCollider'/);
 assert.equal(unityComponentCategory({id:'controller3d',name:'Contrôleur de personnage 3D'}),'Miscellaneous','an unknown id is never a WarLike category');
});
test('portable components are explicitly Web; native only components remain .NET local',()=>{
 const source=readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8');
 const inspector=readFileSync(new URL('../js/ui/inspector.js',import.meta.url),'utf8');
 assert.match(source,/portableComponentKinds\.has\(kind\)/);
 assert.match(source,/runtime:portable\?'web':'dotnet'/);
 assert.match(source,/runtime:'web'/);
 assert.match(inspector,/portableComponentKinds\.has\(definition\.kind\)/);
 assert.match(source,/if\(owner\.csharpComponents\.some\(c=>c\.kind===kind\)\)return false/);
});

test('E03.2 searches accent-insensitive names and canonical nested categories',()=>{
 assert.equal(componentBrowserMatches({id:'collider3d',name:'Collision 3D'},'physics colliders'),true);
 assert.equal(componentBrowserMatches({id:'fxEmitter',name:'Émetteur FX'},'emetteur particules'),true);
 assert.equal(componentBrowserMatches({id:'fxEmitter',name:'Émetteur FX'},'emetteur gameplay'),false);
 assert.equal(componentBrowserMatches({id:'tilemap2d',name:'Carte'},'tilemap'),true);
 assert.equal(componentBrowserMatches({id:'collider3d',name:'Collision 3D'},'physics introuvable'),false);
});

test('E03.3 a collider required by its Rigidbody cannot be removed prematurely',()=>{
 // New objects get a Unity Box Collider, which Unity lets you remove from under a Rigidbody.
 const fresh={};assert.equal(addObjectComponent(fresh,'rigidbody3d','3d'),true);
 assert.ok(fresh.boxCollider);assert.deepEqual(componentRemovalBlockers(fresh,'boxCollider'),[]);
 // Older projects keep their WarLike Collider 3D and its dependency.
 const body={collider3d:{enabled:true,shape:'box'}};assert.equal(addObjectComponent(body,'rigidbody3d','3d'),true);
 assert.equal(body.boxCollider,undefined,'an object that already has a collider gets no second one');
 assert.deepEqual(componentRemovalBlockers(body,'collider3d'),['rigidbody3d']);
 assert.equal(removeObjectComponent(body,'collider3d'),false);
 assert.equal(removeObjectComponent(body,'rigidbody3d'),true);
 assert.equal(removeObjectComponent(body,'collider3d'),true);
 assert.deepEqual(componentRemovalBlockers({},'constructor'),[]);
});

test('script components can be added independently up to eight in both dimensions',()=>{
 for(const mode of ['2d','3d'])for(const kind of ['warScripts','webScripts']){
  const o={id:1};assert.equal(addObjectComponent(o,kind,mode),true);const first=o[kind][0];first.name='Mouvement';first.values={speed:1.5};
  assert.equal(addObjectComponent(o,kind,mode),true);assert.equal(o[kind][0],first);assert.equal(o[kind][0].values.speed,1.5);assert.notEqual(o[kind][0].scriptId,o[kind][1].scriptId);
  for(let i=2;i<8;i++)assert.equal(addObjectComponent(o,kind,mode),true);assert.equal(addObjectComponent(o,kind,mode),false);assert.equal(o[kind].length,8);assert.equal(new Set(o[kind].map(c=>c.scriptId)).size,8);
 }
});
