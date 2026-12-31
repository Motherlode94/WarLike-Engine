// Régression scène déposée par Hardi (variante CENDRE_01 ancienne) :
// UI masquée par l'œil, cadre de sélection actif/interactif au repos,
// cubes Selector Indicator actifs et solides en Play sans référence
// depuis les ordres, HUD Tactique sans Canvas. La réparation au
// chargement doit être déterministe, idempotente et sans perte d'IDs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {repairLegacySceneEntities} from '../js/core/legacy-scene-repair.js';
import {uiLayoutTree} from '../js/core/ui-canvas-layout.js';

const rect=(enabled=true)=>({anchorMin:[0,0],anchorMax:[0,0],pivot:[0,0],
 anchoredPosition:[0,0],sizeDelta:[100,40],rotation:0,enabled});
const canvas=()=>({renderMode:'overlay',referenceResolution:[1920,1080],
 scaleMode:'scaleWithScreenSize',matchWidthOrHeight:.5,sortOrder:0,enabled:true,scaleText:true});
const legacyScene=()=>[
 {id:1,name:'Manager',type:'object',warScripts:[{name:'RTSUnitSelection.wls',
  values:{selectionFrame:5,frameRect:5}}]},
 {id:2,name:'UI',type:'object',editorHidden:true},
 {id:3,name:'HUD Canvas',type:'object',parentId:2,uiCanvas:canvas(),uiRect:rect()},
 {id:4,name:'Barre du haut',type:'object',parentId:3,uiRect:rect(),
  uiElement:{kind:'panel',interactable:false}},
 {id:5,name:'Cadre de selection',type:'object',parentId:3,uiRect:rect(),
  uiElement:{kind:'image',interactable:true}},
 {id:6,name:'Fiche du bâtiment',type:'object',parentId:3,enabled:false,uiRect:rect(),
  uiElement:{kind:'panel',interactable:false}},
 {id:7,name:'HUD Tactique',type:'object',parentId:2,
  warScripts:[{name:'RTSTacticalHudController.wls',values:{}}]},
 {id:8,name:'HUD Escouade',type:'object',parentId:7,enabled:false,uiRect:rect(false),
  uiElement:{kind:'panel',interactable:false}},
 {id:9,name:'HUD Objectif',type:'object',parentId:7,enabled:false,uiRect:rect(false),
  uiElement:{kind:'panel',interactable:false}},
 {id:10,name:'DRC_Rifleman_01',type:'mesh3d',assetId:'soldier',tags:['RTSUnit'],
  warScripts:[{name:'RTSUnitOrders.wls',values:{identity:10,health:10,stance:10}}]},
 {id:11,name:'Selector Indicator (copie)',type:'mesh3d',parentId:10,
  assetId:'primitive-cube',meshShape:'cube',editorHidden:true,
  collision3d:true,solid3d:true,collider3d:{enabled:true,shape:'box'}},
 {id:12,name:'Carabine T2',type:'mesh3d',parentId:10,assetId:'weapon',
  socket3d:{enabled:true,targetId:10,bone:'Socket_Weapon',offset:[0,0,0],
   secondHand:{enabled:true,position:[0,0,.1]}}},
];

test('ancienne scène : HUD visible, cadre et indicateur au repos, HUD orphelin rattaché',()=>{
 const entities=legacyScene(),ids=entities.map(e=>e.id).sort((a,b)=>a-b);
 const repairs=repairLegacySceneEntities(entities);
 const byId=id=>entities.find(e=>e.id===id);
 assert.deepEqual(entities.map(e=>e.id).sort((a,b)=>a-b),ids,'aucun ID perdu');
 assert.equal(byId(2).editorHidden,undefined,'UI visible avant Play');
 assert.equal(byId(5).enabled,false,'cadre inactif au repos');
 assert.equal(byId(5).uiElement.interactable,false,'cadre sans pointeur');
 assert.equal(byId(5).canvasGroup.blocksRaycasts,false);
 assert.equal(entities.at(-1).id,5,'cadre dernier frère, au-dessus des panneaux');
 assert.equal(byId(11).enabled,false,'cube indicateur inactif en Play');
 assert.equal(byId(11).collision3d,false);
 assert.equal(byId(11).solid3d,false);
 assert.equal(byId(11).collider3d.enabled,false);
 assert.equal(byId(10).warScripts[0].values.selectionIndicator,11,
  'référence indicateur restaurée dans les ordres');
 assert.equal(byId(7).uiCanvas.renderMode,'overlay','HUD Tactique reçoit un Canvas');
 assert.equal(byId(8).uiRect.enabled,true,'RectTransform réparé');
 assert.equal(byId(8).enabled,false,'panneau contextuel toujours inactif au repos');
 assert.equal(byId(6).enabled,false,'panneau authored inchangé');
 assert.ok(repairs.length>=4);
 const layout=uiLayoutTree(entities,1920,1080,{editor:true});
 assert.ok(layout.some(item=>item.id===4),'top panel visible en éditeur');
 assert.ok(!layout.some(item=>item.id===5),'cadre absent au repos');
 assert.deepEqual(repairLegacySceneEntities(entities),[],'idempotent');
});

test('scène valide : aucune réparation, préférences et primitives authored conservées',()=>{
 const entities=[
  {id:1,name:'Décor',type:'object',editorHidden:true},
  {id:2,name:'Caisse',type:'mesh3d',parentId:1,assetId:'primitive-cube',
   collision3d:true,solid3d:true},
  {id:3,name:'UI',type:'object'},
  {id:4,name:'HUD Canvas',type:'object',parentId:3,uiCanvas:canvas(),uiRect:rect()},
  {id:5,name:'SelectionFrame',type:'object',parentId:4,enabled:false,uiRect:rect(),
   uiElement:{kind:'image',interactable:false},
   canvasGroup:{enabled:true,alpha:1,interactable:false,blocksRaycasts:false}},
 ];
 const before=structuredClone(entities);
 assert.deepEqual(repairLegacySceneEntities(entities),[]);
 assert.deepEqual(entities,before);
});
