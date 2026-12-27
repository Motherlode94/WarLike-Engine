// FP.02 — Runtime Ghost Renderer: translucent silhouettes of real objects, shown where they would stand.
// A ghost borrows the look of a source object (its model, sprite and materials) and is drawn with an opacity and a
// tint at another position and facing. Ghosts are not entities: never saved, simulated, scripted, picked or culled
// for Animator.cullingMode, and they cast no shadow. They live in named groups (one per tool that shows them)
// and are all removed when Play stops.
//
// Look (per ghost, at each call): a tint (default: light blue, so a ghost never passes for the real object),
// an opacity, the pose, a facing of its own (fixed when shown; never follows the source's rotation) and whether
// it casts shadows (off by default). A ghost has no collider, Rigidbody, script or navigation: physics and
// gameplay never see it.
//
// Pose:
//  - 'rest' (default): the first image of the animation the object starts with, still (as the Scene view);
//    the bind pose when it has none. 2D: the first image of the sprite's animation;
//  - 'current': the source's pose of this frame (a walking character shows its stride);
//  - 'clip': one image of a named clip ({clip:'Walk', time:.4}), still;
//  - 'bind': the model's bind pose (T-pose).

import {spritePivot2d} from './sprite-pivot-2d.js';

/** @typedef {{source:any,x:number,y:number,elevation3d?:number,rotation?:number,pose?:'rest'|'current'|'clip'|'bind',clip?:string,time?:number,state?:'neutral'|'valid'|'invalid',opacity?:number,tint?:string|null,tintStrength?:number,castShadows?:boolean,pulse?:number}} GhostSpec */
export const GHOST_DEFAULTS=Object.freeze({opacity:.45,tint:'#5ec8ff',tintStrength:.65,pose:'rest',castShadows:false});
// The convention of placement and formation previews in games: a translucent blue (or white) ghost by default,
// green where the placement is valid, red — and a little more opaque — where it is not. Explicit tint / opacity
// win over a state.
export const GHOST_STATES=Object.freeze({neutral:Object.freeze({tint:'#5ec8ff',opacity:.45}),valid:Object.freeze({tint:'#46e07a',opacity:.45}),invalid:Object.freeze({tint:'#ff4040',opacity:.6})});
const POSES=['rest','current','clip','bind'];

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(/** @type {number} */v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const HEX=/^#[0-9a-f]{6}$/i;
// Fields a ghost never takes from its source: what would make it act as a GameObject.
const OWN=['id','name','parentId','children','tags','layer','warScripts','webScripts','csharpScripts','scripts','blueprints','warNodes','rigidbody','rigidbody2d','collider','collider2d','collider3d','colliders','boxCollider2d','circleCollider2d','capsuleCollider2d','polygonCollider2d','meshCollider','terrainCollider','joints','joint2d','physicsMaterial','vehicle','playable3d','controller2d','characterController2d','trigger','isTrigger','characterController','navMeshAgent','locomotion','navMeshObstacle','audioEnabled','audioSource','lightType','light2d','camera2d','sceneCamera3d','cameraRig','particleSystem','fxEmitter','trailRenderer','lineRenderer','cloth','socket3d','worldMatrix3d','localMatrix3d','matrixReference3d','localSpace3d','lodGroup','editorHidden','selected'];

/** Seconds for the pulse: performance time where it exists (browsers), else 0 (a steady opacity). */
const clock=()=>typeof performance!=='undefined'?performance.now()/1000:0;
/** @type {Map<string,{specs:GhostSpec[],objects:any[]}>} */
const groups=new Map();
let serial=0;

/**
 * Show (or replace) a group of ghosts. Each spec: the source object (or its id), the ghost's centre (scene pixels:
 * x across, y along the ground; as nav-mesh-agent's agentPoint), elevation3d (default: the source's when first
 * drawn, then fixed), rotation (degrees; default: the
 * source's rotation when the ghost is first drawn, then fixed), pose ('rest' | 'current' | 'clip' with clip and
 * time | 'bind'), opacity (0–1, default .45), tint ('#rrggbb', default light blue; null: no tint), tintStrength
 * (0–1, default .65), state ('neutral' | 'valid' | 'invalid': blue, green, red; explicit tint and opacity win),
 * castShadows (default false) and pulse (pulses per second of the opacity, to draw the eye; default 0: steady).
 * @param {string} key @param {GhostSpec[]} specs
 */
export function showGhosts(key,specs){
 const id=String(key||'');if(!id)return 0;
 const list=(Array.isArray(specs)?specs:[]).slice(0,256).filter(s=>s&&s.source!=null&&Number.isFinite(Number(s.x))&&Number.isFinite(Number(s.y)));
 if(!list.length){groups.delete(id);return 0}
 const previous=groups.get(id)?.objects||[];
 groups.set(id,{specs:list.map(s=>({...s})),objects:list.map((_,i)=>previous[i]||{})});
 return list.length;
}
/** @param {string} key */
export function clearGhosts(key){return groups.delete(String(key||''))}
export function clearAllGhosts(){groups.clear()}
export function ghostGroups(){return [...groups.keys()]}
/** @param {string} key */
export function ghostSpecs(key){return (groups.get(String(key||''))?.specs||[]).map(s=>({...s}))}

/** @param {any} o @returns {{opacity:number,state:string,pulse:number,tint:number[]|null,strength:number,pose:'rest'|'current'|'clip'|'bind',clip:string,time:number,castShadows:boolean,sourceId:any}|null} */
export const ghostOf=o=>o?._ghost||null;

/** Mix a renderer colour (r, g, b, a in 0–1) towards the ghost's tint; alpha × opacity is applied by the renderer. */
export function ghostShade(o,shade){
 const g=o?._ghost;if(!g||!g.tint)return shade;
 const k=g.strength;return [0,1,2].map(i=>(shade[i]??1)*(1-k)+g.tint[i]*k).concat([shade[3]??1]);
}
const rgb=(/** @type {string} */hex)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);

