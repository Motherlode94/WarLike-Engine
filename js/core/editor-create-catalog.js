// WarLike Editor: native scene creation commands (never run in exported games).
// All scene objects use the existing serialized entity format and Undo/Redo.
import {state,notify} from './state.js';
import {record} from './history.js';
import {unityDuplicateName} from './scene-graph-v2.js';
import {workspace} from './workspaces.js';
import {prefab3d} from '../assets/catalog-3d.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from './ui-canvas-layout.js';
import {defaultUiToggle,defaultUiSlider,defaultUiDropdown,defaultUiInputField,defaultUiScrollRect,defaultUiScrollbar,defaultEventSystem} from './ui-layout-components.js';
import {defaultSceneCamera} from './scene-camera-3d.js';
import {defaultSceneCamera2d} from './scene-camera-2d.js';
import {defaultTilemap2d} from './tilemap-2d.js';
import {defaultTextMesh} from './text-mesh.js';
import {defaultRtsHeadquarters,defaultRtsProduction,defaultRtsDepot,defaultRtsResource,defaultRtsHarvester,defaultRtsCommander,defaultRtsMinimap} from './rts-economy.js';
import {defaultTacticalUnit} from './rts-orders.js';
import {defaultRtsBuildable,defaultRtsBuilder} from './rts-build.js';
import {defaultRtsTech} from './rts-tech.js';
import {defaultRtsCamera} from './rts-camera.js';
import {defaultVolume} from './volume.js';
import {showcaseValley3d,showcasePlatformer2d,actionPlatformerKit2d} from './showcase-kits.js';
import {defaultPlatformerEnemy,defaultPlatformerHazard} from './platformer-action.js';
import {defaultBattleRoyaleZone,defaultBattleRoyaleCombatant} from './battle-royale.js';
import {defaultSimStock,defaultSimMachine,defaultSimMarket} from './simulation-factory.js';
import {getAsset} from '../assets/catalog.js';
import {defaultSky,defaultWeather} from './atmosphere.js';import {lighting} from './lighting.js';
import {defaultFpsWeapon,defaultFpsLoadout,defaultFpsGrenades,defaultFpsPickup,defaultFpsWaveSpawner} from './fps-extension.js';
import {defaultController,defaultStats,defaultAi,findPlayerActor} from './gameplay-components.js';
import {activeSceneCamera} from './scene-camera-3d.js';
import {defaultCombat} from './combat-runtime.js';
import {defaultSpriteAnimation2d} from './sprite-animation-2d.js';
import {defaultCollider2d,defaultRigidbody2d,defaultController2d} from './physics-2d.js';

