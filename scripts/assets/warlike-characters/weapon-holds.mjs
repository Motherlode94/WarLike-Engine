// How a soldier holds each family of weapon. The rifle hold is RIFLE_POSES of animations.mjs; the others are solved
// here by the same forward kinematics (rifle-grip.mjs) and stored below.
//   node scripts/assets/warlike-characters/weapon-holds.mjs     prints the solved poses again.
// smg: short stocked weapon, left hand close to the magazine. hip: heavy machine gun carried low, in the shoulder to aim.
// pistol: both hands on the grip to aim, one hand otherwise. shoulder: tube on the right shoulder, left hand in front.
import {fileURLToPath} from 'node:url';
import {holdRifle,RIFLE_POSES} from './animations.mjs';
import {forward,handPoint,handDir,solve} from './rifle-grip.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),dist=(a,b)=>Math.hypot(...sub(a,b)),norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
const R=['RarmDown','Rswing','RarmRoll','Relbow','RforeRoll','Rwrist','RwristYaw'],L=['LarmDown','Lswing','LarmRoll','Lelbow','LforeRoll','Lwrist','LwristYaw'];
const effort=(p,s)=>Math.abs(p[s+'foreRoll']||0)/600+Math.abs(p[s+'wrist']||0)/400+Math.abs(p[s+'wristYaw']||0)/400;
// at: a point of the weapon (right-hand frame) and where it must be; from..to: where the left palm may rest, palm: its normal.
export function solveWeaponHold(base,{at,target,barrel,up=[0,1,0],from,to=from,palm=[0,1,0],under=.045}){
 const right=p=>{const fk=forward(p);return dist(handPoint(fk,'Right',at),target)*6+dist(handDir(fk,'Right',[-1,0,0]),norm(barrel))*1.2+dist(handDir(fk,'Right',[0,0,1]),norm(up))*.6+Math.max(0,(p.Relbow||0)-135)/60+effort(p,'R')};
 let r=solve(base,R,right,[{RarmDown:70,Rswing:40,Relbow:90},{RarmDown:40,Rswing:60,Relbow:100,RarmRoll:-40},{RarmDown:80,Rswing:20,Relbow:110,RforeRoll:60},{RarmDown:85,Rswing:30,Relbow:120,RforeRoll:90},{RarmDown:30,Rswing:80,Relbow:20}]),leftError=null;
 if(from){const fk0=forward(r.params),ga=handPoint(fk0,'Right',from),gb=handPoint(fk0,'Right',to),n0=norm(palm);
  const near=q=>{const d=sub(gb,ga),l=d.reduce((s,v)=>s+v*v,0),t=l?Math.max(0,Math.min(1,sub(q,ga).reduce((s,v,i)=>s+v*d[i],0)/l)):0;return add(add(ga,d.map(v=>v*t)),n0.map(v=>-v*under))};
  const left=p=>{const fk=forward(p),q=handPoint(fk,'Left',[.075,-.03,0]);return dist(q,near(q))*6+dist(handDir(fk,'Left',[0,-1,0]),n0)*1.1+Math.max(0,45-(p.LarmDown||0))/50+Math.max(0,Math.abs(p.LarmRoll||0)-70)/60+effort(p,'L')};
  const l=solve(r.params,L,left,[{LarmDown:40,Lswing:80,Lelbow:30},{LarmDown:60,Lswing:60,Lelbow:60,LforeRoll:-90},{LarmDown:20,Lswing:90,Lelbow:20,LforeRoll:90},{LarmDown:80,Lswing:40,Lelbow:90,LforeRoll:-60}]);
  r=l;const q=handPoint(forward(l.params),'Left',[.075,-.03,0]);leftError=+dist(q,near(q)).toFixed(3)}
 const fk=forward(r.params);
 return {params:Object.fromEntries(Object.entries(r.params).filter(([k])=>/^[RL](arm|swing|elbow|foreRoll|wrist)/.test(k)).map(([k,v])=>[k,Math.round(v)])),errors:{at:+dist(handPoint(fk,'Right',at),target).toFixed(3),barrel:+dist(handDir(fk,'Right',[-1,0,0]),norm(barrel)).toFixed(3),left:leftError}}}
