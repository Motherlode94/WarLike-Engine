// GOSTOMEL — mission tactique en temps réel : tenir un aérodrome face à un assaut héliporté.
// Scène originale construite avec le mode Compagnie de WarLike Engine (escouades, secteurs,
// couvertures, suppression, renforts), les composants de cinématique (Playable Director,
// Spline Animate, Look At) et le Canvas UI du moteur pour toute l'interface de la mission. Le genre s'inspire des jeux de tactique temps réel sur les combats
// de l'aéroport de Hostomel (24 février 2022) ; aucun code, modèle, carte ni texte d'un autre
// jeu n'est repris. Tous les objets sont des GameObjects ordinaires, éditables dans l'éditeur.
// Coordonnées : 64 unités = 1 m ; x/y d'une entité = coin minimal ; y croît vers le sud.
import {prefab3d,get3dAsset} from '../assets/catalog-3d.js';
import {makeCompanySquad} from './company-units.js';
import {defaultSceneCamera} from './scene-camera-3d.js';
import {defaultLookAtConstraint,defaultPositionConstraint,defaultPlayableDirector} from './unity-standard-components.js';
import {defaultSplineAnimate} from './cinematics.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from './ui-canvas-layout.js';
import {defaultUiShadow,defaultCanvasGroup} from './ui-layout-components.js';

export const GOSTOMEL_TITLE='GOSTOMEL';
export const GOSTOMEL_BOUNDS=Object.freeze({minX:0,maxX:3200,minY:0,maxY:1900});
// Secteurs : la garnison tient la tour, la force aéroportée s'est posée au radar, les hangars sont à prendre.
export const GOSTOMEL_SECTORS=Object.freeze([
 {id:'A',name:'A · Tour de contrôle',kind:'victory',x:850,y:680,owner:1,links:['base1','B','M']},
 {id:'B',name:'B · Hangars',kind:'victory',x:1600,y:900,owner:0,links:['A','C']},
 {id:'C',name:'C · Radar',kind:'victory',x:2380,y:680,owner:2,links:['B','base2','F']},
 {id:'M',name:'M · Dépôt de munitions',kind:'munitions',x:900,y:1560,owner:0,links:['A']},
 {id:'F',name:'F · Dépôt de carburant',kind:'fuel',x:2350,y:1560,owner:0,links:['C']}
]);
const DEFENDERS=[['rifle',640,470],['rifle',560,860],['mg',820,900],['engineer',420,1080],['tank',900,300]];
const ATTACKERS=[['rifle',2460,470],['rifle',2160,470],['mg',2460,850],['mg',2160,850],['engineer',2460,1230]];
const metres=points=>points.map(p=>p.map(v=>Math.round(v*100)/100).join(',')).join(' ; ');

