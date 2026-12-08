import test from 'node:test';
import assert from 'node:assert/strict';
import {applySpriteSockets2d} from '../js/core/sprite-sockets-2d.js';
import {SOCKET2D_SCRIPT_CALLS,callSocket2dScript,socketPose2d} from '../js/core/script-api-sockets-2d.js';
import {animatedSpriteObject} from '../js/core/animated-sprites.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {resetSequences,updateSequences,sequenceInstructions} from '../js/core/logic-sequences.js';
import {actionFields,labelFor,actionGroup} from '../js/core/blueprint-catalog.js';

const json={schema:'warlike.animated.sprites.v1',image:'h.png',cell:{width:64,height:64},spriteAnimation2d:{clips:[
 {name:'walk',fps:10,loop:true,grid:{columns:2,rows:1,sequence:[0,1],durations:[1,1]}}],activeClip:'walk'},
 sockets:{hand:{clips:{walk:[{x:48,y:32,angle:0},{x:52,y:30,angle:-30}]}},head:{clips:{walk:[{x:32,y:8,angle:-90},null]}}}};
const scene=()=>{const hero={...animatedSpriteObject({json,dataUrl:'data:image/png;base64,AAAA',id:1}),name:'Hero',x:64,y:128};
 return [hero,{id:2,name:'Torch',type:'object',x:0,y:0,w:8,h:8,light2d:{enabled:true,lightType:'spot'}},{id:3,name:'Hat',type:'object',x:0,y:0,w:16,h:8}]};
const ctx=entities=>({mode:'2d',entities,project:{scripts:[]},globals:{},keys:new Set(),pressedKeys:new Set(),signal(){}});

test('Socket API: read the drawn frame, attach, detach, clear errors',()=>{
 const e=scene();applySpriteSockets2d(e,0,true);   // frame 0 drawn
 const c={entities:e,mode:'2d'};
 assert.equal(callSocket2dScript(e[0],c,'Socket.Exists',[1,'hand']),true);
 assert.deepEqual(callSocket2dScript(e[0],c,'Socket.Position',[1,'hand']),{x:(64+48)/64,y:(128+32)/64,z:0});
 assert.equal(callSocket2dScript(e[0],c,'Socket.Rotation',[1,'hand']),0);
 assert.deepEqual(callSocket2dScript(e[0],c,'Socket.Names',[1]),['hand','head']);
 applySpriteSockets2d(e,.1,true);                   // frame 1 drawn: the head point is absent there
 assert.equal(callSocket2dScript(e[0],c,'Socket.X',[1,'hand']),(64+52)/64);assert.equal(callSocket2dScript(e[0],c,'Socket.Rotation',[1,'hand']),-30);
 assert.equal(callSocket2dScript(e[0],c,'Socket.Exists',[1,'head']),false);assert.throws(()=>callSocket2dScript(e[0],c,'Socket.Y',[1,'head']),/absent/);
 assert.equal(callSocket2dScript(e[0],c,'Socket.Attach',[2,1,'hand']),null);
 assert.deepEqual(e[1].socket2d,{enabled:true,targetId:1,socket:'hand',offset:[0,0],rotationOffset:90,followRotation:true},'a Light 2D gets rotationOffset 90');
 assert.equal(callSocket2dScript(e[0],c,'Socket.AttachedTo',[2]),1);
 applySpriteSockets2d(e,.1,true);assert.deepEqual([e[1].x,e[1].y,e[1].rotation],[64+52-4,128+30-4,60],'the attached torch follows frame 1');
 callSocket2dScript(e[0],c,'Socket.Attach',[3,1,'head',15]);assert.equal(e[2].socket2d.rotationOffset,15);
 assert.throws(()=>callSocket2dScript(e[0],c,'Socket.Attach',[3,1,'tail']),/pas de socket « tail »/);
 assert.throws(()=>callSocket2dScript(e[0],c,'Socket.Attach',[1,1,'hand']),/propre socket/);
 e[0].socket2d={enabled:true,targetId:2,socket:'x'};assert.throws(()=>callSocket2dScript(e[0],c,'Socket.Attach',[2,1,'hand']),/boucle/);delete e[0].socket2d;
 callSocket2dScript(e[0],c,'Socket.Detach',[2]);assert.equal(e[1].socket2d,undefined);assert.equal(callSocket2dScript(e[0],c,'Socket.AttachedTo',[2]),0);
 assert.throws(()=>callSocket2dScript(e[0],{entities:e,mode:'3d'},'Socket.X',[1,'hand']),/outil 2D/);
 assert.throws(()=>callSocket2dScript(e[0],c,'Socket.X',[99,'hand']),/introuvable/);
 assert.equal(socketPose2d(e,1,'hand').angle,-30);
});

test('WarScript (and the JS/TS bridge that uses the same calls) compiles and runs the Socket API',()=>{
 for(const call of SOCKET2D_SCRIPT_CALLS)assert.ok(compileWarScript('Start(){Log(1);}').ok&&call.startsWith('Socket.'));
 const src='public float hx=0;public float rot=0;public bool has=false;public int follows=0;\nStart(){Socket.Attach(2,1,"hand");}\nUpdate(){has=Socket.Exists(1,"hand");hx=Socket.X(1,"hand");rot=Socket.Rotation(1,"hand");follows=Socket.AttachedTo(2);}';
 assert.equal(compileWarScript(src).ok,true,JSON.stringify(compileWarScript(src).errors||compileWarScript(src).diagnostics));
 const e=scene();e[2].warScripts=[{scriptId:'s',name:'S.wls',source:src}];applySpriteSockets2d(e,.1,true);
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx(e));runtime.update(.02,ctx(e));
 assert.deepEqual(runtime.errors,[]);const f=e[2].warScripts[0].runtime.fields;
 assert.deepEqual([f.has,f.hx,f.rot,f.follows],[true,(64+52)/64,-30,1]);assert.equal(e[1].socket2d.targetId,1);
});

test('Blueprint / WarNode: Socket 2D actions attach, read into locals and detach',()=>{
 for(const a of ['socketAttach','socketDetach','socketRead']){assert.ok(sequenceInstructions.includes(a),a);assert.ok(Array.isArray(actionFields(a)));assert.match(labelFor(a),/Socket 2D/);assert.equal(actionGroup(a),'Sockets 2D')}
 resetSequences();const e=scene();applySpriteSockets2d(e,0,true);
 e[1].sequence={enabled:true,event:'start',conditions:[],instructions:[{type:'socketAttach',otherId:1,value:'hand',rotationOffset:90},{type:'socketRead',otherId:1,value:'hand',resultKey:'h'}]};
 updateSequences(.1,{playing:true,mode:'2d',entities:e,player:null,keys:new Set()});
 assert.equal(e[1].socket2d.targetId,1);assert.equal(e[1].socket2d.rotationOffset,90);
 const locals=e[1].sequenceLocal||{};assert.equal(locals.h_exists,true);assert.equal(locals.h_x,(64+48)/64);assert.equal(locals.h_rotation,0);
 resetSequences();e[1].sequence={enabled:true,event:'start',conditions:[],instructions:[{type:'socketDetach'}]};
 updateSequences(.1,{playing:true,mode:'2d',entities:e,player:null,keys:new Set()});assert.equal(e[1].socket2d,undefined);
});
