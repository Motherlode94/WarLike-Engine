import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';
import {playView,camera2dViews,resetPlayView,setPlayView} from '../js/core/play-view.js';
import {detachedGameView,detachedGameViewActive,drawBothViews,withCamera2d,blitGameView,gameViewLayout,gameViewAspect,gameViewCamera,gameViewGizmos} from '../js/core/game-view-detached.js';
import {createEditorPlayCamera} from '../js/core/editor-play-camera.js';

const fakeCanvas=(width,height)=>{
 const calls=[];
 return {width,height,calls,getBoundingClientRect:()=>({width,height}),getContext:()=>({setTransform(){},fillRect(){},set fillStyle(v){},drawImage:(...args)=>calls.push(args)})};
};
const reset=()=>{state.playing=false;state.camera={x:0,y:0,zoom:1};state.playCameraBackup=null;resetPlayView();detachedGameView.enabled=false;detachedGameView.canvas=null};

test('the separate Game view is off by default, active in Edit and Play once open, never in a built game',()=>{
 reset();
 assert.equal(detachedGameView.enabled,false);
 assert.equal(detachedGameViewActive(),false);
 detachedGameView.enabled=true;detachedGameView.canvas=fakeCanvas(10,10);
 assert.equal(detachedGameViewActive(),true,'Edit: the Game view shows the scene too (Unity)');
 state.playing=true;
 assert.equal(detachedGameViewActive(),true,'Play');
 globalThis.__WARLIKE_BUILD__=true;
 try{assert.equal(detachedGameViewActive(),false,'built game')}finally{delete globalThis.__WARLIKE_BUILD__}
 reset();
});

