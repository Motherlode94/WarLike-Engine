import test from 'node:test';
import assert from 'node:assert/strict';
import {componentChoices} from '../js/core/component-definitions.js';
import {unityComponentCategory,unityComponentCategories,componentCategoryOrder,componentShapePresets,componentBrowserMatches,componentSearchAliases,nativeComponentName,rankComponentBrowserOptions,unityComponentNames} from '../js/ui/component-browser.js';
import {componentMenuPath,componentMenuChildren,componentMenuGroupItems,componentFolderCategories} from '../js/ui/component-menu-tree.js';

const nativeKinds=['Weapon','Damageable','Health','Projectile','Rigidbody','Team','Score','Respawn','DeathmatchRules','SpawnPoint','AmmoPickup','HealthPickup','KillZone','ObjectiveZone','AutoRotate','LinearMotion','FollowActor','VehicleController','TacticalSquad','Roleplay','RacingRules','SimulationEconomy','RpgProgression','FourXEmpire'];
// The same entries the picker builds, without the DOM.
const menu=mode=>[...componentChoices(mode).map(d=>({...d,name:unityComponentNames[d.id]||d.name,cardTitle:d.name})),...(mode==='3d'?[{id:'light',name:'Light'}]:[]),{id:'audio',name:'Audio Source'},...componentShapePresets({},mode),...nativeKinds.map(kind=>({id:'data-'+kind,name:nativeComponentName(kind,true)}))];
const pathOf=option=>componentMenuPath(option,unityComponentCategory(option));

test('Miscellaneous only holds what Unity files there, not the game components',()=>{
 assert.deepEqual(menu('2d').filter(option=>unityComponentCategory(option)==='Miscellaneous').map(option=>option.id),['windZone']);
 assert.deepEqual(menu('3d').filter(option=>unityComponentCategory(option)==='Miscellaneous').map(option=>option.id).sort(),['billboard','windZone']);
});

test('Unity categories list their components directly, in alphabetical order, under Unity names',()=>{
 assert.deepEqual([...componentFolderCategories],['Gameplay']);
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
 for(const name of ['Camera','Sprite Renderer','Sprite Mask','Sorting Group'])assert.ok(names('2d','Rendering').includes(name),name);
 assert.ok(names('2d','Audio').includes('Audio Source')&&names('2d','Audio').includes('Audio Listener'));
 assert.deepEqual(names('2d','Tilemap'),['Tilemap']);
 assert.ok(names('3d','Animation').includes('Animator'));
 // The WarLike name stays searchable and still identifies the Inspector card.
 const box=menu('3d').find(option=>option.id==='collider3d');
 assert.equal(box.cardTitle,'Collider 3D');
 assert.equal(componentBrowserMatches(box,'collider 3d'),true);
 for(const id of Object.keys(unityComponentNames))assert.ok([...menu('2d'),...menu('3d')].some(option=>option.id===id),'renamed entry exists: '+id);
});

test('game components are grouped by genre under Gameplay, not under Navigation',()=>{
 const options=menu('3d'),by=id=>pathOf(options.find(option=>option.id===id));
 assert.deepEqual(by('rtsProduction'),['Gameplay','RTS']);
 assert.deepEqual(by('data-TacticalSquad'),['Gameplay','RTS']);
 assert.deepEqual(by('survival'),['Gameplay','Survie']);
 assert.deepEqual(by('paranormalHunt'),['Gameplay','Paranormal']);
 assert.deepEqual(by('horrorAiConfig'),['Gameplay','Horreur']);
 assert.deepEqual(by('combat'),['Gameplay','Combat']);
 assert.deepEqual(by('data-Weapon'),['Gameplay','Combat']);
 assert.deepEqual(by('spawnPoint'),['Gameplay','Règles de partie']);
 assert.deepEqual(by('stats'),['Gameplay','Personnage']);
 assert.deepEqual(by('navMeshSurface'),['Navigation','NavMesh']);
 assert.deepEqual(by('platformMotion'),['Movement']);
 assert.deepEqual(by('windZone'),['Miscellaneous']);
 assert.deepEqual(by('sky'),['Rendering','Environment']);
 const navigation=options.filter(option=>unityComponentCategory(option)==='Navigation').map(option=>option.id);
 assert.ok(navigation.every(id=>!id.startsWith('rts')),'no RTS economy component under Navigation');
 const gameplay=componentMenuChildren(options,'Gameplay',pathOf);
 assert.deepEqual(gameplay.direct,[],'every Gameplay component sits in a genre folder');
 assert.ok(gameplay.groups.length>=9);
});

