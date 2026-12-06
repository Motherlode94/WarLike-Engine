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