test('in Edit the Game pass is the preview through the game camera; Scene pass and focus are restored',()=>{
 reset();playView.preview=true;// the Game tab was shown in the main viewport
 const seen=[];
 drawBothViews({source:{width:4,height:2},game:()=>seen.push(['game',playView.mode,playView.preview,detachedGameView.pass]),scene:()=>seen.push(['scene',playView.mode,playView.preview,detachedGameView.pass])});
 assert.deepEqual(seen,[['game','game',true,'game'],['scene','scene',false,'scene']]);
 assert.equal(playView.preview,true);assert.equal(detachedGameView.pass,null);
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

test('the game image is fitted to the Game view, cropped to the chosen aspect, scaled and moved',()=>{
 reset();const target=fakeCanvas(200,200);detachedGameView.canvas=target;
 assert.equal(blitGameView({width:400,height:100}),true);
 const [,sx,sy,sw,sh,dx,dy,dw,dh]=target.calls.at(-1);
 assert.deepEqual([sx,sy,sw,sh],[0,0,400,100]);
 assert.deepEqual([dx,dy,dw,dh].map(Math.round),[0,75,200,50],'Free Aspect: the 4:1 image fitted, centred');
 assert.equal(blitGameView({width:0,height:0}),false);
 const s={aspect:'16:9',width:0,height:0,scale:1,fit:true,panX:0,panY:0,cameraId:null,gizmos:false};
 let l=gameViewLayout({width:2000,height:900},{width:1600,height:900},s);
 assert.ok(Math.abs(l.sw/l.sh-16/9)<1e-9,'16:9 crop keeps the height (same vertical field of view)');assert.equal(l.sh,900);assert.equal(Math.round(l.sx),Math.round((2000-1600)/2));
 l=gameViewLayout({width:1000,height:1000},{width:400,height:400},{...s,aspect:'4:3'});assert.ok(Math.abs(l.sw/l.sh-4/3)<1e-9);
 assert.equal(gameViewAspect({...s,aspect:'custom',width:2560,height:1080}),2560/1080);
 assert.equal(gameViewAspect({...s,aspect:'free'}),null);
 // Scale 2× (not Fit): the image is twice the fitted size and can be moved, within its edges only.
 l=gameViewLayout({width:800,height:400},{width:800,height:400},{...s,aspect:'free',fit:false,scale:2,panX:9999,panY:-9999});
 assert.deepEqual([l.dw,l.dh],[1600,800]);assert.deepEqual([l.panX,l.panY],[400,-200]);assert.deepEqual([l.dx,l.dy],[0,-400]);
 l=gameViewLayout({width:800,height:400},{width:800,height:400},{...s,aspect:'free',fit:true,scale:3,panX:50});
 assert.deepEqual([l.dw,l.dh,l.panX],[800,400,0],'Fit ignores scale and pan');
 reset();
});

test('the « Display » camera and Gizmos apply to the Game pass only',()=>{
 reset();detachedGameView.settings.cameraId=7;detachedGameView.settings.gizmos=true;
 const entities=[{id:7,name:'Cam B',sceneCamera3d:{}}];
 assert.equal(gameViewCamera(entities),null,'outside the Game pass');assert.equal(gameViewGizmos(),false);
 let seen=null;
 drawBothViews({source:{width:2,height:2},game:()=>{seen=[gameViewCamera(entities)?.id,gameViewGizmos()]},scene:()=>{seen.push(gameViewCamera(entities),gameViewGizmos())}});
 assert.deepEqual(seen,[7,true,null,false]);
 entities[0].enabled=false;
 drawBothViews({source:{width:2,height:2},game:()=>{seen=gameViewCamera(entities)},scene:()=>{}});assert.equal(seen,null,'a disabled camera is not shown');
 detachedGameView.settings.cameraId=null;detachedGameView.settings.gizmos=false;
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

test('Mute Audio silences the game in the editor without changing the volume',async()=>{
 const {audio,setEditorAudioMuted,setAudioVolume}=await import('../js/core/audio.js');
 const before={master:audio.master,volume:audio.volume};
 audio.master={gain:{value:audio.volume}};
 try{
  setEditorAudioMuted(true);assert.equal(audio.master.gain.value,0);
  setAudioVolume(.7);assert.equal(audio.volume,.7,'volume kept');assert.equal(audio.master.gain.value,0,'still muted');
  setEditorAudioMuted(false);assert.equal(audio.master.gain.value,.7);
 }finally{setEditorAudioMuted(false);audio.master=before.master;audio.volume=before.volume}
});

test('a point of the Game view maps back to the game screen through aspect, bars, scale and pan',async()=>{
 const {gameViewPointToScreen,gameViewLayout:layoutOf}=await import('../js/core/game-view-detached.js');
 // Game drawn at 800×400 CSS (1600×800 device), Game view 400×400 CSS (800×800 device), Free Aspect, Fit.
 const source={width:1600,height:800,cssWidth:800,cssHeight:400,view:{width:800,height:800}},box={width:400,height:400};
 const s={aspect:'free',width:0,height:0,scale:1,fit:true,panX:0,panY:0,cameraId:null,gizmos:false};
 assert.deepEqual(gameViewPointToScreen(200,200,box,source,s),{x:400,y:200,width:800,height:400},'centre → centre');
 assert.equal(gameViewPointToScreen(200,10,box,source,s),null,'black bar (top) → no game point');
 const corner=gameViewPointToScreen(0,100,box,source,s);assert.ok(Math.abs(corner.x)<1e-9&&Math.abs(corner.y)<1e-9,'top-left of the image → 0,0');
 // 4:3 crop keeps the height: the Game view centre is still the game centre; a point at the right edge of the
 // cropped image is inside the game, 3/4 of the way.
 const c43={...s,aspect:'4:3'},l=layoutOf(source,source.view,c43);
 const right=gameViewPointToScreen((l.dx+l.dw)/2-0.01,200,box,source,c43);
 assert.ok(Math.abs(right.x-(l.sx+l.sw)/2)<1,'right edge of the 4:3 image → right edge of the crop');
 // Scale ×2, panned: the point under the cursor follows the image.
 const z={...s,fit:false,scale:2,panX:100,panY:0},lz=layoutOf(source,source.view,z);
 const p=gameViewPointToScreen(200,200,box,source,z);
 const expectedX=(lz.sx+(400-lz.dx)*lz.sw/lz.dw)/2;assert.ok(Math.abs(p.x-expectedX)<1e-6&&p.x<400,'pan to the right shows more of the left: '+p.x);
 assert.equal(gameViewPointToScreen(1,1,box,null,s),null);
});

test('Game view pointer events reach the game only while the Game view has the focus',async()=>{
 const {pointerState,feedGamePointer,resetPointerState}=await import('../js/core/pointer-state.js');
 reset();state.playing=true;resetPointerState();
 assert.equal(feedGamePointer('down',{x:10,y:20,width:800,height:400},{button:2}),true);
 assert.deepEqual([pointerState.screenX,pointerState.screenY,pointerState.screenWidth,pointerState.screenHeight],[10,20,800,400]);
 // Unity numbering (0 left, 1 right, 2 middle): the browser's right button (2) is Input.GetMouseButton(1).
 assert.ok(pointerState.pressed.has(1),'right click reaches the game (RTS orders)');
 feedGamePointer('up',null,{button:2});assert.ok(pointerState.released.has(1));
 setPlayView('scene');resetPointerState();
 assert.equal(feedGamePointer('down',{x:1,y:1,width:10,height:10},{button:0}),false,'Scene focused: no gameplay click');
 assert.equal(pointerState.pressed.size,0);
 reset();
});

test('two views, one simulation step: only the Game pass advances animations and particles (dt 0 for the Scene pass)',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../js/core/viewport-3d.js',import.meta.url),'utf8');
 const scene=source.match(/scene:\(\)=>\{[^}]*renderFrame3d\(([^)]*)\)/);
 assert.ok(scene,'scene pass found');assert.match(scene[1],/dt:0/,'the Scene pass draws with dt 0');
 const game=source.match(/game:\(\)=>\{[^}]*renderFrame3d\(([^)]*)\)/);
 assert.ok(game&&!/dt:0/.test(game[1]),'the Game pass keeps the frame time');
});
