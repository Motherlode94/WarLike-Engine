import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {socketEdit,editedSprite2d,addSpriteSocket2d,renameSpriteSocket2d,deleteSpriteSocket2d,setSocketFrame2d,copySocketFrame2d,socketCellFromWorld2d,socketAngleFromWorld2d,dragSocket2d,hitSocketHandle2d,socketHandles2d,remapSocketFrames2d,socketFrames2d,wrapAngle2d,drawSpriteSockets2d,clipFrameCount2d} from '../js/core/sprite-socket-editor-2d.js';
import {spriteSocketWorld2d,applySpriteSockets2d} from '../js/core/sprite-sockets-2d.js';
import {renameSpriteClip2d,switchSpriteClip2d} from '../js/core/sprite-animation-2d.js';

const sprite=(extra={})=>({id:1,name:'Hero',x:100,y:50,w:128,h:128,spriteDataUrl:'data:image/png;base64,AAAA',
 spriteAnimation2d:{enabled:true,fps:8,activeClip:'walk',editorFrame:0,grid:{columns:4,rows:2,sequence:[0,1,2,3]},
  clips:[{name:'walk',grid:{columns:4,rows:2,sequence:[0,1,2,3]}},{name:'idle',grid:{columns:4,rows:2,sequence:[4,5]}}],socketCell:{width:64,height:64}},...extra});

test('create, rename (followers kept), delete sockets; every clip gets one point per frame',()=>{
 const o=sprite(),follower={id:2,socket2d:{enabled:true,targetId:1,socket:'hand'}};
 assert.equal(addSpriteSocket2d(o,' hand '),'hand');
 assert.deepEqual(o.spriteAnimation2d.sockets.hand.walk.length,4);assert.deepEqual(o.spriteAnimation2d.sockets.hand.idle,[{x:32,y:32,angle:0},{x:32,y:32,angle:0}]);
 assert.throws(()=>addSpriteSocket2d(o,'hand'),/existe déjà/);assert.throws(()=>addSpriteSocket2d(o,'a/b'),/invalide/);assert.throws(()=>addSpriteSocket2d(o,''),/invalide/);
 addSpriteSocket2d(o,'head');
 assert.equal(renameSpriteSocket2d(o,'hand','main',[o,follower]),'main');assert.deepEqual(Object.keys(o.spriteAnimation2d.sockets),['main','head'],'order kept');
 assert.equal(follower.socket2d.socket,'main','a GameObject that followed the socket still follows it');
 assert.throws(()=>renameSpriteSocket2d(o,'main','head'),/existe déjà/);
 deleteSpriteSocket2d(o,'head');assert.deepEqual(Object.keys(o.spriteAnimation2d.sockets),['main']);
 for(let i=2;i<16;i++)addSpriteSocket2d(o,'s'+i);addSpriteSocket2d(o,'s16');assert.throws(()=>addSpriteSocket2d(o,'s17'),/16 sockets/);
 assert.throws(()=>addSpriteSocket2d({spriteAnimation2d:{enabled:true}},'x'),/feuille de sprites/);
 const fresh=sprite();delete fresh.spriteAnimation2d.socketCell;addSpriteSocket2d(fresh,'p');assert.deepEqual(fresh.spriteAnimation2d.socketCell,{width:128,height:128},'a sheet without cell size measures its points in object pixels');
});

