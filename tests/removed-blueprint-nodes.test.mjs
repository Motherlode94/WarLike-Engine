// Saved Blueprints that use a node removed from WarLike keep it, skip it at run time and only warn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetSequences,updateSequences,sequenceRuntime,newSequence,sequenceInstructions,sequenceEvents,sequenceConditions} from '../js/core/logic-sequences.js';
import {inspectBlueprintGame} from '../js/core/blueprint-validation.js';
import {freshGameProject} from '../js/core/game-project.js';
import {REMOVED_BLUEPRINT_ACTIONS,REMOVED_BLUEPRINT_EVENTS,REMOVED_BLUEPRINT_CONDITIONS} from '../js/core/removed-blueprint-nodes.js';

const project=()=>({...freshGameProject(),startupSceneId:'main'});
const owner=sequence=>({id:1,name:'Coffre',type:'object',x:0,y:0,w:32,h:32,sequence:{...newSequence(),...sequence}});

test('removed nodes are no longer offered, and none is both removed and live',()=>{
 for(const [table,live] of [[REMOVED_BLUEPRINT_ACTIONS,sequenceInstructions],[REMOVED_BLUEPRINT_EVENTS,sequenceEvents],[REMOVED_BLUEPRINT_CONDITIONS,sequenceConditions]])
  for(const type of Object.keys(table))assert.ok(!live.includes(type),type);
 for(const type of ['giveItem','setHealth','winGame','setObjective','setCheckpoint','showDialogue','addScore','setAiState','fpsReload'])assert.ok(Object.hasOwn(REMOVED_BLUEPRINT_ACTIONS,type),type);
});

test('a saved graph keeps its removed action, skips it and runs the rest',()=>{
 resetSequences();
 const steps=[{type:'giveItem',key:'clé',value:1},{type:'winGame',value:'Bravo'},{type:'setVariable',key:'ouvert',value:1}];
 const chest=owner({event:'start',instructions:structuredClone(steps)});
 updateSequences(.016,{playing:true,entities:[chest],player:null,keys:new Set()});
 assert.equal(sequenceRuntime.globals.ouvert,1,'the following node still runs');
 assert.deepEqual(sequenceRuntime.errors,[]);
 assert.deepEqual(chest.sequence.instructions,steps,'the saved nodes are untouched');
 assert.ok(sequenceRuntime.trace.some(t=>t.type==='giveItem'&&t.status==='skipped'));
});

test('validation warns about removed actions, events and conditions instead of blocking Play',()=>{
 const scene=[owner({event:'death',instructions:[{type:'setVariable',key:'a',value:1}]}),{...owner({event:'start',conditions:[{type:'inventoryHas',key:'clé'}],instructions:[{type:'healObject',value:5}]}),id:2}];
 const issues=inspectBlueprintGame(scene,{project:project(),requirePlayer:false});
 assert.deepEqual(issues.filter(i=>i.severity==='error'),[]);
 for(const type of ['death','inventoryHas','healObject'])assert.ok(issues.some(i=>i.severity==='warning'&&i.message.includes('('+type+')')),type);
});

test('a removed event never fires and a removed condition is never true',()=>{
 resetSequences();
 const a=owner({event:'death',instructions:[{type:'setVariable',key:'mort',value:1}]});
 const b={...owner({event:'start',conditions:[{type:'healthBelow',value:200}],instructions:[{type:'setVariable',key:'soin',value:1}]}),id:2};
 const c={...owner({event:'start',instructions:[{type:'setVariable',key:'normal',value:1}]}),id:3};
 updateSequences(.016,{playing:true,entities:[a,b,c],player:null,keys:new Set()});
 assert.equal(sequenceRuntime.globals.mort,undefined);
 assert.equal(sequenceRuntime.globals.soin,undefined);
 assert.equal(sequenceRuntime.globals.normal,1);
});
