import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSpriteSockets2d,currentSpriteFrame2d,spriteSocketWorld2d,applySpriteSockets2d,socket2dSettings,validSocket2dTarget,spriteSocketNames2d} from '../js/core/sprite-sockets-2d.js';
import {animatedSpriteComponent,animatedSpriteObject} from '../js/core/animated-sprites.js';
import {drawSpriteSheet2d} from '../js/core/sprite-animation-2d.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';

// A 4×2 sheet of 10×20 cells: « walk » (cells 0-3) and « wave » (4-5), a « hand » socket on both clips.
const json={schema:'warlike.animated.sprites.v1',image:'h.png',cell:{width:10,height:20},spriteAnimation2d:{clips:[
 {name:'walk',fps:10,loop:true,grid:{columns:4,rows:2,sequence:[0,1,2,3],durations:[1,1,1,1]}},
 {name:'wave',fps:4,loop:true,grid:{columns:4,rows:2,sequence:[4,5],durations:[1,1]}}],activeClip:'walk'},
 sockets:{hand:{clips:{walk:[{x:8,y:10,angle:0},{x:9,y:10,angle:10},null,{x:7,y:11,angle:-10}],wave:[{x:5,y:2,angle:-90},{x:6,y:2,angle:-80}],missing:[{x:1,y:1}]}},
  head:{clips:{walk:[{x:5,y:3}]}},'':{clips:{walk:[]}}}};

test('sockets are read from the sheet, checked per clip and frame, unknown or invalid ones dropped',()=>{
 const c=animatedSpriteComponent(json);
 assert.deepEqual(Object.keys(c.sockets),['hand'],'head has the wrong frame count, the empty name is invalid');
 assert.deepEqual(Object.keys(c.sockets.hand),['walk','wave'],'a clip that does not exist is dropped');
 assert.equal(c.sockets.hand.walk[2],null);assert.deepEqual(c.socketCell,{width:10,height:20});
 assert.deepEqual(normalizeSpriteSockets2d(null,[]),{});
 const plain=structuredClone(json);delete plain.sockets;const p=animatedSpriteComponent(plain);assert.equal('sockets' in p,false,'sheets without sockets are unchanged');
});

test('the socket frame is exactly the frame drawSpriteSheet2d draws (editor frame, preview, Play, Animator clip)',()=>{
 const o=animatedSpriteObject({json,dataUrl:'data:image/png;base64,AAAA',id:1});
 const image={complete:true,naturalWidth:40,naturalHeight:40};
 const drawn=(t,playing)=>{let sx=null,sy=null;drawSpriteSheet2d({drawImage:(img,a,b)=>{sx=a;sy=b}},image,o,t,playing);return {sx,sy}};
 const cellOf=f=>{const seq=(o.spriteAnimation2d.clips.find(c=>c.name===f.clip)).grid.sequence;const cell=seq[f.frame];return {sx:(cell%4)*10,sy:Math.floor(cell/4)*20}};
 for(const t of [0,.05,.12,.31,.77]){assert.deepEqual(cellOf(currentSpriteFrame2d(o,t,true)),drawn(t,true),'Play t='+t)}
 o.spriteAnimation2d.editorFrame=2;assert.deepEqual(cellOf(currentSpriteFrame2d(o,9,false)),drawn(9,false),'editor frame');
 o.animation='wave';o._animatorFrame={time:.3};assert.deepEqual(currentSpriteFrame2d(o,0,true),{clip:'wave',frame:1});assert.deepEqual(cellOf(currentSpriteFrame2d(o,0,true)),drawn(0,true),'Animator clip');
});

test('socket world pose follows scale, flipX and rotation of the sprite',()=>{
 const o={...animatedSpriteObject({json,dataUrl:'data:image/png;base64,AAAA',id:1}),x:100,y:200,w:20,h:40};
 assert.deepEqual(spriteSocketWorld2d(o,'hand',0,true),{x:116,y:220,angle:0},'cell 10×20 drawn at 20×40: ×2');
 assert.equal(spriteSocketWorld2d(o,'hand',.25,true),null,'a frame without the point gives null');
 o.flipX=true;assert.deepEqual(spriteSocketWorld2d(o,'hand',0,true),{x:104,y:220,angle:180});o.flipX=false;
 o.rotation=90;const p=spriteSocketWorld2d(o,'hand',0,true);assert.ok(Math.abs(p.x-110)<1e-9&&Math.abs(p.y-226)<1e-9&&p.angle===90,'turned 90° clockwise about the pivot (centre 110, 220)');
 assert.equal(spriteSocketWorld2d(o,'nope',0,true),null);assert.deepEqual(spriteSocketNames2d(o),['hand']);
});

