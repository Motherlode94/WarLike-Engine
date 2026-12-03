// @ts-check
// Unity Character Controller (3D): a capsule moved by script, never by forces.
//
//   controller.Move(x, y, z)       moves by this motion, in metres (world axes: y up), sliding along
//                                  walls, climbing steps up to Step Offset and slopes up to Slope Limit.
//   controller.SimpleMove(x, z)    moves at this speed (m/s) on the ground plane; gravity is applied for you,
//                                  the vertical part is ignored, as in Unity.
//   controller.isGrounded          the capsule touched the ground during the last move.
//   controller.velocity            actual speed of the last move (m/s).
//   controller.collisionFlags      0 none · 1 sides · 2 above · 4 below (Unity CollisionFlags).
//
// With Rapier (the default physics), the capsule is a Rapier kinematic character controller:
// autostep, slope limit, slide and snap to ground. With the built-in physics it moves the capsule's
// box through the scene's colliders (no steps or slopes): the capsule still never enters a wall.
import {moveBody3d} from './collision-3d.js';

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
/** Unity's default Physics.gravity, used by SimpleMove. */
export const CHARACTER_GRAVITY=9.81;
export const CollisionFlags=Object.freeze({None:0,Sides:1,Above:2,Below:4});

/** Unity defaults; radius and height are fitted to the object when the component is added. */
export const defaultCharacterController=()=>({enabled:true,slopeLimit:45,stepOffset:.3,skinWidth:.08,minMoveDistance:.001,centerX:0,centerY:0,centerZ:0,radius:.5,height:2,detectCollisions:true});

/** Fit the capsule to the object's visual bounds (metres), as Unity does for a new controller on a mesh.
 * @param {any} object */
export function fitCharacterController(object){
 const c=defaultCharacterController(),w=Math.max(.05,n(object?.w,32)/64),h=Math.max(.1,n(object?.h,64)/64),d=Math.max(.05,n(object?.depth3d,object?.w||32)/64);
 c.height=Math.round(h*1000)/1000;c.radius=Math.round(Math.min(Math.min(w,d)/2,h/2)*1000)/1000;return c;
}

/** Inspector values made valid (radius ≤ height / 2, limits in Unity's ranges). @param {any} c */
export function characterControllerSettings(c){
 const height=Math.max(.02,n(c?.height,2)),radius=Math.max(.01,Math.min(n(c?.radius,.5),height/2));
 return {slopeLimit:Math.min(90,Math.max(0,n(c?.slopeLimit,45))),stepOffset:Math.min(height,Math.max(0,n(c?.stepOffset,.3))),
  skinWidth:Math.min(.5,Math.max(.0001,n(c?.skinWidth,.08))),minMoveDistance:Math.max(0,n(c?.minMoveDistance,.001)),
  center:{x:n(c?.centerX),y:n(c?.centerY),z:n(c?.centerZ)},radius,height,detectCollisions:c?.detectCollisions!==false};
}
/** @param {any} object */
export const hasCharacterController=object=>!!object?.characterController&&object.characterController.enabled!==false;

/** Runtime state of one controller during Play (never saved: Play works on a copy of the scene).
 * @param {any} object @returns {{isGrounded:boolean,velocity:{x:number,y:number,z:number},collisionFlags:number,verticalSpeed:number}} */
export function characterState(object){
 object._characterController??={isGrounded:false,velocity:{x:0,y:0,z:0},collisionFlags:0,verticalSpeed:0};
 return object._characterController;
}

/** CharacterController.Move: motion in metres, world axes (x right, y up, z forward).
 * @param {any} object @param {number} x @param {number} y @param {number} z @param {any[]} entities @param {number} [dt] seconds of this frame, for velocity
 * @returns {number} CollisionFlags */
