// Showcase scenes: one click from the Create menu, playable at once, built only from parts
// the engine already ships (Kenney Nature Kit and Platformer Art Deluxe, Quaternius character,
// primitives) and from scene components: Sky with its day/night cycle, Weather, Volume
// (post-processing, fog), lights, particles, physics, character controllers, Blueprint sequences.
// Pure builders: they return scene objects and touch nothing.
//   showcaseValley3d    : a camp in a valley at the end of the afternoon, third-person walk.
//   showcasePlatformer2d: a platform run at dusk, coins to collect, a star to reach.
import {prefab3d,get3dAsset} from '../assets/catalog-3d.js';
import {getAsset} from '../assets/catalog.js';
import {defaultController,defaultStats} from './gameplay-components.js';
import {defaultPlatformerEnemy,defaultPlatformerHazard,defaultPlatformerAttack,defaultPlatformerLives} from './platformer-action.js';
import {defaultAnimatorGraph} from './animator-graph.js';
import {defaultCollider2d,defaultRigidbody2d,defaultController2d} from './physics-2d.js';
import {defaultFxEmitter} from './fx-runtime.js';
import {defaultSky,defaultWeather} from './atmosphere.js';
import {defaultVolume} from './volume.js';

// Same numbers at every creation: a scene made twice is the same scene.
const noise=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const marker=(id,name,x,y,extra={})=>({id,name,type:'object',x,y,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,solid3d:false,solid2d:false,collision2d:false,...extra});

