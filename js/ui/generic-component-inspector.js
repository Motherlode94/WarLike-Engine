import {bindObjectReferenceDrop,objectReferenceKeys} from './object-reference-drag-drop.js';
import {inspectCombat,inspectCombatDefense,defaultCombat} from '../core/combat-runtime.js';
import {defaultInputActions,inspectInputActions,inputActionDefaults} from '../core/input-actions.js';
// Fallback Inspector for registered data-driven Web components without a
// dedicated editor. Never replace a custom inspector and never mutate in Play.
import {componentChoices,resetObjectComponent,removeObjectComponent,componentRemovalBlockers,validateEditorProperty} from '../core/component-definitions.js';
import {commonInspectorFields,inspectValue,setInspectorValue,inspectorNumber} from '../core/inspector-model.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {defaultGroundVehiclePhysics,validateGroundVehiclePhysics} from '../core/ground-vehicle-rapier.js';
import {defaultAirplanePhysics,defaultHelicopterPhysics} from '../core/aircraft-flight-physics.js';
import {orthographicSizeForLegacyZoom} from '../core/scene-camera-2d.js';

export function editCustomInputAction(config,name,binding,previous=null){
 if(!config||typeof config!=='object'||config.customActions!=null&&(typeof config.customActions!=='object'||Array.isArray(config.customActions)))return {ok:false,error:'Le registre existant doit être conservé et corrigé avant édition.'};
 const actions=config.customActions||{};
 if(typeof name!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name)||['constructor','prototype','__proto__'].includes(name))return {ok:false,error:'Nom : lettre initiale, puis lettres, chiffres, _ ou - (64 caractères).'};
 if(name!==previous&&(Object.hasOwn(inputActionDefaults,name)||Object.hasOwn(actions,name)))return {ok:false,error:'Ce nom est déjà utilisé ou réservé à une commande native.'};
 if(previous!=null&&!Object.hasOwn(actions,previous))return {ok:false,error:'Action d’origine introuvable.'};
 if(previous==null&&Object.keys(actions).length>=64)return {ok:false,error:'64 actions personnalisées maximum dans cet éditeur.'};
 if(typeof binding!=='string'||inspectInputActions({...defaultInputActions(),forward:binding}).length)return {ok:false,error:'Entre une à huit touches ou commandes de manette valides, séparées par des virgules.'};
 const next={...actions};if(previous!=null&&previous!==name)delete next[previous];Object.defineProperty(next,name,{value:binding.trim(),enumerable:true,writable:true,configurable:true});config.customActions=next;return {ok:true};
}
export function removeCustomInputAction(config,name){if(!config?.customActions||Array.isArray(config.customActions)||!Object.hasOwn(config.customActions,name))return false;delete config.customActions[name];return true;}
const inputLabels={enabled:'Commandes activées',replaceDefaults:'Remplacer les touches par défaut',forward:'Avancer',backward:'Reculer',left:'Gauche',right:'Droite',sprint:'Courir',jump:'Sauter',dodge:'Esquiver',interact:'Interagir',handbrake:'Frein à main',crouch:'S’accroupir',flashlight:'Lampe'};
function customInputEditor(body,config){
 const section=document.createElement('section');section.className='custom-input-actions';section.append(text('h4','Actions personnalisées'));
 const actions=config.customActions;
 if(actions!=null&&(typeof actions!=='object'||Array.isArray(actions))){section.append(text('p','Le registre existant est conservé ; son format ne permet pas cette édition.'));body.append(section);return;}
 const row=(name='',binding='',fresh=false)=>{
  const line=document.createElement('div');line.className='custom-input-action-row';line.dataset.actionName=name;
  const key=document.createElement('input'),value=document.createElement('input'),save=document.createElement('button'),error=document.createElement('p');key.value=name;value.value=String(binding);key.maxLength=64;value.maxLength=256;
  key.setAttribute('aria-label',fresh?'Nouvelle action':'Nom de l’action '+name);value.setAttribute('aria-label',fresh?'Touches de la nouvelle action':'Touches de l’action '+name);key.placeholder='ex. utiliser';value.placeholder='ex. v, gamepad0:button2';save.type='button';save.textContent=fresh?'Ajouter l’action':'Enregistrer '+name;error.setAttribute('role','alert');
  key.disabled=value.disabled=save.disabled=state.playing;
  save.onclick=()=>{if(state.playing)return;const result=editCustomInputAction(config,key.value.trim(),value.value,fresh?null:name);if(!result.ok){error.textContent=result.error;return;}record('Input : '+(fresh?'ajouter':'modifier')+' une action');notify();};line.append(key,value,save);
  if(!fresh){const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer '+name;remove.disabled=state.playing;remove.onclick=()=>{if(!state.playing&&removeCustomInputAction(config,name)){record('Input : supprimer une action');notify()}};line.append(remove);}
  line.append(error);section.append(line);
 };
 for(const [name,binding] of Object.entries(actions||{}))row(name,binding);row('','',true);body.append(section);
}
const dedicated=new Set([
 'webScripts','warScripts','sequence','animatorGraph',
 'collider2d','rigidbody2d','joint2d','effector2d','controller2d','collider3d','rigidbody3d','joint3d',
 'controller3d','cameraRig','sceneCamera3d','uiCanvas','uiRect','uiElement','stats','inventory','ai',
 'adventure','adventureInteractable','survival','survivalNode','survivalWorld',
 'superhero','rpgProgression','fxEmitter','simulationNode','tacticalUnit'
]);
// Extension components declare a typed schema in their manifest. The fallback
// Inspector honours it (enum choices, number limits, colour format) so an edit
// can never store a value the manifest itself would reject. Stored values that
// already break the schema are displayed and kept untouched (WL-COMPAT-001).
export function extensionPropertyMeta(definition,path){
 if(!definition?.extension||!Array.isArray(path)||path.length!==1)return null;
 const properties=definition.properties;
 if(!properties||typeof properties!=='object'||!Object.hasOwn(properties,path[0]))return null;
 const meta=properties[path[0]];
 return meta&&typeof meta==='object'&&typeof meta.type==='string'?meta:null;
}
export function validateExtensionEdit(definition,path,value){
 const meta=extensionPropertyMeta(definition,path);
 return meta?validateEditorProperty(meta,value):value;
}
export function extensionNumberHint(meta){
 if(meta?.type!=='number')return '';
 const min=Number.isFinite(meta.min),max=Number.isFinite(meta.max);
 return min&&max?'Entre '+meta.min+' et '+meta.max:min?'Minimum '+meta.min:max?'Maximum '+meta.max:'';
}
const text=(tag,value,cls='')=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e};
export function genericComponentDefinitions(entity,mode,rendered=[]){
 const present=new Set(rendered);
 return componentChoices(mode).filter(d=>!dedicated.has(d.id)&&
   entity?.[d.id]!=null&&!present.has(d.id)&&
   entity[d.id]&&typeof entity[d.id]==='object'&&!Array.isArray(entity[d.id]));
}
export function renderGenericComponents(root,entity){
 const shown=[...root.querySelectorAll(':scope>.inspector-component')]
  .map(card=>card.dataset.componentKey).filter(Boolean);
 for(const definition of genericComponentDefinitions(entity,workspace.mode,shown)){
  const card=document.createElement('details');
  card.className='inspector-component';
  card.dataset.componentKey=definition.id;
  card.dataset.componentTitle=definition.name;
  const summary=text('summary',definition.name);
  const body=document.createElement('div');body.className='component-content';
  // Fields added to a component later appear on older data too; nothing is
  // written until the user edits one (WL-COMPAT-001).
  let defaults={};try{defaults=definition.create?.()||{}}catch{}
  const data=entity[definition.id],view=defaults&&typeof defaults==='object'&&!Array.isArray(defaults)?{...defaults,...data}:data;
  const fields=commonInspectorFields([view]);
  for(const path of fields){
   if(definition.id==='inputActions'&&path[0]==='customActions')continue;
   if(definition.id==='combat'){const shared=['enabled','mode','inputEnabled','attackKey','attackAction','damage','range','cooldown'],specific=entity.combat.mode==='firearm'?['automatic','magazineSize','initialAmmo','initialReserve','reloadDuration','reloadKey','reloadAction']:entity.combat.mode==='magic'?['windup','spell','maxMana','initialMana','manaCost','manaRegen','projectileSpeed','blastRadius']:['windup','arc','staminaCost'];if(Object.hasOwn(defaultCombat(),path[0])&&![...shared,...specific].includes(path[0]))continue;}
   const value=inspectValue(view,path),missing=path.length===1&&!Object.hasOwn(data,path[0]);
   if(!['boolean','string','number'].includes(typeof value))continue;
   const row=document.createElement('div');row.className='property-row';
   const name=text('label',definition.fieldLabels?.[path.join('.')]||(definition.id==='inputActions'?inputLabels[path[0]]:null)||path.join(' · '));
   const fieldOptions=definition.fieldOptions?.[path.join('.')];
   const meta=extensionPropertyMeta(definition,path);
   const enumOptions=meta?.type==='enum'&&Array.isArray(meta.options)?meta.options.filter(option=>typeof option===typeof value):null;
   const choices=definition.fieldChoices?.[path.join('.')]||(enumOptions?.length?(enumOptions.includes(value)?enumOptions:[...enumOptions,value]):null);
   const cameraMode=Array.isArray(fieldOptions)||['sceneCamera3d','camera2d'].includes(definition.id)&&path.length===1&&path[0]==='mode';
   const reference=objectReferenceKeys.includes(path.at(-1))&&typeof value==='number';
   const input=document.createElement(cameraMode||choices||reference?'select':'input');
   if(reference){
    const key=path.at(-1),others=['sourceId','connectedId'].includes(key)?state.entities.filter(o=>o.id!==entity.id):state.entities;
    const objects=[{id:0,name:key==='connectedId'?'Aucun · point du monde':'Aucun'},...others];if(value&&!objects.some(o=>o.id===value))objects.push({id:value,name:'Référence manquante'});
    for(const object of objects){const option=document.createElement('option');option.value=String(object.id);option.textContent=object.name+' · #'+object.id;input.append(option)}
    bindObjectReferenceDrop(input);
   }else if(cameraMode){
    const modes=Array.isArray(fieldOptions)?fieldOptions:definition.id==='camera2d'?[['fixed','Fixed · position dans la scène'],['follow','Follow · suivre la cible']]:[['fixed','Fixed · caméra libre'],['thirdPerson','Third Person · orbite / souris'],['follow','Follow (ancien mode)'],['firstPerson','First Person · joueur']];
    for(const [kind,label] of modes){
     const option=document.createElement('option');option.value=kind;option.textContent=label;input.append(option);
    }
   }else if(choices){for(const choice of choices){const option=document.createElement('option');option.value=String(choice);option.textContent=enumOptions&&!enumOptions.includes(choice)?choice+' · valeur hors schéma':String(choice);input.append(option)}}else input.type=typeof value==='boolean'?'checkbox':typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?'color':'text';
   if(!cameraMode&&typeof value==='number')input.inputMode='decimal';
   if(typeof value==='boolean')input.checked=value;else input.value=String(value);
   const hint=extensionNumberHint(meta);if(hint)input.title=hint;
   input.setAttribute('aria-label',name.textContent);input.disabled=state.playing;if(definition.id==='inputActions')input.setAttribute('aria-label',inputLabels[path[0]]||path.join(' · '));
   input.onchange=()=>{
    try{
     let next=typeof value==='boolean'?input.checked:
       typeof value==='number'?inspectorNumber(input.value):input.value;
     if(meta)next=validateExtensionEdit(definition,path,next);
     if(definition.id==='combat'){const candidate=structuredClone(entity.combat);setInspectorValue([candidate],path,next);const errors=inspectCombat(candidate);if(errors.length)throw Error(errors.join(' '));}
     if(definition.id==='combatDefense'){const candidate=structuredClone(entity.combatDefense);setInspectorValue([candidate],path,next);const errors=inspectCombatDefense(candidate);if(errors.length)throw Error(errors.join(' '));}
     if(missing&&typeof next===typeof value)entity[definition.id][path[0]]=next;
     else if(!setInspectorValue([entity[definition.id]],path,next))throw Error('Propriété non modifiable');
     record('Inspector : '+definition.name+' · '+path.join('.'));notify();
    }catch(error){if(input.setCustomValidity){input.setCustomValidity(error.message);input.reportValidity?.()}}
   };
   input.oninput=()=>input.setCustomValidity?.('');
   row.append(name,input);body.append(row);
  }
  if(definition.id==='combat'){body.append(text('p','Portée en unités de scène (64 = 1 m en 3D). Commandes automatiques : désactive-les si un script ou Blueprint déclenche les attaques.'));const errors=inspectCombat(entity.combat);if(errors.length)body.append(text('p',errors.join(' ')));}
  if(definition.id==='inputActions')customInputEditor(body,entity.inputActions);
  if(definition.id==='camera2d'&&entity.camera2d.sizeMode!=='orthographic'){
   // Explicit, reversible conversion: same framing as now, then fixed like Unity.
   const section=document.createElement('section');section.className='camera2d-size-migration';
   section.append(text('p','Zoom ancien : la zone visible dépend de la taille de la fenêtre. Unity garde une hauteur fixe (Orthographic Size).'));
   const button=document.createElement('button');button.type='button';button.textContent='Passer en Orthographic Size (cadrage actuel)';button.disabled=state.playing;
   button.onclick=()=>{
    if(state.playing)return;
    const height=document.getElementById('canvas')?.clientHeight||720;
    entity.camera2d.orthographicSize=orthographicSizeForLegacyZoom(entity.camera2d.zoom,height);
    entity.camera2d.sizeMode='orthographic';record('Camera 2D : Orthographic Size');notify();
   };
   section.append(button);body.append(section);
  }
  if(definition.id==='aircraftPhysics'){
   const section=document.createElement('section');section.className='aircraft-physics-inspector';
   const heading=text('h4','Aircraft Physics · Rapier 3D');section.append(heading);
   const row=document.createElement('div');row.className='property-row';
   const label=text('label','Type de véhicule aérien');
   const select=document.createElement('select');
   for(const [value,name] of [['airplane','Avion · ailes fixes'],['helicopter','Hélicoptère · rotor']]){
    const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);
   }
   select.value=entity.aircraftPhysics.kind;select.disabled=state.playing;
   select.onchange=()=>{
    if(state.playing)return;
    entity.aircraftPhysics={...(select.value==='helicopter'?defaultHelicopterPhysics():defaultAirplanePhysics()),enabled:true};
    if(entity.rigidbody3d)entity.rigidbody3d.mass=entity.aircraftPhysics.mass;
    record('Aircraft : changer type '+select.value);notify();
   };
   row.append(label,select);section.append(row);
   section.append(text('p','Rapier requis. Les commandes aircraftInput (throttle, collective, pitch, roll, yaw) seront connectées à l’Input Manager dans la prochaine étape.'));
   body.append(section);
  }
  if(definition.id==='groundVehiclePhysics'){
   const config=entity.groundVehiclePhysics,group=document.createElement('section');
   group.className='ground-vehicle-physics-inspector';
   const heading=text('h4','Ground Vehicle Physics · Rapier 3D');group.append(heading);
   const kindRow=document.createElement('div');kindRow.className='property-row';
   const kindLabel=text('label','Profil du véhicule');const kind=document.createElement('select');
   for(const [value,label] of [['car','Voiture · 4 roues'],['truck','Camion · 6 roues'],['tracked','Blindé · chenilles']]){
    const option=document.createElement('option');option.value=value;option.textContent=label;kind.append(option);
   }
   kind.value=config.kind;kind.disabled=state.playing;
   kind.onchange=()=>{
    if(state.playing||!['car','truck','tracked'].includes(kind.value))return;
    entity.groundVehiclePhysics=defaultGroundVehiclePhysics(kind.value);
    // Keep Rigidbody mass and chassis profile in sync on explicit profile change.
    if(entity.rigidbody3d)entity.rigidbody3d.mass=entity.groundVehiclePhysics.mass;
    record('Véhicule : choisir profil '+kind.value);notify();
   };
   kindRow.append(kindLabel,kind);group.append(kindRow);
   group.append(text('p','Le moteur de la scène doit utiliser Rapier. Suspension et roues utilisent des mètres, kg et newtons.'));
   const columns=[['radius','Rayon (m)',.1,2],['restLength','Longueur ressort (m)',.05,3],
    ['travel','Course (m)',0,2],['spring','Ressort (N/m)',1,200000],
    ['damper','Amortissement',0,50000],['grip','Adhérence',0,5]];
   const wheels=config.wheels||[];
   wheels.forEach((mount,index)=>{
    const details=document.createElement('details');details.className='vehicle-wheel-editor';
    details.append(text('summary','Roue '+(index+1)+' · '+(mount.side<0?'gauche':'droite')));
    const inner=document.createElement('div');inner.className='component-content';
    for(const [key,label,min,max] of columns){
     const row=document.createElement('div');row.className='property-row';
     const caption=document.createElement('label');caption.textContent=label;
     const input=document.createElement('input');input.type='number';input.step='any';input.min=String(min);input.max=String(max);
     input.value=String(mount.wheel[key]);input.disabled=state.playing;
     input.setAttribute('aria-label','Roue '+(index+1)+' · '+label);
     input.onchange=()=>{
      if(state.playing)return;
      const value=Number(input.value);
      if(!Number.isFinite(value)||value<min||value>max){input.setCustomValidity('Valeur hors limites');input.reportValidity();return}
      const previous=mount.wheel[key];mount.wheel[key]=value;
      const errors=validateGroundVehiclePhysics(config);
      if(errors.length){mount.wheel[key]=previous;input.setCustomValidity(errors.join('; '));input.reportValidity();return}
      input.setCustomValidity('');record('Roue '+(index+1)+' : '+key);notify();
     };
     row.append(caption,input);inner.append(row);
    }
    details.append(inner);group.append(details);
   });
   const errors=validateGroundVehiclePhysics(config);
   if(errors.length)group.append(text('p','Configuration invalide : '+errors.join('; ')));
   body.append(group);
  }
  // Navigation waypoints are structured data: offer proper Inspector controls
  // instead of pretending the generic scalar field editor can edit arrays.
  if(definition.id==='navigationAgent'){
   const group=document.createElement('div');group.className='navigation-waypoint-editor';
   group.append(text('strong','Points de passage · unités de scène'));
   const points=entity.navigationAgent?.waypoints||[];
   points.forEach((point,index)=>{
    const row=document.createElement('div');row.className='property-row';
    row.append(text('span','Point '+(index+1)));
    for(const axis of ['x','y']){
     const field=document.createElement('input');field.type='number';field.step='any';
     field.value=String(point[axis]);field.disabled=state.playing;
     field.setAttribute('aria-label','Point '+(index+1)+' · '+axis.toUpperCase());
     field.onchange=()=>{
      const value=Number(field.value);
      if(!Number.isFinite(value))return;
      if(state.playing)return;
      point[axis]=value;record('Navigation : modifier point '+(index+1));notify();
     };row.append(field);
    }
    const removePoint=text('button','−');removePoint.type='button';removePoint.title='Supprimer ce point';
    removePoint.disabled=state.playing;removePoint.onclick=()=>{
     if(state.playing)return;points.splice(index,1);record('Navigation : supprimer point');notify();
    };
    row.append(removePoint);group.append(row);
   });
   const addPoint=text('button','Ajouter point de passage');addPoint.type='button';
   addPoint.disabled=state.playing||points.length>=64;addPoint.onclick=()=>{
    if(state.playing||points.length>=64)return;
    points.push({x:Number(entity.x)||0,y:Number(entity.y)||0});
    record('Navigation : ajouter point');notify();
   };
   group.append(addPoint);body.append(group);
  }
  if(!fields.length&&definition.id!=='navigationAgent')body.append(text('p','Ce composant contient des données complexes. Utilise son éditeur spécialisé ou la configuration de son extension.'));
  const actions=document.createElement('div');actions.className='warlike-component-actions';
  const reset=text('button','Réinitialiser'),remove=text('button','Supprimer');
  reset.type=remove.type='button';
  reset.disabled=state.playing;
  const blockers=componentRemovalBlockers(entity,definition.id);
  remove.disabled=state.playing||blockers.length>0;
  if(blockers.length)remove.title='Requis par : '+blockers.join(', ');
  reset.onclick=()=>{if(state.playing)return;if(resetObjectComponent(entity,definition.id)){record('Réinitialiser '+definition.name);notify()}};
  remove.onclick=()=>{if(state.playing)return;if(removeObjectComponent(entity,definition.id)){record('Supprimer '+definition.name);notify()}};
  actions.append(reset,remove);body.append(actions);card.append(summary,body);root.append(card);
 }
}
