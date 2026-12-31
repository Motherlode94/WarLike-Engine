// Project/Assets lists the canonical project-owned Animator Controllers, not
// editor-only placeholder documents. Linked scene objects follow published revisions while retaining runtime snapshots.
import {renameNativeAnimationAsset,removeNativeAnimationAsset,nativeAnimationLinkStatus,synchronizeNativeAnimationLink,updateNativeAnimationAsset,nativeAnimationDragType,applyNativeAnimationDrop,nativeAnimationAssets,createNativeAnimationAsset,duplicateNativeAnimationAsset,importNativeAnimationAsset,assignNativeAnimationAsset} from '../core/native-animation-assets.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {gameProject} from '../core/game-project.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {toWorld} from '../core/camera.js';
import {view3d} from '../core/viewport-3d.js';
import {
 animatorControllerAssets,createAnimatorControllerAsset,assignAnimatorControllerAsset,assignAnimatorControllerToMany,
 removeAnimatorControllerAsset,validateAnimatorControllerAsset,animatorControllerDiagnostics
} from '../core/animator-controller-assets.js';

export const animatorControllerDragType='application/x-warlike-animator-controller';

export function applyAnimatorControllerToSelection(project,objects,controllerId,{confirmReplace=()=>false}={}){
 const targets=[...new Set((objects||[]).filter(Boolean))];
 if(!targets.length)throw Error('Sélectionne au moins un GameObject dans Hierarchy (Ctrl+clic pour plusieurs soldats).');
 if(!animatorControllerAssets(project).some(a=>a.id===controllerId))throw Error('Animator Controller absent du projet actif.');
 const result=assignAnimatorControllerToMany(project,targets,controllerId,{
  confirmReplace:replacing=>confirmReplace(replacing,controllerId)
 });
 return result.assigned.length>0;
}
export function applyAnimatorControllerToObject(project,object,controllerId,{confirmReplace=()=>false}={}){
 if(!object||typeof controllerId!=='string'||!controllerId)throw Error('GameObject ou Controller manquant.');
 if(!animatorControllerAssets(project).some(a=>a.id===controllerId))throw Error('Animator Controller absent du projet actif.');
 if(object.animatorGraph&&!confirmReplace(object,controllerId))return false;
 assignAnimatorControllerAsset(project,object,controllerId,{shared:true});
 return true;
}

export function controllerDropId(event){
 const types=Array.from(event?.dataTransfer?.types||[]);
 return types.includes(animatorControllerDragType)?event.dataTransfer.getData(animatorControllerDragType):null;
}

export function installAnimatorControllerDrop(target,resolveObject){
 if(!target)return;
 target.addEventListener('dragover',event=>{
  if(state.playing||!Array.from(event.dataTransfer?.types||[]).includes(animatorControllerDragType)||!resolveObject())return;
  event.preventDefault();event.dataTransfer.dropEffect='copy';
 });
 target.addEventListener('drop',event=>{
  const id=controllerDropId(event);
  if(id===null||state.playing)return;
  event.preventDefault();event.stopPropagation();
  const object=resolveObject();
  if(!object)return;
  try{
   const changed=applyAnimatorControllerToObject(gameProject,object,id,{
    confirmReplace:()=>window.confirm('Remplacer le graphe Animator de « '+object.name+' » par ce Controller ? Ses clips, Avatar et autres composants restent conservés.')
   });
   if(changed){state.selected=[object.id];record('Assigner Animator Controller depuis Project/Assets');notify()}
  }catch(error){window.alert('Animator Controller : '+error.message)}
 });
}

