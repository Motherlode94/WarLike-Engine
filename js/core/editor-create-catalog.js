// WarLike Editor: native scene creation commands (never run in exported games).
// All scene objects use the existing serialized entity format and Undo/Redo.
import {state,notify} from './state.js';
import {record} from './history.js';
import {unityDuplicateName,initializeEditorChildHierarchy3d} from './scene-graph-v2.js';
import {workspace} from './workspaces.js';
import {prefab3d} from '../assets/catalog-3d.js';
import {defaultUiTextPro} from './ui-text-pro.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from './ui-canvas-layout.js';
import {defaultUiToggle,defaultUiSlider,defaultUiDropdown,defaultUiInputField,defaultUiScrollRect,defaultUiScrollbar,defaultEventSystem} from './ui-layout-components.js';
import {defaultSceneCamera} from './scene-camera-3d.js';
import {defaultSceneCamera2d} from './scene-camera-2d.js';
import {defaultStrategyCamera3d} from './strategy-camera.js';
import {defaultTilemap2d} from './tilemap-2d.js';
import {defaultTextMesh} from './text-mesh.js';
import {defaultVolume} from './volume.js';
import {getAsset} from '../assets/catalog.js';
import {defaultSky,defaultWeather} from './atmosphere.js';import {lighting} from './lighting.js';
import {defaultSpriteAnimation2d} from './sprite-animation-2d.js';
import {defaultRigidbody2d} from './physics-2d.js';
import {defaultBoxCollider2d} from './unity-physics-2d.js';
import {defaultLight2d} from './light-2d.js';

export const sceneCreateItems=[
 {group:'Essentiels',items:[['empty','GameObject vide'],['text-mesh','Text Mesh · texte dans le monde'],['main-camera','Main Camera'],['iso-camera','Caméra isométrique 3D'],['strategy-camera','Caméra stratégie (RTS) 3D'],['camera','Rig de caméra (suit l’objet « Player »)']]},
 {group:'Objets 2D',items:[['camera-2d','Main Camera 2D'],['strategy-camera-2d','Caméra stratégie (RTS) 2D'],['sprite-2d','Sprite / Rectangle'],['platform-2d','Physics · Static Sprite'],['physics-2d','Physics · Dynamic Sprite'],['tilemap-2d','Tilemap 2D']]},
 {group:'Objets 3D',items:[['cube','Cube'],['sphere','Sphère'],['capsule','Capsule'],['cylinder','Cylindre'],['plane','Plan / Sol'],['quad','Quad']]},
 {group:'Éclairage et audio',items:[['directional-light','Directional Light'],['point-light','Point Light'],['spot-light','Spot Light'],['global-light-2d','Global Light 2D'],['spot-light-2d','Spot Light 2D'],['audio-source','Audio Source']]},
 {group:'Rendu de la scène · volumes, ciel, météo',items:[['global-volume','Global Volume'],['box-volume','Box Volume'],['sky','Ciel · soleil, lune, étoiles'],['weather','Météo']]},
 {group:'Interface du jeu (uGUI)',items:[['canvas','Canvas'],['ui-panel','Panel'],['ui-text','Text'],['ui-text-pro','WarTextMesh'],['ui-image','Image'],['ui-button','Button'],['ui-toggle','Toggle'],['ui-slider','Slider'],['ui-dropdown','Dropdown'],['ui-input-field','Input Field'],['ui-scroll-view','Scroll View'],['ui-scrollbar','Scrollbar'],['ui-raw-image','Raw Image'],['ui-progress','Progress Bar'],['ui-minimap','Mini-map'],['event-system','Event System']]},
 {group:'Outils',items:[['blueprint','Ouvrir WarNode / Blueprint']]}
];
// Default names for new objects, as Unity names them (existing objects untouched).
const displayNames={plane:'Plane',cube:'Cube',sphere:'Sphere',capsule:'Capsule',quad:'Quad','ui-image':'Image',cylinder:'Cylinder','ui-panel':'Panel','ui-text':'Text','ui-text-pro':'WarTextMesh','ui-button':'Button','ui-toggle':'Toggle','ui-slider':'Slider','ui-dropdown':'Dropdown','ui-input-field':'InputField','ui-scroll-view':'Scroll View','ui-scrollbar':'Scrollbar','ui-raw-image':'RawImage','ui-progress':'ProgressBar','ui-minimap':'Mini-map'};
// uGUI controls created from GameObject > UI: one existing control component on a UI element.
const uiControls={'ui-toggle':['uiToggle',defaultUiToggle,160,28],'ui-slider':['uiSlider',defaultUiSlider,160,24],'ui-dropdown':['uiDropdown',defaultUiDropdown,160,32],'ui-input-field':['uiInputField',defaultUiInputField,160,32],'ui-scroll-view':['uiScrollRect',defaultUiScrollRect,220,220],'ui-scrollbar':['uiScrollbar',defaultUiScrollbar,160,20]};
export const uiControlCreateKinds=Object.freeze(Object.keys(uiControls));
const primitiveIds={cube:'primitive-cube',sphere:'primitive-sphere',capsule:'primitive-capsule',quad:'primitive-quad',cylinder:'primitive-cylinder',plane:'primitive-platform'};
// Unity creates new GameObjects at the Scene view pivot. The editor UI
// registers how to read it (3D orbit target or 2D view centre); without a
// provider (tests, exported games) the historical positions are kept.
let creationPivot=null;
/**
 * Unity: a UI element goes under the selected UI object (the Canvas or one of its children); without one it
 * goes under the scene's Canvas, and a scene without a Canvas gets one, with an EventSystem, like
 * GameObject > UI > Button in Unity.
 */
