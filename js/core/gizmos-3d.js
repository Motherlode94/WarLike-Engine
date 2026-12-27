import {editorViewActive} from './play-view.js';
import {setHierarchySize3d,usesRootMeshPivot3d} from './local-transform-editor.js';
import {timelinePreview} from './timeline-preview.js';
import {toolsState,onToolHandlePosition} from './view-options.js';
import {lightGizmoSegments3d} from './lighting.js';
import {axisSnapDistance3d,drawnBoxCorners3d,updateAffineEditorPose3d,updateEditorEntityHierarchy3d,gizmoAxis3d,snap3d,descendants} from './scene-graph-v2.js';
import {rotationQuaternion3d,quaternionEuler3d} from './collider-3d.js';
import {activeGizmoObject3d,gizmoScaledDimension3d,projectedAxisDrag3d,projectedAxisScale3d,projectedAxisRotation3d,alignSceneObjects3d,snapSelected3d} from './scene-editing-3d-tools.js';
import {cameraFrustumCorners3d,sceneCameraFrustum3d} from './editor-camera-frustum-3d.js';
import {sceneCameraView} from './scene-camera-3d.js';
import {initializeEditableTerrain,applyTerrainBrush,prepareTerrainForDigging,terrainLayers} from './gaia-terrain-sculpt.js';
import {initializeRustGizmo,axisRayParameter,gizmoPointerRay} from './rust-gizmo-acceleration.js';
import {heightfieldAt3d,validTerrainHeightfield} from './gaia-terrain-physics.js';
import {createRoadSpline,sampleRoadSpline,roadSplineEntity,editRoadSpline,setRoadEntitySpline,roadSurfaceGeometry3d} from './gaia-road-spline.js';
import {previewRoadGrade,applyRoadGradePlan} from './gaia-road-grading.js';
import {cityBuildingsAlongRoad} from './gaia-city-builder.js';
import {createGaiaNaturePanel,createGaiaInspectorPanel,registerGaiaInspector} from './gaia-nature-panel.js';
import {keepObjectsOnTerrain} from './gaia-terrain-generator.js';
import {createGaiaWaterTools} from './gaia-water-tools.js';
import {paintTerrainScatter} from './gaia-scatter.js';
import {findGaiaRoadJunctions,roadJunctionEntity,roadJunctionBuffers3d} from './gaia-road-junctions.js';

