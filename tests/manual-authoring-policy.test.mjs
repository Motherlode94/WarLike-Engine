import {state} from '../js/core/state.js';
import {resetGameMode} from '../js/core/game-modes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneCreateItems} from '../js/core/editor-create-catalog.js';
import {addObjectComponent} from '../js/core/component-definitions.js';
import {createGraph,inspectGraph} from '../js/core/blueprint-graph.js';
test('public creation commands do not provide a precontrolled 2D player',()=>{assert(!sceneCreateItems.flatMap(g=>g.items).some(([id])=>id==='player-2d'));assert(sceneCreateItems.flatMap(g=>g.items).some(([id])=>id==='empty'));});
test('adding a Blueprint component starts with no authored action or gameplay role',()=>{const actor={id:1,type:'object',name:'Objet'};assert(addObjectComponent(actor,'sequence','3d'));assert.deepEqual(actor.sequence.instructions,[]);assert.equal(actor.controller3d,undefined);assert.equal(actor.ai,undefined);assert.equal(actor.stats,undefined);assert.deepEqual(inspectGraph(createGraph(actor.sequence)),[]);});

test('starting without authored game rules never assigns teams, health or respawn data to models',()=>{state.entities=[{id:1,type:'character',name:'Modèle'},{id:2,type:'prefab',assetId:'zombie',name:'Monstre visuel'}];const before=structuredClone(state.entities);resetGameMode();assert.deepEqual(state.entities,before);});
