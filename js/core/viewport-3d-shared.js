// WarLike 3D viewport — state and math shared by the renderer, game flow, picking and editor camera.
// `view3d` is the single view state; every part reads and writes it.
import {editorServices} from './editor-services.js';
import {findPlayerActor} from './player-actor.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {getAsset} from '../assets/catalog.js';
import {lanActor} from './lan-state.js';
import {state} from './state.js';
import {glbAuthoredDimensions3d} from './glb-visual-transform-3d.js';
import {drawnBoxCorners3d} from './scene-graph-v2.js';
export const record=(...args)=>editorServices.record(...args);
// Scene View zoom-out limit in metres: a 2 km map fits on screen.
export const EDITOR_MAX_RADIUS_3D=5000;
export const EDITOR_MIN_RADIUS_3D=.05;
// Near plane follows precision zoom, keeps the normal depth precision at scene scale and moves away with a very
// distant view (a thousandth of it), where 10 cm would leave no depth precision.
export const editorNearClip3d=radius=>Math.max(.002,Math.min(.1,radius*.1),radius*.001);
export const view3d={enabled:false,animatedWater:false,yaw:-.68,pitch:.62,radius:25,target:[9,0,6],drag:null,gl:null,error:null,followPlayer:true};
export const playableActor=entities=>lanActor(entities,findPlayerActor(entities,{mode:'3d'}));
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const V={
 add:(a,b)=>a.map((x,i)=>x+b[i]),sub:(a,b)=>a.map((x,i)=>x-b[i]),
 mul:(a,n)=>a.map(v=>v*n),dot:(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0),
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 norm:a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)}
};
export const objectBounds3d=o=>{
 const asset3d=get3dAsset(o.assetId),asset=getAsset(o.assetId)||asset3d;
 // GLB dimensions are authored metres (64 px/m), not interaction hit targets.
 // Keep the historical primitive bounds, but never inflate a thin GLB mesh.
 const glb=!!o.model3dId||asset3d?.shape==='glb'||asset?.shape==='glb';
 const fallback={w:Math.max(.25,o.w/64),d:Math.max(.25,(o.depth3d??(asset?.category==='Vehicles'?o.h*.65:o.w*.8))/64),h:Math.max(.2,(asset?.shape==='glb'?o.h:asset?.category==='Buildings'?o.h*1.45:asset?.category==='Vehicles'?o.h*.60:o.h)/64)};
 const {w:width,h:height,d:depth}=glb?glbAuthoredDimensions3d(o,fallback):fallback;
 return {x:(o.x+o.w/2)/64,y:height/2+(Number(o.elevation3d)||0),z:(o.y+(o.depth3d??o.h)/2)/64,w:width,h:height,d:depth};
};
export const sceneCamera3d=(target,yaw,pitch,radius)=>{
 const eye=[target[0]+radius*Math.cos(pitch)*Math.sin(yaw),target[1]+radius*Math.sin(pitch),target[2]+radius*Math.cos(pitch)*Math.cos(yaw)];
 // Straight down or up, the view keeps its yaw: the world's up no longer gives a right side.
 const forward=V.norm(V.sub(target,eye)),side=V.cross(forward,[0,1,0]),right=Math.hypot(...side)>1e-6?V.norm(side):[Math.cos(yaw),0,-Math.sin(yaw)],up=V.norm(V.cross(right,forward));
 return {eye,forward,right,up};
};
export const isOrtho=cam=>cam?.projection==='orthographic';
const EDITOR_LENS=Math.tan(Math.PI/6);// half the 60° field of view of the Scene view
/** Distance at which a perspective view shows things at the size `cam` shows them (pointer tolerances). */
export const viewScaleDistance3d=(cam,distance)=>isOrtho(cam)?Math.max(.01,Number(cam.orthographicSize)||5)/EDITOR_LENS:distance;
// Optional author-supplied opening view, independent of the runtime camera.
export function restoreEditorView3d(view,pose){
 if(!Array.isArray(pose?.target)||pose.target.length!==3||!pose.target.every(Number.isFinite)||
    ![pose.radius,pose.pitch,pose.yaw].every(Number.isFinite)||
    pose.radius<EDITOR_MIN_RADIUS_3D||pose.radius>EDITOR_MAX_RADIUS_3D||Math.abs(pose.pitch)>Math.PI/2)return false;
 Object.assign(view,{target:pose.target.slice(),radius:pose.radius,pitch:pose.pitch,yaw:pose.yaw,orthographic:pose.orthographic===true});
 return true;
}
/**
 * The camera of the Scene view. Orthographic (view.orthographic): what is at the target keeps its size on screen, and
 * nothing is cut in front of the eye — an orthographic view has no viewpoint, its near plane is behind the eye.
 */
export function editorCameraPose3d(view){
 const pose=sceneCamera3d(view.target,view.yaw,view.pitch,view.radius),reach=Math.max(300,view.radius*4);
 return view.orthographic?{...pose,projection:'orthographic',orthographicSize:view.radius*EDITOR_LENS,nearClip:-reach,farClip:reach}
  :{...pose,nearClip:editorNearClip3d(view.radius),farClip:reach};
}

