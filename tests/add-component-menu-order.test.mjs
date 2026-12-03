import test from 'node:test';
import assert from 'node:assert/strict';
import {componentChoices} from '../js/core/component-definitions.js';
import {unityComponentCategory,unityComponentCategories,componentCategoryOrder,componentShapePresets,componentBrowserMatches,componentSearchAliases,nativeComponentName,rankComponentBrowserOptions,unityComponentNames} from '../js/ui/component-browser.js';
import {componentMenuPath,componentMenuChildren,componentMenuGroupItems,componentFolderCategories} from '../js/ui/component-menu-tree.js';

const nativeKinds=['Rigidbody'];
// The same entries the picker builds, without the DOM.
const menu=mode=>[...componentChoices(mode).filter(d=>!d.legacy).map(d=>({...d,name:unityComponentNames[d.id]||d.name,cardTitle:d.name})),...(mode==='3d'?[{id:'light',name:'Light'}]:[{id:'light2d',name:'Light 2D'}]),{id:'audio',name:'Audio Source'},...componentShapePresets({},mode),...nativeKinds.map(kind=>({id:'data-'+kind,name:nativeComponentName(kind,true)}))];
const pathOf=option=>componentMenuPath(option,unityComponentCategory(option));

test('Miscellaneous only holds what Unity files there',()=>{
 assert.deepEqual(menu('2d').filter(option=>unityComponentCategory(option)==='Miscellaneous').map(option=>option.id),['windZone']);
 assert.deepEqual(menu('3d').filter(option=>unityComponentCategory(option)==='Miscellaneous').map(option=>option.id).sort(),['billboard','windZone']);
});

test('Unity categories list their components directly, in alphabetical order, under Unity names',()=>{
 assert.deepEqual([...componentFolderCategories],[]);
 for(const mode of ['2d','3d']){
  const options=menu(mode);
  for(const category of unityComponentCategories(options).filter(c=>!componentFolderCategories.includes(c))){
   const children=componentMenuChildren(options,category,pathOf,{flat:true}),members=options.filter(option=>pathOf(option)[0]===category);
   assert.deepEqual(children.groups,[],mode+' '+category+' has no folder');
   assert.equal(children.direct.length,members.length,mode+' '+category);
   const names=children.direct.map(option=>option.name);
   assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true})),mode+' '+category);
  }
 }
 const names=(mode,category)=>componentMenuChildren(menu(mode),category,pathOf,{flat:true}).direct.map(option=>option.name);
 const physics=names('3d','Physics');
 for(const name of ['Box Collider','Capsule Collider','Sphere Collider','Rigidbody','Character Joint','Configurable Joint','Constant Force','Spring Joint'])assert.ok(physics.includes(name),name);
 const physics2d=names('2d','Physics 2D');
 for(const name of ['Box Collider 2D','Circle Collider 2D','Capsule Collider 2D','Edge Collider 2D','Polygon Collider 2D','Rigidbody 2D','Hinge Joint 2D','Platform Effector 2D','Constant Force 2D'])assert.ok(physics2d.includes(name),name);
 const rendering=names('3d','Rendering');
 for(const name of ['Camera','Light','LOD Group','Reflection Probe'])assert.ok(rendering.includes(name),name);
 for(const name of ['Camera','Light 2D','Sprite Renderer','Sprite Mask','Sorting Group'])assert.ok(names('2d','Rendering').includes(name),name);
 assert.ok(names('2d','Audio').includes('Audio Source')&&names('2d','Audio').includes('Audio Listener'));
 assert.deepEqual(names('2d','Tilemap'),['Tilemap']);
 assert.ok(names('3d','Animation').includes('Animator'));
 for(const name of ['Character Controller','Mesh Collider','Wheel Collider','Terrain Collider','Hinge Joint','Fixed Joint','Articulation Body','Cloth'])assert.ok(physics.includes(name),name);
 for(const id of Object.keys(unityComponentNames))assert.ok([...menu('2d'),...menu('3d')].some(option=>option.id===id),'renamed entry exists: '+id);
});

test('no WarLike Gameplay, Movement or Vehicles category: only Unity categories',()=>{
 for(const mode of ['2d','3d']){
  const options=menu(mode),categories=unityComponentCategories(options);
  for(const removed of ['Gameplay','Movement','Vehicles'])assert.ok(!categories.includes(removed),mode+' '+removed);
  assert.ok(categories.every(category=>componentCategoryOrder.includes(category)),mode+' '+categories);
 }
 const options=menu('3d'),by=id=>pathOf(options.find(option=>option.id===id));
 assert.deepEqual(by('navMeshSurface'),['Navigation','NavMesh']);
 assert.deepEqual(by('windZone'),['Miscellaneous']);
 assert.deepEqual(by('sky'),['Rendering','Environment']);
});

