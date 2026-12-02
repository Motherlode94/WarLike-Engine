// Plain Blueprint sequences, written out in full: the engine ships no premade Blueprint.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetSequences,updateSequences,sequenceRuntime,newSequence} from '../js/core/logic-sequences.js';
const seq=(extra)=>({...newSequence(),...extra});

test('Blueprint enter zone uses the shared sequence runtime',()=>{
 resetSequences();
 const object={id:1,x:10,y:10,w:30,h:30,sequence:seq({event:'enter',radius:140,instructions:[{type:'message',value:'Zone détectée !'},{type:'setColor',value:'#e0af55'}]})};
 const player={id:2,x:20,y:20,w:30,h:30};
 updateSequences(.016,{playing:true,entities:[object,player],player,keys:new Set()});
 assert.equal(sequenceRuntime.messages[0]?.text,'Zone détectée !');
});

test('a plate opens, closes and reopens a linked door through signals, in 2D and 3D',()=>{
 for(const mode of ['2d','3d']){
  resetSequences();const player={id:1,type:'player',x:0,y:0,w:20,h:20};
  const plate={id:2,name:'Plaque',x:0,y:0,w:20,h:20,sequence:seq({event:'enter',radius:80,instructions:[{type:'emitSignal',value:'mechanism:open'}]}),sequences:[seq({event:'exit',radius:80,instructions:[{type:'emitSignal',value:'mechanism:close'}]})]};
  const door={id:3,name:'Porte',x:500,y:0,w:20,h:20,visible:true,collision3d:true,collider2d:{enabled:true},
   sequence:seq({event:'signal',signal:'mechanism:open',instructions:[{type:'setCollision',value:false},{type:'setVisibility',value:false}]}),
   sequences:[seq({event:'signal',signal:'mechanism:close',instructions:[{type:'setVisibility',value:true},{type:'setCollision',value:true}]})]};
  const context={playing:true,mode,entities:[player,plate,door],player,keys:new Set()};
  const tick=()=>{updateSequences(.016,context);updateSequences(.016,context);};
  tick();assert.equal(door.visible,false,mode+' opens');assert.equal(door.collision3d,false);assert.equal(door.collider2d.enabled,false);
  player.x=250;tick();assert.equal(door.visible,true,mode+' closes');assert.equal(door.collision3d,true);assert.equal(door.collider2d.enabled,true);
  player.x=0;tick();assert.equal(door.visible,false,mode+' repeats');assert.equal(sequenceRuntime.errors.length,0);
 }
});