/**
 * State shared by the parts of one 3D viewport (renderer, game flow, picking, editor camera).
 * Each part adds the functions and values the other parts need; editor-only hooks keep
 * harmless defaults so the game player runs without the editor camera.
 * @typedef {{canvas:HTMLCanvasElement,host:HTMLElement,buttons:{toggle:HTMLElement,focus:HTMLElement,status:HTMLElement},[key:string]:any}} Viewport3dContext
 */
/**
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} host
 * @param {{toggle:HTMLElement,focus:HTMLElement,status:HTMLElement}} buttons
 * @returns {Viewport3dContext}
 */
export function createViewport3dContext(canvas,host,buttons){
 return {canvas,host,buttons,
  // Editor hooks (replaced by createEditorCamera3d).
  updateGizmos:()=>{},renderSceneCameraMarkers:()=>{},
  focusScene:()=>focusScene3d(),sync:()=>{},change:()=>false};
}
/**
 * SCENE.HOME.01 — where the Scene view looks when there is nothing to frame: the world origin, close enough for a
 * 1 m object created there to be plainly visible (as a new Godot scene does).
 */
export const EDITOR_HOME_3D=Object.freeze({target:Object.freeze([0,0,0]),radius:10});
/** The farthest the view goes by itself when a project opens: a whole terrain is not a useful first image. */
export const EDITOR_HOME_MAX_RADIUS_3D=60;
/**
 * Pure: the Scene view for a scene that has just been opened — its content framed whatever the selection, or the home
 * view when it has nothing to show. Cameras and directional lights do not count: they are not what the author looks at.
 * @param {any[]} entities @param {(o:any)=>{x:number,y:number,z:number,w:number,h:number,d:number}} bounds
 * @returns {{target:number[],radius:number}}
 */
export function homeView3d(entities,bounds=objectBounds3d){
 const visual=(Array.isArray(entities)?entities:[]).filter(o=>o&&o.enabled!==false&&!o.sceneCamera3d&&o.lightType!=='directional');
 let minx=Infinity,maxx=-Infinity,minz=Infinity,maxz=-Infinity,miny=Infinity,maxy=-Infinity;
 for(const o of visual){const b=bounds(o);if(![b.x,b.y,b.z,b.w,b.h,b.d].every(Number.isFinite))continue;minx=Math.min(minx,b.x-b.w/2);maxx=Math.max(maxx,b.x+b.w/2);minz=Math.min(minz,b.z-b.d/2);maxz=Math.max(maxz,b.z+b.d/2);miny=Math.min(miny,b.y-b.h/2);maxy=Math.max(maxy,b.y+b.h/2)}
 if(!Number.isFinite(minx))return {target:[...EDITOR_HOME_3D.target],radius:EDITOR_HOME_3D.radius};
 return {target:[(minx+maxx)/2,(miny+maxy)/2,(minz+maxz)/2],radius:clamp(Math.max(maxx-minx,maxy-miny,maxz-minz)*1.8,3,EDITOR_HOME_MAX_RADIUS_3D)};
}
/** Frames the selection (or the whole scene) in view3d. */
export function focusScene3d(){
 const visualEntities=state.entities.filter(o=>o.enabled!==false&&!o.sceneCamera3d&&o.lightType!=='directional');
 const arr=state.selected.length?state.entities.filter(o=>state.selected.includes(o.id)):(visualEntities.length?visualEntities:state.entities);
 if(!arr.length){view3d.target=[...EDITOR_HOME_3D.target];view3d.radius=EDITOR_HOME_3D.radius;return}
 let minx=Infinity,maxx=-Infinity,minz=Infinity,maxz=-Infinity,miny=Infinity,maxy=-Infinity;
 // The box around what is drawn: turned objects and children of a scaled parent included.
 for(const o of arr)for(const [x,y,z] of drawnBoxCorners3d(o,objectBounds3d(o))){minx=Math.min(minx,x);maxx=Math.max(maxx,x);minz=Math.min(minz,z);maxz=Math.max(maxz,z);miny=Math.min(miny,y);maxy=Math.max(maxy,y)}
 view3d.target=[(minx+maxx)/2,(miny+maxy)/2,(minz+maxz)/2];view3d.radius=clamp(Math.max(maxx-minx,maxy-miny,maxz-minz)*1.8,EDITOR_MIN_RADIUS_3D,EDITOR_MAX_RADIUS_3D);
}
/**
 * One image per animation frame: the game flow ticks, then the renderer draws.
 * @param {Viewport3dContext} vp
 */
export function startViewportLoop3d(vp){
 function draw(now=performance.now()){
  requestAnimationFrame(draw);
  // The editor may draw the image itself (detached Game view); the game player never sets this.
  if(vp.drawFrame3d?.(now)){vp.afterFrame?.();return}
  const frame=vp.tickFrame3d(now);
  if(frame)vp.renderFrame3d(frame);
  vp.afterFrame?.();
 }
 requestAnimationFrame(draw);
}