export function createGostomelScene(mode='3d'){
 if(mode!=='3d')throw Error('GOSTOMEL exige un projet 3D.');
 const entities=[];let id=1;
 const place=(asset,name,x,y,props={})=>{const model=prefab3d(asset,id++,x,y);if(!model)throw Error('Modèle intégré absent : '+asset);const value={...model,name,playable3d:false,...props};entities.push(value);return value};
 // Décor plat et non solide : ne gêne ni les déplacements ni les lignes de tir.
 const flat=(name,x,y,w,d,color,elevation=.01)=>{const o=place('primitive-cube',name,x,y,{w,h:4,depth3d:d,elevation3d:elevation,color,colorCustomized:true,collision3d:false,solid3d:false,hierarchyGroup:'Aérodrome / Piste'});delete o.collider3d;return o};
 const block=(name,x,y,w,h,d,color,props={})=>place('primitive-cube',name,x,y,{w,h,depth3d:d,color,colorCustomized:true,collision3d:true,solid3d:true,hierarchyGroup:'Aérodrome / Bâtiments',...props});

 // ---- Quartiers généraux et règles de la partie ------------------------------
 const base=place('free-city-kit-industrial-building-a','QG · Garnison de l’aérodrome',140,720,{team:1,w:300,h:300,depth3d:230,playable3d:true,cameraRig:{mode:'orbit',collision:false},companyBase:{team:1,exitY:320},stats:{health:2000,maxHealth:2000},hierarchyGroup:'Quartiers généraux'});
 place('free-city-kit-industrial-building-b','PC d’assaut · zone de poser',2700,720,{team:2,w:300,h:300,depth3d:230,companyBase:{team:2,exitY:320},stats:{health:2000,maxHealth:2000},hierarchyGroup:'Quartiers généraux'});
 base.company={enabled:true,victoryPoints:240,timeLimit:600,captureRadius:210,captureSeconds:8,bounds:{...GOSTOMEL_BOUNDS},sectors:structuredClone(GOSTOMEL_SECTORS)};

 // ---- Terrain, piste, voies de circulation ------------------------------------
 const terrain=get3dAsset('free-nature-kit-ground-grass').normalizedSize,height=Math.max(1,640*terrain[1]/terrain[0]);
 for(let x=0;x<5;x++)for(let y=0;y<3;y++)place('free-nature-kit-ground-grass','Terrain',x*640,y*640,{w:640,h:height,depth3d:640,elevation3d:-height/64,collision3d:true,solid3d:true,hierarchyGroup:'Terrain'});
 flat('Piste 15/33',180,1210,2840,170,'#3a3f45');
 for(let i=0;i<13;i++)flat('Piste · axe '+(i+1),300+i*210,1290,110,10,'#e8e6dc',.02);
 for(const x of [200,2960])for(let k=0;k<4;k++)flat('Piste · seuil',x,1226+k*38,60,18,'#e8e6dc',.02);
 flat('Voie de circulation ouest',1010,430,120,780,'#474c52');
 flat('Voie de circulation est',2020,430,120,780,'#474c52');
 flat('Aire de stationnement',1130,300,890,300,'#474c52');

 // ---- Bâtiments (repères des secteurs, à l'écart des zones de capture) --------
 block('Tour de contrôle · fût',1040,430,110,420,110,'#9aa3ab');
 block('Tour de contrôle · vigie',1010,400,170,80,170,'#2f4858',{elevation3d:420/64});
 block('Tour de contrôle · bâtiment',1160,440,240,110,150,'#b3b8bd');
 for(const [x,label] of [[1180,'Hangar 1'],[1660,'Hangar 2']])place('free-space-kit-hangar-largea',label,x,40,{w:420,h:210,depth3d:250,hierarchyGroup:'Aérodrome / Bâtiments'});
 block('Radar · mât',2570,440,60,300,60,'#8a9299');
 block('Radar · antenne',2520,430,160,60,80,'#c9cfd4',{elevation3d:300/64,rotation:25});
 block('Radar · local technique',2640,470,170,90,130,'#a7adb2');
 for(const [dx,dy] of [[0,0],[110,10],[40,110]])place('quaternius-toonshootergamekit-container-small','Dépôt de munitions · conteneur',1090+dx,1620+dy,{w:150,h:90,depth3d:95,hierarchyGroup:'Aérodrome / Dépôts'});
 for(const [dx,dy] of [[0,0],[120,0],[60,100],[180,100]])place('free-space-kit-barrels','Dépôt de carburant · fûts',2540+dx,1620+dy,{w:95,h:60,depth3d:85,hierarchyGroup:'Aérodrome / Dépôts'});
 block('Dépôt de carburant · cuve',2560,1760,260,110,110,'#cfd2d4');
 // Couvertures : deux barrières par secteur, comme le modèle Compagnie, plus la ligne des hangars.
 const cover=(label,x,y,rotation=0)=>place('quaternius-toonshootergamekit-barrier-large','Couverture · '+label,x,y,{w:230,h:45,depth3d:45,rotation,companyCover:{enabled:true,radius:170,protection:.55},hierarchyGroup:'Couvertures'});
 for(const point of GOSTOMEL_SECTORS)for(const direction of [-1,1])cover(point.id,point.x-80,point.y+direction*240);
 cover('ligne des hangars',1900,640);cover('ligne des hangars',1900,1080);cover('piste ouest',620,1130);
 // Avion-cargo immobilisé sur l'aire de stationnement (décor).
 const cargo=place('aircraft-transport','Avion-cargo · aire de stationnement',1290,330,{w:560,h:120,depth3d:470,rotation:90,collision3d:true,solid3d:true,hierarchyGroup:'Aérodrome / Appareils'});
 cargo.color='#d7dadc';cargo.colorCustomized=true;
 for(const [x,y] of [[60,60],[330,130],[120,1700],[420,1620],[3020,120],[3080,1640],[1560,1700],[1840,1760]])place('free-nature-kit-tree-default','Arbre',x,y,{w:110,h:240,depth3d:95,collision3d:true,solid3d:true,hierarchyGroup:'Environnement'});

 // ---- Escouades ----------------------------------------------------------------
 let firstSquad;
 for(const [team,list] of [[1,DEFENDERS],[2,ATTACKERS]])for(const [role,x,y] of list){
  const members=makeCompanySquad(role,team,id,x,y);
  for(const member of members)member.hierarchyGroup=team===1?'Garnison':'Force aéroportée';
  if(firstSquad===undefined)firstSquad=id;id+=members.length;entities.push(...members);
 }

 // ---- Hélicoptères (Spline Animate, hors collisions) ---------------------------
 const aircraft=(asset,name,points,options)=>{
  const o=place(asset,name,0,0,{w:210,h:120,depth3d:390,collision3d:false,solid3d:false,hierarchyGroup:'Aérodrome / Appareils'});delete o.collider3d;
  o.x=points[0][0]*64-o.w/2;o.y=points[0][1]*64-o.depth3d/2;o.elevation3d=points[0][2];
  o.splineAnimate={...defaultSplineAnimate(),points:metres(points),alignToPath:true,smooth:true,...options};
  return o;
 };
 // Trois transports arrivent du nord-est et se posent près du radar pendant l'introduction.
 const lead=aircraft('aircraft-helicopter','Transport 1 · vague d’assaut',[[70,-34,26],[56,-12,20],[46,3,9],[44.5,5.5,.2]],{speed:16,bank:14,loopMode:'once',playOnAwake:false,startSignal:'gostomel:start',acceleration:9,smooth:false});
 aircraft('aircraft-helicopter','Transport 2 · vague d’assaut',[[78,-30,30],[64,-9,23],[51,2,10],[49.5,4,.2]],{speed:15,bank:14,loopMode:'once',playOnAwake:false,startSignal:'gostomel:start',acceleration:9,smooth:false});
 aircraft('aircraft-helicopter','Transport 3 · vague d’assaut',[[86,-26,34],[70,-4,26],[49,14,11],[47.5,16,.2]],{speed:15,bank:14,loopMode:'once',playOnAwake:false,startSignal:'gostomel:start',acceleration:9,smooth:false});
 // Deux hélicoptères d'appui tournent au-dessus du terrain (décor : ils ne tirent pas).
 const escort=aircraft('aircraft-gunship','Appui 1 · en orbite',[[60,-6,24],[52,22,22],[20,26,24],[8,6,26],[26,-10,24]],{speed:19,bank:28,loopMode:'loop'});
 aircraft('aircraft-gunship','Appui 2 · en orbite',[[4,20,30],[24,36,28],[50,32,30],[58,10,30],[30,-12,28]],{speed:19,bank:28,loopMode:'loop'});
 const sound=(name,source,gain,range)=>entities.push({id:id++,name:'Son · '+name,type:'object',x:source.x,y:source.y,w:28,h:28,elevation3d:source.elevation3d,color:'#78aebf',visible:false,collision3d:false,hierarchyGroup:'Sons',
  audioEnabled:true,audioClip:'loop-rotor',audioGain:gain,audioRange:range,audioInterval:3,audioLoop:true,audioSpatial:true,positionConstraint:{...defaultPositionConstraint(),sourceId:source.id,maintainOffset:false}});
 sound('Transport 1 · rotor',lead,.5,90);sound('Appui 1 · rotor',escort,.4,110);

 // ---- Introduction (Playable Director) ------------------------------------------
 // Les caméras de plan ont leur composant Camera désactivé : elles ne servent que pendant
 // leur clip de Timeline et ne remplacent jamais la vue tactique du mode Compagnie.
 const camera=(name,x,z,elevation,lookAt,fov)=>{const o={id:id++,name,type:'object',x:x*64,y:z*64,w:32,h:32,depth3d:32,elevation3d:elevation,rotation:0,rotationX3d:8,rotationZ3d:0,visible:false,collision3d:false,color:'#8db4ce',hierarchyGroup:'Introduction',
  sceneCamera3d:{...defaultSceneCamera(),enabled:false,mode:'fixed',fieldOfView:fov,farClip:2500},lookAtConstraint:{...defaultLookAtConstraint(),sourceId:lookAt}};entities.push(o);return o};
 const tank=entities.find(o=>o.team===1&&o.companyUnit?.role==='tank');
 const camApproach=camera('CM · Approche des hélicoptères',30,16,7,lead.id,42);
 const camGarrison=camera('CM · La garnison',8,20,5,tank.id,48);
 // ---- Interface de la mission : Canvas UI du moteur (UI Canvas · RectTransform · UI Element) ----
 // Titre, sous-titres, objectifs et bouton sont des GameObjects enfants d'un Canvas : ils suivent
 // la résolution de référence 1920 × 1080 et restent dans la vue du jeu, en Play comme à l'export.
 const ui=(name,parentId,rect,element,extra={})=>{const o={id:id++,name,type:'object',parentId,x:0,y:0,w:32,h:32,visible:false,collision3d:false,color:'#6fa8dc',hierarchyGroup:'Interface',
  uiRect:{...defaultUiRect(),...rect},...(element?{uiElement:{...defaultUiElement(),...element}}:{}),...extra};entities.push(o);return o};
 const canvas={id:id++,name:'Canvas · GOSTOMEL',type:'object',x:0,y:0,w:32,h:32,visible:false,collision3d:false,color:'#6fa8dc',hierarchyGroup:'Interface',uiCanvas:{...defaultUiCanvas(),scaleText:true},uiRect:defaultUiRect()};entities.push(canvas);
 const shadow={uiShadow:{...defaultUiShadow(),effectAlpha:.85,distanceX:2,distanceY:-2}};
 const top=[.5,1],bottom=[.5,0];
 // Carton de titre, visible pendant le premier plan de l'introduction.
 const titleCard=ui('UI · Carton de titre',canvas.id,{anchorMin:[0,0],anchorMax:[1,1],sizeDelta:[0,0]},null);
 ui('UI · Titre',titleCard.id,{anchorMin:[.04,.5],anchorMax:[.96,.5],anchoredPosition:[0,70],sizeDelta:[0,170]},{kind:'text',text:'GOSTOMEL',textColor:'#f3f1ea',fontSize:132,fontStyle:'bold'},shadow);
 ui('UI · Sous-titre du titre',titleCard.id,{anchorMin:[.04,.5],anchorMax:[.96,.5],anchoredPosition:[0,-50],sizeDelta:[0,110]},{kind:'text',text:'Défense de l’aérodrome · 24 février · 11 h 00',textColor:'#d9d4c4',fontSize:40},shadow);
 // Sous-titres : un Text lié à la variable Blueprint « gostomel_line ».
 ui('UI · Sous-titres',canvas.id,{anchorMin:[.06,0],anchorMax:[.94,0],pivot:bottom,anchoredPosition:[0,165],sizeDelta:[0,150]},{kind:'text',text:'{value}',dataBinding:'variable',dataKey:'gostomel_line',textColor:'#f3f1ea',fontSize:42,alignment:'lowerCenter'},shadow);
 // Messages de jeu : sous les objectifs, hors de la zone occupée par le HUD du mode Compagnie.
 ui('UI · Messages',canvas.id,{anchorMin:[.12,1],anchorMax:[.88,1],pivot:top,anchoredPosition:[0,-172],sizeDelta:[0,90]},{kind:'text',text:'{value}',dataBinding:'variable',dataKey:'gostomel_hint',textColor:'#f3f1ea',fontSize:30,alignment:'upperCenter'},shadow);
 // Objectifs : panneau en haut de l'écran, sous la barre du mode Compagnie, affiché après l'introduction.
 const objectives=ui('UI · Objectifs',canvas.id,{anchorMin:[.2,1],anchorMax:[.8,1],pivot:top,anchoredPosition:[0,-96],sizeDelta:[0,64]},{kind:'panel',color:'#14231d'},{canvasGroup:{...defaultCanvasGroup(),alpha:.9}});
 ui('UI · Objectifs · texte',objectives.id,{anchorMin:[0,0],anchorMax:[1,1],pivot:[0,.5],anchoredPosition:[20,0],sizeDelta:[-290,0]},{kind:'text',text:'OBJECTIFS · A : tenir la tour · B : prendre les hangars · C : reprendre le radar',textColor:'#f2f0df',fontSize:22,alignment:'middleLeft'});
 ui('UI · Bouton · Rappel des ordres',objectives.id,{anchorMin:[1,.5],anchorMax:[1,.5],pivot:[1,.5],anchoredPosition:[-12,0],sizeDelta:[240,44]},{kind:'button',text:'Rappel des ordres',color:'#2f4a3e',textColor:'#f2f0df',fontSize:22,eventName:'gostomel:briefing'});

 const line=value=>({type:'setVariable',key:'gostomel_line',value}),hint=value=>({type:'setVariable',key:'gostomel_hint',value});
 const show=(target,value)=>({type:'enableObject',targetId:target.id,value});
 const signal=(name,instructions,once=true)=>({enabled:true,event:'signal',signal:name,key:'e',radius:96,interval:2,once,conditions:[],instructions});
 entities.push({id:id++,name:'Timeline · GOSTOMEL · L’alerte',type:'object',x:1600,y:950,w:32,h:32,depth3d:32,elevation3d:0,visible:false,collision3d:false,color:'#c7a46b',hierarchyGroup:'Introduction',
  playableDirector:{...defaultPlayableDirector(),playOnAwake:true,duration:10,wrapMode:'hold',
   signals:'0:gostomel:start ; 3.4:gostomel:alert ; 6.4:gostomel:orders ; 10:gostomel:end',
   cameras:'0-6.2:'+camApproach.id+' ; 6.2-10:'+camGarrison.id,activation:'',letterbox:true,lockInput:true,skippable:true,fadeIn:1.4,fadeOut:0},
  sequences:[
   {enabled:true,event:'start',key:'e',radius:96,interval:2,once:true,conditions:[],instructions:[line(''),hint(''),show(objectives,false)]},
   signal('gostomel:alert',[show(titleCard,false),line('« Hélicoptères en approche par le nord-est. Ils se posent au radar. »')]),
   signal('gostomel:orders',[line('« Garnison, tenez la tour de contrôle. Ne leur laissez pas les hangars. »')]),
   signal('gostomel:end',[show(titleCard,false),show(objectives,true),line(''),hint('À toi de commander · clic : escouade · clic droit : ordre'),{type:'wait',value:7},hint('')]),
   signal('gostomel:briefing',[hint('Tiens la tour (A), prends les hangars (B). Les barrières protègent du côté d’où vient le tir.'),{type:'wait',value:7},hint('')],false)
  ]});

 return {entities,selected:entities.filter(o=>o.companyUnit?.squadId===firstSquad).map(o=>o.id),nextId:id,playerId:base.id,genre:'company',title:GOSTOMEL_TITLE,camera:{x:0,y:0,zoom:1},
  guide:'GOSTOMEL · Défense de l’aérodrome. Tu commandes la garnison : tiens la tour de contrôle (A) et prends les hangars (B) avant la force aéroportée, qui attaque depuis le radar (C). Le camp qui tient le moins de secteurs A/B/C perd des points ; à zéro, ou après 10 minutes, la partie se décide. Clic : escouade · Maj : sélection multiple · clic droit : déplacer / attaquer · R : retraite · H : tenir · Espace : pause tactique (ou passer l’introduction) · flèches : caméra · molette : zoom. Les barrières protègent du côté d’où vient le tir ; les dépôts M et F, reliés au QG, apportent munitions et carburant pour les renforts.'};
}
