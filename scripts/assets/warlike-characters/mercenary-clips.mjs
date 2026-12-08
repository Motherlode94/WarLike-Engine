// WarLike Originals · MRC.01: the body language of the two factions, on top of the soldiers' shared clips.
// Same names for both factions, different motion: a game maps one event to one clip whatever the faction.
//   Rest (loop) · Patrol (loop, in place) · Use · Reload (armed) or Signal (unarmed) · Hit · Down
// pmc  = trained: knees bent, weapon up, small exact moves, falls forward on its knees.
// cell = irregular: upright and restless, weapon at the hip, wide moves, thrown on its back.
// Conventions of the soldiers kept: the long gun rides Prop_Weapon (in the hand here, released in Down like in Death),
// one-shot clips leave from and come back to the first frame of Rest, no clip moves the root. Animations only.
import {pose,qmul,holdRifle,BASE_POSE as B} from './animations.mjs';
import {forward} from './rifle-grip.mjs';
import {skeleton} from './skeleton.mjs';
const s=(p,k=0)=>Math.sin((p+k)*Math.PI*2),up=x=>Math.max(0,x),smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const side=(o,k)=>o[k]??o[k.replace(/^[LR](?=[a-z])/,'')]??0,mix=(a,b,t)=>{const out={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))out[k]=side(a,k)+(side(b,k)-side(a,k))*t;return out};
const keys=(list,p)=>{let i=1;while(i<list.length-1&&list[i][0]<p)i++;const [p0,a]=list[i-1],[p1,b]=list[i];return mix(a,b,smooth((p-p0)/((p1-p0)||1)))};
const walk=(p,{stride,knee,bend=6,bob=.015,roll=3,twist=4})=>({Lleg:stride*s(p),Rleg:-stride*s(p),Lknee:bend+knee*up(s(p,.25)),Rknee:bend+knee*up(-s(p,.25)),hipsRoll:roll*s(p),twist:twist*s(p),dy:-bob*Math.abs(s(p,.25))});
// Left arm away from the handguard (the right hand keeps the weapon): to the magazine well, to a pouch, to a switch, to the ground.
const MAG={LarmDown:98,Lswing:34,Lelbow:78,LarmRoll:-38,LforeRoll:-20,Lwrist:10,LwristYaw:0,Lgrip:55},POUCH={LarmDown:80,Lswing:22,Lelbow:124,LarmRoll:-10,LforeRoll:-10,Lwrist:0,LwristYaw:0,Lgrip:40};
const PRESS={LarmDown:42,Lswing:68,Lelbow:26,LarmRoll:0,LforeRoll:62,Lwrist:10,LwristYaw:0,Lgrip:40},LOW={LarmDown:58,Lswing:56,Lelbow:18,LarmRoll:0,LforeRoll:40,Lwrist:0,LwristYaw:0,Lgrip:30};
const BACK={hipsPitch:-88,dy:-.84,dz:-.42,knee:6,leg:4,armDown:12,swing:-15,elbow:20,nod:-20,look:20,RarmRoll:-90,LarmRoll:-90},FRONT={hipsPitch:86,dy:-.82,dz:.4,knee:8,leg:-4,armDown:20,swing:60,elbow:40,nod:-25,look:-30};
/** Clip definitions of a faction. hold: which rifle hold the armed version takes; free: the arms of the unarmed version; left: the left arm leaving the weapon. */
export function factionClips(faction,armed){const pmc=faction==='pmc';
 const rest=pmc?{name:'Rest',duration:4,loop:true,hold:'Idle',at:p=>({...B,knee:8,leg:4,dy:-.015,lean:3,look:22*s(p),breath:1.5*s(p*2),hipsRoll:1*s(p,.3)}),free:p=>({armDown:66,swing:-16,elbow:46,grip:50,shrug:2+1*s(p)})}
  :{name:'Rest',duration:2.6,loop:true,hold:'Run',at:p=>({...B,hipsRoll:5*s(p),dx:.02*s(p),Lknee:4+8*up(s(p)),Rknee:4+8*up(-s(p)),look:38*s(p*2,.1),nod:4*s(p*3),twist:6*s(p,.2),lean:-2}),free:p=>({LarmDown:70,Lswing:14,Lelbow:96,RarmDown:60,Rswing:26,Relbow:120+10*s(p*2),grip:40,shrug:6+4*s(p*2)})};
 const patrol=pmc?{name:'Patrol',duration:1.1,loop:true,hold:'Aim',at:p=>({...B,...walk(p,{stride:16,knee:26,bend:20,bob:.008,roll:1.5,twist:2}),dy:-.07-.008*Math.abs(s(p,.25)),lean:10,nod:-4}),free:p=>({armDown:70,Lswing:10*s(p,.5),Rswing:-10*s(p,.5),elbow:34,grip:40})}
  :{name:'Patrol',duration:.9,loop:true,hold:'Idle',at:p=>({...B,...walk(p,{stride:26,knee:40,bend:6,bob:.03,roll:6,twist:12}),lean:2,look:30*s(p*.5),nod:3*s(p*2)}),free:p=>({armDown:68,Lswing:26*s(p,.5),Rswing:-26*s(p,.5),Lelbow:30+20*up(s(p,.5)),Relbow:30+20*up(-s(p,.5)),grip:30})};
 const use=pmc?{name:'Use',duration:1.4,loop:false,hold:'Idle',at:p=>keys([[0,{}],[.35,{lean:8,nod:8,twist:-10,Lleg:8,Lknee:10,Rleg:-5}],[.7,{lean:9,nod:9,twist:-12,Lleg:8,Lknee:10,Rleg:-5}],[1,{}]],p),left:p=>({w:smooth(p/.3)*(1-smooth((p-.72)/.22)),to:keys([[0,PRESS],[.5,PRESS],[.58,{...PRESS,Lwrist:-8,Lgrip:60}],[.66,PRESS],[1,PRESS]],p)}),
   free:p=>keys([[0,{}],[.3,{RarmDown:46,Rswing:62,Relbow:44,RforeRoll:-60,Rgrip:8}],[.55,{RarmDown:42,Rswing:68,Relbow:26,RforeRoll:-62,Rgrip:40}],[.7,{RarmDown:43,Rswing:66,Relbow:32,RforeRoll:-62,Rgrip:45}],[1,{}]],p)}
  :{name:'Use',duration:2,loop:false,hold:'Idle',at:p=>keys([[0,{}],[.3,{dy:-.34,leg:70,knee:112,foot:-36,lean:26,nod:20,look:-30}],[.5,{dy:-.36,leg:72,knee:116,foot:-38,lean:30,nod:26,look:30}],[.72,{dy:-.34,leg:70,knee:112,foot:-36,lean:28,nod:24,look:0}],[1,{}]],p),left:p=>({w:smooth((p-.1)/.25)*(1-smooth((p-.74)/.2)),to:keys([[0,LOW],[.45,LOW],[.55,{...LOW,Lelbow:40,Lgrip:70}],[.65,{...LOW,Lgrip:70}],[1,LOW]],p)}),
   free:p=>keys([[0,{}],[.3,{armDown:50,swing:60,elbow:30,grip:20}],[.5,{armDown:54,swing:56,elbow:44,grip:70}],[.72,{armDown:50,swing:60,elbow:26,grip:70}],[1,{}]],p)};
 const reload=pmc?{name:'Reload',duration:2,loop:false,hold:'Idle',at:p=>keys([[0,{}],[.2,{nod:10,RforeRoll:18,twist:4}],[.8,{nod:10,RforeRoll:18,twist:4}],[1,{}]],p),left:p=>({w:smooth(p/.14)*(1-smooth((p-.84)/.14)),to:keys([[0,MAG],[.2,MAG],[.26,{...MAG,LarmDown:104,Lelbow:70}],[.42,POUCH],[.55,POUCH],[.7,{...MAG,LarmDown:104,Lelbow:70}],[.78,MAG],[1,MAG]],p)})}
  :{name:'Reload',duration:2.8,loop:false,hold:'Idle',at:p=>keys([[0,{}],[.15,{lean:16,nod:26,dy:-.06,knee:18,leg:10,RforeRoll:34,twist:8}],[.5,{lean:20,nod:30,dy:-.08,knee:22,leg:12,RforeRoll:40,twist:10+5*s(p*9),look:-24}],[.85,{lean:16,nod:24,dy:-.06,knee:18,leg:10,RforeRoll:30,twist:8}],[1,{}]],p),
   left:p=>({w:smooth(p/.12)*(1-smooth((p-.88)/.1)),to:keys([[0,MAG],[.16,MAG],[.24,{...MAG,LarmDown:108,Lelbow:60}],[.4,{...POUCH,Lswing:30+6*s(p*11)}],[.52,{...POUCH,Lelbow:110,Lswing:26+6*s(p*11)}],[.64,{...MAG,LarmDown:106,Lelbow:66}],[.7,{...MAG,Lelbow:90}],[.76,{...MAG,LarmDown:106,Lelbow:66}],[.84,MAG],[1,MAG]],p)})};
 const signal=pmc?{name:'Signal',duration:1.6,loop:false,at:p=>keys([[0,{}],[.3,{look:-20,twist:-6}],[.7,{look:-20,twist:-6}],[1,{}]],p),free:p=>keys([[0,{}],[.25,{RarmDown:-30,Rswing:10,Relbow:90,Rgrip:80}],[.45,{RarmDown:-30,Rswing:10,Relbow:90,Rgrip:0}],[.6,{RarmDown:-10,Rswing:60,Relbow:10,Rgrip:0}],[.78,{RarmDown:-10,Rswing:60,Relbow:10,Rgrip:0}],[1,{}]],p)}
  :{name:'Signal',duration:2.2,loop:false,at:p=>keys([[0,{}],[.25,{look:36,nod:6,twist:10,hipsRoll:4}],[.75,{look:-30,nod:8,twist:-8,hipsRoll:-4}],[1,{}]],p),free:p=>keys([[0,{}],[.22,{LarmDown:40,Lswing:40,Lelbow:136,LforeRoll:30,Lgrip:60,RarmDown:30,Rswing:20,Relbow:30}],[.5,{LarmDown:40,Lswing:40,Lelbow:136,LforeRoll:30,Lgrip:60,RarmDown:0,Rswing:50,Relbow:20+16*s(p*8)}],[.78,{LarmDown:42,Lswing:38,Lelbow:134,LforeRoll:30,Lgrip:60,RarmDown:60,Rswing:0,Relbow:20}],[1,{}]],p)};
 const hit=pmc?{name:'Hit',duration:.6,loop:false,hold:'Idle',at:p=>keys([[0,{}],[.3,{twist:-18,lean:-6,nod:12,dz:-.05,Rleg:-14,Rknee:16,dy:-.03}],[1,{}]],p),free:()=>({})}
  :{name:'Hit',duration:1.1,loop:false,hold:'Run',at:p=>keys([[0,{}],[.2,{twist:34,lean:-20,nod:-18,look:-30,dz:-.1,Lleg:-22,Lknee:24,hipsRoll:8,dy:-.03}],[.5,{twist:20,lean:14,nod:22,dz:-.16,Rleg:-18,Rknee:30,Lleg:10,hipsRoll:-6,dy:-.08}],[.8,{twist:6,lean:8,nod:10,dz:-.06,dy:-.03}],[1,{}]],p),free:p=>keys([[0,{}],[.2,{armDown:30,swing:-20,elbow:50,grip:0}],[.5,{LarmDown:60,Lswing:60,Lelbow:110,RarmDown:40,Rswing:10,Relbow:40}],[1,{}]],p)};
 const down=pmc?{name:'Down',duration:1.9,loop:false,drop:.22,at:p=>keys([[0,{}],[.22,{...B,dy:-.48,leg:14,knee:112,foot:30,lean:8,nod:20,armDown:60,elbow:30}],[.5,{...B,dy:-.5,leg:16,knee:114,foot:30,lean:34,nod:40,armDown:50,swing:40,elbow:20}],[1,{...B,...FRONT,look:40}]],p),stay:true}
  :{name:'Down',duration:1.4,loop:false,drop:.14,at:p=>keys([[0,{}],[.2,{...B,lean:-26,nod:-30,armDown:10,swing:-30,elbow:40,grip:0,dz:-.12,Lleg:-20,Lknee:30,dy:-.04}],[.55,{...B,hipsPitch:-60,dy:-.56,dz:-.34,knee:60,leg:40,armDown:0,swing:-20,elbow:30,nod:-30}],[.8,{...B,...BACK,Lleg:30,Lknee:60,dy:-.8}],[1,{...B,...BACK,Lleg:14,Lknee:30,look:-34,LarmDown:50}]],p),stay:true};
 return [rest,patrol,use,armed?reload:signal,hit,down]}
