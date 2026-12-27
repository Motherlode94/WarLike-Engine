// Rifle holds solved by forward kinematics: the arm angles that put the rifle (rigid in the right hand)
// where a real shooter holds it, and the left hand under the handguard. Run it to re-solve after changing
// the skeleton or the rifle; it prints the parameters used by RIFLE_POSES in animations.mjs.
//   node scripts/assets/warlike-characters/rifle-grip.mjs
import {fileURLToPath} from 'node:url';
import {skeleton} from './skeleton.mjs';
import {pose,qmul} from './animations.mjs';

// The rifle in the right-hand bone frame (T-pose, metres): see the soldier in characters.mjs.
export const RIFLE={butt:[.24,-.035,.075],grip:[-.072,-.04,.005],handguard:[-.38,-.035,.06],guardFrom:[-.29,-.035,.06],guardTo:[-.47,-.035,.06],muzzle:[-.68,-.035,.092],axis:[-1,0,0],up:[0,0,1]};

const rotate=(q,v)=>{const [x,y,z,w]=q,u=[x,y,z],c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],t=c(u,v).map(k=>2*k),t2=c(u,t);return v.map((k,i)=>k+w*t[i]+t2[i])};
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),dist=(a,b)=>Math.hypot(...sub(a,b)),norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
// World transform {q, p} of every bone for a parameter set.
export function forward(params,sk=skeleton('male')){
 const {rotations,offset}=pose(params),out={};
 for(const b of sk.bones){const short=b.short,parent=b.parent?out[b.parent.replace(sk.prefix,'')]:null;
  const local=parent?sub(b.world,sk.bones.find(x=>x.name===b.parent).world):add(b.world,offset);
  const q=rotations[short]||[0,0,0,1];
  out[short]=parent?{q:qmul(parent.q,q),p:add(parent.p,rotate(parent.q,local))}:{q,p:local}}
 return out;
}
export const handPoint=(fk,side,local)=>add(fk[side+'Hand'].p,rotate(fk[side+'Hand'].q,local));
export const handDir=(fk,side,local)=>rotate(fk[side+'Hand'].q,local);

