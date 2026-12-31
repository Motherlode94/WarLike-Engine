// Unity-style menu bar: File, Edit, Assets, GameObject, Component, Game, Tools,
// Window, Help. Presentation layer only: every entry runs an existing editor
// command (or clicks the original control, kept hidden so its listeners and
// IDs survive). Entries whose command is unavailable are shown disabled.
import {assetSelection} from './asset-multi-select.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {reparentSelected,deleteSelected,setSelectedSiblingEdge} from '../core/scene.js';
import {createSceneItem,setCreationPivot,placeAtCreationPivot} from '../core/editor-create-catalog.js';
import {view3d,sceneCamera3d} from '../core/viewport-3d.js';
import {cameraBasis3d} from '../core/scene-camera-3d.js';
import {updateEditorEntityHierarchy3d,updateAffineEditorPose3d} from '../core/scene-graph-v2.js';
import {componentChoices,addObjectComponent,hasObjectComponent} from '../core/component-definitions.js';
import {canSeparateParts,separateModelParts} from '../core/model-articulation.js';
import {realModels3d} from '../assets/real-models-3d.js';
import {componentMenuPath} from './component-menu-tree.js';
import {unityComponentCategory,unityComponentCategories,openComponentBrowser} from './component-browser.js';
import {frameEditorSelection} from './desktop-interactions.js';
import {hasSelectionChildren,hasSelectionParent,selectionDescendants,selectionParents} from '../core/selection-hierarchy-3d.js';
import {projectCreateTypes,createProjectDocument,listProjectDocuments,downloadProjectDocument,removeProjectDocument} from './project-create-browser.js';
import {createNativeAnimatorControllerFromSelection} from './project-animator-assets.js';
import {copySelectedObjects,pasteObjectsFromClipboard} from './clipboard-controls.js';
import {canSetSibling} from '../core/editor-sibling-order.js';
import {toggleMaximizeScene} from './docking.js';
import {openShortcutsWindow} from './editor-shortcuts.js';
import {openLightingWindow} from './lighting-window.js';
import {openGraphicsQualityWindow} from './render-quality-low.js';

const MENU_ORDER=['Fichier','Édition','Assets','GameObject','Component','Game','Outils','Window','Aide'];
const byId=id=>document.getElementById(id);
const legacy=selector=>{
 if(!selector)return null;
 if(selector.startsWith('#'))return byId(selector.slice(1));
 return document.querySelector(selector);
};
const usable=node=>!!node&&!node.disabled;
const selection=()=>state.entities.filter(o=>state.selected.includes(o.id));
const hasSelection=()=>!state.playing&&state.selected.length>0;
const editing=()=>!state.playing;

// ---- item builders -------------------------------------------------------
const sep={separator:true};
const proxy=(label,selector,extra={})=>({label,claims:[selector],exists:()=>!!legacy(selector),enabled:()=>usable(legacy(selector)),run:()=>legacy(selector)?.click(),...extra});
const action=(label,run,enabled=()=>true,extra={})=>({label,run,enabled,...extra});
const studio=(label,name,extra={})=>proxy(label,'[data-studio-action="'+name+'"]',extra);
const sub=(label,items,extra={})=>({label,items,...extra});
const link=(label,selector)=>({label,claims:[selector],link:selector});

function create(kind,{mode}={}){
 return action(null,()=>{if(!createSceneItem(kind,{openBlueprint:()=>byId('openBlueprint')?.click()}))notice('Création impossible ici : '+kind)},()=>editing()&&(!mode||workspace.mode===mode));
}
const createItem=(label,kind,mode)=>({...create(kind,{mode}),label,hint:mode&&workspace.mode!==mode?'Projet '+mode.toUpperCase():''});

// Create an empty GameObject that carries one registered component (Unity's
// GameObject > Effects / Audio / Video entries). Hidden when the component is
// not part of this build, so the menu never promises a missing feature.
function componentObject(label,componentId,name){
 const available=()=>componentChoices(workspace.mode).some(d=>d.id===componentId);
 return {label,visible:available,enabled:()=>editing()&&available(),run:()=>{
  const id=state.nextId++;
  const o={id,name:(name||label)+' '+id,type:'object',x:120+(id%10)*25,y:120+(id%7)*25,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:true,collision3d:false,solid2d:false};
  if(!addObjectComponent(o,componentId,workspace.mode)){state.nextId--;return notice('Composant indisponible : '+label)}
  state.entities.push(o);state.selected=[id];record('Créer '+o.name);notify();
 }};
}

const depthOf=o=>workspace.mode==='3d'?(o.depth3d||o.h||0):(o.h||0);
// Unity places a new child at its parent's position (local origin).
function centerOn(o,parent){o.x=parent.x+(parent.w||0)/2-(o.w||0)/2;o.y=parent.y+depthOf(parent)/2-depthOf(o)/2;if(workspace.mode==='3d'&&Number.isFinite(parent.elevation3d))o.elevation3d=parent.elevation3d}
function createEmptyChild(){
 const parent=selection()[0];
 if(!createSceneItem('empty'))return;
 const child=state.entities.at(-1);
 if(parent&&child){try{centerOn(child,parent);reparentSelected(child.id,parent.id);state.selected=[child.id];notify()}catch(error){notice(error.message)}}
}
// Tanks, howitzers, armed boats…: the turret and the gun become children with their own Transform.
const separable=()=>workspace.mode==='3d'&&!state.playing?selection().filter(o=>canSeparateParts(o,realModels3d)):[];
function separateParts(){
 const objects=separable();if(!objects.length)return;
 const created=[];
 try{for(const o of objects){const result=separateModelParts(o,state.entities,state.nextId,realModels3d);state.nextId=result.nextId;created.push(...result.created)}}
 catch(error){notice(error.message)}
 if(!created.length)return;
 state.selected=created.filter(o=>objects.some(p=>p.id===o.parentId)).map(o=>o.id);record('Séparer les pièces mobiles');notify();
}
function makeParent(){
 const [parent,...children]=selection();
 if(!parent||!children.length)return;
 try{for(const child of children)reparentSelected(child.id,parent.id);state.selected=[parent.id];notify()}catch(error){notice(error.message)}
}
function clearParent(){
 try{for(const object of selection())if(object.parentId!=null)reparentSelected(object.id,null);notify()}catch(error){notice(error.message)}
}
const canClearParent=()=>hasSelection()&&selection().some(o=>o.parentId!=null);
// Scene view pivot in entity pixels: 3D orbit target, or the 2D view centre.
function sceneViewPivot(){
 if(workspace.mode==='3d'){const t=view3d?.target;return Array.isArray(t)&&t.every(Number.isFinite)?{x:t[0]*64,y:t[2]*64}:null}
 const canvas=byId('canvas'),c=state.camera;if(!canvas||!c?.zoom)return null;
 return {x:(canvas.clientWidth/2-c.x)/c.zoom,y:(canvas.clientHeight/2-c.y)/c.zoom};
}
// ---- Scene view alignment (Unity GameObject > Move To View / Align …) ----
const is3dView=()=>workspace.mode==='3d'&&Array.isArray(view3d?.target);
const DEG=180/Math.PI;
// Pivot of an entity in metres; a Camera's pivot is its eye position.
function entityPivot(o){
 if(o.sceneCamera3d)return [(o.x||0)/64,o.elevation3d||0,(o.y||0)/64];
 return [((o.x||0)+(o.w||0)/2)/64,(o.elevation3d||0)+(o.h||0)/128,((o.y||0)+(o.depth3d||o.h||0)/2)/64];
}
function setEntityPivot(o,p){
 if(o.sceneCamera3d){o.x=p[0]*64;o.elevation3d=p[1];o.y=p[2]*64;return}
 o.x=p[0]*64-(o.w||0)/2;o.elevation3d=p[1]-(o.h||0)/128;o.y=p[2]*64-(o.depth3d||o.h||0)/2;
}
function commitTransforms(objects,label){
 if(!objects.length)return;
 updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set(objects.map(o=>o.id))});
 document.dispatchEvent(new CustomEvent('warlike:transform-committed',{detail:{ids:objects.map(o=>o.id)}}));
 record(label);notify();
}
const sceneView=()=>sceneCamera3d(view3d.target,view3d.yaw,view3d.pitch,view3d.radius);
function moveToView(){
 const objects=selection();if(!objects.length||!is3dView())return;
 for(const o of objects){const previous=Array.isArray(o.worldMatrix3d)?[...o.worldMatrix3d]:null,reference=Array.isArray(o.matrixReference3d)?[...o.matrixReference3d]:null,p=entityPivot(o);setEntityPivot(o,[view3d.target[0],p[1],view3d.target[2]]);if(previous&&reference)updateAffineEditorPose3d(o,previous,reference)}
 commitTransforms(objects,'Déplacer vers la vue');
}
function alignWithView(){
 const objects=selection();if(!objects.length||!is3dView())return;
 const cam=sceneView(),f=cam.forward;
 const rotation=Math.atan2(-f[0],f[2])*DEG,rotationX3d=Math.asin(Math.max(-1,Math.min(1,-f[1])))*DEG;
 for(const o of objects){
  // Keep imported affine poses consistent, as the Inspector does.
  const previous=Array.isArray(o.worldMatrix3d)?[...o.worldMatrix3d]:null,reference=Array.isArray(o.matrixReference3d)?[...o.matrixReference3d]:null;
  setEntityPivot(o,cam.eye);Object.assign(o,{rotation,rotationX3d,rotationZ3d:0});
  if(previous&&reference)updateAffineEditorPose3d(o,previous,reference);
 }
 commitTransforms(objects,'Aligner avec la vue');
}
function alignViewToSelected(){
 const o=selection()[0];if(!o||!is3dView())return;
 const basis=cameraBasis3d(o.sceneCamera3d?o:{...o,sceneCamera3d:{orientation:'unity'}}),f=basis.forward,eye=entityPivot(o);
 view3d.pitch=Math.asin(Math.max(-1,Math.min(1,-f[1])));view3d.yaw=Math.atan2(-f[0],-f[2]);
 view3d.target=eye.map((v,i)=>v+f[i]*view3d.radius);
 document.dispatchEvent(new Event('warlike:scene-navigation'));notify();
}

