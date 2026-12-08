// WarLike Originals · OVNI (UFO.01): one body language per species, fitted to its build. Every crew member gets its own
// six clips under the same names (the convention of HOR.01), so a game maps one event to one clip whatever the species:
//   Stance (loop, at rest) · Prowl (loop, in place) · Alert · Strike · Recoil · Fall
// One-shot clips leave from and (except Fall) come back to the first frame of Stance. Animations only: the asset triggers nothing.
import {track,BASE_POSE as B} from './animations.mjs';
const s=(p,k=0)=>Math.sin((p+k)*Math.PI*2),up=x=>Math.max(0,x);
const shot=(rest,keys)=>p=>track([[0,rest],...keys.map(([t,o])=>[t,{...rest,...o}]),[1,rest]],p),fall=(rest,keys)=>p=>track([[0,rest],...keys.map(([t,o])=>[t,{...B,...o}])],p);
const BACK={hipsPitch:-88,dy:-.84,dz:-.42,knee:6,leg:4,armDown:12,swing:-15,elbow:20,nod:-20,look:20,RarmRoll:-90,LarmRoll:-90},FRONT={hipsPitch:86,dy:-.82,dz:.4,knee:8,leg:-4,armDown:20,swing:60,elbow:40,nod:-25,look:-30};
function profile(id){switch(id){
 // Frail and weightless: small steps on the toes, the arms barely move, the head does the talking, never touches its target.
 case 'alien-grey':{const R={...B,armDown:62,swing:8,elbow:22,grip:5,wrist:-14,nod:-6,foot:8,dy:.012,lean:-2};return {temperament:'frêle, flottant : glisse sur la pointe des pieds, penche la tête, repousse à distance sans toucher',morphology:'corps mince, grand crâne : peu de mouvement des bras, tout passe par la tête et les mains',d:[4,1.4,1.6,1.4,.8,2.2],
  stance:p=>({...R,look:10*s(p),hipsRoll:1*s(p,.2),nod:-6+3*s(p*2),dy:.012+.006*s(p),Lwrist:-14+8*s(p*2),Rwrist:-14+8*s(p*2,.3)}),
  prowl:p=>({...R,Lleg:9*s(p),Rleg:-9*s(p),Lknee:4+12*up(s(p,.25)),Rknee:4+12*up(-s(p,.25)),foot:14,dy:.02+.006*s(p*2),lean:3,look:6*s(p)}),
  alert:shot(R,[[.25,{look:-34,nod:4,hipsRoll:3}],[.55,{look:-34,nod:-2,RarmDown:6,Rswing:20,Relbow:132,Rgrip:0,RforeRoll:30,hipsRoll:3}],[.8,{look:-20,nod:-4,RarmDown:6,Rswing:20,Relbow:132,Rgrip:0,RforeRoll:30}]]),
  strike:shot(R,[[.25,{armDown:40,swing:20,elbow:110,grip:0,nod:8,lean:-6}],[.45,{armDown:16,swing:82,elbow:6,grip:0,wrist:-60,nod:-10,lean:6,dy:.03}],[.75,{armDown:16,swing:84,elbow:4,grip:0,wrist:-64,nod:-12,lean:8,dy:.03,look:4}]]),
  recoil:shot(R,[[.3,{armDown:10,swing:40,elbow:140,grip:0,nod:36,lean:14,dy:-.1,knee:30,leg:16,dz:-.06}],[.6,{armDown:10,swing:40,elbow:140,grip:0,nod:38,lean:16,dy:-.11,knee:32,leg:17,dz:-.06,look:-20}]]),
  fall:fall(R,[[.3,{dy:-.5,leg:90,knee:120,foot:-20,lean:10,nod:20,armDown:60,elbow:10}],[.6,{dy:-.6,leg:96,knee:60,lean:30,nod:44,armDown:70,elbow:10,hipsRoll:10}],[1,{dy:-.8,leg:96,knee:30,Lleg:80,legOut:14,lean:66,nod:50,look:40,armDown:80,swing:30,dz:-.1,hipsRoll:20}]])}}
 // Sealed in a heavy suit: cannot turn the head, bounds in low gravity, pushes with the whole suit, falls like a board.
 case 'alien-pilot':{const R={...B,armDown:58,swing:22,elbow:54,grip:30,knee:10,leg:5,dy:-.01,legOut:4,shrug:6};return {temperament:'engoncé, lourd : bondit comme en faible pesanteur, pivote d\'un bloc, pousse de tout son scaphandre',morphology:'scaphandre rigide et casque : la tête ne tourne pas, le buste pivote à sa place',d:[3.2,1.3,1.4,1.2,1,1.8],
  stance:p=>({...R,breath:2*s(p),twist:12*s(p*.5),Lelbow:54+6*s(p),Relbow:54-6*s(p),dy:-.01+.006*s(p)}),
  prowl:p=>({...R,Lleg:20*s(p),Rleg:-20*s(p),Lknee:10+34*up(s(p,.25)),Rknee:10+34*up(-s(p,.25)),dy:.07*Math.abs(s(p))-.02,lean:12,Lswing:22+18*s(p,.5),Rswing:22-18*s(p,.5),elbow:70,foot:-10*Math.abs(s(p))}),
  alert:shot(R,[[.3,{twist:-48,lean:4}],[.55,{twist:-48,RarmDown:0,Rswing:30,Relbow:128,Rgrip:0,lean:4}],[.68,{twist:-44,RarmDown:0,Rswing:34,Relbow:116,Rgrip:0}],[.8,{twist:-44,RarmDown:0,Rswing:30,Relbow:128,Rgrip:0}]]),
  strike:shot(R,[[.3,{armDown:50,swing:10,elbow:110,grip:0,lean:-8,dy:-.06,knee:26,leg:14}],[.5,{armDown:24,swing:80,elbow:14,grip:0,wrist:-50,lean:26,dz:.16,dy:-.04,Lleg:30,Lknee:30,Rleg:-22}],[.78,{armDown:26,swing:76,elbow:20,grip:0,wrist:-50,lean:22,dz:.14,dy:-.04,Lleg:28,Lknee:30,Rleg:-20}]]),
  recoil:shot(R,[[.2,{lean:-18,dz:-.1,LarmDown:-20,Lswing:-10,Lelbow:20,RarmDown:10,Rswing:40,Relbow:10,Lleg:-24,Lknee:30,grip:0}],[.5,{lean:-10,dz:-.2,LarmDown:20,Lswing:50,Lelbow:10,RarmDown:-20,Rswing:-10,Relbow:20,Rleg:-24,Rknee:30,grip:0}],[.8,{lean:6,dz:-.12,dy:-.04,knee:20,leg:10}]]),
  fall:fall(R,[[.25,{lean:-14,armDown:20,swing:30,elbow:10,grip:0,dz:-.06}],[.7,{...BACK,armDown:30,swing:20,elbow:10,knee:0,leg:0}],[.82,{...BACK,dy:-.8,armDown:34,swing:10,knee:8,leg:6}],[1,{...BACK,armDown:36,swing:0,RarmRoll:0,LarmRoll:0,knee:2,leg:2,look:0}]])}}
 // A predator: wide and low, the head leads, rakes with both claws, gives no ground.
 case 'alien-warrior':{const R={...B,dy:-.12,leg:30,knee:52,foot:-20,legOut:12,lean:24,nod:-22,armDown:50,swing:26,elbow:60,grip:10,wrist:-24,shrug:8};return {temperament:'prédateur : bas et large, la tête en avant, lacère des deux griffes, ne recule pas',morphology:'massif, griffes et crête : appuis larges, bras écartés pour garder les griffes dégagées',d:[2.4,.9,1.2,.9,.6,1.8],
  stance:p=>({...R,look:18*s(p),twist:5*s(p,.2),dy:-.12+.015*s(p*2),Lgrip:10+20*up(s(p*3)),Rgrip:10+20*up(s(p*3,.5)),hipsRoll:2*s(p)}),
  prowl:p=>({...R,Lleg:30+24*s(p),Rleg:30-24*s(p),Lknee:52+24*up(s(p,.25)),Rknee:52+24*up(-s(p,.25)),twist:10*s(p),hipsRoll:5*s(p),Lswing:26-20*s(p),Rswing:26+20*s(p),dy:-.12+.03*Math.abs(s(p)),look:-8*s(p),lean:30}),
  alert:shot(R,[[.3,{lean:40,nod:-46,armDown:30,swing:-30,elbow:40,grip:0,dy:-.18,knee:64,leg:38}],[.7,{lean:44,nod:-50,armDown:26,swing:-36,elbow:36,grip:0,dy:-.18,knee:64,leg:38,look:8}]]),
  strike:shot(R,[[.25,{LarmDown:-10,Lswing:-20,Lelbow:70,RarmDown:-10,Rswing:-20,Relbow:70,grip:0,lean:10,twist:-14,dy:-.16}],[.45,{LarmDown:40,Lswing:96,Lelbow:30,RarmDown:60,Rswing:60,Relbow:50,grip:40,lean:36,twist:30,dz:.16,dy:-.16,Lleg:50,Lknee:60,Rleg:0}],[.62,{LarmDown:70,Lswing:60,Lelbow:60,RarmDown:36,Rswing:100,Relbow:26,grip:40,lean:38,twist:-30,dz:.2,dy:-.18,Lleg:50,Lknee:60,Rleg:0}],[.82,{lean:30,dz:.1,dy:-.14}]]),
  recoil:shot(R,[[.35,{twist:30,look:-50,nod:-10,lean:16,LarmDown:20,Lswing:50,Lelbow:90,hipsRoll:-6}]]),
  fall:fall(R,[[.25,{dy:-.5,leg:20,knee:112,foot:30,lean:20,nod:-30,armDown:30,swing:50,elbow:30,grip:0}],[.55,{dy:-.5,leg:20,knee:112,foot:30,lean:40,nod:20,LarmDown:20,Lswing:80,Lelbow:10,RarmDown:70,grip:0}],[1,{...FRONT,hipsRoll:30,look:50,LarmDown:0,Lswing:90,Lelbow:0,RarmDown:60,Rswing:10,leg:10,Rknee:50}]])}}
 // Tall, robed, unhurried: the staff does the work, the left hand stays behind the back, never bends the knee until the end.
 case 'alien-overseer':{const R={...B,RarmDown:78,Rswing:8,Relbow:5,Rgrip:80,LarmDown:74,Lswing:-26,Lelbow:70,Lgrip:40,nod:-8,lean:-3};return {temperament:'hautain, lent : sceptre planté à la verticale, une main dans le dos, incline l\'orbe vers sa cible et la désigne du doigt',morphology:'longue robe et sceptre tenu le long du bras droit : petits pas, buste droit, le bras droit reste tendu pour garder le sceptre debout',d:[5,1.8,2,1.6,.9,2.6],
  stance:p=>({...R,breath:1.5*s(p),look:8*s(p*.5),nod:-8+2*s(p)}),
  prowl:p=>({...R,Lleg:11*s(p),Rleg:-11*s(p),Lknee:4+14*up(s(p,.25)),Rknee:4+14*up(-s(p,.25)),dy:-.008*Math.abs(s(p,.25)),Rswing:8+7*s(p,.5),look:4*s(p)}),
  // Lifts the staff straight up, then brings it down.
  alert:shot(R,[[.3,{look:-30,nod:-12}],[.55,{look:-30,nod:-14,Rshrug:22,RarmDown:70,Relbow:18,Rswing:14,lean:-6}],[.7,{look:-20,nod:-10,Rshrug:0,RarmDown:80,Relbow:2,Rswing:6,dy:-.012}],[.85,{look:-10,nod:-12}]]),
  // Tips the orb forward over the shoulder and points with the free hand.
  strike:shot(R,[[.3,{Rswing:16,lean:-8,twist:-10,LarmDown:60,Lswing:10,Lelbow:90,Lgrip:0}],[.5,{Rswing:-34,RarmDown:70,lean:16,twist:14,nod:-2,LarmDown:20,Lswing:84,Lelbow:6,Lgrip:0,dz:.05,Lleg:12,Lknee:8}],[.8,{Rswing:-36,RarmDown:70,lean:17,twist:14,nod:-4,LarmDown:20,Lswing:86,Lelbow:4,Lgrip:0,dz:.05,Lleg:12,Lknee:8}]]),
  recoil:shot(R,[[.35,{lean:14,nod:22,twist:-12,Rswing:-10,LarmDown:50,Lswing:40,Lelbow:100,dy:-.04,knee:12,leg:6}]]),
  fall:fall(R,[[.3,{...R,dy:-.46,leg:14,knee:108,foot:30,lean:8,nod:16,RarmDown:34,Rswing:-24,Relbow:4}],[.6,{...R,dy:-.48,leg:16,knee:112,foot:30,lean:22,nod:40,RarmDown:26,Rswing:-34,Relbow:4,LarmDown:60,Lswing:20,Lelbow:20}],[1,{...FRONT,hipsRoll:-24,look:-50,RarmDown:6,Rswing:88,Relbow:0,LarmDown:70,Lswing:0}]])}}
 }throw Error('Comportement inconnu : '+id)}