export function showcaseValley3d(firstId=1,origin={x:0,y:0}){
 const entities=[];let id=firstId;const ox=Number(origin.x)||0,oy=Number(origin.y)||0;
 const push=o=>{entities.push(o);return o};
 // A catalog model, `size` units along its largest side, on the ground at (x, y).
 const model=(asset,name,x,y,size,extra={})=>{
  const o=prefab3d(asset,id++),a=get3dAsset(asset);if(!o||!a)throw Error('Modèle de la vitrine absent : '+asset);
  if(Array.isArray(a.normalizedSize)){const scale=size/Math.max(...a.normalizedSize);[o.w,o.h,o.depth3d]=a.normalizedSize.map(v=>Math.max(1,v*scale))}
  Object.assign(o,{name,x:ox+x-o.w/2,y:oy+y-(o.depth3d??o.h)/2,playable3d:false,collision3d:false,solid3d:false,hierarchyGroup:'Vitrine · Vallée',...extra});
  return push(o);
 };
 const kit=name=>'free-nature-kit-'+name;
 // Ground, 280 m wide: the horizon is far.
 const ground=model(kit('ground-grass'),'Prairie',0,0,5120,{collision3d:true,solid3d:true,tags:['ai-walkable'],hierarchyGroup:'Vitrine · Terrain'});
 Object.assign(ground,{w:17920,h:10,depth3d:17920,x:ox-8960,y:oy-8960,elevation3d:-10/64});
 // Hills on the horizon: half-buried spheres that the fog fades one behind the other.
 [[-3600,-4200,3400,1300,'#3f6b4a'],[600,-5200,4600,1900,'#35604a'],[4300,-3300,3200,1200,'#456f4c'],[-5300,-600,3400,1500,'#3a6548'],[5400,900,3800,1700,'#3d6849'],[-4400,4300,3600,1250,'#42704d'],[1400,5600,4400,1600,'#38634a'],[5000,4600,3000,1100,'#48724f']].forEach(([x,y,w,h,color],i)=>{
  const o=prefab3d('primitive-sphere',id++);Object.assign(o,{name:'Colline '+(i+1),x:ox+x-w/2,y:oy+y-w/2,w,h,depth3d:w,elevation3d:-h/64*.42,color,colorCustomized:true,collision3d:false,solid3d:false,castShadows:false,hierarchyGroup:'Vitrine · Horizon'});push(o)});
 // Forest: a ring of trees around the clearing, thicker towards the hills.
 const trees=['tree-pinegrounda','tree-pinedefaulta','tree-pinedefaultb','tree-oak','tree-detailed','tree-default','tree-cone','tree-fat','tree-oak-dark','tree-detailed-dark','tree-cone-dark','tree-default-dark'];
 for(let i=0;i<54;i++){
  const angle=i/54*Math.PI*2+noise(i)*.35,radius=820+noise(i+70)*1500,x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
  if(Math.hypot(x-760,y+420)<470||Math.hypot(x,y-800)<620)continue; // the lake, and the view behind the walker
  model(kit(trees[Math.floor(noise(i+140)*trees.length)]),'Arbre',x,y,250+noise(i+210)*210,{rotation:Math.round(noise(i+280)*360),hierarchyGroup:'Vitrine · Forêt'});
 }
 // Rocks, big enough to block the way.
 const rocks=['rock-largea','rock-largeb','rock-largec','rock-larged','rock-talla','rock-tallb','rock-tallc','stone-largea','stone-largeb','stone-tallc'];
 for(let i=0;i<14;i++){
  const angle=i/14*Math.PI*2+noise(i+400)*.6,radius=430+noise(i+470)*900,x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
  // Not in the lake, not in the camp, and never between the walker and the camera behind it.
  if(Math.hypot(x-760,y+420)<430||Math.hypot(x,y-700)<760||Math.hypot(x+330,y+250)<260)continue;
  model(kit(rocks[i%rocks.length]),'Rocher',x,y,90+noise(i+540)*130,{rotation:Math.round(noise(i+610)*360),collision3d:true,solid3d:true,hierarchyGroup:'Vitrine · Rochers'});
 }
 // Flowers, grass, mushrooms: no collision, they are stepped through.
 const small=['flower-purplea','flower-reda','flower-yellowa','grass-large','grass-leafslarge','mushroom-redgroup','plant-bushdetailed','plant-bushlarge','flower-yellowb','grass','mushroom-tangroup','plant-bushsmall'];
 for(let i=0;i<44;i++){
  const angle=noise(i+700)*Math.PI*2,radius=150+noise(i+770)*1050,x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
  if(Math.hypot(x-760,y+420)<400)continue;
  model(kit(small[i%small.length]),'Végétation',x,y,34+noise(i+840)*52,{rotation:Math.round(noise(i+910)*360),castShadows:false,hierarchyGroup:'Vitrine · Végétation'});
 }
 // The lake and its lilies.
 const lake=prefab3d('environment-water',id++);
 if(lake){Object.assign(lake,{name:'Lac',x:ox+760-430,y:oy-420-340,w:860,h:6,depth3d:680,elevation3d:.02,collision3d:false,solid3d:false,hierarchyGroup:'Vitrine · Lac'});push(lake)}
 for(const [x,y,size] of [[640,-500,46],[820,-330,58],[900,-520,40]])model(kit('lily-large'),'Nénuphar',x,y,size,{elevation3d:.07,castShadows:false,hierarchyGroup:'Vitrine · Lac'});
 model(kit('canoe'),'Canoë',560,-250,190,{rotation:35,elevation3d:.03,hierarchyGroup:'Vitrine · Lac'});
 // The camp: tent, fire (light and particles), logs, two crates that can be pushed.
 model(kit('tent-detailedopen'),'Tente',-420,-330,250,{rotation:215,collision3d:true,solid3d:true,hierarchyGroup:'Vitrine · Camp'});
 model(kit('campfire-stones'),'Feu de camp',-300,-170,86,{hierarchyGroup:'Vitrine · Camp',lightType:'point',lightEnabled:true,lightColor:'#ff9d47',lightIntensity:3.2,lightRange:9,
  fxEmitter:{...defaultFxEmitter(),kind:'fire',color:'#ffb65b',endColor:'#c43f2f',rate:20,scale:.75,lifetime:.75,speed:34,gravity:35,trail:true}});
 model(kit('log-stack'),'Bûches',-180,-300,110,{rotation:20,collision3d:true,solid3d:true,hierarchyGroup:'Vitrine · Camp'});
 model(kit('stump-rounddetailed'),'Souche',-190,-90,62,{collision3d:true,solid3d:true,hierarchyGroup:'Vitrine · Camp'});
 [[-90,-210],[-60,-150]].forEach(([x,y],i)=>{const o=prefab3d('primitive-cube',id++);Object.assign(o,{name:'Caisse '+(i+1),x:ox+x,y:oy+y,w:44,h:44,depth3d:44,elevation3d:.4+i*.9,color:'#9a6b3c',colorCustomized:true,collision3d:true,solid3d:true,rigidbody3d:{enabled:true,mass:1,gravityScale:1},hierarchyGroup:'Vitrine · Camp'});push(o)});
 // A stone path from the start to the camp, with three lanterns.
 for(let i=0;i<7;i++)model(kit('path-stone'),'Dalle',-40*i,450-88*i,84,{rotation:Math.round(noise(i+1000)*360),castShadows:false,hierarchyGroup:'Vitrine · Chemin'});
 [[120,330],[-130,90],[-360,-40]].forEach(([x,y],i)=>push(marker(id++,'Lanterne '+(i+1),ox+x,oy+y,{elevation3d:1.6,lightType:'point',lightEnabled:true,lightColor:'#ffd9a0',lightIntensity:1.6,lightRange:6,hierarchyGroup:'Vitrine · Chemin'})));
 // An old stone on a rise, lit from within: seen from far at night.
 model(kit('statue-obelisk'),'Obélisque',360,-1060,330,{collision3d:true,solid3d:true,hierarchyGroup:'Vitrine · Obélisque',lightType:'point',lightEnabled:true,lightColor:'#6fd6ff',lightIntensity:2.6,lightRange:10,
  fxEmitter:{...defaultFxEmitter(),kind:'energy',color:'#7fe3ff',endColor:'#ffffff',rate:9,scale:.6,lifetime:1.3,speed:26}});
 for(let i=0;i<5;i++)model(kit('statue-column'+(i%2?'damaged':'')),'Colonne',360+Math.cos(i/5*Math.PI*2)*240,-1060+Math.sin(i/5*Math.PI*2)*240,170,{collision3d:true,solid3d:true,hierarchyGroup:'Vitrine · Obélisque'});
 // The walker, seen from behind.
 const player=model('quaternius-ultimatedanimatedcharacter-bluesoldier-male','Voyageur',0,560,115,{playable3d:true,collision3d:true,controller3d:defaultController(),animatorGraph:defaultAnimatorGraph(),rotation:180,team:1,tags:['player'],
  cameraRig:{mode:'orbit',distance:7,height:.8,followSharpness:10,collision:true},hierarchyGroup:'Vitrine · Joueur',
  sequence:{enabled:true,event:'start',once:true,instructions:[{type:'message',value:'VITRINE · VALLÉE — ZQSD : marcher · Maj : courir · Espace : sauter · souris : regarder. Le soleil se couche, la nuit arrive, puis l’aube.'}]}});
 // The look of the scene: three components.
 push(marker(id++,'Ciel · jour et nuit',ox-120,oy+900,{hierarchyGroup:'Vitrine · Rendu',sky:{...defaultSky(),hour:16.2,cycle:true,dayMinutes:6}}));
 push(marker(id++,'Météo · changeante',ox,oy+900,{hierarchyGroup:'Vitrine · Rendu',weather:{...defaultWeather(),type:'clear',intensity:.7,transition:8,auto:true,autoTypes:'clear ; cloudy ; rain ; clear ; fog',autoInterval:45}}));
 push(marker(id++,'Global Volume · brume et étalonnage',ox+120,oy+900,{hierarchyGroup:'Vitrine · Rendu',volume:{...defaultVolume(),
  bloom:true,bloomThreshold:.85,bloomIntensity:.5,bloomScatter:.65,colorAdjustments:true,postExposure:.15,contrast:8,saturation:16,vignette:true,vignetteIntensity:.22,vignetteSmoothness:.4,
  fog:true,fogMode:'exponentialSquared',fogColor:'#b4c6d4',fogDensity:.0075,fogBaseHeight:0,fogHeightFalloff:.07,fogSky:.4,fogSunScatter:.6}}));
 push(marker(id++,'Box Volume · chaleur du camp',ox-620,oy-520,{w:640,h:256,depth3d:640,hierarchyGroup:'Vitrine · Rendu',volume:{...defaultVolume(),mode:'local',blendDistance:5,whiteBalance:true,temperature:28,colorAdjustments:true,saturation:10}}));
 return {entities,nextId:id,playerId:player.id};
}