// Joint limits: no hyperextended elbow, no arm twisted past 120°.
const limits=p=>Object.entries(p).reduce((s,[k,v])=>s+(/elbow$/.test(k)?Math.max(0,-v)/15:0)+(/(armRoll|foreRoll)$/.test(k)?Math.max(0,Math.abs(v)-110)/20:0),0);
// Coordinate descent with shrinking steps from a few starts.
export function solve(base,keys,rawCost,starts){let best=null;const cost=p=>rawCost(p)+limits(p);
 for(const start of starts){let cur={...base,...start},c=cost(cur);
  for(let step=24;step>.2;step/=2)for(let it=0;it<40;it++){let improved=false;
   for(const k of keys)for(const d of [step,-step]){const t={...cur,[k]:(cur[k]||0)+d},ct=cost(t);if(ct<c){cur=t;c=ct;improved=true}}
   if(!improved)break}
  if(!best||c<best.c)best={c,params:cur}}
 return best;
}
// targets: butt position, barrel direction, rifle up; the left hand under the handguard, palm up.
export function solveHold(base,{butt,barrel,up=[0,1,0]}){
 const R=['RarmDown','Rswing','RarmRoll','Relbow','RforeRoll','Rwrist','RwristYaw'],L=['LarmDown','Lswing','LarmRoll','Lelbow','LforeRoll','Lwrist','LwristYaw'];
 const right=p=>{const fk=forward(p),b=handPoint(fk,'Right',RIFLE.butt),a=handDir(fk,'Right',RIFLE.axis),u=handDir(fk,'Right',RIFLE.up);
  return dist(b,butt)*6+dist(a,norm(barrel))*1.2+dist(u,up)*.6+Math.max(0,35-(p.RarmDown??74))/50+Math.max(0,(p.Relbow||0)-130)/60+Math.abs(p.RforeRoll||0)/600+Math.abs(p.Rwrist||0)/400+Math.abs(p.RwristYaw||0)/400};
 const r=solve(base,R,right,[{RarmDown:70,Rswing:40,Relbow:90},{RarmDown:40,Rswing:60,Relbow:100,RarmRoll:-40},{RarmDown:80,Rswing:20,Relbow:110,RforeRoll:60}]);
 // The left hand may hold the handguard anywhere along its length.
 const fk0=forward(r.params),ga=handPoint(fk0,'Right',RIFLE.guardFrom),gb=handPoint(fk0,'Right',RIFLE.guardTo);
 const onGuard=q=>{const d=sub(gb,ga),t=Math.max(0,Math.min(1,((q[0]-ga[0])*d[0]+(q[1]-ga[1])*d[1]+(q[2]-ga[2])*d[2])/(d[0]**2+d[1]**2+d[2]**2)));return add(ga,d.map(v=>v*t))};
 // Left palm centre is ~7 cm along the fingers from the hand bone and ~3 cm under it.
 const left=p=>{const fk=forward(p),palm=handPoint(fk,'Left',[.075,-.03,0]),n=handDir(fk,'Left',[0,-1,0]);
  return dist(palm,add(onGuard(palm),[0,-.045,0]))*6+dist(n,[0,1,0])*.8+Math.max(0,30-(p.LarmDown??74))/50+dist(n,[0,1,0])*.5+Math.abs(p.LforeRoll||0)/600+Math.abs(p.Lwrist||0)/400+Math.abs(p.LwristYaw||0)/400};
 const l=solve(r.params,L,left,[{LarmDown:40,Lswing:80,Lelbow:30},{LarmDown:60,Lswing:60,Lelbow:60,LforeRoll:-90},{LarmDown:20,Lswing:90,Lelbow:20,LforeRoll:90}]);
 const fk=forward(l.params),round=o=>Object.fromEntries(Object.entries(o).filter(([k])=>/^[RL](arm|swing|elbow|foreRoll|wrist)/.test(k)).map(([k,v])=>[k,Math.round(v)]));
 return {params:round(l.params),errors:{butt:+dist(handPoint(fk,'Right',RIFLE.butt),butt).toFixed(3),barrel:+dist(handDir(fk,'Right',RIFLE.axis),norm(barrel)).toFixed(3),
  leftHand:+(()=>{const q=handPoint(fk,'Left',[.075,-.03,0]);return dist(q,add(onGuard(q),[0,-.045,0]))})().toFixed(3)}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const base={armDown:74,grip:55};
 // Aim: stock in the right shoulder pocket, cheek on the stock, barrel straight ahead.
 console.log('aim',JSON.stringify(solveHold({...base,twist:-34,look:20,nod:8},{butt:[-.13,1.45,.09],barrel:[.03,0,1]})));
 // Low ready: stock still in the shoulder, muzzle 35° down in front of the feet.
 console.log('ready',JSON.stringify(solveHold({...base,twist:-34},{butt:[-.13,1.4,.1],barrel:[.12,-.5,.86]})));
 // Port arms (running): rifle across the chest, muzzle up to the left.
 console.log('port',JSON.stringify(solveHold({...base},{butt:[-.17,1.04,.17],barrel:[.6,.62,.5],up:[-.3,.4,.85]})));
}

// One arm holding a staff or a pole upright in the fist (pole along the thumb axis, local +Z).
export const POLE={grip:[-.075,-.04,0],axis:[0,0,1]};
export function solveStaff(base,{hand,up=[0,1,0]}){
 const R=['RarmDown','Rswing','RarmRoll','Relbow','RforeRoll','Rwrist','RwristYaw'];
 const cost=p=>{const fk=forward(p);return dist(handPoint(fk,'Right',POLE.grip),hand)*6+dist(handDir(fk,'Right',POLE.axis),norm(up))*1.5+Math.abs(p.RforeRoll||0)/500+Math.abs(p.RwristYaw||0)/400+Math.abs(p.Rwrist||0)/400};
 const r=solve(base,R,cost,[{RarmDown:80,Rswing:30,Relbow:70},{RarmDown:70,Rswing:10,Relbow:90,RforeRoll:-80},{RarmDown:75,Rswing:20,Relbow:80,RforeRoll:80}]);
 const fk=forward(r.params);
 return {params:Object.fromEntries(Object.entries(r.params).filter(([k])=>/^R/.test(k)).map(([k,v])=>[k,Math.round(v)])),errors:{hand:+dist(handPoint(fk,'Right',POLE.grip),hand).toFixed(3),axis:+dist(handDir(fk,'Right',POLE.axis),norm(up)).toFixed(3)}};
}
