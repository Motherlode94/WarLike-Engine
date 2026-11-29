// WARLIKE ONE — trailer scene authored with the engine's own components:
// Playable Director (signals, Cinemachine camera track, cinematic flags),
// Spline Animate, Timeline Trigger, Look At constraints, Blueprints, Vehicle
// Controller, AI and colliders. Loaded only on explicit request (Fichier menu),
// into a new project: it never replaces an existing scene.
import {prefab3d} from '../assets/catalog-3d.js';
import {defaultCollider3d} from './collider-3d.js';
import {defaultSceneCamera} from './scene-camera-3d.js';
import {defaultVehicleController} from './vehicle-controller.js';
import {defaultController,defaultStats,defaultInventory,defaultAi} from './gameplay-components.js';
import {defaultCombat} from './combat-runtime.js';
import {defaultLookAtConstraint,defaultPositionConstraint} from './unity-standard-components.js';

const M=64; // pixels per metre
// Library models (GLB) used by the trailer; aircraft stay procedural (no GLB aircraft yet).
export const WARLIKE_ONE_MODELS=Object.freeze({
 hero:'quaternius-ultimatemodularcharacters-swat',guards:['quaternius-ultimatedanimatedcharacter-soldier-male','quaternius-ultimatedanimatedcharacter-soldier-female','quaternius-toonshootergamekit-character-soldier'],
 heroCar:'free-car-kit-sedan-sports',pursuerA:'free-car-kit-police',pursuerB:'free-car-kit-suv',wreck:'free-car-kit-truck',
 crate:'free-prototype-kit-crate',barrel:'free-space-kit-barrels',cone:'free-car-kit-cone',tire:'free-car-kit-debris-tire',
 hangar:'free-space-kit-hangar-largea',building:'free-city-kit-industrial-building-b',fence:'free-nature-kit-fence-planks',
 trees:['free-nature-kit-tree-default','free-nature-kit-tree-cone','free-nature-kit-tree-detailed','free-platformer-kit-tree-pine'],rocks:['free-nature-kit-rock-largea','free-nature-kit-rock-largec','free-nature-kit-rock-largee','free-nature-kit-rock-smallb']
});
const MD=WARLIKE_ONE_MODELS;
export const WARLIKE_ONE_IDS=Object.freeze({
 player:10,heroCar:20,pursuerA:21,pursuerB:22,pursuerC:23,gunship:30,transport:31,fighterA:32,fighterB:33,fighterPass:34,
 directorChase:50,directorArrival:51,directorGate:52,gameplayCamera:60,
 camRoadside:61,camHeli:62,camChase:63,camCrane:64,camLanding:65,camDoor:66,
 arrivalTrigger:70,beacon:71,helipad:72,gate:73,gateTrigger:74,gateLight:75
});
const I=WARLIKE_ONE_IDS;

// Main road, metres (x, z). The chase runs on the first part, the player drives the rest.
export const WARLIKE_ONE_ROAD=Object.freeze([[40,392],[44,340],[58,296],[88,264],[130,242],[172,226],[202,200],[218,164],[234,128],[262,100],[296,84],[318,80]]);
const CHASE_END=5;   // index of the point where the cinematic hands over
export const WARLIKE_ONE_ARRIVAL=Object.freeze([296,84]);
// The trailer ends by landing in the WARLIKE ONE scene (js/core/warlike-one-scene.js).
export const WARLIKE_ONE_SCENE_ID='warlike-one';
export const WARLIKE_ONE_GATE=Object.freeze([346,58]);
const BASE=[330,56];
const PAD=[322,44]; // helipad, in the open between the gate and the hangars

const path=points=>points.map(p=>p.map(v=>Math.round(v*100)/100).join(',')).join(' ; ');
const heading=(a,b)=>Math.atan2(b[0]-a[0],-(b[1]-a[1]))*180/Math.PI; // gameplay convention (-Z forward)
// Point at distance d before the start of a polyline (to start pursuers behind).
const behind=(points,d)=>{const [a,b]=points,len=Math.hypot(b[0]-a[0],b[1]-a[1]);return [a[0]-(b[0]-a[0])/len*d,a[1]-(b[1]-a[1])/len*d]};
const offsetPath=(points,side)=>points.map((p,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;return [p[0]-dz/len*side,p[1]+dx/len*side]});

