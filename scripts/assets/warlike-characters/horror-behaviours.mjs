// WarLike Originals · Horreur (HOR.01): one body language per creature. Every model gets its own six clips under the
// same names, so a game maps one event to one clip whatever the creature, and each creature answers in its own way:
//   Stance (loop, at rest) · Prowl (loop, in place) · Alert · Strike · Recoil · Fall
// These are animations only: when a clip plays is decided by the game, never by the asset.
import {track,BASE_POSE as B} from './animations.mjs';
const s=(p,k=0)=>Math.sin((p+k)*Math.PI*2),up=x=>Math.max(0,x);
/** One-shot clip that leaves the rest pose and comes back to it. */
const shot=(rest,keys)=>p=>track([[0,rest],...keys.map(([t,o])=>[t,{...rest,...o}]),[1,rest]],p);
/** Fall: leaves the rest pose and stays down. */
const fall=(rest,keys)=>p=>track([[0,rest],...keys.map(([t,o])=>[t,{...B,...o}])],p);
const BACK={hipsPitch:-88,dy:-.84,dz:-.42,knee:6,leg:4,armDown:12,swing:-15,elbow:20,nod:-20,look:20,RarmRoll:-90,LarmRoll:-90};
const FRONT={hipsPitch:86,dy:-.82,dz:.4,knee:8,leg:-4,armDown:20,swing:60,elbow:40,nod:-25,look:-30};
const SIT={dy:-.52,leg:95,knee:120,foot:-30,lean:38,nod:40,armDown:70,elbow:10,look:14};
const reach={LarmDown:18,Lswing:78,Lelbow:14,RarmDown:24,Rswing:74,Relbow:22,grip:20};
function profile(id){
 switch(id){
 // --- The contaminated: five different wrecks of a person.
 case 'zombie-walker':{const R={...B,...reach,lean:14,nod:16};return {temperament:'lent, obstiné : tend les deux bras, agrippe et mord',d:[2.6,2.2,1.2,1.3,.7,1.8],
  stance:p=>({...R,look:8*s(p),hipsRoll:2*s(p,.2),LarmDown:18+4*s(p),RarmDown:24-4*s(p)}),
  prowl:p=>({...R,look:10*s(p),hipsRoll:5*s(p),twist:4*s(p),Lleg:14*s(p),Rleg:-6*s(p),Lknee:10+26*up(s(p,.25)),Rknee:6+6*up(-s(p,.25)),dy:-.03+.012*Math.abs(s(p,.25))}),
  alert:shot(R,[[.35,{look:-40,nod:0,lean:6}],[.7,{look:-34,nod:-6,lean:18,Lswing:86,Rswing:84}]]),
  strike:shot(R,[[.25,{armDown:36,swing:40,elbow:60,lean:2}],[.5,{armDown:10,swing:88,elbow:8,grip:70,lean:30,dz:.1,dy:-.08,Lleg:30,Lknee:36,Rleg:-18}],[.72,{armDown:26,swing:60,elbow:80,grip:80,lean:34,nod:34,dz:.1,dy:-.08,Lleg:30,Lknee:36,Rleg:-18}]]),
  recoil:shot(R,[[.3,{lean:-4,twist:-20,dz:-.04,Rswing:40}]]),fall:fall(R,[[.35,{dy:-.5,leg:20,knee:110,lean:20,armDown:40,swing:50}],[1,FRONT]])}}
 case 'zombie-nurse':{const R={...B,armDown:68,elbow:6,grip:10,look:24,nod:10,hipsRoll:-4,Lshrug:10,lean:4};return {temperament:'nerveuse, saccadée : bras ballants, puis griffe d\'un coup sec',d:[1.6,.9,.6,.7,.45,1.4],
  stance:p=>({...R,look:24-30*Math.min(1,up(s(p*3)-.6)*5),twist:3*s(p),LarmDown:68+3*s(p*2),Rwrist:10*s(p*4)}),
  prowl:p=>({...R,Lleg:16*s(p),Rleg:-16*s(p),Lknee:8+22*up(s(p,.25)),Rknee:8+22*up(-s(p,.25)),twist:8*s(p),dy:-.02,look:24-10*s(p*2),Lswing:6*s(p),Rswing:-6*s(p)}),
  alert:shot(R,[[.2,{look:-38,nod:-8,hipsRoll:6}],[.6,{look:-38,nod:-12,lean:10,Rshrug:14}]]),
  strike:shot(R,[[.2,{RarmDown:20,Rswing:-30,Relbow:70,twist:-24,lean:4}],[.42,{RarmDown:30,Rswing:96,Relbow:10,Rgrip:0,twist:34,lean:24,dz:.06,Lleg:18,Lknee:20}],[.6,{RarmDown:70,Rswing:60,Relbow:30,twist:40,lean:22,dz:.06}]]),
  recoil:shot(R,[[.3,{look:-60,twist:-30,lean:-8,armDown:40,elbow:80,Lswing:40,Rswing:40}]]),fall:fall(R,[[.3,{dy:-.3,knee:70,leg:30,twist:40,lean:20}],[1,{...FRONT,look:60,LarmDown:60}]])}}
 case 'zombie-worker':{const R={...B,lean:20,nod:22,LarmDown:80,Lelbow:4,RarmDown:60,Rswing:20,Relbow:40,Rshrug:8,grip:45,hipsRoll:3};return {temperament:'lourd, épuisé : traîne un bras, écrase des deux poings',d:[3,2.6,1.5,1.5,.8,2],
  stance:p=>({...R,lean:20+2*s(p),breath:2*s(p),Lswing:5*s(p)}),
  prowl:p=>({...R,Lleg:10*s(p),Rleg:-10*s(p),Lknee:14+14*up(s(p,.25)),Rknee:14+14*up(-s(p,.25)),hipsRoll:7*s(p),dy:-.05+.02*Math.abs(s(p)),Lswing:10*s(p,.5),lean:22}),
  alert:shot(R,[[.5,{lean:8,nod:-4,look:20}],[.8,{lean:6,nod:-8,look:20,Rswing:50}]]),
  strike:shot(R,[[.35,{armDown:-30,swing:20,elbow:50,lean:-12,nod:-14,dy:.0,grip:80}],[.55,{armDown:30,swing:80,elbow:20,lean:44,nod:20,dy:-.14,knee:34,leg:22,grip:80}],[.8,{armDown:50,swing:70,elbow:20,lean:46,nod:26,dy:-.16,knee:36,leg:24,grip:80}]]),
  recoil:shot(R,[[.35,{lean:10,twist:14,dz:-.03}]]),fall:fall(R,[[.4,SIT],[.7,{...SIT,lean:60,nod:50}],[1,{...FRONT,dz:.3}]])}}
 case 'zombie-soldier':{const R={...B,armDown:78,elbow:8,lean:2,nod:6,Llegout:0,Lleg:-6,Lknee:10,hipsRoll:-5,look:-6};return {temperament:'raide, encore au garde-à-vous : boite, charge de l\'épaule',d:[2.4,1.6,.8,1,.6,1.6],
  stance:p=>({...R,look:-6+4*s(p),twist:2*s(p,.3)}),
  prowl:p=>({...R,Rleg:22*s(p),Rknee:6+30*up(s(p,.25)),Lleg:-6-8*up(s(p)),Lknee:4,hipsRoll:-5-8*up(-s(p)),dy:-.02-.03*up(-s(p)),Lswing:14*s(p),Rswing:-14*s(p),lean:8}),
  alert:shot(R,[[.3,{look:-46,twist:-20,lean:0,nod:0}],[.7,{look:-10,twist:-30,lean:8,RarmDown:50,Relbow:90,Rswing:30}]]),
  strike:shot(R,[[.3,{twist:-40,lean:10,RarmDown:50,Relbow:100,Rswing:10,dy:-.08,knee:26,leg:14}],[.55,{twist:36,lean:36,RarmDown:54,Relbow:110,Rswing:40,Rshrug:20,dz:.16,dy:-.1,Rleg:36,Rknee:40,Lleg:-24}],[.75,{twist:30,lean:30,RarmDown:54,Relbow:100,Rswing:40,dz:.14,dy:-.08,Rleg:30,Rknee:34,Lleg:-20}]]),
  recoil:shot(R,[[.3,{lean:-10,dz:-.06,Rleg:-16,twist:16}]]),fall:fall(R,[[.3,{dy:-.45,Lknee:110,Lleg:10,Rleg:60,Rknee:80,lean:-6}],[1,{...BACK,look:-30,LarmRoll:-40}]])}}
 case 'zombie-police':{const R={...B,RarmDown:26,Rswing:70,Relbow:30,Rgrip:10,LarmDown:80,Lelbow:4,lean:10,nod:8,look:-14,twist:-10};return {temperament:'tenace : un bras tendu, attrape et tire vers lui',d:[2.4,1.8,1,1.3,.7,1.8],
  stance:p=>({...R,Rswing:70+6*s(p),Rgrip:10+30*up(s(p*2)),look:-14+6*s(p,.2)}),
  prowl:p=>({...R,Lleg:18*s(p),Rleg:-18*s(p),Lknee:8+24*up(s(p,.25)),Rknee:8+24*up(-s(p,.25)),dy:-.03,twist:-10+6*s(p),Lswing:10*s(p),Rswing:70+4*s(p*2)}),
  alert:shot(R,[[.3,{look:30,nod:0}],[.65,{look:0,Rswing:88,RarmDown:14,Relbow:6,lean:16}]]),
  strike:shot(R,[[.3,{RarmDown:10,Rswing:90,Relbow:4,Rgrip:0,lean:28,dz:.12,dy:-.06,Lleg:30,Lknee:34,Rleg:-16}],[.45,{RarmDown:10,Rswing:90,Relbow:4,Rgrip:90,lean:28,dz:.12,dy:-.06,Lleg:30,Lknee:34,Rleg:-16}],[.75,{RarmDown:40,Rswing:50,Relbow:110,Rgrip:90,LarmDown:30,Lswing:70,Lelbow:40,lean:6,dz:-.02,nod:26,twist:20}]]),
  recoil:shot(R,[[.3,{twist:24,lean:-2,Rswing:30,Relbow:70,dz:-.04}]]),fall:fall(R,[[.35,{dy:-.5,leg:20,knee:110,lean:10,RarmDown:20,Rswing:80}],[1,{...FRONT,RarmDown:0,Rswing:90,Relbow:0,look:20}]])}}
 // --- The monster: fast, low, an animal.
 case 'ghoul':{const R={...B,dy:-.26,leg:62,knee:96,foot:-30,legOut:14,lean:42,nod:-34,armDown:44,swing:34,elbow:46,grip:55,wrist:-20};return {temperament:'bête : accroupie, rapide, bondit toutes griffes dehors',d:[1.8,.6,.9,.8,.5,1.2],
  stance:p=>({...R,dy:-.26+.02*s(p),look:26*s(p*.5),lean:42+3*s(p),Lgrip:55+30*up(s(p*3)),Rgrip:55+30*up(s(p*3,.4)),twist:6*s(p,.2)}),
  prowl:p=>({...R,Lleg:62+34*s(p),Rleg:62-34*s(p),Lknee:96-30*s(p,.2),Rknee:96+30*s(p,.2),Lswing:34-40*s(p),Rswing:34+40*s(p),dy:-.24+.06*Math.abs(s(p)),lean:50,nod:-40,twist:10*s(p)}),
  alert:shot(R,[[.25,{dy:-.36,lean:54,nod:-20,armDown:60,swing:10,elbow:70}],[.5,{dy:-.06,leg:14,knee:24,lean:-22,nod:-44,armDown:24,swing:-30,elbow:30,grip:0,armRoll:-30}],[.8,{dy:-.08,leg:16,knee:28,lean:-18,nod:-40,armDown:26,swing:-28,elbow:34,grip:0,armRoll:-30,look:8}]]),
  strike:shot(R,[[.2,{dy:-.4,leg:80,knee:126,lean:50,armDown:30,swing:-30,elbow:60}],[.42,{dy:.12,dz:.34,leg:-8,knee:20,foot:30,lean:20,nod:-30,armDown:-34,swing:50,elbow:20,grip:0}],[.6,{dy:-.14,dz:.4,leg:50,knee:70,lean:56,nod:-10,LarmDown:60,RarmDown:60,Lswing:80,Rswing:80,Lelbow:60,Relbow:60,grip:80}],[.8,{dy:-.26,dz:.2}]]),
  recoil:shot(R,[[.3,{dz:-.2,dy:-.34,lean:58,nod:-46,armDown:70,swing:60,elbow:20,grip:0,look:-20}],[.6,{dz:-.2,dy:-.34,lean:58,nod:-46,armDown:70,swing:60,elbow:20,grip:0,look:20}]]),
  fall:fall(R,[[.25,{dy:.04,lean:-30,nod:-40,armDown:10,swing:-30,elbow:60,leg:10,knee:20}],[.7,{...BACK,leg:60,knee:110,armDown:40,elbow:90}],[1,{...BACK,leg:30,knee:70,LarmDown:60,Lelbow:100,RarmDown:0,look:-40}]])}}
 // --- The fanatic: calm, ritual, precise.
 case 'cultist':{const R={...B,armDown:62,swing:46,elbow:104,grip:30,nod:14,lean:2};return {temperament:'calme, rituel : mains jointes, invoque, poignarde de haut en bas',d:[4,1.6,2,1.1,.7,2.2],
  stance:p=>({...R,nod:14+3*s(p),breath:1.5*s(p),hipsRoll:1.5*s(p,.25)}),
  prowl:p=>({...R,Lleg:20*s(p),Rleg:-20*s(p),Lknee:6+22*up(s(p,.25)),Rknee:6+22*up(-s(p,.25)),dy:-.015*Math.abs(s(p)),nod:10}),
  alert:shot(R,[[.3,{armDown:-40,swing:10,elbow:20,grip:0,nod:-30,lean:-10,wrist:-30}],[.75,{armDown:-46,swing:6,elbow:14,grip:0,nod:-34,lean:-12,wrist:-30,hipsRoll:2}]]),
  strike:shot(R,[[.35,{RarmDown:-50,Rswing:30,Relbow:70,Rgrip:90,LarmDown:40,Lswing:70,Lelbow:30,lean:-8,nod:-6,dy:.0}],[.52,{RarmDown:40,Rswing:80,Relbow:20,Rgrip:90,RarmRoll:30,LarmDown:60,Lswing:30,Lelbow:60,lean:30,nod:16,dz:.12,dy:-.1,Lleg:32,Lknee:40,Rleg:-20}],[.8,{RarmDown:50,Rswing:70,Relbow:30,Rgrip:90,lean:28,nod:20,dz:.12,dy:-.1,Lleg:32,Lknee:40,Rleg:-20}]]),
  recoil:shot(R,[[.3,{lean:-6,dz:-.08,Rleg:-18,LarmDown:20,Lswing:70,Lelbow:40,Lgrip:0,look:-16}]]),
  fall:fall(R,[[.3,{dy:-.48,leg:14,knee:112,foot:30,armDown:62,swing:46,elbow:104,nod:30}],[.65,{dy:-.48,leg:14,knee:112,foot:30,armDown:-30,swing:10,elbow:20,nod:-40,lean:-14}],[1,{...FRONT,armDown:-10,swing:80,elbow:10}]])}}
 // --- The killer: a human, slow, sure of himself.
 case 'butcher':{const R={...B,legOut:9,armDown:66,elbow:18,Rgrip:90,Lgrip:60,lean:8,nod:12,shrug:8,dy:-.02,knee:8,leg:4};return {temperament:'humain, sûr de lui : marche sans hâte, abat le hachoir, encaisse',d:[3.4,1.9,1.6,1.4,.6,2.4],
  stance:p=>({...R,breath:3*s(p),shrug:8+3*s(p),look:10*s(p*.5),Rwrist:8*s(p,.3)}),
  prowl:p=>({...R,Lleg:4+18*s(p),Rleg:4-18*s(p),Lknee:8+26*up(s(p,.25)),Rknee:8+26*up(-s(p,.25)),hipsRoll:6*s(p),twist:-8*s(p),dy:-.02-.025*Math.abs(s(p,.25)),Lswing:-8*s(p),look:0}),
  alert:shot(R,[[.3,{look:-30,nod:4}],[.6,{look:-30,nod:0,RarmDown:50,Rswing:40,Relbow:80,Rwrist:-20,Lshrug:16,Rshrug:16}],[.85,{look:0,nod:16,RarmDown:50,Rswing:40,Relbow:80,lean:12}]]),
  strike:shot(R,[[.4,{RarmDown:-56,Rswing:10,Relbow:80,twist:-26,lean:-10,nod:-4,LarmDown:40,Lswing:60,Lelbow:30,Lleg:26,Lknee:20,dz:.06}],[.55,{RarmDown:44,Rswing:84,Relbow:8,twist:30,lean:38,nod:10,dz:.14,dy:-.12,Lleg:36,Lknee:48,Rleg:-20}],[.85,{RarmDown:52,Rswing:80,Relbow:10,twist:30,lean:40,nod:14,dz:.14,dy:-.13,Lleg:36,Lknee:48,Rleg:-20}]]),
  recoil:shot(R,[[.35,{twist:10,look:-24,nod:18,shrug:14}]]),
  fall:fall(R,[[.25,{dy:-.5,legOut:9,Lleg:10,Lknee:112,Rleg:70,Rknee:80,lean:10,RarmDown:60,Rswing:60,Relbow:10}],[.6,{dy:-.5,Lleg:10,Lknee:112,Rleg:70,Rknee:80,lean:26,nod:40,armDown:70}],[1,{...FRONT,look:50,RarmDown:60,Rswing:20}]])}}
 // --- The thing that should not move: stiff, broken, thrown about.
 case 'scarecrow':{const R={...B,armDown:4,elbow:6,grip:0,wrist:24,nod:44,look:22,hipsRoll:-3,lean:-2};return {temperament:'pantin : immobile bras en croix, puis saccadé, fauche à la volée',d:[5,1.6,.6,1.6,.5,1.2],
  stance:p=>({...R,hipsRoll:-3+1.5*s(p),LarmDown:4+2*s(p,.3),RarmDown:4+2*s(p,.6),Lwrist:24+6*s(p*2)}),
  prowl:p=>{const u=p*8,f=u-Math.floor(u),e=Math.min(1,f/.6),q=(Math.floor(u)+e*e*(3-2*e))/8;return {...R,nod:10,look:22*s(q),Lleg:26*s(q),Rleg:-26*s(q),knee:2,hipsRoll:10*s(q),twist:-16*s(q),LarmDown:4+14*s(q),RarmDown:4-14*s(q),dy:.02*Math.abs(s(q)),lean:8}},
  alert:shot(R,[[.3,{nod:-10,look:0}],[.5,{nod:-10,look:-60}],[.8,{nod:-6,look:0,hipsRoll:6}]]),
  // Anticipation (winds up far back, weight on the back leg), sweep (the whole trunk throws the arm across), recovery (overshoots, hangs, comes back up).
  strike:shot(R,[[.14,{twist:-30,lean:-6,nod:6,look:40,RarmDown:-6,Rswing:-20,hipsRoll:6}],[.34,{twist:-78,lean:-14,nod:0,look:60,RarmDown:-24,Rswing:-46,Relbow:20,LarmDown:34,Lswing:36,Lelbow:30,hipsRoll:10,Rleg:-16,Rknee:20,Lknee:14,dy:-.05,dz:-.05}],
   [.46,{twist:10,lean:20,nod:-4,look:-10,RarmDown:14,Rswing:62,Relbow:0,Rwrist:0,LarmDown:46,Lswing:-24,Lelbow:10,hipsRoll:-6,Lleg:30,Lknee:34,Rleg:-22,Rknee:8,dy:-.09,dz:.14}],
   [.56,{twist:84,lean:30,nod:6,look:-56,RarmDown:26,Rswing:112,Relbow:14,LarmDown:40,Lswing:-56,Lelbow:6,hipsRoll:-12,Lleg:32,Lknee:40,Rleg:-24,Rknee:10,dy:-.11,dz:.17}],
   [.76,{twist:46,lean:40,nod:54,look:-20,armDown:66,swing:24,elbow:4,hipsRoll:-4,Lleg:24,Lknee:36,Rleg:-14,Rknee:16,dy:-.1,dz:.12}],[.9,{twist:8,lean:10,nod:50,look:10,armDown:30,dy:-.02,dz:.03}]]),
  recoil:shot(R,[[.3,{lean:-24,nod:-30,armDown:-20,swing:-20,knee:10}],[.6,{lean:10,nod:50,armDown:20}]]),
  fall:fall(R,[[.3,{dy:-.3,knee:90,leg:50,lean:30,nod:60,armDown:70,elbow:0}],[1,{dy:-.8,leg:96,knee:20,Lleg:80,legOut:20,lean:70,nod:60,look:40,armDown:80,swing:30,elbow:0,dz:-.1}]])}}
 // --- The victim: pain, panic, throws itself on its prey.
 case 'burned-one':{const R={...B,lean:26,nod:20,LarmDown:60,Lswing:60,Lelbow:110,RarmDown:56,Rswing:50,Relbow:96,grip:60,knee:16,leg:10,dy:-.04,shrug:14};return {temperament:'souffrance : recroquevillé, tremble, se jette pour étreindre',d:[1.2,.8,1.4,1,.6,2],
  stance:p=>({...R,twist:3*s(p*5),look:5*s(p*7),lean:26+3*s(p),shrug:14+4*s(p*5,.3),hipsRoll:2*s(p*3)}),
  prowl:p=>({...R,Lleg:10+24*s(p),Rleg:10-24*s(p),Lknee:16+30*up(s(p,.25)),Rknee:16+30*up(-s(p,.25)),hipsRoll:9*s(p),twist:10*s(p),look:12*s(p*2),dy:-.05+.02*Math.abs(s(p)),lean:32,dx:.03*s(p)}),
  alert:shot(R,[[.25,{lean:-20,nod:-40,armDown:30,swing:-20,elbow:50,grip:0,armRoll:-30,knee:6,leg:2}],[.7,{lean:-24,nod:-44,armDown:26,swing:-26,elbow:44,grip:0,armRoll:-30,look:10,twist:8}]]),
  strike:shot(R,[[.3,{armDown:6,swing:10,elbow:10,grip:0,lean:6,nod:-10,dz:.08,Lleg:30,Lknee:30}],[.5,{armDown:10,swing:80,elbow:70,grip:60,lean:34,nod:10,dz:.2,dy:-.08,Lleg:36,Lknee:44,Rleg:-24}],[.8,{armDown:14,swing:76,elbow:96,grip:80,lean:36,nod:26,dz:.2,dy:-.1,Lleg:36,Lknee:44,Rleg:-24,twist:8}]]),
  recoil:shot(R,[[.25,{lean:44,nod:40,dy:-.2,knee:50,leg:30,LarmDown:10,Lswing:60,Lelbow:140,RarmDown:10,Rswing:60,Relbow:140}],[.6,{lean:46,nod:44,dy:-.22,knee:54,leg:32,LarmDown:10,Lswing:60,Lelbow:140,RarmDown:10,Rswing:60,Relbow:140,twist:10}]]),
  fall:fall(R,[[.2,{...R,dy:-.5,leg:20,knee:112,lean:30}],[.5,{dy:-.5,leg:20,knee:112,lean:-10,nod:-40,armDown:20,swing:-20,elbow:50,grip:0}],[.75,{dy:-.56,leg:30,knee:130,lean:60,nod:40,armDown:40,swing:70,elbow:100}],[1,{...FRONT,leg:40,knee:100,armDown:40,swing:70,elbow:120,nod:30}]])}}
 }throw Error('Comportement inconnu : '+id)}