export const BEHAVIOUR_CLIPS=['Stance','Prowl','Alert','Strike','Recoil','Fall'];
export const BEHAVIOUR_EVENTS={idle:'Stance',move:'Prowl',alert:'Alert',attack:'Strike',hurt:'Recoil',death:'Fall'};
const anchored=(at,from,back)=>p=>{const o=at(p),w=Math.max(p<.12?1-p/.12:0,back&&p>.88?(p-.88)/.12:0);if(!w)return o;const e=w*w*(3-2*w),out={...o};
 for(const k of new Set([...Object.keys(o),...Object.keys(from)])){const side=/^[LR][a-z]/.test(k)?k.slice(1):null,v=x=>x[k]??(side?x[side]:undefined)??0;out[k]=v(o)+(v(from)-v(o))*e}return out};
export function behaviour(id){const b=profile(id),from=b.stance(0),at=[b.stance,b.prowl,anchored(b.alert,from,true),anchored(b.strike,from,true),anchored(b.recoil,from,true),anchored(b.fall,from,false)];
 return {temperament:b.temperament,morphology:b.morphology,clips:BEHAVIOUR_CLIPS.map((name,i)=>({name,duration:b.d[i],loop:i<2,frames:Math.max(16,Math.min(72,Math.round(b.d[i]*30))),at:at[i]}))}}