test('frame by frame: set, hide, copy to next or all frames, clamp and wrap',()=>{
 const o=sprite();addSpriteSocket2d(o,'hand');
 assert.deepEqual(setSocketFrame2d(o,'hand','walk',1,{x:40.123,y:10,angle:270}),{x:40.12,y:10,angle:-90});
 setSocketFrame2d(o,'hand','walk',2,null);assert.equal(o.spriteAnimation2d.sockets.hand.walk[2],null,'hidden on frame 2');
 assert.deepEqual(setSocketFrame2d(o,'hand','walk',0,{x:999,y:-999}),{x:128,y:-64,angle:0},'at most one cell outside');
 assert.throws(()=>setSocketFrame2d(o,'hand','walk',4,{x:0,y:0}),/hors/);
 assert.equal(copySocketFrame2d(o,'hand','walk',1,'next'),1);assert.deepEqual(o.spriteAnimation2d.sockets.hand.walk[2],{x:40.12,y:10,angle:-90});
 assert.equal(copySocketFrame2d(o,'hand','walk',1,'all'),3);assert.ok(o.spriteAnimation2d.sockets.hand.walk.every(p=>p.x===40.12));
 assert.equal(wrapAngle2d(-180),180);assert.equal(wrapAngle2d(540),180);assert.equal(wrapAngle2d(-450),-90);
 o.spriteAnimation2d.grid.sequence.push(6);assert.equal(clipFrameCount2d(o.spriteAnimation2d,'walk'),5);assert.equal(socketFrames2d(o,'hand','walk').length,5,'a frame added in SpriteFrames gets an empty slot');
});

test('Scene point ↔ cell point, through scale, rotation and flips (the inverse of the renderer)',()=>{
 for(const extra of [{},{flipX:true},{flipY:true},{rotation:30},{rotation:-45,flipX:true,spriteRenderer2d:{pivotX:.5,pivotY:1}},{w:200,h:90}]){
  const o=sprite(extra);addSpriteSocket2d(o,'hand');setSocketFrame2d(o,'hand','walk',0,{x:48,y:20,angle:35});
  const world=spriteSocketWorld2d(o,'hand',0,false),cell=socketCellFromWorld2d(o,world);
  assert.ok(Math.abs(cell.x-48)<1e-6&&Math.abs(cell.y-20)<1e-6,JSON.stringify(extra)+' '+JSON.stringify(cell));
  assert.ok(Math.abs(socketAngleFromWorld2d(o,world.angle)-35)<1e-6,JSON.stringify(extra));
 }
});

test('Scene gizmos: hit the point or the rotate handle, drag moves or turns the point of the shown frame only',()=>{
 const o=sprite();addSpriteSocket2d(o,'hand');o.spriteAnimation2d.editorFrame=1;socketEdit.id=1;socketEdit.socket='hand';
 assert.equal(editedSprite2d([o],[1]),o);assert.equal(editedSprite2d([o],[1,2]),null,'only with one object selected');
 const h=socketHandles2d(o,'hand',1);assert.deepEqual(h.point,{x:100+64,y:50+64});assert.deepEqual(h.rotate,{x:164+26,y:114});
 assert.deepEqual(hitSocketHandle2d(o,{x:165,y:115},1),{socket:'hand',handle:'move'});assert.deepEqual(hitSocketHandle2d(o,{x:190,y:114},1),{socket:'hand',handle:'rotate'});
 assert.equal(hitSocketHandle2d(o,{x:300,y:300},1),null);
 dragSocket2d(o,'hand','move',{x:100+96,y:50+32});assert.deepEqual(o.spriteAnimation2d.sockets.hand.walk[1],{x:48,y:16,angle:0});
 dragSocket2d(o,'hand','rotate',{x:196,y:82+50});assert.deepEqual(o.spriteAnimation2d.sockets.hand.walk[1],{x:48,y:16,angle:90});
 assert.deepEqual(o.spriteAnimation2d.sockets.hand.walk[0],{x:32,y:32,angle:0},'other frames untouched');
 // A follower attached to the socket follows the edited point.
 const torch={id:2,x:0,y:0,w:10,h:10,socket2d:{enabled:true,targetId:1,socket:'hand'}};applySpriteSockets2d([o,torch],0,false);
 assert.deepEqual([torch.x,torch.y,torch.rotation],[196-5,82-5,90]);
 o.spriteAnimation2d.sockets.hand.walk[1]=null;assert.equal(socketHandles2d(o,'hand',1),null,'a hidden point has no handle');
 socketEdit.id=null;socketEdit.socket=null;
});