export function createWarlikeOneTrailerScene(){
 const entities=[];let nextId=200;
 const add=o=>{entities.push(o);return o};
 const id=()=>nextId++;
 const at=(o,[x,z],elevation=0)=>Object.assign(o,{x:x*M-(o.w||0)/2,y:z*M-(o.depth3d??o.h??0)/2,elevation3d:elevation});
 const prop=(asset,name,pos,{w,h,d,rotation=0,color,solid=true,elevation=0,objId=id()}={})=>{
  const o=prefab3d(asset,objId);if(!o)throw Error('Asset manquant : '+asset);
  Object.assign(o,{name,rotation},w?{w}:{},h?{h}:{},d?{depth3d:d}:{},color?{color,colorCustomized:true}:{},{collision3d:solid,solid3d:solid});
  if(!solid)delete o.collider3d;
  return add(at(o,pos,elevation));
 };
 const camera=(objId,name,pos,elevation,{rotation=0,pitch=8,fov=55,lookAt=0,priority=0}={})=>{
  const o={id:objId,name,type:'object',x:pos[0]*M,y:pos[1]*M,w:32,h:32,depth3d:32,elevation3d:elevation,rotation,rotationX3d:pitch,rotationZ3d:0,visible:false,collision3d:false,color:'#8db4ce',
   sceneCamera3d:{...defaultSceneCamera(),mode:'fixed',priority,fieldOfView:fov,farClip:2500}};
  if(lookAt)o.lookAtConstraint={...defaultLookAtConstraint(),sourceId:lookAt};
  return add(o);
 };

 // ---- World: open map, light, road ---------------------------------------
 add({id:1,name:'Directional Light',type:'object',x:0,y:0,w:32,h:32,depth3d:32,elevation3d:60,rotation:35,rotationX3d:42,color:'#ffe7c2',visible:false,collision3d:false,
  lightType:'directional',lightDirectionMode:'transform',lightEnabled:true,lightIntensity:1.35,lightColor:'#ffe7c2'});
 // Solid ground: its top is at height 0, where every object of the map stands.
 prop('primitive-platform','Plaine ouverte',[200,220],{w:500*M,h:16,d:500*M,color:'#7f9a5e',solid:true,objId:2,elevation:-.25});
 prop('environment-sand','Désert est',[360,300],{w:120*M,h:4,d:200*M,color:'#c9ad78',solid:false,elevation:.005});
 const road=WARLIKE_ONE_ROAD;
 for(let i=0;i<road.length-1;i++){
  const a=road[i],b=road[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  prop('environment-road','Route '+(i+1),[(a[0]+b[0])/2,(a[1]+b[1])/2],{w:11*M,h:4,d:(len+6)*M,rotation:heading(a,b),color:'#4f5a61',solid:false,elevation:.01});
 }

 // ---- Player and vehicles -------------------------------------------------
 const heroModel=prefab3d(MD.hero,I.player);
 const player=add({id:I.player,name:'Kade · WARLIKE ONE',type:'player',assetId:MD.hero,model3dId:heroModel.model3dId,meshShape:'glb',animation:'idle',animationAuto:true,x:0,y:0,w:60,h:118,depth3d:44,elevation3d:0,
  playable3d:true,controller3d:defaultController(),stats:defaultStats(),inventory:defaultInventory(),combat:{...defaultCombat('firearm'),damage:34,magazineSize:30,initialAmmo:30,initialReserve:120,automatic:true,cooldown:.12},team:1});
 at(player,road[0]);
 const car=(objId,asset,name,pos,rotation)=>{const o=prefab3d(asset,objId);Object.assign(o,{name,w:Math.round(o.w*1.28),h:Math.round(o.h*1.28),depth3d:Math.round(o.depth3d*1.28),rotation,vehicleController:{...defaultVehicleController(),enabled:true}});return add(at(o,pos))};
 const hero=car(I.heroCar,MD.heroCar,'WARLIKE ONE · Intercepteur',road[0],heading(road[0],road[1]));
 hero.vehicleController.maxSpeed=Math.max(hero.vehicleController.maxSpeed||0,1500);
 hero.splineAnimate={enabled:true,points:path(road.slice(0,CHASE_END+1)),speed:19,loopMode:'once',alignToPath:true,bank:0,playOnAwake:false,startSignal:'chase:start',completeSignal:'chase:hero-arrived',smooth:true};
 const chaseLeft=offsetPath(road.slice(0,CHASE_END),-2.2),chaseRight=offsetPath(road.slice(0,CHASE_END),2.4);
 const pursuerA=car(I.pursuerA,MD.pursuerA,'Poursuivant · Interceptor 1',behind(road,16),heading(road[0],road[1]));
 pursuerA.splineAnimate={enabled:true,points:path([behind(chaseLeft,16),...chaseLeft]),speed:19.6,loopMode:'once',alignToPath:true,bank:0,playOnAwake:false,startSignal:'chase:start',completeSignal:'',smooth:true};
 delete pursuerA.vehicleController;
 const pursuerB=car(I.pursuerB,MD.pursuerB,'Poursuivant · Blindé 2',behind(road,30),heading(road[0],road[1]));
 pursuerB.splineAnimate={enabled:true,points:path([behind(chaseRight,30),...chaseRight]),speed:20.2,loopMode:'once',alignToPath:true,bank:0,playOnAwake:false,startSignal:'chase:start',completeSignal:'',smooth:true};
 delete pursuerB.vehicleController;
 // A third interceptor waits behind the hand-over point and chases the player
 // while they drive (Vehicle Pursuit), then breaks off when the base cinematic starts.
 const pursuerC=car(I.pursuerC,MD.pursuerA,'Poursuivant · Interceptor 3',[150,252],heading(road[CHASE_END-1],road[CHASE_END]));
 delete pursuerC.vehicleController;
 pursuerC.vehiclePursuit={enabled:true,targetId:0,startSignal:'chase:end',stopSignal:'arrival:start',maxSpeed:17,acceleration:8,turnRate:120,followDistance:5,altitude:0,avoidObstacles:true,contactDistance:4,contactSignal:'pursuit:hit'};
 pursuerC.sequences=[{enabled:true,event:'signal',signal:'pursuit:hit',key:'e',radius:96,interval:3,once:false,conditions:[],instructions:[{type:'message',value:'« Il te colle au pare-chocs, Kade ! Accélère ! »'}]}];
 // The pursuers end against a roadblock of the gunship strike: wrecks stay as obstacles.
 for(const [i,p] of [[0,[121,262]],[1,[142,250]]])prop(MD.tire,'Débris '+(i+1),p,{w:.9*M,h:.9*M,d:.9*M});

 // ---- Aircraft -------------------------------------------------------------
 const aircraft=(objId,asset,name,points,{speed,elevation,loop='loop',bank=30,start='',onAwake=true,complete='',smooth=true,acceleration=0})=>{
  const o=prefab3d(asset,objId);Object.assign(o,{name,collision3d:false,solid3d:false});delete o.collider3d;
  at(o,[points[0][0],points[0][1]],points[0][2]??elevation);
  o.splineAnimate={enabled:true,points:path(points.map(p=>[p[0],p[1],p[2]??elevation])),speed,loopMode:loop,alignToPath:true,bank,playOnAwake:onAwake,startSignal:start,completeSignal:complete,smooth,acceleration};
  return add(o);
 };
 // Gunship escorting the chase at low altitude, then patrolling over the map.
 aircraft(I.gunship,'aircraft-gunship','Hélicoptère d’assaut · Viper',[[20,420,26],[48,330,24],[96,262,22],[150,236,24],[210,215,30],[250,150,34],[200,90,40],[110,120,38],[60,240,32],[20,360,28]],{speed:22,bank:25,loop:'loop',onAwake:false,start:'chase:start'});
 // Transport helicopter that lands on the base helipad during the arrival cinematic.
 aircraft(I.transport,'aircraft-helicopter','Hélicoptère de transport · Atlas',[[384,-2,42],[356,28,20],[PAD[0],PAD[1],7],[PAD[0],PAD[1],.3]],{speed:17,bank:12,loop:'once',onAwake:false,start:'arrival:start',smooth:false,acceleration:12});
 // Fighters on a wide patrol, and a low pass over the base in the second cinematic.
 aircraft(I.fighterA,'aircraft-fighter','Chasseur · Falcon 1',[[-60,420,140],[200,470,150],[460,300,150],[420,-40,140],[120,-60,135],[-80,140,140]],{speed:70,bank:45});
 aircraft(I.fighterB,'aircraft-fighter','Chasseur · Falcon 2',[[-40,440,150],[220,490,160],[480,310,160],[440,-30,150],[130,-80,145],[-60,150,150]],{speed:70,bank:45});
 aircraft(I.fighterPass,'aircraft-transport','Transporteur · Titan',[[500,200,90],[400,120,70],[300,60,55],[180,10,70],[-40,-60,110]],{speed:46,bank:10,loop:'once',onAwake:false,start:'arrival:flyby'});

 // ---- Base, obstacles and enemies -----------------------------------------
 prop('environment-sand','Base avancée · sol',BASE,{w:70*M,h:4,d:56*M,color:'#9d8d6d',solid:false,elevation:.008});
 prop(MD.hangar,'Hangar nord',[BASE[0]+18,BASE[1]-22],{w:16*M,h:8*M,d:24*M,rotation:90});
 prop(MD.hangar,'Hangar sud',[BASE[0]+22,BASE[1]+14],{w:14*M,h:7*M,d:21*M});
 prop(MD.building,'Poste de commandement',[BASE[0]-6,BASE[1]+22],{w:12*M,h:9*M,d:10*M});
 prop('building-tower','Mirador ouest',[BASE[0]-22,BASE[1]-18],{w:4*M,h:12*M,d:4*M});
 prop('building-tower','Mirador est',[BASE[0]+30,BASE[1]-28],{w:4*M,h:12*M,d:4*M});
 prop('primitive-platform','Hélipad',PAD,{w:12*M,h:10,d:12*M,color:'#3a4146',solid:false,objId:I.helipad});
 for(let i=0;i<9;i++)prop(MD.fence,'Clôture '+(i+1),[BASE[0]-32+i*8,BASE[1]-34],{w:8*M,h:1.8*M,d:.6*M});
 for(let i=0;i<5;i++)prop('building-wall','Mur '+(i+1),[BASE[0]-34,BASE[1]-26+i*11],{w:11*M,h:3*M,d:.6*M,rotation:90});
 // Gate beacon: the destination of the drive.
 prop('building-lamp','Balise de rendez-vous',[WARLIKE_ONE_ARRIVAL[0]+4,WARLIKE_ONE_ARRIVAL[1]-7],{w:.8*M,h:7*M,d:.8*M,color:'#ff9b3d',solid:false,objId:I.beacon});
 // Roadblocks and debris on the player's part of the road.
 const blocks=[[184,222,0],[206,190,0],[222,156,0],[240,120,0],[270,96,0]];
 for(const [i,[x,z]] of blocks.entries()){
  prop('prop-obstacle','Barrage '+(i+1),[x+(i%2?3.5:-3.5),z],{w:5*M,h:1.1*M,d:1.2*M,rotation:i*25,color:'#b8b2a3'});
  prop(MD.crate,'Caisses '+(i+1),[x+(i%2?-4:4),z+3],{w:1.6*M,h:1.6*M,d:1.6*M});
  prop(MD.barrel,'Fûts '+(i+1),[x+(i%2?-2:2),z-4],{w:1.6*M,h:1.3*M,d:1.6*M});
  prop(MD.cone,'Plot '+(i+1),[x,z-6],{w:.5*M,h:.8*M,d:.5*M,solid:false});
 }
 for(const [i,p] of [[150,214],[228,140],[252,108]].entries())prop(MD.wreck,'Camion abandonné '+(i+1),p,{w:2.6*M,h:2.4*M,d:5.4*M,rotation:60+i*40});
 // Scattered terrain for the open map.
 const rand=(()=>{let s=1337;return ()=>(s=(s*16807)%2147483647)/2147483647})();
 for(let i=0;i<70;i++){
  const x=10+rand()*400,z=10+rand()*400;
  if(road.some(p=>Math.hypot(p[0]-x,p[1]-z)<22)||Math.hypot(x-BASE[0],z-BASE[1])<48)continue;
  const kind=rand();
  if(kind<.5){const t=MD.trees[Math.floor(rand()*MD.trees.length)],hh=6+rand()*5;prop(t,'Arbre',[x,z],{w:hh*.55*M,h:hh*M,d:hh*.55*M})}
  else{const r=MD.rocks[Math.floor(rand()*MD.rocks.length)],ss=2+rand()*4;prop(r,'Rocher',[x,z],{w:ss*M,h:ss*.7*M,d:ss*M})}
 }
 // Hostile garrison: guards stay idle until the player arrives on foot.
 const guards=[[BASE[0]-14,BASE[1]+4],[BASE[0]-2,BASE[1]-24],[BASE[0]+6,BASE[1]+4],[BASE[0]+24,BASE[1]-4],[BASE[0]-20,BASE[1]+10],[BASE[0]+2,BASE[1]-30]];
 for(const [i,p] of guards.entries()){
  const o=prefab3d(MD.guards[i%MD.guards.length],id());
  Object.assign(o,{name:'Garde '+(i+1),type:'mesh3d',w:60,h:115,depth3d:44,animation:'idle',animationAuto:true,team:2,stats:defaultStats(),collision3d:true,solid3d:true,collider3d:{...defaultCollider3d(),shape:'capsule'},
   ai:{...defaultAi(),behavior:i%3===2?'autonomous':'guard',relation:'hostile',faction:'hostile',detection:1500,attackRange:900,attackDamage:4,attackCooldown:1.4,speed:180,patrolRadius:420},
   combat:{...defaultCombat('firearm'),damage:4,cooldown:1.3}});
  add(at(o,p,.02));
 }

 // ---- Cameras ----------------------------------------------------------------
 // Gameplay camera: third person on the player (and their vehicle).
 add({id:I.gameplayCamera,name:'Main Camera · Gameplay',type:'object',x:road[0][0]*M,y:(road[0][1]+8)*M,w:32,h:32,depth3d:32,elevation3d:3,rotation:180,rotationX3d:12,visible:false,collision3d:false,color:'#8db4ce',
  sceneCamera3d:{...defaultSceneCamera(),mode:'thirdPerson',targetId:I.player,distance:7.5,height:2.4,fieldOfView:62,farClip:2500}});
 // Chase cinematic shots.
 camera(I.camRoadside,'CM · Bord de route',[50.5,333],1.0,{fov:40,lookAt:I.heroCar});
 const heli=camera(I.camHeli,'CM · Hélico latéral',[22,360],18,{fov:48,lookAt:I.heroCar});
 heli.splineAnimate={enabled:true,points:path(offsetPath(road.slice(0,CHASE_END+1),-24).map(p=>[p[0],p[1],16])),speed:17,loopMode:'once',alignToPath:false,bank:0,playOnAwake:false,startSignal:'chase:start',completeSignal:'',smooth:true};
 const chase=camera(I.camChase,'CM · Caméra embarquée',behind(road,10),3.2,{fov:58,lookAt:I.heroCar});
 chase.splineAnimate={enabled:true,points:path([behind(road,10),...road.slice(0,CHASE_END)].map(p=>[p[0],p[1],3.2])),speed:19,loopMode:'once',alignToPath:false,bank:0,playOnAwake:false,startSignal:'chase:start',completeSignal:'',smooth:true};
 // Arrival cinematic shots.
 const crane=camera(I.camCrane,'CM · Grue sur la base',[255,120],2.5,{fov:50,lookAt:I.heroCar});
 crane.splineAnimate={enabled:true,points:path([[255,120,2.5],[258,115,8],[262,110,14]]),speed:4,loopMode:'once',alignToPath:false,bank:0,playOnAwake:false,startSignal:'arrival:start',completeSignal:'',smooth:true};
 camera(I.camLanding,'CM · Atterrissage',[PAD[0]-14,PAD[1]+13],1.5,{fov:52,lookAt:I.transport});
 camera(I.camDoor,'CM · Portière',[WARLIKE_ONE_ARRIVAL[0]-7,WARLIKE_ONE_ARRIVAL[1]+7],1.4,{fov:38,lookAt:I.heroCar});

 // ---- Sound: Audio Sources riding on the vehicles (procedural engine loops) -----
 // Position Constraints keep each source on its vehicle; the ear is the active
 // Timeline camera during a shot, the car while driving, else the player.
 const emitter=(name,sourceId,clip,{gain=.6,range=60,doppler=true}={})=>add(Object.assign({id:id(),name:'Son · '+name,type:'object',x:0,y:0,w:28,h:28,elevation3d:0,color:'#78aebf',visible:false,collision3d:false,hierarchyGroup:'Sons',
  audioEnabled:true,audioClip:clip,audioGain:gain,audioRange:range,audioInterval:3,audioLoop:true,audioSpatial:true,...(doppler?{audioDoppler:true}:{}),
  positionConstraint:{...defaultPositionConstraint(),sourceId,maintainOffset:false}},(()=>{const src=entities.find(e=>e.id===sourceId);return src?{x:src.x+src.w/2-14,y:src.y+(src.depth3d??src.h)/2-14,elevation3d:src.elevation3d||0}:{}})()));
 emitter('Intercepteur · moteur',I.heroCar,'loop-engine',{gain:.45,range:45});
 emitter('Interceptor 1 · sirène',I.pursuerA,'loop-siren',{gain:.35,range:90});
 emitter('Blindé 2 · moteur',I.pursuerB,'loop-engine',{gain:.4,range:45});
 emitter('Interceptor 3 · sirène',I.pursuerC,'loop-siren',{gain:.35,range:90});
 emitter('Viper · rotor',I.gunship,'loop-rotor',{gain:.55,range:140});
 emitter('Atlas · rotor',I.transport,'loop-rotor',{gain:.6,range:120});
 emitter('Falcon 1 · réacteur',I.fighterA,'loop-jet',{gain:.5,range:320});
 emitter('Falcon 2 · réacteur',I.fighterB,'loop-jet',{gain:.5,range:320});
 emitter('Titan · réacteurs',I.fighterPass,'loop-jet',{gain:.65,range:260});
 add({id:id(),name:'Son · Vent sur la plaine',type:'object',x:200*M,y:220*M,w:28,h:28,elevation3d:0,color:'#78aebf',visible:false,collision3d:false,hierarchyGroup:'Sons',audioEnabled:true,audioClip:'loop-wind',audioGain:.16,audioRange:400,audioInterval:3,audioLoop:true,audioSpatial:false});

 // ---- Directors (Timelines) and their Blueprints -----------------------------
 const signalSequence=(signal,instructions)=>({enabled:true,event:'signal',signal,key:'e',radius:96,interval:2,once:true,conditions:[],instructions});
 add({id:I.directorChase,name:'Timeline · WARLIKE ONE · La poursuite',type:'object',x:road[0][0]*M,y:road[0][1]*M,w:32,h:32,depth3d:32,elevation3d:0,visible:false,collision3d:false,color:'#c7a46b',
  playableDirector:{enabled:true,playOnAwake:true,duration:12.8,speed:1,wrapMode:'hold',
   signals:'0:chase:start ; 0.6:chase:title ; 4.2:chase:radio ; 8.6:chase:viper ; 12.8:chase:end',
   cameras:'0-3.6:'+I.camRoadside+' ; 3.6-8.2:'+I.camHeli+' ; 8.2-12.8:'+I.camChase,
   activation:'',letterbox:true,lockInput:true,skippable:true,fadeIn:1.4,fadeOut:0},
  sequences:[
   signalSequence('chase:start',[{type:'enterVehicle',value:I.heroCar,speed:0}]),
   signalSequence('chase:title',[{type:'message',value:'WARLIKE ONE'}]),
   signalSequence('chase:radio',[{type:'message',value:'« Deux intercepteurs dans tes rétros, Kade. Tiens la route. »'}]),
   signalSequence('chase:viper',[{type:'message',value:'« Ici Viper. On les retient, fonce vers la base. »'}]),
   signalSequence('chase:end',[
    {type:'enterVehicle',value:I.heroCar,speed:19},
    {type:'setObjective',key:'rendezvous',value:'Rejoins la balise de la base avancée'},
    {type:'message',value:'À toi de conduire · ZQSD / WASD'}
   ])
  ]});
 add({id:I.directorArrival,name:'Timeline · WARLIKE ONE · L’arrivée',type:'object',x:BASE[0]*M,y:BASE[1]*M,w:32,h:32,depth3d:32,elevation3d:0,visible:false,collision3d:false,color:'#c7a46b',
  playableDirector:{enabled:true,playOnAwake:false,duration:10.5,speed:1,wrapMode:'hold',
   signals:'0:arrival:start ; 3.2:arrival:flyby ; 6.8:arrival:atlas ; 10.5:arrival:end',
   cameras:'0-3.4:'+I.camCrane+' ; 3.4-7.6:'+I.camLanding+' ; 7.6-10.5:'+I.camDoor,
   activation:'',letterbox:true,lockInput:true,skippable:true},
  sequences:[
   signalSequence('arrival:start',[{type:'enterVehicle',value:I.heroCar,speed:0},{type:'completeObjective',key:'rendezvous'},{type:'message',value:'Base avancée Kessler · 06:40'}]),
   signalSequence('arrival:atlas',[{type:'message',value:'« Atlas au sol. La base est à toi, Kade. »'}]),
   signalSequence('arrival:end',[
    {type:'exitVehicle'},
    {type:'setObjective',key:'base',value:'Traverse la base jusqu’à la porte WARLIKE ONE'},
    {type:'message',value:'Débarquement · F pour tirer, R pour recharger'}
   ])
  ]});
 // WARLIKE ONE gate: walking in plays a short transition, then loads the WARLIKE ONE scene.
 prop('primitive-cube','Porte WARLIKE ONE',WARLIKE_ONE_GATE,{w:4*M,h:5*M,d:.6*M,rotation:90,color:'#7a4dff',solid:false,objId:I.gate}).materialMetallic=.2;
 add({id:I.gateLight,name:'Porte WARLIKE ONE · lumière',type:'object',w:20,h:20,depth3d:20,x:(WARLIKE_ONE_GATE[0]-1.5)*M,y:WARLIKE_ONE_GATE[1]*M,elevation3d:3,visible:false,collision3d:false,color:'#a98bff',lightType:'point',lightEnabled:true,lightColor:'#a98bff',lightIntensity:3,lightRange:14});
 add({id:I.directorGate,name:'Timeline · WARLIKE ONE · La porte',type:'object',x:WARLIKE_ONE_GATE[0]*M,y:WARLIKE_ONE_GATE[1]*M,w:32,h:32,depth3d:32,elevation3d:0,visible:false,collision3d:false,color:'#c7a46b',
  playableDirector:{enabled:true,playOnAwake:false,duration:2.6,speed:1,wrapMode:'hold',signals:'0:gate:open ; 2.6:gate:enter',cameras:'',activation:'',letterbox:true,lockInput:true,skippable:false,fadeIn:0,fadeOut:1.1},
  sequences:[
   signalSequence('gate:open',[{type:'completeObjective',key:'base'},{type:'message',value:'WARLIKE ONE'}]),
   signalSequence('gate:enter',[{type:'loadScene',value:WARLIKE_ONE_SCENE_ID}])
  ]});
 add({id:I.gateTrigger,name:'Timeline Trigger · Porte',type:'object',w:32,h:32,depth3d:32,x:0,y:0,elevation3d:0,visible:false,collision3d:false,color:'#7a4dff',
  timelineTrigger:{enabled:true,directorId:I.directorGate,radius:3.5,target:'player',once:true,signal:'gate:reached'}});
 at(entities.at(-1),[WARLIKE_ONE_GATE[0]-2,WARLIKE_ONE_GATE[1]]);
 add({id:I.arrivalTrigger,name:'Timeline Trigger · Balise',type:'object',w:32,h:32,depth3d:32,x:0,y:0,elevation3d:0,visible:false,collision3d:false,color:'#ff9b3d',
  timelineTrigger:{enabled:true,directorId:I.directorArrival,radius:11,target:'vehicle',once:true,signal:'arrival:reached'}});
 at(entities.at(-1),WARLIKE_ONE_ARRIVAL);
 return {entities,nextId:Math.max(nextId,...entities.map(o=>o.id+1)),camera:{x:0,y:0,zoom:1},view:{target:[road[0][0],0,road[0][1]-20],yaw:.4,pitch:.55,radius:60}};
}