export function showcasePlatformer2d(firstId=1,origin={x:0,y:0}){
 const entities=[];let id=firstId;const ox=Number(origin.x)||0,oy=Number(origin.y)||0,GROUND=560;
 const pack=name=>'free-platformer-art-deluxe-'+name;
 const sprite=(asset,name,x,y,extra={})=>{const a=getAsset(asset);if(!a)throw Error('Sprite de la vitrine absent : '+asset);const o={id:id++,name,type:'prefab',assetId:asset,x:ox+x,y:oy+y,w:a.width,h:a.height,color:'#83bdd2',animation:'idle',hp:100,hideLabelInPlay:true,collision3d:false,solid2d:false,hierarchyGroup:'Vitrine · Plateforme',...extra};entities.push(o);return o};
 const platform=(x,y,length,group='Vitrine · Parcours')=>{for(let i=0;i<length;i++)sprite(pack(length===1?'grassmid':i===0?'grassleft':i===length-1?'grassright':'grassmid'),'Plateforme',x+i*70,y,{hierarchyGroup:group,collision3d:true,solid2d:true,collider2d:defaultCollider2d()})};
 // Trees behind the run (drawn first, never in the way).
 [[60,'pine'],[430,'tree'],[900,'pine'],[1330,'tree'],[1720,'pine'],[2150,'tree'],[2500,'pine']].forEach(([x,asset],i)=>sprite(asset,'Arbre',x,GROUND-200-(i%2)*30,{w:200+(i%2)*40,h:200+(i%2)*40,spriteRenderer2d:{enabled:true,sortingOrder:-5,opacity:.9},hierarchyGroup:'Vitrine · Décor'}));
 // The ground in three stretches, and the roofs between them.
 platform(0,GROUND,11);platform(910,GROUND,9);platform(1680,GROUND,14);
 for(const [x,y,count] of [[300,GROUND-90,3],[520,GROUND-170,2],[790,GROUND-110,1],[1040,GROUND-100,3],[1260,GROUND-190,3],[1500,GROUND-250,2],[1790,GROUND-110,3],[2040,GROUND-200,3],[2330,GROUND-120,2]])platform(x,y,count,'Vitrine · Toits');
 // Decor on the ground.
 [['bush',150],['rock',255],['mushroomred',640],['plant',980],['fence',1130],['bush',1420],['rock',1900],['plant',2120],['mushroomred',2470],['fence',2560]].forEach(([asset,x])=>sprite(pack(asset),'Décor',x,GROUND-70,{hierarchyGroup:'Vitrine · Décor'}));
 // Coins: each one adds to the score and disappears.
 const coins=[[335,-150],[405,-150],[475,-150],[555,-235],[805,-175],[1075,-160],[1145,-160],[1295,-255],[1365,-255],[1535,-315],[1825,-175],[1895,-175],[2075,-265],[2145,-265],[2365,-185],[2480,-70]];
 coins.forEach(([x,y],i)=>sprite(pack('coingold'),'Pièce '+(i+1),x,GROUND+y,{w:36,h:36,hierarchyGroup:'Vitrine · Pièces',
  sequence:{enabled:true,event:'enter',radius:40,once:true,instructions:[{type:'addVariable',key:'pieces',value:1},{type:'addObjectiveProgress',key:'vitrinePieces',value:1},{type:'emitFx',value:'heal',color:'#ffe08a'},{type:'setVisibility',value:false}]}}));
 // Crates with a real body: they fall, pile up and can be pushed.
 [[700,GROUND-300],[1180,GROUND-330],[1195,GROUND-420],[1960,GROUND-260]].forEach(([x,y],i)=>sprite(pack('box'),'Caisse '+(i+1),x,y,{w:48,h:48,hierarchyGroup:'Vitrine · Physique',collision3d:true,solid2d:true,collider2d:defaultCollider2d(),rigidbody2d:{...defaultRigidbody2d(),mass:1+i*.5,restitution:.08}}));
 // Lanterns: warm lights that count at night.
 [[230,GROUND-150],[1010,GROUND-160],[1760,GROUND-170],[2420,GROUND-180]].forEach(([x,y],i)=>entities.push(marker(id++,'Lanterne '+(i+1),ox+x,oy+y,{w:24,h:24,lightType:'point',lightEnabled:true,lightColor:'#ffcf8a',lightIntensity:2.4,lightRange:9,hierarchyGroup:'Vitrine · Lumières'})));
 // A fall brings back to the start; walls close both ends.
 for(let x=-140;x<2800;x+=140)entities.push(marker(id++,'Sécurité · chute',ox+x,oy+GROUND+260,{w:140,h:70,hideLabelInPlay:true,hierarchyGroup:'Vitrine · Sécurité',sequence:{enabled:true,event:'enter',radius:90,once:false,instructions:[{type:'restoreCheckpoint'}]}}));
 for(const x of [-70,2660])entities.push(marker(id++,'Limite',ox+x,oy+GROUND-900,{w:70,h:1200,collision3d:true,solid2d:true,collision2d:true,collider2d:defaultCollider2d(),hideLabelInPlay:true,hierarchyGroup:'Vitrine · Sécurité'}));
 // The star at the end.
 const star=sprite(pack('star'),'Étoile · arrivée',2570,GROUND-150,{hideLabelInPlay:false,hierarchyGroup:'Vitrine · Arrivée',
  sequence:{enabled:true,event:'enter',radius:70,once:true,instructions:[{type:'completeObjective',key:'vitrineEtoile'},{type:'emitFx',value:'heal',color:'#fff3a8'},{type:'winGame',value:'Étoile atteinte ! Les pièces ramassées sont comptées dans l’objectif.'}]}});
 // The hero.
 const player=sprite(pack('p1-stand'),'Héros',70,GROUND-110,{hierarchyGroup:'Vitrine · Joueur',tags:['player'],solid2d:false,controller2d:{...defaultController2d(),mode:'platformer',jumpSpeed:470},rigidbody2d:defaultRigidbody2d(),collider2d:defaultCollider2d(),
  sequence:{enabled:true,event:'start',once:true,instructions:[{type:'setVariable',key:'pieces',value:0},{type:'setObjective',key:'vitrinePieces',value:'Ramasser les pièces',total:coins.length},{type:'setObjective',key:'vitrineEtoile',value:'Atteindre l’étoile au bout du parcours',total:1},{type:'setCheckpoint',targetRole:'player'},
   {type:'message',value:'VITRINE · PLATEFORME — Q/D ou flèches : courir · Espace : sauter · Maj : sprint. Le soir tombe, la pluie passe, les lanternes s’allument.'}]}});
 // The look of the scene.
 entities.push(marker(id++,'Ciel · jour et nuit',ox-300,oy+GROUND-700,{hierarchyGroup:'Vitrine · Rendu',sky:{...defaultSky(),hour:15.6,cycle:true,dayMinutes:5}}));
 entities.push(marker(id++,'Météo · changeante',ox-220,oy+GROUND-700,{hierarchyGroup:'Vitrine · Rendu',weather:{...defaultWeather(),type:'clear',intensity:.6,transition:6,auto:true,autoTypes:'clear ; rain ; cloudy ; clear',autoInterval:30}}));
 entities.push(marker(id++,'Global Volume · brume et étalonnage',ox-140,oy+GROUND-700,{hierarchyGroup:'Vitrine · Rendu',volume:{...defaultVolume(),
  bloom:true,bloomThreshold:.9,bloomIntensity:.3,bloomScatter:.5,colorAdjustments:true,contrast:8,saturation:14,vignette:true,vignetteIntensity:.22,vignetteSmoothness:.45,
  fog:true,fogMode:'exponential',fogColor:'#c3d0de',fogDensity:.022,fogBaseHeight:-(oy+GROUND+40)/64,fogHeightFalloff:.7}}));
 return {entities,nextId:id,playerId:player.id,starId:star.id,coins:coins.length};
}

