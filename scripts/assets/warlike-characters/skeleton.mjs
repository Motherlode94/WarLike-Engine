// WarLike humanoid skeleton: Mixamo bone names ("mixamorig:" prefix), T-pose, metres, Y up, facing +Z,
// feet on the ground. The character's left side is +X, as in Mixamo. Rest rotations are identity, so a
// bone's rest transform is a translation from its parent, and animations rotate bones in that frame.
const M='mixamorig:';
// [name, parent, male position, female position]
const TABLE=[
 ['Hips',null,[0,.98,0],[0,.915,0]],
 ['Spine','Hips',[0,1.08,-.005],[0,1.0,-.005]],
 ['Spine1','Spine',[0,1.2,-.01],[0,1.11,-.01]],
 ['Spine2','Spine1',[0,1.32,-.01],[0,1.22,-.01]],
 ['Neck','Spine2',[0,1.5,-.012],[0,1.395,-.012]],
 ['Head','Neck',[0,1.59,-.005],[0,1.475,-.005]],
 ['HeadTop_End','Head',[0,1.83,-.005],[0,1.69,-.005]],
 ['LeftShoulder','Spine2',[.05,1.44,-.015],[.045,1.335,-.015]],
 ['LeftArm','LeftShoulder',[.18,1.44,-.02],[.16,1.335,-.02]],
 ['LeftForeArm','LeftArm',[.46,1.44,-.02],[.415,1.335,-.02]],
 ['LeftHand','LeftForeArm',[.72,1.44,-.02],[.65,1.335,-.02]],
 ['LeftHandIndex1','LeftHand',[.82,1.44,-.02],[.74,1.335,-.02]],
 ['LeftHandIndex4','LeftHandIndex1',[.885,1.44,-.02],[.8,1.335,-.02]],
 ['LeftUpLeg','Hips',[.095,.92,0],[.092,.86,0]],
 ['LeftLeg','LeftUpLeg',[.095,.51,.005],[.09,.475,.005]],
 ['LeftFoot','LeftLeg',[.095,.085,-.03],[.09,.08,-.028]],
 ['LeftToeBase','LeftFoot',[.095,.02,.1],[.09,.018,.09]],
 ['LeftToe_End','LeftToeBase',[.095,.02,.185],[.09,.018,.165]],
];
const mirror=([name,parent,m,f])=>[name.replace('Left','Right'),parent&&parent.replace('Left','Right'),[-m[0],m[1],m[2]],[-f[0],f[1],f[2]]];
const ALL=[...TABLE,...TABLE.filter(([n])=>n.startsWith('Left')).map(mirror)];
// Equipment sockets: empty child nodes of a bone, at an offset in the bone frame (T-pose).
const SOCKETS=[
 ['Socket_RightHand','RightHand',[-.075,-.03,.02]],['Socket_LeftHand','LeftHand',[.075,-.03,.02]],
 ['Socket_Back','Spine2',[0,0,-.16]],['Socket_Head','Head',[0,.25,0]],
 ['Socket_RightHip','Hips',[-.19,-.02,0]],['Socket_LeftHip','Hips',[.19,-.02,0]],
];
// weapon:true adds Prop_Weapon, a bone that carries a held weapon. It rests on the right hand (identity),
// so any clip keeps the weapon in the hand; clips may move it to the back (slung) or let it fall (death).
import {faceBones} from './face.mjs';
export function skeleton(base='male',{weapon=false,face=false}={}){
 const k=base==='female'?3:2;
 const bones=ALL.map(row=>({name:M+row[0],short:row[0],parent:row[1]?M+row[1]:null,world:row[k]}));
 // face:true adds the seven face bones (brows, eyelids, jaw, mouth corners) under the head.
 if(face)for(const [name,world] of faceBones(base))bones.push({name,short:name,parent:M+'Head',world});
 if(weapon)bones.push({name:'Prop_Weapon',short:'Prop_Weapon',parent:M+'RightHand',world:bones.find(b=>b.short==='RightHand').world});
 const byShort=Object.fromEntries(bones.map(b=>[b.short,b]));
 const sockets=SOCKETS.map(([name,bone,off])=>{const b=byShort[bone],s=base==='female'?.935:1;return {name,parent:b.name,world:[b.world[0]+off[0]*s,b.world[1]+off[1]*s,b.world[2]+off[2]*s]}});
 if(weapon){const h=byShort.RightHand.world,s2=byShort.Spine2.world,k=base==='female'?.935:1;sockets.push({name:'Socket_Weapon',parent:'Prop_Weapon',world:[h[0]-.075*k,h[1]-.03*k,h[2]+.02*k]},{name:'Socket_Sling',parent:M+'Spine2',world:[s2[0],s2[1]-.07,s2[2]-.2]})}
 return {base,bones,byShort,sockets,height:base==='female'?1.69:1.83,prefix:M,pos:short=>byShort[short].world};
}
export const BONE_PREFIX=M;