/**
 * The ghosts to draw this frame, built over their source's current state (model, sprite, animation fields), with the
 * ghost's own transform. The same object is reused frame after frame for a given ghost, so per-object renderer caches
 * stay bounded. A ghost whose source is gone, disabled or hidden is not drawn.
 * @param {any[]} entities @param {'2d'|'3d'} mode
 */
export function ghostObjects(entities,mode){
 if(!groups.size)return [];
 const byId=new Map((entities||[]).map(o=>[o.id,o])),out=[];
 for(const [key,group] of groups){
  group.specs.forEach((s,i)=>{
   const source=typeof s.source==='object'?(entities.includes(s.source)?s.source:null):byId.get(s.source);
   if(!source||source.enabled===false||source.visible===false||source._sequenceDestroyed)return;
   const o=group.objects[i];
   if(o._ghostSource!==source){for(const k of Object.keys(o))delete o[k];o._ghostSerial=++serial}
   Object.assign(o,source);for(const k of OWN)delete o[k];
   const w=n(source.w,32),depth=n(source.depth3d,n(source.h,32));
   o.id='ghost:'+key+':'+o._ghostSerial;o.name=String(source.name||'')+' (ghost)';o._ghostSource=source;
   // Its own place: x, y given; height given, or the source's when first drawn — then fixed (a ghost does not bob
   // or settle with the object it copies).
   if(mode==='3d'){o.x=n(s.x)-w/2;o.y=n(s.y)-depth/2;if(!(s.elevation3d!=null&&Number.isFinite(Number(s.elevation3d))))s.elevation3d=n(source.elevation3d);o.elevation3d=Number(s.elevation3d)}
   else{
    // 2D: the spec point is where the sprite's pivot lands (as agentPoint, which is the sprite pivot in 2D).
    const p=spritePivot2d(source);o.x=n(source.x)+n(s.x)-p.x;o.y=n(source.y)+n(s.y)-p.y;
   }
   // Its own facing: given, or the source's when first drawn — then fixed, whatever the source does.
   if(!(s.rotation!=null&&Number.isFinite(Number(s.rotation))))s.rotation=n(source.rotation);o.rotation=Number(s.rotation);
   const preset=GHOST_STATES[/** @type {'neutral'|'valid'|'invalid'} */(String(s.state))]||GHOST_STATES.neutral;
   const tintText=s.tint===undefined?preset.tint:s.tint,tint=typeof tintText==='string'&&HEX.test(tintText)?rgb(tintText):null;
   const pose=POSES.includes(String(s.pose))?/** @type {'rest'|'current'|'clip'|'bind'} */(s.pose):GHOST_DEFAULTS.pose,casts=s.castShadows===true;
   // Mesh Renderer › Lighting (what the renderers read): casts only when asked; never receives a shadow, so it
   // reads the same wherever it stands (a moving object's shadow does not flicker on it).
   o.castShadows=casts;o.meshShadows={enabled:true,castShadows:casts?'on':'off',receiveShadows:false};
   const base=clamp(n(s.opacity,preset.opacity),0,1),pulse=Math.max(0,Math.min(4,n(s.pulse)));
   o._ghost={opacity:pulse?base*(.65+.35*Math.cos(2*Math.PI*pulse*clock())):base,state:GHOST_STATES[/** @type {'neutral'|'valid'|'invalid'} */(String(s.state))]?String(s.state):'neutral',pulse,tint,strength:tint?clamp(n(s.tintStrength,GHOST_DEFAULTS.tintStrength)):0,pose,clip:pose==='clip'?String(s.clip||''):'',time:pose==='clip'?Math.max(0,n(s.time)):0,castShadows:casts,sourceId:source.id};
   if(mode!=='3d'){
    // 2D tint: the Sprite Renderer's own multiply tint, pulled towards the ghost's colour.
    if(tint){const base=typeof source.spriteRenderer2d?.tint==='string'&&HEX.test(source.spriteRenderer2d.tint)?rgb(source.spriteRenderer2d.tint):[1,1,1],k=o._ghost.strength;
     o.spriteRenderer2d={...(source.spriteRenderer2d||{}),tint:'#'+base.map((b,i)=>Math.round(clamp(b*(1-k+k*tint[i]))*255).toString(16).padStart(2,'0')).join('')};
     // A plain-colour sprite is pulled towards the tint (as in 3D), not multiplied: multiplying only darkens, and a
     // dark ghost vanishes on a ground of the same hue (green on grass).
     if(typeof source.color==='string'&&HEX.test(source.color)){const c=rgb(source.color);o.color='#'+c.map((v,i)=>Math.round(clamp(v*(1-k)+tint[i]*k)*255).toString(16).padStart(2,'0')).join('');o.spriteRenderer2d.tint='#ffffff'}}
    // 2D rest pose: the first image of the sprite's animation.
    // 2D still poses: the first image of the sprite's animation, or one image of a named clip.
    const base=source.spriteAnimation2d;
    if(pose!=='current'&&base){
     const named=pose==='clip'&&Array.isArray(base.clips)?base.clips.find((/** @type {any} */c)=>c.name===o._ghost.clip):null,a={...base,...(named||{})};
     const count=Math.max(1,Array.isArray(a.grid?.sequence)?a.grid.sequence.length:Math.floor(n(a.frames,1)));
     o.spriteAnimation2d={...a,preview:false,editorFrame:named?Math.floor(o._ghost.time*Math.max(.1,n(a.fps,8)))%count:0};
    }
   }
   if(o._ghost.opacity>0)out.push(o);
  });
 }
 return out;
}