export const BEHAVIOUR_CLIPS=['Stance','Prowl','Alert','Strike','Recoil','Fall'];
/** Events of a game and the clip that answers each of them: the same map for every creature. */
export const BEHAVIOUR_EVENTS={idle:'Stance',move:'Prowl',alert:'Alert',attack:'Strike',hurt:'Recoil',death:'Fall'};
/** One-shot clips leave from and (except Fall) come back to the first frame of Stance, so they chain without a jump. */
const anchored=(at,from,back)=>p=>{const o=at(p),w=Math.max(p<.12?1-p/.12:0,back&&p>.88?(p-.88)/.12:0);if(!w)return o;const e=w*w*(3-2*w),out={...o};
 for(const k of new Set([...Object.keys(o),...Object.keys(from)])){const side=/^[LR][a-z]/.test(k)?k.slice(1):null,v=x=>x[k]??(side?x[side]:undefined)??0;out[k]=v(o)+(v(from)-v(o))*e}return out};
export function behaviour(id){const b=profile(id),from=b.stance(0),at=[b.stance,b.prowl,anchored(b.alert,from,true),anchored(b.strike,from,true),anchored(b.recoil,from,true),anchored(b.fall,from,false)];
 return {temperament:b.temperament,clips:BEHAVIOUR_CLIPS.map((name,i)=>({name,duration:b.d[i],loop:i<2,frames:Math.max(16,Math.min(72,Math.round(b.d[i]*30))),at:at[i]}))}}
