// play.html: the Engine player page used by WARLIKE ONE. Same runtime and same
// scene builder as the editor, so the game cannot drift from « Tester ».
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {playableGames,gameDefinitionFor,trustedGameOrigin,validGameData,receiveLiveGame} from '../js/play-scene.js';
import {createWarlikeOneScene} from '../js/core/warlike-one-scene.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('the player builds WARLIKE ONE from the editor scene module, unchanged',async()=>{
 const game=await playableGames['warlike-one'](),editor=createWarlikeOneScene('3d');
 assert.deepEqual(game.entities,editor.entities,'same objects as the editor');assert.equal(game.mode,'3d');
 const data=gameDefinitionFor(game,'warlike-one');
 assert.equal(data.format,'warlike.game.v1');assert.equal(data.project.title,'WARLIKE ONE');assert.ok(validGameData(data));
 const scene=data.project.scenes.find(s=>s.id===data.project.startupSceneId);
 assert.equal(scene.entities.length,editor.entities.length);
 const player=scene.entities.find(o=>o.playable3d),source=editor.entities.find(o=>o.playable3d);
 assert.deepEqual([player.model3dId,player.controller3d,player.cameraRig],[source.model3dId,source.controller3d,source.cameraRig],'same character, controller and camera as the editor');
 assert.deepEqual(data.issues.filter(i=>i.severity==='error'),[]);
});

test('only the Engine and WARLIKE ONE may hand a live scene to the player',()=>{
 for(const ok of ['https://warlike-one.pages.dev','https://abc123.warlike-one.pages.dev','https://warlike-engine.pages.dev','https://preview-1.warlike-engine.pages.dev','http://localhost:5173','http://127.0.0.1:8080'])assert.equal(trustedGameOrigin(ok),true,ok);
 for(const bad of ['https://evil.example','https://warlike-one.pages.dev.evil.example','https://warlike-one-pages.dev','http://warlike-one.pages.dev','null',''])assert.equal(trustedGameOrigin(bad),false,bad);
 assert.equal(validGameData(null),false);assert.equal(validGameData({format:'warlike.game.v1',mode:'3d',project:{scenes:[]}}),false);
 assert.equal(validGameData({format:'other',mode:'3d',project:{scenes:[{entities:[]}]}}),false);
});

test('live hand-over: accepts a valid game from the embedding page, ignores strangers, times out to the official scene',async()=>{
 const make=()=>{const listeners=new Set(),parent={posted:[],postMessage(m){this.posted.push(m)}};
  const win={parent,opener:null,addEventListener:(t,f)=>listeners.add(f),removeEventListener:(t,f)=>listeners.delete(f)};
  return {win,parent,emit:event=>{for(const f of [...listeners])f(event)},listeners}};
 const game={format:'warlike.game.v1',mode:'3d',project:{startupSceneId:'main',scenes:[{id:'main',entities:[]}]}};
 let h=make();let pending=receiveLiveGame({win:h.win,timeout:500});
 assert.deepEqual(h.parent.posted[0],{type:'warlike-player:ready'});
 h.emit({source:{},origin:'https://warlike-one.pages.dev',data:{type:'warlike-player:game',game}});            // wrong window
 h.emit({source:h.parent,origin:'https://evil.example',data:{type:'warlike-player:game',game}});               // wrong origin
 h.emit({source:h.parent,origin:'https://warlike-one.pages.dev',data:{type:'warlike-player:game',game}});
 assert.equal(await pending,game);assert.equal(h.listeners.size,0,'listener removed');
 h=make();pending=receiveLiveGame({win:h.win,timeout:500});
 h.emit({source:h.parent,origin:'https://warlike-one.pages.dev',data:{type:'warlike-player:game',game:{format:'x'}}});
 assert.equal(await pending,null,'invalid data falls back to the official scene');
 h=make();assert.equal(await receiveLiveGame({win:h.win,timeout:30}),null,'no answer: official scene');
 assert.equal(await receiveLiveGame({win:{parent:null,opener:null}}),null);
});

test('play.html is a player shell: build flag, runtime DOM, no editor entry point',()=>{
 const html=read('play.html'),js=read('js/play-scene.js');
 assert.match(html,/globalThis\.__WARLIKE_BUILD__=true/);assert.match(html,/class="warlike-game-build"/);
 for(const id of ['viewport','canvas','canvas3d','view3dStatus'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(html,/src="\.\/js\/play-scene\.js"/);assert.doesNotMatch(html,/js\/editor\.js/);
 assert.doesNotMatch(js,/from '\.\/ui\//,'no editor UI module');assert.doesNotMatch(js,/localStorage/);
 assert.match(read('_headers'),/\/play\.html\n\s+Content-Security-Policy: frame-ancestors 'self' https:\/\/warlike-one\.pages\.dev/);
 assert.match(read('js/editor.js'),/type:'warlike-one:scene',scene,game:definition/);
});
