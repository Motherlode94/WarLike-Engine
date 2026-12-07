#!/usr/bin/env node
// Reports where an arm enters a pack or a launcher during the clips: for every soldier, every clip, nine moments,
// the elbows, wrists and finger tips are brought into the frame of Socket_Back and compared with the box of the
// standalone prop (grown by the radius of an arm). Usage: node scripts/assets/check-warlike-military-gear.mjs [army]
import {readFileSync} from 'node:fs';
import {parseGlb} from '../../js/assets/real-models-3d.js';
import {sampleRigPose} from '../../js/core/gltf-animation.js';
import {warlikeMilitaryModels3d} from '../../js/assets/warlike-military.js';
const only=process.argv[2],load=async url=>{const b=readFileSync(new URL('../../'+url.replace(/^\.\//,''),import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const boundsOf=url=>{const b=readFileSync(new URL('../../'+url.replace(/^\.\//,''),import.meta.url));return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8')).asset.extras.warlikeProp.bounds};
const gear=warlikeMilitaryModels3d.filter(e=>e.madeFor&&['pack','launcher'].includes(e.taxonomy.family)),ARM=.045,JOINTS=['LeftForeArm','RightForeArm','LeftHand','RightHand','LeftHandIndex1','RightHandIndex1'].map(n=>'mixamorig:'+n);
// Inverse of a rigid 4×4 (column-major) applied to a point.
const toLocal=(m,p)=>{const d=[p[0]-m[12],p[1]-m[13],p[2]-m[14]];return [m[0]*d[0]+m[1]*d[1]+m[2]*d[2],m[4]*d[0]+m[5]*d[1]+m[6]*d[2],m[8]*d[0]+m[9]*d[1]+m[10]*d[2]]};
export async function checkGear(filter=()=>true){const hits=[];
 for(const g of gear.filter(filter)){const soldier=warlikeMilitaryModels3d.find(e=>e.id===g.madeFor),model=await load(soldier.url),box=boundsOf(g.url),node=n=>model.rig.nodes.findIndex(x=>x.name===n),back=node('Socket_Back');
  for(const clip of model.rig.animations.filter(c=>!c.name.startsWith('Face_')))for(let i=0;i<=8;i++){const pose=sampleRigPose(model.rig,clip,clip.duration*i/8,{loop:false});
   for(const j of JOINTS){const w=pose.world[node(j)],p=toLocal(pose.world[back],[w[12],w[13],w[14]]),depth=Math.min(...[0,1,2].map(a=>Math.min(p[a]-(box.min[a]-ARM),box.max[a]+ARM-p[a])));
    if(depth>0)hits.push({gear:g.id.replace('warlike-military-gear-',''),clip:clip.name,phase:i/8,joint:j.replace('mixamorig:',''),depth:+depth.toFixed(3)})}}}
 return hits}
if(process.argv[1].endsWith('check-warlike-military-gear.mjs')){const hits=await checkGear(only?e=>e.taxonomy.faction===only:undefined),by=new Map();
 for(const h of hits){const k=h.gear+' · '+h.clip,old=by.get(k);if(!old||h.depth>old.depth)by.set(k,h)}
 for(const [k,h] of [...by].sort())console.log(k.padEnd(46),h.joint.padEnd(16),'jusqu\'à',(h.depth*100).toFixed(1),'cm à',h.phase);
 console.log(by.size?by.size+' couples équipement · clip où un bras entre dans la boîte de l\'équipement.':'Aucun bras n\'entre dans un sac ou un lance-roquettes.')}