const SMG={at:[.26,-.035,.075],from:[-.19,-.035,.06],to:[-.31,-.035,.06]},HIP={at:[.265,-.035,.075],from:[-.27,-.035,.05],to:[-.42,-.035,.05]};
const GRIP={at:[-.075,-.035,.02],from:[-.085,-.035,-.01],under:.03,palm:[-.8,.35,-.5]},TUBE={at:[.2,-.035,.07],from:[-.24,-.035,.05],to:[-.4,-.035,.05]};
export const HOLD_TARGETS={
 smg:{aim:[{twist:-30,look:18,nod:16},{...SMG,target:[-.13,1.45,.09],barrel:[.03,0,1]}],ready:[{twist:-26},{...SMG,target:[-.14,1.36,.1],barrel:[.14,-.45,.88]}],port:[{},{...SMG,target:[-.19,1.08,.15],barrel:[.55,.6,.58],up:[-.3,.4,.85]}]},
 hip:{aim:[{twist:-34,look:20,nod:20},{...HIP,target:[-.13,1.44,.09],barrel:[.03,0,1]}],ready:[{twist:-30,look:16},{...HIP,target:[-.21,1.16,-.05],barrel:[.32,-.1,.94]}],port:[{twist:-18,look:8},{...HIP,target:[-.22,1.14,-.05],barrel:[.42,.12,.9]}]},
 pistol:{aim:[{nod:2},{...GRIP,target:[-.03,1.47,.47],barrel:[0,0,1]}],ready:[{},{at:GRIP.at,target:[-.27,1.06,.3],barrel:[.05,-.3,.95]}],port:[{},{at:GRIP.at,target:[-.22,1.2,.27],barrel:[.1,.5,.86]}]},
 shoulder:{aim:[{twist:-8,look:6,nod:4},{...TUBE,target:[-.23,1.51,.02],barrel:[.02,0,1]}],ready:[{twist:-6},{...TUBE,target:[-.23,1.5,.0],barrel:[.02,.2,.98]}],port:[{twist:-4},{...TUBE,target:[-.23,1.5,-.01],barrel:[.02,.28,.96]}]},
};
export const HOLDS={rifle:RIFLE_POSES,
 smg:{aim:{twist:-30,look:18,nod:16,RarmDown:123,Rswing:43,Relbow:62,RarmRoll:42,RwristYaw:-24,RforeRoll:-1,Rwrist:3,LarmDown:85,Lswing:80,Lelbow:5,LarmRoll:-47,LforeRoll:-48,Lwrist:6,LwristYaw:5},
 ready:{twist:-26,RarmDown:98,Rswing:32,Relbow:54,RarmRoll:44,RwristYaw:-20,RforeRoll:-13,LarmDown:97,Lswing:37,Lelbow:26,LforeRoll:-78,Lwrist:28,LwristYaw:0,LarmRoll:-6},
 port:{RarmDown:55,Rswing:41,Relbow:81,RarmRoll:39,RforeRoll:34,Rwrist:-39,LarmDown:131,Lswing:22,Lelbow:77,LforeRoll:-48,LwristYaw:0,Lwrist:-6,LarmRoll:-1}},
 hip:{aim:{twist:-34,look:20,nod:20,RarmDown:122,Rswing:45,Relbow:59,RarmRoll:50,RwristYaw:-22,RforeRoll:-7,LarmDown:107,Lswing:64,Lelbow:40,LarmRoll:-25,LforeRoll:-51,Lwrist:-5,LwristYaw:0},
 ready:{twist:-30,look:16,RarmDown:89,Rswing:20,Relbow:50,RforeRoll:-12,RarmRoll:50,RwristYaw:21,Rwrist:7,LarmDown:90,Lswing:32,Lelbow:16,LforeRoll:-84,Lwrist:42,LarmRoll:-8},
 port:{twist:-18,look:8,RarmDown:79,Rswing:17,Relbow:68,RforeRoll:-20,RarmRoll:48,RwristYaw:25,LarmDown:110,Lswing:25,Lelbow:48,LforeRoll:-60,LarmRoll:-21,LwristYaw:0,Lwrist:22}},
 pistol:{aim:{nod:2,RarmDown:145,Rswing:46,Relbow:70,RwristYaw:-27,RarmRoll:17,RforeRoll:43,Rwrist:9,LarmDown:101,Lswing:58,Lelbow:55,LforeRoll:-38,LwristYaw:-3,LarmRoll:30,Lwrist:2},
 ready:{RarmDown:57,Rswing:4,Relbow:64,RarmRoll:24,RforeRoll:-33,Rwrist:-4,RwristYaw:14},
 port:{RarmDown:70,Rswing:-5,Relbow:90,RforeRoll:-11,RarmRoll:4,Rwrist:-1,RwristYaw:36}},
 shoulder:{aim:{twist:-8,look:6,nod:4,RarmDown:73,Rswing:33,Relbow:117,RforeRoll:-22,RwristYaw:-60,RarmRoll:-12,Rwrist:0,LarmDown:149,Lswing:36,Lelbow:51,LforeRoll:-54,LarmRoll:33,Lwrist:-18,LwristYaw:0},
 ready:{twist:-6,RarmDown:74,Rswing:37,Relbow:122,RforeRoll:-21,RwristYaw:-59,RarmRoll:-16,Rwrist:1,LarmDown:166,Lswing:34,Lelbow:47,LforeRoll:-41,LarmRoll:37,Lwrist:-22,LwristYaw:0},
 port:{twist:-4,RarmDown:84,Rswing:43,Relbow:124,RarmRoll:-19,RforeRoll:-17,RwristYaw:-64,Rwrist:11,LarmDown:171,Lswing:37,Lelbow:42,LforeRoll:-49,LarmRoll:49,Lwrist:-26,LwristYaw:0}},
};
const CLIP_HOLD={Idle:'ready',Walk:'ready',Crouch:'ready',Sit:'ready',Jump:'ready',Run:'port',Sprint:'port',Aim:'aim',Attack:'aim'},ARM_KEY=/^[LR](arm|swing|elbow|foreRoll|wrist|shrug)/,KICK={smg:.6,hip:1.3,pistol:1.2,shoulder:.8};
// The parameters of a shared clip with the arms of a weapon family; legs and body keep the shared motion.
export function holdWeapon(hold,name,o,p){if(hold==='rifle')return holdRifle(name,o,p);
 const h=HOLDS[hold]?.[CLIP_HOLD[name]];if(!h)return o;
 const freeLeft=h.LarmDown===undefined,out=Object.fromEntries(Object.entries(o).filter(([k])=>!(freeLeft?/^R(arm|swing|elbow|foreRoll|wrist|shrug)/:ARM_KEY).test(k)));
 if(!freeLeft)for(const k of ['armDown','swing','elbow'])delete out[k];
 Object.assign(out,h,{twist:(h.twist||0)+(o.twist||0)*.3,look:(h.look||0)+(o.look||0),nod:(h.nod||0)+(o.nod||0),Rgrip:60,...(freeLeft?{}:{Lgrip:60})});
 if(name==='Attack'){const kick=KICK[hold]*Math.max(0,Math.sin(Math.min(1,p*3)*Math.PI))*(p<.34?1:0);Object.assign(out,{lean:-4*kick,nod:out.nod-3*kick,RarmDown:h.RarmDown-6*kick,LarmDown:h.LarmDown-4*kick,dy:0})}
 return out}
if(process.argv[1]===fileURLToPath(import.meta.url))for(const [hold,set] of Object.entries(HOLD_TARGETS))for(const [name,[body,target]] of Object.entries(set)){const s=solveWeaponHold({armDown:74,grip:60,...body},target);console.log(hold,name,JSON.stringify({...body,...s.params}),JSON.stringify(s.errors))}