test('Socket 2D moves the attached object (pivot, offset, rotation offset), in dependency order, never in a loop',()=>{
 const hero={...animatedSpriteObject({json,dataUrl:'data:image/png;base64,AAAA',id:1}),x:0,y:0};
 const light={id:2,name:'Torche',x:0,y:0,w:10,h:10,light2d:{enabled:true,lightType:'spot'},socket2d:{enabled:true,targetId:1,socket:'hand',offset:[2,0],rotationOffset:90,followRotation:true}};
 const glow={id:3,name:'Halo',x:0,y:0,w:4,h:4,socket2d:{enabled:true,targetId:1,socket:'hand',offset:[0,0],followRotation:false}};
 const entities=[light,hero,glow];
 assert.equal(applySpriteSockets2d(entities,.1,true),2);
 assert.deepEqual([light.x,light.y,light.rotation],[9+2*Math.cos(Math.PI/18)-5,10+2*Math.sin(Math.PI/18)-5,100]);
 assert.deepEqual([glow.x,glow.y,glow.rotation],[7,8,undefined],'followRotation off: position only');
 assert.equal(validSocket2dTarget(entities,3,1),true);
 hero.socket2d={enabled:true,targetId:2,socket:'x'};assert.equal(validSocket2dTarget(entities,1,2),false,'1 → 2 → 1 is a loop');
 const before=structuredClone(entities.map(({_animatorFrame,...e})=>e));light.socket2d.enabled=false;glow.socket2d.socket='';delete hero.socket2d;
 assert.equal(applySpriteSockets2d(entities,.1,true),0,'disabled / empty sockets do nothing');
 assert.equal(applySpriteSockets2d([{id:1,x:5,y:6}],0,true),0,'projects without Socket 2D are untouched');
 assert.deepEqual(socket2dSettings({targetId:'x',offset:['a',3]}),{enabled:true,targetId:null,socket:'',offset:[0,3],rotationOffset:0,followRotation:true});
});

test('Socket 2D survives the scene document round trip',()=>{
 const entities=[{id:1,name:'A',x:0,y:0,w:10,h:10},{id:2,name:'B',x:0,y:0,w:4,h:4,socket2d:{enabled:true,targetId:1,socket:'hand',offset:[1,2],rotationOffset:90,followRotation:true}}];
 assert.deepEqual(runtimeEntities(canonicalScene(entities)).find(e=>e.id===2).socket2d,entities[1].socket2d);
});

test('an attached object carries its children with it (position and rotation)',async()=>{
 const {applySpriteSockets2d}=await import('../js/core/sprite-sockets-2d.js');
 const hero={id:1,x:0,y:0,w:64,h:64,spriteAnimation2d:{enabled:true,activeClip:'a',editorFrame:0,grid:{columns:1,rows:1,sequence:[0]},socketCell:{width:64,height:64},sockets:{hand:{a:[{x:48,y:32,angle:90}]}}}};
 const lamp={id:2,x:0,y:0,w:10,h:10,socket2d:{enabled:true,targetId:1,socket:'hand'}},bulb={id:3,parentId:2,x:20,y:0,w:4,h:4};
 applySpriteSockets2d([hero,lamp,bulb],0,false);
 assert.deepEqual([lamp.x,lamp.y,lamp.rotation],[43,27,90]);
 // the bulb centre was (17, −3) from the lamp centre; the lamp turned 90°: it is now (3, 17) from it
 assert.deepEqual([Math.round(bulb.x+2),Math.round(bulb.y+2),bulb.rotation],[51,49,90]);
});

test('imported noncentral pivot aligns an animated layer to its mount socket and survives scene serialization',()=>{
 const base=animatedSpriteObject({json:{...json,pivot:{x:.5,y:1}},dataUrl:'data:image/png;base64,AAAA',id:1,x:100,y:200});
 const layer=animatedSpriteObject({json:{...json,pivot:{x:.2,y:.8}},dataUrl:'data:image/png;base64,AAAA',id:2,x:0,y:0});
 layer.socket2d={enabled:true,targetId:1,socket:'hand'};
 base.rotation=90;layer.w=30;layer.h=40;
 const entities=[base,layer];
 assert.equal(applySpriteSockets2d(entities,0,true),1);
 const mount=spriteSocketWorld2d(base,'hand',0,true);
 assert.ok(Math.abs(layer.x+layer.w*.2-mount.x)<1e-8);
 assert.ok(Math.abs(layer.y+layer.h*.8-mount.y)<1e-8);
 assert.equal(layer.rotation,mount.angle);
 const restored=runtimeEntities(canonicalScene(entities)).find(e=>e.id===2);
 assert.deepEqual([restored.spriteRenderer2d.pivotX,restored.spriteRenderer2d.pivotY],[.2,.8]);
});