export const sceneCreateItems=[
 {group:'Essentiels',items:[['empty','GameObject vide'],['text-mesh','Text Mesh · texte dans le monde'],['character','Personnage'],['main-camera','Main Camera'],['camera','Rig de caméra (pour joueur)']]},
 {group:'Objets 2D',items:[['camera-2d','Main Camera 2D'],['sprite-2d','Sprite / Rectangle'],['platform-2d','Plateforme solide'],['trigger-2d','Zone Trigger 2D'],['physics-2d','Corps physique 2D'],['tilemap-2d','Tilemap 2D']]},
 {group:'Objets 3D',items:[['cube','Cube'],['sphere','Sphère'],['capsule','Capsule'],['cylinder','Cylindre'],['cone','Cône'],['plane','Plan / Sol'],['quad','Quad'],['ramp','Rampe']]},
 {group:'Éclairage et audio',items:[['directional-light','Directional Light'],['point-light','Point Light'],['spot-light','Spot Light'],['audio-source','Audio Source']]},
 {group:'Rendu de la scène · volumes, ciel, météo',items:[['global-volume','Global Volume'],['box-volume','Box Volume'],['sky','Ciel · soleil, lune, étoiles'],['weather','Météo']]},
 {group:'Interface du jeu (uGUI)',items:[['canvas','Canvas'],['ui-panel','Panel'],['ui-text','Text'],['ui-image','Image'],['ui-button','Button'],['ui-toggle','Toggle'],['ui-slider','Slider'],['ui-dropdown','Dropdown'],['ui-input-field','Input Field'],['ui-scroll-view','Scroll View'],['ui-scrollbar','Scrollbar'],['ui-raw-image','Raw Image'],['event-system','Event System']]},
 {group:'Physique',items:[['rigidbody-cube','Cube + Rigidbody'],['trigger','Zone Trigger']]},
 {group:'Vitrines jouables · tout le moteur en une scène',items:[['showcase-3d','Vitrine 3D · Vallée (ciel jour / nuit, météo, brume, camp, personnage)'],['showcase-2d','Vitrine 2D · Plateforme (héros, pièces, pluie, lanternes)']]},
 {group:'Action-Plateforme · extension (2D)',items:[['platformer-kit','Kit de départ Action-Plateforme (héros, ennemis, pièges, vies, pièces)'],['platformer-enemy','Ennemi qui marche'],['platformer-flyer','Ennemi qui vole'],['platformer-hazard','Piège (cactus)']]},
 {group:'Battle Royale · extension (3D)',items:[['royale-kit','Kit de départ Battle Royale (zone qui rétrécit, 7 adversaires, butin)'],['royale-zone','Zone du match'],['royale-bot','Combattant (seul contre tous)'],['royale-post','Balise de zone']]},
 {group:'Simulation · extension',items:[['sim-kit','Kit de départ Simulation (mine, fonderie, atelier, vente, objectif)'],['sim-machine','Machine'],['sim-stock','Entrepôt'],['sim-market','Comptoir de vente']]},
 {group:'RTS · extension',items:[['rts-kit','Kit de départ RTS (bases, ouvriers, production, adversaire)'],['rts-hq','Quartier général'],['rts-barracks','Caserne (production)'],['rts-depot','Dépôt'],['rts-resource','Gisement de ressource'],['rts-worker','Ouvrier (récolte et construit)'],['rts-soldier','Soldat (unité tactique)'],['rts-commander','Commandant adverse'],['rts-minimap','Minicarte'],['rts-camera','Caméra de commandement'],['rts-model-barracks','Modèle constructible · Caserne'],['rts-model-depot','Modèle constructible · Dépôt'],['rts-tech','Technologie']]},
 {group:'FPS · extension (3D)',items:[['fps-kit','Kit de départ FPS (arène, joueur armé, vagues d’ennemis, ramassages)'],['fps-player','Joueur FPS (vue première personne, arme, arsenal)'],['fps-enemy','Ennemi · assaillant (corps à corps)'],['fps-shooter','Ennemi · tireur (à distance)'],['fps-waves','Vagues d’ennemis'],['fps-pickup-ammo','Ramassage · munitions'],['fps-pickup-health','Ramassage · soin'],['fps-pickup-weapon','Ramassage · arme'],['fps-pickup-grenade','Ramassage · grenades']]},
 {group:'Outils',items:[['blueprint','Ouvrir WarNode / Blueprint']]}
];
// Default names for new objects, as Unity names them (existing objects untouched).
const displayNames={plane:'Plane',cube:'Cube',sphere:'Sphere',capsule:'Capsule',quad:'Quad','ui-image':'Image',cylinder:'Cylinder',cone:'Cone',ramp:'Ramp','ui-panel':'Panel','ui-text':'Text','ui-button':'Button','ui-toggle':'Toggle','ui-slider':'Slider','ui-dropdown':'Dropdown','ui-input-field':'InputField','ui-scroll-view':'Scroll View','ui-scrollbar':'Scrollbar','ui-raw-image':'RawImage',trigger:'Trigger'};
// uGUI controls created from GameObject > UI: one existing control component on a UI element.
const uiControls={'ui-toggle':['uiToggle',defaultUiToggle,160,28],'ui-slider':['uiSlider',defaultUiSlider,160,24],'ui-dropdown':['uiDropdown',defaultUiDropdown,160,32],'ui-input-field':['uiInputField',defaultUiInputField,160,32],'ui-scroll-view':['uiScrollRect',defaultUiScrollRect,220,220],'ui-scrollbar':['uiScrollbar',defaultUiScrollbar,160,20]};
export const uiControlCreateKinds=Object.freeze(Object.keys(uiControls));
const primitiveIds={cube:'primitive-cube',sphere:'primitive-sphere',capsule:'primitive-capsule',quad:'primitive-quad',cylinder:'primitive-cylinder',cone:'primitive-cone',plane:'primitive-platform',ramp:'primitive-ramp'};
// Unity creates new GameObjects at the Scene view pivot. The editor UI
// registers how to read it (3D orbit target or 2D view centre); without a
// provider (tests, exported games) the historical positions are kept.
let creationPivot=null;
export function setCreationPivot(provider){creationPivot=typeof provider==='function'?provider:null}
const pivotKinds=new Set(['fps-enemy','fps-shooter','fps-waves','fps-pickup-ammo','fps-pickup-health','fps-pickup-weapon','fps-pickup-grenade','rts-hq','rts-barracks','rts-depot','rts-resource','rts-worker','rts-soldier','rts-commander','rts-minimap','rts-camera','rts-model-barracks','rts-model-depot','rts-tech','box-volume','text-mesh','plane','empty','character','cube','sphere','capsule','quad','cylinder','cone','ramp','rigidbody-cube','trigger','point-light','spot-light','directional-light','audio-source','sprite-2d','platform-2d','trigger-2d','physics-2d','canvas','camera']);
export function placeAtCreationPivot(o){
 let p=null;try{p=creationPivot?.()}catch{p=null}
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!o)return false;
 const depth=workspace.mode==='3d'?(o.depth3d||o.h||0):(o.h||0);
 o.x=Math.round(p.x-(o.w||0)/2);o.y=Math.round(p.y-depth/2);return true;
}
// RTS extension objects. One description per kind: size, colour, health, components.
const rtsKinds={
 'rts-hq':{name:'Quartier général',size:[160,128,160],color:'#3b82f6',health:600,primitive:'primitive-cube',components:()=>({rtsHeadquarters:defaultRtsHeadquarters()})},
 'rts-barracks':{name:'Caserne',size:[128,96,128],color:'#6366f1',health:400,primitive:'primitive-cube',components:()=>({rtsProduction:defaultRtsProduction()})},
 'rts-depot':{name:'Dépôt',size:[96,64,96],color:'#0ea5e9',health:250,primitive:'primitive-cube',components:()=>({rtsDepot:defaultRtsDepot()})},
 'rts-resource':{name:'Gisement',size:[72,48,72],color:'#f2c94c',health:0,primitive:'primitive-sphere',components:()=>({rtsResource:defaultRtsResource()})},
 'rts-worker':{name:'Ouvrier',size:[40,64,40],color:'#86efac',health:40,unit:true,components:()=>({rtsHarvester:defaultRtsHarvester(),rtsBuilder:defaultRtsBuilder()})},
 'rts-soldier':{name:'Soldat',size:[48,80,48],color:'#22c55e',health:80,unit:true,components:()=>({tacticalUnit:defaultTacticalUnit()})},
 'rts-commander':{name:'Commandant adverse',size:[32,32,32],color:'#ef4444',health:0,marker:true,components:()=>({rtsCommander:defaultRtsCommander()})},
 'rts-minimap':{name:'Minicarte',size:[32,32,32],color:'#94a3b8',health:0,marker:true,components:()=>({rtsMinimap:defaultRtsMinimap()})},
 'rts-camera':{name:'Caméra RTS',size:[32,32,32],color:'#94a3b8',health:0,marker:true,components:()=>({rtsCamera:defaultRtsCamera()})},
 'rts-tech':{name:'Technologie',size:[32,32,32],color:'#7dd3fc',health:0,marker:true,components:()=>({rtsTech:defaultRtsTech()})},
 // Models the builders copy in game: inactive, so they neither stand in the scene nor count as buildings.
 'rts-model-barracks':{name:'Modèle · Caserne',size:[128,96,128],color:'#6366f1',health:400,primitive:'primitive-cube',model:true,components:()=>({rtsProduction:defaultRtsProduction(),rtsBuildable:{...defaultRtsBuildable(),label:'Caserne',cost:120,buildTime:12}})},
 'rts-model-depot':{name:'Modèle · Dépôt',size:[96,64,96],color:'#0ea5e9',health:250,primitive:'primitive-cube',model:true,components:()=>({rtsDepot:defaultRtsDepot(),rtsBuildable:{...defaultRtsBuildable(),label:'Dépôt',cost:60,buildTime:8}})}
};
function rtsObject(kind,id,x,y,{team='player',color=null}={}){
 const spec=rtsKinds[kind];if(!spec)return null;
 const [w,h,d]=spec.size,three=workspace.mode==='3d',base=three&&spec.primitive&&!spec.unit?prefab3d(spec.primitive,id,x,y):null;
 // Units are characters: they do not block each other's line of fire, unlike scenery.
 const o=base||(spec.unit?{id,type:'character',x,y,elevation3d:0,visible:true,skin:'scout',animation:'idle'}:{id,type:'object',x,y,elevation3d:0,visible:true});
 Object.assign(o,{name:spec.name+' '+id,w,h:three?h:d,depth3d:d,color:color||spec.color,colorCustomized:true,team,...spec.components()});
 if(spec.marker)Object.assign(o,{visible:false,collision3d:false,solid3d:false,solid2d:false});
 else if(spec.unit)Object.assign(o,{collision3d:true,solid3d:false,solid2d:false});
 else Object.assign(o,{collision3d:true,solid3d:true,solid2d:true});
 if(!three&&!spec.marker&&!spec.unit)o.collider2d={...defaultCollider2d()};
 if(spec.health>0)o.stats={maxHealth:spec.health,health:spec.health,maxStamina:100,stamina:100,staminaRegen:14};
 if(team!=='player')o.tags=[...(o.tags||[]),'enemy'];
 if(spec.model)o.enabled=false;
 return o;
}
// Shows the whole battlefield after the kit is added: in 2D the Scene camera is
// zoomed out to fit it (the game uses that camera when there is no player to
// follow); in 3D the view is framed on the new objects. View state only.
function frameRtsKit(made){
 const doc=globalThis.document;if(!doc?.getElementById||!made.length)return;
 if(workspace.mode==='3d'){for(const wait of [50,600])globalThis.setTimeout?.(()=>doc.getElementById('view3dFocus')?.click(),wait);return}
 const canvas=doc.getElementById('canvas'),width=canvas?.clientWidth,height=canvas?.clientHeight;if(!(width>0)||!(height>0))return;
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const o of made){x0=Math.min(x0,o.x);y0=Math.min(y0,o.y);x1=Math.max(x1,o.x+(o.w||0));y1=Math.max(y1,o.y+(o.h||0))}
 const zoom=Math.max(.04,Math.min(1,(width-120)/(x1-x0),(height-160)/(y1-y0)));
 state.camera={x:Math.round(width/2-(x0+x1)/2*zoom),y:Math.round(height/2-(y0+y1)/2*zoom),zoom:Math.round(zoom*1000)/1000};notify();
}
// A small playable RTS in the open scene: two bases facing each other, workers who
// harvest and build, a gisement each, unit and building models (inactive), three
// technologies, a command camera, a minimap and an opponent. Existing objects
// are left untouched; everything is added and selected, in one undo step.
export function createRtsKit(){
 if(state.playing)return false;
 const made=[],origin={x:960,y:640};placeAtCreationPivot(origin);
 const add=(kind,dx,dy,options)=>{const o=rtsObject(kind,state.nextId++,origin.x+dx,origin.y+dy,options);state.entities.push(o);made.push(o);return o};
 // 3D: a ground under the two bases, unless the scene already has one (large object or terrain).
 if(workspace.mode==='3d'&&!state.entities.some(o=>o.terrainHeightfield||o.enabled!==false&&Number(o.w)>=1200&&Number(o.depth3d??o.h)>=800)){
  const ground=prefab3d('primitive-platform',state.nextId++,origin.x-1200,origin.y-760);
  if(ground){Object.assign(ground,{name:'Sol RTS '+ground.id,w:2400,h:16,depth3d:1520,elevation3d:-.25,color:'#5b7a55',colorCustomized:true,collision3d:true,solid3d:true});state.entities.push(ground);made.push(ground)}
 }
 const red={team:'enemy',color:'#ef4444'};
 // Player base (left): headquarters, barracks, gisement, two workers who harvest and build, three soldiers.
 add('rts-hq',-720,0);const barracks=add('rts-barracks',-720,260);add('rts-resource',-420,-260).rtsResource.amount=1500;add('rts-worker',-560,-60);add('rts-worker',-520,-20);
 const soldier=add('rts-soldier',-900,420);Object.assign(soldier,{name:'Modèle · Soldat',enabled:false});
 Object.assign(barracks.rtsProduction,{unitSourceId:soldier.id,unitName:'Soldat',rallyX:220,rallyY:0});
 for(const [dx,dy] of [[-500,220],[-460,280],[-500,340]])add('rts-soldier',dx,dy);
 // What the workers can build, and the technologies researched at the headquarters.
 const barracksModel=add('rts-model-barracks',-1080,420);Object.assign(barracksModel.rtsProduction,{unitSourceId:soldier.id,unitName:'Soldat',rallyX:220,rallyY:0});
 add('rts-model-depot',-1090,250);
 const tech=(name,dx,dy,values,options)=>{const o=add('rts-tech',dx,dy,options);o.name='Technologie · '+name+' '+o.id;Object.assign(o.rtsTech,{name,...values});return o};
 tech('Armes I',-860,-420,{cost:100,researchTime:15,effect:'damage',amount:25});
 tech('Blindage I',-800,-420,{cost:100,researchTime:15,effect:'health',amount:30});
 tech('Armes II',-740,-420,{cost:200,researchTime:25,effect:'damage',amount:25,requires:'Armes I'});
 // Enemy base (right): it starts poorer and attacks later, so the first minutes are for building up.
 const enemyHq=add('rts-hq',720,0,red);enemyHq.rtsHeadquarters.startResources='gold:100';
 const enemyBarracks=add('rts-barracks',720,260,red);add('rts-resource',420,-260).rtsResource.amount=1500;for(const [dx,dy] of [[560,-60],[520,-20]])add('rts-worker',dx,dy,{...red,color:'#fca5a5'});
 const enemySoldier=add('rts-soldier',900,420,red);Object.assign(enemySoldier,{name:'Modèle · Soldat adverse',enabled:false});
 Object.assign(enemyBarracks.rtsProduction,{unitSourceId:enemySoldier.id,unitName:'Soldat adverse',rallyX:-220,rallyY:0});
 add('rts-soldier',500,220,red);
 tech('Armes I',760,-420,{cost:150,researchTime:20,effect:'damage',amount:25},red);
 const commander=add('rts-commander',720,-200,red);Object.assign(commander.rtsCommander,{firstAttack:90,attackInterval:45,waveSize:2,research:true});
 add('rts-minimap',0,-420);const camera=add('rts-camera',0,-480);Object.assign(camera.rtsCamera,{zoom:.75,distance:26});
 state.selected=made.map(o=>o.id);record('Créer le kit de départ RTS');notify();
 frameRtsKit(made);
 return made;
}
// ---- FPS extension (3D) -------------------------------------------------------------
export const fpsCreateKinds=Object.freeze(['fps-kit','fps-player','fps-enemy','fps-shooter','fps-waves','fps-pickup-ammo','fps-pickup-health','fps-pickup-weapon','fps-pickup-grenade']);
const fpsPickups={
 'fps-pickup-ammo':{name:'Munitions',primitive:'primitive-cube',size:[30,30,30],color:'#f2c94c',pickup:{kind:'ammo',respawn:20}},
 'fps-pickup-health':{name:'Soin',primitive:'primitive-sphere',size:[34,34,34],color:'#4ade80',pickup:{kind:'health',amount:50,respawn:30,sound:'heal'}},
 'fps-pickup-weapon':{name:'Arme à ramasser',primitive:'primitive-cylinder',size:[26,46,26],color:'#a78bfa',pickup:{kind:'weapon',weapon:'smg'}},
 'fps-pickup-grenade':{name:'Grenades',primitive:'primitive-sphere',size:[26,26,26],color:'#5d7a3a',pickup:{kind:'grenade',amount:2,respawn:25}}
};
function fpsObject(kind,id,x,y){
 const body={id,x,y,elevation3d:0,visible:true,colorCustomized:true};
 // Characters do not block each other's line of fire, unlike scenery.
 // Sizes: the player's eyes (90 % of its height) are level with the chest of an
 // enemy, so a shot fired straight ahead lands instead of passing over its head.
 if(kind==='fps-player')return {...body,type:'character',name:'Joueur FPS '+id,w:36,h:104,depth3d:36,rotation:180,skin:'scout',animation:'idle',color:'#41cdb5',collision3d:true,solid3d:false,playable3d:true,team:1,
  controller3d:{...defaultController()},cameraRig:{mode:'firstPerson',collision:true},stats:defaultStats(),fpsWeapon:{...defaultFpsWeapon(),sounds:true,viewmodel:true},fpsLoadout:defaultFpsLoadout(),fpsGrenades:defaultFpsGrenades()};
 if(kind==='fps-enemy')return {...body,type:'character',name:'Assaillant '+id,w:44,h:116,depth3d:44,skin:'scout',animation:'idle',color:'#ef4444',collision3d:true,solid3d:false,team:2,tags:['enemy'],
  stats:{...defaultStats(),maxHealth:60,health:60},ai:{...defaultAi(),speed:150,detection:2600,attackRange:72,attackDamage:8,attackCooldown:1.1,patrolRadius:0}};
 // Keeps its distance and fires (existing Combat component, firearm mode, driven by the AI).
 if(kind==='fps-shooter')return {...body,type:'character',name:'Tireur '+id,w:44,h:116,depth3d:44,skin:'scout',animation:'idle',color:'#f97316',collision3d:true,solid3d:false,team:2,tags:['enemy'],
  stats:{...defaultStats(),maxHealth:50,health:50},ai:{...defaultAi(),speed:110,detection:2600,patrolRadius:0,requireLineOfSight:true},
  combat:{...defaultCombat('firearm'),inputEnabled:false,damage:6,range:1000,cooldown:1.1,magazineSize:8,initialAmmo:8,initialReserve:400,reloadDuration:2}};
 if(kind==='fps-waves')return {...body,type:'object',name:'Vagues d’ennemis '+id,w:32,h:32,depth3d:32,visible:false,collision3d:false,solid3d:false,color:'#f97316',fpsWaveSpawner:defaultFpsWaveSpawner()};
 const spec=fpsPickups[kind];if(!spec)return null;
 const o=prefab3d(spec.primitive,id,x,y)||{...body,type:'object'},[w,h,d]=spec.size;
 // Floats above the ground and lets the player walk through it.
 Object.assign(o,{name:spec.name+' '+id,w,h,depth3d:d,elevation3d:.45,color:spec.color,colorCustomized:true,collision3d:false,solid3d:false,fpsPickup:{...defaultFpsPickup(),...spec.pickup}});
 delete o.collider3d;return o;
}
const editorLog=(message,level='info')=>{try{globalThis.document?.dispatchEvent(new CustomEvent('warlike:script-log',{detail:{message,level}}))}catch{}};
// The player of the scene becomes an FPS player: first-person camera rig, weapon and
// arsenal are added when missing; what is already there is kept as it is.
function equipFpsPlayer(player){
 const changes=[];
 if(player.cameraRig?.mode!=='firstPerson'){player.cameraRig={collision:true,...player.cameraRig,mode:'firstPerson'};changes.push('caméra en première personne')}
 if(!player.fpsWeapon){player.fpsWeapon={...defaultFpsWeapon(),sounds:true,viewmodel:true};changes.push('arme')}
 if(!player.fpsLoadout){player.fpsLoadout=defaultFpsLoadout();changes.push('arsenal')}
 if(!player.fpsGrenades){player.fpsGrenades=defaultFpsGrenades();changes.push('grenades')}
 if(!player.stats){player.stats=defaultStats();changes.push('santé')}
 return changes;
}
const fpsPlayerOf=()=>findPlayerActor(state.entities,{mode:'3d'});
function warnFpsCamera(){
 const camera=activeSceneCamera(state.entities);
 if(camera&&camera.sceneCamera3d?.mode!=='firstPerson')editorLog('Extension FPS : la caméra de scène « '+(camera.name||camera.id)+' » est active et n’est pas en « First Person ». Les armes FPS ne tirent qu’en vue première personne : passe cette caméra en First Person ou désactive-la.','warn');
}
// « Joueur FPS »: creates one, or equips the player the scene already has.
export function createFpsPlayer(){
 if(state.playing||workspace.mode!=='3d')return false;
 const existing=fpsPlayerOf();
 if(existing){
  const changes=equipFpsPlayer(existing);state.selected=[existing.id];
  if(changes.length){record('Équiper le joueur en FPS');editorLog('Extension FPS : « '+(existing.name||existing.id)+' » reçoit : '+changes.join(', ')+'. Ctrl+Z pour annuler.')}
  notify();warnFpsCamera();return true;
 }
 const o=fpsObject('fps-player',state.nextId++,0,0);placeAtCreationPivot(o);
 const taken=new Set(state.entities.map(e=>e.name));o.name=taken.has('Joueur FPS')?unityDuplicateName('Joueur FPS',taken):'Joueur FPS';
 state.entities.push(o);state.selected=[o.id];record('Créer '+o.name);notify();warnFpsCamera();return true;
}
// A small playable FPS in the open 3D scene: a walled arena with cover, an armed
// first-person player with grenades, two enemy models (inactive) copied wave
// after wave, and pickups. Everything is added and selected, in one undo step. The scene's own
// player, when there is one, is equipped instead of being duplicated.
export function createFpsKit(){
 if(state.playing||workspace.mode!=='3d')return false;
 const made=[],origin={x:0,y:0};placeAtCreationPivot(origin);
 const push=o=>{state.entities.push(o);made.push(o);return o};
 const add=(kind,dx,dy)=>push(fpsObject(kind,state.nextId++,origin.x+dx,origin.y+dy));
 const block=(name,dx,dy,w,h,d,color,extra={})=>{const o=prefab3d('primitive-cube',state.nextId++,origin.x+dx,origin.y+dy);if(!o)return null;Object.assign(o,{name:name+' '+o.id,w,h,depth3d:d,color,colorCustomized:true,collision3d:true,solid3d:true,...extra});return push(o)};
 // Ground and walls, unless the scene already has a large ground or a terrain.
 if(!state.entities.some(o=>o.terrainHeightfield||o.enabled!==false&&Number(o.w)>=1200&&Number(o.depth3d??o.h)>=800)){
  block('Sol FPS',-1280,-1280,2560,16,2560,'#56615a',{elevation3d:-.25,tags:['ai-walkable']});
  for(const [dx,dy,w,d] of [[-1280,-1296,2560,16],[-1280,1280,2560,16],[-1296,-1280,16,2560],[1280,-1280,16,2560]])block('Mur d’arène',dx,dy,w,176,d,'#3f4a54');
 }
 for(const [dx,dy,w,d] of [[-420,120,160,64],[260,120,160,64],[-80,-260,160,64],[-620,-520,64,160],[560,-520,64,160]])block('Abri',dx,dy,w,84,d,'#8b6f4e');
 const existing=fpsPlayerOf();let changes=[];
 if(existing)changes=equipFpsPlayer(existing);else add('fps-player',-18,860);
 const model=add('fps-enemy',1100,-1100);Object.assign(model,{name:'Modèle · Assaillant',enabled:false});
 const shooter=add('fps-shooter',1020,-1100);Object.assign(shooter,{name:'Modèle · Tireur',enabled:false});
 // Assailants only in the first wave; from the second, one enemy out of three is a shooter.
 const waves=add('fps-waves',-16,-700);Object.assign(waves.fpsWaveSpawner,{enemyId:model.id,extraEnemyIds:String(shooter.id),extraFromWave:2,spawnRadius:6});
 add('fps-pickup-ammo',-640,380);add('fps-pickup-ammo',610,380);add('fps-pickup-health',-17,-20);add('fps-pickup-weapon',-13,420);add('fps-pickup-grenade',-13,-480);
 state.selected=made.map(o=>o.id);record('Créer le kit de départ FPS');notify();
 if(existing&&changes.length)editorLog('Kit FPS : le joueur de la scène « '+(existing.name||existing.id)+' » reçoit : '+changes.join(', ')+'. Ctrl+Z annule tout le kit.');
 warnFpsCamera();
 const doc=globalThis.document;if(doc?.getElementById)for(const wait of [50,600])globalThis.setTimeout?.(()=>doc.getElementById('view3dFocus')?.click(),wait);
 return made;
}
// Showcase scenes: everything the engine draws and simulates, playable at once.
export const showcaseCreateKinds=Object.freeze(['showcase-3d','showcase-2d']);
export function createShowcase(kind){
 const three=kind==='showcase-3d';if(state.playing||!showcaseCreateKinds.includes(kind)||workspace.mode!==(three?'3d':'2d'))return false;
 const origin={x:0,y:0};placeAtCreationPivot(origin);
 // 2D: the run starts at the left of the view, its ground a little under the middle.
 const built=three?showcaseValley3d(state.nextId,origin):showcasePlatformer2d(state.nextId,{x:origin.x-360,y:origin.y-420});
 state.entities.push(...built.entities);state.nextId=built.nextId;state.selected=[built.playerId];
 record(three?'Créer la vitrine 3D · Vallée':'Créer la vitrine 2D · Plateforme');notify();
 editorLog((three?'Vitrine 3D · Vallée':'Vitrine 2D · Plateforme')+' : '+built.entities.length+' objets. Appuie sur Tester. Ctrl+Z retire toute la vitrine.');
 const doc=globalThis.document;if(three&&doc?.getElementById)for(const wait of [50,600])globalThis.setTimeout?.(()=>doc.getElementById('view3dFocus')?.click(),wait);
 return built.entities;
}
// Simulation extension: a workshop, in 2D and in 3D.
export const simCreateKinds=Object.freeze(['sim-kit','sim-machine','sim-stock','sim-market']);
const simObject=(id,name,x,y,color,extra={})=>{
 if(workspace.mode==='3d'){const o=prefab3d('primitive-cube',id,x,y)||{id,type:'object',x,y};return Object.assign(o,{name,w:128,h:110,depth3d:128,elevation3d:0,color,colorCustomized:true,collision3d:true,solid3d:true,...extra})}
 return {id,name,type:'object',x,y,w:150,h:110,depth3d:110,elevation3d:0,color,visible:true,collision3d:false,solid2d:false,hideLabelInPlay:false,...extra};
};
export function createSimObject(kind){
 if(state.playing||!['sim-machine','sim-stock','sim-market'].includes(kind))return false;
 const id=state.nextId++,o=kind==='sim-stock'?simObject(id,'Entrepôt '+id,0,0,'#8a6f4a',{simStock:defaultSimStock()}):kind==='sim-market'?simObject(id,'Comptoir de vente '+id,0,0,'#c59b3a',{simMarket:defaultSimMarket()}):simObject(id,'Machine '+id,0,0,'#4f9d73',{simMachine:defaultSimMachine()});
 placeAtCreationPivot(o);state.entities.push(o);state.selected=[o.id];record('Créer '+o.name);notify();return true;
}
export function createSimKit(){
 if(state.playing)return false;
 const made=[],origin={x:0,y:0},three=workspace.mode==='3d';placeAtCreationPivot(origin);
 const push=o=>{state.entities.push(o);made.push(o);return o},at=(dx,dy)=>[origin.x+dx-(three?64:60),origin.y+dy-(three?64:45)];
 // The whole workshop fits in the view of a 2D game, under the panel of the machines.
 const station=(name,dx,dy,color,extra)=>{const o=push(simObject(state.nextId++,name,...at(dx,dy),color,three?extra:{...extra,w:120,h:90}));
  // Its name, readable in the game.
  const label={id:state.nextId++,name:'Étiquette · '+name,type:'object',x:o.x+(o.w-32)/2,y:three?o.y+(o.depth3d-32)/2:o.y-46,w:32,h:32,depth3d:32,elevation3d:three?2.3:0,color:'#e6eef8',visible:true,collision3d:false,solid3d:false,solid2d:false,hideLabelInPlay:true,textMesh:{...defaultTextMesh(),text:name,characterSize:three?26:15}};
  if(!three)label.spriteRenderer2d={enabled:true,sortingOrder:5,opacity:0};push(label);return o};
 if(three){const floor=prefab3d('primitive-cube',state.nextId++,origin.x-560,origin.y-420);if(floor)push(Object.assign(floor,{name:'Sol de l’atelier',w:1120,h:16,depth3d:840,elevation3d:-.25,color:'#59626e',colorCustomized:true,collision3d:true,solid3d:true}))}
 else push({id:state.nextId++,name:'Sol de l’atelier',type:'object',x:origin.x-330,y:origin.y-150,w:660,h:400,color:'#2b333d',visible:true,collision3d:false,solid2d:false,hideLabelInPlay:true,spriteRenderer2d:{enabled:true,sortingOrder:-10,opacity:1}});
 const row=three?0:130,gap=three?250:150;
 // Belts between the stations (scenery).
 for(const k of [-1,0,1]){const o=three?prefab3d('primitive-cube',state.nextId++,origin.x+k*gap-60,origin.y+row-16):{id:state.nextId++,type:'object',x:origin.x+k*gap-40,y:origin.y+row-8};push(Object.assign(o,{name:'Tapis roulant',w:three?120:80,h:three?12:16,depth3d:32,elevation3d:.1,color:'#1f262e',colorCustomized:true,visible:true,collision3d:false,solid3d:false,solid2d:false,hideLabelInPlay:true}))}
 station('Entrepôt',three?0:-225,three?-280:-60,'#8a6f4a',{simStock:defaultSimStock()});
 station('Mine',-1.5*gap,row,'#7a7f8c',{simMachine:{...defaultSimMachine(),output:'minerai',cycleTime:3}});
 station('Fonderie',-.5*gap,row,'#c0623a',{simMachine:{...defaultSimMachine(),input:'minerai',inputAmount:2,output:'lingot',cycleTime:4}});
 station('Atelier d’outils',.5*gap,row,'#4f9d73',{simMachine:{...defaultSimMachine(),input:'lingot',inputAmount:2,output:'outil',cycleTime:5}});
 station('Comptoir de vente',1.5*gap,row,'#c59b3a',{simMarket:defaultSimMarket()});
 state.selected=made.map(o=>o.id);record('Créer le kit de départ Simulation');notify();
 editorLog('Kit Simulation : mine → fonderie → atelier d’outils → vente. Appuie sur Tester ; le panneau à droite arrête, répare et améliore les machines. Objectif : 400 d’argent.');
 const doc=globalThis.document;if(three&&doc?.getElementById)for(const wait of [50,600])globalThis.setTimeout?.(()=>doc.getElementById('view3dFocus')?.click(),wait);
 return made;
}
// Battle royale extension: 3D only. The kit rides on the FPS extension (player, weapons, loot).
export const royaleCreateKinds=Object.freeze(['royale-kit','royale-zone','royale-bot','royale-post']);
const royaleZoneObject=(id,x,y)=>({id,name:'Zone du match '+id,type:'object',x,y,w:64,h:64,depth3d:64,elevation3d:0,visible:false,collision3d:false,solid3d:false,color:'#7a5cff',battleRoyaleZone:defaultBattleRoyaleZone()});
const royalePostObject=(id,x,y,index)=>{const o=prefab3d('primitive-cylinder',id,x,y)||{id,type:'object',x,y};return Object.assign(o,{name:'Balise de zone '+index,w:20,h:420,depth3d:20,elevation3d:0,color:'#8f6bff',colorCustomized:true,collision3d:false,solid3d:false,castShadows:false,tags:['royale-post']})};
// A fighter of the match: an FPS enemy with a team of its own, so that it fights everyone.
const royaleBotObject=(kind,id,x,y,team,index)=>{const o=fpsObject(kind,id,x,y);return Object.assign(o,{name:(kind==='fps-shooter'?'Tireur ':'Combattant ')+index,team,battleRoyaleCombatant:defaultBattleRoyaleCombatant()})};
const nextRoyaleTeam=()=>Math.max(1,...state.entities.map(o=>Number.isFinite(Number(o.team))?Number(o.team):0))+1;
export function createRoyaleObject(kind){
 if(state.playing||workspace.mode!=='3d'||!['royale-zone','royale-bot','royale-post'].includes(kind))return false;
 const id=state.nextId++,o=kind==='royale-zone'?royaleZoneObject(id,0,0):kind==='royale-post'?royalePostObject(id,0,0,id):royaleBotObject('fps-enemy',id,0,0,nextRoyaleTeam(),id);
 placeAtCreationPivot(o);state.entities.push(o);state.selected=[o.id];record('Créer '+o.name);notify();return true;
}
export function createBattleRoyaleKit(){
 if(state.playing||workspace.mode!=='3d')return false;
 const made=[],origin={x:0,y:0};placeAtCreationPivot(origin);
 const push=o=>{state.entities.push(o);made.push(o);return o};
 const block=(name,dx,dy,w,h,d,color,extra={})=>{const o=prefab3d('primitive-cube',state.nextId++,origin.x+dx,origin.y+dy);if(!o)return null;Object.assign(o,{name:name+' '+o.id,w,h,depth3d:d,color,colorCustomized:true,collision3d:true,solid3d:true,...extra});return push(o)};
 // A field of 110 m, unless the scene already has a large ground or a terrain.
 if(!state.entities.some(o=>o.terrainHeightfield||o.enabled!==false&&Number(o.w)>=3000&&Number(o.depth3d??o.h)>=3000))block('Terrain du match',-3520,-3520,7040,16,7040,'#5b6b58',{elevation3d:-.25,tags:['ai-walkable']});
 // Cover, on three rings.
 for(let i=0;i<18;i++){const angle=i/18*Math.PI*2+.2,radius=520+(i%3)*640,long=i%2===0;block('Abri',Math.cos(angle)*radius-(long?80:32),Math.sin(angle)*radius-(long?32:80),long?160:64,84+(i%3)*28,long?64:160,i%3?'#8b6f4e':'#6f7a86')}
 const zone=push(royaleZoneObject(state.nextId++,origin.x-32,origin.y-32)),start=zone.battleRoyaleZone.startRadius*64;
 for(let i=0;i<28;i++){const angle=i/28*Math.PI*2;push(royalePostObject(state.nextId++,origin.x+Math.cos(angle)*start-10,origin.y+Math.sin(angle)*start-10,i+1))}
 const existing=fpsPlayerOf();let changes=[];
 if(existing)changes=equipFpsPlayer(existing);else push(fpsObject('fps-player',state.nextId++,origin.x-18,origin.y+1560));
 // Seven fighters around the field, each one alone against all.
 ['fps-enemy','fps-shooter','fps-enemy','fps-enemy','fps-shooter','fps-enemy','fps-shooter'].forEach((kind,i)=>{const angle=(i+1)/8*Math.PI*2+Math.PI/2,radius=1750+(i%2)*260;push(royaleBotObject(kind,state.nextId++,origin.x+Math.cos(angle)*radius-22,origin.y+Math.sin(angle)*radius-22,i+2,i+1))});
 // Loot.
 for(const [kind,dx,dy] of [['fps-pickup-ammo',-700,900],['fps-pickup-ammo',760,-640],['fps-pickup-health',-16,620],['fps-pickup-health',-900,-760],['fps-pickup-weapon',420,1080],['fps-pickup-grenade',-16,-16]])push(fpsObject(kind,state.nextId++,origin.x+dx,origin.y+dy));
 // The look of the match: an afternoon sky and a light haze.
 const mark=(name,dx,extra)=>push({id:state.nextId++,name,type:'object',x:origin.x+dx,y:origin.y+2100,w:64,h:64,depth3d:64,elevation3d:0,visible:false,collision3d:false,solid3d:false,solid2d:false,color:'#8195ef',...extra});
 if(!state.entities.some(o=>o.sky))mark('Ciel du match',-80,{sky:{...defaultSky(),hour:15.5,cycle:true,dayMinutes:12}});
 if(!state.entities.some(o=>o.volume))mark('Global Volume du match',80,{volume:{...defaultVolume(),vignette:true,vignetteIntensity:.2,vignetteSmoothness:.4,fog:true,fogMode:'exponentialSquared',fogColor:'#b4c6d4',fogDensity:.006,fogHeightFalloff:.05,fogSky:.3}});
 state.selected=made.map(o=>o.id);record('Créer le kit de départ Battle Royale');notify();
 if(existing&&changes.length)editorLog('Kit Battle Royale : le joueur de la scène « '+(existing.name||existing.id)+' » reçoit : '+changes.join(', ')+'. Ctrl+Z annule tout le kit.');
 warnFpsCamera();
 const doc=globalThis.document;if(doc?.getElementById)for(const wait of [50,600])globalThis.setTimeout?.(()=>doc.getElementById('view3dFocus')?.click(),wait);
 return made;
}
// Action-platformer extension: 2D only.
export const platformerCreateKinds=Object.freeze(['platformer-kit','platformer-enemy','platformer-flyer','platformer-hazard']);
export function createPlatformerKit(){
 if(state.playing||workspace.mode!=='2d')return false;
 const origin={x:0,y:0};placeAtCreationPivot(origin);const built=actionPlatformerKit2d(state.nextId,{x:origin.x-360,y:origin.y-420});
 state.entities.push(...built.entities);state.nextId=built.nextId;state.selected=[built.playerId];record('Créer le kit de départ Action-Plateforme');notify();
 editorLog('Kit Action-Plateforme : '+built.entities.length+' objets, '+built.enemies+' ennemis. Appuie sur Tester. Ctrl+Z retire tout le kit.');
 return built.entities;
}
// A new Sky takes over the clock of the scene where it stands: same hour, same cycle.
const skyFromScene=()=>{const running=lighting.dayNight===true&&lighting.speed>0;return {...defaultSky(),hour:Math.round((((Number(lighting.hour)||0)%24+24)%24)*100)/100,cycle:running,dayMinutes:running?Math.max(.1,Math.round(144000/lighting.speed)/100):24}};
export function createSceneItem(kind,{openBlueprint=()=>{}}={}){
 if(kind==='blueprint'){openBlueprint();return true;}
 if(state.playing)return false;
 if(showcaseCreateKinds.includes(kind))return createShowcase(kind);
 if(simCreateKinds.includes(kind))return kind==='sim-kit'?createSimKit():createSimObject(kind);
 if(royaleCreateKinds.includes(kind)){if(workspace.mode!=='3d')return false;return kind==='royale-kit'?createBattleRoyaleKit():createRoyaleObject(kind)}
 if(platformerCreateKinds.includes(kind)){if(workspace.mode!=='2d')return false;if(kind==='platformer-kit')return createPlatformerKit()}
 // FPS extension: 3D only.
 if(fpsCreateKinds.includes(kind)){
  if(workspace.mode!=='3d')return false;
  if(kind==='fps-kit')return createFpsKit();
  if(kind==='fps-player')return createFpsPlayer();
 }
 if(primitiveIds[kind]&&workspace.mode!=='3d')return false;
 if(['camera-2d','player-2d','sprite-2d','platform-2d','trigger-2d','physics-2d','tilemap-2d'].includes(kind)&&workspace.mode!=='2d')return false;
 const id=state.nextId++;
 let o;
 if(primitiveIds[kind]){
  o=prefab3d(primitiveIds[kind],id,120+(id%10)*25,120+(id%7)*25);
  if(!o){state.nextId--;return false;}
  Object.assign(o,{name:(displayNames[kind]||kind)+' '+id,w:kind==='plane'?640:64,h:kind==='plane'?16:64,depth3d:kind==='plane'?640:64,collision3d:true,solid3d:true});
  // Unity: Capsule is 1 × 2 × 1 m with a capsule collider; Quad is a flat 1 × 1 m face.
  if(kind==='capsule')Object.assign(o,{h:128,collider3d:{...o.collider3d,shape:'capsule'}});
  if(kind==='quad')Object.assign(o,{depth3d:2,solid3d:false,collision3d:false});
 }else{
  o={id,name:kind+' '+id,type:'object',x:120+(id%10)*25,y:120+(id%7)*25,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:true};
  if(kind==='tilemap-2d'){const tilemap2d=defaultTilemap2d();Object.assign(o,{name:'Tilemap 2D '+id,type:'tilemap',x:0,y:0,w:tilemap2d.columns*tilemap2d.tileSize,h:tilemap2d.rows*tilemap2d.tileSize,solid2d:false,collision3d:false,tilemap2d})}
  if(kind==='camera-2d'){Object.assign(o,{name:'Main Camera 2D '+id,x:120,y:120,w:32,h:24,visible:false,collision3d:false,camera2d:defaultSceneCamera2d()})}
  if(kind==='player-2d'){Object.assign(o,{name:'Player 2D '+id,type:'player',w:38,h:38,color:'#41cdb5',controller2d:{...defaultController2d(),mode:'topDown'},collider2d:defaultCollider2d(),solid2d:false})}
  // Unity GameObject > 3D Object > Text: an object that only shows its Text Mesh.
  if(kind==='text-mesh'){Object.assign(o,{name:'Text '+id,collision3d:false,solid3d:false,solid2d:false,w:32,h:32,depth3d:32,textMesh:{...defaultTextMesh(),text:'New Text'}});if(workspace.mode==='2d')o.spriteRenderer2d={enabled:true,sortingOrder:0,opacity:0};else o.elevation3d=1}
  if(kind==='sprite-2d'){Object.assign(o,{name:'Sprite 2D '+id,type:'object',color:'#85a9ea',solid2d:false,collision3d:false,spriteRenderer2d:{enabled:true,sortingOrder:0,opacity:1},spriteAnimation2d:defaultSpriteAnimation2d()})}
  if(kind==='platform-2d'){Object.assign(o,{name:'Platform 2D '+id,w:256,h:28,color:'#657486',solid2d:true,collider2d:defaultCollider2d()})}
  if(kind==='trigger-2d'){Object.assign(o,{name:'Trigger 2D '+id,w:128,h:128,color:'#ad8be1',solid2d:false,collider2d:{...defaultCollider2d(),isTrigger:true}})}
  if(kind==='physics-2d'){Object.assign(o,{name:'Physics Body 2D '+id,collider2d:defaultCollider2d(),rigidbody2d:defaultRigidbody2d(),color:'#e5ab68'})}
  if(kind==='empty'){Object.assign(o,{name:'GameObject '+id,visible:false,collision3d:false,solid2d:false,solid3d:false})}
  if(kind==='platformer-enemy'||kind==='platformer-flyer'||kind==='platformer-hazard'){const fly=kind==='platformer-flyer',trap=kind==='platformer-hazard',asset='free-platformer-art-deluxe-'+(trap?'cactus':fly?'flyfly1':'slimewalk1'),a=getAsset(asset);
   Object.assign(o,{name:(trap?'Piège ':fly?'Ennemi volant ':'Ennemi ')+id,type:'prefab',assetId:asset,w:a?.width||64,h:a?.height||64,animation:'idle',behavior:'none',collision3d:false,solid2d:false,...(trap?{platformerHazard:defaultPlatformerHazard()}:{platformerEnemy:{...defaultPlatformerEnemy(),flying:fly,patrol:fly?120:0}})})}
  if(kind==='character'){Object.assign(o,{name:'Character '+id,type:'character',w:64,h:96,skin:'scout',animation:'idle'})}
  if(kind==='main-camera'){Object.assign(o,{name:'Main Camera '+id,x:0,y:320,elevation3d:2,rotation:180,rotationX3d:0,visible:false,collision3d:false,sceneCamera3d:defaultSceneCamera()})}
  if(kind==='camera'){Object.assign(o,{name:'Camera Rig '+id,visible:false,collision3d:false,cameraRig:{mode:'thirdPerson',distance:5,height:.75,collision:true}})}
  if(kind==='point-light'||kind==='spot-light'){Object.assign(o,{name:kind==='spot-light'?'Spot Light':'Point Light',lightType:kind==='spot-light'?'spot':'point',lightEnabled:true,lightColor:'#ffcd8a',lightIntensity:3,lightRange:13,lightAngle:45,elevation3d:2.5})}
  // Unity: a Directional Light is oriented by its Transform (existing lightDirectionMode).
  if(kind==='directional-light'){Object.assign(o,{name:'Directional Light',lightType:'directional',lightDirectionMode:'transform',lightEnabled:true,lightColor:'#fff2c4',lightIntensity:1.25,elevation3d:3,rotation:35,rotationX3d:50,visible:false,collision3d:false})}
  // Unity GameObject > Volume: the look of the scene (post-processing, fog) as scene data.
  if(kind==='global-volume'){Object.assign(o,{name:'Global Volume '+id,visible:false,collision3d:false,solid3d:false,solid2d:false,volume:defaultVolume()})}
  if(kind==='sky'){Object.assign(o,{name:'Ciel '+id,visible:false,collision3d:false,solid3d:false,solid2d:false,sky:skyFromScene()})}
  if(kind==='weather'){Object.assign(o,{name:'Météo '+id,visible:false,collision3d:false,solid3d:false,solid2d:false,weather:defaultWeather()})}
  if(kind==='box-volume'){Object.assign(o,{name:'Box Volume '+id,w:384,h:256,depth3d:384,visible:false,collision3d:false,solid3d:false,solid2d:false,volume:{...defaultVolume(),mode:'local',blendDistance:2}});if(workspace.mode==='2d')o.spriteRenderer2d={enabled:true,sortingOrder:0,opacity:.18}}
  if(kind==='audio-source'){Object.assign(o,{name:'Audio Source',visible:false,collision3d:false,audioEnabled:true,audioClip:'vehicle',audioGain:.55,audioRange:18,audioInterval:3,audioLoop:true,audioSpatial:true})}
  if(kind==='trigger'){Object.assign(o,{name:'Trigger '+id,collision3d:true,solid3d:false,collider3d:{shape:'box',isTrigger:true}})}
  if(kind==='canvas'){Object.assign(o,{name:'Canvas '+id,uiCanvas:defaultUiCanvas(),uiRect:defaultUiRect(),visible:false,collision3d:false})}
  // Unity: one Event System per scene; creating a second one selects the existing one.
  if(kind==='event-system'){const existing=state.entities.find(e=>e.eventSystem);if(existing){state.nextId--;state.selected=[existing.id];notify();return true}Object.assign(o,{name:'EventSystem',visible:false,collision3d:false,eventSystem:defaultEventSystem()})}
  if(['ui-panel','ui-text','ui-button','ui-image','ui-raw-image'].includes(kind)){
   const parent=state.entities.find(e=>state.selected.includes(e.id)&&e.uiCanvas)||state.entities.find(e=>e.uiCanvas);
   if(!parent){state.nextId--;return false;} // Explicit prerequisite, no fake unattached UI
   Object.assign(o,{name:displayNames[kind]+' '+id,parentId:parent.id,uiRect:defaultUiRect(),uiElement:{...defaultUiElement(),kind:kind.slice(3),text:kind==='ui-button'?'Button':kind==='ui-text'?'Text':'',color:kind==='ui-panel'?'#283e50':'#ffffff'},visible:false,collision3d:false});
   // Unity: an Image without a sprite is a white 100 × 100 rectangle.
   if(kind==='ui-image'){o.uiElement.kind='image';o.uiRect.sizeDelta=[100,100]}
   if(kind==='ui-raw-image'){Object.assign(o.uiElement,{kind:'rawImage',color:'#ffffff'});o.uiRect.sizeDelta=[100,100]}
   // Unity's default Button: white graphic, dark text, Color Tint transition.
   if(kind==='ui-button')Object.assign(o.uiElement,{textColor:'#323232',transition:'colorTint',highlightedColor:'#f5f5f5',pressedColor:'#c8c8c8',disabledColor:'#c8c8c8',fadeDuration:.1});
  }
  if(uiControls[kind]){
   const parent=state.entities.find(e=>state.selected.includes(e.id)&&e.uiCanvas)||state.entities.find(e=>e.uiCanvas);
   if(!parent){state.nextId--;return false;} // Same prerequisite as Panel / Text / Button
   const [key,defaults,width,height]=uiControls[kind],rect=defaultUiRect();
   rect.sizeDelta=[width,height];
   Object.assign(o,{name:displayNames[kind]+' '+id,parentId:parent.id,uiRect:rect,uiElement:{...defaultUiElement(),text:''},[key]:defaults(),visible:false,collision3d:false});
  }
 }
 // RTS extension: ready-made objects, and a playable starter kit in the open scene.
 if(kind==='rts-kit'){state.nextId--;return createRtsKit()}
 if(rtsKinds[kind]){const made=rtsObject(kind,id,o.x,o.y);if(made)o=made}
 if(fpsCreateKinds.includes(kind)){const made=fpsObject(kind,id,o.x,o.y);if(made)o=made}
 if(kind==='rigidbody-cube'){
  const p=workspace.mode==='3d'?prefab3d('primitive-cube',id,o.x,o.y):null;
  if(p)o={...p,name:'Rigidbody Cube '+id,w:64,h:64,depth3d:64,collision3d:true,solid3d:true,rigidbody3d:{enabled:true,mass:1,gravityScale:1}};
  else Object.assign(o,{name:'Rigidbody Object '+id,rigidbody2d:{enabled:true}});
 }
 if(pivotKinds.has(kind))placeAtCreationPivot(o);
 // Unity: the plane primitive is 10 m wide at Scale 1.
 if(kind==='plane')o.scaleBase={w:o.w,h:o.h,depth3d:o.depth3d};
 // Unity names new objects without an index ("Cube"), then "Cube (1)", "Cube (2)"…
 const plain=String(o.name).replace(new RegExp(' '+id+'$'),'');
 const taken=new Set(state.entities.map(e=>e.name));
 o.name=taken.has(plain)?unityDuplicateName(plain,taken):plain;
 state.entities.push(o);state.selected=[id];record('Créer '+o.name);notify();return true;
}
