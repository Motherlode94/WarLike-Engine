import test from 'node:test';import assert from 'node:assert/strict';
import {gameCameraSource,cameraUsable} from '../js/core/game-camera-source.js';
const cam3=(id,extra={},enabled=true)=>({id,sceneCamera3d:{enabled,priority:0,...extra}}),cam2=(id,enabled=true)=>({id,camera2d:{enabled,priority:0}});
const base={playing:false,implicit:false,player:false,forcedId:null};
test('no camera, no source — nothing is invented',()=>{assert.equal(gameCameraSource({...base,mode:'3d',entities:[{id:1}]}),null);assert.equal(gameCameraSource({...base,mode:'2d',entities:[]}),null)});
test('an active camera is the scene source; a disabled one (object or component) is not',()=>{
 assert.equal(gameCameraSource({...base,mode:'3d',entities:[cam3(1)]}),'scene');
 assert.equal(gameCameraSource({...base,mode:'3d',entities:[cam3(1,{},false)]}),null);
 assert.equal(gameCameraSource({...base,mode:'3d',entities:[{...cam3(1),enabled:false}]}),null);
 assert.equal(gameCameraSource({...base,mode:'2d',entities:[cam2(1)]}),'scene');assert.equal(gameCameraSource({...base,mode:'2d',entities:[cam2(1,false)]}),null)});
test('a 2D camera is not a 3D camera and the reverse',()=>{assert.equal(gameCameraSource({...base,mode:'3d',entities:[cam2(1)]}),null);assert.equal(gameCameraSource({...base,mode:'2d',entities:[cam3(1)]}),null)});
test('the camera chosen in Display wins while it exists and is usable',()=>{
 assert.equal(gameCameraSource({...base,mode:'3d',entities:[cam3(1),cam3(2)],forcedId:2}),'forced');
 assert.equal(gameCameraSource({...base,mode:'3d',entities:[cam3(1),cam3(2,{},false)],forcedId:2}),'scene');
 assert.equal(gameCameraSource({...base,mode:'3d',entities:[cam3(2,{},false)],forcedId:2}),null)});
test('the historical player follow only for a project that uses it, in Play, with a player',()=>{
 const s={mode:'3d',entities:[],playing:true,implicit:true,player:true,forcedId:null};
 assert.equal(gameCameraSource(s),'legacy');
 assert.equal(gameCameraSource({...s,implicit:false}),null,'neutral-v1');assert.equal(gameCameraSource({...s,playing:false}),null,'not in Edit');assert.equal(gameCameraSource({...s,player:false}),null,'no player');
 assert.equal(gameCameraSource({...s,entities:[cam3(1)]}),'scene','a real camera comes first')});
test('independent cameras (render to texture) do not feed the Game view by themselves',()=>{assert.equal(gameCameraSource({...base,mode:'3d',entities:[cam3(1,{independent:true})]}),null)});
test('cameraUsable',()=>{assert.equal(cameraUsable(cam3(1),'3d'),true);assert.equal(cameraUsable(null,'3d'),false);assert.equal(cameraUsable(cam3(1),'2d'),false)});
