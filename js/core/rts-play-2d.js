// RTS extension · mouse and command camera of a 2D game. Same module in the editor
// (Tester), play.html and exported games: selection, orders, building placement,
// camera scrolling. In 3D the view (viewport-3d.js) does the same with its own camera.
import {state,notify} from './state.js';
import {workspace} from './workspaces.js';
import {gameIsRunning} from './game-session.js';
import {isLanGuest} from './lan-state.js';
import {gameplayInputBlocked,gameplayKeys} from './gameplay-input.js';
import {sequenceRuntime} from './logic-sequences.js';
import {activeSceneCamera2d} from './scene-camera-2d.js';
import {orderRtsMove,orderRtsGroup,isRtsSelectable} from './rts-orders.js';
import {rtsWorldBounds,rtsOrderableIds,rtsPlayerTeamOf,rtsTeamOf} from './rts-economy.js';
import {rtsPlacing,rtsHoverPlacement,rtsConfirmPlacement,rtsCancelPlacement,isRtsSite,rtsAssignBuilder} from './rts-build.js';
import {rtsCameraSettings,rtsPanDirection,stepRtsCamera2d,zoomRtsCamera2d,centerRtsCamera2d,rtsCenter2d,rtsStartPoint} from './rts-camera.js';

const pointer={x:0,y:0,inside:false};
let hasPlayer=()=>false,pan=null,started=null;
const bounds=()=>rtsWorldBounds(state.entities,state.entities.find(o=>o.enabled!==false&&o.rtsMinimap&&o.rtsMinimap.enabled!==false)?.rtsMinimap||{});
// Settings of the command camera when it drives the 2D view right now, else null.
export const rtsCamera2dSettings=()=>state.playing&&workspace.mode==='2d'&&!hasPlayer()&&!activeSceneCamera2d(state.entities)?rtsCameraSettings(state.entities):null;
export const rtsCamera2dActive=()=>!!rtsCamera2dSettings();
const inside=(o,point)=>point.x>=o.x&&point.x<=o.x+o.w&&point.y>=o.y&&point.y<=o.y+o.h;
// Topmost object under the pointer that passes the test (drawn last = on top).
export const rtsObjectAt=(entities,point,test=()=>true)=>{for(let i=entities.length-1;i>=0;i--){const o=entities[i];if(o.visible!==false&&o.enabled!==false&&!o._fogHidden&&inside(o,point)&&test(o))return o}return null};
const allocate={allocateId(){state.nextId=Math.max(state.nextId,...state.entities.map(o=>o.id+1));return state.nextId++}};

// One left or right press in the running game. Returns true when it was used.
export function rtsPointerDown2d(entities,point,{button=0,additive=false,queue=false}={}){
 if(rtsPlacing()){
  if(button===0){if(rtsConfirmPlacement(entities,point,{mode:'2d',globals:sequenceRuntime.globals,ctx:allocate}).ok)notify()}
  else if(button===2)rtsCancelPlacement();
  return true;
 }
 if(button===0){
  const unit=rtsObjectAt(entities,point,isRtsSelectable);if(!unit)return false;
  state.selected=additive?(state.selected.includes(unit.id)?state.selected.filter(id=>id!==unit.id):[...state.selected,unit.id]):[unit.id];notify();return true;
 }
 if(button!==2)return false;
 const own=rtsOrderableIds(entities,state.selected);if(!own.length)return false;
 // Right click on a building site of my team: the selected builders go and build it.
 const site=rtsObjectAt(entities,point,isRtsSite);
 if(site&&entities.filter(o=>own.includes(o.id)).filter(o=>rtsAssignBuilder(o,site)).length)return true;
 const foe=rtsObjectAt(entities,point,o=>!!(o.ai?.enabled||o.tags?.includes('enemy')));
 return !!(foe?orderRtsGroup(entities,own,'attack',foe.id):orderRtsMove(entities,own,point,{queue}));
}

