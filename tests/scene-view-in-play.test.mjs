import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {state} from '../js/core/state.js';
import {playView,setPlayView,resetPlayView,scenePlayView,editorViewActive,gameCamera2d,editorCamera2dAtStop,
 keepPlayChanges,keptPlayChanges,forgetPlayChanges,keptPlayChangeCount,applyKeptPlayChanges,clearKeptPlayChanges,startKeepingPlayChanges,canKeepPlayChanges} from '../js/core/play-view.js';
import {strategyInput,updateStrategyCamera2d} from '../js/core/strategy-camera.js';
import {gameplayInputBlocked} from '../js/core/gameplay-input.js';

const reset=()=>{state.playing=false;resetPlayView();clearKeptPlayChanges();state.keys.clear()};

test('Scene view during Play: editor input and overlays on, game input off; Game view the reverse', () => {
 reset();
 assert.equal(editorViewActive(),true);assert.equal(scenePlayView(),false);
 state.playing=true;
 assert.equal(editorViewActive(),false);assert.equal(gameplayInputBlocked(),false);
 state.keys.add('w');
 assert.equal(setPlayView('scene'),true);
 assert.equal(playView.mode,'scene');assert.equal(scenePlayView(),true);assert.equal(editorViewActive(),true);
 assert.equal(gameplayInputBlocked(),true,'the game gets no keys from the Scene view');
 assert.equal(state.keys.size,0,'keys held for the game are released');
 assert.equal(setPlayView('scene'),false,'no change, no event');
 setPlayView('game');assert.equal(editorViewActive(),false);
 reset();
});

test('2D: the Scene view draws the editor camera while the game camera keeps following, hidden', () => {
 reset();
 state.camera={x:0,y:0,zoom:1};state.playCameraBackup={x:-50,y:20,zoom:2};state.playing=true;
 state.camera.x=300;// the game camera moved
 setPlayView('scene');
 assert.deepEqual({...state.camera},{x:-50,y:20,zoom:2},'Scene starts where the editor camera was before Play');
 gameCamera2d().x=420;// followPlayer writes here
 assert.equal(state.camera.x,-50,'the drawn editor camera is not moved by the game');
 state.camera.x=-10;// the user pans the Scene
 setPlayView('game');
 assert.equal(state.camera.x,420,'Game view shows the game camera where it went meanwhile');
 setPlayView('scene');
 assert.equal(state.camera.x,-10,'the Scene camera is where the user left it');
 assert.deepEqual(editorCamera2dAtStop(),{x:-10,y:20,zoom:2},'Stop from the Scene view keeps the editor camera');
 setPlayView('game');assert.equal(editorCamera2dAtStop(),null);
 reset();state.playCameraBackup=null;
});

test('Keep after Stop: Transform or the whole object, captured when asked, applied onto the restored scene', () => {
 reset();
 assert.equal(keepPlayChanges({id:1}),false,'only during Play');
 state.playing=true;state.playBackup=null;startKeepingPlayChanges('main');
 const live={id:7,name:'Héros',x:10,y:4,elevation3d:2,rotation:90,w:64,h:64,color:'#ff0000',parentId:3,warScripts:[{id:'s'}],_runtime:{v:1},
  boneSocket3d:{bone:'hand_r',offset:[.1,0,0],_cache:{}},extraRuntimeOnly:5};
 assert.equal(keepPlayChanges(live,'transform'),true);
 live.x=99;// later simulation does not slip into the kept values
 assert.equal(keptPlayChanges(7).data.x,10);
 assert.equal(keptPlayChanges(7).data.color,undefined,'Transform scope keeps only Transform keys');
 const other={id:8,name:'Arme',x:1,y:1,color:'#00ff00',boneSocket3d:{bone:'hand_l',offset:[0,0,0]},warScripts:[{id:'new'}],parentId:9,newField:true};
 keepPlayChanges(other,'object');
 const kept=keptPlayChanges(8).data;
 assert.equal(kept.parentId,undefined);assert.equal(kept.warScripts,undefined);assert.equal(kept.id,undefined);
 assert.equal(keptPlayChangeCount(),2);
 state.playing=false;
 const authored=[{id:7,name:'Héros',x:0,y:0,elevation3d:0,rotation:0,w:64,h:64,color:'#ff0000',parentId:3,warScripts:[{id:'s'}]},
  {id:8,name:'Arme',x:0,y:0,color:'#ffffff',boneSocket3d:{bone:'hand_r',offset:[1,1,1]},warScripts:[{id:'old'}],parentId:2}];
 const applied=applyKeptPlayChanges(authored);
 assert.equal(applied.length,2);assert.equal(keptPlayChangeCount(),0,'cleared after Stop');
 assert.deepEqual([authored[0].x,authored[0].y,authored[0].elevation3d,authored[0].rotation],[10,4,2,90]);
 assert.equal(authored[1].color,'#00ff00');assert.deepEqual(authored[1].boneSocket3d,{bone:'hand_l',offset:[0,0,0]});
 assert.equal(authored[1].parentId,2,'hierarchy kept');assert.deepEqual(authored[1].warScripts,[{id:'old'}],'scripts kept');
 assert.equal(Object.hasOwn(authored[1],'newField'),false,'fields created by the game are not added');
 state.playing=true;startKeepingPlayChanges('main');keepPlayChanges(live);assert.equal(forgetPlayChanges(7),true);assert.equal(keptPlayChangeCount(),0);
 reset();
});

