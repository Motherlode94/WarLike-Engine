// WARLIKE ONE: one game for the site, the editor project and the player preview.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWarlikeOneGame,WARLIKE_ONE_TITLE,WARLIKE_ONE_GAME_ID} from '../js/core/warlike-one-game.js';
import {createWarlikeOneScene} from '../js/core/warlike-one-scene.js';
import {playableGames,gameDefinitionFor,validGameData} from '../js/play-scene.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('the site player and the editor start from the same definition',async()=>{
 const game=createWarlikeOneGame(),site=await playableGames[WARLIKE_ONE_GAME_ID](),scene=createWarlikeOneScene('3d');
 assert.equal(game.title,WARLIKE_ONE_TITLE);assert.equal(game.mode,'3d');
 assert.deepEqual(site.entities,game.entities);assert.deepEqual(site.camera,game.camera);assert.deepEqual([site.title,site.genre,site.mode],[game.title,game.genre,game.mode]);
 assert.deepEqual(game.entities,scene.entities,'and that definition is the engine scene builder, not a stored copy');
 assert.equal(game.nextId,scene.nextId);assert.ok(game.entities.length>200);
 assert.ok(validGameData(gameDefinitionFor(site,WARLIKE_ONE_GAME_ID)));
 assert.match(read('js/play-scene.js'),/createWarlikeOneGame\(\)/);
});

test('the editor opens one WARLIKE ONE project and reuses it',()=>{
 const demo=read('js/ui/warlike-one-demo.js');
 assert.match(demo,/export const findWarlikeOneProject=\(projects=listProjects\(\)\)=>projects\.find\(p=>p\.name===WARLIKE_ONE_TITLE&&p\.type==='3d'\)\|\|null;/);
 assert.match(demo,/if\(existing\)\{if\(hub\.projectId!==existing\.id&&!openProject\(existing\.id\)/,'an existing project is opened, never duplicated');
 assert.match(demo,/const game=createWarlikeOneGame\(\);\n\s*createProject\(WARLIKE_ONE_TITLE,'3d'\);/);
 assert.match(demo,/if\(preview\)openPlayerPreview\(\);/);
 const menu=read('js/ui/unity-menubar.js');assert.match(menu,/m\.openWarlikeOne\(\)/);assert.match(menu,/Aperçu joueur \(lecteur et habillage du site\)/);
 assert.doesNotMatch(read('js/core/project-hub.js'),/warlike-one/i,'new projects stay empty');
});

test('the player preview runs the real player page and hands it the open project',async()=>{
 const source=read('js/ui/player-preview.js');
 assert.match(source,/play\.html\?game=warlike-one&live=1/);assert.match(source,/__WARLIKE_EDITOR_SUSPENDED__=true/);assert.match(source,/__WARLIKE_EDITOR_SUSPENDED__=false/);
 assert.match(viewport3dSource(),/document\.hidden\|\|globalThis\.__WARLIKE_EDITOR_SUSPENDED__/);assert.match(read('js/core/renderer.js'),/workspace\.mode!=='2d'\|\|globalThis\.__WARLIKE_EDITOR_SUSPENDED__/);
 const {answerPlayer,playerPreviewUrl}=await import('../js/ui/player-preview.js');
 assert.equal(playerPreviewUrl('https://warlike-engine.pages.dev/index.html'),'https://warlike-engine.pages.dev/play.html?game=warlike-one&live=1');
 const sent=[],frame={postMessage:(message,origin)=>sent.push([message,origin])},definition={format:'warlike.game.v1'},origin='https://warlike-engine.pages.dev';
 assert.equal(answerPlayer({source:frame,origin,data:{type:'warlike-player:ready'}},frame,origin,definition),true);
 assert.deepEqual(sent,[[{type:'warlike-player:game',game:definition},origin]]);
 // Another window, another origin or another message never receives the project.
 assert.equal(answerPlayer({source:{},origin,data:{type:'warlike-player:ready'}},frame,origin,definition),false);
 assert.equal(answerPlayer({source:frame,origin:'https://evil.example',data:{type:'warlike-player:ready'}},frame,origin,definition),false);
 assert.equal(answerPlayer({source:frame,origin,data:{type:'warlike-player:started'}},frame,origin,definition),false);
 assert.equal(sent.length,1);
 // The player page may be framed by the engine itself.
 assert.match(read('_headers'),/\/play\.html\n\s*Content-Security-Policy: frame-ancestors 'self'/);
});
