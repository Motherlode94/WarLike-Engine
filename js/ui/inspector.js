import {bindObjectReferenceDrop,objectReferenceKeys} from './object-reference-drag-drop.js';
import {insertInspectorAnimationKey} from '../core/animation-studio.js';
import {animationFields} from '../core/animation-clips.js';
import {createCSharpWebCopy} from '../core/csharp-web-copy.js';
import {renderWebScriptInspector} from './web-script-inspector.js';
import {gameProject} from '../core/game-project.js';
import {animatorControllerAssets,createAnimatorControllerAsset,assignAnimatorControllerAsset,saveAnimatorControllerAsset,animatorControllerOutdated,synchronizeAnimatorControllerAsset} from '../core/animator-controller-assets.js';
import {renderWarScriptInspector} from './war-script-inspector.js';
import {renderGenericComponents} from './generic-component-inspector.js';
import {renderLifeInspector} from './life-inspector.js';
import {renderAdventureInspector} from './adventure-inspector.js';
import {enhanceInspectorDetails} from './inspector-details.js';
import {decorateInspectorComponents} from './inspector-components.js';
import {inspectedObjects,inspectorContext} from './inspector-context.js';
import {inspectorWindowHeader,inspectorDebug,renderInspectorDebug,renderMultipleInspector} from './inspector-window.js';
import {renderInspectorPrefab} from './inspector-prefabs.js';
import {inspectorNumber} from '../core/inspector-model.js';
import {renderAssetInspector,inspectedAsset,initAssetInspection,assetInspectorLock} from './inspector-assets.js';
import {renderBlueprintInstance} from './blueprint-variable-details.js';
import {renderSurvivalInspector} from './survival-inspector.js';
import {renderHeroForgeInspector} from './hero-forge-inspector.js';
import {renderPhysics2d} from './physics-2d-inspector.js';
import {renderSceneHierarchy} from './hierarchy-view.js';
import {renderAnimator3d} from './animator-3d.js';
import {renderEditorCameraInspector} from './editor-camera-inspector.js';
import {renderUiComponentsInspector} from './ui-components-inspector.js';
import {freeAudioAssets} from '../assets/free-game-assets.js';
import {assetCredits} from './asset-credits.js';
import {componentChoices,addObjectComponent,resetObjectComponent,removeObjectComponent,webDataComponentKinds,inspectorComponentRank,validateEditorProperty} from '../core/component-definitions.js';
import {portableComponentKinds} from '../core/runtime-capabilities.js';
import {resetNativeComponent} from '../core/csharp-inspector.js';
import {newSequence} from '../core/logic-sequences.js';
import {finishInspector as finishComponentInspector,openComponentBrowser} from './component-browser.js';
import {threatFactions,threatRelations,threatProfile} from '../core/threat-intelligence.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {scaleOf,sizeOf,sizeForScale} from '../core/transform-scale.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {inspectGameObjectAuthoring,configureRealHumanoidOnObject} from '../core/authoring-readiness.js';
import {listRealGlbAnimationClips,retargetImportedHumanoidClip} from '../core/humanoid-glb-transfer.js';
import {defaultRigidbody3d,applyImpulse3d} from '../core/physics-3d.js';
import {defaultStats,defaultInventory,defaultAi,defaultController,inventoryAdd,inventoryRemove,equipItem} from '../core/gameplay-components.js';
import {renderSequenceEditor} from './logic-sequence-editor.js';
import {workspace} from '../core/workspaces.js';
import {lightTypes,validColor} from '../core/lighting.js';
import {tagsOf,setTags,sceneTags} from '../core/object-tags.js';
import {soundChoices,importSoundFile,previewSound,audioClips} from '../core/audio-sources.js';
import {isProceduralLoop,proceduralLoopLabel} from '../core/procedural-loops.js';
import {isElement,elementDefaults} from '../core/game-elements.js';
import {isHome} from '../core/housing.js';
import {modeDefaults,modeNames,roleNames} from '../core/game-modes.js';
import {defaults as buildingDefaults,getBuilding} from '../assets/buildings.js';
import {availableClips} from '../assets/animation-vfx.js';
import {defaultLogic,eventTypes,actionTypes,conditionTypes} from '../core/visual-logic.js';
import {getAsset} from '../assets/catalog.js';
import {state,active,notify,replaceEntities} from '../core/state.js';
import {record} from '../core/history.js';
import {updateAffineEditorPose3d,updateEditorEntityHierarchy3d,deleteEntitySubtrees,validateBoneSocketTarget3d} from '../core/scene-graph-v2.js';
let inspectorFieldSerial=0;
function deleteInspectedObject(object){if(state.playing)return;const result=deleteEntitySubtrees(state.entities,[object.id]);if(!result.removed.size)return;replaceEntities(result.entities,'inspector');state.selected=state.selected.filter(id=>!result.removed.has(id));record('Supprimer '+object.name+' et ses enfants');notify()}
function field(parent,o,key,label,type='number'){const line=document.createElement('div');line.className='property-row';const name=document.createElement('label');name.textContent=label;const input=document.createElement('input');input.id='inspector-field-'+(++inspectorFieldSerial);name.htmlFor=input.id;input.type=type==='number'?'text':type;if(type==='number')input.inputMode='decimal';input.value=o[key]??(type==='number'?0:'');input.disabled=state.playing;input.onchange=()=>{let v;try{v=type==='number'?inspectorNumber(input.value):input.value;if(['w','h'].includes(key)&&v<=0)throw Error('La dimension doit être positive.');input.setCustomValidity('')}catch(error){input.setCustomValidity(error.message);input.reportValidity();return}o[key]=v;record('Inspector : '+label);notify()};input.oninput=()=>input.setCustomValidity('');line.append(name,input);if(type==='number'&&animationFields.includes(key)){const k=document.createElement('button');k.type='button';k.textContent='◆';k.title='Insérer une image clé dans le clip actif';k.setAttribute('aria-label','Image clé '+label);k.disabled=state.playing;k.onclick=()=>insertInspectorAnimationKey(o,key);line.append(k);line.style.gridTemplateColumns='minmax(0,1fr) minmax(0,1fr) 26px';}parent.append(line)}
const colorsPreset=['#41cdb5','#ffffff','#1b2535','#ef5350','#ff9f43','#ffd166','#74c96c','#4f9ce9','#9b78ef','#e667b4','#926b4c','#9daab5'];
const normalizedHex=value=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value).toLowerCase():'#8195ef';
function colorPalette(parent,o,key,label='Couleur'){
 const root=document.createElement('div');root.className='warlike-color-editor';
 const title=document.createElement('label');title.textContent=label;root.append(title);
 const controls=document.createElement('div');controls.className='warlike-color-controls';
 const picker=document.createElement('input');picker.type='color';picker.value=normalizedHex(o[key]);picker.disabled=state.playing;picker.title='Choisir une couleur';
 const hex=document.createElement('input');hex.type='text';hex.maxLength=7;hex.value=picker.value;hex.disabled=state.playing;hex.spellcheck=false;hex.placeholder='#RRGGBB';hex.setAttribute('aria-label','Couleur hexadécimale');
 const apply=value=>{const candidate=normalizedHex(value);o[key]=candidate;if(key==='color')o.colorCustomized=true;picker.value=candidate;hex.value=candidate;record('Inspector : '+label);notify()};
 picker.addEventListener('input',()=>{o[key]=picker.value;if(key==='color')o.colorCustomized=true;hex.value=picker.value});
 picker.addEventListener('change',()=>apply(picker.value));
 hex.addEventListener('change',()=>{if(!/^#[0-9a-f]{6}$/i.test(hex.value.trim())){hex.value=normalizedHex(o[key]);return}apply(hex.value.trim())});
 controls.append(picker,hex);root.append(controls);
 const palette=document.createElement('div');palette.className='warlike-color-swatches';
 for(const color of colorsPreset){const btn=document.createElement('button');btn.type='button';btn.className='warlike-color-swatch';btn.style.backgroundColor=color;btn.style.setProperty('--swatch-color',color);btn.title=color;btn.setAttribute('aria-label','Appliquer '+color);btn.disabled=state.playing;btn.onclick=()=>apply(color);palette.append(btn)}
 root.append(palette);parent.append(root);
}
function selectField(parent,o,key,label,opts){const line=document.createElement('div');line.className='property-row';const title=document.createElement('label');title.textContent=label;const select=document.createElement('select');select.id='inspector-select-'+(++inspectorFieldSerial);title.htmlFor=select.id;select.disabled=state.playing;for(const value of opts){const option=document.createElement('option');option.value=typeof value==='object'?value.value:value;option.textContent=typeof value==='object'?value.label:value;select.append(option)}select.value=o[key]||(typeof opts[0]==='object'?opts[0].value:opts[0]);select.onchange=()=>{o[key]=typeof o[key]==='number'?Number(select.value):select.value;record('Inspector : '+label);notify()};if(objectReferenceKeys.includes(key))bindObjectReferenceDrop(select);line.append(title,select);parent.append(line)}
function component(parent,title,build){
 const details=document.createElement('details');details.className='inspector-component';details.dataset.componentTitle=title;
 details.open=title==='Transform';
 const summary=document.createElement('summary');const icon=document.createElement('span');icon.className='unity-component-icon';icon.textContent=title==='Transform'?'✥':title.includes('Collider')?'◇':title.includes('Animator')?'▷':title.includes('Renderer')?'▧':title.includes('Audio')?'♫':'▣';summary.append(icon,document.createTextNode(title));
 const body=document.createElement('div');body.className='component-content';
 details.append(summary,body);build(body);parent.append(details);

}
const nativeComponentCatalog={
 'Gameplay / Combat':{Weapon:{damage:25,fireRate:8,magazineSize:30},Damageable:{armor:0,invulnerable:false},Health:{regen:0},Projectile:{speed:30,damage:20,lifetime:5},Rigidbody:{gravity:9.81,restitution:0,friction:.5}},
 'Gameplay / Deathmatch':{Team:{teamId:0,friendlyFire:false},Score:{},Respawn:{delay:5},DeathmatchRules:{matchDuration:600,scoreLimit:25,countdown:3},SpawnPoint:{teamId:-1,radius:1},AmmoPickup:{amount:30},HealthPickup:{healAmount:35},KillZone:{damage:10000},ObjectiveZone:{teamId:-1,captureTime:10}},
 'Movement / AI':{AutoRotate:{speed:90},LinearMotion:{vx:0,vy:0,vz:0},FollowActor:{targetId:1,speed:3,stopDistance:1}},
 'Vehicles / C#':{VehicleController:{maxSpeed:310,acceleration:225,brakeForce:310,turnRate:145,drag:1.15,reverseRatio:.45}},
 'Tactical / C#':{TacticalSquad:{memberIds:[],speed:3,spacing:1.5,followDistance:4}},
 'Genres / C#':{Roleplay:{money:50,reputation:0},RacingRules:{},SimulationEconomy:{money:100,materials:5},RpgProgression:{gold:100},FourXEmpire:{}}
 };

function renderNativeComponents(root,o){
 const definitions=Array.isArray(o.csharpComponents)?o.csharpComponents:[];
 const labels={memberIds:'ID des membres',spacing:'Espacement (m)',followDistance:'Distance de suivi (m)',damage:'Dégâts',fireRate:'Tirs / seconde',magazineSize:'Taille du chargeur',armor:'Armure',invulnerable:'Invulnérable',regen:'Régénération / s',speed:'Vitesse',lifetime:'Durée de vie',gravity:'Gravité',restitution:'Rebond',friction:'Friction',teamId:'Équipe ID',friendlyFire:'Tirs alliés',delay:'Délai (s)',matchDuration:'Durée du match (s)',scoreLimit:'Limite de kills',countdown:'Compte à rebours',radius:'Rayon',amount:'Quantité',healAmount:'Soin',captureTime:'Temps de capture',vx:'Vitesse X',vy:'Vitesse Y',vz:'Vitesse Z',targetId:'ID de la cible',stopDistance:'Distance d’arrêt',maxSpeed:'Vitesse max',acceleration:'Accélération',brakeForce:'Freinage',turnRate:'Direction (°/s)',drag:'Résistance',reverseRatio:'Rapport marche arrière',money:'Crédits',reputation:'Réputation',materials:'Matériaux',gold:'Or'};
 const defaults=Object.assign({},...Object.values(nativeComponentCatalog));
 definitions.forEach((definition,index)=>{
 const card=document.createElement('details');card.className='inspector-component warlike-component-card';card.dataset.componentTitle=definition.kind;card.dataset.nativeIndex=String(index);card._resetNative=()=>{definitions[index]=resetNativeComponent(definition,defaults)};card.dataset.runtime=(webDataComponentKinds.has(definition.kind)||portableComponentKinds.has(definition.kind)&&definition.runtime==='web')?'web':'dotnet';card.open=true;
 const heading=document.createElement('summary');heading.textContent=definition.kind||'Composant';const badge=document.createElement('small');badge.className='component-runtime-badge';badge.textContent=webDataComponentKinds.has(definition.kind)?'Web':'C# local';heading.append(badge);card.append(heading);
 const fields=document.createElement('div');fields.className='warlike-component-fields';
 const keys=Object.keys(defaults[definition.kind]||{});for(const key of Object.keys(definition)){if(!['kind','enabled'].includes(key)&&!keys.includes(key))keys.push(key)}
 for(const key of keys){const row=document.createElement('label');row.className='warlike-component-field';
 const label=document.createElement('span');label.textContent=labels[key]||key;row.append(label);
 const value=definition[key]??defaults[definition.kind]?.[key];
 const reference=['targetId','ownerId','actorId','entityId'].includes(key),input=document.createElement(reference?'select':'input');input.disabled=state.playing;input.setAttribute('aria-label',labels[key]||key);
 if(reference){bindObjectReferenceDrop(input);const objects=[{id:0,name:'Aucun'},...state.entities];if(value&&!objects.some(object=>object.id===value))objects.push({id:value,name:'Référence manquante'});for(const object of objects){const option=document.createElement('option');option.value=String(object.id);option.textContent=object.name+' · #'+object.id;input.append(option)}input.value=String(value||0);input.onchange=()=>{definition[key]=Number(input.value);record('Référence '+definition.kind+' : '+key);notify()}}
 else if(typeof value==='boolean'){input.type='checkbox';input.checked=value;input.onchange=()=>{definition[key]=input.checked;record('Composant '+definition.kind+' : '+key);notify()}}
 else if(Array.isArray(value)){input.type='text';input.value=value.join(', ');input.placeholder='ID séparés par des virgules';input.onchange=()=>{const ids=input.value.trim()?input.value.trim().split(/[\s,;]+/).map(Number):[];if(ids.length>64||ids.some(id=>!Number.isSafeInteger(id)||id<=0)||new Set(ids).size!==ids.length){input.value=(definition[key]??value).join(', ');return}definition[key]=ids;record('Composant '+definition.kind+' : '+key);notify()}}
 else if(typeof value==='number'){input.type='number';input.step='any';input.value=String(value);input.onchange=()=>{if(!input.value.trim()||!Number.isFinite(Number(input.value))){input.value=String(definition[key]??value);return}definition[key]=Number(input.value);record('Composant '+definition.kind+' : '+key);notify()}}
 else {input.type='text';input.value=String(value??'');input.onchange=()=>{definition[key]=input.value;record('Composant '+definition.kind+' : '+key);notify()}}
 row.append(input);fields.append(row);
 }
 if(!keys.length){const empty=document.createElement('small');empty.textContent='Composant sans propriété configurable.';fields.append(empty)}
 const actions=document.createElement('div');actions.className='warlike-component-actions';
 const duplicate=document.createElement('button');duplicate.textContent='Dupliquer';duplicate.disabled=state.playing;duplicate.onclick=()=>{definitions.splice(index+1,0,structuredClone(definition));record('Dupliquer '+definition.kind);notify()};
 const reset=document.createElement('button');reset.textContent='Réinitialiser';reset.disabled=state.playing;reset.onclick=()=>{definitions[index]={kind:definition.kind,...structuredClone(defaults[definition.kind]||{})};record('Réinitialiser '+definition.kind);notify()};
 const remove=document.createElement('button');remove.textContent='Supprimer';remove.disabled=state.playing;remove.onclick=()=>{definitions.splice(index,1);record('Supprimer '+definition.kind);notify()};
 actions.append(duplicate,reset,remove);card.append(fields,actions);root.append(card);
 })
}
function openCSharpEditor(){
 document.dispatchEvent(new CustomEvent('warlike:script-open',{detail:{language:'csharp',entityId:inspectedObjects().at(-1)?.id}}));
}

function finishInspector(root,o,templates){renderWebScriptInspector(root,o,{component});renderWarScriptInspector(root,o,{component});if(o.csharpScript)component(root,'Script C#',body=>{const reference=document.createElement('p');reference.textContent=o.csharpScript.name||'Script C#';const open=document.createElement('button');open.type='button';open.textContent='Ouvrir dans Script Studio';open.onclick=openCSharpEditor;const native=document.createElement('button');native.type='button';native.textContent='Utiliser Play C# natif';native.disabled=state.playing;native.onclick=()=>{gameProject.runtimeBackend='native';record('Play C# natif');notify()};const portable=document.createElement('button');portable.type='button';portable.textContent='Convertir et utiliser WarScript Web';portable.disabled=state.playing||o.csharpScript.enabled===false;const help=document.createElement('p');help.textContent='Conversion du sous-ensemble compatible, sans compilation .NET. Garde le C# original, le désactive sur cet objet et active sa copie WarScript pour Play et export Web. Les API incompatibles bloquent la conversion.';portable.onclick=()=>{if(state.playing)return;try{const result=createCSharpWebCopy(o,gameProject,state.entities);Object.assign(o,result.entity);Object.assign(gameProject,result.project);record('Créer la copie WarScript Web du C#');notify()}catch(error){globalThis.alert?.('Conversion impossible : '+error.message)}};body.append(reference,open,native,help,portable)});renderBlueprintInstance(root,o,component);if(o.animatorGraph)component(root,'Animator',body=>{
 const row=(name,value)=>{const item=document.createElement('div');item.className='inspector-animator-field';
  const label=document.createElement('span');label.textContent=name;
  const current=document.createElement('span');current.textContent=value;current.title=value;item.append(label,current);body.append(item)};
 const choices=animatorControllerAssets(gameProject);
 const selected=document.createElement('select');selected.className='inspector-animator-controller-select';
 selected.setAttribute('aria-label','Animator Controller du projet');
 const empty=document.createElement('option');empty.value='';empty.textContent='Aucun Controller réutilisable';selected.append(empty);
 for(const asset of choices){const option=document.createElement('option');option.value=asset.id;option.textContent=asset.name+' · v'+asset.revision;selected.append(option)}
 selected.value=choices.some(a=>a.id===o.animatorControllerId)?o.animatorControllerId:'';
 selected.disabled=state.playing;body.append(selected);
 const actions=document.createElement('div');actions.className='inspector-animator-actions';
 const assign=document.createElement('button');assign.type='button';assign.textContent='Assigner';
 assign.disabled=state.playing||!choices.length;
 assign.onclick=()=>{
  if(state.playing||!selected.value)return;
  if(o.animatorGraph&&!window.confirm('Assigner ce Controller ? Le graphe actuel de ce GameObject sera remplacé, mais ses clips et son Avatar seront conservés.'))return;
  try{assignAnimatorControllerAsset(gameProject,o,selected.value);record('Assigner Animator Controller');notify()}
  catch(error){window.alert('Animator : '+error.message)}
 };
 const create=document.createElement('button');create.type='button';create.textContent='Créer Controller';
 create.disabled=state.playing;create.onclick=()=>{
  if(state.playing)return;
  try{createAnimatorControllerAsset(gameProject,o,{name:controllerName.value.trim()||o.name+' Controller'});record('Créer Animator Controller réutilisable');notify()}
  catch(error){window.alert('Animator : '+error.message)}
 };
 const update=document.createElement('button');update.type='button';update.textContent='Enregistrer Controller';
 update.disabled=state.playing||!choices.some(a=>a.id===o.animatorControllerId);
 update.onclick=()=>{
  if(state.playing||!window.confirm('Enregistrer les modifications de ce graphe dans le Controller du projet ? Les autres GameObjects conservent leurs versions tant qu’ils ne sont pas réassignés.'))return;
  try{saveAnimatorControllerAsset(gameProject,o);record('Enregistrer Animator Controller');notify()}
  catch(error){window.alert('Animator : '+error.message)}
 };
 const library=document.createElement('details');library.className='inspector-animator-library';
 const summary=document.createElement('summary');summary.textContent='Gérer les Controllers du projet';library.append(summary);
 const controllerName=document.createElement('input');controllerName.type='text';controllerName.maxLength=120;
 controllerName.value=o.name+' Controller';controllerName.setAttribute('aria-label','Nom du nouveau Controller');
 controllerName.disabled=state.playing;library.append(controllerName,create,update);
 const sync=document.createElement('button');sync.type='button';sync.textContent='Synchroniser Controller';
 sync.disabled=state.playing||!animatorControllerOutdated(gameProject,o)||!choices.some(a=>a.id===o.animatorControllerId);
 sync.title='Récupérer la dernière révision du Controller en conservant les clips et l’Avatar du GameObject.';
 sync.onclick=()=>{
  if(state.playing||!window.confirm('Synchroniser depuis le Controller du projet ? Le graphe local sera remplacé, y compris ses modifications non enregistrées. Avatar et clips conservés.'))return;
  try{synchronizeAnimatorControllerAsset(gameProject,o,{confirmed:true});record('Synchroniser Animator Controller');notify()}
  catch(error){window.alert('Animator : '+error.message)}
 };
 actions.append(assign,sync);body.append(actions,library);
 if(animatorControllerOutdated(gameProject,o)){const warning=document.createElement('small');warning.textContent='Controller mis à jour ou absent : réassigne-le pour synchroniser ce GameObject.';body.append(warning)}

 row('Avatar',o.animationRig?.avatar?'Humanoid':'Aucun · choisir un rig');
 const rootMotion=document.createElement('label');rootMotion.className='inspector-animator-root-motion';
 const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=!!o.animationRig?.rootMotion?.enabled;toggle.disabled=state.playing;
 toggle.onchange=()=>{o.animationRig??={enabled:true,clips:[],activeClip:'',playOnStart:false,rootMotion:{enabled:false}};
   o.animationRig.rootMotion??={enabled:false};o.animationRig.rootMotion.enabled=toggle.checked;record('Animator : Root Motion');notify()};
 rootMotion.append(toggle,document.createTextNode('Appliquer Root Motion'));body.append(rootMotion);
 const b=document.createElement('button');b.type='button';b.className='inspector-animator-open';b.textContent='Ouvrir Animator';
 b.onclick=()=>document.dispatchEvent(new CustomEvent('warlike:animator-open',{detail:{id:o.id}}));body.append(b);
});renderLifeInspector(root,o,{component,field,selectField});renderAdventureInspector(root,o,{component,field});renderSurvivalInspector(root,o,{component,field,selectField});renderHeroForgeInspector(root,o,{component,field,selectField,colorPalette});renderUiComponentsInspector(root,o);renderEditorCameraInspector(root,o);renderGenericComponents(root,o);finishComponentInspector(root,o,templates,nativeComponentCatalog,renderNativeComponents,openCSharpEditor);decorateInspectorComponents(root,o);enhanceInspectorDetails(root,o)}
function renderObjectBehaviors(root,owner){
 const entries=[...(owner.sequence?[{index:-1,sequence:owner.sequence}]:[]),...(owner.sequences||[]).map((sequence,index)=>({index,sequence}))];
 for(const entry of entries){
  renderSequenceEditor(root,owner,{sequence:entry.sequence,expanded:false,onChange:(sequence,label)=>{
   if(entry.index<0){if(sequence)owner.sequence=sequence;else delete owner.sequence}
   else if(sequence)owner.sequences[entry.index]=sequence;else owner.sequences.splice(entry.index,1);
   record('Blueprint : '+label);notify();
  }});
  const card=root.lastElementChild;card.dataset.componentTitle='Déclencheur · '+(entry.sequence.name||entry.sequence.event);card.dataset.componentKey='sequence';card.dataset.sequenceIndex=String(entry.index);
  const summary=card.querySelector('summary');summary.textContent=card.dataset.componentTitle;
  const overview=document.createElement('p');overview.className='inspector-behavior-flow';overview.textContent='Événement → Conditions → Instructions';
  const open=document.createElement('button');open.type='button';open.textContent='Ouvrir ce comportement dans Blueprint';open.onclick=()=>document.dispatchEvent(new CustomEvent('warlike:open-behavior',{detail:{ownerId:owner.id,sequenceKey:entry.index<0?owner.id:owner.id+':extra:'+entry.index}}));
  card.querySelector('.component-content').prepend(overview,open);
 }
}
export function renderHierarchy(){renderSceneHierarchy()}
function renderBoneSocketInspector(root,object){
 if(workspace.mode!=='3d')return;
 const details=document.createElement('details');details.className='inspector-component';details.open=Boolean(object.socket3d);
 const heading=document.createElement('summary');heading.textContent='Bone Socket · Attachement animé';details.append(heading);
 const help=document.createElement('p');help.className='notice';help.textContent='Attache cet objet à un os d’un personnage GLB riggé. Les positions sont actualisées depuis l’Animator pendant la lecture.';details.append(help);
 if(!object.socket3d){
  const btn=document.createElement('button');btn.type='button';btn.textContent='+ Ajouter Bone Socket';btn.disabled=state.playing;
  btn.onclick=()=>{object.socket3d={enabled:true,targetId:null,bone:'',offset:[0,0,0],followRotation:true};record('Ajouter Bone Socket');notify()};
  details.append(btn);root.append(details);return;
 }
 const socket=object.socket3d;
 const source=document.createElement('select');source.disabled=state.playing;source.setAttribute('aria-label','GameObject parent du socket');
 const no=document.createElement('option');no.value='';no.textContent='Choisir un personnage riggé';source.append(no);
 for(const e of state.entities.filter(e=>e.id!==object.id&&(e.model3dId||e.assetId))){const opt=document.createElement('option');opt.value=String(e.id);opt.textContent=e.name;source.append(opt)}
 source.value=socket.targetId===null?'':String(socket.targetId);bindObjectReferenceDrop(source);
 const bone=document.createElement('select');bone.disabled=state.playing;bone.setAttribute('aria-label','Os du squelette pour le socket');
 const label=document.createElement('label');label.textContent='GameObject animé';label.append(source);details.append(label);
 const boneLabel=document.createElement('label');boneLabel.textContent='Os de fixation';boneLabel.append(bone);details.append(boneLabel);
 const load=async()=>{
  bone.replaceChildren();const selected=state.entities.find(x=>String(x.id)===String(source.value));
  if(!selected){bone.append(new Option('Sélectionner un modèle',''));return}
  const placeholder=new Option('Chargement des os…','');bone.append(placeholder);
  try{
   const data=await getModelGeometry(selected.model3dId||selected.assetId);
   if(source.value!==String(selected.id))return;
   bone.replaceChildren();
   const nodes=data.rig?.nodes||[];
   if(!nodes.length){bone.append(new Option('Ce GLB ne possède pas de rig',''));return}
   for(const node of nodes){if(!node?.name)continue;const option=new Option(node.name,node.name);bone.append(option)}
   bone.value=socket.bone||bone.options[0]?.value||'';
   if(!bone.value&&bone.options.length)bone.selectedIndex=0;
  }catch(error){bone.replaceChildren();bone.append(new Option('Os indisponibles : '+error.message,''))}
 };
 source.onchange=()=>{const id=source.value?Number(source.value):null;try{validateBoneSocketTarget3d(state.entities,object.id,id)}catch(error){window.alert(error.message);source.value=socket.targetId===null?'':String(socket.targetId);return}socket.targetId=id;socket.bone='';record('Bone Socket : personnage');notify()};
 bone.onchange=()=>{socket.bone=bone.value;record('Bone Socket : os');notify()};
 const offsets=document.createElement('div');offsets.className='property-row';offsets.textContent='Offset (m)';
 for(const [i,axis] of ['X','Y','Z'].entries()){
  const input=document.createElement('input');input.type='number';input.step='.01';input.value=String(socket.offset?.[i]??0);input.disabled=state.playing;input.style.width='30%';input.setAttribute('aria-label','Socket offset '+axis);
  input.onchange=()=>{const value=Number(input.value);if(!Number.isFinite(value))return;socket.offset??=[0,0,0];socket.offset[i]=value;record('Bone Socket : offset '+axis);notify()};
  offsets.append(input);
 }
 details.append(offsets);
 const followLabel=document.createElement('label');followLabel.className='property-row';
 const follow=document.createElement('input');follow.type='checkbox';follow.checked=socket.followRotation!==false;follow.disabled=state.playing;
 follow.setAttribute('aria-label','Hériter de la rotation de l’os');
 follow.onchange=()=>{socket.followRotation=follow.checked;record('Bone Socket : suivre rotation');notify()};
 followLabel.append(follow,document.createTextNode(' Suivre rotation de l’os'));details.append(followLabel);
 const rotation=document.createElement('div');rotation.className='property-row';rotation.textContent='Rotation offset (degrés)';
 for(const [i,axis] of ['X','Y','Z'].entries()){
  const input=document.createElement('input');input.type='number';input.step='1';input.value=String(socket.rotationOffset?.[i]??0);input.disabled=state.playing;
  input.style.width='30%';input.setAttribute('aria-label','Socket rotation '+axis);
  input.onchange=()=>{const value=Number(input.value);if(!Number.isFinite(value))return;socket.rotationOffset??=[0,0,0];socket.rotationOffset[i]=value;record('Bone Socket : rotation '+axis);notify()};
  rotation.append(input);
 }
 details.append(rotation);
 const remove=document.createElement('button');remove.type='button';remove.textContent='Retirer Bone Socket';remove.disabled=state.playing;
 remove.onclick=()=>{delete object.socket3d;record('Retirer Bone Socket');notify()};details.append(remove);root.append(details);
 void load();
}
function renderTypedComponent(root,componentInstance,owner){
 if(!componentInstance||typeof componentInstance!=='object'||!componentInstance.properties||typeof componentInstance.properties!=='object')return;
 const section=document.createElement('details');section.open=true;section.className='inspector-component typed-component';
 const title=document.createElement('summary');title.textContent=componentInstance.name||componentInstance.type||'Component';section.append(title);
 for(const [key,meta] of Object.entries(componentInstance.properties)){
  if(!meta||!['number','boolean','string','color','vector3','enum'].includes(meta.type)||!/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(key)||['__proto__','prototype','constructor'].includes(key))continue;
  const line=document.createElement('div');line.className='property-row';
  const label=document.createElement('label');label.textContent=meta.label||key;line.append(label);
  const apply=value=>{
   try{const validated=validateEditorProperty(meta,value);componentInstance.values??={};componentInstance.values[key]=validated;if(Object.hasOwn(componentInstance,key))componentInstance[key]=structuredClone(validated);if(Object.hasOwn(meta,'value'))meta.value=structuredClone(validated);record('Inspector : '+(componentInstance.name||'Component')+'.'+key);notify()}
   catch(error){console.warn('[WarLike Inspector] Valeur refusée',error)}
  };
  const value=componentInstance.values?.[key]??meta.value??componentInstance[key]??meta.default;
  if(meta.type==='vector3'){
   const group=document.createElement('div');group.style.cssText='display:flex;gap:4px;min-width:0';
   for(const axis of ['x','y','z']){
    const input=document.createElement('input');input.type='number';input.step='any';input.value=String(value?.[axis]??0);input.disabled=state.playing;
    input.setAttribute('aria-label',(meta.label||key)+' '+axis.toUpperCase());input.style.width='33%';
    input.onchange=()=>apply({...value,...componentInstance.values?.[key],[axis]:Number(input.value)});
    group.append(input);
   }line.append(group);
  }else{
   const input=meta.type==='enum'?document.createElement('select'):document.createElement('input');
   if(meta.type==='enum'){
    for(const option of meta.options||[]){const child=document.createElement('option');child.value=String(option);child.textContent=String(option);input.append(child)}
    input.value=String(value??'');
   }else{
    input.type=meta.type==='boolean'?'checkbox':meta.type==='number'?'number':meta.type==='color'?'color':'text';
    if(meta.type==='boolean')input.checked=Boolean(value);
    else input.value=String(value??(meta.type==='color'?'#ffffff':''));
    if(meta.type==='number'){input.step='any';if(Number.isFinite(meta.min))input.min=meta.min;if(Number.isFinite(meta.max))input.max=meta.max}
   }
   input.disabled=state.playing;input.setAttribute('aria-label',meta.label||key);
   input.onchange=()=>apply(meta.type==='boolean'?input.checked:input.value);
   line.append(input);
  }
  section.append(line);
 }
 root.append(section);
}
function mountAuthoringAudit(root,object){
 if(!object.model3dId)return;
 const entry=document.createElement('div');entry.className='inspector-authoring-audit';
 const open=document.createElement('button');open.type='button';open.className='inspector-model-import-button';
 open.textContent='Modèle · Rig / Import…';open.title='Ouvrir les réglages GLB, Avatar et retargeting dans une fenêtre séparée';
 entry.append(open);root.append(entry);
 const section=document.createElement('section');section.className='creative-window warlike-model-import-window';section.id='modelRigImportWindow';section.hidden=true;
 const header=document.createElement('header');const title=document.createElement('strong');title.textContent='Import du modèle · Rig · Animations';
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fermer import du modèle');
 close.onclick=()=>{section.hidden=true;section.remove()};header.append(title,close);
 const scroll=document.createElement('div');scroll.className='creative-body';section.append(header,scroll);
 open.onclick=()=>{document.querySelector('#modelRigImportWindow')?.remove();document.body.append(section);section.hidden=false};
 const heading=document.createElement('h3');heading.textContent='Contrôle modèle · Animator · Gameplay';
 const button=document.createElement('button');button.type='button';
 button.textContent='Analyser le GameObject';button.setAttribute('aria-label','Analyser le modèle GLB, Animator et composants du GameObject');
 const results=document.createElement('div');results.className='inspector-authoring-results';
 results.setAttribute('role','status');results.setAttribute('aria-live','polite');
 button.onclick=async()=>{
  if(button.disabled)return;button.disabled=true;results.replaceChildren();
  results.textContent='Analyse du modèle et de la compatibilité en cours…';
  try{
   const report=await inspectGameObjectAuthoring(object,{mode:workspace.mode});
   if(!section.isConnected)return;
   results.replaceChildren();
   const summary=document.createElement('p');
   summary.textContent=(report.model?`${report.model.triangles} triangles · ${report.model.meshes} surfaces · ${report.model.skins} skins · ${report.model.clips.length} clips GLB · ${report.model.humanoidMapped}/${report.model.humanoidRequired} os requis mappés`:'Aucun modèle GLB à inspecter')+
    ` · ${report.components.length} composants reconnus · ${report.errors} erreur(s) · ${report.warnings} alerte(s)`;
   results.append(summary);
   if(!report.issues.length){const ok=document.createElement('p');ok.textContent='Aucune anomalie détectée par cet audit (test en Play/export toujours nécessaire).';results.append(ok)}
   for(const item of report.issues){const line=document.createElement('p');line.textContent=`[${item.severity.toUpperCase()}] ${item.category} : ${item.message}`;line.dataset.severity=item.severity;results.append(line)}
  }catch(error){results.textContent='Diagnostic indisponible : '+error.message}
  finally{button.disabled=false}
 };
 const avatarButton=document.createElement('button');avatarButton.type='button';
 avatarButton.textContent='Configurer Avatar humanoïde réel';
 avatarButton.disabled=!object.model3dId||state.playing;
 avatarButton.title='N’assigne un Avatar que si le squelette réel contient les os requis et les hiérarchies valides.';
 avatarButton.onclick=async()=>{
  if(state.playing||!object.model3dId)return;
  const replace=Boolean(object.animationRig?.avatar);
  if(replace&&!window.confirm('Remplacer la correspondance d’os humanoïde actuelle ?'))return;
  avatarButton.disabled=true;
  try{
   await configureRealHumanoidOnObject(object,{replace});
   record('Inspector : Avatar humanoïde GLB validé');
   notify();
  }catch(error){results.textContent='Avatar non assigné : '+error.message}
  finally{avatarButton.disabled=state.playing||!object.model3dId}
 };
 const transferGroup=document.createElement('div');transferGroup.className='warlike-glb-retarget-controls';
 const sourceInput=document.createElement('input');sourceInput.type='text';sourceInput.placeholder='ID du modèle GLB source';
 sourceInput.setAttribute('aria-label','Identifiant GLB source');sourceInput.maxLength=160;sourceInput.value=object.model3dId||'';
 const clipsSelect=document.createElement('select');clipsSelect.setAttribute('aria-label','Animation GLB source');clipsSelect.disabled=true;
 const loadClips=document.createElement('button');loadClips.type='button';loadClips.textContent='Lire animations GLB';
 const clipName=document.createElement('input');clipName.type='text';clipName.placeholder='Nom du clip transféré';clipName.maxLength=160;
 clipName.setAttribute('aria-label','Nom animation transférée');
 const fpsInput=document.createElement('input');fpsInput.type='number';fpsInput.min='1';fpsInput.max='60';fpsInput.value='30';
 fpsInput.setAttribute('aria-label','Cadence du retargeting');
 const transfer=document.createElement('button');transfer.type='button';transfer.textContent='Transférer animation humanoïde';
 transfer.disabled=true;
 loadClips.onclick=async()=>{
  clipsSelect.replaceChildren();clipsSelect.disabled=true;transfer.disabled=true;loadClips.disabled=true;
  try{
   const clips=await listRealGlbAnimationClips(sourceInput.value.trim());
   for(const clip of clips){const option=document.createElement('option');option.value=clip.name;option.textContent=clip.name+' · '+clip.duration.toFixed(2)+'s';clipsSelect.append(option)}
   clipsSelect.disabled=clips.length===0;transfer.disabled=!object.model3dId||!clips.length||state.playing;
   results.textContent=clips.length+' vrais clips trouvés dans le GLB source.';
  }catch(error){results.textContent='Import source : '+error.message}
  finally{loadClips.disabled=false}
 };
 transfer.onclick=async()=>{
  if(state.playing||!object.model3dId||!clipsSelect.value)return;
  const name=clipName.value.trim()||clipsSelect.value+' · retarget';
  const exists=object.animationRig?.clips?.some(c=>c.name===name);
  if(exists&&!window.confirm('Remplacer le clip '+name+' existant ?'))return;
  transfer.disabled=true;
  try{
   const result=await retargetImportedHumanoidClip(object,{
    sourceModelId:sourceInput.value.trim(),sourceClipName:clipsSelect.value,
    name,fps:Number(fpsInput.value),replace:exists
   });
   record('Animator : transfert humanoïde '+result.name);
   results.textContent='Clip réel enregistré : '+result.name+' ('+result.channels+' pistes). Configure son état dans Animator avant Play.';
   notify();
  }catch(error){results.textContent='Transfert refusé : '+error.message}
  finally{transfer.disabled=state.playing||clipsSelect.disabled||!object.model3dId}
 };
 const transferTitle=document.createElement('strong');transferTitle.textContent='Retargeting entre modèles GLB';
 transferGroup.append(transferTitle,sourceInput,loadClips,clipsSelect,clipName,fpsInput,transfer);
 scroll.append(heading,button,avatarButton,transferGroup,results);
}
export function renderInspector(){initAssetInspection(renderInspector);const root=document.querySelector('#properties');const objects=inspectedObjects(),o=objects.at(-1),asset=inspectedAsset();const signature=inspectorContext()+':'+(asset?'asset:'+asset.id:objects.map(object=>object.id).join(','));const scroll=root.dataset.inspection===signature?root.scrollTop:0;root.dataset.inspection=signature;root.replaceChildren();inspectorWindowHeader(root,asset?[asset]:objects,asset?assetInspectorLock():{});requestAnimationFrame(()=>{root.scrollTop=scroll});if(asset){if(inspectorDebug())renderInspectorDebug(root,[asset]);else renderAssetInspector(root,asset);return}if(!o){const empty=document.createElement('p');empty.className='inspector-empty';empty.textContent='Sélectionne un GameObject dans Hierarchy ou une ressource dans Project pour afficher ses propriétés.';root.append(empty);return}if(inspectorDebug()){renderInspectorDebug(root,objects);return}if(objects.length>1){renderMultipleInspector(root,objects);return}

const header=document.createElement('div');header.className='inspector-object';
const identity=document.createElement('div');identity.className='unity-object-identity';
const icon=document.createElement('span');icon.className='unity-object-icon';icon.textContent=workspace.mode==='3d'?'◇':'▧';
const visible=document.createElement('input');visible.type='checkbox';visible.checked=o.visible!==false;visible.disabled=state.playing;visible.title='Afficher le rendu de cet objet en Play';visible.setAttribute('aria-label','Afficher le rendu en Play');visible.onchange=()=>{o.visible=visible.checked;record('Rendu en jeu : '+o.name);notify()};
const name=document.createElement('input');name.className='inspector-object-name';name.value=o.name;name.disabled=state.playing;name.title='Nom du GameObject';name.setAttribute('aria-label','Nom du GameObject');name.onchange=()=>{o.name=name.value.trim()||o.name;record('Renommer GameObject');notify()};identity.append(icon,visible,name);
const meta=document.createElement('small');meta.className='unity-object-meta';meta.textContent=o.type+' · #'+o.id;
const labels=document.createElement('div');labels.className='unity-object-labels';
// Tags are the object's groups: several are allowed, separated by commas. Blueprints and WarScript can target a whole tag.
for(const [key,label,value] of [['tags','Tag',tagsOf(o).join(', ')],['layer','Layer',o.layer||'Default'],['hierarchyGroup','Groupe',o.hierarchyGroup||'']]){
 const control=document.createElement('label');control.className='unity-object-metadata-field';
 const title=document.createElement('span');title.textContent=label;
 const input=document.createElement('input');input.type='text';input.value=value;
 input.placeholder=key==='tags'?'Untagged':key==='layer'?'Default':'Aucun';
 input.disabled=state.playing;input.maxLength=key==='tags'?400:80;input.setAttribute('aria-label',label+' du GameObject');
 if(key==='tags'){input.title='Un ou plusieurs tags séparés par des virgules (ex. ennemis, ramassables). Ils servent de groupes : un Blueprint ou un script peut cibler tous les objets d’un tag.';const known=sceneTags(state.entities);if(known.length){const list=document.createElement('datalist');list.id='inspectorTagSuggestions';for(const tag of known){const option=document.createElement('option');option.value=tag;list.append(option)}control.append(list);input.setAttribute('list',list.id)}}
 if(key==='hierarchyGroup')input.title='Dossier de rangement dans la Hierarchy. Pour cibler plusieurs objets depuis un Blueprint ou un script, utilise les tags.';
 input.onchange=()=>{
  const v=input.value.trim().slice(0,80);
  if(key==='tags'){setTags(o,input.value.split(','));input.value=tagsOf(o).join(', ')}
  else if(key==='layer')o.layer=v||'Default';
  else if(v)o.hierarchyGroup=v;else delete o.hierarchyGroup;
  record(label+' du GameObject');notify()
 };
 control.append(title,input);labels.append(control)
}
const staticField=document.createElement('label');staticField.className='unity-object-static-field';
const staticToggle=document.createElement('input');staticToggle.type='checkbox';
staticToggle.checked=o.isStatic===true;staticToggle.disabled=state.playing;
staticToggle.setAttribute('aria-label','Marquer comme statique dans la Hierarchy');
staticToggle.title='Marqueur d’organisation dans l’éditeur ; ne remplace pas le type du Rigidbody';
staticToggle.onchange=()=>{o.isStatic=staticToggle.checked;record('Marquer objet statique : '+o.name);notify()};
staticField.append(staticToggle,document.createTextNode('Statique'));
// Autoload: the object survives scene changes during Play (score keeper, music, game rules).
const persistField=document.createElement('label');persistField.className='unity-object-static-field unity-object-persist-field';
const persistToggle=document.createElement('input');persistToggle.type='checkbox';
persistToggle.checked=o.persistAcrossScenes===true;persistToggle.disabled=state.playing;
persistToggle.setAttribute('aria-label','Garder cet objet d’une scène à l’autre');
persistToggle.title='Persistant (autoload) : pendant le jeu, l’objet passe dans la scène suivante avec ses enfants, ses variables et ses scripts au lieu d’être détruit. Pour un score, une musique ou des règles de partie.';
persistToggle.onchange=()=>{if(persistToggle.checked)o.persistAcrossScenes=true;else delete o.persistAcrossScenes;record((persistToggle.checked?'Rendre persistant : ':'Ne plus rendre persistant : ')+o.name);notify()};
persistField.append(persistToggle,document.createTextNode('Persistant'));
// Unity's active checkbox: the runtime `enabled` flag (gameObject.SetActive). Absent = active.
const activeField=document.createElement('label');activeField.className='unity-object-static-field unity-object-active-field';
const activeToggle=document.createElement('input');activeToggle.type='checkbox';
activeToggle.checked=o.enabled!==false;activeToggle.disabled=state.playing;
activeToggle.setAttribute('aria-label','GameObject actif');
activeToggle.title='Actif (SetActive) : même drapeau que gameObject.SetActive dans les scripts ; un objet inactif est ignoré par le jeu · Alt+Shift+A';
activeToggle.onchange=()=>{if(activeToggle.checked)delete o.enabled;else o.enabled=false;record((activeToggle.checked?'Activer ':'Désactiver ')+o.name);notify()};
activeField.append(activeToggle,document.createTextNode('Actif'));labels.append(activeField,staticField,persistField);
header.append(identity,labels,meta);root.append(header);renderInspectorPrefab(root,o);
component(root,'Transform',body=>{
 const vector=(title,axes,io=null)=>{
  const row=document.createElement('div');row.className='inspector-vector-row';
  const label=document.createElement('strong');label.textContent=title;row.append(label);
  const group=document.createElement('div');group.className='inspector-vector-fields';
  for(const [axis,key] of axes){
   const item=document.createElement('label');item.className='inspector-axis';
   const tag=document.createElement('span');tag.textContent=axis;tag.dataset.axis=axis;
   const input=document.createElement('input');input.type='text';input.inputMode='decimal';const divisor=workspace.mode==='3d'&&!['elevation3d','rotation','rotationX3d','rotationZ3d'].includes(key)?64:1;input.value=io?io.value(key):String(Number(((o[key]??(key==='depth3d'?o.w:0))/divisor).toFixed(3)));input.disabled=state.playing;input.setAttribute('aria-label',title+' '+axis);input.title=io?io.title(key):title==='Rotation'?'Degrés':workspace.mode==='3d'?'Mètres':'Unités de scène';
   input.onchange=()=>{let value;try{value=io?io.parse(key,inspectorNumber(input.value)):inspectorNumber(input.value)*divisor;if(title==='Dimensions'&&value<=0)throw Error('La dimension doit être positive.');input.setCustomValidity('')}catch(error){input.setCustomValidity(error.message);input.reportValidity();return}if(o[key]===value)return;const previous=Array.isArray(o.worldMatrix3d)?[...o.worldMatrix3d]:null,reference=Array.isArray(o.matrixReference3d)?[...o.matrixReference3d]:null;o[key]=value;if(workspace.mode==='3d'){if(previous&&reference)updateAffineEditorPose3d(o,previous,reference);updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set([o.id])});document.dispatchEvent(new CustomEvent('warlike:transform-committed',{detail:{ids:[o.id]}}))}record('Transform '+title+' '+axis);notify()};
   input.oninput=()=>input.setCustomValidity('');item.append(tag,input);group.append(item);
  }
  row.append(group);body.append(row);
 };
 vector('Position',workspace.mode==='3d'?[['X','x'],['Y','elevation3d'],['Z','y']]:[['X','x'],['Y','y']]);
 if(workspace.mode==='3d')vector('Rotation',[['X','rotationX3d'],['Y','rotation'],['Z','rotationZ3d']]);else{
  // 2D: Unity shows the rotation around Z on the same row layout as Position.
  vector('Rotation',[['Z','rotation']]);const row=body.lastElementChild;
  if(animationFields.includes('rotation')){const k=document.createElement('button');k.type='button';k.className='inspector-key-button';k.textContent='◆';k.title='Insérer une image clé dans le clip actif';k.setAttribute('aria-label','Image clé Rotation');k.disabled=state.playing;k.onclick=()=>insertInspectorAnimationKey(o,'rotation');row.querySelector('.inspector-vector-fields').append(k)}
 }
 // Unity shows Scale; sizes stay stored as before (w, h, depth3d), the Scale
 // is size ÷ reference size, and the real size is in each field's tooltip.
 const scaleNow=scaleOf(o,workspace.mode);
 vector('Scale',workspace.mode==='3d'?[['X','w'],['Y','h'],['Z','depth3d']]:[['X','w'],['Y','h']],{
  value:key=>String(scaleNow[key]),
  title:key=>'Taille : '+(workspace.mode==='3d'?(sizeOf(o,key)/64).toFixed(3)+' m':Math.round(sizeOf(o,key))+' px'),
  parse:(key,scale)=>sizeForScale(o,workspace.mode,key,scale)
 });
});
if(workspace.mode==='3d'){
 if(o.collider3d)component(root,'Collider 3D',body=>{
  const enabledRow=document.createElement('label');enabledRow.className='logic-flag';const enabledCheckbox=document.createElement('input');enabledCheckbox.type='checkbox';enabledCheckbox.checked=o.collider3d.enabled!==false;enabledCheckbox.disabled=state.playing;enabledCheckbox.onchange=()=>{o.collider3d.enabled=enabledCheckbox.checked;record('Collider 3D : actif');notify()};enabledRow.append(enabledCheckbox,document.createTextNode(' Collider actif'));body.append(enabledRow);
  selectField(body,o.collider3d,'shape','Forme',[{value:'box',label:'Boîte orientée'},{value:'capsule',label:'Capsule verticale'},{value:'sphere',label:'Sphère'}]);
  for(const [key,label] of [['width','Largeur (m, 0 = auto)'],['height','Hauteur (m, 0 = auto)'],['depth','Profondeur (m, 0 = auto)'],['radius','Rayon (m, 0 = auto)'],['offsetX','Décalage X (m)'],['offsetY','Décalage vertical (m)'],['offsetZ','Décalage Z (m)']])field(body,o.collider3d,key,label);
  const note=document.createElement('p');note.textContent='Rapier utilise la rotation de Transform. En moteur interne, les formes avancées utilisent une boîte de secours.';body.append(note);
 });

 if(o.joint3d)component(root,'Articulation 3D',body=>{
  const j=o.joint3d;selectField(body,j,'kind','Type',[{value:'hinge',label:'Charnière'},{value:'ball',label:'Rotule'},{value:'fixed',label:'Liaison fixe'}]);
  selectField(body,j,'targetId','Corps relié',[{value:'0',label:'Choisir un corps'},...state.entities.filter(e=>e!==o).map(e=>({value:String(e.id),label:e.name}))]);
  for(const [key,label] of [['anchorX','Ancrage local X (m)'],['anchorY','Ancrage local Y (m)'],['anchorZ','Ancrage local Z (m)'],['targetAnchorX','Ancrage cible X (m)'],['targetAnchorY','Ancrage cible Y (m)'],['targetAnchorZ','Ancrage cible Z (m)']])field(body,j,key,label);
  if(j.kind==='hinge'){for(const [key,label] of [['axisX','Axe X'],['axisY','Axe Y'],['axisZ','Axe Z'],['minAngle','Angle minimum (°)'],['maxAngle','Angle maximum (°)']])field(body,j,key,label);j.limitMode??=j.limitsEnabled?'on':'off';selectField(body,j,'limitMode','Limiter la rotation',[{value:'off',label:'Non'},{value:'on',label:'Oui'}]);j.limitsEnabled=j.limitMode==='on'}
  const note=document.createElement('p');note.textContent='Les ancrages sont relatifs au centre des corps, en mètres. Active Rapier ; libère les rotations du Rigidbody pour une charnière ou une rotule.';body.append(note);
 });
}
if(workspace.mode==='3d'&&o.rigidbody3d)component(root,'Rigidbody 3D',body=>{
 if(!o.rigidbody3d){const add=document.createElement('button');add.textContent='＋ Add Rigidbody 3D';add.disabled=state.playing;add.onclick=()=>{o.rigidbody3d=defaultRigidbody3d();record('Add Rigidbody 3D');notify()};body.append(add);return}
 const rb=o.rigidbody3d;
 for(const [key,label] of [['mass','Mass'],['gravity','Gravity'],['restitution','Bounciness (0-1)'],['friction','Friction (0-1)'],['vx','Velocity X'],['vy','Velocity Y'],['vz','Velocity Z']])field(body,rb,key,label);
 for(const [key,label] of [['enabled','Enabled'],['kinematic','Cinématique'],['lockRotations','Verrouiller les rotations'],['ccd','Collision continue (CCD)']]){
  const row=document.createElement('label');row.className='logic-flag';const input=document.createElement('input');input.type='checkbox';input.checked=rb[key]===true;input.disabled=state.playing;input.onchange=()=>{rb[key]=input.checked;record('Rigidbody '+key);notify()};row.append(input,document.createTextNode(label));body.append(row);
 }
 const info=document.createElement('p');info.textContent='Rapier : corps dynamiques, colliders orientés, masse, impulsions, CCD et articulations. Le contrôleur du joueur partage le même monde physique.';body.append(info);

});
if(['horrorAiConfig','horrorHideConfig','horrorFearConfig'].some(key=>o[key]))component(root,'Survival Horror',body=>{
 const configs=[
  ['Horror AI','horrorAiConfig',{enabled:true,visionRange:230,hearingRange:220,chaseSpeed:75,searchSpeed:33,memorySeconds:5},[['visionRange','Vision (distance)'],['hearingRange','Audition (distance)'],['chaseSpeed','Vitesse poursuite'],['searchSpeed','Vitesse recherche'],['memorySeconds','Durée recherche']]],
  ['Cachette','horrorHideConfig',{enabled:true,radius:90},[['radius','Rayon cachette']]],
  ['Zone de peur','horrorFearConfig',{enabled:true,radius:170,strength:12},[['radius','Rayon de peur'],['strength','Intensité']]],
 ];
 for(const [label,key,defaults,properties] of configs){if(!o[key])continue;
  const sub=document.createElement('details');sub.className='inspector-component';
  const heading=document.createElement('summary');heading.textContent=label;sub.append(heading);
  if(!o[key]){const add=document.createElement('button');add.type='button';add.textContent='＋ Ajouter '+label;add.disabled=state.playing;add.onclick=()=>{o[key]={...defaults};record('Game Creator : '+label);notify()};sub.append(add)}
  else{
   const config=o[key];
   const enabled=document.createElement('label');const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=config.enabled!==false;checkbox.disabled=state.playing;
   checkbox.onchange=()=>{config.enabled=checkbox.checked;record('Game Creator : '+label);notify()};enabled.append(checkbox,document.createTextNode(' Actif'));sub.append(enabled);
   for(const [property,title] of properties)field(sub,config,property,title);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer '+label;remove.disabled=state.playing;remove.onclick=()=>{delete o[key];record('Supprimer '+label);notify()};sub.append(remove);
  }
  body.append(sub);
 }
 const help=document.createElement('p');help.textContent='Ces composants sont enregistrés avec le GameObject et utilisés en mode Survival Horror 2D/3D.';body.append(help);
});
if(['worldPoliceConfig','worldInfectedConfig'].some(key=>o[key]))component(root,'Monde ouvert / Survie',body=>{
 const configs=[
 ['Police · Recherche','worldPoliceConfig',{enabled:true,range:450,speed:75},[['range','Distance de poursuite'],['speed','Vitesse patrouille']]],
 ['Infecté · Horde','worldInfectedConfig',{enabled:true,range:300,speed:53},[['range','Distance de détection'],['speed','Vitesse infecté']]],
 ];
 for(const [label,key,defaults,properties] of configs){if(!o[key])continue;
  const section=document.createElement('details');section.className='inspector-component';
  const summary=document.createElement('summary');summary.textContent=label;section.append(summary);
  const cfg=o[key];
  if(!cfg){const add=document.createElement('button');add.type='button';add.textContent='＋ Ajouter '+label;add.disabled=state.playing;add.onclick=()=>{o[key]={...defaults};record('Ajouter '+label);notify()};section.append(add)}
  else{
   const enabled=document.createElement('label');const check=document.createElement('input');check.type='checkbox';check.disabled=state.playing;check.checked=cfg.enabled!==false;check.onchange=()=>{cfg.enabled=check.checked;record('Configurer '+label);notify()};enabled.append(check,document.createTextNode(' Actif'));section.append(enabled);
   for(const [fieldName,title] of properties)field(section,cfg,fieldName,title);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer '+label;remove.disabled=state.playing;remove.onclick=()=>{delete o[key];record('Supprimer '+label);notify()};section.append(remove);
  }
  body.append(section);
 }
 const hint=document.createElement('small');hint.textContent='Police : suit le joueur si wantedLevel > 0. Infecté : suit le joueur à proximité. Les modèles Western, commerces, missions et campements se trouvent dans la bibliothèque Blueprint.';body.append(hint);
});
renderObjectBehaviors(root,o);
 if(o.stats)component(root,'Stats · Santé et endurance',body=>{
  const s=o.stats;for(const [key,label] of [['maxHealth','Vie maximale'],['health','Vie actuelle'],['maxStamina','Endurance maximale'],['stamina','Endurance'],['staminaRegen','Régénération']])field(body,s,key,label);

 });
 if(o.inventory)component(root,'Inventaire',body=>{
  const inv=o.inventory;field(body,inv,'capacity','Emplacements');const row=document.createElement('div');row.className='property-row';
  const item=document.createElement('input');item.placeholder='ID objet (ex: sword)';item.disabled=state.playing;const add=document.createElement('button');add.textContent='＋ Objet';add.disabled=state.playing;add.onclick=()=>{if(inventoryAdd(o,item.value.trim())){record('Inventaire : ajouter');notify()}};row.append(item,add);body.append(row);
  for(const entry of inv.items){const line=document.createElement('div');line.className='property-row';const label=document.createElement('span');label.textContent=entry.id+' ×'+entry.count;line.append(label);
   for(const [slot,title] of [['weapon','Arme'],['armor','Armure']]){const btn=document.createElement('button');btn.textContent=title;btn.disabled=state.playing;btn.onclick=()=>{if(equipItem(o,entry.id,slot)){record('Équiper '+slot);notify()}};line.append(btn)}
   const remove=document.createElement('button');remove.textContent='−';remove.disabled=state.playing;remove.onclick=()=>{inventoryRemove(o,entry.id,1);record('Inventaire : retirer');notify()};line.append(remove);body.append(line)}
  const equipped=document.createElement('small');equipped.textContent='Équipé : '+JSON.stringify(inv.equipment||{});body.append(equipped);
 });
 if(o.ai&&o.ai.enabled!==false&&o.threatIntel){
  component(root,'Identité NPC · fiche enregistrée',body=>{
   const intel=o.threatIntel;
   const editable=(key,label,kind='text')=>field(body,intel,key,label,kind);
   editable('className','Classe','text');
   selectField(body,intel,'faction','Faction',threatFactions);
   selectField(body,intel,'relation','Relation historique',threatRelations);const note=document.createElement('small');note.textContent='Le réglage Relation du composant IA prime sur cette fiche.';body.append(note);
   editable('level','Niveau de danger');
   editable('weakness','Point faible','text');
   const p=state.entities.find(e=>e!==o&&(e.type==='player'||e.playable3d===true));
   const profile=threatProfile(o,p);
   const live=document.createElement('small');
   live.textContent=profile?'État IA : '+profile.state+' · vision : '+(profile.visible?'visible':'non confirmé')+' · détection : '+(profile.detected?'oui':'non')+' · danger : '+profile.severity+'/100':'Fiche NPC enregistrée dans la scène';
   body.append(live);
  });
 }
 if(o.ai)component(root,'IA · Perception et navigation',body=>{
  const ai=o.ai;
  selectField(body,ai,'behavior','Comportement',[...(ai.behavior==null?[{value:'',label:'Historique · perception et poursuite'}]:[]),{value:'idle',label:'Repos'},{value:'patrol',label:'Patrouille'},{value:'follow',label:'Suivre une cible'},{value:'guard',label:'Garde'},{value:'autonomous',label:'Perception et poursuite'}]);
  selectField(body,ai,'relation','Relation',[...(ai.relation==null?[{value:'',label:'Historique · identité / factions'}]:[]),{value:'neutral',label:'Neutre'},{value:'friendly',label:'Allié'},{value:'hostile',label:'Hostile'}]);
  field(body,ai,'followTargetId','Objet à suivre (ID)');field(body,ai,'stoppingDistance','Distance d’arrêt (unités)');
  const liveState=document.createElement('small');liveState.textContent='État courant : '+(ai.state||'idle');body.append(liveState);
  field(body,o,'aiFaction','Faction personnalisée (optionnel)','text');
  for(const [key,label] of [['detection','Rayon détection'],['fieldOfView','Champ de vision (°)'],['memoryDuration','Mémoire cible (s)'],['searchDuration','Recherche sur place (s)'],['attackRange','Portée attaque'],['attackDamage','Dégâts'],['attackCooldown','Cooldown'],['speed','Vitesse'],['patrolRadius','Rayon patrouille'],['pathCellSize','Taille cellule A*'],['repathInterval','Recalcul chemin (s)']])field(body,ai,key,label);
  const flag=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=ai.enabled!==false;cb.disabled=state.playing;cb.onchange=()=>{ai.enabled=cb.checked;record('IA activée');notify()};flag.append(cb,document.createTextNode(' IA activée'));body.append(flag);
  const sightLabel=document.createElement('label');const sightCb=document.createElement('input');sightCb.type='checkbox';sightCb.checked=ai.requireLineOfSight===true;sightCb.disabled=state.playing;sightCb.onchange=()=>{ai.requireLineOfSight=sightCb.checked;record('IA : détection masquée par obstacles');notify()};sightLabel.append(sightCb,document.createTextNode(' Vision bloquée par les obstacles'));body.append(sightLabel);
  const pathLabel=document.createElement('label');const pathCb=document.createElement('input');pathCb.type='checkbox';pathCb.checked=ai.pathfinding!==false;pathCb.disabled=state.playing;pathCb.onchange=()=>{ai.pathfinding=pathCb.checked;record('Navigation A*');notify()};pathLabel.append(pathCb,document.createTextNode(' Navigation A*'));body.append(pathLabel);
 });
 if(workspace.mode==='3d'&&o.controller3d)component(root,'Contrôleur de personnage 3D',body=>{
  for(const [key,label] of [['walkSpeed','Marche'],['sprintSpeed','Sprint'],['jumpForce','Saut'],['gravity','Gravité'],['slopeLimit','Pente maximale (°)'],['slideAngle','Glisser au-delà de (°)'],['snapToGround','Accroche au sol (m)'],['skinWidth','Marge de contact (m)'],['stepMinWidth','Largeur minimale de marche (m)'],['mass','Masse pour pousser (kg)'],['stepHeight','Hauteur de marche (m)'],['coyoteTime','Tolérance après rebord (s)'],['jumpBuffer','Mémorisation du saut (s)'],['dodgeDistance','Distance esquive (m)'],['dodgeCooldown','Recharge esquive (s)'],['staminaCost','Coût endurance']])field(body,o.controller3d,key,label);
  const facing=document.createElement('label');facing.className='inspector-controller-facing';
  facing.textContent='Rotation du joueur';
  const select=document.createElement('select');select.setAttribute('aria-label','Mode de rotation du joueur');
  for(const [value,label] of [['camera','Suivre la direction de la caméra'],['movement','Suivre la direction du déplacement'],['locked','Conserver la rotation']]){
   const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option)
  }
  select.value=o.controller3d.facingMode||'camera';select.disabled=state.playing;
  select.onchange=()=>{o.controller3d.facingMode=select.value;record('Rotation du personnage');notify()};
  facing.append(select);body.append(facing);
  field(body,o.controller3d,'turnSpeed','Vitesse de rotation (°/s · 0 = immédiate)');

 });
if(o.cameraRig){
 component(root,'Caméra de jeu',body=>{
  const cfg=o.cameraRig||{mode:o.fpsController?'firstPerson':'thirdPerson',distance:4.8,height:.72,followSharpness:10,sensitivity:.0026,collision:true};
  const note=document.createElement('p');note.textContent='Caméra utilisée en Play. La vue de travail est restaurée à l’arrêt.';body.append(note);
  const store=()=>{o.cameraRig=cfg;record('Caméra de jeu');notify()};
  if(workspace.mode==='3d'){
   const collision=document.createElement('label'),check=document.createElement('input');collision.className='logic-flag';check.type='checkbox';check.checked=cfg.collision!==false;check.disabled=state.playing;check.onchange=()=>{cfg.collision=check.checked;store()};collision.append(check,document.createTextNode('Éviter les obstacles'));body.append(collision);
   const mode=document.createElement('select');mode.setAttribute('aria-label','Mode de caméra');
   for(const [value,label] of [['thirdPerson','Troisième personne'],['firstPerson','Première personne'],['orbit','Vue orbitale']]){const option=document.createElement('option');option.value=value;option.textContent=label;mode.append(option)}mode.value=cfg.mode;mode.disabled=state.playing;mode.onchange=()=>{cfg.mode=mode.value;if(mode.value!=='firstPerson')delete o.fpsController;store()};body.append(mode);
   for(const [key,label] of [['distance','Distance (m)'],['height','Hauteur de visée (× taille)'],['sensitivity','Sensibilité souris']]){const row=document.createElement('label');row.textContent=label;const input=document.createElement('input');input.type='number';input.step='any';input.value=cfg[key];input.disabled=state.playing;input.onchange=()=>{const value=Number(input.value);if(Number.isFinite(value)&&value>0){cfg[key]=value;store()}};row.append(input);body.append(row)}
  }
  const row=document.createElement('label');row.textContent='Réactivité du suivi';const input=document.createElement('input');input.type='number';input.min='1';input.max='30';input.value=cfg.followSharpness;input.disabled=state.playing;input.onchange=()=>{cfg.followSharpness=Math.max(1,Math.min(30,Number(input.value)||10));store()};row.append(input);body.append(row);
 });
}
if(o.audioEnabled!==undefined||o.audioClip)component(root,'Audio Source',body=>{
 const flag=document.createElement('label');flag.className='logic-flag';const cb=document.createElement('input');
 cb.type='checkbox';cb.checked=o.audioEnabled===true;cb.disabled=state.playing;
 cb.onchange=()=>{o.audioEnabled=cb.checked;record('Audio Enabled');notify()};
 flag.append(cb,document.createTextNode(' Active'));body.append(flag);
 if(o.audioClip===undefined)o.audioClip='none';
 selectField(body,o,'audioClip','Clip',['none',...soundChoices.map(value=>({value,label:(freeAudioAssets.find(a=>a.id===value)?freeAudioAssets.find(a=>a.id===value).name+' · Kenney':isProceduralLoop(value)?proceduralLoopLabel(value):value)})),'imported']);const sound=freeAudioAssets.find(a=>a.id===o.audioClip);if(sound)body.append(assetCredits(sound));
 if(o.audioGain===undefined)o.audioGain=.6;
 if(o.audioRange===undefined)o.audioRange=18;
 if(o.audioInterval===undefined)o.audioInterval=3;
 field(body,o,'audioGain','Volume 0–1');
 field(body,o,'audioRange','Range (meters)');
 field(body,o,'audioInterval','Repeat seconds');
 const flags=document.createElement('div');flags.className='logic-flags';
 for(const [key,label,def] of [['audioLoop','Loop',true],['audioSpatial','Spatial Stereo',true]]){
  if(o[key]===undefined)o[key]=def;
  const row=document.createElement('label');row.className='logic-flag';
  const box=document.createElement('input');box.type='checkbox';box.checked=o[key]!==false;box.disabled=state.playing;
  box.onchange=()=>{o[key]=box.checked;record('Audio '+label);notify()};
  row.append(box,document.createTextNode(' '+label));flags.append(row);
 }
 // Doppler is opt-in: absent stays absent, so viewing an old source rewrites nothing.
 {const row=document.createElement('label');row.className='logic-flag';const box=document.createElement('input');box.type='checkbox';box.checked=o.audioDoppler===true;box.disabled=state.playing;
  box.onchange=()=>{if(box.checked)o.audioDoppler=true;else delete o.audioDoppler;record('Audio Doppler');notify()};row.append(box,document.createTextNode(' Doppler'));flags.append(row)}
 body.append(flags);
 const upload=document.createElement('input');upload.type='file';upload.accept='.wav,.mp3,.ogg,audio/*';upload.disabled=state.playing;
 upload.onchange=async()=>{try{await importSoundFile(upload.files?.[0],o);record('Importer Audio Source');notify()}catch(e){alert(e.message)}};
 body.append(upload);
 const text=document.createElement('p');text.textContent=o.audioFileName?'Audio local : '+o.audioFileName+(audioClips.has(o.id)?' (chargé)':' (réimporter après rechargement)'):'Importer un WAV/MP3/OGG pour cette session (fichier non incorporé dans JSON).';body.append(text);
 const preview=document.createElement('button');preview.textContent='▶ Écouter';preview.onclick=()=>previewSound(o);body.append(preview);
});
if(workspace.mode==='3d'){
if(o.lightType&&o.lightType!=='none')component(root,'Lighting 3D',body=>{
 selectField(body,o,'lightType','Type',['none','directional','point','spot']);
 if(o.lightType!=='none'&&o.lightType){
  const flag=document.createElement('label');flag.className='logic-flag';
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=o.lightEnabled!==false;cb.disabled=state.playing;
  cb.onchange=()=>{o.lightEnabled=cb.checked;record('Light On/Off');notify()};
  flag.append(cb,document.createTextNode(' Enabled'));body.append(flag);
  if(o.lightColor===undefined)o.lightColor='#ffd48b';
  if(o.lightType==='directional')selectField(body,o,'lightDirectionMode','Direction',[{value:'dayNight',label:'Cycle jour/nuit (historique)'},{value:'transform',label:'Transform · rotation et couleur'}]);
  if(o.lightType!=='directional'||o.lightDirectionMode==='transform')colorPalette(body,o,'lightColor','Couleur de la lumière');
  for(const [key,label,type] of [['lightIntensity','Intensity','number'],['lightRange','Range (meters)','number'],['lightAngle','Spot Angle','number']]){if(key==='lightAngle'&&o.lightType!=='spot'||key==='lightRange'&&o.lightType==='directional')continue;field(body,o,key,label,type)}
 }
 const tip=document.createElement('p');tip.textContent=o.lightType==='directional'?'Transform applique la rotation et la couleur du GameObject. Le mode historique conserve le soleil piloté par l’heure.':'Les lumières modifient les volumes dans la vue 3D. 8 lumières proches rendues simultanément.';body.append(tip);
});
if(workspace.mode==='3d'&&o.type==='mesh3d'&&(o.vehicleController||o.vehicleConfig||o.groundVehiclePhysics||o.aircraftPhysics)){
 component(root,'Vehicle Controller 3D',body=>{
  const defaults={maxSpeed:310,acceleration:210,brakeForce:330,turnRate:130,drag:1.35,reverseRatio:.45};
  for(const [key,label] of [['maxSpeed','Vitesse max (unités/s)'],['acceleration','Accélération'],['brakeForce','Freinage'],['turnRate','Direction (°/s)'],['drag','Résistance'],['reverseRatio','Ratio marche arrière']]){
   if(!Number.isFinite(Number(o[key]))||Number(o[key])<=0)o[key]=defaults[key];
   field(body,o,key,label);
  }
  const help=document.createElement('p');help.textContent='Play : E entrer/sortir · ZQSD/WASD conduire · Espace frein à main · Maj non nécessaire. Collisions 3D simplifiées.';body.append(help);
 });
}
if(!o.collider3d&&o.collision3d!==false&&(o.assetId||!o.audioEnabled&&!o.lightType))component(root,'Box Collider 3D',body=>{
 const label=document.createElement('label'),input=document.createElement('input');label.className='logic-flag';input.type='checkbox';input.checked=o.collision3d!==false;input.disabled=state.playing;input.onchange=()=>{o.collision3d=input.checked;record('Collider 3D');notify()};label.append(input,document.createTextNode('Collisions actives'));body.append(label);
 const note=document.createElement('small');note.textContent='Volume de collision AABB, calculé à partir des dimensions de l’objet.';body.append(note);
});
if(o.animatorGraph||o.animationRig||o.animationStudio)renderAnimator3d(root,o);
if(o.assetId||!o.audioEnabled&&!o.lightType)component(root,'Mesh Renderer · Matériau',body=>{const isGlb=!!o.model3dId||get3dAsset(o.assetId)?.shape==='glb';if(isGlb){const label=document.createElement('label'),check=document.createElement('input');label.className='logic-flag';check.type='checkbox';check.checked=o.colorCustomized===true;check.disabled=state.playing;check.onchange=()=>{o.colorCustomized=check.checked;o.color??='#ffffff';record('Teinte personnalisée');notify()};label.append(check,document.createTextNode('Teinte personnalisée'));body.append(label)}if(!isGlb||o.colorCustomized)colorPalette(body,o,'color','Couleur du matériau');field(body,o,'materialRoughness','Rugosité 0–1');field(body,o,'materialMetallic','Métal 0–1');const hint=document.createElement('p');hint.textContent='Les GLB conservent leurs textures et couleurs. Une couleur personnalisée teinte le matériau.';body.append(hint);const asset=get3dAsset(o.model3dId||o.assetId);if(asset?.author)body.append(assetCredits(asset));for(const [i,key] of ['materialRoughness','materialMetallic'].entries()){const input=body.querySelectorAll('.property-row input')[i];if(o[key]===undefined){input.value='';input.placeholder='Matériau du GLB'}input.addEventListener('change',()=>{if(!input.value.trim()){delete o[key];record('Matériau d’origine');notify()}})}});
const del3d=document.createElement('button');del3d.className='delete-object';del3d.textContent='Supprimer objet 3D';del3d.disabled=state.playing;del3d.onclick=()=>deleteInspectedObject(o);root.append(del3d);mountAuthoringAudit(root,o);finishInspector(root,o);
return;
}
if(o.assetId||!o.audioEnabled&&!o.lightType)component(root,'Sprite Renderer',body=>{if(!getAsset(o.assetId)?.spriteUrl)colorPalette(body,o,'color','Couleur de l’objet');if(o.type==='prefab'){const label=document.createElement('p');label.textContent='Source : '+(getAsset(o.assetId)?.name||o.assetId);body.append(label);const asset=getAsset(o.assetId);if(asset?.author)body.append(assetCredits(asset))}if(o.type==='character')selectField(body,o,'skin','Character',['scout','soldier'])});
if(o.animatorGraph||o.animationStudio||o.animationRig)component(root,'Animator 2D',body=>{const kind=o.type==='character'?'actor':getAsset(o.assetId)?.kind||'prop';selectField(body,o,'animation','Clip',getAsset(o.assetId)?.sourceType==='png'?['idle',...Object.keys(getAsset(o.assetId).frames||{}).filter(key=>key!=='idle')]:availableClips(kind,o.assetId));if(o.animationSpeed===undefined)o.animationSpeed=1;field(body,o,'animationSpeed','Playback Speed');const line=document.createElement('label');line.className='logic-flag';const check=document.createElement('input');check.type='checkbox';check.checked=!!o.animationPreview;check.disabled=state.playing;check.onchange=()=>{o.animationPreview=check.checked;record('Prévisualisation animation');notify()};line.append(check,document.createTextNode('Preview animation in Scene'));body.append(line)});
if(o.type==='prefab'&&Number.isFinite(o.weaponDamage))component(root,'Weapon Configuration',body=>{
 const asset=getAsset(o.assetId);for(const [k,label] of [['weaponDamage','Damage'],['weaponInterval','Seconds between attacks'],['weaponRange','Projectile range']]){if(o[k]===undefined)o[k]=asset[k]??({weaponDamage:34,weaponInterval:.16,weaponRange:650})[k];field(body,o,k,label)}
 const note=document.createElement('p');note.textContent='Play : approche une arme et appuie sur G pour équiper, puis clic gauche/F pour tirer. Armes de mêlée : attaque à courte portée.';body.append(note);
});
if(o.type==='prefab'&&getAsset(o.assetId)?.category==='Vehicles'&&(o.vehicleController||Number.isFinite(o.maxSpeed))){component(root,'Vehicle Controller 2D',body=>{for(const [key,label] of [['hp','Vehicle HP'],['maxSpeed','Max Speed'],['acceleration','Acceleration'],['brakeForce','Brake Force'],['turnRate','Turn Rate °/s'],['drag','Drag'],['reverseRatio','Reverse Ratio'],['collisionRadius','Collision Radius']]){if(o[key]===undefined)o[key]=({maxSpeed:250,acceleration:210,brakeForce:310,turnRate:140,drag:1.4,reverseRatio:.45,collisionRadius:25})[key];field(body,o,key,label)}const note=document.createElement('p');note.textContent='Play : E monter/sortir • ZQSD conduite • Espace frein à main';body.append(note)})}
if(o.type==='prefab'&&getAsset(o.assetId)?.category==='Buildings'&&o.buildState!==undefined)component(root,'Building Controller',body=>{
 const d=buildingDefaults(getAsset(o.assetId));for(const [k,v] of Object.entries(d))if(o[k]===undefined)o[k]=v;
 const note=document.createElement('p');note.textContent='Genre : '+(getBuilding(o.assetId)?.[2]||'Buildings')+' · Bâtiment 2D / RTS';body.append(note);
 selectField(body,o,'buildState','State',['idle','construction','damaged','destroyed','powered_off','burning']);
 for(const [k,label] of [['constructionProgress','Construction %'],['buildHp','Building HP'],['buildMaxHp','Maximum HP'],['buildLevel','Upgrade Level'],['buildTeam','Faction / Team'],['buildGrid','Grid Size'],['buildQueue','Production Queue'],['buildTime','Seconds Per Unit']])field(body,o,k,label);
 selectField(body,o,'buildProduction','Produce Unit',['none','soldier','scout','medic','jeep','tank','buggy']);
 const row=document.createElement('label');row.className='logic-flag';const check=document.createElement('input');check.type='checkbox';check.checked=!!o.buildCollision;check.disabled=state.playing;check.onchange=()=>{o.buildCollision=check.checked;record('Building Collision');notify()};row.append(check,document.createTextNode('Solid collider'));body.append(row);
 const power=document.createElement('label');power.className='logic-flag';const powered=document.createElement('input');powered.type='checkbox';powered.checked=!!o.buildPowered;powered.disabled=state.playing;powered.onchange=()=>{o.buildPowered=powered.checked;o.buildState=powered.checked?'idle':'powered_off';record('Building Power');notify()};power.append(powered,document.createTextNode('Powered'));body.append(power);
 const snap=document.createElement('button');snap.textContent='⌗ Snap to building grid';snap.disabled=state.playing;snap.onclick=()=>{const size=Math.max(8,Number(o.buildGrid)||32);o.x=Math.round(o.x/size)*size;o.y=Math.round(o.y/size)*size;record('Snap building to grid');notify()};body.append(snap)
});
if(isHome(o))component(root,'House / Interior',body=>{
 const note=document.createElement('p');note.textContent='Play : E entrer / sortir • ZQSD marcher • L lumière. Porte animée.';body.append(note);
 for(const [key,label] of [['houseDoorProgress','Door Open 0–1']]){if(o[key]===undefined)o[key]=0;field(body,o,key,label)}
 for(const [key,label] of [['houseDoorOpen','Door Open'],['houseLightsOn','Lights On']]){
  if(o[key]===undefined)o[key]=key==='houseLightsOn';
  const row=document.createElement('label');row.className='logic-flag',input=document.createElement('input');input.type='checkbox';input.disabled=state.playing;input.checked=!!o[key];input.onchange=()=>{o[key]=input.checked;if(key==='houseDoorOpen')o.houseDoorProgress=input.checked?1:0;record('House : '+label);notify()};row.append(input,document.createTextNode(label));body.append(row)
 }
});
if(isElement(o))component(root,'Game Element',body=>{
 const d=elementDefaults();for(const [k,v] of Object.entries(d))if(o[k]===undefined)o[k]=v;
 const note=document.createElement('p');note.textContent='Gameplay : ramassage au contact ou interaction E. Configurer ici la portée, les dégâts ou la destination.';body.append(note);
 for(const [k,label] of [['elementValue','Value / Amount'],['elementDamage','Damage'],['elementRadius','Interaction Radius'],['elementTargetX','Destination X'],['elementTargetY','Destination Y']])field(body,o,k,label);
 field(body,o,'elementKey','Key Item Name','text');
 const row=document.createElement('label');row.className='logic-flag';const check=document.createElement('input');check.type='checkbox';check.disabled=state.playing;check.checked=o.elementEnabled!==false;check.onchange=()=>{o.elementEnabled=check.checked;record('Element enabled');notify()};row.append(check,document.createTextNode('Enabled'));body.append(row)
});
if(o.type==='prefab'){if(!o.stats&&Number.isFinite(o.hp))component(root,'Health',body=>field(body,o,'hp','Hit Points'));if(getAsset(o.assetId)?.category==='Monsters'&&o.behavior!==undefined)component(root,'AI Controller',body=>{selectField(body,o,'behavior','Behaviour',['none','patrol','chase','guard','wander','flee','follow']);if(o.aiSpeed===undefined)o.aiSpeed=65;if(o.detectionRadius===undefined)o.detectionRadius=650;field(body,o,'aiSpeed','Move speed');field(body,o,'detectionRadius','Detection range')})}
if(o.gameMode)component(root,'Game Mode Rules',body=>{
 const m=o.gameMode;for(const [key,value] of Object.entries(modeDefaults()))if(m[key]===undefined)m[key]=value;
 selectField(body,m,'kind','Mode',Object.keys(modeNames));
 const help=document.createElement('p');help.textContent=modeNames[m.kind]+' — simulation locale, sans serveur multijoueur.';body.append(help);
 if(m.kind==='roleplay'){selectField(body,m,'role','Starting Role',roleNames);for(const [k,l] of [['startingMoney','Starting Money'],['roleSalary','Paycheck'],['rolePayInterval','Pay Interval']])field(body,m,k,l)}
 else{for(const [k,l] of [['scoreLimit','Victory Score'],['timeLimit','Match Seconds'],['respawnSeconds','Respawn Seconds']])field(body,m,k,l)}
 if(m.kind==='battleRoyale')for(const [k,l] of [['zoneX','Storm Center X'],['zoneY','Storm Center Y'],['zoneRadius','Start Radius'],['zoneMinRadius','Final Radius'],['zoneShrinkSeconds','Shrink Seconds'],['zoneDamage','Storm DPS']])field(body,m,k,l);
 if(m.kind==='frontline')for(const [k,l] of [['captureX','Capture X'],['captureY','Capture Y'],['captureRadius','Capture Radius'],['captureSeconds','Capture Seconds'],['scorePerCapture','Score Per Tick']])field(body,m,k,l);
 const rm=document.createElement('button');rm.textContent='Remove Game Mode';rm.disabled=state.playing;rm.onclick=()=>{delete o.gameMode;record('Remove Game Mode');notify()};body.append(rm)
});
if(o.team!==undefined)component(root,'Game Role / Team',body=>{
 field(body,o,'team','Team (1 / 2)');
 if(o.gameMode)body.append(document.createTextNode('Le Game Mode définit les règles de la partie.'));
});

if(o.logic){
const logicSection=document.createElement('details');logicSection.className='inspector-component';logicSection.open=true;const title=document.createElement('summary');title.textContent='⚡ Visual Logic • Triggers / Conditions / Actions';const inner=document.createElement('div');inner.className='component-content logic-editor';logicSection.append(title,inner);root.append(logicSection);
const saveLogic=msg=>{record(msg);notify()};
if(!o.logic){const add=document.createElement('button');add.textContent='+ Add Visual Logic';add.disabled=state.playing;add.onclick=()=>{o.logic=defaultLogic();saveLogic('Add Visual Logic')};inner.append(add)}
else{
const l=o.logic;selectField(inner,l,'event','Trigger',eventTypes);field(inner,l,'radius','Range');field(inner,l,'prompt','Prompt','text');
const flag=document.createElement('label');flag.className='logic-flag';const check=document.createElement('input');check.type='checkbox';check.checked=!!l.once;check.disabled=state.playing;check.onchange=()=>{l.once=check.checked;saveLogic('Trigger once')};flag.append(check,document.createTextNode('Run only once'));inner.append(flag);
for(const [type,arr,options] of [['Condition','conditions',conditionTypes],['Action','actions',actionTypes]]){
const head=document.createElement('div');head.className='logic-heading';head.textContent=type+'s';inner.append(head);
for(const [i,item] of (l[arr]||[]).entries()){
const group=document.createElement('div');group.className='logic-step';selectField(group,item,'type',type,options);
field(group,item,'key','Variable / Item','text');
field(group,item,'value','Value','text');
if(type==='Action'&&item.type==='teleport'){field(group,item,'x','Target X');field(group,item,'y','Target Y')}if(type==='Action'&&item.type==='startQuest'){field(group,item,'goal','Target Count');field(group,item,'description','Description','text')}
const remove=document.createElement('button');remove.textContent='Remove '+type;remove.disabled=state.playing;remove.onclick=()=>{l[arr].splice(i,1);saveLogic('Remove '+type)};group.append(remove);inner.append(group)
}
const add=document.createElement('button');add.textContent='+ Add '+type;add.disabled=state.playing;add.onclick=()=>{l[arr]??=[];l[arr].push(type==='Action'?{type:'message',key:'',value:'Action !'}:{type:'always',key:'',value:''});saveLogic('Add '+type)};inner.append(add)
}
component(inner,'Dialogue Tree',body=>{const help=document.createElement('p');help.textContent='Choix et ramifications. Ajoute une action startDialogue au trigger.';body.append(help);if(!o.dialogue){const btn=document.createElement('button');btn.textContent='+ Create Dialogue';btn.disabled=state.playing;btn.onclick=()=>{o.dialogue={title:o.name,nodes:[{text:'Bonjour, aventurier !',choices:[{text:'Continuer',next:-1}]}]};saveLogic('Créer dialogue')};body.append(btn);return}
field(body,o.dialogue,'title','Speaker','text');
for(const [idx,node] of o.dialogue.nodes.entries()){const group=document.createElement('div');group.className='logic-step';const heading=document.createElement('strong');heading.textContent='Node '+idx;group.append(heading);field(group,node,'text','Speech','text');for(const [j,choice] of (node.choices||[]).entries()){const line=document.createElement('div');line.className='logic-step';field(line,choice,'text','Answer','text');field(line,choice,'next','Go to node');field(line,choice,'item','Give item','text');field(line,choice,'quest','Start quest','text');const rm=document.createElement('button');rm.textContent='− Choice';rm.onclick=()=>{node.choices.splice(j,1);saveLogic('Remove dialogue choice')};line.append(rm);group.append(line)}const addChoice=document.createElement('button');addChoice.textContent='+ Choice';addChoice.onclick=()=>{node.choices??=[];node.choices.push({text:'Choisir',next:-1});saveLogic('Add dialogue choice')};group.append(addChoice);body.append(group)}
const addNode=document.createElement('button');addNode.textContent='+ Dialogue Node';addNode.onclick=()=>{o.dialogue.nodes.push({text:'Nouvelle réplique',choices:[{text:'Terminer',next:-1}]});saveLogic('Add dialogue node')};body.append(addNode);
});
const removeLogic=document.createElement('button');removeLogic.textContent='Remove Visual Logic component';removeLogic.disabled=state.playing;removeLogic.onclick=()=>{delete o.logic;saveLogic('Remove Visual Logic')};inner.append(removeLogic)
}
}
for(const instance of (o.editorComponents||o.components||[]))renderTypedComponent(root,instance,o);
renderBoneSocketInspector(root,o);
renderPhysics2d(root,o,{component,field,selectField});
const del=document.createElement('button');del.className='delete-object';del.textContent='Supprimer GameObject';del.disabled=state.playing;del.onclick=()=>deleteInspectedObject(o);root.append(del);mountAuthoringAudit(root,o);finishInspector(root,o)}
export function renderUI(){renderHierarchy();renderInspector()}
document.addEventListener('warlike:change',renderUI);
