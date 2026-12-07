// @ts-check
// AN.2D.02 — Sprite Socket 2D scripting API (WarScript, and JavaScript / TypeScript through the same calls).
//
//   Socket.Exists (targetId, name)            true when the target's sprite sheet has this socket on the frame drawn now
//   Socket.Position (targetId, name)          world position (metres, like GameObject.Position: x right, y down, z = 0)
//   Socket.X / Socket.Y (targetId, name)      the same, one coordinate
//   Socket.Rotation (targetId, name)          direction in degrees (0 = +x, clockwise, like the object's rotation)
//   Socket.Names (targetId)                   names of the target's sockets
//   Socket.Attach (objectId, targetId, name)                 attaches objectId (Sprite Socket 2D), following the direction
//   Socket.Attach (objectId, targetId, name, rotationOffset) … with a rotation offset in degrees (90 for a Light 2D)
//   Socket.Detach (objectId)                  removes the attachment; the object stays where it is
//   Socket.AttachedTo (objectId)              id of the object it follows, 0 when it is free
// No gameplay: these calls read and write the socket2d component, as the Inspector does.
import {spriteSocketWorld2d,spriteSocketNames2d,spriteSocketClock2d,validSocket2dTarget} from './sprite-sockets-2d.js';

export const SOCKET2D_SCRIPT_CALLS=Object.freeze(['Socket.Exists','Socket.Position','Socket.X','Socket.Y','Socket.Rotation','Socket.Names','Socket.Attach','Socket.Detach','Socket.AttachedTo']);

/** @param {any} v @returns {number} */
const idArg=v=>{if(!Number.isSafeInteger(v)||v<1)throw Error('Identifiant d’objet attendu (entier positif).');return v};
/** @param {any} v @returns {string} */
const nameArg=v=>{if(typeof v!=='string'||!v.trim()||v.length>40)throw Error('Nom de socket attendu (texte, 40 caractères au plus).');return v.trim()};
/** @param {any[]} entities @param {any} id */
const live=(entities,id)=>{const o=(entities||[]).find(e=>e.id===idArg(id));if(!o||o._sequenceDestroyed||o._destroyed)throw Error('Objet '+id+' introuvable ou détruit.');return o};

/** Pose of a socket now, or null. @param {any[]} entities @param {number} targetId @param {string} name */
export function socketPose2d(entities,targetId,name){
 const c=spriteSocketClock2d();return spriteSocketWorld2d(live(entities,targetId),nameArg(name),c.time,c.playing);
}

/** @param {any} entity @param {{entities:any[],mode?:string}} ctx @param {string} call @param {any[]} args */
export function callSocket2dScript(entity,ctx,call,args){
 if(ctx?.mode&&ctx.mode!=='2d')throw Error('Les sockets de sprite sont un outil 2D (pour la 3D : Bone Socket).');
 const entities=ctx.entities,need=(/** @type {number} */n,/** @type {string} */usage)=>{if(args.length!==n)throw Error(call+' attend '+usage+'.')};
 switch(call){
  case 'Socket.Exists':need(2,'(targetId, nom)');return socketPose2d(entities,args[0],args[1])!==null;
  case 'Socket.Position':case 'Socket.X':case 'Socket.Y':case 'Socket.Rotation':{
   need(2,'(targetId, nom)');const p=socketPose2d(entities,args[0],args[1]);
   if(!p)throw Error('Socket « '+args[1]+' » absent de l’image affichée de l’objet '+args[0]+' (Socket.Exists le vérifie).');
   if(call==='Socket.Position')return {x:p.x/64,y:p.y/64,z:0};
   return call==='Socket.X'?p.x/64:call==='Socket.Y'?p.y/64:p.angle;
  }
  case 'Socket.Names':need(1,'(targetId)');return spriteSocketNames2d(live(entities,args[0]));
  case 'Socket.Attach':{
   if(args.length!==3&&args.length!==4)throw Error('Socket.Attach attend (objectId, targetId, nom) ou (objectId, targetId, nom, rotationOffset).');
   const object=live(entities,args[0]),target=live(entities,args[1]),name=nameArg(args[2]);
   if(object===target)throw Error('Un objet ne peut pas suivre son propre socket.');
   if(!spriteSocketNames2d(target).includes(name))throw Error('La feuille de sprites de '+(target.name||target.id)+' n’a pas de socket « '+name+' ».');
   if(!validSocket2dTarget(entities,object.id,target.id))throw Error('Cet attachement créerait une boucle.');
   const offset=args.length===4?args[3]:(object.light2d?90:0);if(typeof offset!=='number'||!Number.isFinite(offset))throw Error('rotationOffset : nombre attendu.');
   object.socket2d={enabled:true,targetId:target.id,socket:name,offset:Array.isArray(object.socket2d?.offset)?[...object.socket2d.offset]:[0,0],rotationOffset:offset,followRotation:object.socket2d?.followRotation!==false};
   return null;
  }
  case 'Socket.Detach':{need(1,'(objectId)');const object=live(entities,args[0]);delete object.socket2d;return null}
  case 'Socket.AttachedTo':{need(1,'(objectId)');const s=live(entities,args[0]).socket2d;return s&&s.enabled!==false&&Number.isSafeInteger(s.targetId)?s.targetId:0}
 }
 throw Error('Appel de socket inconnu : '+call);
}

/**
 * Poses of every sprite socket on the frame drawn, for the sandboxed JS/TS worker (which reads a snapshot):
 * { objectId: { name: {x, y, angle} | null } }, scene pixels. Empty outside 2D. At most 256 objects × 16 sockets.
 * @param {any[]} entities @param {string} [mode]
 */
export function socketPoseSnapshot2d(entities,mode='2d'){
 /** @type {Record<string,Record<string,{x:number,y:number,angle:number}|null>>} */
 const out={};if(mode!=='2d')return out;
 for(const o of (entities||[]).filter(e=>e?.spriteAnimation2d?.sockets&&!e._destroyed).slice(0,256)){
  const names=spriteSocketNames2d(o).slice(0,16);if(!names.length)continue;
  out[o.id]=Object.fromEntries(names.map(n=>{const p=socketPose2d(entities,o.id,n);return [n,p?{x:p.x,y:p.y,angle:p.angle}:null]}));
 }
 return out;
}