// Unity GameObject > Create Empty Parent: a new empty object takes the place
// of the selection in the hierarchy and the selected objects become its children.
function createEmptyParent(){
 const objects=selection();if(!objects.length||state.playing)return;
 const chosen=new Set(objects.map(o=>o.id)),roots=objects.filter(o=>o.parentId==null||!chosen.has(o.parentId));
 const formerParent=roots.every(o=>o.parentId===roots[0].parentId)?roots[0].parentId??null:null;
 const depth=o=>workspace.mode==='3d'?(o.depth3d||o.h||0):(o.h||0);
 const id=state.nextId++,count=roots.length;
 const parent={id,name:'GameObject',type:'object',w:64,h:64,depth3d:64,color:'#8195ef',visible:false,collision3d:false,
  x:Math.round(roots.reduce((s,o)=>s+(o.x||0)+(o.w||0)/2,0)/count-32),y:Math.round(roots.reduce((s,o)=>s+(o.y||0)+depth(o)/2,0)/count-32),
  elevation3d:workspace.mode==='3d'?Math.min(...roots.map(o=>Number(o.elevation3d)||0)):0};
 const taken=new Set(state.entities.map(e=>e.name));for(let i=1;taken.has(parent.name);i++)parent.name='GameObject ('+i+')';
 // Insert before the first selected object so the hierarchy order is kept.
 const index=Math.min(...roots.map(o=>state.entities.indexOf(o)));
 state.entities.splice(index<0?state.entities.length:index,0,parent);
 try{
  if(formerParent!=null)reparentSelected(id,formerParent);
  for(const o of roots)reparentSelected(o.id,id);
 }catch(error){
  // Roll back: no half-built hierarchy is left behind.
  for(const o of state.entities.filter(e=>e.parentId===id)){try{reparentSelected(o.id,formerParent)}catch{}}
  const at=state.entities.findIndex(e=>e.id===id);
  if(at>=0&&!state.entities.some(e=>e.parentId===id)){state.entities.splice(at,1);state.nextId--}
  notify();return notice('Parent vide impossible : '+error.message);
 }
 state.selected=[id];record('Créer un parent vide');notify();
}
// Unity GameObject > Toggle Active State. `enabled` is the flag the runtime and
// scripts (gameObject.SetActive / activeSelf) already use; absent means active.
function toggleActiveState(){
 const objects=selection();if(!objects.length||state.playing)return;
 const activate=objects.every(o=>o.enabled===false);
 for(const o of objects){if(activate)delete o.enabled;else o.enabled=false}
 record((activate?'Activer ':'Désactiver ')+objects.length+' objet(s)');notify();
}
// Unity Hierarchy context menu: Set as first / last sibling (parented objects only).
function setSibling(edge){
 if(state.playing)return;
 try{
  setSelectedSiblingEdge(edge);
 }catch(error){notice(error.message)}
}
const canSibling=edge=>hasSelection()&&canSetSibling(state.entities,state.selected,edge);
function invertSelection(){if(state.playing)return;const chosen=new Set(state.selected);state.selected=state.entities.filter(o=>!chosen.has(o.id)).map(o=>o.id);notify()}
function selectAll(){if(state.playing)return;state.selected=state.entities.map(o=>o.id);notify()}
function deselectAll(){state.selected=[];notify()}
function renameSelected(){
 const field=document.querySelector('.inspector-object-name');
 if(field){field.focus();field.select?.()}
}
function focusPanel(id,selector){
 const panel=byId(id);if(!panel)return;
 panel.scrollIntoView({block:'nearest'});
 (panel.querySelector(selector||'button,[tabindex="0"],input')||panel).focus?.({preventScroll:true});
}
function notice(message){
 try{import('./workspace.js').then(m=>m.log?.(message))}catch{}
 console.warn('[WarLike menu]',message);
}