// Lightweight scene-view transform gizmo: works in the existing WebGL 3D workspace.
const ns='http://www.w3.org/2000/svg';
const el=(tag,props={})=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(props))node.setAttribute(k,String(v));return node};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// v rotated by the unit quaternion q.
const rotateByQuaternion3d=(q,v)=>{const [x,y,z]=v,ix=q.w*x+q.y*z-q.z*y,iy=q.w*y+q.z*x-q.x*z,iz=q.w*z+q.x*y-q.y*x,iw=-q.x*x-q.y*y-q.z*z;return [ix*q.w+iw*-q.x+iy*-q.z-iz*-q.y,iy*q.w+iw*-q.y+iz*-q.x-ix*-q.z,iz*q.w+iw*-q.z+ix*-q.y-iy*-q.x]};
export function initSceneGizmo3d({canvas,host,state,view3d,project3d,objectBounds3d,getCamera,record,notify}){
 // Optional: enable math acceleration only if the Rust WASM build is present.
 if(!globalThis.__WARLIKE_BUILD__&&localStorage.getItem('warlike.gizmo.rust.enabled')==='true')void initializeRustGizmo();
 const layer=el('svg',{class:'warlike-gizmo-3d','aria-label':'Gizmo de transformation 3D'});
 layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:12;overflow:visible';
 const lines=['x','y','z'].map(axis=>{
  const line=el('line',{'data-gizmo-axis':axis,'stroke-width':4,'stroke-linecap':'round'});
  line.style.pointerEvents='stroke';line.style.cursor='grab';layer.append(line);return line;
 });
 // Unity Transform tool (Y): per-axis scale boxes on the arrows and rotation
 // knobs beyond their tips, shown only for that tool.
 const transformKnobs=['x','y','z'].flatMap(axis=>{
  const scale=el('rect',{'data-gizmo-axis':axis,'data-gizmo-mode':'scale',width:11,height:11,stroke:'#14202a','stroke-width':1.5});
  const rotate=el('circle',{'data-gizmo-axis':axis,'data-gizmo-mode':'rotate',r:7,stroke:'#14202a','stroke-width':1.5});
  for(const node of [scale,rotate]){node.style.pointerEvents='all';node.style.cursor='grab';node.style.display='none';layer.append(node)}
  scale.append(el('title',{}));rotate.append(el('title',{}));
  scale.firstChild.textContent='Échelle '+axis.toUpperCase();rotate.firstChild.textContent='Rotation '+axis.toUpperCase();
  return [{axis,kind:'scale',node:scale},{axis,kind:'rotate',node:rotate}];
 });
 const frustum=el('g',{'data-scene-camera-frustum':'true','stroke':'#8bd8e6','stroke-width':1.7,'fill':'none','stroke-dasharray':'6 4'});layer.append(frustum);
 // Unity Light gizmos of the selected lights: range sphere, spot cone, sun rays.
 const lightGizmo=el('g',{'data-light-gizmo':'true','stroke':'#f4dc72','stroke-width':1.3,'fill':'none','opacity':.9});layer.append(lightGizmo);
 const hub=el('circle',{r:7,fill:'#ffe48b',stroke:'#14202a','stroke-width':2});layer.append(hub);
 host.append(layer);
 const preview=document.createElement('canvas');
 preview.width=320;preview.height=180;
 preview.className='warlike-camera-frame-preview';preview.hidden=true;
 preview.style.cssText='position:absolute;right:14px;bottom:14px;z-index:13;width:min(320px,42%);height:auto;aspect-ratio:16/9;border:1px solid #6fbcd1;border-radius:7px;background:#152638;box-shadow:0 5px 20px #0009;pointer-events:none';
 preview.setAttribute('aria-label','Aperçu géométrique ombré du cadrage Camera 3D');
 host.append(preview);

 const placement=document.createElement('details');placement.className='scene-placement-options';const placementTitle=document.createElement('summary');placementTitle.textContent='Placement';placement.append(placementTitle);
 const options=document.createElement('div');options.className='scene-placement-controls';
 options.style.cssText='position:absolute;right:12px;top:12px;z-index:14;display:flex;gap:5px;align-items:center;background:#222832e8;border:1px solid #455363;border-radius:7px;padding:5px;color:#e5eaf1;font:12px Segoe UI,sans-serif';
 const mode=document.createElement('button');mode.type='button';mode.id='gizmoHandleRotation';mode.textContent='Global';mode.title='Basculer repère Local / Global (X)';mode.setAttribute('aria-label','Repère Gizmo');mode.style.cssText='background:#303944;color:inherit;border:1px solid #455363;border-radius:4px;padding:4px 9px;cursor:pointer';mode.onclick=()=>{mode.textContent=mode.textContent==='Global'?'Local':'Global'};
 const pivotMode=document.createElement('select');pivotMode.setAttribute('aria-label','Pivot du gizmo');pivotMode.title='Point de référence du gizmo (ne modifie pas le pivot du modèle importé)';pivotMode.style.cssText='background:#303944;color:inherit;border:1px solid #455363;border-radius:4px;padding:4px';
 for(const [value,label] of [['center','Centre'],['base','Base'],['top','Sommet'],['custom','Personnalisé']]){const opt=document.createElement('option');opt.value=value;opt.textContent=label;pivotMode.append(opt)}
 pivotMode.value=localStorage.getItem('warlike.gizmo.pivot')||'center';if(!pivotMode.value)pivotMode.value='center';
 const pivotOffset=[0,1,2].map((axis)=>{const input=document.createElement('input');input.type='number';input.step='.1';input.value='0';input.style.cssText='width:48px;background:#151b23;color:inherit;border:1px solid #455363;padding:3px';input.setAttribute('aria-label','Décalage pivot '+['X','Y','Z'][axis]+' en mètres');input.hidden=true;input.onchange=()=>redraw();return input});
 pivotMode.onchange=()=>{localStorage.setItem('warlike.gizmo.pivot',pivotMode.value);for(const input of pivotOffset)input.hidden=pivotMode.value!=='custom';redraw()};for(const input of pivotOffset)input.hidden=pivotMode.value!=='custom';
 const snap=document.createElement('input');snap.type='checkbox';snap.checked=localStorage.getItem('warlike.snap3d.enabled')==='true';snap.setAttribute('aria-label','Activer snapping 3D');snap.onchange=()=>{localStorage.setItem('warlike.snap3d.enabled',String(snap.checked));document.dispatchEvent(new CustomEvent('warlike:snap3d',{detail:{enabled:snap.checked}}))};
 document.addEventListener('warlike:snap3d',e=>{snap.checked=Boolean(e.detail?.enabled)});
 const step=document.createElement('input');step.type='number';step.min='.01';step.max='20';step.step='.05';step.value=localStorage.getItem('warlike.snap3d.step')||'.5';step.title='Pas de snapping en mètres (rotation en degrés)';step.setAttribute('aria-label','Pas de snapping 3D');step.style.cssText='width:55px;background:#151b23;color:inherit;border:1px solid #455363;padding:3px';step.onchange=()=>{step.value=String(Math.min(20,Math.max(.01,Number(step.value)||.5)));localStorage.setItem('warlike.snap3d.step',step.value)};
 const snapMode=document.createElement('select');
 snapMode.setAttribute('aria-label','Mode de snapping 3D');snapMode.title='Accrochage grille, sommet, arête ou surface';
 snapMode.style.cssText='background:#303944;color:#e5eaf1;border:1px solid #455363;border-radius:4px;padding:4px;max-width:105px';
 for(const [value,label] of [['grid','Grille'],['vertex','Sommet'],['edge','Arête'],['surface','Surface']]){const opt=document.createElement('option');opt.value=value;opt.textContent=label;snapMode.append(opt)}
 snapMode.value=localStorage.getItem('warlike.snap3d.mode')||'grid';
 snapMode.onchange=()=>localStorage.setItem('warlike.snap3d.mode',snapMode.value);
 const action=(label,title,run)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.style.cssText='background:#303944;color:inherit;border:1px solid #566c70;border-radius:4px;padding:4px 8px;cursor:pointer';b.onclick=()=>{if(state.playing||!state.selected.length)return;const changed=run();if(changed){updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set(state.selected)});record(title);notify();redraw()}};return b};
 const gridButton=action('Aligner grille','Aligner les objets sélectionnés sur la grille de l’éditeur',()=>snapSelected3d(state.entities,state.selected,{step:Math.max(.01,Number(step.value)||.5)}));
 const floorButton=action('Y = 0','Poser les objets au niveau zéro de la grille (repère visuel, pas un Collider)',()=>{let count=0;for(const o of state.entities.filter(o=>state.selected.includes(o.id))){if((o.elevation3d||0)!==0){o.elevation3d=0;count++}}return count});
 const alignX=action('Aligner X','Aligner les objets sélectionnés sur la position X du premier',()=>alignSceneObjects3d(state.entities,state.selected,{axis:'x'}));
 const alignZ=action('Aligner Z','Aligner les objets sélectionnés sur la position Z du premier',()=>alignSceneObjects3d(state.entities,state.selected,{axis:'y'}));
 const rustToggle=document.createElement('input');rustToggle.type='checkbox';
 rustToggle.setAttribute('aria-label','Accélération Rust expérimentale des Gizmos');
 rustToggle.title='Activer les calculs Rust/WASM optionnels, repli JavaScript si indisponible';
 rustToggle.checked=localStorage.getItem('warlike.gizmo.rust.enabled')==='true';
 rustToggle.onchange=()=>{localStorage.setItem('warlike.gizmo.rust.enabled',String(rustToggle.checked));if(rustToggle.checked)void initializeRustGizmo()};
 options.append(mode,pivotMode,...pivotOffset,snap,document.createTextNode('Snap'),step,snapMode,gridButton,floorButton,alignX,alignZ,document.createTextNode('Rust'),rustToggle);options.style.flexWrap='wrap';placement.append(options);host.append(placement);
 document.addEventListener('pointerdown',event=>{if(!placement.contains(event.target))placement.open=false});document.addEventListener('keydown',event=>{if(event.key==='Escape'&&placement.open){event.preventDefault();event.stopImmediatePropagation();placement.open=false;placementTitle.focus()}},true);
 // Native terrain editing: all settings live in the regular Inspector, never over the Scene.
 let inspectedGaia=null,createdRoadId=null;
 const gaiaUi=createGaiaInspectorPanel({onCategoryChange:(next,previous)=>{
  if(previous!==null)stopGaiaTools();
  syncBrushControls(next);
 }});
 const terrainTools=gaiaUi.panel,pages=gaiaUi.pages;
 const canEditGaia=()=>view3d.enabled&&editorViewActive()&&!state.playing&&terrainTools.isConnected&&state.selected.length===1&&state.selected[0]===inspectedGaia?.id&&state.entities.includes(inspectedGaia);
 const selectedTerrain=()=>state.entities.find(o=>state.selected.includes(o.id)&&(o.name==='Terrain'||o.terrainHeightfield||o.type==='terrain3d'));
 const terrainMode=document.createElement('select');terrainMode.setAttribute('aria-label','Outil de sculpture terrain 3D');
 const brushModes=[['off','Navigation'],['raise','Monter'],['lower','Creuser'],['smooth','Lisser'],['flatten','Aplatir'],['paint','Peindre'],['scatter','Planter'],['scatter-erase','Effacer végétation']];
 const allowedBrushModes={sculpt:['off','raise','lower','smooth','flatten'],surface:['off','paint'],vegetation:['off','scatter','scatter-erase']};
 for(const [value,label] of brushModes){const opt=document.createElement('option');opt.value=value;opt.textContent=label;terrainMode.append(opt)}
 const radiusControl=document.createElement('input');radiusControl.type='number';radiusControl.min='.25';radiusControl.max='128';radiusControl.step='.25';radiusControl.value='2';radiusControl.setAttribute('aria-label','Rayon de brosse en mètres');
 const strengthControl=document.createElement('input');strengthControl.type='number';strengthControl.min='.05';strengthControl.max='4';strengthControl.step='.1';strengthControl.value='.8';strengthControl.setAttribute('aria-label','Force de brosse');
 const layerControl=document.createElement('select');layerControl.setAttribute('aria-label','Matériau terrain');
 const layerLabels={grass:'Herbe',soil:'Terre',rock:'Roche',sand:'Sable',snow:'Neige'};
 for(const value of terrainLayers){const opt=document.createElement('option');opt.value=value;opt.textContent=layerLabels[value]||value;layerControl.append(opt)}
 const field=(caption,control)=>{const label=document.createElement('label');label.className='gaia-field';const text=document.createElement('span');text.textContent=caption;label.append(text,control);return label};
 const title=text=>{const h=document.createElement('h4');h.textContent=text;return h};
 const hint=text=>{const p=document.createElement('p');p.className='gaia-hint';p.textContent=text;return p};
 const brushSettings=document.createElement('div');brushSettings.className='gaia-fields';
 const strengthField=field('Force par passage',strengthControl),layerField=field('Matériau',layerControl);
 const brushHint=hint('');brushSettings.append(title('Pinceau dans la scène'),field('Outil',terrainMode),field('Rayon (m)',radiusControl),strengthField,layerField,brushHint);
 const depthReserve=document.createElement('input');Object.assign(depthReserve,{type:'number',min:'.5',max:'20',step:'.5',value:'4'});depthReserve.setAttribute('aria-label','Réserve de profondeur (m)');
 const followReserve=document.createElement('input');followReserve.type='checkbox';followReserve.checked=true;followReserve.setAttribute('aria-label','Reposer les objets après préparation');
 const prepareButton=document.createElement('button');prepareButton.type='button';prepareButton.textContent='Préparer le terrain plat';
 const prepareFields=document.createElement('div');prepareFields.className='gaia-fields';
 prepareFields.append(title('Profondeur disponible'),hint('Un terrain au niveau zéro ne peut pas être creusé. Prépare une couche surélevée avant de sculpter.'),field('Réserve (m)',depthReserve),field('Reposer les objets',followReserve),prepareButton);pages.sculpt.append(prepareFields);
 prepareButton.onclick=()=>{
  const o=selectedTerrain();if(!canEditGaia()||!o)return;
  try{
   const before=validTerrainHeightfield(o.terrainHeightfield)?structuredClone(o.terrainHeightfield):null;
   const reserve=prepareTerrainForDigging(o,Number(depthReserve.value));
   const moved=followReserve.checked?keepObjectsOnTerrain(o,state.entities,before):0;
   record('Gaia Terrain · préparer profondeur');notify();
   gaiaUi.status.textContent=reserve+' m disponibles pour creuser'+(moved?' · '+moved+' objet(s) reposé(s)':'');
  }catch(error){gaiaUi.status.textContent=String(error.message||error)}
 };
 let lastTerrainInfo=null,lastTerrainRevision=null,lastTerrainName=null;
 const syncTerrainInfo=o=>{
  const t=o.terrainHeightfield,revision=o.terrainRevision3d;
  if(lastTerrainInfo===t&&lastTerrainRevision===revision&&lastTerrainName===o.name)return;
  lastTerrainInfo=t;lastTerrainRevision=revision;lastTerrainName=o.name;
  const valid=validTerrainHeightfield(t);
  prepareButton.disabled=!!t&&(!valid||t.heights.some(h=>h>0));
  gaiaUi.panel.querySelector('.gaia-context').textContent=o.name+' · '+(valid?t.size+' m · pas '+(t.size/(t.resolution-1)).toFixed(2)+' m':'terrain plat (non sculpté)');
 };
 const syncBrushControls=category=>{
  const allowed=allowedBrushModes[category];
  if(!allowed)return;
  for(const opt of terrainMode.options){opt.hidden=!allowed.includes(opt.value);opt.disabled=opt.hidden}
  if(!allowed.includes(terrainMode.value))terrainMode.value='off';
  strengthField.hidden=category!=='sculpt';layerField.hidden=category!=='surface';
  if(brushSettings.parentNode!==pages[category])pages[category].prepend(brushSettings);
  brushHint.textContent=terrainMode.value==='off'?'Choisis un outil, puis clique ou glisse sur le terrain dans la scène.':terrainMode.value==='lower'?'Clic gauche ou glisser pour creuser. Échap désactive le pinceau.':'Clic gauche ou glisser sur le terrain. Échap désactive le pinceau.';
 };
 const nature=createGaiaNaturePanel({selectedTerrain,record,notify,isPlaying:()=>!canEditGaia(),entities:()=>state.entities,pages,status:gaiaUi.status});
 // Rivers and lakes: traced on any Gaia terrain under the pointer.
 const pointerOnGaia=event=>{
  const rect=canvas.getBoundingClientRect(),ray=gizmoPointerRay(event.clientX,event.clientY,rect,getCamera());if(!ray)return null;
  for(const tile of gaiaTiles()){const hit=terrainRayHit(ray,tile);if(hit&&heightfieldAt3d(tile.terrainHeightfield,hit.x,hit.z)!==null)return hit}
  return null;
 };
 const water=createGaiaWaterTools({host,canvas,toolbar:pages.water,state,record,notify,pointerOnGaia,tiles:()=>gaiaTiles(),field,inputCss:'',canEdit:canEditGaia,
  project:p=>{const rect=canvas.getBoundingClientRect();return project3d(p,getCamera(),rect.width,rect.height)},
  beforeActivate:()=>{terrainMode.value='off';roadMode=false;roadDraft=null;roadDrag=null}});
 terrainMode.addEventListener('change',()=>{if(terrainMode.value!=='off'){water.cancel();roadMode=false;roadDraft=null;roadDrag=null}syncBrushControls(gaiaUi.category());gaiaUi.status.textContent='';redraw()});
 const selectedRoad=()=>state.entities.find(o=>state.selected.includes(o.id)&&o.roadSpline);

 const roadOverlay=el('svg',{class:'warlike-gaia-road-overlay','aria-label':'Tracé Road Editor sur Gaia'});
 roadOverlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:11;pointer-events:none;overflow:visible';
 host.append(roadOverlay);
 const roadButton=document.createElement('button');roadButton.type='button';roadButton.textContent='＋ Route';roadButton.title='Cliquer sur Gaia pour définir les points de contrôle';
 const roadFinish=document.createElement('button');roadFinish.type='button';roadFinish.textContent='Terminer';roadFinish.hidden=true;
 const roadWidth=document.createElement('input');roadWidth.type='number';roadWidth.min='1';roadWidth.max='60';roadWidth.step='.5';roadWidth.value='6';roadWidth.setAttribute('aria-label','Largeur de route en mètres');
 const roadPage=pages.roads,roadSettings=document.createElement('div');roadSettings.className='gaia-fields';
 const roadHint=hint('Choisis une route, puis clique dans la scène pour tracer les points.');
 const roadWidthField=field('Largeur (m)',roadWidth);
 roadPage.append(title('Tracé'),roadHint,roadButton,roadWidthField,roadFinish,roadSettings);
 // The existing Route Gaia component owns established road geometry, widths,
 // streetscape and control points. Don't duplicate those fields in this tool.
 const gradePreview=document.createElement('button');gradePreview.type='button';gradePreview.textContent='Aperçu terrassement';gradePreview.title='Calculer les modifications Gaia sans modifier le relief';
 const gradeApply=document.createElement('button');gradeApply.type='button';gradeApply.textContent='Appliquer';gradeApply.disabled=true;
 const shoulderWidth=document.createElement('input');shoulderWidth.type='number';shoulderWidth.min='0';shoulderWidth.max='32';shoulderWidth.step='.5';shoulderWidth.value='2';shoulderWidth.setAttribute('aria-label','Largeur des accotements en mètres');
 const gradeInfo=document.createElement('span');gradeInfo.setAttribute('role','status');gradeInfo.style.maxWidth='180px';
 roadSettings.append(title('Terrassement'),field('Accotement (m)',shoulderWidth),gradePreview,gradeApply,gradeInfo);
 const cityButton=document.createElement('button');cityButton.type='button';cityButton.textContent='＋ Quartier';
 cityButton.title='Générer de vrais bâtiments 3D de chaque côté de la route Gaia sélectionnée';
 cityButton.setAttribute('aria-label','Générer un quartier le long de la route sélectionnée');
 const cityInfo=document.createElement('span');cityInfo.setAttribute('role','status');
 roadSettings.append(title('Construction'),cityButton,cityInfo);
 const junctionButton=document.createElement('button');junctionButton.type='button';junctionButton.textContent='＋ Carrefours';
 junctionButton.title='Créer des carrefours natifs entre les routes Gaia existantes';
 const junctionStatus=document.createElement('span');junctionStatus.setAttribute('role','status');
 roadPage.append(title('Réseau routier'),junctionButton,junctionStatus);


 junctionButton.onclick=()=>{
  if(!canEditGaia())return;
  const roads=state.entities.filter(o=>o.roadSpline&&o.enabled!==false);
  if(roads.length<2){junctionStatus.textContent='Créer au moins deux routes Gaia';return}
  try{
   const candidates=findGaiaRoadJunctions(roads),existing=state.entities.filter(o=>o.roadJunction3d);
   const fresh=[];
   for(const junction of candidates){
    if(existing.some(o=>o.roadJunction3d?.roadIds?.join(',')===junction.roadIds.join(',')&&Math.hypot(o.roadJunction3d.center.x-junction.center.x,o.roadJunction3d.center.z-junction.center.z)<junction.radius*.35))continue;
    // Reject crossings without adequate terrain or with an unresolved level gap.
    roadJunctionBuffers3d(junction,roads,gaiaTiles());
    fresh.push(roadJunctionEntity(state.nextId+fresh.length,junction));
   }
   if(!fresh.length){junctionStatus.textContent='Aucun nouveau carrefour valide';return}
   state.entities.push(...fresh);state.nextId+=fresh.length;
   record('World Builder · '+fresh.length+' carrefour(s) Gaia');notify();
   junctionStatus.textContent=fresh.length+' carrefour(s) créé(s)';
  }catch(error){junctionStatus.textContent='Carrefours : '+String(error.message||error)}
 };

 cityButton.onclick=()=>{
  const road=selectedRoad();
  if(!canEditGaia()||!road)return;
  try{
   const buildings=cityBuildingsAlongRoad(road,gaiaTiles(),state.entities,{firstId:state.nextId,maxBuildings:40});
   if(!buildings.length){cityInfo.textContent='Aucun emplacement Gaia compatible';return}
   state.entities.push(...buildings);
   state.nextId+=buildings.length;
   record('World Builder · quartier '+buildings.length+' bâtiments');
   notify();
   cityInfo.textContent=buildings.length+' bâtiments créés';
  }catch(error){cityInfo.textContent='Quartier : '+String(error.message||error)}
 };
 let pendingGrade=null;
 const invalidateGrade=()=>{pendingGrade=null;gradeApply.disabled=true;gradeInfo.textContent=''};
 let roadMode=false,roadDraft=null,roadDrag=null;
 const gaiaTiles=()=>state.entities.filter(o=>validTerrainHeightfield(o.terrainHeightfield)&&o.enabled!==false);
 const terrainAt=(x,z)=>{
  for(const tile of gaiaTiles()){
   const y=heightfieldAt3d(tile.terrainHeightfield,x,z);
   if(y!==null)return y;
  }
  return null;
 };
 // Road points land where the pointer ray meets the sculpted Gaia surface (as the brush and the water tools do),
 // not the flat y=0 plane: on a slope the point stays under the cursor.
 const roadPointer=event=>{const hit=pointerOnGaia(event);return hit&&terrainAt(hit.x,hit.z)!==null?{x:hit.x,z:hit.z}:null};
 const redrawRoad=()=>{
  roadOverlay.replaceChildren();
  roadOverlay.style.display=view3d.enabled&&!state.playing?'block':'none';
  if(!view3d.enabled||state.playing)return;
  const rect=canvas.getBoundingClientRect(),cam=getCamera();
  roadOverlay.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
  const roads=state.entities.filter(o=>o.roadSpline&&o.enabled!==false);
  for(const road of roads){
   const active=state.selected.includes(road.id),points=sampleRoadSpline(road.roadSpline,{segmentsPerSpan:8});
   const projected=points.map(p=>{
    const y=terrainAt(p.x,p.z);
    return y===null?null:project3d([p.x,y+road.roadSpline.elevationOffset,p.z],cam,rect.width,rect.height);
   });
   let run=[];
   const drawRun=()=>{if(run.length>1){const path=el('polyline',{points:run.join(' '),fill:'none',stroke:active?'#ffd46b':'#67b7df','stroke-width':active?4:2,'stroke-linecap':'round','stroke-linejoin':'round'});roadOverlay.append(path)}run=[]};
   for(const p of projected){if(!p){drawRun();continue}run.push(p.x+','+p.y)}
   drawRun();
   if(active)for(const point of road.roadSpline.points){
    const y=terrainAt(point.x,point.z);if(y===null)continue;
    const p=project3d([point.x,y+road.roadSpline.elevationOffset,point.z],cam,rect.width,rect.height);
    if(p)roadOverlay.append(el('circle',{cx:p.x,cy:p.y,r:6,fill:'#ffd46b',stroke:'#23333e','stroke-width':2}));
   }
  }
  if(roadDraft){const y=terrainAt(roadDraft.x,roadDraft.z);
   if(y!==null){const p=project3d([roadDraft.x,y+.1,roadDraft.z],cam,rect.width,rect.height);
    if(p)roadOverlay.append(el('circle',{cx:p.x,cy:p.y,r:6,fill:'#72e7bd'}));
   }
  }
 };
 gradePreview.onclick=()=>{
  invalidateGrade();
  const road=selectedRoad();if(!canEditGaia()||!road)return;
  try{
   const plan=previewRoadGrade(road.roadSpline,gaiaTiles(),{shoulderWidth:Number(shoulderWidth.value)});
   pendingGrade={roadId:road.id,plan,roadSignature:JSON.stringify(road.roadSpline)};
   gradeApply.disabled=!plan.changedSamples;
   gradeInfo.textContent=plan.changedSamples+' échantillons Gaia à modifier';
  }catch(error){gradeInfo.textContent=String(error.message||error)}
 };
 gradeApply.onclick=()=>{
  const preview=pendingGrade,road=selectedRoad();
  if(!canEditGaia()||!preview||!road||preview.roadId!==road.id||preview.roadSignature!==JSON.stringify(road.roadSpline)){invalidateGrade();return}
  try{
   const changed=applyRoadGradePlan(preview.plan,gaiaTiles());
   if(changed){record('Gaia Road · terrassement');notify()}
   invalidateGrade();
  }catch(error){invalidateGrade();gradeInfo.textContent=String(error.message||error)}
 };
 const syncRoadControls=()=>{
  roadButton.textContent=roadMode?'Arrêter le tracé':selectedRoad()?'Éditer la route':'＋ Route';
  roadFinish.hidden=!roadMode;
  roadSettings.hidden=!selectedRoad();roadWidthField.hidden=!!selectedRoad();roadWidth.disabled=state.playing||(!selectedRoad()&&!gaiaTiles().length);roadButton.disabled=state.playing||(!selectedRoad()&&!gaiaTiles().length);
  roadHint.textContent=roadMode?'Clique sur le terrain pour ajouter des points ; glisse un point existant pour le déplacer.':selectedRoad()?'Trace les points ici ; largeur, trottoirs et positions sont dans le composant Route Gaia.':'Trace une route par clics dans la scène (terrain Gaia requis).';gradePreview.disabled=!selectedRoad()||state.playing;cityButton.disabled=!selectedRoad()||state.playing;junctionButton.disabled=state.playing||state.entities.filter(o=>o.roadSpline&&o.enabled!==false).length<2;
 };
 roadButton.onclick=()=>{
  if(!canEditGaia())return;
  if(!roadMode&&!selectedRoad()&&!gaiaTiles().length)return;
  invalidateGrade();water.cancel();roadMode=!roadMode;roadDraft=null;roadDrag=null;terrainMode.value='off';syncRoadControls();redrawRoad();
 };
 roadFinish.onclick=()=>{invalidateGrade();roadMode=false;roadDraft=null;roadDrag=null;syncRoadControls();redrawRoad()};
 const roadControlHit=event=>{
  const road=selectedRoad();if(!road)return -1;
  const rect=canvas.getBoundingClientRect(),cam=getCamera();
  let hit=-1,dist=14;
  road.roadSpline.points.forEach((p,i)=>{
   const y=terrainAt(p.x,p.z);if(y===null)return;
   const q=project3d([p.x,y+road.roadSpline.elevationOffset,p.z],cam,rect.width,rect.height);
   const d=q?Math.hypot(q.x-(event.clientX-rect.left),q.y-(event.clientY-rect.top)):Infinity;
   if(d<dist){hit=i;dist=d}
  });
  return hit;
 };
 canvas.addEventListener('pointerdown',event=>{
  if(!roadMode||!canEditGaia()||event.button!==0||event.altKey)return;
  const point=roadPointer(event);if(!point)return;
  invalidateGrade();const road=selectedRoad(),hit=roadControlHit(event);
  if(road&&hit>=0){roadDrag={id:road.id,index:hit,pointer:event.pointerId,changed:false};canvas.setPointerCapture(event.pointerId)}
  else if(road){try{setRoadEntitySpline(road,editRoadSpline(road.roadSpline,{action:'append',point}));record('Road Editor · ajouter point');notify()}catch(error){console.warn('Road Editor:',error.message)}}
  else if(roadDraft){
   if(Math.hypot(point.x-roadDraft.x,point.z-roadDraft.z)<.01){event.preventDefault();event.stopImmediatePropagation();return}
   const created=roadSplineEntity(state.nextId++,createRoadSpline([roadDraft,point],{width:Number(roadWidth.value)||6}));
   createdRoadId=created.id;state.entities.push(created);state.selected=[created.id];roadDraft=null;
   record('Road Editor · créer route');notify()
  }else roadDraft=point;
  event.preventDefault();event.stopImmediatePropagation();syncRoadControls();redrawRoad();
 },true);
 canvas.addEventListener('pointermove',event=>{
  if(!canEditGaia()||!roadDrag||roadDrag.pointer!==event.pointerId)return;
  const road=state.entities.find(o=>o.id===roadDrag.id),point=roadPointer(event);
  if(road&&point){try{invalidateGrade();setRoadEntitySpline(road,editRoadSpline(road.roadSpline,{action:'move',index:roadDrag.index,point}));roadDrag.changed=true;notify();redrawRoad()}catch{ /* Ignore degenerate overlapping control points. */ }}
  event.preventDefault();event.stopImmediatePropagation();
 },true);
 const finishRoadDrag=event=>{
  if(!roadDrag||roadDrag.pointer!==event.pointerId)return;
  if(roadDrag.changed)record('Road Editor · déplacer point');
  roadDrag=null;redrawRoad();event.stopImmediatePropagation();
 };
 canvas.addEventListener('pointerup',finishRoadDrag,true);
 canvas.addEventListener('pointercancel',finishRoadDrag,true);
 // The brush lands where the pointer ray meets the sculpted surface, not the flat
 // base plane: on mountains the stroke stays under the cursor.
 const terrainRayHit=(ray,o)=>{
  const t=o.terrainHeightfield,base=Number(o.elevation3d)||0;
  const plane=()=>{const k=(base-ray.origin[1])/ray.direction[1];return k>0&&k<=1000?{x:ray.origin[0]+ray.direction[0]*k,z:ray.origin[2]+ray.direction[2]*k}:null};
  if(!validTerrainHeightfield(t)||!t.heights.some(h=>h>0))return Math.abs(ray.direction[1])<1e-6?null:plane();
  const above=k=>{const x=ray.origin[0]+ray.direction[0]*k,z=ray.origin[2]+ray.direction[2]*k,h=heightfieldAt3d(t,x,z);return h===null?null:ray.origin[1]+ray.direction[1]*k-(h+base)};
  const step=Math.max(.1,t.size/(t.resolution-1)*.5),limit=Math.min(3000,t.size*4+2000);let previous=0;
  for(let k=step;k<=limit;k+=step){
   const d=above(k);
   if(d!==null&&d<=0){let a=previous,b=k;for(let i=0;i<20;i++){const m=(a+b)/2,dm=above(m);if(dm!==null&&dm<=0)b=m;else a=m}return {x:ray.origin[0]+ray.direction[0]*b,z:ray.origin[2]+ray.direction[2]*b}}
   previous=k;
  }
  return null;
 };
 let painting=false,painted=false;
 const terrainStroke=event=>{
  if(!canEditGaia()||roadMode||terrainMode.value==='off'||event.altKey||event.button!==0&&!painting)return;
  const o=selectedTerrain();if(!o)return;
  const rect=canvas.getBoundingClientRect(),ray=gizmoPointerRay(event.clientX,event.clientY,rect,getCamera());
  if(!ray)return;
  if(terrainMode.value==='lower'&&!validTerrainHeightfield(o.terrainHeightfield)){gaiaUi.status.textContent='Le terrain est au niveau zéro. Utilise « Préparer le terrain plat » avant de creuser.';event.preventDefault();event.stopImmediatePropagation();return}
  const terrain=initializeEditableTerrain(o),hit=terrainRayHit(ray,o);
  if(!hit)return;
  const {x,z}=hit;
  if(Math.abs(x-terrain.offsetX)>terrain.size/2||Math.abs(z-terrain.offsetZ)>terrain.size/2)return;
  if(terrainMode.value==='scatter'||terrainMode.value==='scatter-erase'){
   let changed=0;
   try{changed=paintTerrainScatter(o,{kind:nature.scatterKind(),x,z,radius:Number(radiusControl.value)||2,density:nature.scatterDensity(),erase:terrainMode.value==='scatter-erase'})}
   catch(error){console.warn('Gaia végétation :',error.message)}
   if(changed){painted=true;notify()}
   event.preventDefault();event.stopImmediatePropagation();return;
  }
  const changed=applyTerrainBrush(o,{mode:terrainMode.value,x,z,
   radius:Number(radiusControl.value)||2,strength:Number(strengthControl.value)||.8,
   targetHeight:terrain.height/2,layer:layerControl.value});
  if(changed){painted=true;notify();gaiaUi.status.textContent=changed+' échantillon(s) modifié(s)'}
  else if(terrainMode.value==='lower')gaiaUi.status.textContent='Aucun relief à creuser ici : niveau minimal atteint.';
  event.preventDefault();event.stopImmediatePropagation();
 };
 canvas.addEventListener('pointerdown',event=>{if(!canEditGaia()||roadMode||!selectedTerrain()||terrainMode.value==='off'||event.button!==0||event.altKey)return;painting=true;painted=false;terrainStroke(event)},true);
 canvas.addEventListener('pointermove',event=>{if(painting&&(event.buttons&1))terrainStroke(event)},true);
 const endTerrainStroke=()=>{if(painting&&painted)record((terrainMode.value.startsWith('scatter')?'Gaia Végétation · ':'Gaia Terrain · ')+terrainMode.value);painting=false;painted=false};
 canvas.addEventListener('pointerup',endTerrainStroke,true);
 canvas.addEventListener('pointercancel',endTerrainStroke,true);
 window.addEventListener('pointerup',endTerrainStroke);
 function stopGaiaTools(){
  endTerrainStroke();if(roadDrag?.changed)record('Road Editor · déplacer point');terrainMode.value='off';water.cancel();roadMode=false;roadDraft=null;roadDrag=null;createdRoadId=null;invalidateGrade();syncRoadControls();redrawRoad();
 }
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&canEditGaia()&&(terrainMode.value!=='off'||roadMode)){event.preventDefault();event.stopImmediatePropagation();stopGaiaTools();syncBrushControls(gaiaUi.category());gaiaUi.status.textContent='Outil désactivé';}},true);
 let drag=null,lastTool='';
 const tool=()=>document.querySelector('.scene-tools [data-tool].active')?.dataset.tool||'move';
 const gizmoRoad=()=>!state.playing&&!roadMode&&state.selected.length===1?selectedRoad():null;
 const transformSelection=()=>state.entities.filter(o=>state.selected.includes(o.id)&&!o.roadSpline&&!o.gaiaRiver3d&&!o.gaiaLake3d&&!(o.uiCanvas?o.uiCanvas.renderMode!=='world':o.uiRect));
 const center=()=>{
  const road=gizmoRoad();if(road){const x=(road.x+road.w/2)/64,z=(road.y+road.h/2)/64;return [x,(terrainAt(x,z)??0)+road.roadSpline.elevationOffset,z]}

  // Roads, rivers and lakes are edited through their own points and settings, not the Transform gizmo.
  const all=transformSelection();
  if(!all.length)return null;
  // Unity Tool Handle Position: Pivot = the active (last selected) object, Center = the whole selection.
  const active=activeGizmoObject3d(all,state.selected);
  const objects=toolsState.handlePosition==='center'?all:[active];
  const pts=objects.map(objectBounds3d);
  const point=pts.reduce((p,b)=>[p[0]+b.x/pts.length,p[1]+b.y/pts.length,p[2]+b.z/pts.length],[0,0,0]);
  if(pivotMode.value==='base')point[1]=Math.min(...pts.map(b=>b.y-b.h/2));
  else if(pivotMode.value==='top')point[1]=Math.max(...pts.map(b=>b.y+b.h/2));
  else if(pivotMode.value==='custom')for(let i=0;i<3;i++)point[i]+=Number(pivotOffset[i].value)||0;
  return point;
 };
 const axes={x:[1,0,0],y:[0,1,0],z:[0,0,1]};
 const axisVector=(axis,o)=>gizmoRoad()?axes[axis]:gizmoAxis3d(axis,rotationQuaternion3d(o||{}),{local:mode.textContent==='Local'});
 const colors={x:'#f36868',y:'#68d781',z:'#64a9ff'};
 const redraw=()=>{
  placement.hidden=!view3d.enabled||state.playing;if(placement.hidden)placement.open=false;
  const selected=center(),selectedObject=state.entities.find(o=>state.selected.includes(o.id)&&o.sceneCamera3d);
  if(!canEditGaia()&&!(roadMode&&createdRoadId!==null&&state.selected[0]===createdRoadId&&!state.playing&&editorViewActive())&&(terrainMode.value!=='off'||water.active()||roadMode))stopGaiaTools();
  water.sync();syncRoadControls();redrawRoad();
  if(canEditGaia()&&selectedTerrain())syncTerrainInfo(selectedTerrain());
  const showingCamera=!!selectedObject&&selectedObject.sceneCamera3d.showFrustum!==false;
  // Hide the preview before the early return when Play starts or selection changes.
  const previewCamera=(timelinePreview.cameraId&&state.entities.find(o=>o.id===timelinePreview.cameraId&&o.sceneCamera3d))||selectedObject;
  preview.hidden=!previewCamera||previewCamera.sceneCamera3d.showPreview===false||state.playing||!view3d.enabled;
  // A global `canvas{display:block}` rule overrides the [hidden] attribute, so the
  // preview and the 3D-only option bar must also be hidden through inline display.
  // Otherwise they stay drawn over the 2D Scene view and over Play mode.
  preview.style.display=preview.hidden?'none':'block';
  options.hidden=!view3d.enabled||state.playing;
  options.style.display=options.hidden?'none':'flex';
  // The Scene view during Play has its gizmo too (play-view.js); the Game view never.
  const active=view3d.enabled&&editorViewActive()&&!!selected&&terrainMode.value==='off'&&!roadMode&&!water.active()&&(tool()!=='hand'||showingCamera);
  layer.style.display=active?'block':'none';if(!active)return;
  const rect=canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
  layer.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
  const cam=getCamera(),p=project3d(selected,cam,rect.width,rect.height);if(!p){layer.style.display='none';return}
  // Scene-only framing aid. This uses actual 3D camera projection, not a second game renderer.
  // Timeline scrubbing shows the active Cinemachine shot, like Unity's Game view.
  const selectedCam=(timelinePreview.cameraId&&state.entities.find(o=>o.id===timelinePreview.cameraId&&o.sceneCamera3d))||state.entities.find(o=>state.selected.includes(o.id)&&o.sceneCamera3d);
  preview.hidden=!selectedCam||selectedCam.sceneCamera3d.showPreview===false||state.playing||!view3d.enabled;
  preview.style.display=preview.hidden?'none':'block';
  if(!preview.hidden&&preview.dataset.liveRenderer!=='webgl'){
   const ctx=preview.getContext('2d'),w=preview.width,h=preview.height;
   ctx.clearRect(0,0,w,h);ctx.fillStyle='#142536';ctx.fillRect(0,0,w,h);
   const view=sceneCameraView(selectedCam,state.entities,{yaw:view3d.yaw,pitch:view3d.pitch});
   if(view){
    ctx.strokeStyle='#5b879d';ctx.lineWidth=1;
    ctx.strokeRect(1,1,w-2,h-2);
    const boxes=state.entities.filter(e=>e!==selectedCam&&e.enabled!==false&&e.visible!==false).slice(0,160);
    // This is a lightweight shaded geometry preview, not a second WebGL pass.
    // Sort projected polygon faces far-to-near to preserve intuitive framing.
    const faces=[],screenPoint=p=>project3d(p,view,w,h);
    for(const entity of boxes){
     const box=objectBounds3d(entity);
     if(!box||![box.x,box.y,box.z,box.w,box.h,box.d].every(Number.isFinite))continue;
     const x=box.x,y=box.y,z=box.z,dx=box.w/2,dy=box.h/2,dz=box.d/2;
     const corners=[
      [x-dx,y-dy,z-dz],[x+dx,y-dy,z-dz],[x+dx,y+dy,z-dz],[x-dx,y+dy,z-dz],
      [x-dx,y-dy,z+dz],[x+dx,y-dy,z+dz],[x+dx,y+dy,z+dz],[x-dx,y+dy,z+dz]
     ].map(screenPoint);
     const color=/^#[0-9a-f]{6}$/i.test(entity.color||'')?entity.color:'#799e91';
     for(const [indices,alpha] of [[[3,2,6,7],.95],[[4,5,6,7],.62],[[0,1,2,3],.5],[[0,3,7,4],.72],[[1,2,6,5],.82]]){
      const poly=indices.map(i=>corners[i]);
      if(poly.some(p=>!p||!Number.isFinite(p.x+p.y)))continue;
      faces.push({poly,depth:poly.reduce((s,p)=>s+p.depth,0)/poly.length,color,alpha});
     }
    }
    faces.sort((a,b)=>b.depth-a.depth);
    ctx.save();ctx.beginPath();ctx.rect(1,19,w-2,h-20);ctx.clip();
    for(const face of faces){
     ctx.beginPath();ctx.moveTo(face.poly[0].x,face.poly[0].y);
     for(const point of face.poly.slice(1))ctx.lineTo(point.x,point.y);
     ctx.closePath();ctx.globalAlpha=face.alpha;ctx.fillStyle=face.color;ctx.fill();
     ctx.globalAlpha=.5;ctx.strokeStyle='#b0c9d5';ctx.lineWidth=.6;ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle='#b1d8e6';ctx.beginPath();ctx.moveTo(w/2-6,h/2);ctx.lineTo(w/2+6,h/2);ctx.moveTo(w/2,h/2-6);ctx.lineTo(w/2,h/2+6);ctx.stroke();
   }
   ctx.fillStyle='#e1eff4';ctx.font='11px system-ui';ctx.fillText('CAMERA · APERÇU GÉOMÉTRIQUE',9,16);
  }
  lightGizmo.replaceChildren();
  for(const light of state.entities.filter(o=>state.selected.includes(o.id)&&o.lightType&&o.lightType!=='none')){
   for(const [a,b] of lightGizmoSegments3d(light)){const pa=project3d(a,cam,rect.width,rect.height),pb=project3d(b,cam,rect.width,rect.height);if(pa&&pb&&[pa.x,pa.y,pb.x,pb.y].every(Number.isFinite))lightGizmo.append(el('line',{x1:pa.x,y1:pa.y,x2:pb.x,y2:pb.y,'data-light-id':light.id}))}
  }
  frustum.replaceChildren();
  if(showingCamera){
   const b=objectBounds3d(selectedObject);
   try{
    const bounds=sceneCameraFrustum3d(selectedObject,rect.width/rect.height);
    const vertices=[...bounds.near,...bounds.far].map(v=>project3d(v,cam,rect.width,rect.height));
    for(let i=0;i<4;i++)for(const [a,b] of [[i,(i+1)%4],[i+4,((i+1)%4)+4],[i,i+4]]){
     if(vertices[a]&&vertices[b])frustum.append(el('line',{x1:vertices[a].x,y1:vertices[a].y,x2:vertices[b].x,y2:vertices[b].y}));
    }
   }catch{/* A malformed camera preview must never interrupt Scene editing. */}
  }
  const mode=tool();lastTool=mode;
  const road=gizmoRoad();
  const orientation=activeGizmoObject3d(transformSelection(),state.selected);
  hub.setAttribute('cx',p.x);hub.setAttribute('cy',p.y);
  hub.setAttribute('fill',mode==='rotate'?'#f2c66b':mode==='scale'||mode==='rect'?'#ffffff':'#ffe48b');
  for(let i=0;i<3;i++){
   const axis=['x','y','z'][i],line=lines[i],v=axisVector(axis,orientation);
   const end=project3d(selected.map((n,j)=>n+v[j]*Math.max(.4,p.depth*.08)),cam,rect.width,rect.height);
   if(!end){line.style.display='none';continue}
   line.style.display=road&&(mode==='scale'||mode==='rect'||mode==='rotate'&&axis!=='y')?'none':'block';
   const dx=end.x-p.x,dy=end.y-p.y,len=Math.hypot(dx,dy)||1;
   const scale=mode==='rotate'?1.2:1;
   for(const knob of transformKnobs.filter(k=>k.axis===axis)){
    knob.node.style.display=mode==='transform'&&(!road||knob.kind==='rotate'&&axis==='y')?'block':'none';if(mode!=='transform')continue;
    const at=knob.kind==='scale'?40:84,x=p.x+dx/len*at,y=p.y+dy/len*at;
    knob.node.setAttribute('fill',colors[axis]);
    if(knob.kind==='scale'){knob.node.setAttribute('x',x-5.5);knob.node.setAttribute('y',y-5.5)}else{knob.node.setAttribute('cx',x);knob.node.setAttribute('cy',y)}
   }
   line.setAttribute('x1',p.x+dx/len*11);line.setAttribute('y1',p.y+dy/len*11);
   line.setAttribute('x2',p.x+dx/len*64*scale);line.setAttribute('y2',p.y+dy/len*64*scale);
   line.setAttribute('stroke',mode==='rotate'?'#f2c66b':mode==='scale'||mode==='rect'?'#f5d678':colors[axis]);
  }
 };
 layer.addEventListener('pointerdown',event=>{
  const axis=event.target.getAttribute('data-gizmo-axis');
  if(drag||!axis||event.button!==0||event.altKey||!editorViewActive())return;
  // Transform tool: arrows move, boxes scale, knobs rotate.
  const dragMode=lastTool==='transform'?(event.target.getAttribute('data-gizmo-mode')||'move'):lastTool;
  const road=gizmoRoad();
  if(road&&(dragMode==='scale'||dragMode==='rect'||dragMode==='rotate'&&axis!=='y'))return;
  const selected=road?[road]:transformSelection();
  if(!selected.length)return;
  event.preventDefault();event.stopPropagation();
  // preventDefault keeps the previously edited field focused. Release it when
  // starting a Scene drag so Ctrl+Z/Ctrl+Y target scene history, not that field.
  document.activeElement?.blur?.();
  const cam=getCamera(),rect=canvas.getBoundingClientRect(),pivot=center(),active=activeGizmoObject3d(selected,state.selected);
  const direction=axisVector(axis,active),pivotScreen=pivot&&project3d(pivot,cam,rect.width,rect.height);
  const endScreen=pivot&&project3d(pivot.map((v,i)=>v+direction[i]),cam,rect.width,rect.height);
  drag={pointer:event.pointerId,axis,startX:event.clientX,startY:event.clientY,mode:dragMode,
   pivotScreen,endScreen,
   // Pointer position and view-facing sign are frozen for the entire drag.
   startPointer:{x:event.clientX-rect.left,y:event.clientY-rect.top},
   axisFacing:(()=>{
    if(!pivot||!Array.isArray(cam?.eye))return 1;
    const facing=direction.reduce((sum,n,i)=>sum+n*(cam.eye[i]-pivot[i]),0);
    return facing<0?-1:1;
   })(),
   rustStart:(()=>{
    if(!pivot||dragMode!=='move')return null;
    const ray=gizmoPointerRay(event.clientX,event.clientY,rect,cam);
    return ray?axisRayParameter(ray.origin,ray.direction,pivot,direction):null;
   })(),
   road:road?{id:road.id,spline:structuredClone(road.roadSpline)}:null,
   rustPivot:pivot,rustAxis:direction,handlePosition:toolsState.handlePosition,
   scaleSnapshot:dragMode==='scale'||dragMode==='rect'?state.entities.map(o=>({id:o.id,original:Object.fromEntries(['x','y','elevation3d','w','h','depth3d','rotation','rotationX3d','rotationZ3d','localMatrix3d','worldMatrix3d','matrixReference3d'].filter(k=>Object.hasOwn(o,k)).map(k=>[k,structuredClone(o[k])]))})):null,
   objects:selected.filter(o=>!selected.some(parent=>parent.id!==o.id&&descendants(state.entities,parent.id).has(o.id))).map(o=>({original:Object.fromEntries(['x','y','elevation3d','w','h','depth3d','rotation','rotationX3d','rotationZ3d','localMatrix3d','worldMatrix3d','matrixReference3d'].filter(k=>Object.hasOwn(o,k)).map(k=>[k,structuredClone(o[k])])),id:o.id,centre:(b=>b&&[b.x,b.y,b.z])(objectBounds3d(o)),x:o.x,y:o.y,elevation3d:o.elevation3d||0,w:o.w,h:o.h,depth3d:o.depth3d??o.h,rotation:o.rotation||0,rotationX3d:o.rotationX3d||0,rotationZ3d:o.rotationZ3d||0,worldMatrix3d:Array.isArray(o.worldMatrix3d)?[...o.worldMatrix3d]:null,matrixReference3d:Array.isArray(o.matrixReference3d)?[...o.matrixReference3d]:null}))};
  // Drawn corners of the active object (or of its selected ancestor), for corner, edge and surface snapping.
  const leading=drag.objects.find(start=>start.id===active?.id||active&&descendants(state.entities,start.id).has(active.id))||drag.objects[0];
  const leader=leading&&state.entities.find(o=>o.id===leading.id);drag.moving=drag.objects.flatMap(start=>[...descendants(state.entities,start.id)]);drag.corners=leader&&dragMode==='move'?drawnBoxCorners3d(leader,objectBounds3d(leader)):null;
  // Lowest base of the selection along the dragged axis (Center scale upwards).
  if(drag.scaleSnapshot&&drag.axis==='y'){let lowest=Infinity;
   for(const start of drag.objects)if(start.centre){const point=start.centre.map((c,i)=>c-direction[i]*start.h/128),height=point.reduce((sum,c,i)=>sum+c*direction[i],0);if(height<lowest){lowest=height;drag.scaleBase=point}}}
  event.target.setPointerCapture(event.pointerId);
 });
 layer.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.pointer)return;
  const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
  const rect=canvas.getBoundingClientRect(),cam=getCamera();
  const ray=drag.rustStart!==null&&drag.rustPivot?gizmoPointerRay(event.clientX,event.clientY,rect,cam):null;
  const current=ray?axisRayParameter(ray.origin,ray.direction,drag.rustPivot,drag.rustAxis):null;
  const amount=current!==null&&drag.rustStart!==null?current-drag.rustStart:projectedAxisDrag3d(drag.pivotScreen,drag.endScreen,dx,dy),snapStep=snap.checked?Math.max(.01,Number(step.value)||.5):0;
  if(drag.road){
   const road=state.entities.find(o=>o.id===drag.road.id);if(!road||state.playing)return;
   const original=drag.road.spline;
   try{
    const next=roadGizmoSpline(original,{axis:drag.axis,mode:drag.mode,amount,angle:drag.mode==='rotate'?projectedAxisRotation3d(drag.pivotScreen,drag.startPointer,{x:event.clientX-rect.left,y:event.clientY-rect.top},{directionSign:drag.axisFacing}):0,pivot:drag.rustPivot,snapStep});
    roadSurfaceGeometry3d(next,gaiaTiles());setRoadEntitySpline(road,next);invalidateGrade();redraw();
   }catch{/* Keep the last valid road inside Gaia coverage. */}
   return;
  }
  const surfaceHit=snap.checked&&drag.mode==='move'&&snapMode.value!=='grid'?
   view3d.surfaceAt?.(event.clientX,event.clientY,{excludeIds:drag.moving,groundFallback:snapMode.value==='surface'}):null;
  const quant=(value,increment)=>snapStep?snap3d(value,increment??snapStep):value;
  // The grid quantizes the displacement; the other modes place the active object against what is under the pointer.
  let moveDistance=0;
  if(drag.mode==='move'){
   if(snapMode.value==='grid')moveDistance=quant(amount);
   else moveDistance=(surfaceHit&&axisSnapDistance3d(drag.corners,drag.rustAxis,surfaceHit,snapMode.value,amount))??amount;
  }
  if(drag.scaleSnapshot){for(const start of drag.scaleSnapshot){const o=state.entities.find(e=>e.id===start.id);if(!o)continue;for(const key of ['x','y','elevation3d','w','h','depth3d','rotation','rotationX3d','rotationZ3d','localMatrix3d','worldMatrix3d','matrixReference3d']){if(Object.hasOwn(start.original,key))o[key]=structuredClone(start.original[key]);else delete o[key]}}}
  for(const start of drag.objects){
   const o=state.entities.find(o=>o.id===start.id);if(!o)continue;
   if(drag.mode==='rotate'){
    const pointer={x:event.clientX-rect.left,y:event.clientY-rect.top};
    const raw=projectedAxisRotation3d(drag.pivotScreen,drag.startPointer,pointer,{directionSign:drag.axisFacing});
    const degrees=quant(raw,snapStep?Math.max(1,snapStep*30):0);
    const q=rotationQuaternion3d(start),axis=drag.rustAxis,half=degrees*Math.PI/360*(drag.axis==='y'?-1:1),sin=Math.sin(half);
    const a={x:axis[0]*sin,y:axis[1]*sin,z:axis[2]*sin,w:Math.cos(half)};
    const next={x:a.w*q.x+a.x*q.w+a.y*q.z-a.z*q.y,y:a.w*q.y-a.x*q.z+a.y*q.w+a.z*q.x,z:a.w*q.z+a.x*q.y-a.y*q.x+a.z*q.w,w:a.w*q.w-a.x*q.x-a.y*q.y-a.z*q.z};
    if(Math.abs(degrees)<1e-9){o.rotation=start.rotation;o.rotationX3d=start.rotationX3d;o.rotationZ3d=start.rotationZ3d}
    else Object.assign(o,quaternionEuler3d(next));
    // Center: the objects also orbit the handle (Unity); Pivot: each turns in place.
    if(drag.handlePosition==='center'&&start.centre&&drag.rustPivot){
     const v=start.centre.map((c,i)=>c-drag.rustPivot[i]),turned=Math.abs(degrees)<1e-9?v:rotateByQuaternion3d(a,v);
     o.x=start.x+(turned[0]-v[0])*64;o.elevation3d=start.elevation3d+(turned[1]-v[1]);o.y=start.y+(turned[2]-v[2])*64;
    }
   }else if(drag.mode==='scale'||drag.mode==='rect'){
    const factor=projectedAxisScale3d(drag.pivotScreen,drag.endScreen,dx,dy);
    const scaled=value=>gizmoScaledDimension3d(value,factor,snapStep);
    // Horizontal dimensions are stored from a corner; keep the visual centre fixed.
    // Root meshes share the Inspector's horizontal-centre / ground-contact pivot.
    // In particular a Plane keeps its upper surface at the same height.
    if(usesRootMeshPivot3d(o)){const key=drag.axis==='x'?'w':drag.axis==='y'?'h':'depth3d';setHierarchySize3d(state.entities,o,{[key]:scaled(start[key])},{keepRootPivot:true})}
    else if(drag.axis==='x'){setHierarchySize3d(state.entities,o,{w:scaled(start.w)});o.x=start.x+(start.w-o.w)/2}
    else if(drag.axis==='y'){setHierarchySize3d(state.entities,o,{h:scaled(start.h)});o.elevation3d=start.elevation3d}
    else{setHierarchySize3d(state.entities,o,{depth3d:scaled(start.depth3d)});o.y=start.y+(start.depth3d-o.depth3d)/2}
    // Center: the objects also move away from the handle by the factor they grow by, as in 2D (Unity). Upwards the
    // reference is the lowest base of the selection: what stands on the ground stays on it.
    if(drag.handlePosition==='center'&&drag.objects.length>1&&start.centre&&drag.rustPivot){
     const key=drag.axis==='x'?'w':drag.axis==='y'?'h':'depth3d',ratio=start[key]>0?o[key]/start[key]:1,axis=drag.rustAxis;
     const from=drag.axis==='y'?start.centre.map((c,i)=>c-drag.scaleBase[i]-axis[i]*start.h/128):start.centre.map((c,i)=>c-drag.rustPivot[i]);
     const away=from.reduce((sum,c,i)=>sum+c*axis[i],0)*(ratio-1);
     o.x+=axis[0]*away*64;o.elevation3d=(Number(o.elevation3d)||0)+axis[1]*away;o.y+=axis[2]*away*64;
    }
   }else{
    const direction=drag.rustAxis;
    // One displacement along the axis for the whole selection: it moves as a block.
    o.x=start.x+direction[0]*moveDistance*64;
    o.elevation3d=start.elevation3d+direction[1]*moveDistance;
    o.y=start.y+direction[2]*moveDistance*64;
   }
   // Keep the authored affine shear instead of throwing it away when the gizmo moves.
   if(start.worldMatrix3d&&start.matrixReference3d)updateAffineEditorPose3d(o,start.worldMatrix3d,start.matrixReference3d);
  }
  if(drag.objects.length)updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set(drag.objects.map(o=>o.id))});
  redraw();
 });
 const finish=event=>{
  if(!drag||event.pointerId!==drag.pointer)return;
  if(drag.road){const road=state.entities.find(o=>o.id===drag.road.id);if(road&&JSON.stringify(road.roadSpline)!==JSON.stringify(drag.road.spline))record('Gizmo 3D : route Gaia');drag=null;notify();redraw();return}
  const changed=drag.objects.some(start=>{const o=state.entities.find(o=>o.id===start.id);return o&&(o.x!==start.x||o.y!==start.y||o.elevation3d!==start.elevation3d||o.w!==start.w||o.h!==start.h||o.depth3d!==start.depth3d||o.rotation!==start.rotation||o.rotationX3d!==start.rotationX3d||o.rotationZ3d!==start.rotationZ3d)});
  if(changed){document.dispatchEvent(new CustomEvent('warlike:transform-committed',{detail:{ids:drag.objects.map(o=>o.id)}}));record('Gizmo 3D : '+drag.mode);}
  drag=null;notify();
 };
 layer.addEventListener('pointerup',finish);
 const cancel=event=>{
  if(!drag||event.pointerId!==drag.pointer)return;
  const transaction=drag;drag=null;
  if(transaction.road){const road=state.entities.find(o=>o.id===transaction.road.id);if(road)setRoadEntitySpline(road,transaction.road.spline);invalidateGrade();notify();redraw();return}
  for(const start of transaction.scaleSnapshot||transaction.objects){
   const o=state.entities.find(o=>o.id===start.id);if(!o)continue;
   for(const key of ['x','y','elevation3d','w','h','depth3d','rotation','rotationX3d','rotationZ3d','localMatrix3d','worldMatrix3d','matrixReference3d']){
    if(Object.hasOwn(start.original,key))o[key]=structuredClone(start.original[key]);else delete o[key];
   }
  }
  updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set(transaction.objects.map(o=>o.id))});
  notify();redraw();
 };
 layer.addEventListener('pointercancel',cancel);
 layer.addEventListener('lostpointercapture',cancel);
 registerGaiaInspector((root,object)=>{
  const kind=object?.roadSpline?'road':object&&(object.gaiaRiver3d||object.gaiaLake3d)?'water':object&&(object.terrainHeightfield||object.name==='Terrain'||object.type==='terrain3d')?'terrain':null;
  const candidate=root&&kind&&view3d.enabled&&editorViewActive()&&!state.playing&&state.selected.length===1&&state.selected[0]===object.id&&state.entities.includes(object)?object:null;
  if(!candidate){if(inspectedGaia)stopGaiaTools();inspectedGaia=null;terrainTools.remove();gaiaUi.setContext(null,'');return}
  const changed=inspectedGaia!==candidate,continuing=roadMode&&createdRoadId===candidate.id;
  if(changed&&!continuing)stopGaiaTools();
  inspectedGaia=candidate;root.append(terrainTools);
  if(changed)gaiaUi.setContext(kind,candidate.name);if(kind==='terrain'){if(changed){nature.sync(true);lastTerrainName=null}syncTerrainInfo(candidate)}
  if(changed&&!continuing&&kind==='terrain')gaiaUi.select('relief');
  createdRoadId=null;syncBrushControls(gaiaUi.category());water.sync();syncRoadControls();
 });
 return redraw;
}

// Road transforms edit the authoritative spline, never a detached mesh transform.
export function roadGizmoSpline(road,{axis,mode,amount=0,angle=0,pivot,snapStep=0}){
 const quant=(v,step)=>step?snap3d(v,step):v;
 if(mode==='move'){
  const d=quant(amount,snapStep);
  if(axis==='y')return editRoadSpline(road,{action:'elevation',elevationOffset:clamp(road.elevationOffset+d,0,10)});
  if(axis==='x'||axis==='z')return editRoadSpline(road,{action:'translate',dx:axis==='x'?d:0,dz:axis==='z'?d:0});
 }
 if(mode==='rotate'&&axis==='y'&&Array.isArray(pivot)&&pivot.every(Number.isFinite)&&Number.isFinite(angle)){
  const a=quant(angle,snapStep?Math.max(1,snapStep*30):0)*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
  return {...structuredClone(road),points:road.points.map(p=>{const x=p.x-pivot[0],z=p.z-pivot[2];return {x:pivot[0]+x*cs-z*sn,z:pivot[2]+x*sn+z*cs}})};
 }
 throw Error('Unsupported Gaia road transform');
}
