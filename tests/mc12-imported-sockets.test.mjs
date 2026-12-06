import test from 'node:test';
import assert from 'node:assert/strict';
import {configureImportedSocket3d} from '../js/core/scene-graph-v2.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';
test('MC.12 imports named socket into existing serialized component',()=>{
 const entities=[{id:1,type:'mesh3d',name:'Actor'},{id:2,type:'mesh3d',name:'Accessory'}];
 const rig={nodes:[{name:'Hand'},{name:'Grip'}],sockets:[{name:'Grip',node:1,parent:0}]};
 const socket=configureImportedSocket3d(entities,2,1,rig,{name:'Grip',offset:[0,.1,0]});
 assert.equal(socket.bone,'Grip');
 assert.deepEqual(runtimeEntities(canonicalScene(entities)).find(e=>e.id===2).socket3d,socket);
 assert.throws(()=>configureImportedSocket3d(entities,2,1,rig,{name:'Hand',replace:true}),/absent/);
 assert.equal(entities[1].socket3d,socket);
});