export const FACTION_CLIP_NAMES=armed=>['Rest','Patrol','Use',armed?'Reload':'Signal','Hit','Down'];
/** Game events and the clip of this lot that answers each of them (the soldiers' shared clips stay available). */
export const FACTION_EVENTS=armed=>({idle:'Rest',move:'Patrol',interact:'Use',...(armed?{reload:'Reload'}:{signal:'Signal'}),hurt:'Hit',death:'Down'});
const rot=(q,v)=>{const [x,y,z,w]=q,u=[x,y,z],c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],t=c(u,v).map(k=>2*k),t2=c(u,t);return v.map((k,i)=>k+w*t[i]+t2[i])};
const conj=q=>[-q[0],-q[1],-q[2],q[3]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
const slerp=(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d}if(d>.9995){const q=a.map((v,i)=>v+(b[i]-v)*t),l=Math.hypot(...q);return q.map(v=>v/l)}const th=Math.acos(d),k=Math.sin(th),wa=Math.sin((1-t)*th)/k,wb=Math.sin(t*th)/k;return a.map((v,i)=>v*wa+b[i]*wb)};
// Where the released weapon ends: lying on its side on the ground, to the right of the body (world, rest frame of the hand).
const yaw=deg=>{const a=deg*Math.PI/360;return [0,Math.sin(a),0,Math.cos(a)]},GROUND=front=>({q:qmul(yaw(front?-60:120),[Math.SQRT1_2,0,0,Math.SQRT1_2]),p:[-.5,.04,front?.5:-.2]});
function compose(def,p,armed){let o={...B,...def.at(p)};if(armed&&def.hold)o=holdRifle(def.hold,o,p);else if(!armed&&def.free)o={...o,...def.free(p)};
 if(armed&&def.left){const {w,to}=def.left(p);for(const k of Object.keys(to))o[k]=side(o,k)+(to[k]-side(o,k))*w}return o}
