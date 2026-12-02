// @ts-check
// WarScript API of the Unity 3D physics components.
//
//   controller.Move(x, y, z)              CharacterController.Move: motion in metres (y up); returns CollisionFlags
//   controller.SimpleMove(x, z)           CharacterController.SimpleMove: speed in m/s, gravity applied; returns isGrounded
//   controller.isGrounded · controller.velocity(.x/.y/.z) · controller.collisionFlags     read only
//
//   WheelCollider.SetMotorTorque(id, N·m) · SetBrakeTorque(id, N·m) · SetSteerAngle(id, degrees)
//   WheelCollider.IsGrounded(id) · WheelCollider.RPM(id)
//     id = the object that carries the Wheel Collider (one of the children of the car).
import {characterState,hasCharacterController,moveCharacter,simpleMoveCharacter} from './character-controller-3d.js';
import {wheelState} from './unity-physics-3d.js';

export const PHYSICS3D_SCRIPT_CALLS=Object.freeze(['controller.Move','controller.SimpleMove','WheelCollider.SetMotorTorque','WheelCollider.SetBrakeTorque','WheelCollider.SetSteerAngle','WheelCollider.IsGrounded','WheelCollider.RPM']);
export const PHYSICS3D_SCRIPT_READS=Object.freeze(['controller.isGrounded','controller.velocity','controller.velocity.x','controller.velocity.y','controller.velocity.z','controller.collisionFlags']);

const number=(/** @type {any} */v,/** @type {string} */what)=>{if(typeof v!=='number'||!Number.isFinite(v))throw Error(what+' : nombre attendu.');return v};
/** @param {any} ctx */
const in3d=ctx=>{if(ctx?.mode&&ctx.mode!=='3d')throw Error('Character Controller et Wheel Collider sont des composants 3D.')};

/** @param {any} entity @param {any} ctx @param {string} name */
export function readPhysics3dScript(entity,ctx,name){
 in3d(ctx);
 if(!hasCharacterController(entity))throw Error('Ajoute un Character Controller à '+(entity?.name||'cet objet')+' pour lire '+name+'.');
 const state=characterState(entity);
 if(name==='controller.isGrounded')return state.isGrounded;
 if(name==='controller.collisionFlags')return state.collisionFlags;
 if(name==='controller.velocity')return {...state.velocity};
 return state.velocity[/** @type {'x'|'y'|'z'} */(name.at(-1))];
}

/** @param {any} entity @param {any} ctx @param {string} name @param {any[]} args @param {number} dt */
export function callPhysics3dScript(entity,ctx,name,args,dt){
 in3d(ctx);
 if(name==='controller.Move'){
  if(args.length!==3)throw Error('controller.Move attend x, y, z en mètres.');
  return moveCharacter(entity,number(args[0],'x'),number(args[1],'y'),number(args[2],'z'),ctx.entities,dt);
 }
 if(name==='controller.SimpleMove'){
  if(args.length!==2)throw Error('controller.SimpleMove attend la vitesse x, z en m/s.');
  if(!hasCharacterController(entity))throw Error('Character Controller absent ou désactivé sur '+(entity?.name||'cet objet')+'.');
  return simpleMoveCharacter(entity,number(args[0],'x'),number(args[1],'z'),ctx.entities,dt);
 }
 const id=args[0];if(!Number.isSafeInteger(id))throw Error(name+' : identifiant de la roue attendu.');
 const wheel=ctx.entities.find((/** @type {any} */o)=>o.id===id);
 if(!wheel?.wheelCollider)throw Error(name+' : l’objet '+id+' n’a pas de Wheel Collider.');
 if(name==='WheelCollider.IsGrounded')return wheelState(wheel).isGrounded;
 if(name==='WheelCollider.RPM')return wheelState(wheel).rpm;
 if(args.length!==2)throw Error(name+' attend l’identifiant de la roue et une valeur.');
 const value=number(args[1],name);
 if(name==='WheelCollider.SetMotorTorque')wheel.wheelCollider.motorTorque=value;
 else if(name==='WheelCollider.SetBrakeTorque')wheel.wheelCollider.brakeTorque=Math.max(0,value);
 else if(name==='WheelCollider.SetSteerAngle')wheel.wheelCollider.steerAngle=Math.max(-90,Math.min(90,value));
 return null;
}