// Resolve the target at the drop point. Never fall back to the selected object.
export function pickAnimatorSceneTarget2d(entities,point){
 return [...entities].reverse().find(o=>o.editorHidden!==true&&o.visible!==false&&
  point.x>=o.x&&point.x<=o.x+o.w&&point.y>=o.y&&point.y<=o.y+o.h)||null;
}
export function pickAnimatorSceneTarget3d(clientX,clientY){
 // The editor's existing pickAt uses actual GLB triangles where available,
 // including animated vertices; boxes are fallback for unloaded geometry.
 return typeof view3d.pickAt==='function'?view3d.pickAt(clientX,clientY):null;
}
export function resolveAnimatorSceneTarget(event,canvas,mode=workspace.mode){
 if(!canvas||state.playing)return null;
 const rect=canvas.getBoundingClientRect();
 if(!rect.width||!rect.height||event.clientX<rect.left||event.clientX>rect.right||
    event.clientY<rect.top||event.clientY>rect.bottom)return null;
 if(mode==='3d')return pickAnimatorSceneTarget3d(event.clientX,event.clientY);
 const point=toWorld({
  x:(event.clientX-rect.left)*canvas.clientWidth/rect.width,
  y:(event.clientY-rect.top)*canvas.clientHeight/rect.height
 });
 return pickAnimatorSceneTarget2d(state.entities,point);
}
export function installAnimatorControllerSceneDrop(){
 for(const [mode,selector] of [['2d','#canvas'],['3d','#canvas3d']]){
  const canvas=document.querySelector(selector);
  if(!canvas)continue;
  canvas.addEventListener('dragover',event=>{
   if(state.playing||workspace.mode!==mode||!Array.from(event.dataTransfer?.types||[]).includes(animatorControllerDragType))return;
   if(!resolveAnimatorSceneTarget(event,canvas,mode))return;
   event.preventDefault();event.dataTransfer.dropEffect='copy';
  });
  canvas.addEventListener('drop',event=>{
   const id=controllerDropId(event);
   if(state.playing||workspace.mode!==mode||id===null)return;
   event.preventDefault();event.stopPropagation();
   const object=resolveAnimatorSceneTarget(event,canvas,mode);
   if(!object)return; // Empty scene space must not affect any GameObject.
   try{
    const changed=applyAnimatorControllerToObject(gameProject,object,id,{
     confirmReplace:()=>window.confirm('Assigner le Controller à « '+object.name+' » dans Scene View ? Le graphe existant sera remplacé. Avatar, clips et modèle conservés.')
    });
    if(changed){state.selected=[object.id];record('Assigner Animator Controller dans Scene View');notify()}
   }catch(error){window.alert('Animator Controller : '+error.message)}
  });
 }
}

export function createNativeAnimatorControllerFromSelection(){
 if(state.playing)throw Error('Arrête Play avant de créer un Controller.');
 const object=state.entities.find(o=>o.id===state.selected.at(-1));
 if(!object?.animatorGraph)throw Error('Sélectionne un GameObject possédant un Animator.');
 const asset=createAnimatorControllerAsset(gameProject,object,{shared:true});
 record('Créer Animator Controller dans Project/Assets');notify();
 return asset;
}