// Called once per frame by the 2D game while there is no character to follow.
export function updateRtsCamera2d(dt,canvas){
 const settings=rtsCamera2dSettings();if(!settings||!canvas)return false;
 const viewport={width:canvas.clientWidth,height:canvas.clientHeight};if(!(viewport.width>0)||!(viewport.height>0))return false;
 const world=bounds();
 // Start of a game: on the player's headquarters and at the asked zoom, once.
 if(started!==sequenceRuntime.globals){
  started=sequenceRuntime.globals;const base=settings.startOnBase?rtsStartPoint(state.entities,rtsPlayerTeamOf(state.entities),rtsTeamOf):null;
  if(base||settings.zoom>0)Object.assign(state.camera,centerRtsCamera2d(state.camera,base||rtsCenter2d(state.camera,viewport),viewport,world,settings.zoom>0?settings.zoom:null));
 }
 if(pan||!gameIsRunning()||gameplayInputBlocked())return true;
 const next=stepRtsCamera2d(state.camera,rtsPanDirection(gameplayKeys(state.keys),pointer,viewport,settings),dt,viewport,world,settings);
 if(next!==state.camera)Object.assign(state.camera,next);
 return true;
}
export function resetRtsPlay2d(){pan=null;started=null;pointer.inside=false;rtsCancelPlacement()}

export function bindRtsPlay2d(canvas,{player=()=>null}={}){
 hasPlayer=()=>!!player();
 const screen=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*canvas.clientWidth/r.width,y:(e.clientY-r.top)*canvas.clientHeight/r.height}};
 const world=p=>({x:(p.x-state.camera.x)/state.camera.zoom,y:(p.y-state.camera.y)/state.camera.zoom});
 const viewport=()=>({width:canvas.clientWidth,height:canvas.clientHeight});
 const live=()=>state.playing&&workspace.mode==='2d'&&gameIsRunning()&&!gameplayInputBlocked()&&!isLanGuest();
 canvas.addEventListener('contextmenu',e=>{if(state.playing&&(rtsPlacing()||state.entities.some(isRtsSelectable)))e.preventDefault()});
 canvas.addEventListener('pointerdown',e=>{
  if(!live())return;const p=screen(e);
  if(e.button===1&&rtsCamera2dActive()){pan={pointer:e.pointerId,x:p.x,y:p.y,cx:state.camera.x,cy:state.camera.y};canvas.setPointerCapture?.(e.pointerId);e.preventDefault();return}
  if(rtsPointerDown2d(state.entities,world(p),{button:e.button,additive:e.shiftKey||e.ctrlKey||e.metaKey,queue:e.shiftKey}))e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
  const p=screen(e);Object.assign(pointer,{x:p.x,y:p.y,inside:true});
  if(!state.playing||workspace.mode!=='2d')return;
  if(pan&&pan.pointer===e.pointerId){const moved={...state.camera,x:pan.cx+p.x-pan.x,y:pan.cy+p.y-pan.y};Object.assign(state.camera,centerRtsCamera2d(moved,rtsCenter2d(moved,viewport()),viewport(),bounds()));return}
  if(rtsPlacing()&&live())rtsHoverPlacement(state.entities,world(p),'2d');
 });
 const release=e=>{if(pan&&(!e||pan.pointer===e.pointerId))pan=null};
 canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
 canvas.addEventListener('pointerleave',()=>{pointer.inside=false});
 canvas.addEventListener('wheel',e=>{
  if(!live()||!rtsCamera2dActive()||!e.deltaY)return;e.preventDefault();
  Object.assign(state.camera,zoomRtsCamera2d(state.camera,e.deltaY<0?1.1:1/1.1,screen(e),viewport(),bounds()));
 },{passive:false});
 // Escape leaves the placement of a building before anything else reads the key.
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.playing&&rtsPlacing()){rtsCancelPlacement();e.preventDefault();e.stopImmediatePropagation()}},true);
}
