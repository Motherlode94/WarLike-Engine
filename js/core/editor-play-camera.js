// The 3D view's orbit state (view3d) is the editor camera outside Play and the game's follow camera in Play.
// Entering Play keeps the editor camera aside and gives it back at Stop. During Play, the Scene view
// (play-view.js) swaps them: the editor camera comes back for the Scene view, the game camera waits, and
// both are swapped again for the Game view, so neither disturbs the other.
const fields=view=>({yaw:view.yaw,pitch:view.pitch,radius:view.radius,target:view.target.slice(),followPlayer:view.followPlayer});
export function createEditorPlayCamera(view,{enter=()=>{},leave=()=>{}}={}){
 let active=false,snapshot=null,game=null,sceneView=false;
 function sync(playing){
  if(!!playing===active)return;
  if(playing){
   snapshot=fields(view);sceneView=false;game=null;
   active=true;view.drag=null;enter();
  }else{
   // Stopping from the Scene view: the editor camera is the one in use; keep where the user put it.
   if(sceneView&&snapshot)snapshot={...fields(view),followPlayer:snapshot.followPlayer};
   active=false;sceneView=false;game=null;
   try{leave()}finally{if(snapshot)Object.assign(view,snapshot,{target:snapshot.target.slice()});view.drag=null;snapshot=null}
  }
 }
 // Scene view in Play: true shows the editor camera, false the game camera. No effect outside Play.
 // keepDrag: the detached Game view (game-view-detached.js) swaps the cameras twice per image; a drag of
 // the editor camera in progress must survive it.
 sync.setSceneView=(on,{keepDrag=false}={})=>{
  if(!active||!!on===sceneView||!snapshot)return false;
  if(on){game=fields(view);Object.assign(view,snapshot,{target:snapshot.target.slice(),followPlayer:false})}
  else{snapshot={...fields(view),followPlayer:snapshot.followPlayer};if(game)Object.assign(view,game,{target:game.target.slice()})}
  sceneView=!!on;if(!keepDrag)view.drag=null;return true;
 };
 sync.sceneView=()=>sceneView;
 return sync;
}