// ---- Component menu: registry-driven, grouped like Unity -----------------
function componentMenuItems(){
 const options=componentChoices(workspace.mode);
 const pathOf=option=>componentMenuPath(option,unityComponentCategory(option));
 const target=()=>selection()[0];
 const leaf=option=>({
  label:option.name,
  title:option.description,
  checked:()=>!!target()&&!option.multiple&&hasObjectComponent(target(),option.id),
  enabled:()=>hasSelection()&&state.selected.length===1&&(option.multiple||!hasObjectComponent(target(),option.id)),
  run:()=>{const owner=target();if(owner&&addObjectComponent(owner,option.id,workspace.mode)){record('Ajouter '+option.name);notify()}}
 });
 const items=[action('Ajouter un composant…',()=>openComponentBrowser(),()=>hasSelection()&&!!document.querySelector('#objectComponentBrowser>summary'),{key:'Ctrl+Shift+A'}),sep];
 for(const category of unityComponentCategories(options)){
  const matches=options.filter(o=>pathOf(o)[0]===category);
  const groups=[...new Set(matches.map(o=>pathOf(o)[1]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'en'));
  const children=[
   ...groups.map(group=>sub(group,matches.filter(o=>pathOf(o)[1]===group).sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(leaf))),
   ...matches.filter(o=>!pathOf(o)[1]).sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(leaf)
  ];
  if(children.length)items.push(sub(category,children));
 }
 return items;
}

// ---- Assets > Create, in Unity's grouping ---------------------------------
function projectDocument(type,label){
 return {label:label||projectCreateTypes[type]?.label||type,visible:()=>!!projectCreateTypes[type],run:()=>{try{const doc=createProjectDocument(type),filed=new CustomEvent('warlike:file-created-asset',{cancelable:true,detail:{packId:'project-documents',asset:{id:'doc-'+doc.id,name:doc.name}}});if(document.dispatchEvent(filed))revealProjectDocuments();else byId('projectTab')?.click()}catch(error){notice('Création impossible : '+error.message)}}};
}
// A new document goes into the author's folder open in Project (asset-user-folders.js answers the event by cancelling
// it); without one, Project shows its Documents folder.
function revealProjectDocuments(){
 byId('projectTab')?.click();
 requestAnimationFrame(()=>document.querySelector('#projectPanel [data-folder-id="project-documents"]')?.click());
}
function projectCreateItems(){
 return [
  action('Dossier',()=>{byId('projectTab')?.click();document.dispatchEvent(new Event('warlike:create-asset-folder'))},editing,{title:'Nouveau dossier dans le dossier ouvert de Project'}),
  sep,
  proxy('Script','#openScriptStudio'),
  proxy('Blueprint','#openBlueprint'),
  sep,
  projectDocument('scene'),
  projectDocument('prefab'),
  sep,
  action('Animator Controller',()=>{try{createNativeAnimatorControllerFromSelection()}catch(error){notice('Création impossible : '+error.message)}},()=>hasSelection()&&state.selected.length===1,{title:'Depuis le GameObject sélectionné'}),
  projectDocument('animationClip','Animation'),
  projectDocument('avatarMask'),
  projectDocument('timeline'),
  sep,
  projectDocument('material'),
  projectDocument('physicMaterial'),
  projectDocument('renderTexture'),
  projectDocument('shaderGraph'),
  projectDocument('terrainLayer'),
  sep,
  projectDocument('audioMixer'),
  projectDocument('spriteAtlas')
 ];
}

// ---- Menu specification --------------------------------------------------
function menuSpec(){
 const is3d=()=>workspace.mode==='3d',is2d=()=>workspace.mode==='2d';
 return {
  'Fichier':[
   studio('Nouvelle scène','new',{key:'Ctrl+N'}),
   studio('Ouvrir une scène…','open'),
   studio('Récupérer la scène précédente','recoverBackup'),
   sep,
   proxy('Enregistrer le projet','#hubSave',{key:'Ctrl+S'}),
   proxy('Enregistrer la scène sous… (.json)','#save',{key:'Ctrl+Shift+S'}),
   proxy('Sauvegarde Cloud','#cloudConnect'),
   sep,
   sub('Importer',[
    proxy('Scène WarLike (.json)…','#load'),
    proxy('Scène Godot (.tscn / .gd)…','#godotSceneImport'),
    proxy('Unity Package (.unitypackage)…','#unityPackageImport'),
    proxy('Terrain Gaia (.json)…','#gaiaLoad'),
    proxy('Panorama HDR (.hdr)…','#render3dHdriFile',{visible:is3d})
   ]),
   sep,
   proxy('Build · Exporter le jeu Web…','#exportGame',{key:'Ctrl+B'}),
   sep,
   proxy('Retour au Hub','#hubOpen')
  ],
  'Édition':[
   proxy('Annuler','#undo',{key:'Ctrl+Z',claims:['#undo','[data-studio-action="undo"]']}),
   proxy('Rétablir','#redo',{key:'Ctrl+Y',title:'Rétablir · aussi Ctrl+Maj+Z',claims:['#redo','[data-studio-action="redo"]']}),
   sep,
   action('Couper',()=>cutSelected(),hasSelection,{key:'Ctrl+X'}),
   action('Copier',copySelectedObjects,hasSelection,{key:'Ctrl+C'}),
   action('Coller',pasteObjectsFromClipboard,editing,{key:'Ctrl+V'}),
   action('Coller comme enfant',pasteAsChild,()=>hasSelection()&&state.selected.length===1,{key:'Ctrl+Shift+V'}),
   studio('Dupliquer','duplicate',{key:'Ctrl+D',enabled:hasSelection}),
   action('Renommer',renameSelected,()=>hasSelection()&&state.selected.length===1,{key:'F2'}),
   studio('Supprimer','delete',{key:'Suppr',enabled:hasSelection}),
   sep,
   action('Cadrer la sélection',frameEditorSelection,hasSelection,{key:'F'}),
   action('Tout sélectionner',selectAll,()=>editing()&&state.entities.length>0,{key:'Ctrl+A'}),
   action('Désélectionner tout',deselectAll,()=>state.selected.length>0,{key:'Shift+D'}),
   action('Sélectionner le parent',()=>selectParent(),()=>hasParent(),{key:'Shift+P'}),
   action('Sélectionner les enfants',()=>selectChildren(),()=>hasChildren(),{key:'Shift+C'}),
   action('Inverser la sélection',invertSelection,()=>editing()&&state.entities.length>0,{key:'Ctrl+I'}),
   sep,
   proxy('Play','#play',{key:'Ctrl+P',checked:()=>state.playing}),
   proxy('Pause','#editorPause',{key:'Ctrl+Shift+P',checked:()=>byId('editorPause')?.getAttribute('aria-pressed')==='true'}),
   proxy('Step','#editorStep',{key:'Ctrl+Alt+P'}),
   sep,
   action('Préférences…',()=>{const a=byId('editorAppearance');if(a){a.open=true;a.querySelector('summary')?.focus()}},()=>!!byId('editorAppearance'))
  ],
  'Assets':[
   sub('Créer',projectCreateItems()),
   studio('Afficher la bibliothèque d’assets','project'),
   sep,
   sub('Importer un package',[
    proxy('Unity Package (.unitypackage)…','#unityPackageImport'),
    proxy('Packs 2D','[data-warlike-open-pack="2d"]'),
    proxy('Packs 3D','[data-warlike-open-pack="3d"]')
   ]),
   proxy('Sons de jeu','#openGameSounds'),
   proxy('Crédits et sources','#warlikeOpenExternalAssets'),
   sep,
   link('WarLike Asset Store','a[href*="asset-store"]'),
   link('WarLike Library','a[href*="library"]'),
   proxy('Communauté · Plugins','#warlikeOpenCommunity'),
   proxy('Blueprints · Construire un jeu','#warlikeOpenBlueprintBuilders')
  ],
  'GameObject':[
   {...createItem('Créer un objet vide','empty'),key:'Ctrl+Shift+N',claims:['[data-studio-action="object"]','#quickCreateObject']},
   action('Créer un objet vide enfant',createEmptyChild,hasSelection,{key:'Alt+Shift+N'}),
   action('Créer un parent vide',createEmptyParent,hasSelection,{key:'Ctrl+Shift+G'}),
   action('Séparer la tourelle et le canon',separateParts,()=>separable().length>0,{title:'Châssis, tourelle et canon deviennent des objets parent / enfant · modèles armés WarLike Originals'}),
   sep,
   sub('3D Object',[
    createItem('Cube','cube','3d'),createItem('Sphère','sphere','3d'),createItem('Capsule','capsule','3d'),createItem('Cylindre','cylinder','3d'),
    createItem('Plan / Sol','plane','3d'),createItem('Quad','quad','3d'),createItem('Text Mesh','text-mesh','3d')
   ]),
   sub('2D Object',[
    createItem('Sprite','sprite-2d','2d'),createItem('Physics · Static Sprite','platform-2d','2d'),createItem('Physics · Dynamic Sprite','physics-2d','2d'),
    createItem('Text Mesh','text-mesh','2d'),
    sep,createItem('Tilemap','tilemap-2d','2d')
   ]),
   sub('Effects',[
    componentObject('Particle System','particleSystem','Particle System'),
    componentObject('Émetteur FX (préréglages)','fxEmitter','FX Emitter'),
    componentObject('Trail','trailRenderer','Trail'),
    componentObject('Line','lineRenderer','Line'),
    componentObject('Particle System Force Field','particleSystemForceField','Force Field'),
    componentObject('Halo','halo','Halo')
   ]),
   sub('Light',[
    createItem('Directional Light','directional-light','3d'),
    {...createItem('Point Light','point-light'),claims:['#newPointLight']},
    {...createItem('Spot Light','spot-light'),claims:['#newSpotLight']},
    createItem('Global Light 2D','global-light-2d','2d'),
    createItem('Spot Light 2D','spot-light-2d','2d')
   ]),
   sub('Audio',[
    {...createItem('Audio Source','audio-source'),claims:['#newAudioSource']},
    componentObject('Audio Reverb Zone','audioReverbZone','Audio Reverb Zone')
   ]),
   sub('Video',[componentObject('Video Player','videoPlayer','Video Player')]),
   sub('Volume',[createItem('Global Volume','global-volume'),createItem('Box Volume','box-volume')]),
   sub('Environnement',[createItem('Ciel · soleil, lune, étoiles','sky'),createItem('Météo','weather')]),
   sub('UI',[
    createItem('Canvas','canvas'),
    sep,
    {...createItem('Panel','ui-panel'),enabled:()=>editing(),hint:''},
    {...createItem('Text','ui-text'),enabled:()=>editing()},
    {...createItem('WarTextMesh','ui-text-pro'),enabled:()=>editing(),hint:'Texte avec dégradé, contour, ombre'},
    {...createItem('Image','ui-image'),enabled:()=>editing()},
    {...createItem('Button','ui-button'),enabled:()=>editing()},
    ...[['Toggle','ui-toggle'],['Slider','ui-slider'],['Dropdown','ui-dropdown'],['Input Field','ui-input-field'],['Scroll View','ui-scroll-view'],['Scrollbar','ui-scrollbar'],['Raw Image','ui-raw-image'],['Progress Bar','ui-progress'],['Mini-map','ui-minimap']].map(([label,kind])=>({...createItem(label,kind),enabled:()=>editing()})),
    sep,
    createItem('Event System','event-system')
   ]),
   sub('Caméra',[
    createItem('Main Camera','main-camera','3d'),
    createItem('Main Camera 2D','camera-2d','2d'),
    createItem('Rig de caméra (joueur)','camera')
   ]),
   sep,
   action('Séparer la tourelle et le canon',separateParts,()=>separable().length>0,{title:'Châssis, tourelle et canon deviennent des objets parent / enfant · modèles armés WarLike Originals'}),
  action('Rendre parent',makeParent,()=>hasSelection()&&state.selected.length>1),
   action('Retirer le parent',clearParent,canClearParent),
   sep,
   action('Activer / désactiver',toggleActiveState,hasSelection,{key:'Alt+Shift+A',checked:()=>hasSelection()&&selection().every(o=>o.enabled!==false),title:'Toggle Active State · même drapeau que gameObject.SetActive dans les scripts'}),
   sep,
   action('Cadrer la sélection',frameEditorSelection,hasSelection,{key:'F'}),
   action('Déplacer vers la vue',moveToView,()=>hasSelection()&&is3dView(),{key:'Ctrl+Alt+F',visible:()=>workspace.mode==='3d'}),
   action('Aligner avec la vue',alignWithView,()=>hasSelection()&&is3dView(),{key:'Ctrl+Shift+F',visible:()=>workspace.mode==='3d'}),
   action('Aligner la vue sur la sélection',alignViewToSelected,()=>hasSelection()&&is3dView(),{visible:()=>workspace.mode==='3d'})
  ],
  'Component':componentMenuItems(),
  'Game':[
   proxy('Play / Stop','#play',{key:'Ctrl+P',checked:()=>state.playing,claims:['#play','[data-studio-action="play"]']}),
   proxy('Pause','#editorPause',{key:'Ctrl+Shift+P',checked:()=>byId('editorPause')?.getAttribute('aria-pressed')==='true'}),
   proxy('Step','#editorStep',{key:'Ctrl+Alt+P'}),
   action('Aperçu joueur (lecteur et habillage du site)',()=>{import('./player-preview.js').then(m=>m.openPlayerPreview()).catch(error=>notice('Aperçu indisponible : '+error.message))},editing,{title:'Lance le projet ouvert dans le vrai lecteur : écran titre, HUD et CSS identiques au jeu publié'}),
   sep,
   proxy('Vue Jeu','#gameTab'),
   proxy('Jeu séparé (Scène et Jeu en même temps)','#gameViewDetach',{checked:()=>byId('gameViewDetach')?.getAttribute('aria-pressed')==='true'}),
   proxy('Multijoueur local · Coop privée','#openLanPanel'),
   sep,
   proxy('Exporter le jeu Web…','#exportGame')
  ],
  'Outils':[
   proxy('WarNode · Visual Scripting','#openWarNode'),
   proxy('Blueprint','#openBlueprint',{claims:['#openBlueprint','#menuOpenBlueprint']}),
   proxy('Script Studio','#openScriptStudio'),
   proxy('Animation Studio','#openAnimationStudio'),
   proxy('C# Runtime (.NET 8)','#openCsharpRuntime'),
   sep,
   proxy('MCP','#openMcpBridge'),
   proxy('Gaia Terrain','#gaiaLoad'),
   action('Bibliothèque d’outils',()=>{const l=byId('warlikeToolLibrary');if(l){l.open=true;l.scrollIntoView({block:'nearest'})}},()=>!!byId('warlikeToolLibrary'))
  ],
  'Window':[
   sub('General',[
    proxy('Scene','#sceneTab',{key:'Alt+1',claims:['#sceneTab','[data-studio-action="scene"]']}),
    proxy('Game','#gameTab',{key:'Alt+2'}),
    proxy('Game (fenêtre séparée)','#gameViewDetach',{checked:()=>byId('gameViewDetach')?.getAttribute('aria-pressed')==='true'}),
    action('Hierarchy',()=>focusPanel('hierarchyPanel','#objects [data-object-id],#objects button'),()=>!!byId('hierarchyPanel'),{key:'Alt+4'}),
    action('Inspector',()=>focusPanel('inspectorPanel'),()=>!!byId('inspectorPanel'),{key:'Alt+3'}),
    proxy('Project','#projectTab',{key:'Alt+5'}),
    proxy('Console','#consoleTab',{key:'Alt+7',claims:['#consoleTab','[data-studio-action="console"]']})
   ]),
   sub('Animation',[
    proxy('Animation Studio','#openAnimationStudio'),
    proxy('Animation','#animationDockTab',{key:'Alt+6'}),
    proxy('SpriteFrames','#spriteFramesTab'),
    proxy('TileSet','#tileSetTab'),
    proxy('TileMap','#tileMapTab')
   ]),
   sub('Sequencing',[
    proxy('Timeline','#timelineDockTab')
   ]),
   sub('Rendering',[
    action('Lighting',()=>openLightingWindow(),()=>true),
    action('Qualité graphique',()=>openGraphicsQualityWindow(),()=>!!document.querySelector('.render-quality-panel'))
   ]),
   sub('Scene View',[
    proxy('Gizmos','#sceneGizmosToggle',{checked:()=>byId('sceneGizmosToggle')?.getAttribute('aria-pressed')==='true'}),
    byId('sceneGridToggle')?proxy('Grille','#sceneGridToggle',{checked:()=>byId('sceneGridToggle')?.getAttribute('aria-pressed')==='true',claims:['#sceneGridToggle','[data-studio-action="grid"]']}):studio('Grille','grid'),
    studio('Recentrer la caméra','frame')
   ]),
   sub('Dispositions',[
    proxy('Défaut (Unity)','[data-warlike-layout="default"]'),
    proxy('Grande scène','[data-warlike-layout="scene"]'),
    proxy('Inspection','[data-warlike-layout="inspector"]'),
    proxy('Bibliothèque','[data-warlike-layout="assets"]'),
    sep,
    proxy('Enregistrer ma disposition','#layoutSaveCustom'),
    proxy('Charger ma disposition','#layoutLoadCustom'),
    proxy('Maximiser / restaurer la scène','#layoutMaximizeScene',{key:'Shift+Espace'}),
    sep,
    studio('Réinitialiser la disposition','resetLayout')
   ]),
   sep,
   proxy('C# Runtime (.NET 8)','#openCsharpRuntime'),
   proxy('Script Studio','#openScriptStudio')
  ],
  'Aide':[
   link('Documentation','a[href^="./docs"]'),
   action('Raccourcis clavier',()=>openShortcutsWindow(),()=>true,{key:'?'}),
   sep,
   link('Diagnostic WebGPU / WGSL','a[href*="webgpu"]'),
   link('Code source sur GitHub','a[href*="github.com"]')
  ]
 };
}

// Original entries whose command the Unity layout already offers elsewhere.
const LEGACY_CLAIMS={
 'Fichier':['[data-studio-action="save"]','[data-studio-action="cloud"]'],
 'Édition':['[data-clipboard-action]'],
 'Assets':['[data-studio-action="object"]'],
 'GameObject':['[data-studio-action]','#studioQuickCreate *'],
 'Component':['#menuAddComponent','#menuOpenBlueprint']
};

// ---- Rendering -----------------------------------------------------------
const evalFn=(value,fallback)=>typeof value==='function'?value():value??fallback;
const claimed=items=>items.flatMap(item=>[...(item.claims||[]),...(item.items?claimed(item.items):[])]);

// Controls added to the original dropdown by other modules or plugins and not
// covered by the specification stay reachable at the end of their menu.
function unclaimedLegacy(host,items){
 const old=host.querySelector(':scope>.unity-menu-legacy');if(!old)return [];
 const selectors=[...claimed(items),...(LEGACY_CLAIMS[hostLabel(host)]||[])];
 const isClaimed=node=>selectors.some(selector=>{try{return node.matches(selector)}catch{return false}});
 return [...old.querySelectorAll('button,a[href]')].filter(node=>!isClaimed(node)&&!node.closest('#studioQuickCreate,.studio-layout-presets')&&node.textContent.trim()).map(node=>{
  const label=node.textContent.replace(/[↗⬡◇⌘▦]/g,'').replace(/\s+/g,' ').trim();
  return node.tagName==='A'?{label,linkNode:node}:{label,enabled:()=>usable(node),run:()=>node.click()};
 });
}

let openSub=null;
function renderItems(panel,items){
 panel.replaceChildren();
 let last=null;
 for(const item of items){
  if(item.separator){if(last&&!last.separator){const hr=document.createElement('div');hr.className='unity-menu-separator';hr.setAttribute('role','separator');panel.append(hr);last=item}continue}
  if(item.visible&&!item.visible())continue;
  if(item.exists&&!item.exists())continue;
  if(item.items&&!item.items.some(child=>!child.separator&&(!child.visible||child.visible())&&(!child.exists||child.exists())))continue;
  const linkNode=item.linkNode||(item.link?legacy(item.link):null);
  if(item.link&&!linkNode)continue;
  // Rows are plain elements (not <button>/<a>/<span>) so the editor's many
  // global button, link and text themes cannot restyle the menu.
  const row=document.createElement('div');
  row.className='unity-menu-item';row.setAttribute('role','menuitem');row.tabIndex=-1;
  if(linkNode)row.dataset.href=linkNode.href;
  const check=document.createElement('unity-menu-part');check.className='unity-menu-check';check.textContent=evalFn(item.checked,false)?'✓':'';
  const text=document.createElement('unity-menu-part');text.className='unity-menu-label';text.textContent=item.label;
  const key=document.createElement('unity-menu-part');key.className='unity-menu-key';key.textContent=item.items?'':item.key||evalFn(item.hint,'')||'';
  row.append(check,text,key);
  if(item.title)row.title=item.title;
  if(linkNode&&item.link)row.append(Object.assign(document.createElement('unity-menu-part'),{className:'unity-menu-external',textContent:'↗'}));
  if(item.items){
   row.classList.add('has-submenu');row.setAttribute('aria-haspopup','menu');row.setAttribute('aria-expanded','false');
   const arrow=document.createElement('unity-menu-part');arrow.className='unity-menu-arrow';arrow.setAttribute('aria-hidden','true');row.append(arrow);
   const wrap=document.createElement('div');wrap.className='unity-menu-branch';
   const child=document.createElement('div');child.className='unity-menu unity-submenu';child.setAttribute('role','menu');child.setAttribute('aria-label',item.label);
   renderItems(child,item.items);
   wrap.append(row,child);panel.append(wrap);last=item;
   row.addEventListener('pointerenter',()=>showSub(wrap));
   row.addEventListener('click',event=>{event.preventDefault();showSub(wrap,true)});
   continue;
  }
  const enabled=linkNode?true:evalFn(item.enabled,true);
  if(!enabled){row.setAttribute('aria-disabled','true');row.classList.add('is-disabled')}
  row.addEventListener('pointerenter',()=>{hideSubsIn(panel);row.focus({preventScroll:true})});
  row.addEventListener('click',event=>{
   if(row.getAttribute('aria-disabled')==='true'){event.preventDefault();return}
   closeAll();
   if(linkNode){window.open(linkNode.href,'_blank','noopener,noreferrer');return}
   try{item.run?.()}catch(error){console.error('[WarLike menu]',item.label,error);notice('Erreur menu '+item.label+' : '+error.message)}
  });
  panel.append(row);last=item;
 }
 while(panel.lastElementChild?.classList.contains('unity-menu-separator'))panel.lastElementChild.remove();
}
function hideSubsIn(panel){
 for(const branch of panel.querySelectorAll(':scope>.unity-menu-branch.is-open')){branch.classList.remove('is-open');branch.firstElementChild.setAttribute('aria-expanded','false');hideSubsIn(branch.lastElementChild)}
}
// A submenu opened near the bottom of the window moves up; one taller than the window scrolls.
function fitSubmenu(menu){
 if(!menu)return;menu.style.top='';menu.style.maxHeight='';menu.style.overflowY='';
 const zoom=Number.parseFloat(getComputedStyle(document.body).zoom)||1,room=innerHeight-8;let r=menu.getBoundingClientRect();
 if(r.height>room){menu.style.maxHeight=room/zoom+'px';menu.style.overflowY='auto';r=menu.getBoundingClientRect()}
 const over=r.bottom-(innerHeight-4);if(over>0)menu.style.top=(-5-over/zoom)+'px';
}
function showSub(branch,focusFirst=false){
 const panel=branch.parentElement;hideSubsIn(panel);
 branch.classList.add('is-open');branch.firstElementChild.setAttribute('aria-expanded','true');
 const child=branch.lastElementChild;child.classList.remove('flip-left');child.style.top='';
 const r=child.getBoundingClientRect();
 if(r.right>innerWidth-4)child.classList.add('flip-left');
 fitSubmenu(child);
 if(focusFirst)child.querySelector('.unity-menu-item')?.focus({preventScroll:true});
 openSub=branch;
}
function closeAll(){for(const d of hosts())d.open=false;closeContextMenu()}
const hosts=()=>[...document.querySelectorAll('#studioMenus>details.unity-menu-host,details.unity-hierarchy-create.unity-menu-host')];
const barHosts=()=>[...document.querySelectorAll('#studioMenus>details.unity-menu-host')];
const hostLabel=host=>host.dataset.unityMenu||host.querySelector(':scope>summary')?.textContent.trim();

function renderHost(host){
 const label=hostLabel(host);
 const spec=menuSpec()[label];if(!spec)return;
 let panel=host.querySelector(':scope>.unity-menu');
 if(!panel){panel=document.createElement('div');panel.className='unity-menu unity-menu-root';panel.setAttribute('role','menu');panel.setAttribute('aria-label',label);host.append(panel)}
 const extra=unclaimedLegacy(host,spec);
 renderItems(panel,extra.length?[...spec,sep,...extra]:spec);
 // Panels inside scrolling docks (Hierarchy "+") would be clipped: pin them to
 // the viewport under their button instead.
 if(!host.closest('#studioMenus')){
  const zoom=Number.parseFloat(getComputedStyle(document.body).zoom)||1,r=host.querySelector(':scope>summary').getBoundingClientRect();
  Object.assign(panel.style,{position:'fixed',left:r.left/zoom+'px',top:r.bottom/zoom+'px'});
 }
}

function adopt(host){
 if(host.classList.contains('unity-menu-host'))return;
 const label=host.querySelector(':scope>summary')?.textContent.trim();
 if(!MENU_ORDER.includes(label))return;
 host.classList.add('unity-menu-host');
 for(const node of host.querySelectorAll(':scope>.studio-dropdown,:scope>.studio-more-popover'))node.classList.add('unity-menu-legacy');
}


// ---- Context menus (Unity Hierarchy right-click) --------------------------
let contextHost=null;
export function closeContextMenu(){if(contextHost){contextHost.remove();contextHost=null}}
export function openUnityContextMenu(x,y,items,label='Menu contextuel'){
 closeContextMenu();
 contextHost=document.createElement('div');contextHost.className='unity-menu-scope unity-context-host';
 const panel=document.createElement('div');panel.className='unity-menu unity-menu-root';panel.setAttribute('role','menu');panel.setAttribute('aria-label',label);
 contextHost.append(panel);document.body.append(contextHost);
 renderItems(panel,items);
 const zoom=Number.parseFloat(getComputedStyle(document.body).zoom)||1,r=panel.getBoundingClientRect();
 const left=Math.max(4,Math.min(x,innerWidth-r.width-4)),top=Math.max(4,Math.min(y,innerHeight-r.height-4));
 Object.assign(panel.style,{position:'fixed',left:left/zoom+'px',top:top/zoom+'px'});
 panel.querySelector('.unity-menu-item:not(.is-disabled)')?.focus({preventScroll:true});
 return panel;
}
async function cutSelected(){if(!hasSelection())return;await copySelectedObjects();deleteSelected()}
async function pasteAsChild(){
 const parent=selection()[0];if(!parent)return;
 await pasteObjectsFromClipboard();
 const pasted=state.entities.filter(o=>state.selected.includes(o.id)&&o.id!==parent.id);
 try{for(const o of pasted)if(o.parentId==null||!pasted.some(p=>p.id===o.parentId))reparentSelected(o.id,parent.id);notify()}catch(error){notice(error.message)}
}
function selectChildren(){state.selected=selectionDescendants(state.entities,state.selected);notify()}
function selectParent(){state.selected=selectionParents(state.entities,state.selected);notify()}
const hasChildren=()=>hasSelection()&&hasSelectionChildren(state.entities,state.selected);
const hasParent=()=>hasSelection()&&hasSelectionParent(state.entities,state.selected);
function hierarchyContextItems(){
 const create=menuSpec().GameObject,parent=state.selected.length===1?selection()[0]:null;
 // Unity: creating from a GameObject's context menu makes the new object its
 // child, placed at the parent's position.
 const asChild=item=>{
  if(!parent||item.separator)return item;
  if(item.items)return {...item,items:item.items.map(asChild)};
  if(!item.run)return item;
  return {...item,run:()=>{
   const before=new Set(state.entities.map(o=>o.id));item.run();
   const made=state.entities.filter(o=>!before.has(o.id)&&o.parentId==null);
   if(!made.length||!state.entities.includes(parent))return;
   try{for(const o of made){centerOn(o,parent);reparentSelected(o.id,parent.id)}state.selected=made.map(o=>o.id);notify()}catch(error){notice(error.message)}
  }};
 };
 const pickCreate=labels=>labels.map(l=>create.find(i=>i.label===l)).filter(Boolean).map(asChild);
 return [
  action('Couper',cutSelected,hasSelection,{key:'Ctrl+X'}),
  action('Copier',copySelectedObjects,hasSelection,{key:'Ctrl+C'}),
  action('Coller',pasteObjectsFromClipboard,editing,{key:'Ctrl+V'}),
  action('Coller comme enfant',pasteAsChild,()=>hasSelection()&&state.selected.length===1,{key:'Ctrl+Shift+V'}),
  sep,
  action('Renommer',renameSelected,()=>hasSelection()&&state.selected.length===1,{key:'F2'}),
  studio('Dupliquer','duplicate',{key:'Ctrl+D',enabled:hasSelection}),
  studio('Supprimer','delete',{key:'Suppr',enabled:hasSelection}),
  sep,
  action('Sélectionner le parent',selectParent,hasParent),
  action('Sélectionner les enfants',selectChildren,hasChildren),
  action('Placer en premier frère',()=>setSibling('first'),()=>canSibling('first'),{title:'Set as first sibling · objets ayant un parent'}),
  action('Placer en dernier frère',()=>setSibling('last'),()=>canSibling('last'),{title:'Set as last sibling · objets ayant un parent'}),
  action('Activer / désactiver',toggleActiveState,hasSelection,{key:'Alt+Shift+A',checked:()=>hasSelection()&&selection().every(o=>o.enabled!==false)}),
  action('Cadrer la sélection',frameEditorSelection,hasSelection,{key:'F'}),
  sep,
  ...pickCreate(['Créer un objet vide','Créer un objet vide enfant']),
  action('Créer un parent vide',createEmptyParent,hasSelection,{key:'Ctrl+Shift+G'}),
  sep,
  ...pickCreate(['3D Object','2D Object','Effects','Light','Audio','Video','UI','Caméra']),
  sep,
  action('Ajouter un composant…',()=>openComponentBrowser(),()=>hasSelection()&&state.selected.length===1&&!!document.querySelector('#objectComponentBrowser>summary')),
  action('Rendre parent',makeParent,()=>hasSelection()&&state.selected.length>1),
  action('Retirer le parent',clearParent,canClearParent)
 ];
}
function installProjectContextMenu(){
 window.addEventListener('contextmenu',event=>{
  const panel=event.target.closest?.('#projectPanel');
  if(!panel||document.body.classList.contains('hub-open')||state.playing)return;
  // On an item of a selection of several (or on a folder): actions on the whole selection.
  const picked=event.target.closest('[data-item-key]'),several=assetSelection();
  if(picked&&several&&(several.has(picked.dataset.itemKey)&&several.size>1||picked.dataset.folderCard)){
   event.preventDefault();event.stopImmediatePropagation();if(!several.has(picked.dataset.itemKey))picked.click();
   openUnityContextMenu(event.clientX,event.clientY,[
    ...(picked.dataset.folderCard?[action('Ouvrir le dossier',()=>picked.dispatchEvent(new MouseEvent('dblclick',{bubbles:true})))]:[]),
    action('Supprimer '+(several.size>1?'les '+several.size+' éléments':'le dossier'),()=>several.remove(),editing,{key:'Suppr'}),
    action('Tout désélectionner',()=>several.clear(),()=>true,{key:'Échap'}),
    sep,sub('Créer',projectCreateItems())
   ],'Project / Sélection');return;
  }
  const assetButton=event.target.closest('.free-asset-card')?.querySelector('.free-asset-preview[data-project-asset-kind]');
  if(assetButton&&assetButton.dataset.projectAssetKind!=='project-documents'){
   event.preventDefault();event.stopImmediatePropagation();
   assetButton.click();assetButton.focus({preventScroll:true});
   const allowed=assetButton.dataset.projectAssetDeletable==='true';
   openUnityContextMenu(event.clientX,event.clientY,[
    action('Ouvrir',()=>assetButton.dispatchEvent(new MouseEvent('dblclick',{bubbles:true})),editing),
    action(allowed?'Supprimer':'Supprimer · ressource protégée',()=>assetButton.dispatchEvent(new Event('warlike:delete-asset')),()=>allowed&&editing(),{key:'Suppr'}),
    sep,sub('Créer',projectCreateItems())
   ],'Project / Assets');return;
  }
  const docCard=event.target.closest('.free-asset-preview[data-asset-id^="doc-"]');
  if(!docCard&&event.target.closest('input,textarea,select,.free-asset-card,[data-asset-id],a[href]'))return;
  const row=event.target.closest('.warlike-project-document');
  const doc=docCard&&listProjectDocuments().find(d=>'doc-'+d.id===docCard.dataset.assetId);
  if(docCard&&!doc)return;
  if(doc){
   event.preventDefault();event.stopImmediatePropagation();
   openUnityContextMenu(event.clientX,event.clientY,[
    action('Exporter…',()=>downloadProjectDocument(doc)),
    action('Supprimer',()=>{if(confirm('Supprimer '+doc.name+' ?'))removeProjectDocument(doc.id)},editing,{key:'Suppr'}),
    sep,sub('Créer',projectCreateItems())
   ],'Project');
   return;
  }
  const items=row?[
   ...[...row.querySelectorAll('button')].map(b=>({label:b.textContent.trim(),title:b.title||'',enabled:()=>!b.disabled,run:()=>b.click()})),
   sep,sub('Créer',projectCreateItems())
  ]:menuSpec().Assets;
  event.preventDefault();event.stopImmediatePropagation();
  openUnityContextMenu(event.clientX,event.clientY,items,'Project');
 },true);
}
function installHierarchyContextMenu(){
 window.addEventListener('contextmenu',event=>{
  const tree=event.target.closest?.('#objects');
  if(!tree||state.playing||document.body.classList.contains('hub-open'))return;
  if(event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
  event.preventDefault();event.stopImmediatePropagation();
  const row=event.target.closest('[data-object-id]'),id=row?Number(row.dataset.objectId):null;
  // macOS: Ctrl + click is a right click. In the Hierarchy it adds the object to the selection, as Cmd + click.
  if(id!=null&&event.ctrlKey&&event.button===0&&/Mac/i.test(navigator.platform||navigator.userAgent||'')){state.selected=state.selected.includes(id)?state.selected.filter(x=>x!==id):[...state.selected,id];notify();return}
  if(id!=null&&!state.selected.includes(id)){state.selected=[id];notify()}
  if(id==null&&state.selected.length){state.selected=[];notify()}
  openUnityContextMenu(event.clientX,event.clientY,hierarchyContextItems(),'Hiérarchie');
 },true);
 document.addEventListener('pointerdown',event=>{if(contextHost&&!contextHost.contains(event.target))closeContextMenu()},true);
 for(const type of ['blur','resize'])window.addEventListener(type,closeContextMenu);
 document.addEventListener('wheel',event=>{if(contextHost&&!contextHost.contains(event.target))closeContextMenu()},{capture:true,passive:true});
}

// ---- Inspector component menu (Unity "⋮" / right-click on a component) ----
// Reuses the card's own action buttons in Unity's order.
const componentOrder=[/^Réinitialiser/,/^Supprimer le composant|^Dépendances/,/^Monter/,/^Descendre/,null,/^Copier/,/^Coller/];
function componentCardItems(card){
 const actions=card.querySelector('.unity-component-menu');if(!actions)return [];
 const buttons=[...actions.querySelectorAll('button')];
 const used=new Set(),items=[];
 const toItem=b=>({label:b.textContent.trim(),title:b.title||'',enabled:()=>!b.disabled,run:()=>b.click()});
 for(const pattern of componentOrder){
  if(!pattern){items.push(sep);continue}
  for(const b of buttons)if(!used.has(b)&&pattern.test(b.textContent.trim())){used.add(b);items.push(toItem(b))}
 }
 const rest=buttons.filter(b=>!used.has(b)&&b.textContent.trim());
 if(rest.length)items.push(sep,...rest.map(toItem));
 return items;
}
function openComponentMenu(card,x,y){
 // Let the card refresh Move Up/Down states, then hide its inline list.
 const toggle=card.querySelector(':scope>summary .component-menu-toggle'),actions=card.querySelector('.unity-component-menu');
 if(toggle&&actions?.hidden){toggle.dispatchEvent(new MouseEvent('click',{bubbles:false,cancelable:true}))}
 if(actions){actions.hidden=true;toggle?.setAttribute('aria-expanded','false');card.classList.remove('component-menu-open')}
 const items=componentCardItems(card);if(!items.length)return false;
 openUnityContextMenu(x,y,items,'Composant '+(card.dataset.componentTitle||''));return true;
}
function installComponentMenus(){
 window.addEventListener('click',event=>{
  const toggle=event.target.closest?.('.inspector-component>summary .component-menu-toggle');if(!toggle||contextLock)return;
  const card=toggle.closest('.inspector-component');
  event.preventDefault();event.stopImmediatePropagation();
  const r=toggle.getBoundingClientRect();
  contextLock=true;try{openComponentMenu(card,r.left,r.bottom)}finally{contextLock=false}
 },true);
 window.addEventListener('contextmenu',event=>{
  const summary=event.target.closest?.('.inspector-component>summary');
  if(!summary||document.body.classList.contains('hub-open')||event.target.closest('input,textarea,select'))return;
  const card=summary.closest('.inspector-component');
  event.preventDefault();event.stopImmediatePropagation();
  contextLock=true;try{openComponentMenu(card,event.clientX,event.clientY)}finally{contextLock=false}
 },true);
}
let contextLock=false;

function keyboard(event){
 const host=contextHost||hosts().find(d=>d.open);if(!host)return;
 const active=document.activeElement;
 const panel=(host.contains(active)&&active.closest('.unity-menu'))||host.querySelector(':scope>.unity-menu');
 if(active?.tagName==='SUMMARY'&&!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Escape'].includes(event.key))return;
 if(!panel)return;
 const rows=[...panel.querySelectorAll(':scope>.unity-menu-item,:scope>.unity-menu-branch>.unity-menu-item')];
 const index=rows.indexOf(active);
 const move=step=>{if(!rows.length)return;const next=index<0?rows[step<0?rows.length-1:0]:rows[(index+step+rows.length)%rows.length];hideSubsIn(panel);next.focus({preventScroll:true})};
 const top=barHosts(),position=host===contextHost?-1:top.indexOf(host);
 const switchTop=step=>{const next=top[(position+step+top.length)%top.length];host.open=false;next.open=true;requestAnimationFrame(()=>next.querySelector(':scope>.unity-menu .unity-menu-item')?.focus({preventScroll:true}))};
 switch(event.key){
  case 'ArrowDown':event.preventDefault();move(1);break;
  case 'ArrowUp':event.preventDefault();move(-1);break;
  case 'ArrowRight':event.preventDefault();if(active?.classList.contains('has-submenu'))showSub(active.parentElement,true);else if(position>=0)switchTop(1);break;
  case 'ArrowLeft':event.preventDefault();if(panel.classList.contains('unity-submenu')){const branch=panel.parentElement;hideSubsIn(branch.parentElement);branch.firstElementChild.focus({preventScroll:true})}else if(position>=0)switchTop(-1);break;
  case 'Escape':event.preventDefault();event.stopPropagation();if(host===contextHost){closeContextMenu();break}host.open=false;host.querySelector('summary')?.focus();break;
  case 'Enter':case ' ':if(active?.classList.contains('unity-menu-item')){event.preventDefault();active.click()}break;
  case 'Home':case 'End':event.preventDefault();rows[event.key==='Home'?0:rows.length-1]?.focus({preventScroll:true});break;
  default:return;
 }
}

function shortcuts(event){
 const typing=event.target.closest?.('input,textarea,select,[contenteditable="true"]');
 if(typing||document.body.classList.contains('hub-open')||document.querySelector('#blueprintDialog:not([hidden])'))return;
 if(event.defaultPrevented)return;
 const ctrl=event.ctrlKey||event.metaKey,key=event.key.toLowerCase();
 // Unity: Ctrl+Shift+P pause, Ctrl+Alt+P step (Play stays Ctrl+P).
 if(ctrl&&key==='p'&&(event.shiftKey||event.altKey)){event.preventDefault();byId(event.altKey?'editorStep':'editorPause')?.click();return}
 if(ctrl&&event.shiftKey&&key==='n'){event.preventDefault();if(editing())createSceneItem('empty');return}
 if(event.altKey&&event.shiftKey&&!ctrl&&key==='n'){event.preventDefault();if(hasSelection())createEmptyChild();return}
 if(ctrl&&!event.shiftKey&&key==='a'){event.preventDefault();selectAll();return}
 // Unity: Ctrl+Shift+G empty parent, Ctrl+I invert, Shift+C children, Shift+D deselect.
 if(ctrl&&event.shiftKey&&!event.altKey&&key==='g'){event.preventDefault();if(hasSelection())createEmptyParent();return}
 if(ctrl&&!event.shiftKey&&!event.altKey&&key==='i'){if(editing()){event.preventDefault();invertSelection()}return}
 // Not while flying the Scene view (right mouse + WASD, Shift = fast) nor in Play.
 const flying=view3d?.drag?.nav==='look';
 if(!ctrl&&event.shiftKey&&!event.altKey&&key==='p'&&!flying){if(hasParent()){event.preventDefault();selectParent()}return}
 if(!ctrl&&event.shiftKey&&!event.altKey&&key==='c'&&!flying){if(hasChildren()){event.preventDefault();selectChildren()}return}
 if(!ctrl&&event.shiftKey&&!event.altKey&&key==='d'&&!flying){if(editing()&&state.selected.length){event.preventDefault();deselectAll()}return}
 if(event.altKey&&event.shiftKey&&!ctrl&&key==='a'){event.preventDefault();if(hasSelection())toggleActiveState();return}
 if(ctrl&&event.shiftKey&&key==='a'){event.preventDefault();if(hasSelection())openComponentBrowser();return}
 if(ctrl&&key==='f'&&(event.shiftKey||event.altKey)){event.preventDefault();if(hasSelection())(event.altKey?moveToView:alignWithView)();return}
 if(ctrl&&!event.shiftKey&&key==='b'){event.preventDefault();if(editing())byId('exportGame')?.click();return}
 // Unity: Ctrl+Shift+V paste as child of the selected object.
 if(ctrl&&event.shiftKey&&!event.altKey&&key==='v'){if(hasSelection()&&state.selected.length===1){event.preventDefault();pasteAsChild()}return}
 // Windows: Alt+1…7 (Unity uses Ctrl+1…7, which the browser keeps for its tabs).
 const windowIndex=event.altKey&&!ctrl&&!event.shiftKey?['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7'].indexOf(event.code):-1;
 if(windowIndex>=0){event.preventDefault();openWindowShortcut(windowIndex);return}
 if(state.playing||ctrl||event.altKey)return;
 // Unity: Shift+Space maximizes the Scene view; X switches the 3D handle between Local and Global.
 if(event.shiftKey&&event.code==='Space'&&!flying){event.preventDefault();toggleMaximizeScene();return}
 if(!event.shiftKey&&key==='x'&&!flying&&workspace.mode==='3d'){const b=byId('gizmoHandleRotation');if(b){event.preventDefault();b.click()}return}
}
function openWindowShortcut(index){
 const open=[()=>byId('sceneTab')?.click(),()=>byId('gameTab')?.click(),()=>focusPanel('inspectorPanel'),()=>focusPanel('hierarchyPanel','#objects [data-object-id],#objects button'),()=>byId('projectTab')?.click(),()=>byId('animationDockTab')?.click(),()=>byId('consoleTab')?.click()];
 open[index]?.();
}

export function initUnityMenubar(){
 const bar=byId('studioMenus');
 if(!bar||bar.dataset.unityMenubar)return;
 bar.dataset.unityMenubar='true';
 setCreationPivot(sceneViewPivot);document.body.classList.add('unity-menubar');bar.classList.add('unity-menu-scope');
 // Unity's Hierarchy "+" opens the same GameObject creation menu.
 const adoptHierarchy=()=>{
  const create=document.querySelector('details.unity-hierarchy-create:not(.unity-menu-host)');if(!create)return;
  create.classList.add('unity-menu-host','unity-menu-scope');create.dataset.unityMenu='GameObject';
  create.querySelector(':scope>.unity-hierarchy-create-options')?.classList.add('unity-menu-legacy');
 };
 adoptHierarchy();
 if(!document.querySelector('details.unity-hierarchy-create')){const watch=new MutationObserver(()=>{if(document.querySelector('details.unity-hierarchy-create')){adoptHierarchy();watch.disconnect()}});watch.observe(document.body,{childList:true,subtree:true});setTimeout(()=>watch.disconnect(),15000)}
 const arrange=()=>{
  const details=[...bar.querySelectorAll(':scope>details')];
  const label=d=>d.querySelector(':scope>summary')?.textContent.trim();
  details.forEach(adopt);
  const known=details.filter(d=>MENU_ORDER.includes(label(d)));
  const wanted=[...known].sort((a,b)=>MENU_ORDER.indexOf(label(a))-MENU_ORDER.indexOf(label(b)));
  if(wanted.every((d,i)=>d===known[i]))return; // already in Unity order: no DOM write
  const anchor=details.find(d=>!MENU_ORDER.includes(label(d)))||null;
  for(const d of wanted)bar.insertBefore(d,anchor);
 };
 arrange();
 // Other modules move menus after startup; keep the Unity order stable.
 // arrange() writes only when the order is wrong, so it cannot loop.
 new MutationObserver(arrange).observe(bar,{childList:true});
 document.addEventListener('toggle',event=>{
  const host=event.target;
  if(!(host instanceof HTMLDetailsElement)||!host.classList.contains('unity-menu-host'))return;
  if(host.open){renderHost(host);for(const other of hosts())if(other!==host)other.open=false}
 },true);
 // Unity: once a menu is open, hovering another title switches to it.
 bar.addEventListener('pointerover',event=>{
  const summary=event.target.closest('details.unity-menu-host>summary');if(!summary)return;
  const host=summary.parentElement;
  if(!host.open&&barHosts().some(d=>d.open))host.open=true;
 });
 document.addEventListener('keydown',keyboard,true);
 installHierarchyContextMenu();
 installProjectContextMenu();
 installComponentMenus();
 document.addEventListener('keydown',shortcuts);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initUnityMenubar,{once:true});
else initUnityMenubar();
