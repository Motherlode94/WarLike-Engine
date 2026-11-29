// Character Select component and loss-free scene import of registered components.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultCharacterSelect,characterSelectLabels,characterSelectOwner,characterCandidates,applyCharacterChoice,rememberedCharacter,characterStorageKey,characterSelectState} from '../js/core/character-select.js';
import {gameplayInputBlocked} from '../js/core/gameplay-input.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {carryRegisteredComponents,registeredComponentIds} from '../js/core/component-import.js';
import {createWarlikeOneScene} from '../js/core/warlike-one-scene.js';
import {syncActiveHierarchy} from '../js/core/active-hierarchy.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const scene=()=>[
 {id:1,name:'Joueur',type:'mesh3d',playable3d:true,assetId:'soldier',model3dId:'soldier',color:'#ffffff',w:58,h:122,controller3d:{walkSpeed:4},stats:{health:100},characterSelect:{...defaultCharacterSelect(),candidateTag:'hero'}},
 {id:2,name:'Aya',type:'mesh3d',assetId:'ninja',model3dId:'ninja',color:'#ff0000',tags:['hero'],hierarchyGroup:'Hub / Personnages / STUDIO',w:40,h:90},
 {id:3,name:'Bo',type:'mesh3d',assetId:'viking',model3dId:'viking',color:'#00ff00',tags:['hero']},
 {id:4,name:'Décor',type:'mesh3d',assetId:'tree',tags:['prop']},{id:5,name:'Sans modèle',type:'object',tags:['hero']}];

test('component is registered in 2D and 3D with a label for every field',()=>{
 for(const mode of ['2d','3d'])assert.ok(componentChoices(mode).some(d=>d.id==='characterSelect'),mode);
 assert.deepEqual(Object.keys(defaultCharacterSelect()).sort(),Object.keys(characterSelectLabels).sort());
});

test('candidates are the tagged characters that have a model',()=>{
 const s=scene(),owner=characterSelectOwner(s);assert.equal(owner.id,1);
 assert.deepEqual(characterCandidates(s,owner).map(c=>[c.id,c.name,c.model,c.group]),[[2,'Aya','ninja','STUDIO'],[3,'Bo','viking','']]);
 owner.characterSelect.enabled=false;assert.equal(characterSelectOwner(s),null);
 assert.deepEqual(characterCandidates(s,{characterSelect:{candidateTag:''}}),[]);
});

test('choosing a character changes the look only, hides the chosen one, and can be changed',()=>{
 const s=scene(),owner=s[0];
 const first=applyCharacterChoice(s,owner,2);assert.deepEqual(first,{id:2,name:'Aya',model:'ninja'});
 assert.deepEqual([owner.assetId,owner.model3dId,owner.color],['ninja','ninja','#ff0000']);
 assert.deepEqual([owner.w,owner.h,owner.controller3d.walkSpeed,owner.stats.health,owner.name],[58,122,4,100,'Joueur'],'size, controller, stats and name are the player’s');
 assert.equal(s[1].enabled,false);assert.equal(s[1]._chosenCharacter,true);
 assert.deepEqual(characterCandidates(s,owner).map(c=>c.id),[2,3],'the chosen character stays selectable');
 applyCharacterChoice(s,owner,3);
 assert.equal(owner.model3dId,'viking');assert.ok(!('enabled' in s[1])&&!('_chosenCharacter' in s[1]),'previous choice is back in the scene');assert.equal(s[2].enabled,false);
 assert.equal(applyCharacterChoice(s,owner,4),null,'not a candidate');assert.equal(applyCharacterChoice(s,owner,1),null);assert.equal(owner.model3dId,'viking');
 const keep=scene();keep[0].characterSelect.hideChosen=false;applyCharacterChoice(keep,keep[0],2);assert.ok(!('enabled' in keep[1]));
});

test('remembered choice is matched by name, and the key is scoped to project and scene',()=>{
 const s=scene(),owner=s[0];
 assert.equal(rememberedCharacter(s,owner,{name:'Bo',model:'viking'}).id,3);
 assert.equal(rememberedCharacter(s,owner,{name:'Bo',model:'renamed'}).id,3);
 assert.equal(rememberedCharacter(s,owner,{name:'Inconnu'}),null);assert.equal(rememberedCharacter(s,owner,null),null);
 assert.notEqual(characterStorageKey('a','main'),characterStorageKey('b','main'));
 assert.ok(!characterStorageKey('a','main').startsWith('warlike.hub.'),'never a project key');
});

test('the screen blocks gameplay input while open',()=>{
 assert.equal(gameplayInputBlocked(),false);characterSelectState.open=true;
 try{assert.equal(gameplayInputBlocked(),true)}finally{characterSelectState.open=false}
});

test('WARLIKE ONE: the 17 WarLike characters are playable, editor data untouched by a choice in Play',()=>{
 const authored=createWarlikeOneScene('3d').entities,play=structuredClone(authored),owner=characterSelectOwner(play);
 assert.equal(owner.characterSelect.candidateTag,'warlike-one-persona');
 const list=characterCandidates(play,owner);assert.equal(list.length,17);assert.ok(list.some(c=>c.name==='Kaïn'));
 const kain=list.find(c=>c.name==='Kaïn');applyCharacterChoice(play,owner,kain.id);syncActiveHierarchy(play);
 assert.equal(owner.model3dId,kain.model);assert.equal(play.find(o=>o.id===kain.id).enabled,false);
 assert.equal(play.filter(o=>o.enabled===false).length,1);
 assert.deepEqual(authored,createWarlikeOneScene('3d').entities,'the builder output is unchanged');
});

test('scene import keeps registered components and the active flag, and nothing else',()=>{
 for(const id of ['positionConstraint','aimConstraint','uiToggle','toggleGroup','hingeJoint2d','distanceJoint2d','horizontalLayoutGroup','audioListener','characterSelect'])assert.ok(registeredComponentIds().has(id),id);
 const source={id:1,name:'A',positionConstraint:{enabled:true,sourceId:2,weight:.5},uiToggle:{isOn:true,groupId:7},characterSelect:defaultCharacterSelect(),cameraRig:{mode:'follow'},enabled:false,
  unknownFutureThing:{a:1},aimConstraint:'not an object',distanceJoint2d:{enabled:true,bad:Number.NaN},springJoint2d:{nested:{['__proto__']:1}}};
 const target={id:1,name:'A',cameraRig:{mode:'thirdPerson'}};
 const carried=carryRegisteredComponents(source,target);
 assert.deepEqual(carried.sort(),['characterSelect','positionConstraint','uiToggle']);
 assert.deepEqual(target.positionConstraint,source.positionConstraint);assert.notEqual(target.positionConstraint,source.positionConstraint,'deep copy');
 assert.equal(target.cameraRig.mode,'thirdPerson','a component the importer already rebuilt is not overwritten');
 assert.equal(target.enabled,false);assert.ok(!('unknownFutureThing' in target)&&!('aimConstraint' in target)&&!('distanceJoint2d' in target));
 assert.deepEqual(carryRegisteredComponents(null,target),[]);
 assert.match(read('js/core/scene.js'),/carryRegisteredComponents\(source,parsed\[index\]\)/);
});
