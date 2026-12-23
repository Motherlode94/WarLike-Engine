import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {componentChoices,addObjectComponent,removeObjectComponent,hasObjectComponent} from '../js/core/component-definitions.js';
test('SOCKET.CATALOG.01: Bone Socket (3D) and Sprite Socket 2D are ordinary components of the Animation category',()=>{
 const d3=componentChoices('3d').find(d=>d.id==='socket3d'),d2=componentChoices('2d').find(d=>d.id==='socket2d');
 assert.equal(d3.category,'Animation');assert.equal(d2.category,'Animation');
 assert.equal(componentChoices('2d').some(d=>d.id==='socket3d'),false,'Bone Socket is 3D only');
 assert.equal(componentChoices('3d').some(d=>d.id==='socket2d'),false,'Sprite Socket is 2D only');
});
test('SOCKET.CATALOG.01: adding gives exactly the data the Inspector button used to create; removing leaves no trace',()=>{
 const gun={id:1,name:'Arme'};
 assert.equal(hasObjectComponent(gun,'socket3d'),false);
 assert.equal(addObjectComponent(gun,'socket3d','3d'),true);
 assert.deepEqual(gun.socket3d,{enabled:true,targetId:null,bone:'',offset:[0,0,0],followRotation:true});
 assert.equal(addObjectComponent(gun,'socket3d','2d'),false,'not offered in 2D');
 const torch={id:2,name:'Torche'},lamp={id:3,name:'Lampe',light2d:{}};
 addObjectComponent(torch,'socket2d','2d');addObjectComponent(lamp,'socket2d','2d');
 assert.deepEqual(torch.socket2d,{enabled:true,targetId:null,socket:'',offset:[0,0],rotationOffset:0,followRotation:true});
 assert.equal(lamp.socket2d.rotationOffset,90,'a Light 2D keeps its quarter turn');
 torch.socket2d.offset[0]=5;const other={id:4};addObjectComponent(other,'socket2d','2d');assert.deepEqual(other.socket2d.offset,[0,0],'no shared default');
 removeObjectComponent(gun,'socket3d','3d');assert.equal('socket3d' in gun&&gun.socket3d!=null,false);
});
test('SOCKET.CATALOG.01: an existing socket keeps its dedicated section and never gets a second, generic card',async()=>{
 const root=new URL('../',import.meta.url),generic=await readFile(new URL('js/ui/generic-component-inspector.js',root),'utf8'),inspector=await readFile(new URL('js/ui/inspector.js',root),'utf8'),browser=await readFile(new URL('js/ui/component-browser.js',root),'utf8');
 assert.match(generic,/const dedicated=new Set\(\[\s*'socket3d','socket2d'/);
 assert.match(inspector,/if\(!object\.socket3d\)return;/);assert.match(inspector,/if\(!object\.socket2d\)return;/);
 assert.match(browser,/Animation:\[[^\]]*'socket3d','socket2d'\]/);
});