test('categories follow Unity’s order',()=>{
 const categories=unityComponentCategories(menu('2d'));
 assert.deepEqual(categories,componentCategoryOrder.filter(category=>categories.includes(category)));
 assert.ok(categories.indexOf('Tilemap')<categories.indexOf('UI')&&categories.indexOf('UI')<categories.indexOf('Video'));
 assert.equal(categories.at(-1),'Video');
 assert.ok(categories.indexOf('Mesh')<categories.indexOf('Miscellaneous')&&categories.indexOf('Miscellaneous')<categories.indexOf('Navigation'));
 assert.ok(categories.indexOf('Physics 2D')<categories.indexOf('Physics'),'Physics 2D comes first, as in Unity');
});

test('each collider shape has its own entry that adds the real component',()=>{
 // 3D: Box, Sphere, Capsule and Mesh Collider are components of their own (no preset of a shared one).
 assert.deepEqual(componentShapePresets({id:1},'3d'),[]);
 const entries=menu('3d').filter(option=>['boxCollider','sphereCollider','capsuleCollider','meshCollider'].includes(option.id));
 assert.deepEqual(entries.map(option=>option.name).sort(),['Box Collider','Capsule Collider','Mesh Collider','Sphere Collider']);
 for(const option of entries)assert.deepEqual(pathOf(option),['Physics','Colliders'],option.id);
 assert.ok(!menu('3d').some(option=>option.id==='collider3d'&&!option.legacy),'the old WarLike collider is not offered');
 // 2D: Box, Circle, Capsule, Composite, Custom and Tilemap Collider 2D are components too.
 assert.deepEqual(componentShapePresets({id:3},'2d'),[]);
 const colliders2d=menu('2d').filter(option=>pathOf(option)[0]==='Physics 2D'&&pathOf(option)[1]==='Colliders').map(option=>option.name).sort();
 assert.deepEqual(colliders2d,['Box Collider 2D','Capsule Collider 2D','Circle Collider 2D','Composite Collider 2D','Custom Collider 2D','Edge Collider 2D','Polygon Collider 2D','Tilemap Collider 2D']);
});

test('the search finds components by the names used in other engines',()=>{
 const find=(mode,query)=>rankComponentBrowserOptions(menu(mode).filter(option=>componentBrowserMatches(option,query)),query).map(option=>option.id);
 assert.equal(find('3d','box collider')[0],'boxCollider');
 assert.equal(find('3d','sphere collider')[0],'sphereCollider');
 assert.equal(find('3d','character controller')[0],'characterController');
 assert.equal(find('3d','wheel collider')[0],'wheelCollider');
 assert.equal(find('3d','tissu')[0],'cloth');
 assert.ok(find('3d','spot light').includes('light'));
 assert.ok(find('3d','soleil').includes('light'));
 assert.equal(find('3d','rigidbody')[0],'rigidbody3d');
 assert.equal(find('2d','circle collider')[0],'circleCollider2d');
 assert.equal(find('2d','composite collider')[0],'compositeCollider2d');
 assert.equal(find('2d','box collider 2d')[0],'boxCollider2d');
 assert.ok(find('2d','audio source').includes('audio'));
 assert.ok(find('2d','javascript').includes('webScripts'));
 assert.deepEqual(find('3d','zzzz'),[]);
 const known=new Set([...menu('2d'),...menu('3d')].map(option=>option.id));
 for(const id of Object.keys(componentSearchAliases))assert.ok(known.has(id),'alias for a real entry: '+id);
});

test('an entry can carry its own place in the menu',()=>{
 assert.deepEqual(componentMenuPath({id:'data-Rigidbody',menuPath:['Physics 2D','Rigidbodies']},'Physics'),['Physics 2D','Rigidbodies']);
 assert.equal(unityComponentCategory({id:'data-Rigidbody',menuPath:['Physics 2D','Rigidbodies']}),'Physics 2D');
 assert.deepEqual(componentMenuPath({id:'data-Rigidbody'},'Physics'),['Physics','Rigidbodies']);
 assert.deepEqual(componentMenuPath({id:'x',menuPath:['A','B','C']},'Audio'),['Audio'],'an invalid place is ignored');
});

test('native components are shown in words with where they run',()=>{
 assert.equal(nativeComponentName('DeathmatchRules',true),'Deathmatch Rules · natif');
 assert.equal(nativeComponentName('Rigidbody',false),'Rigidbody · C# local');
 assert.equal(nativeComponentName('FourXEmpire',true),'4X Empire · natif');
 assert.equal(nativeComponentName('RpgProgression',true),'Rpg Progression · natif');
});
