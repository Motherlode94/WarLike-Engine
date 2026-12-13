import {buildReusableAnimationLibrary,animationCategories} from '../core/animation-library.js';
import {getModelGeometry,model3dById} from '../assets/real-models-3d.js';
import {applyScriptSave,newId} from '../../script-editor/core.js';
import {compileWarScript} from '../../script-editor/warscript.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {saveProject} from '../core/project-hub.js';
import {openProceduralModelWindow} from './procedural-model-window.js';
import {installPrefabDrops} from './prefab-drag-drop.js';
import {installAssetHierarchyDrops,materialDragType} from './asset-hierarchy-drop.js';
// WarLike Editor project documents. Authoring assets are versioned project-local
// JSON documents; no implied runtime support until an importer consumes the type.
import {gameProject} from '../core/game-project.js';
import {normalizeGameCursor} from '../core/pointer-state.js';
import {readUiFontFile,registerUiFont} from '../core/ui-layout-components.js';
import {mountEditorBehaviorAssets} from './editor-behavior-drag-drop.js';
import {mountAnimatorControllerProjectAssets,createNativeAnimatorControllerFromSelection} from './project-animator-assets.js';
// Editor-only copies of the tested example sources; parity checked by unit tests.
export const animationScriptExamples=[
 {
  "name": "AnimatorParameters.wls",
  "source": "using UnityEngine;\npublic class AnimatorParameters : MonoBehaviour {\n public float pace = 0f;\n public bool active = false;\n void Update() {\n  Animator a = GetComponent<Animator>();\n  a.SetFloat(\"pace\", pace);\n  a.SetBool(\"active\", active);\n }\n}\n"
 },
 {
  "name": "AnimatorStateMonitor.wls",
  "source": "using UnityEngine;\npublic class AnimatorStateMonitor : MonoBehaviour {\n public bool idle;\n public float progress;\n public float duration;\n public bool looping;\n public bool transition;\n void Update() {\n  Animator a = GetComponent<Animator>();\n  AnimatorStateInfo info = a.GetCurrentAnimatorStateInfo(0);\n  idle = info.IsName(\"idle\");\n  progress = info.normalizedTime;\n  duration = info.length;\n  looping = info.loop;\n  transition = a.IsInTransition(0);\n }\n}\n"
 },
 {
  "name": "GripSettings.wls",
  "source": "using UnityEngine;\npublic class GripSettings : MonoBehaviour {\n public bool gripEnabled = false;\n public Vector3 gripOffset = new Vector3(0f, 0f, 0f);\n public Vector3 gripRotation = new Vector3(0f, 0f, 0f);\n public float gripWeight = 1f;\n public float rotationWeight = 1f;\n void Start() {\n  Animator a = GetComponent<Animator>();\n  a.SetGripOffset(gripOffset);\n  a.SetGripRotation(gripRotation);\n  a.SetGripWeight(gripWeight);\n  a.SetGripRotationWeight(rotationWeight);\n  a.SetGripEnabled(gripEnabled);\n }\n}\n"
 }
];
export function importAnimationScriptExample(project,name){
 const example=animationScriptExamples.find(e=>e.name===name);
 if(!example)throw Error('Exemple inconnu.');
 const folder='Animation';
 if(project.scripts?.some(s=>s.name===name&&s.folder===folder))throw Error('Ce script existe déjà dans Animation ; aucune donnée écrasée.');
 const compiled=compileWarScript(example.source);
 if(!compiled.ok)throw Error('Exemple non compilable.');
 return applyScriptSave(project,{baseRevision:0,script:{id:newId(),name,folder,source:example.source}}).script;
}
const types={
 folder:{label:'Dossier',data:{children:[]}},
 scene:{label:'Scène',data:{entities:[],camera:{x:0,y:0,zoom:1},mode:'3d'}},
 material:{label:'Material',data:{shader:'standard',color:'#ffffff',metallic:0,roughness:.8}},
 physicMaterial:{label:'Physic Material',data:{friction:.5,restitution:0}},
 // Legacy placeholder format retained solely for reading older local documents.
 animatorController:{label:'Animator Controller (ancien document)',data:{parameters:[],states:[],transitions:[]}},
 animationClip:{label:'Animation Clip',data:{duration:1,loop:true,curves:[]}},
 avatarMask:{label:'Avatar Mask',data:{bones:[]}},
 audioMixer:{label:'Audio Mixer',data:{groups:[{name:'Master',gain:1}]}},
 renderTexture:{label:'Render Texture',data:{width:1024,height:1024,format:'rgba8'}},
 spriteAtlas:{label:'Sprite Atlas',data:{sprites:[]}},
 timeline:{label:'Timeline',data:{tracks:[],duration:10}},
 terrainLayer:{label:'Terrain Layer',data:{diffuse:null,normal:null,tileSize:[10,10]}},
 prefab:{label:'Prefab',data:{entities:[],rootId:null}},
 shaderGraph:{label:'Shader Graph',data:{nodes:[],connections:[]}}
};
export const projectCreateTypes=types;
const key=()=>`warlike.editor.assets.v1:${encodeURIComponent(gameProject.id||'untitled')}`;
const clone=value=>JSON.parse(JSON.stringify(value));
export function listProjectDocuments(){
 try{const result=JSON.parse(localStorage.getItem(key())||'[]');return Array.isArray(result)?result.filter(a=>a&&types[a.type]&&typeof a.id==='string'):[]}catch{return []}
}
function persist(items){localStorage.setItem(key(),JSON.stringify(items))}
export function createProjectDocument(type){
 if(type==='animatorController')throw Error('Utilise la ressource native Animator Controller du projet.');
 if(!types[type])throw Error('Type de document inconnu');
 const items=listProjectDocuments();
 const prefix=types[type].label;
 let suffix=1;while(items.some(a=>a.name===prefix+' '+suffix))suffix++;
 const asset={id:globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2),type,name:prefix+' '+suffix,version:1,createdAt:new Date().toISOString(),data:clone(types[type].data)};
 items.push(asset);persist(items);document.dispatchEvent(new Event('warlike:project-documents-changed'));return asset;
}
export function removeProjectDocument(id){
 const before=listProjectDocuments(),after=before.filter(a=>a.id!==id);
 if(after.length===before.length)return false;persist(after);document.dispatchEvent(new Event('warlike:project-documents-changed'));return true;
}
export function downloadProjectDocument(asset){
 const blob=new Blob([JSON.stringify(asset,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=asset.name.replace(/[^a-z0-9_.-]+/gi,'-')+'.warlike.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
// Read-only catalogue of models referenced by the current scene; no automatic asset imports.
export function animationSceneModelIds(entities,isRegistered=model3dById){
 return [...new Set(entities.map(o=>o.model3dId||(typeof o.assetId==='string'&&isRegistered(o.assetId)?o.assetId:null)).filter(id=>typeof id==='string'&&id.trim()))];
}
function openAnimationCatalogue(){
 if(document.getElementById('animationCatalogueDialog'))return;
 const dialog=document.createElement('dialog');dialog.id='animationCatalogueDialog';dialog.style.cssText='width:min(760px,90vw);max-height:80vh;overflow:auto;color:inherit;background:var(--panel-bg,#292929);border:1px solid #666;padding:12px';
 const heading=document.createElement('h3');heading.textContent='Bibliothèque d’animations GLB · scène actuelle';
 const close=document.createElement('button');close.type='button';close.textContent='Fermer';close.onclick=()=>dialog.close();
 const search=document.createElement('input');search.type='search';search.placeholder='Rechercher un clip ou un modèle';search.setAttribute('aria-label','Rechercher une animation');
 const category=document.createElement('select');category.setAttribute('aria-label','Catégorie animation');
 for(const name of animationCategories){const option=document.createElement('option');option.value=name;option.textContent=name;category.append(option)}
 const status=document.createElement('p');status.setAttribute('role','status');
 const list=document.createElement('div');list.style.cssText='max-height:52vh;overflow:auto';
 const models=[],errors=[];let loading=true;
 const draw=()=>{
  const rows=buildReusableAnimationLibrary(models,{query:search.value,category:category.value});
  status.textContent=(loading?'Chargement… · ':'')+rows.length+' clips · '+errors.length+' modèles indisponibles. Catégories et boucles indicatives, retargeting non vérifié.';
  list.replaceChildren();
  for(const row of rows.slice(0,500)){
   const line=document.createElement('div');line.style.cssText='padding:5px;border-bottom:1px solid #555';
   line.textContent=row.name+' · '+row.modelId+' · '+row.duration.toFixed(2)+' s · '+row.category;
   list.append(line);
  }
  if(rows.length>500){const more=document.createElement('p');more.textContent='500 premiers résultats ; affinez la recherche.';list.append(more)}
  if(errors.length){const detail=document.createElement('p');detail.textContent='Indisponibles : '+errors.join(', ');list.append(detail)}
 };
 search.oninput=draw;category.onchange=draw;
 dialog.append(heading,close,search,category,status,list);
 document.body.append(dialog);
 const cancel=()=>{if(dialog.open)dialog.close()};
 document.addEventListener('warlike:project-opened',cancel);
 dialog.addEventListener('close',()=>{document.removeEventListener('warlike:project-opened',cancel);dialog.remove()},{once:true});
 dialog.showModal();draw();
 const ids=animationSceneModelIds(state.entities);
 void (async()=>{
  for(const modelId of ids){
   if(!dialog.isConnected||!dialog.open)return;
   try{if(!model3dById(modelId))throw Error('Modèle absent');const geometry=await getModelGeometry(modelId);if(geometry.rig)models.push({modelId,rig:geometry.rig});}
   catch{errors.push(modelId)}
   if(dialog.isConnected&&dialog.open)draw();
  }
  loading=false;if(dialog.isConnected&&dialog.open)draw();
 })();
}
// Keep settings out of the fixed-height dock strip: a native dialog is not clipped by it.
export function mountProjectSettingsDialog(toolbar,sections){
 const trigger=document.createElement('button');trigger.type='button';trigger.id='warlikeProjectSettingsTrigger';trigger.className='warlike-project-settings-trigger';trigger.textContent='Paramètres assets…';trigger.title='Assets / Fonts, Audio Mixer et Game Cursor';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','warlikeProjectSettings');
 const dialog=document.createElement('dialog');dialog.id='warlikeProjectSettings';dialog.className='warlike-project-settings';dialog.setAttribute('aria-labelledby','warlikeProjectSettingsTitle');
 const header=document.createElement('header'),title=document.createElement('h3'),close=document.createElement('button');
 title.id='warlikeProjectSettingsTitle';title.textContent='Paramètres des ressources';close.type='button';close.textContent='Fermer';close.onclick=()=>dialog.close();header.append(title,close);
 dialog.append(header,...sections);document.body.append(dialog);toolbar.append(trigger);
 trigger.onclick=()=>{if(!dialog.open)dialog.showModal()};
 const dismiss=()=>{if(dialog.open)dialog.close()};
 document.addEventListener('warlike:project-opened',dismiss);
 document.addEventListener('warlike:hub-auth',dismiss);
 return dialog;
}
export function mountProjectCreateBrowser(){
 const host=document.querySelector('#projectContent'),toolbar=document.querySelector('#projectPanel > .bottom-tabs');if(!toolbar||!host)return;
 const menu=document.createElement('button');menu.type='button';menu.id='warlikeProjectCreateTrigger';menu.className='warlike-project-create';menu.textContent='＋ Créer un asset';menu.setAttribute('aria-expanded','false');
 const options=document.createElement('div');options.className='warlike-project-create-options';
 for(const [type,definition] of Object.entries(types)){
  if(type==='animatorController')continue;
  const button=document.createElement('button');button.type='button';button.textContent=definition.label;
  button.onclick=()=>{try{createProjectDocument(type);closeMenu()}catch(error){window.alert('Création impossible : '+error.message)}};
  options.append(button);
 }
 const animator=document.createElement('button');animator.type='button';animator.textContent='Animator Controller';
 animator.title='Créer une véritable ressource Animator Controller depuis le GameObject sélectionné.';
 animator.onclick=()=>{
  try{createNativeAnimatorControllerFromSelection();closeMenu()}
  catch(error){window.alert('Création impossible : '+error.message)}
 };
 options.prepend(animator);
 const catalogue=document.createElement('button');catalogue.type='button';catalogue.textContent='Bibliothèque d’animations GLB…';
 catalogue.onclick=()=>{closeMenu();openAnimationCatalogue()};options.prepend(catalogue);
 for(const example of animationScriptExamples){
  const button=document.createElement('button');button.type='button';button.textContent='Animation / '+example.name;
  button.onclick=()=>{
   closeMenu();
   if(state.playing){window.alert('Arrêter Play avant de créer un script.');return}
   const previous=gameProject.scripts;
   try{
    gameProject.scripts=[...(previous||[])];
    importAnimationScriptExample(gameProject,example.name);
    if(!saveProject())throw Error('Sauvegarde impossible.');
    record('Importer '+example.name);notify();
    document.dispatchEvent(new Event('warlike:project-documents-changed'));
   }catch(error){gameProject.scripts=previous;window.alert(error.message)}
  };
  options.append(button);
 }
 // A 3D model built from a recipe of parameters (procedural-model-window.js): a GLB asset and its prefab.
 const procedural=document.createElement('button');procedural.type='button';procedural.textContent='Modèle procédural 3D…';procedural.dataset.createKind='procedural-model';
 procedural.title='Générer un modèle 3D à partir d’une recette paramétrable (clôture, colonne, arbre, rocher…)';
 procedural.onclick=()=>{closeMenu();openProceduralModelWindow().catch(error=>window.alert('Modèle procédural : '+error.message))};
 options.prepend(procedural);
 // The Project dock clips overflow; a top-layer popover keeps the native
 // menu interactive without changing dock dimensions or breaking other panels.
 options.hidden=true;let open=false;
 const closeMenu=()=>{open=false;options.hidden=true;options.style.display='none';menu.setAttribute('aria-expanded','false')};
 const placeMenu=()=>{
  const r=menu.getBoundingClientRect(),width=240;
  options.style.position='fixed';options.style.zIndex='99999';
  options.style.left=Math.max(8,Math.min(window.innerWidth-width-8,r.right-width))+'px';
  options.style.top=Math.max(8,Math.min(window.innerHeight-90,r.bottom+4))+'px';
  options.style.width=width+'px';
 };
 menu.onclick=()=>{
  if(open){closeMenu();return}
  placeMenu();open=true;options.hidden=false;options.style.display='block';
  menu.setAttribute('aria-expanded','true');
 };
 document.addEventListener('pointerdown',event=>{
  if(open&&!menu.contains(event.target)&&!options.contains(event.target))closeMenu();
 });
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&open)closeMenu()});
 options.addEventListener('click',event=>{if(event.target.closest('button'))closeMenu()});
 // Keep only the trigger inside the clipped Project dock: even a popover
 // must not inherit an ancestor <details> content box or its overflow.
 toolbar.append(menu);document.body.append(options);
 const panel=document.createElement('section');panel.className='warlike-project-documents';
 const heading=document.createElement('h4');heading.textContent='Documents du projet';panel.append(heading);
 const list=document.createElement('div');list.className='warlike-project-document-list';panel.append(list);
 host.querySelector('.asset-body')?.before(panel);
 // Keep the draggable project-owned Controllers in the always-visible Project dock.
 // Import/library panels can overflow the inner Project content area.
 mountAnimatorControllerProjectAssets(toolbar);
 const fonts=document.createElement('details');fonts.className='warlike-project-font-assets';
 const fontHeading=document.createElement('summary');fontHeading.textContent='Assets / Fonts';
 const fontImport=document.createElement('input');fontImport.type='file';fontImport.accept='.woff2,.ttf,.otf';fontImport.setAttribute('aria-label','Importer Font Asset');
 const variant=document.createElement('select');variant.setAttribute('aria-label','Variante de police');
 for(const name of ['Regular','Bold','Italic','Bold Italic']){const opt=document.createElement('option');opt.value=name;opt.textContent=name;variant.append(opt)}
 const fontList=document.createElement('div'),fontMessage=document.createElement('p');
 fonts.append(fontHeading,fontImport,variant,fontMessage,fontList);
 const redrawFonts=()=>{
  fontImport.disabled=variant.disabled=state.playing; fontList.replaceChildren();
  for(const a of gameProject.fontAssets||[]){if(!a?.id||!a?.name)continue;const row=document.createElement('div');row.textContent=a.name+' · '+(a.variant||'Regular');row.dataset.fontAssetId=a.id;fontList.append(row)}
 };
 fontImport.onchange=async()=>{
  const file=fontImport.files?.[0],registry=gameProject.fontAssets,projectId=gameProject.id,style=variant.value;
  if(!file||state.playing)return;
  try{const data=await readUiFontFile(file);
   if(state.playing||gameProject.id!==projectId||gameProject.fontAssets!==registry||!fontImport.isConnected)return;
   registerUiFont(gameProject,{...data,variant:style});record('Importer Font Asset');notify();fontMessage.textContent='Police disponible dans Inspector.';
  }catch(error){fontMessage.textContent=error.message}finally{fontImport.value=''}
 };
 for(const type of ['warlike:change','warlike:project-opened','warlike:project-documents-changed'])document.addEventListener(type,redrawFonts);
 redrawFonts();
 const mixer=document.createElement('details'),mixerHeading=document.createElement('summary'),mixerList=document.createElement('div'),addGroup=document.createElement('button');
 mixerHeading.textContent='Audio Mixer';addGroup.type='button';addGroup.textContent='＋ Groupe audio';mixer.append(mixerHeading,addGroup,mixerList);
 const mixerChanged=label=>{record(label);notify()};
 const redrawMixer=()=>{
  const groups=gameProject.audioMixerGroups||[];
  addGroup.disabled=state.playing||groups.length>=32;mixerList.replaceChildren();
  for(const g of groups){
   const row=document.createElement('div'),name=document.createElement('input'),gain=document.createElement('input'),mute=document.createElement('input'),remove=document.createElement('button'),muteLabel=document.createElement('label');
   name.type='text';name.maxLength=80;name.value=g.name;name.setAttribute('aria-label','Nom du groupe '+g.name);
   gain.type='range';gain.min='0';gain.max='1';gain.step='.01';gain.value=String(g.gain);gain.setAttribute('aria-label','Volume '+g.name);gain.title=Math.round(g.gain*100)+' %';
   mute.type='checkbox';mute.checked=g.mute;muteLabel.append(mute,document.createTextNode(' Muet'));remove.type='button';remove.textContent='Supprimer';
   for(const input of [name,gain,mute,remove])input.disabled=state.playing;
   const valid=()=>!state.playing&&gameProject.audioMixerGroups.includes(g);
   name.onchange=()=>{if(valid()){g.name=name.value.trim()||g.id;mixerChanged('Nom groupe audio')}};
   gain.onchange=()=>{if(valid()){g.gain=Number(gain.value);mixerChanged('Volume groupe audio')}};
   mute.onchange=()=>{if(valid()){g.mute=mute.checked;mixerChanged('Mute groupe audio')}};
   remove.onclick=()=>{if(valid()&&window.confirm('Supprimer '+g.name+' ? Les sources associées utiliseront le Master.')){gameProject.audioMixerGroups=gameProject.audioMixerGroups.filter(x=>x!==g);mixerChanged('Supprimer groupe audio')}};
   row.append(name,gain,muteLabel,remove);mixerList.append(row);
  }
 };
 addGroup.onclick=()=>{
  if(state.playing||gameProject.audioMixerGroups.length>=32)return;
  const name=window.prompt('Nom du groupe audio (ex. Music, SFX, UI)','Music')?.trim();if(!name)return;
  gameProject.audioMixerGroups.push({id:'group-'+newId(),name:name.slice(0,80),gain:1,mute:false});mixerChanged('Créer groupe audio');
 };
 for(const type of ['warlike:change','warlike:project-opened','warlike:project-documents-changed'])document.addEventListener(type,redrawMixer);
 redrawMixer();
 const cursor=document.createElement('details'),cursorHeading=document.createElement('summary');cursorHeading.textContent='Game Cursor';cursor.append(cursorHeading);
 const cursorInputs={};
 for(const [key,label,type] of [['assetId','Cursor · ID asset 2D','text'],['hotspotX','Hotspot X · px','number'],['hotspotY','Hotspot Y · px','number'],['visible','Visible','checkbox']]){
  const row=document.createElement('label'),input=document.createElement('input');input.type=type;input.setAttribute('aria-label',label);
  if(type==='number'){input.min='0';input.max='127';input.step='1'}else if(type==='text')input.maxLength=160;
  row.append(document.createTextNode(label+' '),input);cursor.append(row);cursorInputs[key]=input;
  input.onchange=()=>{if(state.playing)return;gameProject.cursor=normalizeGameCursor({...gameProject.cursor,[key]:type==='checkbox'?input.checked:type==='number'?Number(input.value):input.value.trim()});record('Game Cursor '+key);notify()};
 }
 const redrawCursor=()=>{const value=normalizeGameCursor(gameProject.cursor);for(const [key,input] of Object.entries(cursorInputs)){input.disabled=state.playing;if(input.type==='checkbox')input.checked=value[key];else input.value=String(value[key])}};
 for(const type of ['warlike:change','warlike:project-opened','warlike:project-documents-changed'])document.addEventListener(type,redrawCursor);
 redrawCursor();
 mountProjectSettingsDialog(toolbar,[fonts,mixer,cursor]);
 mountEditorBehaviorAssets(toolbar);
 installPrefabDrops();installAssetHierarchyDrops();
 function draw(){
  const assets=listProjectDocuments();panel.hidden=!assets.length;list.replaceChildren();
  for(const asset of assets){
   const row=document.createElement('div');row.className='warlike-project-document';
   const name=document.createElement('span');name.textContent=asset.name;
   const download=document.createElement('button');download.type='button';download.textContent='Exporter';download.title='Télécharger le document JSON éditable';download.onclick=()=>downloadProjectDocument(asset);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer';remove.title='Supprimer ce document du projet';remove.onclick=()=>{if(confirm('Supprimer '+asset.name+' ?'))removeProjectDocument(asset.id)};
   // Unity: drag a Material onto a GameObject (Hierarchy row, Scene view or Inspector).
   if(asset.type==='material'){row.draggable=true;row.title='Glisser sur un objet pour appliquer ce matériau';row.addEventListener('dragstart',event=>{event.dataTransfer.setData(materialDragType,JSON.stringify({id:asset.id,name:asset.name,data:asset.data}));event.dataTransfer.effectAllowed='copy'})}
   row.append(name,download,remove);list.append(row);
  }
 }
 document.addEventListener('warlike:project-documents-changed',draw);
 document.addEventListener('warlike:project-opened',draw);
 draw();
}