export async function dropNativeAnimationOnObject(owner,id,{addState=false,x=60,y=120,valid=()=>true}={}){
 if(state.playing||workspace.mode!=='3d'||!owner||!valid())return null;
 const projectId=gameProject.id,sceneId=gameProject.activeSceneId,modelId=owner.model3dId||owner.assetId,asset=nativeAnimationAssets(gameProject).find(a=>a.id===id);
 if(!asset||!modelId)throw Error('Animation ou modèle absent.');
 const target=await getModelGeometry(modelId),source=asset.modelId===modelId?null:await getModelGeometry(asset.modelId);
 if(state.playing||workspace.mode!=='3d'||gameProject.id!==projectId||gameProject.activeSceneId!==sceneId||!state.entities.includes(owner)||(owner.model3dId||owner.assetId)!==modelId||!valid()||!nativeAnimationAssets(gameProject).includes(asset))return null;
 const result=applyNativeAnimationDrop(gameProject,owner,id,target.rig,{sourceRig:source?.rig,addState,x,y});
 record('Déposer animation native');notify();return result;
}
export function installNativeClipDrop(target,resolve){
 if(!target)return;
 target.addEventListener('dragover',e=>{if(!state.playing&&workspace.mode==='3d'&&Array.from(e.dataTransfer?.types||[]).includes(nativeAnimationDragType)&&resolve(e)){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 target.addEventListener('drop',e=>{if(state.playing||workspace.mode!=='3d'||!Array.from(e.dataTransfer?.types||[]).includes(nativeAnimationDragType))return;e.preventDefault();e.stopPropagation();const owner=resolve(e);if(owner)void dropNativeAnimationOnObject(owner,e.dataTransfer.getData(nativeAnimationDragType)).catch(error=>window.alert(error.message));});
}
export function mountAnimatorControllerProjectAssets(host){
 if(!host)return;
 const section=document.createElement('section');section.className='warlike-project-animator-assets';
 const heading=document.createElement('h4');heading.textContent='Animation / Animator Controllers';
 const summary=document.createElement('small');summary.className='warlike-project-animator-summary';
 const diagnostics=document.createElement('button');diagnostics.type='button';diagnostics.className='warlike-project-animator-diagnostics';
 diagnostics.setAttribute('aria-label','Diagnostics des Animator Controllers');
 const list=document.createElement('div');list.className='warlike-project-animator-list';
 section.append(heading,summary,diagnostics,list);host.append(section);
 const redraw=()=>{
  const assets=animatorControllerAssets(gameProject),issues=animatorControllerDiagnostics(gameProject);
  section.hidden=!assets.length&&!issues.length;
  diagnostics.hidden=!issues.length;diagnostics.textContent='⚠ '+issues.length+' diagnostic(s)';
  diagnostics.title=issues.join('\n');diagnostics.onclick=()=>window.alert(issues.join('\n'));
  summary.textContent=assets.length+' Controller(s) du projet · glisser sur un GameObject, ou sélectionner plusieurs soldats (Ctrl+clic) puis cliquer le Controller pour l’assigner à tous';
  list.replaceChildren();
  for(const asset of assets){
   const row=document.createElement('div');row.className='warlike-project-animator-item';
   row.dataset.animatorControllerId=asset.id;
   const handle=document.createElement('button');handle.type='button';handle.className='warlike-project-animator-drag';
   handle.textContent='▷ '+asset.name+' · v'+asset.revision;handle.title='Glisser vers Scene, Hierarchy ou Inspector pour affecter le Controller';
   handle.draggable=!state.playing;handle.disabled=state.playing;
   handle.addEventListener('dragstart',event=>{
    if(state.playing){event.preventDefault();return}
    event.dataTransfer.setData(animatorControllerDragType,asset.id);event.dataTransfer.effectAllowed='copy';
   });
   handle.onclick=()=>{
    if(state.playing)return;
    const objects=state.selected.map(id=>state.entities.find(o=>o.id===id)).filter(Boolean);
    if(!objects.length){window.alert('Sélectionne un ou plusieurs GameObjects dans Hierarchy (Ctrl+clic pour plusieurs soldats).');return}
    try{
     if(applyAnimatorControllerToSelection(gameProject,objects,asset.id,{
      confirmReplace:replacing=>window.confirm('Assigner « '+asset.name+' » à '+objects.length+' objet(s) ('+objects.map(o=>o.name).join(', ')+') ? Le graphe existant de '+replacing.length+' objet(s) sera remplacé, clips et Avatar conservés. Chaque objet reçoit sa propre copie du graphe.')
     })){record('Assigner Animator Controller à '+objects.length+' objet(s)');notify()}
    }catch(error){window.alert('Animator Controller : '+error.message)}
   };
   const rename=document.createElement('button');rename.type='button';rename.textContent='Renommer';rename.disabled=state.playing;
   rename.onclick=()=>{
    const name=window.prompt('Nouveau nom du Controller',asset.name)?.trim();
    if(name==null)return;
    const candidate={...asset,name};
    const errors=validateAnimatorControllerAsset(candidate);
    if(errors.length){window.alert(errors.join('; '));return}
    if(name===asset.name)return;
    asset.name=name;record('Renommer Animator Controller');notify();
   };
   const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer';remove.disabled=state.playing;
   remove.onclick=()=>{
    if(!window.confirm('Supprimer « '+asset.name+' » de Project/Assets ? Les GameObjects conservent leurs graphes et leurs animations.'))return;
    if(removeAnimatorControllerAsset(gameProject,asset.id)){record('Supprimer Animator Controller du projet');notify()}
   };
   row.append(handle,rename,remove);list.append(row);
  }
 };
 document.addEventListener('warlike:change',redraw);
 document.addEventListener('warlike:project-opened',redraw);
 document.addEventListener('warlike:project-documents-changed',redraw);
 // The Inspector element is stable even when its inner controls are replaced.
 const inspector=document.querySelector('#properties');
 if(inspector)installAnimatorControllerDrop(inspector,()=>state.entities.find(o=>o.id===state.selected.at(-1)));
 installNativeClipDrop(inspector,()=>state.entities.find(o=>o.id===state.selected.at(-1)));
 const sceneCanvas=document.querySelector('#canvas3d');installNativeClipDrop(sceneCanvas,e=>resolveAnimatorSceneTarget(e,sceneCanvas,'3d'));
 const clips=document.createElement('section');clips.className='warlike-project-animator-assets';host.append(clips);
 const renderClips=()=>{
  // Skeletal GLB authoring belongs to the 3D workspace; do not resize the 2D tile editor.
  clips.hidden=workspace.mode!=='3d';
  if(clips.hidden){clips.replaceChildren();return;}
  clips.replaceChildren();const h=document.createElement('h4');h.textContent='Animation / Clips natifs';clips.append(h);
  const action=(parent,label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=state.playing;b.onclick=async()=>{if(state.playing)return;try{await fn()}catch(error){window.alert(error.message)}};parent.append(b);return b;};
  action(clips,'Créer depuis un clip de la sélection',()=>{
   const owner=state.entities.find(o=>o.id===state.selected.at(-1)),rows=owner?.animationRig?.clips||[];
   if(!rows.length)throw Error('Sélectionne un GameObject avec un clip squelettique modifiable.');
   const name=window.prompt('Nom exact du clip à sauvegarder : '+rows.map(c=>c.name).join(' · '),rows[0].name);if(name===null)return;
   const clip=rows.find(c=>c.name===name);if(!clip)throw Error('Clip introuvable.');
   createNativeAnimationAsset(gameProject,clip,owner.model3dId||owner.assetId);record('Créer clip natif');notify();
  });
  const input=document.createElement('input');input.type='file';input.accept='.anim,.json';input.hidden=true;clips.append(input);
  action(clips,'Importer .anim',()=>input.click());
  input.onchange=async()=>{const file=input.files?.[0],projectId=gameProject.id;try{if(!file||state.playing)return;if(file.size>8*1024*1024)throw Error('Fichier animation supérieur à 8 Mo.');const data=JSON.parse(await file.text());if(state.playing||gameProject.id!==projectId||!input.isConnected)return;importNativeAnimationAsset(gameProject,data);record('Importer clip natif');notify();}catch(e){window.alert(e.message);}finally{input.value='';}};
  const selected=state.entities.find(o=>o.id===state.selected.at(-1));
  for(const link of selected?.nativeAnimationLinks||[]){
   const status=nativeAnimationLinkStatus(gameProject,selected,link),line=document.createElement('div');line.textContent=link.clipName+' · '+({'current':'À jour','outdated':'Révision disponible','local-edit':'Modifié localement','missing-asset':'Source supprimée','missing-clip':'Clip absent'}[status]);clips.append(line);
   if(status==='outdated')action(line,'Synchroniser',async()=>{
    const projectId=gameProject.id,sceneId=gameProject.activeSceneId,modelId=selected.model3dId||selected.assetId,asset=nativeAnimationAssets(gameProject).find(a=>a.id===link.assetId);
    if(!asset)return;const target=await getModelGeometry(modelId),source=asset.modelId===modelId?null:await getModelGeometry(asset.modelId);
    if(state.playing||gameProject.id!==projectId||gameProject.activeSceneId!==sceneId||!state.entities.includes(selected)||(selected.model3dId||selected.assetId)!==modelId)return;
    if(synchronizeNativeAnimationLink(gameProject,selected,link.clipName,target.rig,{sourceRig:source?.rig})){record('Synchroniser animation native');notify();}
   });
  }
  for(const asset of nativeAnimationAssets(gameProject)){
   const row=document.createElement('div');row.className='warlike-project-animator-item';const title=document.createElement('button');title.type='button';title.className='warlike-project-animator-drag native-animation-drag';title.disabled=state.playing;title.textContent=asset.clip.name+' · '+asset.clip.duration.toFixed(2)+' s · v'+(asset.revision||1);row.append(title);
   title.draggable=!state.playing;title.title='Glisser vers Animator, Inspector ou Scene 3D';title.ondragstart=e=>{if(state.playing||!e.dataTransfer){e.preventDefault();return;}e.dataTransfer.setData(nativeAnimationDragType,asset.id);e.dataTransfer.effectAllowed='copy';};
   action(row,'Assigner',async()=>{const owner=state.entities.find(o=>o.id===state.selected.at(-1)),projectId=gameProject.id;if(!owner)throw Error('Sélectionne un GameObject.');
    const modelId=owner.model3dId||owner.assetId,g=await getModelGeometry(modelId);if(state.playing||gameProject.id!==projectId||!state.entities.includes(owner)||(owner.model3dId||owner.assetId)!==modelId)return;
    assignNativeAnimationAsset(gameProject,owner,asset.id,g.rig);record('Assigner clip natif');notify();});
   action(row,'Créer un état Animator',async()=>{const owner=state.entities.find(o=>o.id===state.selected.at(-1));if(!owner)throw Error('Sélectionne un GameObject.');
    const result=await dropNativeAnimationOnObject(owner,asset.id,{addState:true});
    if(result)window.alert('État « '+result.state.name+' » créé dans l’Animator de « '+owner.name+' ». Ouvre le graphe Animator pour le relier.');});
   action(row,'Renommer',()=>{const name=window.prompt('Nom de la ressource',asset.clip.name);if(name===null)return;renameNativeAnimationAsset(gameProject,asset.id,name);record('Renommer animation native');notify();});
   action(row,'Supprimer',()=>{if(!window.confirm('Supprimer la ressource ? Les copies locales restent intactes.'))return;if(removeNativeAnimationAsset(gameProject,asset.id)){record('Supprimer animation native');notify();}});
   action(row,'Publier depuis sélection',()=>{const owner=state.entities.find(o=>o.id===state.selected.at(-1)),names=owner?.animationRig?.clips?.map(c=>c.name)||[];if(!names.length)throw Error('Aucun clip local.');const name=window.prompt('Clip source : '+names.join(' · '),names[0]);if(name===null||!window.confirm('Publier une nouvelle révision de la ressource ?'))return;updateNativeAnimationAsset(gameProject,asset.id,owner,name);record('Publier révision animation');notify();});
   action(row,'Dupliquer',()=>{duplicateNativeAnimationAsset(gameProject,asset.id);record('Dupliquer clip natif');notify();});
   action(row,'Exporter .anim',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(asset,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=asset.clip.name.replace(/[^a-zA-Z0-9_-]/g,'_')+'.anim';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
   clips.append(row);
  }
 };
 document.addEventListener('warlike:change',renderClips);document.addEventListener('warlike:project-opened',renderClips);document.addEventListener('warlike:project-documents-changed',renderClips);
 renderClips();redraw();return section;
}
