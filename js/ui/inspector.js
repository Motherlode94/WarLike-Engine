import {activeSelf,setActiveSelf,syncActiveHierarchy,underInactiveParent,eyeHiddenIds} from '../core/active-hierarchy.js';
import {hasObjectMesh3d,hasObjectSprite2d} from '../core/object-visual.js';
import {configureHumanoidTwoHandGrip,inspectAnimationRig} from '../core/skeletal-animation.js';
import {renderModelCalibration} from './model-calibration-inspector.js';
import {visiblePivot2d,setSpritePivot2d,spritePivotUnit2d,keepSpritePoint2d} from '../core/sprite-pivot-2d.js';
import {spriteFrameFor} from '../assets/catalog.js';
import {normalizeSpriteMaterials2d,setSpriteMaterialColor2d} from '../core/sprite-animation-2d.js';
import {usesRootMeshPivot3d,setHierarchySize3d,inspectorLocalScale,sizeForLocalScale,localInspectorPose,setLocalInspectorPose,snapshotPose2d,propagatePose2d} from '../core/local-transform-editor.js';
import {bindObjectReferenceDrop,objectReferenceKeys} from './object-reference-drag-drop.js';
import {insertInspectorAnimationKey} from '../core/animation-studio.js';
import {animationFields} from '../core/animation-clips.js';
import {createCSharpWebCopy} from '../core/csharp-web-copy.js';
import {renderWebScriptInspector} from './web-script-inspector.js';
import {gameProject} from '../core/game-project.js';
import {animatorControllerAssets,createAnimatorControllerAsset,assignAnimatorControllerAsset,saveAnimatorControllerAsset,animatorControllerOutdated,synchronizeAnimatorControllerAsset,setAnimatorControllerShared} from '../core/animator-controller-assets.js';
import {renderWarScriptInspector} from './war-script-inspector.js';
import {renderGenericComponents} from './generic-component-inspector.js';
import {enhanceInspectorDetails} from './inspector-details.js';
import {decorateInspectorComponents} from './inspector-components.js';
import {inspectedObjects,inspectorContext} from './inspector-context.js';
import {inspectorWindowHeader,inspectorDebug,renderInspectorDebug,renderMultipleInspector} from './inspector-window.js';
import {renderInspectorPrefab} from './inspector-prefabs.js';
import {renderHeldObjectInspector} from './held-object-inspector.js';
import {inspectorNumber} from '../core/inspector-model.js';
import {renderAssetInspector,inspectedAsset,initAssetInspection,assetInspectorLock} from './inspector-assets.js';
import {renderBlueprintInstance} from './blueprint-variable-details.js';
import {renderPhysics2d} from './physics-2d-inspector.js';
import {renderSceneHierarchy} from './hierarchy-view.js';
import {renderAnimator3d} from './animator-3d.js';
import {renderEditorCameraInspector} from './editor-camera-inspector.js';
import {renderGaiaRoadInspector} from './gaia-road-inspector.js';
import {mountGaiaInspector} from '../core/gaia-nature-panel.js';
import {renderUiComponentsInspector} from './ui-components-inspector.js';
import {isUiObject} from './ui-canvas-view.js';
import {renderWarTextMeshInspector} from './ui-text-tools.js';
import {freeAudioAssets} from '../assets/free-game-assets.js';
import {assetCredits} from './asset-credits.js';
import {componentChoices,addObjectComponent,resetObjectComponent,removeObjectComponent,webDataComponentKinds,inspectorComponentRank,validateEditorProperty} from '../core/component-definitions.js';
import {portableComponentKinds} from '../core/runtime-capabilities.js';
import {resetNativeComponent} from '../core/csharp-inspector.js';
import {newSequence} from '../core/logic-sequences.js';
import {finishInspector as finishComponentInspector,openComponentBrowser} from './component-browser.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {scaleOf,sizeOf,sizeForScale} from '../core/transform-scale.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {applyMaterialPalette,assetMaterialPalettes,clearMaterialColors,modelMaterials,normalizeMaterialColors,setMaterialColor} from '../core/model-material-colors.js';
import {inspectGameObjectAuthoring,configureRealHumanoidOnObject} from '../core/authoring-readiness.js';
import {inspectHumanoidRestPose} from '../core/humanoid-avatar.js';
import {listRealGlbAnimationClips,retargetImportedHumanoidClip,retargetImportedHumanoidBatch,registerLocalAnimationSource} from '../core/humanoid-glb-transfer.js';
import {defaultRigidbody3d,applyImpulse3d} from '../core/physics-3d.js';
import {renderSequenceEditor} from './logic-sequence-editor.js';
import {workspace} from '../core/workspaces.js';
import {lightTypes,validColor,lightShadowType,lightShadowStrength} from '../core/lighting.js';
import {light2dSettings,LIGHT2D_LAYERS,LIGHT2D_OBJECT_LAYERS,lightLayerOf2d,lights2dActive} from '../core/light-2d.js';
import {tagsOf,setTags,sceneTags} from '../core/object-tags.js';
import {audioSpatialBlend} from '../core/audio.js';
import {soundChoices,importSoundFile,previewSound,audioClips} from '../core/audio-sources.js';
import {isProceduralLoop,proceduralLoopLabel} from '../core/procedural-loops.js';
import {availableClips} from '../assets/animation-vfx.js';
import {getAsset} from '../assets/catalog.js';
import {state,active,notify,replaceEntities} from '../core/state.js';
import {record} from '../core/history.js';
import {spriteSocketNames2d,validSocket2dTarget} from '../core/sprite-sockets-2d.js';
import {removedComponentsOf,dropRemovedComponent} from '../core/removed-components.js';
import {keepPlayChanges,keptPlayChanges,forgetPlayChanges,canKeepPlayChanges} from '../core/play-view.js';
import {updateAffineEditorPose3d,updateEditorEntityHierarchy3d,deleteEntitySubtrees,validateBoneSocketTarget3d} from '../core/scene-graph-v2.js';

function spriteMaterialMaskEditor(body,o){
 if(!o.spriteDataUrl)return;
 const root=document.createElement('div');root.dataset.spriteMaterialMask='';
 const heading=document.createElement('strong');heading.textContent='Matériaux du sprite';root.append(heading);
 const hint=document.createElement('p');hint.textContent='Importer le masque PNG et le manifeste JSON associé (mêmes dimensions que le sprite).';root.append(hint);
 const picker=document.createElement('input');picker.type='file';picker.accept='.png,.json';picker.multiple=true;picker.disabled=state.playing;root.append(picker);
 const canEdit=()=>!state.playing&&state.entities.includes(o);
 picker.onchange=async()=>{
  try{
   const files=[...picker.files],png=files.find(f=>/\.png$/i.test(f.name)),json=files.find(f=>/\.json$/i.test(f.name));
   if(!png||!json||png.size>4*1024*1024||json.size>512*1024)throw Error('Sélectionner un PNG (4 Mio maximum) et son JSON.');
   const doc=JSON.parse(await json.text()),raw=doc.warlikeOriginals?.materials??doc.materials??doc,config=normalizeSpriteMaterials2d(raw);
   if(!config)throw Error('Métadonnées rgb-slot-weights invalides.');
   if(raw.mask&&raw.mask.split('/').at(-1)!==png.name)throw Error('Nom du masque différent du manifeste.');
   const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(png)});
   const src=new Image(),mask=new Image();src.src=o.spriteDataUrl;mask.src=dataUrl;await Promise.all([src.decode(),mask.decode()]);
   if(src.naturalWidth!==mask.naturalWidth||src.naturalHeight!==mask.naturalHeight||src.naturalWidth*src.naturalHeight>8*1024*1024)throw Error('Dimensions du masque incompatibles.');
   if(!canEdit())return;
   o.spriteRenderer2d??={enabled:true,opacity:1,sortingOrder:0};o.spriteRenderer2d.materialMask={...config,dataUrl,colors:{}};record('Matériaux du sprite : importer');notify();
  }catch(error){alert(error.message)}finally{picker.value=''}
 };
 const material=o.spriteRenderer2d?.materialMask,config=normalizeSpriteMaterials2d(material);
 for(const slot of config?.slots||[]){
  const label=document.createElement('label');label.textContent=slot.label;
  const color=document.createElement('input');color.type='color';color.value=material.colors?.[slot.id]||slot.default;color.disabled=state.playing;
  color.onchange=()=>{if(canEdit()&&setSpriteMaterialColor2d(o,slot.id,color.value)){record('Matériau sprite : '+slot.label);notify()}};
  label.append(color);root.append(label);
 }
 if(config){
  const reset=document.createElement('button');reset.type='button';reset.textContent='Rétablir les couleurs';reset.disabled=state.playing;reset.onclick=()=>{if(canEdit()){material.colors={};record('Matériaux sprite : réinitialiser');notify()}};root.append(reset);
  const remove=document.createElement('button');remove.type='button';remove.textContent='Retirer le masque';remove.disabled=state.playing;remove.onclick=()=>{if(canEdit()){delete o.spriteRenderer2d.materialMask;record('Matériaux sprite : retirer');notify()}};root.append(remove);
 }
 body.append(root);
}