const isUiLeaf=e=>Object.values(uiControls).some(([key])=>key!=='uiScrollRect'&&e[key])||['text','button','image','rawImage','progress','minimap'].includes(e.uiElement?.kind)&&!e.uiScrollRect;
/** Where nothing of the same parent already lies exactly: below the last one. @param {any} o */
function clearUiPlace(o){
 const same=(a,b)=>a.anchorMin.join()===b.anchorMin.join()&&a.anchorMax.join()===b.anchorMax.join()&&Math.abs(a.anchoredPosition[0]-b.anchoredPosition[0])<8&&Math.abs(a.anchoredPosition[1]-b.anchoredPosition[1])<(a.sizeDelta[1]+b.sizeDelta[1])/2;
 const around=state.entities.filter(e=>e!==o&&e.parentId===o.parentId&&e.uiRect&&!e.uiCanvas&&Array.isArray(e.uiRect.anchorMin)&&Array.isArray(e.uiRect.anchoredPosition));
 for(let k=0;k<40;k++){const hit=around.find(e=>same(e.uiRect,o.uiRect));if(!hit)return;
  o.uiRect={...o.uiRect,anchoredPosition:[o.uiRect.anchoredPosition[0],Math.round(hit.uiRect.anchoredPosition[1]-(hit.uiRect.sizeDelta[1]+o.uiRect.sizeDelta[1])/2-12)]};
  // Below the Canvas: a new column.
  const c=state.entities.find(e=>e.id===o.parentId)?.uiCanvas;if(c&&o.uiRect.anchoredPosition[1]-o.uiRect.sizeDelta[1]/2<-(c.referenceResolution?.[1]||1080)/2)o.uiRect={...o.uiRect,anchoredPosition:[o.uiRect.anchoredPosition[0]+300,0]}}
}
function uiParentFor(){
 const byId=id=>state.entities.find(e=>e.id===id);
 const inCanvas=e=>{for(let o=e,i=0;o&&i<64;o=o.parentId!=null?byId(o.parentId):null,i++)if(o.uiCanvas)return true;return false};
 let selected=state.entities.find(e=>state.selected.includes(e.id)&&(e.uiCanvas||e.uiRect&&inCanvas(e)));
 // A Text, a Button or a Slider is not a container: the new element goes beside it, unless it already holds others.
 while(selected&&!selected.uiCanvas&&isUiLeaf(selected)&&!state.entities.some(e=>e.parentId===selected.id&&e.uiRect))selected=byId(selected.parentId);
 if(selected)return selected;
 const canvas=state.entities.find(e=>e.uiCanvas);if(canvas)return canvas;
 const made={id:state.nextId++,name:'Canvas',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',uiCanvas:{...defaultUiCanvas(),scaleText:true},uiRect:defaultUiRect(),visible:false,collision3d:false,solid2d:false,solid3d:false};
 state.entities.push(made);
 if(!state.entities.some(e=>e.eventSystem))state.entities.push({id:state.nextId++,name:'EventSystem',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,solid2d:false,solid3d:false,eventSystem:defaultEventSystem()});
 return made;
}
export function setCreationPivot(provider){creationPivot=typeof provider==='function'?provider:null}
const pivotKinds=new Set(['box-volume','text-mesh','plane','empty','cube','sphere','capsule','quad','cylinder','point-light','spot-light','directional-light','audio-source','sprite-2d','platform-2d','physics-2d','canvas','camera']);
export function placeAtCreationPivot(o,point=null){
 let p=point;try{p??=creationPivot?.()}catch{p=null}
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!o)return false;
 const depth=workspace.mode==='3d'?(o.depth3d||o.h||0):(o.h||0);
 o.x=Math.round(p.x-(o.w||0)/2);o.y=Math.round(p.y-depth/2);return true;
}
const skyFromScene=()=>{const running=lighting.dayNight===true&&lighting.speed>0;return {...defaultSky(),clouds:true,hour:Math.round((((Number(lighting.hour)||0)%24+24)%24)*100)/100,cycle:running,dayMinutes:running?Math.max(.1,Math.round(144000/lighting.speed)/100):24}};
// Every kind this function creates. An unknown kind (an old menu entry, a removed kit) creates nothing.
const createKinds=new Set([...sceneCreateItems.flatMap(group=>group.items.map(([kind])=>kind)),'event-system','ui-raw-image',...Object.keys(uiControls)]);
export function createSceneItem(kind,{openBlueprint=()=>{},point=null}={}){
 if(kind==='blueprint'){openBlueprint();return true;}
 if(!createKinds.has(kind))return false;
 if(state.playing)return false;
 if(primitiveIds[kind]&&workspace.mode!=='3d')return false;
 if(['iso-camera','strategy-camera'].includes(kind)&&workspace.mode!=='3d')return false;
 if(['camera-2d','strategy-camera-2d','sprite-2d','platform-2d','physics-2d','tilemap-2d','global-light-2d','spot-light-2d'].includes(kind)&&workspace.mode!=='2d')return false;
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
  // Unity GameObject > 3D Object > Text: an object that only shows its Text Mesh.
  if(kind==='text-mesh'){Object.assign(o,{name:'Text '+id,collision3d:false,solid3d:false,solid2d:false,w:32,h:32,depth3d:32,textMesh:{...defaultTextMesh(),text:'New Text'}});if(workspace.mode==='2d')o.spriteRenderer2d={enabled:true,sortingOrder:0,opacity:0};else o.elevation3d=1}
  if(kind==='sprite-2d'){Object.assign(o,{name:'Sprite 2D '+id,type:'object',color:'#85a9ea',solid2d:false,collision3d:false,spriteRenderer2d:{enabled:true,sortingOrder:0,opacity:1},spriteAnimation2d:defaultSpriteAnimation2d()})}
  if(kind==='platform-2d'){Object.assign(o,{name:'Static Sprite '+id,w:256,h:28,color:'#657486',solid2d:true,boxCollider2d:defaultBoxCollider2d()})}
  if(kind==='physics-2d'){Object.assign(o,{name:'Dynamic Sprite '+id,boxCollider2d:defaultBoxCollider2d(),rigidbody2d:defaultRigidbody2d(),color:'#e5ab68'})}
  if(kind==='empty'){Object.assign(o,{name:'GameObject '+id,visible:false,collision3d:false,solid2d:false,solid3d:false})}
  if(kind==='iso-camera'||kind==='strategy-camera'){const mode=kind==='iso-camera'?'isometric':'strategy';Object.assign(o,{name:(mode==='isometric'?'Iso Camera ':'Strategy Camera ')+id,x:0,y:0,elevation3d:0,visible:false,collision3d:false,sceneCamera3d:{...defaultSceneCamera(),mode,priority:10,strategy:defaultStrategyCamera3d(mode)}})}
  if(kind==='strategy-camera-2d'){Object.assign(o,{name:'Strategy Camera 2D '+id,x:120,y:120,w:32,h:24,visible:false,collision3d:false,camera2d:{...defaultSceneCamera2d(),mode:'strategy',priority:10}})}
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
  // URP Light 2D: Global lights the whole scene (one ambient colour), Spot lights a disc or a cone.
  if(kind==='global-light-2d'){Object.assign(o,{name:'Global Light 2D',w:32,h:32,visible:false,collision3d:false,solid2d:false,light2d:defaultLight2d('global')})}
  if(kind==='spot-light-2d'){Object.assign(o,{name:'Spot Light 2D',w:32,h:32,visible:false,collision3d:false,solid2d:false,light2d:defaultLight2d('spot')});
   // Without a Global Light 2D the scene would be black around the spot (as in URP): add a dim one, like Unity's 2D template.
   if(!state.entities.some(e=>e.light2d?.lightType==='global'))state.entities.push({id:state.nextId++,name:'Global Light 2D',type:'object',x:o.x,y:o.y-48,w:32,h:32,depth3d:32,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,solid2d:false,light2d:{...defaultLight2d('global'),intensity:.35}})}
  if(kind==='audio-source'){Object.assign(o,{name:'Audio Source',visible:false,collision3d:false,audioEnabled:true,audioClip:'vehicle',audioGain:.55,audioRange:18,audioInterval:3,audioLoop:true,audioSpatial:true})}
  if(kind==='canvas'){Object.assign(o,{name:'Canvas '+id,uiCanvas:{...defaultUiCanvas(),scaleText:true},uiRect:defaultUiRect(),visible:false,collision3d:false});
   // Unity adds an EventSystem with the first Canvas so its buttons receive clicks.
   if(!state.entities.some(e=>e.eventSystem))state.entities.push({id:state.nextId++,name:'EventSystem',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,solid2d:false,solid3d:false,eventSystem:defaultEventSystem()})}
  // Unity: one Event System per scene; creating a second one selects the existing one.
  if(kind==='event-system'){const existing=state.entities.find(e=>e.eventSystem);if(existing){state.nextId--;state.selected=[existing.id];notify();return true}Object.assign(o,{name:'EventSystem',visible:false,collision3d:false,eventSystem:defaultEventSystem()})}
  if(['ui-panel','ui-text','ui-text-pro','ui-button','ui-image','ui-raw-image','ui-minimap','ui-progress'].includes(kind)){
   const parent=uiParentFor();
   Object.assign(o,{name:displayNames[kind]+' '+id,parentId:parent.id,uiRect:defaultUiRect(),uiElement:{...defaultUiElement(),kind:kind.slice(3),text:kind==='ui-button'?'Button':kind==='ui-text'?'Text':'',color:kind==='ui-panel'?'#283e50':'#ffffff'},visible:false,collision3d:false});
   // Unity: an Image without a sprite is a white 100 × 100 rectangle.
   if(kind==='ui-minimap'){Object.assign(o.uiElement,{kind:'minimap',color:'#283e50',mapPlane:workspace.mode==='3d'?'xz':'xy',mapMinX:-20,mapMaxX:20,mapMinY:-20,mapMaxY:20,mapTargets:'',mapMarkerColor:'#48cba9',mapMarkerSize:6});o.uiRect.sizeDelta=[240,240]}
   // Unity: a Panel fills its parent, half transparent.
   if(kind==='ui-panel'){o.uiElement.opacity=.6;o.uiRect={...o.uiRect,anchorMin:[0,0],anchorMax:[1,1],sizeDelta:[0,0]}}
   if(kind==='ui-progress'){Object.assign(o.uiElement,{kind:'progress',color:'#48cba9',fillAmount:.6,backColor:'#1e2630'});o.uiRect.sizeDelta=[260,22]}
   if(kind==='ui-image'){o.uiElement.kind='image';o.uiRect.sizeDelta=[100,100]}
   if(kind==='ui-raw-image'){Object.assign(o.uiElement,{kind:'rawImage',color:'#ffffff'});o.uiRect.sizeDelta=[100,100]}
   if(kind==='ui-text')o.uiElement.fontSize=28;
   // Unity: Text - TextMeshPro.
   if(kind==='ui-text-pro'){Object.assign(o.uiElement,{kind:'text',text:'New Text',fontSize:36,fontStyle:'normal'});o.uiRect.sizeDelta=[320,70];o.uiTextPro=defaultUiTextPro()}
   // Unity's default Button: white graphic, dark text, Color Tint transition.
   if(kind==='ui-button')Object.assign(o.uiElement,{textColor:'#323232',fontSize:24,transition:'colorTint',highlightedColor:'#f5f5f5',pressedColor:'#c8c8c8',disabledColor:'#c8c8c8',fadeDuration:.1});
  }
  if(uiControls[kind]){
   const parent=uiParentFor();
   const [key,defaults,width,height]=uiControls[kind],rect=defaultUiRect();
   rect.sizeDelta=[width,height];
   Object.assign(o,{name:displayNames[kind]+' '+id,parentId:parent.id,uiRect:rect,uiElement:{...defaultUiElement(),text:''},[key]:defaults(),visible:false,collision3d:false});
  }
 }
 if(o.uiRect&&!o.uiCanvas&&kind!=='ui-panel')clearUiPlace(o);
 if(pivotKinds.has(kind))placeAtCreationPivot(o,point);
 // Unity: the plane primitive is 10 m wide at Scale 1.
 if(kind==='plane'){o.scaleBase={w:o.w,h:o.h,depth3d:o.depth3d};o.elevation3d=-o.h/64;} // Walkable surface at Y=0, thickness below it.
 // Unity names new objects without an index ("Cube"), then "Cube (1)", "Cube (2)"…
 const plain=String(o.name).replace(new RegExp(' '+id+'$'),'');
 const taken=new Set(state.entities.map(e=>e.name));
 o.name=taken.has(plain)?unityDuplicateName(plain,taken):plain;
 if(workspace.mode==='3d'&&o.uiRect&&o.parentId!=null)initializeEditorChildHierarchy3d(state.entities,o);
 state.entities.push(o);state.selected=[id];record('Créer '+o.name);notify();return true;
}
