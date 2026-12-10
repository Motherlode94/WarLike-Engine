import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';
import {playView,camera2dViews,resetPlayView,setPlayView} from '../js/core/play-view.js';
import {detachedGameView,detachedGameViewActive,drawBothViews,withCamera2d,blitGameView} from '../js/core/game-view-detached.js';
import {createEditorPlayCamera} from '../js/core/editor-play-camera.js';

const fakeCanvas=(width,height)=>{
 const calls=[];
 return {width,height,calls,getBoundingClientRect:()=>({width,height}),getContext:()=>({setTransform(){},fillRect(){},set fillStyle(v){},drawImage:(...args)=>calls.push(args)})};
};
const reset=()=>{state.playing=false;state.camera={x:0,y:0,zoom:1};state.playCameraBackup=null;resetPlayView();detachedGameView.enabled=false;detachedGameView.canvas=null};

test('the detached Game view is off by default and never active outside Play or in a built game',()=>{
 reset();
 assert.equal(detachedGameView.enabled,false);
 assert.equal(detachedGameViewActive(),false);
 detachedGameView.enabled=true;detachedGameView.canvas=fakeCanvas(10,10);
 assert.equal(detachedGameViewActive(),false,'outside Play');
 state.playing=true;
 assert.equal(detachedGameViewActive(),true);
 globalThis.__WARLIKE_BUILD__=true;
 try{assert.equal(detachedGameViewActive(),false,'built game')}finally{delete globalThis.__WARLIKE_BUILD__}
 reset();
});

test('both views are drawn game first, then scene, and the focused view is restored even if a pass throws',()=>{
 reset();state.playing=true;
 for(const focus of ['game','scene']){
  playView.mode=focus;const seen=[];
  drawBothViews({source:{width:4,height:2},game:()=>seen.push(['game',playView.mode]),scene:()=>seen.push(['scene',playView.mode])});
  assert.deepEqual(seen,[['game','game'],['scene','scene']]);
  assert.equal(playView.mode,focus);
  assert.throws(()=>drawBothViews({source:{width:1,height:1},game:()=>{throw Error('boom')},scene:()=>{}}),/boom/);
  assert.equal(playView.mode,focus,'focus restored after an error');
 }
 reset();
});

test('the game image is copied letterboxed into the Game window',()=>{
 reset();const target=fakeCanvas(200,200);detachedGameView.canvas=target;
 assert.equal(blitGameView({width:400,height:100}),true);
 const [,x,y,w,h]=target.calls.at(-1);
 assert.deepEqual([x,y,w,h].map(Math.round),[0,75,200,50],'keeps the 4:1 aspect, centred');
 assert.equal(blitGameView({width:0,height:0}),false);
 reset();
});

test('2D: each pass draws through its own camera and the focused camera stays in state.camera',()=>{
 reset();state.playing=true;
 const editor={x:1,y:1,zoom:2},game={x:50,y:9,zoom:1};
 state.playCameraBackup=JSON.parse(JSON.stringify(editor));state.camera=game;
 // Game view focused (Play starts there): the game camera is state.camera; the editor one comes from before Play.
 let drawn;withCamera2d('game',()=>{drawn={...state.camera}});assert.deepEqual(drawn,game);
 withCamera2d('scene',()=>{drawn={...state.camera}});assert.deepEqual(drawn,editor);
 assert.equal(state.camera,game,'the game keeps writing into its own camera');
 // Scene view focused: the editor camera is state.camera; the game camera waits in camera2dViews.game.
 // (setPlayView copies the editor camera into the camera object in use: compare values, not objects.)
 setPlayView('scene');
 const own=state.camera;
 withCamera2d('game',()=>{drawn={...state.camera}});assert.deepEqual(drawn,{x:50,y:9,zoom:1});
 withCamera2d('scene',()=>{drawn={...state.camera}});assert.deepEqual(drawn,{x:1,y:1,zoom:2});
 assert.equal(state.camera,own);assert.ok(camera2dViews.game);
 reset();
});

test('3D: swapping the cameras for one pass keeps an editor camera drag in progress',()=>{
 const view={yaw:0,pitch:0,radius:10,target:[0,0,0],followPlayer:true,drag:null};
 const sync=createEditorPlayCamera(view);sync(true);
 view.target=[5,0,5];view.yaw=1;// game camera moved by the game
 sync.setSceneView(true);view.drag={nav:'orbit'};view.target=[1,2,3];// the user orbits the editor camera
 assert.equal(sync.setSceneView(false,{keepDrag:true}),true);
 assert.deepEqual(view.target,[5,0,5],'game camera back for the game pass');
 assert.deepEqual(view.drag,{nav:'orbit'},'drag kept');
 sync.setSceneView(true,{keepDrag:true});
 assert.deepEqual(view.target,[1,2,3],'editor camera back where the user left it');
 sync.setSceneView(false);assert.equal(view.drag,null,'a real view change still ends the drag');
});