let inspectorFieldSerial=0;
// Play: changes are undone at Stop, as in Unity, unless the user keeps them for this object (« Garder après Stop »).
// The values are taken when the button is clicked; clicking again takes the newer values.
function playKeepBar(root,o){
 const bar=document.createElement('div');bar.className='inspector-play-keep';bar.setAttribute('role','group');bar.setAttribute('aria-label','Garder les changements de Play');
 const current=keptPlayChanges(o.id);
 const status=document.createElement('span');status.className='inspector-play-keep-status';
 status.textContent=current?(current.scope==='object'?'✓ Objet gardé après Stop':'✓ Transform gardé après Stop'):'Rétabli à Stop';
 const keep=(scope,label,title)=>{const button=document.createElement('button');button.type='button';button.dataset.playKeep=scope;button.textContent=current?.scope===scope?label+' (mettre à jour)':label;button.title=title;button.onclick=()=>{keepPlayChanges(o,scope,gameProject.activeSceneId);notify()};return button};
 bar.append(status,keep('transform','Garder le Transform','Position, rotation et taille actuelles gardées après Stop'),keep('object','Garder tout l’objet','Toutes les valeurs actuelles de cet objet (composants, sockets, matériaux…) gardées après Stop ; pas ses scripts ni sa hiérarchie'));
 // Ids repeat between scenes: keeping works in the scene where Play started.
 if(!canKeepPlayChanges(gameProject.activeSceneId)){status.textContent='Garder n’est possible que dans la scène où Play a commencé';for(const b of bar.querySelectorAll('button'))b.disabled=true}
 if(current){const forget=document.createElement('button');forget.type='button';forget.dataset.playKeep='forget';forget.textContent='Ne pas garder';forget.onclick=()=>{forgetPlayChanges(o.id);notify()};bar.append(forget)}
 root.append(bar);
}
function deleteInspectedObject(object){if(state.playing)return;const result=deleteEntitySubtrees(state.entities,[object.id]);if(!result.removed.size)return;replaceEntities(result.entities,'inspector');state.selected=state.selected.filter(id=>!result.removed.has(id));record('Supprimer '+object.name+' et ses enfants');notify()}
function field(parent,o,key,label,type='number'){const line=document.createElement('div');line.className='property-row';const name=document.createElement('label');name.textContent=label;const input=document.createElement('input');input.id='inspector-field-'+(++inspectorFieldSerial);name.htmlFor=input.id;input.type=type==='number'?'text':type;if(type==='number')input.inputMode='decimal';input.value=o[key]??(type==='number'?0:'');input.onchange=()=>{let v;try{v=type==='number'?inspectorNumber(input.value):input.value;if(['w','h'].includes(key)&&v<=0)throw Error('La dimension doit être positive.');input.setCustomValidity('')}catch(error){input.setCustomValidity(error.message);input.reportValidity();return}o[key]=v;record('Inspector : '+label);notify()};input.oninput=()=>input.setCustomValidity('');line.append(name,input);if(type==='number'&&animationFields.includes(key)){const k=document.createElement('button');k.type='button';k.textContent='◆';k.title='Insérer une image clé dans le clip actif';k.setAttribute('aria-label','Image clé '+label);k.onclick=()=>insertInspectorAnimationKey(o,key);line.append(k);line.style.gridTemplateColumns='minmax(0,1fr) minmax(0,1fr) 26px';}parent.append(line)}
const colorsPreset=['#41cdb5','#ffffff','#1b2535','#ef5350','#ff9f43','#ffd166','#74c96c','#4f9ce9','#9b78ef','#e667b4','#926b4c','#9daab5'];
const normalizedHex=value=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value).toLowerCase():'#8195ef';
// Colours per material of a GLB model (uniform, car body, team stripe…): one row per material name of the
// model, a named palette when the catalogue offers some, and a way back to the model's own colours.
// Stored as o.materialColors = {name:'#rrggbb'}; a model without it is drawn as before.
function materialColorsEditor(parent,o,asset){
 const root=document.createElement('div');root.className='model-material-colors';root.dataset.materialColors='';
 const title=document.createElement('label');title.textContent='Couleurs par matériau';root.append(title);
 const palettes=assetMaterialPalettes(asset),names=Object.keys(palettes);
 if(names.length){const line=document.createElement('div');line.className='property-row';const label=document.createElement('label');label.textContent='Palette';
  const select=document.createElement('select');select.id='inspector-material-palette-'+(++inspectorFieldSerial);label.htmlFor=select.id;select.dataset.materialPalette='';
  select.append(new Option('Choisir…',''),...names.map(name=>new Option(name,name)));
  select.onchange=()=>{const palette=palettes[select.value];if(!palette)return;applyMaterialPalette(o,palette);record('Palette de matériaux : '+select.value);notify()};
  line.append(label,select);root.append(line)}
 const list=document.createElement('div');list.className='model-material-list';list.textContent='Lecture des matériaux du modèle…';root.append(list);
 const reset=document.createElement('button');reset.type='button';reset.textContent='Rétablir les couleurs du modèle';reset.dataset.materialReset='';reset.hidden=!normalizeMaterialColors(o.materialColors);
 reset.onclick=()=>{clearMaterialColors(o);record('Couleurs du modèle rétablies');notify()};root.append(reset);
 parent.append(root);
 getModelGeometry(o.model3dId||o.assetId).then(geometry=>{
  const materials=modelMaterials(geometry);list.textContent='';
  if(!materials.length){list.textContent='Ce modèle ne nomme pas ses matériaux.';return}
  for(const material of materials.slice(0,64)){const line=document.createElement('div');line.className='property-row';
   const label=document.createElement('label');label.textContent=material.name;label.title=material.name;
   const own=normalizeMaterialColors(o.materialColors)?.[material.name],picker=document.createElement('input');picker.type='color';picker.id='inspector-material-color-'+(++inspectorFieldSerial);label.htmlFor=picker.id;
   picker.value=own||material.color;picker.dataset.materialName=material.name;picker.title=own?'Couleur choisie':'Couleur du modèle';
   // While dragging in the colour dialog the model follows; the change is recorded once, on close.
   picker.addEventListener('input',()=>{setMaterialColor(o,material.name,picker.value)});
   picker.addEventListener('change',()=>{if(setMaterialColor(o,material.name,picker.value)){record('Couleur du matériau '+material.name);notify()}});
   line.append(label,picker);
   if(own){const undo=document.createElement('button');undo.type='button';undo.textContent='↺';undo.title='Rétablir la couleur du modèle';undo.setAttribute('aria-label','Rétablir la couleur de '+material.name);undo.dataset.materialClear=material.name;
    undo.onclick=()=>{clearMaterialColors(o,material.name);record('Couleur du modèle rétablie : '+material.name);notify()};line.append(undo)}
   list.append(line)}
 }).catch(()=>{list.textContent='Matériaux du modèle indisponibles.'});
}
function colorPalette(parent,o,key,label='Couleur'){
 const root=document.createElement('div');root.className='warlike-color-editor';
 const title=document.createElement('label');title.textContent=label;root.append(title);
 const controls=document.createElement('div');controls.className='warlike-color-controls';
 const picker=document.createElement('input');picker.type='color';picker.value=normalizedHex(o[key]);picker.title='Choisir une couleur';
 const hex=document.createElement('input');hex.type='text';hex.maxLength=7;hex.value=picker.value;hex.spellcheck=false;hex.placeholder='#RRGGBB';hex.setAttribute('aria-label','Couleur hexadécimale');
 const apply=value=>{const candidate=normalizedHex(value);o[key]=candidate;if(key==='color')o.colorCustomized=true;picker.value=candidate;hex.value=candidate;record('Inspector : '+label);notify()};
 picker.addEventListener('input',()=>{o[key]=picker.value;if(key==='color')o.colorCustomized=true;hex.value=picker.value});
 picker.addEventListener('change',()=>apply(picker.value));
 hex.addEventListener('change',()=>{if(!/^#[0-9a-f]{6}$/i.test(hex.value.trim())){hex.value=normalizedHex(o[key]);return}apply(hex.value.trim())});
 controls.append(picker,hex);root.append(controls);
 const palette=document.createElement('div');palette.className='warlike-color-swatches';
 for(const color of colorsPreset){const btn=document.createElement('button');btn.type='button';btn.className='warlike-color-swatch';btn.dataset.color=color;btn.style.setProperty('background-color',color,'important');btn.style.setProperty('--swatch-color',color);btn.title=color;btn.setAttribute('aria-label','Appliquer '+color);btn.onclick=()=>apply(color);palette.append(btn)}
 root.append(palette);parent.append(root);
}
function selectField(parent,o,key,label,opts){const line=document.createElement('div');line.className='property-row';const title=document.createElement('label');title.textContent=label;const select=document.createElement('select');select.id='inspector-select-'+(++inspectorFieldSerial);title.htmlFor=select.id;for(const value of opts){const option=document.createElement('option');option.value=typeof value==='object'?value.value:value;option.textContent=typeof value==='object'?value.label:value;select.append(option)}select.value=o[key]||(typeof opts[0]==='object'?opts[0].value:opts[0]);select.onchange=()=>{o[key]=typeof o[key]==='number'?Number(select.value):select.value;record('Inspector : '+label);notify()};if(objectReferenceKeys.includes(key))bindObjectReferenceDrop(select);line.append(title,select);parent.append(line)}

// Unity Light (3D): Type, Color, Intensity, Range, Spot Angle / Inner Spot Angle, Shadow Type and Strength.
// Values a saved scene does not have are shown with the behaviour it keeps (sun: Soft Shadows; point/spot: No Shadows).
function renderLight3d(body,o){
 const row=(label,control)=>{const line=document.createElement('div');line.className='property-row';const title=document.createElement('label');title.textContent=label;control.id='inspector-light-'+(++inspectorFieldSerial);title.htmlFor=control.id;line.append(title,control);body.append(line);return control};
 const choose=(label,options,value,apply)=>{const select=document.createElement('select');for(const [v,t] of options){const option=document.createElement('option');option.value=v;option.textContent=t;select.append(option)}select.value=value;select.onchange=()=>{apply(select.value);record('Light : '+label);notify()};return row(label,select)};
 const number=(label,key,value,{min=-Infinity,max=Infinity}={})=>{const input=document.createElement('input');input.type='text';input.inputMode='decimal';input.value=String(value);input.dataset.lightField=key;input.onchange=()=>{let v;try{v=inspectorNumber(input.value);input.setCustomValidity('')}catch(error){input.setCustomValidity(error.message);input.reportValidity();return}o[key]=Math.min(max,Math.max(min,v));record('Light : '+label);notify()};return row(label,input)};
 choose('Type',[['directional','Directional'],['point','Point'],['spot','Spot'],['none','Aucune (retirer la lumière)']],o.lightType,value=>{o.lightType=value});
 if(!o.lightType||o.lightType==='none')return;
 const flag=document.createElement('label');flag.className='logic-flag';const cb=document.createElement('input');cb.type='checkbox';cb.checked=o.lightEnabled!==false;cb.onchange=()=>{o.lightEnabled=cb.checked;record('Light On/Off');notify()};flag.append(cb,document.createTextNode(' Enabled'));body.append(flag);
 if(o.lightColor===undefined)o.lightColor='#ffd48b';
 if(o.lightType==='directional')selectField(body,o,'lightDirectionMode','Direction',[{value:'dayNight',label:'Cycle jour/nuit (historique)'},{value:'transform',label:'Transform · rotation et couleur'}]);
 if(o.lightType!=='directional'||o.lightDirectionMode==='transform')colorPalette(body,o,'lightColor','Couleur de la lumière');
 number('Intensity','lightIntensity',Number(o.lightIntensity??1),{min:0,max:10});
 if(o.lightType!=='directional')number('Range (m)','lightRange',Number(o.lightRange??5),{min:.2,max:120});
 if(o.lightType==='spot'){
  const outer=Number(o.lightAngle??40);number('Spot Angle (outer)','lightAngle',outer,{min:5,max:170});
  number('Inner Spot Angle','lightInnerAngle',Number.isFinite(Number(o.lightInnerAngle))&&o.lightInnerAngle!==null?Number(o.lightInnerAngle):Math.round(outer*.7),{min:0,max:outer});
 }
 choose('Shadow Type',[['none','No Shadows'],['hard','Hard Shadows'],['soft','Soft Shadows']],lightShadowType(o),value=>{o.lightShadows=value});
 if(lightShadowType(o)!=='none')number('Strength (0–1)','lightShadowStrength',lightShadowStrength(o),{min:0,max:1});
 const tip=document.createElement('p');tip.className='inspector-note';
 tip.textContent=o.lightType==='directional'?'Transform applique la rotation et la couleur du GameObject. Le mode historique conserve le soleil piloté par l’heure. Ombres : réglage « Ombres 3D » de la qualité et Shadow Distance de la fenêtre Lighting.'
  :'8 lumières proches rendues à la fois. Ombres : 8 cases par image (Spot = 1, Point = 6), lumières les plus proches d’abord ; « Ombres 3D » doit être actif dans la qualité.';
 body.append(tip);
}
const LIGHT2D_LAYER_LABELS={auto:'Auto',background:'Arrière-plan',tilemaps:'Tilemaps',sprites:'Sprites',props:'Décors',effects:'Effets',hud:'HUD',unlit:'Non éclairé'};
// LIGHT.2D.01: which light layer a renderer is drawn in (shown when the 2D scene has a Light 2D).
function renderLightLayer2d(body,o){
 const line=document.createElement('div');line.className='property-row';const title=document.createElement('label');title.textContent='Light Layer';const select=document.createElement('select');select.id='inspector-light-layer-'+(++inspectorFieldSerial);title.htmlFor=select.id;select.disabled=state.playing;select.setAttribute('aria-label','Couche d’éclairage 2D');
 for(const v of LIGHT2D_OBJECT_LAYERS){const option=document.createElement('option');option.value=v;option.textContent=v==='auto'?'Auto ('+LIGHT2D_LAYER_LABELS[lightLayerOf2d({...o,lightLayer2d:'auto'})]+')':LIGHT2D_LAYER_LABELS[v];select.append(option)}
 select.value=LIGHT2D_OBJECT_LAYERS.includes(o.lightLayer2d)?o.lightLayer2d:'auto';
 select.onchange=()=>{if(select.value==='auto')delete o.lightLayer2d;else o.lightLayer2d=select.value;record('Light Layer 2D');notify()};
 line.append(title,select);body.append(line);
}
// URP Light 2D: radii in metres (64 px = 1 m) as Unity shows them, angles in degrees.
function renderLight2d(body,o){
 const c=o.light2d,row=(label,control)=>{const line=document.createElement('div');line.className='property-row';const title=document.createElement('label');title.textContent=label;control.id='inspector-light2d-'+(++inspectorFieldSerial);title.htmlFor=control.id;line.append(title,control);body.append(line);return control};
 const commit=label=>{o.light2d=light2dSettings(o.light2d);record('Light 2D : '+label);notify()};
 const number=(label,key,value,{min=0,max=Infinity,scale=1}={})=>{const input=document.createElement('input');input.type='text';input.inputMode='decimal';input.value=String(Math.round(value/scale*1000)/1000);input.dataset.light2dField=key;
  input.onchange=()=>{let v;try{v=inspectorNumber(input.value);input.setCustomValidity('')}catch(error){input.setCustomValidity(error.message);input.reportValidity();return}c[key]=Math.min(max,Math.max(min,v))*scale;commit(label)};return row(label,input)};
 const enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=c.enabled!==false;enabled.onchange=()=>{c.enabled=enabled.checked;commit('Enabled')};row('Enabled',enabled);
 const type=document.createElement('select');for(const [v,t] of [['global','Global'],['spot','Spot']]){const option=document.createElement('option');option.value=v;option.textContent=t;type.append(option)}type.value=c.lightType==='global'?'global':'spot';type.onchange=()=>{c.lightType=type.value;commit('Light Type')};row('Light Type',type);
 const color=document.createElement('input');color.type='color';color.value=light2dSettings(c).color;color.setAttribute('aria-label','Couleur de la lumière 2D');color.onchange=()=>{c.color=color.value;commit('Color')};row('Color',color);
 number('Intensity','intensity',light2dSettings(c).intensity,{max:20});
 if(c.lightType!=='global'){const s=light2dSettings(c);
  number('Radius Inner (m)','innerRadius',s.innerRadius,{max:s.outerRadius/64,scale:64});number('Radius Outer (m)','outerRadius',s.outerRadius,{max:1500,scale:64});
  number('Inner Spot Angle','innerAngle',s.innerAngle,{max:s.outerAngle});number('Outer Spot Angle','outerAngle',s.outerAngle,{max:360});
  number('Falloff Strength','falloffIntensity',s.falloffIntensity,{max:1})}
 const tip=document.createElement('p');tip.className='inspector-note';
 tip.textContent=c.lightType==='global'?'Global : couleur ambiante de toute la scène 2D. Sans Global Light 2D, ce qui n’est pas éclairé par un Spot reste noir (comme URP). Une intensité 1 laisse les sprites inchangés.':'Spot : part du pivot de l’objet, le cône suit sa rotation (vers le haut à 0°). 360° = tout autour. La lumière ne peut pas rendre un sprite plus clair que sa couleur d’origine : baisse la Global Light 2D pour voir les Spots.';
 body.append(tip);
 // LIGHT.2D.01: the light layers this light lights (Unity's Target Sorting Layers). HUD off by default.
 const targets=document.createElement('fieldset');targets.className='light2d-targets';targets.disabled=state.playing;const legend=document.createElement('legend');legend.textContent='Target Layers';targets.append(legend);
 const on=light2dSettings(c).targets;
 for(const layer of LIGHT2D_LAYERS){const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=on.includes(layer);box.dataset.light2dTarget=layer;box.setAttribute('aria-label','La lumière 2D éclaire : '+LIGHT2D_LAYER_LABELS[layer]);
  box.onchange=()=>{const now=light2dSettings(c).targets.filter(v=>v!==layer);c.targets=box.checked?[...now,layer]:now;commit('Target Layers')};label.append(box,' '+LIGHT2D_LAYER_LABELS[layer]);targets.append(label)}
 body.append(targets);
 const remove=document.createElement('button');remove.type='button';remove.textContent='Retirer Light 2D';remove.disabled=state.playing;remove.onclick=()=>{delete o.light2d;record('Retirer Light 2D');notify()};body.append(remove);
}
function component(parent,title,build){
 const details=document.createElement('details');details.className='inspector-component';details.dataset.componentTitle=title;
 details.open=title==='Transform';
 const summary=document.createElement('summary');const icon=document.createElement('span');icon.className='unity-component-icon';icon.textContent=title==='Transform'?'✥':title.includes('Collider')?'◇':title.includes('Animator')?'▷':title.includes('Renderer')?'▧':title.includes('Audio')?'♫':'▣';summary.append(icon,document.createTextNode(title));
 const body=document.createElement('div');body.className='component-content';
 details.append(summary,body);build(body);parent.append(details);

}
const nativeComponentCatalog={
 'Physics / C#':{Rigidbody:{gravity:9.81,restitution:0,friction:.5}}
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

// Components removed from WarLike: their data stays on the object (never erased on load or save).
// The card says so; only an explicit click removes the data, with Undo.
function removedComponentCards(root,o){
 for(const c of removedComponentsOf(o))component(root,'Composant supprimé · '+c.name,body=>{
  const note=document.createElement('p');note.className='inspector-warning';note.textContent='Ce composant n’existe plus dans WarLike. Ses données sont conservées dans le projet mais n’ont plus aucun effet en Play ni à l’export. Écris ce comportement dans un script (WarScript, C#, JavaScript) ou avec WarNode / Blueprint.';
  const drop=document.createElement('button');drop.type='button';drop.textContent='Retirer ces données';drop.disabled=state.playing;
  drop.onclick=()=>{if(state.playing)return;if(dropRemovedComponent(o,c.key)){record('Retirer le composant supprimé '+c.name);notify()}};
  body.append(note,drop);
 });
}
function finishInspector(root,o,templates){removedComponentCards(root,o);renderWebScriptInspector(root,o,{component});renderWarScriptInspector(root,o,{component,live:entry=>liveInspectorFields.push(entry)});if(o.csharpScript)component(root,'Script C#',body=>{const reference=document.createElement('p');reference.textContent=o.csharpScript.name||'Script C#';const open=document.createElement('button');open.type='button';open.textContent='Ouvrir dans Script Studio';open.onclick=openCSharpEditor;const native=document.createElement('button');native.type='button';native.textContent='Utiliser Play C# natif';native.disabled=state.playing;native.onclick=()=>{gameProject.runtimeBackend='native';record('Play C# natif');notify()};const portable=document.createElement('button');portable.type='button';portable.textContent='Convertir et utiliser WarScript Web';portable.disabled=state.playing||o.csharpScript.enabled===false;const help=document.createElement('p');help.textContent='Conversion du sous-ensemble compatible, sans compilation .NET. Garde le C# original, le désactive sur cet objet et active sa copie WarScript pour Play et export Web. Les API incompatibles bloquent la conversion.';portable.onclick=()=>{if(state.playing)return;try{const result=createCSharpWebCopy(o,gameProject,state.entities);Object.assign(o,result.entity);Object.assign(gameProject,result.project);record('Créer la copie WarScript Web du C#');notify()}catch(error){globalThis.alert?.('Conversion impossible : '+error.message)}};body.append(reference,open,native,help,portable)});renderBlueprintInstance(root,o,component);if(o.animatorGraph)component(root,'Animator',body=>{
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
  try{assignAnimatorControllerAsset(gameProject,o,selected.value,{shared:true});record('Assigner Animator Controller');notify()}
  catch(error){window.alert('Animator : '+error.message)}
 };
 const create=document.createElement('button');create.type='button';create.textContent='Créer Controller';
 create.disabled=state.playing;create.onclick=()=>{
  if(state.playing)return;
  try{createAnimatorControllerAsset(gameProject,o,{name:controllerName.value.trim()||o.name+' Controller',shared:true});record('Créer Animator Controller réutilisable');notify()}
  catch(error){window.alert('Animator : '+error.message)}
 };
 const update=document.createElement('button');update.type='button';update.textContent='Enregistrer Controller';
 update.disabled=state.playing||!choices.some(a=>a.id===o.animatorControllerId);
 update.onclick=()=>{
  if(state.playing||!window.confirm('Publier ce graphe dans le Controller du projet ? Les instances partagées sans modifications locales seront actualisées automatiquement.'))return;
  try{saveAnimatorControllerAsset(gameProject,o,{entities:state.entities});record('Enregistrer Animator Controller');notify()}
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
 if(o.animatorControllerId&&choices.some(a=>a.id===o.animatorControllerId)){const link=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=o.animatorControllerShared===true;toggle.disabled=state.playing;toggle.setAttribute('aria-label','Controller partagé');link.append(toggle,document.createTextNode(' Controller partagé · suivre les révisions publiées'));toggle.onchange=()=>{try{setAnimatorControllerShared(gameProject,o,toggle.checked);record('Mode Controller partagé');notify()}catch(error){if(toggle.checked&&window.confirm(error.message+' Confirmer ?')){try{setAnimatorControllerShared(gameProject,o,true,{confirmed:true});record('Lier Controller partagé');notify();return}catch(failure){window.alert(failure.message)}}toggle.checked=o.animatorControllerShared===true}};body.append(link);}
 if(animatorControllerOutdated(gameProject,o)){const warning=document.createElement('small');warning.textContent='Controller mis à jour ou absent : la version locale est conservée. Synchronise pour récupérer la dernière révision.';body.append(warning)}

 row('Avatar',o.animationRig?.avatar?'Humanoid':'Aucun · choisir un rig');
 const rootMotion=document.createElement('label');rootMotion.className='inspector-animator-root-motion';
 const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=!!o.animationRig?.rootMotion?.enabled;
 toggle.onchange=()=>{o.animationRig??={enabled:true,clips:[],activeClip:'',playOnStart:false,rootMotion:{enabled:false}};
   o.animationRig.rootMotion??={enabled:false};o.animationRig.rootMotion.enabled=toggle.checked;record('Animator : Root Motion');notify()};
 rootMotion.append(toggle,document.createTextNode('Appliquer Root Motion'));body.append(rootMotion);
 const b=document.createElement('button');b.type='button';b.className='inspector-animator-open';b.textContent='Ouvrir Animator';
 b.onclick=()=>document.dispatchEvent(new CustomEvent('warlike:animator-open',{detail:{id:o.id}}));body.append(b);
});renderUiComponentsInspector(root,o);renderWarTextMeshInspector(root,o);renderEditorCameraInspector(root,o);renderGaiaRoadInspector(root,o);renderGenericComponents(root,o);finishComponentInspector(root,o,templates,nativeComponentCatalog,renderNativeComponents,openCSharpEditor);decorateInspectorComponents(root,o);enhanceInspectorDetails(root,o)}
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
// Sprite Socket 2D: attaches this object (a Light 2D, a weapon, an effect…) to an animated point of another
// object's sprite sheet. The point moves with the frame that is drawn, in Scene and in Play.
function renderSpriteSocketInspector(root,object){
 if(workspace.mode!=='2d')return;
 // SOCKET.CATALOG.01: no section on an object that has no socket; it is added from Add Component (Animation).
 if(!object.socket2d)return;
 const details=document.createElement('details');details.className='inspector-component';details.open=Boolean(object.socket2d);
 const heading=document.createElement('summary');heading.textContent='Sprite Socket 2D · Attachement animé';details.append(heading);
 const help=document.createElement('p');help.className='notice';help.textContent='Attache cet objet à un point animé (main, tête, buste…) de la feuille de sprites d’un autre objet. Pour une Light 2D, mettez Rotation offset à 90 : la lumière éclaire le long de son axe haut.';details.append(help);
 if(!object.socket2d){
  const btn=document.createElement('button');btn.type='button';btn.textContent='+ Ajouter Sprite Socket 2D';btn.disabled=state.playing;
  btn.onclick=()=>{object.socket2d={enabled:true,targetId:null,socket:'',offset:[0,0],rotationOffset:object.light2d?90:0,followRotation:true};record('Ajouter Sprite Socket 2D');notify()};
  details.append(btn);root.append(details);return;
 }
 const socket=object.socket2d;
 const source=document.createElement('select');source.setAttribute('aria-label','GameObject animé du socket 2D');
 source.append(new Option('Choisir un sprite animé avec sockets',''));
 for(const e of state.entities.filter(e=>e.id!==object.id&&spriteSocketNames2d(e).length))source.append(new Option(e.name,String(e.id)));
 source.value=socket.targetId===null||socket.targetId===undefined?'':String(socket.targetId);bindObjectReferenceDrop(source);
 const label=document.createElement('label');label.textContent='GameObject animé';label.append(source);details.append(label);
 const point=document.createElement('select');point.setAttribute('aria-label','Socket du sprite');
 const target=state.entities.find(e=>e.id===socket.targetId),names=spriteSocketNames2d(target);
 point.append(new Option(names.length?'Choisir un socket':'Ce sprite n’a pas de socket',''));for(const n of names)point.append(new Option(n,n));point.value=names.includes(socket.socket)?socket.socket:'';
 const pointLabel=document.createElement('label');pointLabel.textContent='Socket';pointLabel.append(point);details.append(pointLabel);
 source.onchange=()=>{const id=source.value?Number(source.value):null;if(!validSocket2dTarget(state.entities,object.id,id)){window.alert('Ce choix créerait une boucle d’attachements.');source.value=socket.targetId===null?'':String(socket.targetId);return}socket.targetId=id;socket.socket='';record('Sprite Socket 2D : objet');notify()};
 point.onchange=()=>{socket.socket=point.value;record('Sprite Socket 2D : socket');notify()};
 const offsets=document.createElement('div');offsets.className='property-row';offsets.textContent='Offset (px)';
 for(const [i,axis] of ['X','Y'].entries()){
  const input=document.createElement('input');input.type='number';input.step='1';input.value=String(socket.offset?.[i]??0);input.style.width='40%';input.setAttribute('aria-label','Sprite socket offset '+axis);
  input.onchange=()=>{const value=Number(input.value);if(!Number.isFinite(value))return;socket.offset??=[0,0];socket.offset[i]=value;record('Sprite Socket 2D : offset '+axis);notify()};
  offsets.append(input);
 }
 details.append(offsets);
 const followLabel=document.createElement('label');followLabel.className='property-row';
 const follow=document.createElement('input');follow.type='checkbox';follow.checked=socket.followRotation!==false;follow.setAttribute('aria-label','Suivre la direction du socket');
 follow.onchange=()=>{socket.followRotation=follow.checked;record('Sprite Socket 2D : suivre rotation');notify()};
 followLabel.append(follow,document.createTextNode(' Suivre la direction du socket'));details.append(followLabel);
 const rot=document.createElement('label');rot.className='property-row';rot.textContent='Rotation offset (degrés)';
 const rotInput=document.createElement('input');rotInput.type='number';rotInput.step='1';rotInput.value=String(socket.rotationOffset??0);rotInput.setAttribute('aria-label','Sprite socket rotation offset');
 rotInput.onchange=()=>{const value=Number(rotInput.value);if(!Number.isFinite(value))return;socket.rotationOffset=value;record('Sprite Socket 2D : rotation');notify()};
 rot.append(rotInput);details.append(rot);
 const enabledLabel=document.createElement('label');enabledLabel.className='property-row';const enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=socket.enabled!==false;enabled.setAttribute('aria-label','Sprite socket actif');
 enabled.onchange=()=>{socket.enabled=enabled.checked;record('Sprite Socket 2D : actif');notify()};enabledLabel.append(enabled,document.createTextNode(' Actif'));details.append(enabledLabel);
 const remove=document.createElement('button');remove.type='button';remove.textContent='Retirer Sprite Socket 2D';remove.disabled=state.playing;
 remove.onclick=()=>{delete object.socket2d;record('Retirer Sprite Socket 2D');notify()};details.append(remove);root.append(details);
}
function renderBoneSocketInspector(root,object){
 if(workspace.mode!=='3d')return;
 // SOCKET.CATALOG.01: no section on an object that has no socket; it is added from Add Component (Animation).
 if(!object.socket3d)return;
 const details=document.createElement('details');details.className='inspector-component';details.open=Boolean(object.socket3d);
 const heading=document.createElement('summary');heading.textContent='Bone Socket · Attachement animé';details.append(heading);
 const help=document.createElement('p');help.className='notice';help.textContent='Attache cet objet à un os ou à un socket Modeliser d’un personnage GLB riggé. Les positions sont actualisées depuis l’Animator pendant la lecture.';details.append(help);
 if(!object.socket3d){
  const btn=document.createElement('button');btn.type='button';btn.textContent='+ Ajouter Bone Socket';btn.disabled=state.playing;
  btn.onclick=()=>{object.socket3d={enabled:true,targetId:null,bone:'',offset:[0,0,0],followRotation:true};record('Ajouter Bone Socket');notify()};
  details.append(btn);root.append(details);return;
 }
 const socket=object.socket3d;
 const source=document.createElement('select');source.setAttribute('aria-label','GameObject parent du socket');
 const no=document.createElement('option');no.value='';no.textContent='Choisir un personnage riggé';source.append(no);
 for(const e of state.entities.filter(e=>e.id!==object.id&&(e.model3dId||e.assetId))){const opt=document.createElement('option');opt.value=String(e.id);opt.textContent=e.name;source.append(opt)}
 source.value=socket.targetId===null?'':String(socket.targetId);bindObjectReferenceDrop(source);
 const bone=document.createElement('select');bone.setAttribute('aria-label','Os du squelette pour le socket');
 const label=document.createElement('label');label.textContent='GameObject animé';label.append(source);details.append(label);
 const boneLabel=document.createElement('label');boneLabel.textContent='Os / socket de fixation';boneLabel.append(bone);details.append(boneLabel);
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
   const counts=new Map();for(const node of nodes)if(node?.name)counts.set(node.name,(counts.get(node.name)||0)+1);
   const imported=new Set((data.rig?.sockets||[]).filter(s=>nodes[s.node]?.name===s.name&&counts.get(s.name)===1).map(s=>s.name));
   const socketsGroup=document.createElement('optgroup');socketsGroup.label='Sockets Modeliser';
   const bonesGroup=document.createElement('optgroup');bonesGroup.label='Os et nœuds du squelette';
   bone.append(new Option('Choisir un point de fixation',''));
   for(const node of nodes){if(!node?.name||counts.get(node.name)!==1)continue;const option=new Option(node.name,node.name);(imported.has(node.name)?socketsGroup:bonesGroup).append(option);}
   if(socketsGroup.children.length)bone.append(socketsGroup);if(bonesGroup.children.length)bone.append(bonesGroup);
   bone.value=nodes.some(node=>node?.name===socket.bone)?socket.bone:'';
   if(!bone.value&&bone.options.length)bone.selectedIndex=0;
  }catch(error){bone.replaceChildren();bone.append(new Option('Os indisponibles : '+error.message,''))}
 };
 source.onchange=()=>{const id=source.value?Number(source.value):null;try{validateBoneSocketTarget3d(state.entities,object.id,id)}catch(error){window.alert(error.message);source.value=socket.targetId===null?'':String(socket.targetId);return}/* The fixing point is kept: a weapon made for Socket_Weapon goes there on any character that has it. */socket.targetId=id;record('Bone Socket : personnage');notify()};
 bone.onchange=()=>{socket.bone=bone.value;record('Bone Socket : os');notify()};
 const offsets=document.createElement('div');offsets.className='property-row';offsets.textContent='Offset (m)';
 for(const [i,axis] of ['X','Y','Z'].entries()){
  const input=document.createElement('input');input.type='number';input.step='.01';input.value=String(socket.offset?.[i]??0);input.style.width='30%';input.setAttribute('aria-label','Socket offset '+axis);
  input.onchange=()=>{const value=Number(input.value);if(!Number.isFinite(value))return;socket.offset??=[0,0,0];socket.offset[i]=value;record('Bone Socket : offset '+axis);notify()};
  offsets.append(input);
 }
 details.append(offsets);
 const followLabel=document.createElement('label');followLabel.className='property-row';
 const follow=document.createElement('input');follow.type='checkbox';follow.checked=socket.followRotation!==false;
 follow.setAttribute('aria-label','Hériter de la rotation de l’os');
 follow.onchange=()=>{socket.followRotation=follow.checked;record('Bone Socket : suivre rotation');notify()};
 followLabel.append(follow,document.createTextNode(' Suivre rotation de l’os'));details.append(followLabel);
 const rotation=document.createElement('div');rotation.className='property-row';rotation.textContent='Rotation offset (degrés)';
 for(const [i,axis] of ['X','Y','Z'].entries()){
  const input=document.createElement('input');input.type='number';input.step='1';input.value=String(socket.rotationOffset?.[i]??0);
  input.style.width='30%';input.setAttribute('aria-label','Socket rotation '+axis);
  input.onchange=()=>{const value=Number(input.value);if(!Number.isFinite(value))return;socket.rotationOffset??=[0,0,0];socket.rotationOffset[i]=value;record('Bone Socket : rotation '+axis);notify()};
  rotation.append(input);
 }
 details.append(rotation);
 const option=(key,label,title,point,empty)=>{
  const value=socket[key],on=!!value&&value.enabled!==false,line=document.createElement('label'),check=document.createElement('input');line.className='property-row';check.type='checkbox';check.checked=on;check.setAttribute('aria-label',label);
  check.onchange=()=>{socket[key]={...empty,...socket[key],enabled:check.checked};record('Bone Socket : '+label);notify()};line.append(check,document.createTextNode(' '+label));details.append(line);if(!on)return;
  const place=document.createElement('div');place.className='property-row';place.textContent=title;
  for(const [i,axis] of ['X','Y','Z'].entries()){
   const input=document.createElement('input');input.type='number';input.step='.01';input.value=String(value[point]?.[i]??0);input.style.width='30%';input.setAttribute('aria-label',label+' '+axis);
   input.onchange=()=>{const number=Number(input.value);if(!Number.isFinite(number))return;value[point]=[0,1,2].map(k=>k===i?number:Number(value[point]?.[k])||0);record('Bone Socket : '+label+' '+axis);notify()};place.append(input);
  }
  details.append(place);
 };
 option('secondHand','Seconde main sur l’objet','Seconde main (m, depuis le centre)','position',{position:[0,0,0]});
 option('carry','Porté à l’épaule','Depuis l’épaule (m)','offset',{joint:'rightUpperArm',offset:[-.045,.15,.1]});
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
    const input=document.createElement('input');input.type='number';input.step='any';input.value=String(value?.[axis]??0);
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
   input.setAttribute('aria-label',meta.label||key);
   input.onchange=()=>apply(meta.type==='boolean'?input.checked:input.value);
   line.append(input);
  }
  section.append(line);
 }
 root.append(section);
}
function mountAuthoringAudit(root,object){
 if(!object.model3dId)return;
 const renderer=[...root.querySelectorAll(':scope>.inspector-component')].find(card=>card.dataset.componentTitle==='Mesh Renderer · Matériau');
 if(!renderer)return;
 const section=document.createElement('section');section.className='creative-window warlike-model-import-window';section.id='modelRigImportWindow';section.hidden=true;
 const header=document.createElement('header');const title=document.createElement('strong');title.textContent='Import du modèle · Rig · Animations';
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fermer import du modèle');
 close.onclick=()=>{section.hidden=true;section.remove()};header.append(title,close);
 const scroll=document.createElement('div');scroll.className='creative-body';section.append(header,scroll);
 renderer._openModelRigImport=()=>{document.querySelector('#modelRigImportWindow')?.remove();document.body.append(section);section.hidden=false};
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
 const poseButton=document.createElement('button');poseButton.type='button';poseButton.textContent='Diagnostiquer la pose de repos';
 poseButton.onclick=async()=>{
  if(poseButton.disabled)return;poseButton.disabled=true;
  const modelId=object.model3dId;
  try{
   const geometry=await getModelGeometry(modelId);
   if(!section.isConnected||object.model3dId!==modelId)return;
   if(!geometry.rig)throw Error('Squelette absent.');
   const report=inspectHumanoidRestPose(geometry.rig,object.animationRig?.avatar);
   results.textContent=['Pose de repos : '+report.pose,...report.errors,...report.warnings].join(' · ');
  }catch(error){if(section.isConnected)results.textContent='Diagnostic de pose : '+error.message}
  finally{poseButton.disabled=false}
 };
 const batch=document.createElement('button');batch.type='button';batch.textContent='Transférer la sélection GLB';
 batch.disabled=true;
 const batchSelect=document.createElement('select');batchSelect.multiple=true;batchSelect.size=5;batchSelect.disabled=true;
 batchSelect.setAttribute('aria-label','Animations GLB à transférer par lots');
 let loadedSource='';
 const originalLoad=loadClips.onclick;
 loadClips.onclick=async()=>{
  batch.disabled=true;batchSelect.disabled=true;batchSelect.replaceChildren();loadedSource='';
  const source=sourceInput.value.trim();await originalLoad();
  if(!section.isConnected||sourceInput.value.trim()!==source||clipsSelect.disabled)return;
  loadedSource=source;
  const counts=new Map();
  for(const item of clipsSelect.options)counts.set(item.value,(counts.get(item.value)||0)+1);
  for(const item of clipsSelect.options){const option=item.cloneNode(true);option.disabled=counts.get(item.value)!==1;option.selected=false;batchSelect.append(option)}
  batchSelect.disabled=false;
 };
 sourceInput.addEventListener('input',()=>{loadedSource='';batch.disabled=true;batchSelect.disabled=true;clipsSelect.disabled=true;transfer.disabled=true});
 batchSelect.onchange=()=>{batch.disabled=state.playing||!loadedSource||!batchSelect.selectedOptions.length||batchSelect.selectedOptions.length>32};
 batch.onclick=async()=>{
  if(state.playing||!section.isConnected||!state.entities.includes(object)||!loadedSource||sourceInput.value.trim()!==loadedSource||batch.disabled)return;
  const names=Array.from(batchSelect.selectedOptions).map(option=>option.value);
  const requests=names.map(sourceClipName=>({sourceModelId:loadedSource,sourceClipName,fps:Number(fpsInput.value)}));
  const existing=new Set((object.animationRig?.clips||[]).map(c=>c.name));
  if(requests.some(r=>existing.has(r.sourceClipName+' · retarget'))){
   if(!window.confirm('Remplacer les clips transférés déjà présents ?'))return;
   for(const r of requests)r.replace=existing.has(r.sourceClipName+' · retarget');
  }
  batch.disabled=true;loadClips.disabled=true;transfer.disabled=true;batchSelect.disabled=true;
  try{
   // Stage independently so a scene change or Play start cannot commit stale UI edits.
   const modelId=object.model3dId,baseline=object.animationRig,snapshot=JSON.stringify(baseline);
   const staged={model3dId:modelId,animationRig:baseline?structuredClone(baseline):undefined};
   const transferred=await retargetImportedHumanoidBatch(staged,requests);
   if(state.playing||!section.isConnected||!state.entities.includes(object)||object.model3dId!==modelId||object.animationRig!==baseline||JSON.stringify(object.animationRig)!==snapshot)throw Error('GameObject ou contexte modifié pendant le transfert.');
   object.animationRig=staged.animationRig;
   record('Animator : transfert groupé de '+transferred.length+' clips');
   results.textContent=transferred.length+' clips transférés. Configure leurs états dans Animator.';
   notify();
  }catch(error){if(section.isConnected)results.textContent='Transfert groupé refusé : '+error.message}
  finally{loadClips.disabled=false;batchSelect.disabled=!loadedSource;batchSelect.onchange();transfer.disabled=state.playing||clipsSelect.disabled}
 };
 const sourceFile=document.createElement('input');sourceFile.type='file';sourceFile.accept='.glb';
 sourceFile.setAttribute('aria-label','Importer un GLB animation source local');
 sourceFile.onchange=async()=>{
  const file=sourceFile.files?.[0];if(!file)return;
  sourceFile.disabled=true;
  try{
   const imported=await registerLocalAnimationSource(file);
   if(!section.isConnected)return;
   sourceInput.value=imported.id;sourceInput.dispatchEvent(new Event('input'));
   await loadClips.onclick();
  }catch(error){if(section.isConnected)results.textContent='Source animation refusée : '+error.message}
  finally{sourceFile.value='';sourceFile.disabled=false}
 };
 const transferTitle=document.createElement('strong');transferTitle.textContent='Retargeting entre modèles GLB';
 transferGroup.append(transferTitle,sourceFile,sourceInput,loadClips,clipsSelect,clipName,fpsInput,transfer,batchSelect,batch);
 const gripGroup=document.createElement('div');gripGroup.className='warlike-glb-retarget-controls';
 const gripTitle=document.createElement('strong');gripTitle.textContent='IK · Prise à deux mains';
 const primary=document.createElement('select');primary.setAttribute('aria-label','Main principale');
 for(const [value,name] of [['right','Droite'],['left','Gauche']]){const option=document.createElement('option');option.value=value;option.textContent=name;primary.append(option)}
 const currentGrip=()=>object.animationRig?.ik?.find(goal=>goal.anchorBone);
 const existing=currentGrip();
 if(existing&&existing.anchorBone===object.animationRig?.avatar?.bones?.leftHand)primary.value='left';
 const numeric=(label,value,step)=>{
  const field=document.createElement('label');field.textContent=label;
  const input=document.createElement('input');input.type='number';input.step=step;input.value=String(value);input.setAttribute('aria-label',label);
  field.append(input);gripGroup.append(field);return input;
 };
 gripGroup.append(gripTitle,primary);
 const offsets=['X','Y','Z'].map((axis,i)=>numeric('Offset prise '+axis,existing?.target?.[i]??0,'0.01'));
 const weight=numeric('Poids IK prise',existing?.weight??1,'0.05');weight.min='0';weight.max='1';
 const orientLabel=document.createElement('label');orientLabel.textContent='Orienter le poignet secondaire';
 const orient=document.createElement('input');orient.type='checkbox';orient.checked=Array.isArray(existing?.gripRotation);orient.setAttribute('aria-label','Orienter le poignet secondaire');orientLabel.append(orient);gripGroup.append(orientLabel);
 const rotations=['X','Y','Z'].map((axis,i)=>numeric('Rotation prise '+axis,existing?.gripRotation?.[i]??0,'1'));
 const rotationWeight=numeric('Poids rotation prise',existing?.rotationWeight??1,'0.05');rotationWeight.min='0';rotationWeight.max='1';
 const refreshOrientation=()=>{for(const input of [...rotations,rotationWeight])input.disabled=!orient.checked};
 orient.onchange=refreshOrientation;refreshOrientation();
 const hint=document.createElement('small');hint.textContent='Offsets dans les unités locales de l’os principal ; rotations XYZ relatives en degrés. Calibrer selon le modèle.';
 const applyGrip=document.createElement('button');applyGrip.type='button';applyGrip.textContent='Appliquer prise deux mains';
 const removeGrip=document.createElement('button');removeGrip.type='button';removeGrip.textContent='Supprimer prise deux mains';
 const refreshGrip=()=>{applyGrip.disabled=state.playing;removeGrip.disabled=state.playing||!currentGrip()};
 refreshGrip();
 const isLive=()=>section.isConnected&&!state.playing&&state.entities.includes(object)&&workspace.mode==='3d';
 applyGrip.onclick=async()=>{
  if(!isLive()||applyGrip.disabled)return;
  const values=[...offsets,weight].map(input=>input.valueAsNumber);
  if(!values.every(Number.isFinite)||values[3]<0||values[3]>1){results.textContent='Offsets et poids IK invalides.';return}
  const wrist=orient.checked?{gripRotation:rotations.map(input=>input.valueAsNumber),rotationWeight:rotationWeight.valueAsNumber}:{};
  if(orient.checked&&(!wrist.gripRotation.every(Number.isFinite)||!Number.isFinite(wrist.rotationWeight)||wrist.rotationWeight<0||wrist.rotationWeight>1)){results.textContent='Orientation de prise invalide.';return}
  const hand=primary.value,baseline=object.animationRig,snapshot=JSON.stringify(baseline),modelId=object.model3dId;
  const secondary=hand==='right'?'left':'right',tip=baseline?.avatar?.bones?.[secondary+'Hand'];
  const needsReplace=Boolean(baseline?.ik?.some(goal=>goal.anchorBone||goal.type==='twoBone'&&goal.tip===tip));
  if(needsReplace&&!window.confirm('Remplacer la prise relative ou la contrainte de la main secondaire ?'))return;
  applyGrip.disabled=true;removeGrip.disabled=true;
  try{
   const geometry=await getModelGeometry(modelId);
   if(!isLive()||object.model3dId!==modelId||object.animationRig!==baseline||JSON.stringify(object.animationRig)!==snapshot)throw Error('Contexte modifié pendant le chargement.');
   if(!geometry.rig?.skins?.some(s=>s.joints?.length))throw Error('Personnage skinné requis.');
   const staged={animationRig:structuredClone(baseline)};
   if(needsReplace&&staged.animationRig)staged.animationRig.ik=(staged.animationRig.ik||[]).filter(goal=>!goal.anchorBone);
   configureHumanoidTwoHandGrip(staged,geometry.rig,{primary:hand,offset:values.slice(0,3),weight:values[3],...wrist,replace:needsReplace});
   object.animationRig=staged.animationRig;
   record('Inspector : prise à deux mains');results.textContent='Prise à deux mains enregistrée.';notify();
  }catch(error){if(section.isConnected)results.textContent='Prise IK refusée : '+error.message}
  finally{refreshGrip()}
 };
 removeGrip.onclick=()=>{
  if(!isLive()||removeGrip.disabled||!currentGrip())return;
  if(!window.confirm('Supprimer la prise à deux mains ?'))return;
  const config=structuredClone(object.animationRig);config.ik=config.ik.filter(goal=>!goal.anchorBone);
  const errors=inspectAnimationRig(config);if(errors.length){results.textContent=errors.join('; ');return}
  object.animationRig=config;record('Inspector : supprimer prise à deux mains');results.textContent='Prise à deux mains supprimée.';refreshGrip();notify();
 };
 gripGroup.append(hint,applyGrip,removeGrip);
 scroll.append(heading,button,poseButton,avatarButton,transferGroup,gripGroup,results);
}
export function renderInspector(){initAssetInspection(renderInspector);const root=document.querySelector('#properties');const objects=inspectedObjects(),o=objects.at(-1),asset=inspectedAsset();const signature=inspectorContext()+':'+(asset?'asset:'+asset.id:objects.map(object=>object.id).join(','));
// Gaia follows the actual single-object Inspector context, not a stale selection.
if(asset||objects.length!==1||inspectorDebug()||workspace.mode!=='3d'||state.playing)mountGaiaInspector(null,null);
// During Play the values stay editable: a field being typed in is not rebuilt under the cursor.
if(state.playing&&root.dataset.inspection===signature&&root.contains(document.activeElement)&&document.activeElement?.matches?.('input,select,textarea'))return;liveInspectorFields.length=0;const scroll=root.dataset.inspection===signature?root.scrollTop:0;root.dataset.inspection=signature;root.replaceChildren();inspectorWindowHeader(root,asset?[asset]:objects,asset?assetInspectorLock():{});requestAnimationFrame(()=>{root.scrollTop=scroll});if(asset){if(inspectorDebug())renderInspectorDebug(root,[asset]);else renderAssetInspector(root,asset);return}if(!o){const empty=document.createElement('p');empty.className='inspector-empty';empty.textContent='Sélectionne un GameObject dans Hierarchy ou une ressource dans Project pour afficher ses propriétés.';root.append(empty);return}if(inspectorDebug()){renderInspectorDebug(root,objects);return}if(objects.length>1){if(workspace.mode==='3d')renderHeldObjectInspector(root,objects);renderMultipleInspector(root,objects);return}

const header=document.createElement('div');header.className='inspector-object';
const identity=document.createElement('div');identity.className='unity-object-identity';
const icon=document.createElement('span');icon.className='unity-object-icon';icon.textContent=workspace.mode==='3d'?'◇':'▧';
const activeToggle=document.createElement('input');activeToggle.type='checkbox';
activeToggle.checked=activeSelf(o);
activeToggle.setAttribute('aria-label','GameObject actif');
activeToggle.title='Actif (SetActive) : même drapeau que gameObject.SetActive dans les scripts ; un objet inactif est ignoré par le jeu · Alt+Shift+A';
activeToggle.onchange=()=>{setActiveSelf(o,activeToggle.checked);if(state.playing)syncActiveHierarchy(state.entities);record((activeToggle.checked?'Activer ':'Désactiver ')+o.name);notify()};
const name=document.createElement('input');name.className='inspector-object-name';name.value=o.name;name.title='Nom du GameObject';name.setAttribute('aria-label','Nom du GameObject');name.onchange=()=>{o.name=name.value.trim()||o.name;record('Renommer GameObject');notify()};identity.append(icon,activeToggle,name);
const meta=document.createElement('small');meta.className='unity-object-meta';meta.textContent=o.type+' · #'+o.id;
const labels=document.createElement('div');labels.className='unity-object-labels';
// Tags are the object's groups: several are allowed, separated by commas. Blueprints and WarScript can target a whole tag.
for(const [key,label,value] of [['tags','Tag',tagsOf(o).join(', ')],['layer','Layer',o.layer||'Default'],['hierarchyGroup','Groupe',o.hierarchyGroup||'']]){
 const control=document.createElement('label');control.className='unity-object-metadata-field';
 const title=document.createElement('span');title.textContent=label;
 const input=document.createElement('input');input.type='text';input.value=value;
 input.placeholder=key==='tags'?'Untagged':key==='layer'?'Default':'Aucun';
 input.maxLength=key==='tags'?400:80;input.setAttribute('aria-label',label+' du GameObject');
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
// Keep the legacy Play rendering flag independent of GameObject activation.
const renderField=document.createElement('label');
renderField.className='unity-object-static-field';
const visible=document.createElement('input');visible.type='checkbox';visible.checked=o.visible!==false;visible.title='Rendu visuel en jeu uniquement. Les lumières, scripts et collisions restent actifs.';visible.setAttribute('aria-label','Afficher le rendu en Play');visible.onchange=()=>{o.visible=visible.checked;record('Rendu en jeu : '+o.name);notify()};
renderField.append(visible,document.createTextNode('Rendu'));
// The work-view eye is independent of GameObject activation and Play render.
const sceneField=document.createElement('label');sceneField.className='unity-object-static-field';
const sceneToggle=document.createElement('input');sceneToggle.type='checkbox';sceneToggle.checked=o.editorHidden===true;sceneToggle.disabled=state.playing;
sceneToggle.title='Masquer cet objet, ses enfants et leurs effets dans la vue Scène uniquement (œil de la Hierarchy).';
sceneToggle.setAttribute('aria-label','Masquer dans la vue Scène');
sceneToggle.onchange=()=>{o.editorHidden=sceneToggle.checked;record('Visibilité de travail : '+o.name);notify()};
sceneField.append(sceneToggle,document.createTextNode('Masquer scène'));
labels.append(renderField,sceneField,staticField,persistField);
header.append(identity);
if(underInactiveParent(o,state.entities)){
 const note=document.createElement('div');
 note.className='inspector-parent-inactive';
 note.textContent='Inactif dans la scène (parent désactivé)';
 activeToggle.setAttribute('aria-description',note.textContent);
 header.append(note);
}
if(eyeHiddenIds(state.entities).has(o.id)){
 const note=document.createElement('div');note.className='inspector-parent-inactive';
 note.textContent=o.editorHidden===true?'Masqué dans la vue Scène (œil ; activation et Play inchangés)':'Masqué dans la vue Scène (parent masqué)';
 sceneToggle.setAttribute('aria-description',note.textContent);header.append(note);
}
header.append(labels,meta);root.append(header);if(workspace.mode==='3d'&&!state.playing)mountGaiaInspector(root,o);if(state.playing)playKeepBar(root,o);renderInspectorPrefab(root,o);
// Unity: an object of the interface has a RectTransform instead of a Transform.
if(!isUiObject(o))component(root,'Transform',body=>{
 const vector=(title,axes,io=null)=>{
  // Attached transforms are authored in bone space, not in the sampled world pose.
  const socket=workspace.mode==='3d'&&o.socket3d?.enabled!==false&&o.socket3d?.targetId!=null&&o.socket3d?.bone?o.socket3d:null;
  if(socket&&title==='Position')io={value:key=>String(socket.offset?.[['x','elevation3d','y'].indexOf(key)]??0),title:()=> 'Décalage local de l’os (m)',parse:(key,value)=>value};
  if(socket&&title==='Rotation'&&socket.followRotation!==false)io={value:key=>String(socket.rotationOffset?.[['rotationX3d','rotation','rotationZ3d'].indexOf(key)]??0),title:()=> 'Rotation locale de l’os (degrés)',parse:(key,value)=>value};
  const socketField=socket&&(title==='Position'?'offset':title==='Rotation'&&socket.followRotation!==false?'rotationOffset':null);
  const local=(o.parentId!=null&&['Position','Rotation'].includes(title)||workspace.mode==='3d'&&title==='Position'&&usesRootMeshPivot3d(o))?localInspectorPose(state.entities,o,workspace.mode):null;
  const row=document.createElement('div');row.className='inspector-vector-row';
  const label=document.createElement('strong');label.textContent=title;row.append(label);
  const group=document.createElement('div');group.className='inspector-vector-fields';
  for(const [axis,key] of axes){
   const item=document.createElement('label');item.className='inspector-axis';
   const tag=document.createElement('span');tag.textContent=axis;tag.dataset.axis=axis;
   const input=document.createElement('input');input.type='text';input.inputMode='decimal';const divisor=workspace.mode==='3d'&&!['elevation3d','rotation','rotationX3d','rotationZ3d'].includes(key)?64:1;input.value=io?io.value(key):String(Number((((local||o)[key]??(key==='depth3d'?o.w:0))/divisor).toFixed(3)));input.setAttribute('aria-label',title+' '+axis);liveInspectorFields.push({input,read:()=>{if(io)return io.value(key);const pose=(o.parentId!=null&&['Position','Rotation'].includes(title)||workspace.mode==='3d'&&title==='Position'&&usesRootMeshPivot3d(o))?localInspectorPose(state.entities,o,workspace.mode):null;return String(Number((((pose||o)[key]??(key==='depth3d'?o.w:0))/divisor).toFixed(3)))}});input.title=io?io.title(key):title==='Rotation'?'Degrés':workspace.mode==='3d'?'Mètres':'Unités de scène';
   input.onchange=()=>{let value;try{value=io?io.parse(key,inspectorNumber(input.value)):inspectorNumber(input.value)*divisor;if(title==='Dimensions'&&value<=0)throw Error('La dimension doit être positive.');input.setCustomValidity('')}catch(error){input.setCustomValidity(error.message);input.reportValidity();return}if(socketField){const index=['X','Y','Z'].indexOf(axis);const values=Array.isArray(socket[socketField])?[...socket[socketField]]:[0,0,0];values[index]=value;socket[socketField]=values;record('Transform Bone Socket '+title+' '+axis);notify();return}if(local){const pose=localInspectorPose(state.entities,o,workspace.mode);if(pose){pose[key]=value;setLocalInspectorPose(state.entities,o,workspace.mode,pose);if(workspace.mode==='3d')document.dispatchEvent(new CustomEvent('warlike:transform-committed',{detail:{ids:[o.id]}}));record('Transform local '+title+' '+axis);notify();return}}if(o[key]===value)return;if(workspace.mode==='3d'&&title==='Scale'){setHierarchySize3d(state.entities,o,{[key]:value},{keepRootPivot:true});document.dispatchEvent(new CustomEvent('warlike:transform-committed',{detail:{ids:[o.id]}}));record('Transform Scale '+axis);notify();return}const before2d=snapshotPose2d(o),start2d={x:o.x,y:o.y,w:o.w,h:o.h,rotation:o.rotation||0};const previous=Array.isArray(o.worldMatrix3d)?[...o.worldMatrix3d]:null,reference=Array.isArray(o.matrixReference3d)?[...o.matrixReference3d]:null;o[key]=value;if(workspace.mode==='3d'){if(previous&&reference)updateAffineEditorPose3d(o,previous,reference);updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set([o.id])});document.dispatchEvent(new CustomEvent('warlike:transform-committed',{detail:{ids:[o.id]}}))}else{if(title==='Scale'){const u=spritePivotUnit2d(o);keepSpritePoint2d(o,start2d,u.x,u.y)}propagatePose2d(state.entities,o,before2d)}record('Transform '+title+' '+axis);notify()};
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
 const scaleNow=()=>workspace.mode==='2d'?inspectorLocalScale(state.entities,o,workspace.mode):scaleOf(o,workspace.mode);
 vector('Scale',workspace.mode==='3d'?[['X','w'],['Y','h'],['Z','depth3d']]:[['X','w'],['Y','h']],{
  value:key=>String(scaleNow()[key]),
  title:key=>'Taille : '+(workspace.mode==='3d'?(sizeOf(o,key)/64).toFixed(3)+' m':Math.round(sizeOf(o,key))+' px'),
  parse:(key,scale)=>workspace.mode==='2d'?sizeForLocalScale(state.entities,o,workspace.mode,key,scale):sizeForScale(o,workspace.mode,key,scale)
 });
});
if(workspace.mode==='3d'){
 renderModelCalibration(root,o,component);
 if(o.collider3d)component(root,'Collider 3D',body=>{
  const enabledRow=document.createElement('label');enabledRow.className='logic-flag';const enabledCheckbox=document.createElement('input');enabledCheckbox.type='checkbox';enabledCheckbox.checked=o.collider3d.enabled!==false;enabledCheckbox.onchange=()=>{o.collider3d.enabled=enabledCheckbox.checked;record('Collider 3D : actif');notify()};enabledRow.append(enabledCheckbox,document.createTextNode(' Collider actif'));body.append(enabledRow);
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
  const row=document.createElement('label');row.className='logic-flag';const input=document.createElement('input');input.type='checkbox';input.checked=rb[key]===true;input.onchange=()=>{rb[key]=input.checked;record('Rigidbody '+key);notify()};row.append(input,document.createTextNode(label));body.append(row);
 }
 const info=document.createElement('p');info.textContent='Rapier : corps dynamiques, colliders orientés, masse, impulsions, CCD et articulations. Le contrôleur du joueur partage le même monde physique.';body.append(info);

});
renderObjectBehaviors(root,o);
if(o.cameraRig){
 component(root,'Caméra de jeu',body=>{
  const cfg=o.cameraRig||{mode:o.fpsController?'firstPerson':'thirdPerson',distance:4.8,height:.72,followSharpness:10,sensitivity:.0026,collision:true};
  const note=document.createElement('p');note.textContent='Caméra utilisée en Play. La vue de travail est restaurée à l’arrêt.';body.append(note);
  const store=()=>{o.cameraRig=cfg;record('Caméra de jeu');notify()};
  if(workspace.mode==='3d'){
   const collision=document.createElement('label'),check=document.createElement('input');collision.className='logic-flag';check.type='checkbox';check.checked=cfg.collision!==false;check.onchange=()=>{cfg.collision=check.checked;store()};collision.append(check,document.createTextNode('Éviter les obstacles'));body.append(collision);
   const mode=document.createElement('select');mode.setAttribute('aria-label','Mode de caméra');
   for(const [value,label] of [['thirdPerson','Troisième personne'],['firstPerson','Première personne'],['orbit','Vue orbitale']]){const option=document.createElement('option');option.value=value;option.textContent=label;mode.append(option)}mode.value=cfg.mode;mode.onchange=()=>{cfg.mode=mode.value;if(mode.value!=='firstPerson')delete o.fpsController;store()};body.append(mode);
   for(const [key,label] of [['distance','Distance (m)'],['height','Hauteur de visée (× taille)'],['sensitivity','Sensibilité souris']]){const row=document.createElement('label');row.textContent=label;const input=document.createElement('input');input.type='number';input.step='any';input.value=cfg[key];input.onchange=()=>{const value=Number(input.value);if(Number.isFinite(value)&&value>0){cfg[key]=value;store()}};row.append(input);body.append(row)}
  }
  const row=document.createElement('label');row.textContent='Réactivité du suivi';const input=document.createElement('input');input.type='number';input.min='1';input.max='30';input.value=cfg.followSharpness;input.onchange=()=>{cfg.followSharpness=Math.max(1,Math.min(30,Number(input.value)||10));store()};row.append(input);body.append(row);
 });
}
if(o.audioEnabled!==undefined||o.audioClip)component(root,'Audio Source',body=>{
 const flag=document.createElement('label');flag.className='logic-flag';const cb=document.createElement('input');
 cb.type='checkbox';cb.checked=o.audioEnabled===true;
 cb.onchange=()=>{o.audioEnabled=cb.checked;record('Audio Enabled');notify()};
 flag.append(cb,document.createTextNode(' Active'));body.append(flag);
 if(o.audioClip===undefined)o.audioClip='none';
 selectField(body,o,'audioClip','Clip',['none',...soundChoices.map(value=>({value,label:(freeAudioAssets.find(a=>a.id===value)?freeAudioAssets.find(a=>a.id===value).name+' · Kenney':isProceduralLoop(value)?proceduralLoopLabel(value):value)})),'imported']);const sound=freeAudioAssets.find(a=>a.id===o.audioClip);if(sound)body.append(assetCredits(sound));
 if(o.audioGain===undefined)o.audioGain=.6;
 if(o.audioRange===undefined)o.audioRange=18;
 if(o.audioInterval===undefined)o.audioInterval=3;
 const groups=[{value:'master',label:'Master (direct)'},...(gameProject.audioMixerGroups||[]).map(g=>({value:g.id,label:g.name}))];
 if(o.audioMixerGroup&&!groups.some(g=>g.value===o.audioMixerGroup))groups.push({value:o.audioMixerGroup,label:'Groupe absent — Master'});
 selectField(body,o,'audioMixerGroup','Output / Audio Mixer',groups);
 field(body,o,'audioGain','Volume 0–1');
 field(body,o,'audioRange','Range (meters)');
 selectField(body,o,'audioSpatialModel','Spatial Model',[{value:'legacy',label:'Legacy XY stereo'},{value:'world3d',label:'3D listener-relative stereo'}]);
 {const row=document.createElement('label'),input=document.createElement('input');row.className='property-row';input.type='range';input.min='0';input.max='1';input.step='.01';input.value=String(audioSpatialBlend(o));input.setAttribute('aria-label','Spatial Blend');input.title=input.value;input.onchange=()=>{o.audioSpatialBlend=Number(input.value);o.audioSpatial=o.audioSpatialBlend>0;record('Audio Spatial Blend');notify()};row.append(document.createTextNode('Spatial Blend 0–1'),input);body.append(row)}
 field(body,o,'audioMinDistance','Min Distance (meters)');
 field(body,o,'audioInterval','Repeat seconds');
 const flags=document.createElement('div');flags.className='logic-flags';
 for(const [key,label,def] of [['audioLoop','Loop',true],['audioSpatial','Spatial Stereo',true]]){
  if(o[key]===undefined)o[key]=def;
  const row=document.createElement('label');row.className='logic-flag';
  const box=document.createElement('input');box.type='checkbox';box.checked=o[key]!==false;
  box.onchange=()=>{o[key]=box.checked;if(key==='audioSpatial')delete o.audioSpatialBlend;record('Audio '+label);notify()};
  row.append(box,document.createTextNode(' '+label));flags.append(row);
 }
 // Doppler is opt-in: absent stays absent, so viewing an old source rewrites nothing.
 {const row=document.createElement('label');row.className='logic-flag';const box=document.createElement('input');box.type='checkbox';box.checked=o.audioDoppler===true;
  box.onchange=()=>{if(box.checked)o.audioDoppler=true;else delete o.audioDoppler;record('Audio Doppler');notify()};row.append(box,document.createTextNode(' Doppler'));flags.append(row)}
 body.append(flags);
 const upload=document.createElement('input');upload.type='file';upload.accept='.wav,.mp3,.ogg,audio/*';upload.disabled=state.playing;
 upload.onchange=async()=>{try{await importSoundFile(upload.files?.[0],o);record('Importer Audio Source');notify()}catch(e){alert(e.message)}};
 body.append(upload);
 const text=document.createElement('p');text.textContent=o.audioFileName?'Audio local : '+o.audioFileName+(audioClips.has(o.id)?' (chargé)':' (réimporter après rechargement)'):'Importer un WAV/MP3/OGG pour cette session (fichier non incorporé dans JSON).';body.append(text);
 const preview=document.createElement('button');preview.textContent='▶ Écouter';preview.onclick=()=>previewSound(o);body.append(preview);
});
if(o.light2d&&typeof o.light2d==='object')component(root,'Light 2D',body=>renderLight2d(body,o));
else if(workspace.mode==='2d'&&lights2dActive(state.entities)&&!o.audioEnabled&&!o.lightType)component(root,'Éclairage 2D',body=>renderLightLayer2d(body,o));
if(workspace.mode==='3d'){
if(o.lightType&&o.lightType!=='none')component(root,'Light',body=>renderLight3d(body,o));
if(!o.collider3d&&o.collision3d!==false&&(o.assetId||!o.audioEnabled&&!o.lightType&&!o.light2d))component(root,'Box Collider 3D',body=>{
 const label=document.createElement('label'),input=document.createElement('input');label.className='logic-flag';input.type='checkbox';input.checked=o.collision3d!==false;input.onchange=()=>{o.collision3d=input.checked;record('Collider 3D');notify()};label.append(input,document.createTextNode('Collisions actives'));body.append(label);
 const note=document.createElement('small');note.textContent='Volume de collision AABB, calculé à partir des dimensions de l’objet.';body.append(note);
});
if(o.animatorGraph||o.animationRig||o.animationStudio)renderAnimator3d(root,o);
if(hasObjectMesh3d(o))component(root,'Mesh Renderer · Matériau',body=>{const isGlb=!!o.model3dId||get3dAsset(o.assetId)?.shape==='glb';if(isGlb){const label=document.createElement('label'),check=document.createElement('input');label.className='logic-flag';check.type='checkbox';check.checked=o.colorCustomized===true;check.onchange=()=>{o.colorCustomized=check.checked;o.color??='#ffffff';record('Teinte personnalisée');notify()};label.append(check,document.createTextNode('Teinte personnalisée'));body.append(label)}if(!isGlb||o.colorCustomized)colorPalette(body,o,'color','Couleur du matériau');field(body,o,'materialRoughness','Rugosité 0–1');field(body,o,'materialMetallic','Métal 0–1');const hint=document.createElement('p');hint.textContent='Les GLB conservent leurs textures et couleurs. Une couleur personnalisée teinte le matériau ; une couleur par matériau ne change que ce matériau.';body.append(hint);const asset=get3dAsset(o.model3dId||o.assetId);if(asset?.author)body.append(assetCredits(asset));for(const [i,key] of ['materialRoughness','materialMetallic'].entries()){const input=body.querySelectorAll('.property-row input')[i];if(o[key]===undefined){input.value='';input.placeholder='Matériau du GLB'}input.addEventListener('change',()=>{if(!input.value.trim()){delete o[key];record('Matériau d’origine');notify()}})}if(isGlb)materialColorsEditor(body,o,get3dAsset(o.model3dId||o.assetId))});
renderHeldObjectInspector(root,[o]);
// Bone Socket (weapon, prop on a hand…): a 3D tool, it was only reached after the 3D branch had returned.
renderBoneSocketInspector(root,o);
const del3d=document.createElement('button');del3d.className='delete-object';del3d.textContent='Supprimer objet 3D';del3d.disabled=state.playing;del3d.onclick=()=>deleteInspectedObject(o);root.append(del3d);mountAuthoringAudit(root,o);finishInspector(root,o);
return;
}
if(hasObjectSprite2d(o))component(root,'Sprite Renderer',body=>{const config=o.spriteRenderer2d||{};const row=document.createElement('div');row.className='property-row';const label=document.createElement('label');label.textContent='Pivot';const select=document.createElement('select');select.disabled=state.playing;for(const [v,t] of [['custom','Custom'],['center','Center'],['bottom','Bottom Center'],['visible','Visible Center']]){const opt=document.createElement('option');opt.value=v;opt.textContent=t;select.append(opt)}select.value='custom';const apply=(x,y)=>{if(state.playing||!state.entities.includes(o))return;setSpritePivot2d(o,x,y);record('Sprite Renderer : Pivot');notify()};select.onchange=async()=>{if(select.value==='center')apply(.5,.5);else if(select.value==='bottom')apply(.5,1);else if(select.value==='visible'){try{let img;if(o.spriteDataUrl){img=new Image();img.src=o.spriteDataUrl;await img.decode()}else{img=spriteFrameFor(o.assetId,o.animation,0,false);if(img&&!img.complete)await img.decode()}if(!img?.naturalWidth||!img.naturalHeight)throw Error('Sprite indisponible');const c=document.createElement('canvas');c.width=Math.min(2048,img.naturalWidth);c.height=Math.min(2048,img.naturalHeight);const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height);const p=visiblePivot2d(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height);if(p)apply(p.x,p.y)}catch(error){alert(error.message)}}};row.append(label,select);body.append(row);for(const [key,title] of [['pivotX','Pivot X'],['pivotY','Pivot Y']]){const input=document.createElement('input');input.type='number';input.min='0';input.max='1';input.step='.01';input.value=String(config[key]??.5);input.disabled=state.playing;const l=document.createElement('label');l.textContent=title;input.onchange=()=>{const v=Math.max(0,Math.min(1,Number(input.value)));if(Number.isFinite(v))apply(key==='pivotX'?v:config.pivotX??.5,key==='pivotY'?v:config.pivotY??.5)};l.append(input);body.append(l)};if(!getAsset(o.assetId)?.spriteUrl)colorPalette(body,o,'color','Couleur de l’objet');if(o.type==='prefab'){const label=document.createElement('p');label.textContent='Source : '+(getAsset(o.assetId)?.name||o.assetId);body.append(label);const asset=getAsset(o.assetId);if(asset?.author)body.append(assetCredits(asset))}if(o.type==='character')selectField(body,o,'skin','Character',['scout','soldier']);spriteMaterialMaskEditor(body,o)});
if(o.animatorGraph||o.animationStudio||o.animationRig)component(root,'Animator 2D',body=>{const kind=o.type==='character'?'actor':getAsset(o.assetId)?.kind||'prop';selectField(body,o,'animation','Clip',getAsset(o.assetId)?.sourceType==='png'?['idle',...Object.keys(getAsset(o.assetId).frames||{}).filter(key=>key!=='idle')]:availableClips(kind,o.assetId));if(o.animationSpeed===undefined)o.animationSpeed=1;field(body,o,'animationSpeed','Playback Speed');const line=document.createElement('label');line.className='logic-flag';const check=document.createElement('input');check.type='checkbox';check.checked=!!o.animationPreview;check.disabled=state.playing;check.onchange=()=>{o.animationPreview=check.checked;record('Prévisualisation animation');notify()};line.append(check,document.createTextNode('Preview animation in Scene'));body.append(line)});

for(const instance of (o.editorComponents||o.components||[]))renderTypedComponent(root,instance,o);
renderBoneSocketInspector(root,o);
renderSpriteSocketInspector(root,o);
renderPhysics2d(root,o,{component,field,selectField});
const del=document.createElement('button');del.className='delete-object';del.textContent='Supprimer GameObject';del.disabled=state.playing;del.onclick=()=>deleteInspectedObject(o);root.append(del);mountAuthoringAudit(root,o);finishInspector(root,o)}
export function renderUI(){renderHierarchy();renderInspector()}
// During Play the Transform fields follow the running game (what scripts, physics and animation move), without
// rebuilding the Inspector: a field being edited keeps its text.
// Fields that show a value the game changes (Transform, script fields): read again five times a second during Play,
// except the one being edited.
const liveInspectorFields=[];
setInterval(()=>{if(!state.playing)return;for(const {input,read} of liveInspectorFields){if(!input.isConnected||document.activeElement===input)continue;try{const value=read();if(input.type==='checkbox'){input.checked=!!value;continue}if(input.value!==String(value)){input.value=String(value);const shown=input.nextElementSibling;if(shown?.tagName==='OUTPUT')shown.textContent=String(value)}}catch{}}},200);
document.addEventListener('warlike:change',renderUI);