test('a Gameplay folder holds at least two entries, listed alphabetically',()=>{
 for(const mode of ['2d','3d']){
  const options=menu(mode);
  for(const category of componentFolderCategories){
   const children=componentMenuChildren(options,category,pathOf),members=options.filter(option=>pathOf(option)[0]===category);
   for(const group of children.groups){
    const items=componentMenuGroupItems(options,category,group,pathOf);
    assert.ok(items.length>=2,mode+' '+category+' › '+group);
    assert.equal(children.counts[group],items.length);
    const names=items.map(option=>option.name);
    assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true})),mode+' '+category+' › '+group+' is alphabetical');
   }
   const names=children.direct.map(option=>option.name);
   assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true})),mode+' '+category+' is alphabetical');
   // Nothing is lost between the folders and the direct entries.
   assert.equal(children.direct.length+children.groups.reduce((sum,group)=>sum+children.counts[group],0),members.length,mode+' '+category);
  }
 }
});

test('categories follow Unity’s order, then the WarLike categories',()=>{
 const categories=unityComponentCategories(menu('2d'));
 assert.deepEqual(categories,componentCategoryOrder.filter(category=>categories.includes(category)));
 assert.deepEqual(categories.slice(-3),['Movement','Vehicles','Gameplay']);
 assert.ok(categories.indexOf('Tilemap')<categories.indexOf('UI')&&categories.indexOf('UI')<categories.indexOf('Video'));
 assert.ok(categories.indexOf('Video')<categories.indexOf('Movement'));
 assert.ok(categories.indexOf('Mesh')<categories.indexOf('Miscellaneous')&&categories.indexOf('Miscellaneous')<categories.indexOf('Navigation'));
 assert.ok(categories.indexOf('Physics 2D')<categories.indexOf('Physics'),'Physics 2D comes first, as in Unity');
});

test('each collider shape has its own entry that adds the real component',()=>{
 const body={id:1,name:'Caisse'};
 const [sphere,capsule]=componentShapePresets(body,'3d');
 assert.equal(sphere.name,'Sphere Collider');
 assert.equal(capsule.name,'Capsule Collider');
 assert.deepEqual(pathOf(sphere),['Physics','Colliders']);
 assert.equal(sphere.attached,false);
 assert.equal(sphere.add(),true);
 assert.equal(body.collider3d.shape,'sphere');
 assert.equal(body.collider3d.enabled,true);
 assert.equal(sphere.cardKey,'collider3d');
 // One collider per object: the other shape is refused and nothing is overwritten.
 assert.equal(componentShapePresets(body,'3d')[1].attached,true);
 assert.equal(capsule.add(),false);
 assert.equal(body.collider3d.shape,'sphere');
 const coin={id:3,name:'Pièce'};
 const [circle,capsule2d]=componentShapePresets(coin,'2d');
 assert.equal(circle.name,'Circle Collider 2D');
 assert.equal(circle.add(),true);
 assert.equal(coin.collider2d.shape,'circle');
 assert.equal(capsule2d.add(),false);
 assert.deepEqual(pathOf(circle),['Physics 2D','Colliders']);
 assert.equal(componentShapePresets(coin,'3d').length,2);
});

test('the search finds components by the names used in other engines',()=>{
 const find=(mode,query)=>rankComponentBrowserOptions(menu(mode).filter(option=>componentBrowserMatches(option,query)),query).map(option=>option.id);
 assert.ok(find('3d','box collider').includes('collider3d'));
 assert.equal(find('3d','sphere collider')[0],'collider3d-sphere');
 assert.ok(find('3d','character controller').includes('controller3d'));
 assert.ok(find('3d','spot light').includes('light'));
 assert.ok(find('3d','soleil').includes('light'));
 assert.equal(find('3d','box collider')[0],'collider3d');
 assert.equal(find('3d','rigidbody')[0],'rigidbody3d');
 assert.ok(find('2d','circle collider').includes('collider2d-circle'));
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
