// WarLike Originals · ADV.01: the body language of the two crews, on top of the shared clips of the characters.
// Same names for both crews, different motion: a game maps one event to one clip whatever the crew.
//   Rest (loop) · Patrol (loop, in place) · Use · Strike · Hit · Down
// pirates    = loose and showy: weight on one hip, rolling gait of a deck, wide slash, staggers, falls on the back.
// astronauts = held by the suit and by low gravity: stiff arms, bounding steps, slow exact gestures, sinks to the knees.
// One-shot clips leave from and (except Down) come back to the first frame of Rest; no clip moves the root. Animations only.
import {pose,track,BASE_POSE as B} from './animations.mjs';
const s=(p,k=0)=>Math.sin((p+k)*Math.PI*2),up=x=>Math.max(0,x);
const shot=(rest,keys)=>p=>track([[0,rest],...keys.map(([t,o])=>[t,{...rest,...o}]),[1,rest]],p),fall=(rest,keys)=>p=>track([[0,rest],...keys.map(([t,o])=>[t,{...B,...o}])],p);
const BACK={hipsPitch:-88,dy:-.84,dz:-.42,knee:6,leg:4,armDown:12,swing:-15,elbow:20,nod:-20,look:20,RarmRoll:-90,LarmRoll:-90},FRONT={hipsPitch:86,dy:-.82,dz:.4,knee:8,leg:-4,armDown:20,swing:60,elbow:40,nod:-25,look:-30};
function crew(faction){if(faction==='pirates'){const R={...B,hipsRoll:6,dx:.02,Lknee:10,Lleg:4,LarmDown:46,Lswing:-14,Lelbow:96,Lgrip:60,RarmDown:68,Rswing:10,Relbow:24,Rgrip:80,lean:-3,twist:6,look:-8};return {d:[3.2,1,1.6,1,.9,1.6],
  rest:p=>({...R,hipsRoll:6+1.5*s(p),breath:2*s(p),look:-8+14*s(p*.5),Rwrist:8*s(p*2)}),
  patrol:p=>({...R,dx:0,hipsRoll:8*s(p),twist:10*s(p),Lleg:22*s(p),Rleg:-22*s(p),Lknee:8+30*up(s(p,.25)),Rknee:8+30*up(-s(p,.25)),dy:-.02*Math.abs(s(p,.25)),lean:4,Rswing:10-14*s(p),LarmDown:60,Lelbow:40,Lswing:16*s(p),look:10*s(p*.5)}),
  use:shot(R,[[.3,{lean:12,nod:10,twist:-12,LarmDown:44,Lswing:60,Lelbow:40,Lgrip:10,LforeRoll:60}],[.5,{lean:14,nod:12,twist:-14,LarmDown:42,Lswing:66,Lelbow:24,Lgrip:60,LforeRoll:60}],[.7,{lean:12,nod:8,twist:-12,LarmDown:50,Lswing:50,Lelbow:70,Lgrip:70,LforeRoll:30}]]),
  strike:shot(R,[[.28,{RarmDown:-40,Rswing:-10,Relbow:70,twist:-34,lean:-8,hipsRoll:0,Rleg:-12,Rknee:14,dz:-.03}],[.46,{RarmDown:36,Rswing:88,Relbow:10,Rwrist:20,twist:38,lean:22,hipsRoll:0,dz:.14,dy:-.08,Lleg:30,Lknee:34,Rleg:-20}],[.62,{RarmDown:76,Rswing:60,Relbow:10,twist:50,lean:26,hipsRoll:0,dz:.14,dy:-.1,Lleg:30,Lknee:36,Rleg:-20}],[.84,{twist:20,lean:8,dz:.05}]]),
  hit:shot(R,[[.2,{twist:30,lean:-18,nod:-14,dz:-.08,Lleg:-20,Lknee:26,LarmDown:20,Lswing:-10,Lelbow:40,hipsRoll:-4}],[.5,{twist:12,lean:12,nod:16,dz:-.14,Rleg:-16,Rknee:24,LarmDown:50,Lswing:50,Lelbow:100,dy:-.06}],[.8,{twist:8,lean:4,dz:-.05}]]),
  down:fall(R,[[.2,{lean:-24,nod:-28,armDown:10,swing:-30,elbow:40,dz:-.1,Lleg:-18,Lknee:30,dy:-.04}],[.55,{hipsPitch:-60,dy:-.56,dz:-.34,knee:60,leg:40,armDown:0,swing:-20,elbow:30,nod:-30}],[.8,{...BACK,Lleg:30,Lknee:60,dy:-.8}],[1,{...BACK,Rleg:16,Rknee:34,look:30,RarmDown:60}]])}}
 const R={...B,armDown:56,swing:14,elbow:34,grip:40,knee:10,leg:5,dy:-.012,legOut:5,shrug:5,Rgrip:80};return {d:[4,1.5,2.4,1.6,1.2,2.6],
  rest:p=>({...R,dy:-.012+.012*s(p),breath:2*s(p),twist:8*s(p*.5),Lelbow:34+5*s(p),Relbow:34-5*s(p)}),
  patrol:p=>({...R,Lleg:18*s(p),Rleg:-18*s(p),Lknee:10+30*up(s(p,.25)),Rknee:10+30*up(-s(p,.25)),dy:.08*Math.abs(s(p))-.02,lean:12,foot:-12*Math.abs(s(p)),Lswing:14+14*s(p,.5),Rswing:14-14*s(p,.5),elbow:56}),
  use:shot(R,[[.25,{dy:-.26,leg:54,knee:92,foot:-30,lean:24,nod:16}],[.45,{dy:-.3,leg:60,knee:100,foot:-34,lean:30,nod:20,LarmDown:54,Lswing:58,Lelbow:20,Lgrip:10}],[.6,{dy:-.3,leg:60,knee:100,foot:-34,lean:30,nod:20,LarmDown:56,Lswing:54,Lelbow:34,Lgrip:80}],[.78,{dy:-.26,leg:54,knee:92,foot:-30,lean:22,nod:12,LarmDown:50,Lswing:40,Lelbow:70,Lgrip:80}]]),
  strike:shot(R,[[.3,{RarmDown:50,Rswing:-6,Relbow:100,twist:-20,lean:-4,dy:-.05,knee:20,leg:10}],[.5,{RarmDown:30,Rswing:84,Relbow:8,twist:24,lean:22,dz:.12,dy:-.04,Lleg:26,Lknee:28,Rleg:-20,LarmDown:40,Lswing:-10,Lelbow:30}],[.75,{RarmDown:32,Rswing:80,Relbow:12,twist:22,lean:20,dz:.1,dy:-.04,Lleg:24,Lknee:28,Rleg:-18,LarmDown:40,Lswing:-10,Lelbow:30}]]),
  hit:shot(R,[[.2,{lean:-16,dz:-.1,dy:.03,LarmDown:-10,Lswing:0,Lelbow:20,RarmDown:20,Rswing:40,Relbow:10,Lleg:-22,Lknee:28}],[.5,{lean:-8,dz:-.2,dy:.05,LarmDown:30,Lswing:40,Lelbow:10,RarmDown:0,Rswing:0,Relbow:20,Rleg:-22,Rknee:28}],[.8,{lean:8,dz:-.1,dy:-.04,knee:20,leg:10}]]),
  down:fall(R,[[.2,{...R,dy:.03,lean:-8,armDown:30,swing:20,elbow:20}],[.5,{dy:-.46,leg:14,knee:108,foot:30,lean:6,nod:14,armDown:44,swing:20,elbow:30}],[.72,{dy:-.48,leg:16,knee:112,foot:30,lean:26,nod:36,armDown:40,swing:44,elbow:20}],[1,{...FRONT,armDown:30,swing:70,elbow:10,look:0,nod:-10}]])}}