test('Play session wiring: view reset at each Play/Stop, kept changes applied as one undo step', () => {
 const session=readFileSync(new URL('../js/core/play-session.js',import.meta.url),'utf8');
 assert.match(session,/applyKeptPlayChanges\(state\.entities,gameProject\.activeSceneId\)/);
 assert.match(session,/state\.playing=true;resetPlayView\(\);startKeepingPlayChanges\(gameProject\.activeSceneId\);/);
 assert.match(session,/editorCamera2dAtStop\(\)/);
 const input=readFileSync(new URL('../js/core/input.js',import.meta.url),'utf8');
 assert.match(input,/if\(!editorViewActive\(\)\)return;/,'2D editor pointer works in the Scene view during Play');
 const pointer=readFileSync(new URL('../js/core/pointer-state.js',import.meta.url),'utf8');
 assert.match(pointer,/pointerdown',e=>\{if\(scenePlayView\(\)\)return;/,'Scene clicks never reach the scripts');
 const inspector=readFileSync(new URL('../js/ui/inspector.js',import.meta.url),'utf8');
 assert.match(inspector,/if\(state\.playing\)playKeepBar\(root,o\)/);
 assert.doesNotMatch(inspector,/Socket offset '\+axis\);[^\n]*disabled=state\.playing/);
});

test('Keep after Stop: only in the scene where Play started; editable fields added or removed are kept', () => {
 reset();
 const authored=[{id:1,name:'Porte',x:0,y:0,w:64,h:64,enabled:false},{id:2,name:'Lampe',x:0,y:0,w:32,h:32}];
 state.playing=true;state.playBackup=JSON.stringify(authored);startKeepingPlayChanges('main');
 assert.equal(canKeepPlayChanges('main'),true);
 // « Actif » checked on the door (enabled removed), unchecked on the lamp (enabled:false added); the game added `speed`.
 const door={id:1,name:'Porte',x:0,y:0,w:64,h:64},lamp={id:2,name:'Lampe',x:5,y:0,w:32,h:32,enabled:false,speed:3,light2d:{intensity:2}};
 keepPlayChanges(door,'object','main');keepPlayChanges(lamp,'object','main');
 // Play went to another scene: same ids there, « Garder » is refused.
 assert.equal(canKeepPlayChanges('level-2'),false);assert.equal(keepPlayChanges({id:1,name:'Autre',x:99,y:0,w:1,h:1},'object','level-2'),false);
 state.playing=false;// Stop restored the editor scene
 const restored=structuredClone(authored);applyKeptPlayChanges(restored,'main');
 assert.equal(Object.hasOwn(restored[0],'enabled'),false,'the door stays active');
 assert.equal(restored[1].enabled,false,'the lamp stays inactive');assert.deepEqual(restored[1].light2d,{intensity:2},'a component added in the Inspector is kept');
 assert.equal(Object.hasOwn(restored[1],'speed'),false,'plain runtime values of the game are not added');
 assert.equal(restored[1].x,5);
 // Kept in one scene, Stop seen from another: nothing is applied there.
 state.playing=true;startKeepingPlayChanges('main');keepPlayChanges({id:2,name:'Lampe',x:40,y:0,w:32,h:32},'transform','main');
 state.playing=false;const other=[{id:2,name:'Autre',x:0,y:0,w:8,h:8}];
 assert.deepEqual(applyKeptPlayChanges(other,'level-2'),[]);assert.equal(other[0].x,0);
 reset();
});

test('Scene view during Play: the mouse never pans or zooms a strategy camera', () => {
 reset();state.playing=true;setPlayView('scene');
 const cam={id:1,camera2d:{mode:'strategy',strategy:{edgeScroll:true}}};
 Object.assign(strategyInput,{inside:true,x:0,y:100,w:400,h:300,wheel:-500});
 updateStrategyCamera2d(cam,{keys:new Set(),dt:.1});
 assert.equal(strategyInput.inside,false);assert.equal(strategyInput.wheel,0);
 assert.deepEqual([cam._strategy2d?.x??0,cam._strategy2d?.y??0],[0,0],'no edge scrolling');
 reset();
});

test('play-view stays free of the project module (the exported player loads it early: no Jouer button otherwise)', () => {
 const source=readFileSync(new URL('../js/core/play-view.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/from '\.\/game-project\.js'/);
});