export function sampleFactionClips({base='male',armed=false,faction='pmc'}={}){const sk=skeleton(base,{weapon:armed}),defs=factionClips(faction,armed),rest0=compose(defs[0],0,armed),hand0=sk.pos('RightHand');
 return defs.map(c=>{const n=Math.max(16,Math.min(84,Math.round(c.duration*30))),times=[],tracks={},hips=[],weaponP=[];let last=null,release=null;
  const params=p=>{let o=compose(c,p,armed);if(c.loop)return o;const w=Math.max(p<.12?1-p/.12:0,!c.stay&&p>.88?(p-.88)/.12:0);if(c.drop&&armed&&p<c.drop)o=mix(rest0,o,smooth(p/c.drop));return w?mix(o,rest0,smooth(w)):o};
  for(let i=0;i<=n;i++){const p=i/n,ph=c.loop?p%1:p,o=params(ph),{rotations,offset}=pose(o);times.push(+(p*c.duration).toFixed(5));for(const [b,q] of Object.entries(rotations))(tracks[b]??=[]).push(q);hips.push(offset);if(!armed)continue;
   let q=[0,0,0,1],t=[0,0,0];
   if(c.drop&&ph>c.drop){const hand=forward(o,sk).RightHand;release??=(()=>{const h=forward(params(c.drop),sk).RightHand;return {q:h.q,p:h.p}})();const k=Math.min(1,(ph-c.drop)/.3),g=GROUND(faction==='pmc'),target={q:g.q,p:[g.p[0]+hand0[0]*0,g.p[1],g.p[2]]};
    const world={q:slerp(release.q,target.q,smooth(k)),p:[release.p[0]+(target.p[0]-release.p[0])*k,release.p[1]+(target.p[1]-release.p[1])*k*k,release.p[2]+(target.p[2]-release.p[2])*k]};q=qmul(conj(hand.q),world.q);t=rot(conj(hand.q),sub(world.p,hand.p))}
   if(last&&q[0]*last[0]+q[1]*last[1]+q[2]*last[2]+q[3]*last[3]<0)q=q.map(v=>-v);last=q;(tracks.Prop_Weapon??=[]).push(q.map(v=>+v.toFixed(6)));weaponP.push(t.map(v=>+v.toFixed(5)))}
  return {name:c.name,duration:c.duration,loop:c.loop,times,tracks,hips,...(armed?{translations:{Prop_Weapon:weaponP}}:{})}})}