export const FACTION_CLIP_NAMES=['Rest','Patrol','Use','Strike','Hit','Down'];
export const FACTION_EVENTS={idle:'Rest',move:'Patrol',interact:'Use',attack:'Strike',hurt:'Hit',death:'Down'};
const anchored=(at,from,back)=>p=>{const o=at(p),w=Math.max(p<.12?1-p/.12:0,back&&p>.88?(p-.88)/.12:0);if(!w)return o;const e=w*w*(3-2*w),out={...o};
 for(const k of new Set([...Object.keys(o),...Object.keys(from)])){const side=/^[LR][a-z]/.test(k)?k.slice(1):null,v=x=>x[k]??(side?x[side]:undefined)??0;out[k]=v(o)+(v(from)-v(o))*e}return out};
export function factionClips(faction){const b=crew(faction),from=b.rest(0),at=[b.rest,b.patrol,anchored(b.use,from,true),anchored(b.strike,from,true),anchored(b.hit,from,true),anchored(b.down,from,false)];
 return FACTION_CLIP_NAMES.map((name,i)=>({name,duration:b.d[i],loop:i<2,frames:Math.max(16,Math.min(80,Math.round(b.d[i]*30))),at:at[i]}))}
export function sampleFactionClips(faction){return factionClips(faction).map(c=>{const n=c.frames,times=[],tracks={},hips=[];for(let i=0;i<=n;i++){const p=i/n;times.push(+(p*c.duration).toFixed(5));const {rotations,offset}=pose(c.at(c.loop?p%1:p));for(const [b,q] of Object.entries(rotations))(tracks[b]??=[]).push(q);hips.push(offset)}return {name:c.name,duration:c.duration,loop:c.loop,times,tracks,hips}})}