test('SpriteFrames: moving, duplicating, deleting frames and renaming a clip keep the points with their frames',()=>{
 const o=sprite();addSpriteSocket2d(o,'hand');o.spriteAnimation2d.sockets.hand.walk.forEach((p,i)=>{p.x=i});
 remapSocketFrames2d(o,'walk',[1,0,2,2,3]);assert.deepEqual(o.spriteAnimation2d.sockets.hand.walk.map(p=>p.x),[1,0,2,2,3]);
 o.spriteAnimation2d.sockets.hand.walk[2].x=9;assert.equal(o.spriteAnimation2d.sockets.hand.walk[3].x,2,'a duplicated point is a copy');
 assert.equal(renameSpriteClip2d(o.spriteAnimation2d,'marche'),true);assert.deepEqual(Object.keys(o.spriteAnimation2d.sockets.hand).sort(),['idle','marche']);
 assert.equal(switchSpriteClip2d(o.spriteAnimation2d,'idle'),true);assert.equal(socketFrames2d(o,'hand','idle').length,2);
});

test('drawing: one marker per visible point; editor wiring in the Scene view, input and SpriteFrames',()=>{
 const o=sprite();addSpriteSocket2d(o,'hand');addSpriteSocket2d(o,'head');setSocketFrame2d(o,'head','walk',0,null);
 const calls=[];const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(...a)=>calls.push(k),set:(t,k,v)=>{t[k]=v;return true}});
 assert.equal(drawSpriteSockets2d(ctx,o,1,{editing:true}),1,'head is hidden on this frame');assert.ok(calls.includes('fillText'));
 const overlay=readFileSync(new URL('../js/ui/scene-overlay-2d.js',import.meta.url),'utf8'),input=readFileSync(new URL('../js/core/input.js',import.meta.url),'utf8'),ws=readFileSync(new URL('../js/ui/workspace.js',import.meta.url),'utf8');
 assert.match(overlay,/drawSockets2d\(ctx,c\.zoom\)/);
 assert.ok(input.indexOf('hitSocketHandle2d(socketOwner')<input.indexOf('hitGizmo2d(w,current'),'socket points take the pointer before the Transform gizmo');
 assert.match(input,/drag\.mode==='socket'&&e\?\.type==='pointercancel'/);
 assert.match(ws,/spriteSocketPanel\(owner\)/);assert.match(ws,/remapSocketFrames2d\(owner,/);
});

test('review: a sheet without named clips keeps its sockets when SpriteFrames creates the « default » clip',async()=>{
 const {saveSpriteClip2d,renameSpriteClip2d}=await import('../js/core/sprite-animation-2d.js');
 const o={id:1,x:0,y:0,w:64,h:64,spriteAnimation2d:{enabled:true,editorFrame:0,frames:2,grid:{columns:2,rows:1,sequence:[0,1]},socketCell:{width:64,height:64}}};
 addSpriteSocket2d(o,'hand');assert.deepEqual(Object.keys(o.spriteAnimation2d.sockets.hand),['']);
 setSocketFrame2d(o,'hand','',1,{x:10,y:20,angle:30});
 saveSpriteClip2d(o.spriteAnimation2d);assert.deepEqual(Object.keys(o.spriteAnimation2d.sockets.hand),['default']);
 assert.equal(renameSpriteClip2d(o.spriteAnimation2d,'marche'),true);assert.deepEqual(o.spriteAnimation2d.sockets.hand.marche[1],{x:10,y:20,angle:30});
 o.spriteAnimation2d.editorFrame=1;assert.deepEqual(spriteSocketWorld2d(o,'hand',0,false),{x:10,y:20,angle:30},'attached objects keep following');
});

test('review: while the SpriteFrames preview plays, points follow the rendered time and cannot be dragged',()=>{
 const o=sprite();addSpriteSocket2d(o,'hand');setSocketFrame2d(o,'hand','walk',2,{x:10,y:10,angle:0});socketEdit.id=1;socketEdit.socket='hand';
 o.spriteAnimation2d.preview=true;
 assert.equal(hitSocketHandle2d(o,socketHandles2d(o,'hand',1,0).point,1),null,'no editing during the preview');
 const t=2/8+.01;  // frame 2 at 8 fps
 assert.deepEqual(socketHandles2d(o,'hand',1,t).point,{x:100+20,y:50+20},'the marker is on the frame rendered at that time');
 o.spriteAnimation2d.preview=false;socketEdit.id=null;socketEdit.socket=null;
});