export function moveCharacter(object,x,y,z,entities,dt=1/60){
 if(!hasCharacterController(object))throw Error('Character Controller absent ou désactivé sur '+(object?.name||'cet objet')+'.');
 const state=characterState(object),settings=characterControllerSettings(object.characterController);
 const motion={x:n(x),y:n(y),z:n(z)};
 if(Math.hypot(motion.x,motion.y,motion.z)<settings.minMoveDistance){state.velocity={x:0,y:0,z:0};return state.collisionFlags}
 const before={x:n(object.x),y:n(object.y),z:n(object.elevation3d)};
 // Detect Collisions off: the capsule passes through everything (Unity keeps it out of other bodies' way only).
 // Like Unity, the horizontal part moves first (it climbs steps up to Step Offset), then the vertical part
 // (falls, lands, hits ceilings). A single diagonal sweep would stop at a step whenever gravity dominates.
 let result;
 if(!settings.detectCollisions){object.x=before.x+motion.x*64;object.y=before.y+motion.z*64;object.elevation3d=before.z+motion.y;result={grounded:false,ceiling:false,blockedX:false,blockedY:false}}
 else{
  let side=motion.x||motion.z?moveBody3d(object,motion.x*64,motion.z*64,0,entities):null;
  if(side&&(side.blockedX||side.blockedY)&&settings.stepOffset>0&&state.isGrounded&&motion.y<=0)side=stepUp(object,{...motion,x:motion.x-(n(object.x)-before.x)/64,z:motion.z-(n(object.y)-before.y)/64},settings,entities,side);
  let vertical=motion.y?moveBody3d(object,0,0,motion.y*64,entities,{slide:false}):null;
  // Steeper than Slope Limit: the character is not standing; it slides down the slope (Unity behaviour).
  const normal=vertical?.groundNormal;
  if(normal&&motion.y<0&&Math.acos(Math.min(1,normal.y))*180/Math.PI>settings.slopeLimit+.5){
   vertical=slideDown(object,normal,motion.y,entities);
  }
  result={blockedX:!!side?.blockedX,blockedY:!!side?.blockedY,grounded:vertical?!!vertical.grounded:!!side?.grounded,ceiling:!!vertical?.ceiling};
 }
 const moved={x:(n(object.x)-before.x)/64,y:n(object.elevation3d)-before.z,z:(n(object.y)-before.y)/64};
 const step=Math.max(1e-4,n(dt,1/60));
 state.velocity={x:moved.x/step,y:moved.y/step,z:moved.z/step};
 const sides=!!(result?.blockedX||result?.blockedY)||Math.hypot(moved.x-motion.x,moved.z-motion.z)>1e-3;
 state.isGrounded=!!result?.grounded;
 state.collisionFlags=(sides?CollisionFlags.Sides:0)|(result?.ceiling?CollisionFlags.Above:0)|(state.isGrounded?CollisionFlags.Below:0);
 object.grounded3d=state.isGrounded;
 return state.collisionFlags;
}

/** Slide along a too-steep surface: the downward motion projected on the slope plane (gravity along it).
 * @param {any} object @param {{x:number,y:number,z:number}} normal @param {number} dy metres (negative) @param {any[]} entities */
function slideDown(object,normal,dy,entities){
 const g={x:0,y:dy,z:0},along=g.x*normal.x+g.y*normal.y+g.z*normal.z;
 // Gravity minus its part into the surface: points down the slope.
 const slide={x:g.x-normal.x*along,y:g.y-normal.y*along,z:g.z-normal.z*along},len=Math.hypot(slide.x,slide.y,slide.z);
 if(len<1e-6)return {grounded:false};
 // Full fall distance along the slope (a steeper slope gives a faster slide).
 const scale=Math.abs(dy)/len;
 const result=moveBody3d(object,slide.x*scale*64,slide.z*scale*64,slide.y*scale*64,entities);
 return {...result,grounded:false,steep:true};
}

/** PhysX controller « up, side, down » pass: when the side move is blocked on the ground, lift by Step Offset,
 * move sideways again, then come back down. Kept only if the character climbed no more than Step Offset onto
 * a surface it can stand on and moved sideways once lifted; otherwise the plain (blocked) move stands.
 * @param {any} object @param {{x:number,y:number,z:number}} motion metres @param {any} settings @param {any[]} entities @param {any} plain result of the plain move */
function stepUp(object,motion,settings,entities,plain){
 const saved={x:object.x,y:object.y,elevation3d:object.elevation3d,grounded3d:object.grounded3d},start=n(object.elevation3d);
 const restore=()=>{Object.assign(object,saved);return plain};
 const up=moveBody3d(object,0,0,settings.stepOffset*64,entities,{slide:false});
 const lifted=n(object.elevation3d)-start;if(lifted<=.001||up?.ceiling&&lifted<.01)return restore();
 const before={x:n(object.x),y:n(object.y)};
 const side=moveBody3d(object,motion.x*64,motion.z*64,0,entities);
 const gained=Math.hypot(n(object.x)-before.x,n(object.y)-before.y);
 const down=moveBody3d(object,0,0,-(lifted+settings.skinWidth+.02)*64,entities,{slide:false});
 const climbed=n(object.elevation3d)-start;
 if(!down?.grounded||(down.groundNormal&&Math.acos(Math.max(-1,Math.min(1,down.groundNormal.y)))*180/Math.PI>settings.slopeLimit+.5)||climbed>settings.stepOffset+.01||climbed<-.01||gained<Math.hypot(motion.x,motion.z)*64*.5)return restore();
 return {...side,grounded:true};
}

/** CharacterController.SimpleMove: speed in m/s on the ground plane; gravity applies, y is ignored.
 * @param {any} object @param {number} speedX @param {number} speedZ @param {any[]} entities @param {number} dt
 * @returns {boolean} isGrounded */
export function simpleMoveCharacter(object,speedX,speedZ,entities,dt){
 const state=characterState(object),t=Math.min(.1,Math.max(0,n(dt)));
 state.verticalSpeed=state.isGrounded?-CHARACTER_GRAVITY*t:state.verticalSpeed-CHARACTER_GRAVITY*t;
 moveCharacter(object,n(speedX)*t,state.verticalSpeed*t,n(speedZ)*t,entities,t||1/60);
 if(state.isGrounded)state.verticalSpeed=0;
 return state.isGrounded;
}
