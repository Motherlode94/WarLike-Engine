import test from 'node:test';
import assert from 'node:assert/strict';
import {gameUiBinding,gameUiHealthText} from '../js/core/ui-game-overlay.js';
const p={id:1,type:'player',stats:{health:40,maxHealth:100,stamina:20,maxStamina:80}};
test('HUD reads live native health and stamina without rewriting authored labels',()=>{
 const node={text:'PV {value}',dataBinding:'health'},before=structuredClone(node);assert.deepEqual(gameUiBinding(node,[p]),{value:40,max:100,text:'40 / 100'});assert.deepEqual(node,before);
 p.stats.health=60;assert.equal(gameUiBinding(node,[p]).text,'60 / 100');p.stats.health=40;
 assert.deepEqual(gameUiBinding({dataBinding:'stamina'},[p]),{value:20,max:80,text:'20 / 80'});
});
test('explicit target does not silently fall back to player, invalid data stays bounded',()=>{
 assert.equal(gameUiBinding({dataBinding:'health',healthTargetId:99},[p]).text,'—');
 assert.equal(gameUiBinding({dataBinding:'health'},[{...p,stats:{health:120,maxHealth:100}}]).value,100);
 assert.equal(gameUiBinding({dataBinding:'health'},[{...p,stats:{health:0,maxHealth:0}}]).text,'—');
 assert.equal(gameUiBinding({dataBinding:'not-code'},[p]),null);
});
test('legacy hp is displayed without creating Stats or changing the project',()=>{
 const actor={id:2,type:'player',hp:55},before=structuredClone(actor);assert.equal(gameUiHealthText(actor),'55 / 100');assert.equal(gameUiBinding({dataBinding:'health'},[actor]).value,55);assert.deepEqual(actor,before);assert.equal(gameUiHealthText({}),'');
});