// Action-platformer starter kit: the same run, now with enemies to stomp or strike, hazards,
// checkpoints, three lives and an attack. A fall costs a life instead of only bringing back.
export function actionPlatformerKit2d(firstId=1,origin={x:0,y:0}){
 const built=showcasePlatformer2d(firstId,origin),entities=built.entities,ox=Number(origin.x)||0,oy=Number(origin.y)||0,GROUND=560;let id=built.nextId;
 const pack=name=>'free-platformer-art-deluxe-'+name;
 const add=(asset,name,x,top,extra={})=>{const a=getAsset(asset);if(!a)throw Error('Sprite du kit absent : '+asset);const o={id:id++,name,type:'prefab',assetId:asset,x:ox+x,y:oy+top-a.height,w:a.width,h:a.height,color:'#83bdd2',animation:'idle',behavior:'none',hp:100,hideLabelInPlay:true,collision3d:false,solid2d:false,hierarchyGroup:'Kit plateforme · Ennemis',...extra};entities.push(o);return o};
 for(const o of entities)if(typeof o.hierarchyGroup==='string')o.hierarchyGroup=o.hierarchyGroup.replace('Vitrine ·','Kit plateforme ·');
 const hero=entities.find(o=>o.id===built.playerId);
 Object.assign(hero,{name:'Héros',stats:{...defaultStats(),health:100,maxHealth:100},platformerLives:defaultPlatformerLives(),platformerAttack:defaultPlatformerAttack()});
 hero.sequence.instructions.find(i=>i.type==='message').value='ACTION-PLATEFORME — Q/D ou flèches : courir · Espace : sauter · F : frapper · saute sur la tête des ennemis. Trois vies ; les gemmes bleues sont des points de reprise.';
 // A fall costs a life (the lives bring back to the last checkpoint).
 for(const o of entities)if(o.name==='Sécurité · chute'){delete o.sequence;o.name='Vide · une vie';o.platformerHazard={...defaultPlatformerHazard(),instantKill:true}}
 // Walkers, a slow armoured one, flyers. Ground patrols stay where the hero can stand
 // (some roofs are low steps: only a slime would fit under them).
 add(pack('slimewalk1'),'Slime',680,GROUND,{platformerEnemy:{...defaultPlatformerEnemy(),patrol:45}});
 add(pack('slimewalk1'),'Slime',1380,GROUND,{platformerEnemy:{...defaultPlatformerEnemy(),patrol:100,speed:85}});
 add(pack('slimewalk1'),'Slime des toits',1110,GROUND-100,{platformerEnemy:defaultPlatformerEnemy()});
 add(pack('snailwalk1'),'Escargot blindé',2140,GROUND,{platformerEnemy:{...defaultPlatformerEnemy(),speed:38,patrol:80,health:2,score:250}});
 add(pack('flyfly1'),'Mouche',840,GROUND-190,{platformerEnemy:{...defaultPlatformerEnemy(),flying:true,patrol:110,speed:90,score:150}});
 add(pack('flyfly1'),'Mouche',1640,GROUND-260,{platformerEnemy:{...defaultPlatformerEnemy(),flying:true,patrol:90,speed:110,score:150}});
 // Cactus: hurts, cannot be killed.
 for(const x of [1010,2275])add(pack('cactus'),'Cactus',x,GROUND,{hierarchyGroup:'Kit plateforme · Pièges',platformerHazard:defaultPlatformerHazard()});
 // Checkpoints.
 for(const [i,x] of [960,1730].entries())add(pack('gemblue'),'Point de reprise '+(i+1),x,GROUND-14,{w:26,h:32,hideLabelInPlay:false,hierarchyGroup:'Kit plateforme · Points de reprise',
  sequence:{enabled:true,event:'enter',radius:60,once:true,instructions:[{type:'setCheckpoint',targetRole:'player'},{type:'emitFx',value:'heal',color:'#9fd0ff'},{type:'message',value:'Point de reprise atteint.'}]}});
 return {...built,entities,nextId:id,enemies:entities.filter(o=>o.platformerEnemy).length};
}
