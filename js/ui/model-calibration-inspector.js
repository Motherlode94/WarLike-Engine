import {getModelGeometry} from '../assets/real-models-3d.js';
import {calibrateModelScene3d,modelCalibrationSignature3d,modelDimensionMetres3d} from '../core/model-calibration-3d.js';
import {state,replaceEntities,notify} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {gameProject} from '../core/game-project.js';
import {record} from '../core/history.js';
import {inspectorNumber} from '../core/inspector-model.js';
export function renderModelCalibration(root,owner,component){
 if(workspace.mode!=='3d'||!owner.model3dId||owner.meshShape!=='glb')return;
 component(root,'Taille et collision du modèle',body=>{
  const current=document.createElement('p');current.textContent='Dimensions actuelles : '+modelDimensionMetres3d(owner).map(v=>v.toFixed(3)).join(' × ')+' m';body.append(current);
  const row=(text,control)=>{const label=document.createElement('label');label.className='property-row';label.append(document.createTextNode(text),control);body.append(label)};
  const axis=document.createElement('select');axis.setAttribute('aria-label','Axe de calibration');
  for(const [value,text] of [['longest','Plus grande dimension'],['width','Largeur X'],['height','Hauteur Y'],['depth','Profondeur Z']]){const option=document.createElement('option');option.value=value;option.textContent=text;axis.append(option)}row('Dimension de référence',axis);
  const metres=document.createElement('input');metres.type='text';metres.inputMode='decimal';metres.setAttribute('aria-label','Dimension cible en mètres');
  const refresh=()=>{const dimensions=modelDimensionMetres3d(owner);metres.value=String(Number((axis.value==='longest'?Math.max(...dimensions):dimensions[{width:0,height:1,depth:2}[axis.value]]).toFixed(4)))};refresh();axis.onchange=refresh;row('Dimension cible (m)',metres);
  const enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=owner.collider3d?.enabled!==false&&owner.collision3d!==false;enabled.setAttribute('aria-label','Activer la boîte de collision');row('Activer la boîte de collision',enabled);
  const note=document.createElement('p');note.textContent='Rétablit les proportions du GLB et ajuste une boîte englobante. Conserve le centre horizontal et le contact au sol. Le sens avant et les pièces mécaniques restent à régler séparément.';body.append(note);
  const apply=document.createElement('button'),status=document.createElement('small');apply.type='button';apply.textContent='Appliquer la taille et ajuster la boîte';apply.dataset.modelCalibration='apply';status.setAttribute('role','status');body.append(apply,status);
  for(const control of [axis,metres,enabled,apply])control.disabled=state.playing;
  apply.onclick=async()=>{
   if(state.playing)return;
   let target;try{target=inspectorNumber(metres.value);if(target<.01||target>10000)throw Error('Dimension requise : de 0,01 à 10 000 mètres.')}catch(error){status.textContent=error.message;return}
   const project=gameProject.id,scene=state.entities,signature=modelCalibrationSignature3d(owner),options={axis:axis.value,metres:target,enableCollider:enabled.checked};
   apply.disabled=true;status.textContent='Chargement du modèle…';
   try{
    const geometry=await getModelGeometry(owner.model3dId);
    if(state.playing||workspace.mode!=='3d'||gameProject.id!==project||state.entities!==scene||!scene.includes(owner)||!body.isConnected||modelCalibrationSignature3d(owner)!==signature){status.textContent='Calibration annulée : la scène ou le modèle a changé.';return}
    const result=calibrateModelScene3d(scene,owner.id,geometry,options);
    replaceEntities(result.entities,'model-calibration');record('Calibrer la taille et la collision du modèle');notify();
   }catch(error){status.textContent=error.message}
   finally{if(body.isConnected)apply.disabled=state.playing}
  };
 });
}
