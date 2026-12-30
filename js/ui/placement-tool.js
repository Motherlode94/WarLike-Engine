// Placement tool of the Scene view (2D, isometric 2D, 3D): places an asset or a prefab where you click, or
// paints copies along a stroke, on a grid or on isometric diamonds, with optional random rotation and size,
// without overlapping what is already there. Shift + click erases copies of the same source under the cursor.
// Unity reference: placing prefabs in the Scene view (and the Prefab brush tools); Godot: GridMap / scene tiles.
// An editor tool only: every object it makes is an ordinary GameObject, saved with the scene like any other.
import {state,notify,replaceEntities} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {record} from '../core/history.js';
import {toWorld} from '../core/camera.js';
import {view3d} from '../core/viewport-3d.js';
import {getAsset,urlFor} from '../assets/catalog.js';
import {get3dAsset,prefab3d,prefab3dHierarchy} from '../assets/catalog-3d.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {prefab2dEntity} from '../core/scene.js';
import {readPrefabs,prefabMode} from '../core/prefab-library.js';
import {instantiatePlacedPrefab} from '../core/editor-prefab-placement.js';
import {moveHierarchyEntities} from '../core/editor-hierarchy-drop.js';
import {placeEntityOnSurface3d,deleteEntitySubtrees} from '../core/scene-graph-v2.js';
import {placementBrush,defaultPlacementBrush,placementVariation,spacingReached,placementBlockedBy,applyPlacedRootPose3d,footprintOutline,placeAt2d,snapPoint3d,scaleObject,objectsInRadius} from '../core/placement.js';
import {showMarkers,clearMarkers} from '../core/ground-markers.js';

const PREF='warlike.placement.brush.v1';
// One brush per workspace: the grid is in metres in 3D and in scene units (px) in 2D.
const readBrush=()=>{try{return placementBrush(JSON.parse(localStorage.getItem(PREF+':'+workspace.mode)||'null'))}catch{return defaultPlacementBrush()}};
/** Live state of the tool (editor only, never saved in the project). */
export const placementTool={active:false,source:null,brush:readBrush(),yaw:0,eraseRadius:1.5,seed:1,status:''};
let lastAsset=null,stroke=null,hover=null;
// The next free id: state.nextId, unless the scene already uses it (a scene replaced without its counter).
const freeId=()=>{let id=Math.max(1,Number(state.nextId)||1);for(const o of state.entities)if(o.id>=id)id=o.id+1;return id};
const saveBrush=()=>{try{localStorage.setItem(PREF+':'+workspace.mode,JSON.stringify(placementTool.brush))}catch{}};
const sourceName=source=>source?.kind==='prefab'?readPrefabs().find(p=>p.id===source.id)?.name||'Prefab':(workspace.mode==='3d'?get3dAsset(source?.id):getAsset(source?.id))?.name||source?.id||'';
const sameSource=(o,source)=>source?.kind==='prefab'?o.prefabSourceId===source.id&&o.prefabInstanceRootId===o.id:(o.assetId===source?.id||o.model3dId===source?.id)&&o.prefabInstanceRootId==null;
/** Chooses what the tool places: {kind:'asset'|'prefab', id}. Returns false when it does not exist in this mode. */
export function setPlacementSource(source){
 if(!source?.id)return false;
 const ok=source.kind==='prefab'?readPrefabs().some(p=>p.id===source.id&&prefabMode(p)===workspace.mode):workspace.mode==='3d'?!!get3dAsset(source.id):!!getAsset(source.id);
 if(!ok)return false;placementTool.source={kind:source.kind==='prefab'?'prefab':'asset',id:source.id};refreshPanel();return true;
}
export function setPlacementActive(on){
 if(on&&!placementTool.active)placementTool.brush=readBrush();
 placementTool.active=!!on&&!state.playing;stroke=null;hover=null;view3d.assetPlacementPreview=null;clearMarkers('editor-brush');
 document.body.classList.toggle('placement-tool-active',placementTool.active);refreshPanel();drawOverlay2d();
}

// ---- Making one object at a point ---------------------------------------------------------------------------------
const geometries=new Map();
async function loadGeometries(ids){await Promise.all(ids.filter(id=>!geometries.has(id)&&get3dAsset(id)?.shape==='glb').map(async id=>{const g=await getModelGeometry(id);geometries.set(id,{parts:g.parts,normalizedSize:g.normalizedSize})}))}
const prefabModelIds=prefab=>[...new Set((prefab.nodes?.length?prefab.nodes.map(n=>n.data):[prefab.components]).filter(o=>o?.visible!==false).map(o=>o?.model3dId||o?.assetId).filter(Boolean))];
/**
 * The objects that a placement at this point would add (not yet in the scene), or {blocked} / null.
 * 2D: point in scene units. 3D: a surface hit from view3d.surfaceAt.
 */
export function placementCandidate({point=null,hit=null},{entities=state.entities,nextId=freeId(),preview=false}={}){
 const source=placementTool.source,brush=placementTool.brush;if(!source)return null;
 const variation=placementVariation(brush,placementTool.seed,placementTool.yaw);
 let made;
 if(source.kind==='prefab'){
  const prefab=readPrefabs().find(p=>p.id===source.id);if(!prefab)return null;
  if(workspace.mode==='2d'){
   made=instantiatePlacedPrefab(prefab,nextId,{mode:'2d',point});
   const root=made.entities.find(o=>o.id===made.rootId),probe={...root};placeAt2d(probe,point,entities,brush);
   const dx=probe.x-root.x,dy=probe.y-root.y;for(const o of made.entities){o.x+=dx;o.y+=dy}
  }else{
   const ids=prefabModelIds(prefab);if(ids.some(id=>get3dAsset(id)?.shape==='glb'&&!geometries.has(id))){loadGeometries(ids).then(()=>placementTool.active&&notify());return null}
   const snapped={...hit,point:snapPoint3d(hit.point,brush)};
   made=instantiatePlacedPrefab(prefab,nextId,{mode:'3d',hit:snapped,geometries});
  }
 }else if(workspace.mode==='2d'){
  const o=prefab2dEntity(source.id,nextId);if(!o)return null;
  if(variation.scale!==1){o.w=Math.round(o.w*variation.scale);o.h=Math.round(o.h*variation.scale)}
  if(brush.randomYaw&&variation.yaw%180!==0)o.flipX=!o.flipX;// 2D sprites face left / right
  placeAt2d(o,point,entities,brush);made={entities:[o],rootId:o.id,nextId:nextId+1};
 }else{
  const o=prefab3d(source.id,nextId,0,0);if(!o)return null;
  o.rotation=variation.yaw;scaleObject(o,variation.scale);
  const geometry=view3d.placementGeometryFor?.(o);if(!geometry)return null;// the model is loading
  placeEntityOnSurface3d(o,{...hit,point:snapPoint3d(hit.point,brush)},{alignNormal:brush.alignToNormal,smartContact:true,geometry});
  // Whole prefab hierarchy (composite character + equipment), not the bare root.
  made=prefab3dHierarchy(source.id,nextId,o.x,o.y);if(!made)return null;
  // The whole hierarchy stands on the surface, not only the root: socket equipment keeps its
  // authored offset from the root instead of its raw prefab elevation (0), which made the
  // avoid-overlap test reject tactical variants placed on a raised platform.
  const root=applyPlacedRootPose3d(made.entities,made.rootId,o);
  root.name=(get3dAsset(source.id)?.name||'Objet')+' '+nextId;
 }
 if(!preview&&brush.avoidOverlap){
  const own=made.entities.map(o=>o.id);
  for(const o of made.entities){const blocker=placementBlockedBy(entities,o,{mode:workspace.mode,ignore:own});if(blocker)return {blocked:blocker,made}}
 }
 return made;
}
function groupFor(entities,nextId){
 const name='Placement · '+sourceName(placementTool.source);
 const existing=entities.find(o=>o.placementGroup===true&&o.name===name&&o.parentId==null);
 if(existing)return {group:existing,created:false};
 return {group:{id:nextId,name,type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,solid2d:false,solid3d:false,placementGroup:true},created:true};
}
// One stroke (click or drag) is one undo step; the new objects go under the « Placement · … » group.
function placeAt(event){
 const at=pointerTarget(event);if(!at)return;
 if(stroke.last&&!spacingReached(stroke.last,at.key,placementTool.brush.spacing))return;
 const result=placementCandidate(at);
 if(!result){status(placementTool.source?'Chargement du modèle…':'Choisis un asset ou un prefab');return}
 if(result.blocked){status('Occupé par « '+result.blocked.name+' »');stroke.last=at.key;return}
 state.entities.push(...result.entities);state.nextId=result.nextId;stroke.roots.push(result.rootId);stroke.last=at.key;placementTool.seed++;
 status(stroke.roots.length+' placé(s)');notify();
}
function eraseAt(event){
 const at=pointerTarget(event);if(!at)return;
 const radius=workspace.mode==='3d'?placementTool.eraseRadius:placementTool.eraseRadius*32;
 const point=workspace.mode==='3d'?{x:at.key.x,y:at.key.y,z:at.key.z}:at.key;
 // A prefab instance is hit through its visible members (its root may be an invisible container) and is
 // erased whole, from its root.
 const source=placementTool.source,member=o=>source?.kind==='prefab'?o.prefabSourceId===source.id&&o.prefabInstanceRootId!=null:sameSource(o,source);
 const hits=objectsInRadius(state.entities,point,radius,workspace.mode,member);
 if(!hits.length)return;
 const roots=[...new Set(hits.map(o=>source?.kind==='prefab'?o.prefabInstanceRootId:o.id))].filter(id=>state.entities.some(o=>o.id===id));
 const result=deleteEntitySubtrees(state.entities,roots);replaceEntities(result.entities,'placement-tool');
 state.selected=state.selected.filter(id=>!result.removed.has(id));stroke.erased+=result.removed.size;status(stroke.erased+' effacé(s)');notify();
}
function finishStroke(){
 if(!stroke)return;const done=stroke;stroke=null;
 if(done.roots.length){
  let entities=state.entities,label='Placement : '+done.roots.length+' × '+sourceName(placementTool.source);
  if(placementTool.brush.group){
   const {group,created}=groupFor(entities,freeId());
   if(created){entities=[...entities,group];state.nextId=group.id+1}
   try{entities=moveHierarchyEntities(entities,done.roots,{targetId:group.id,mode:workspace.mode}).entities}catch(error){status('Groupe : '+error.message)}
   replaceEntities(entities,'placement-tool');
  }
  state.selected=[done.roots.at(-1)];record(label);notify();
 }else if(done.erased){record('Placement : effacer '+done.erased+' objet(s)');notify()}
}

// ---- Pointer ------------------------------------------------------------------------------------------------------
function pointerTarget(event){
 if(workspace.mode==='3d'){
  // Copies of the same source are not a surface to paint on: the brush aims at what is under them.
  const own=placementTool.source?state.entities.filter(o=>sameSource(o,placementTool.source)).flatMap(o=>[o.id,...state.entities.filter(c=>c.prefabInstanceRootId===o.id).map(c=>c.id)]):[];
  const hit=view3d.surfaceAt?.(event.clientX,event.clientY,{excludeIds:own});if(!hit)return null;
  return {hit,key:{x:hit.point[0],y:hit.point[1],z:hit.point[2]}};
 }
 const canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect();
 const point=toWorld({x:(event.clientX-r.left)*canvas.clientWidth/r.width,y:(event.clientY-r.top)*canvas.clientHeight/r.height});
 return {point,key:point};
}
const usable=event=>placementTool.active&&!state.playing&&event.button===0&&!event.altKey&&!event.ctrlKey&&!event.metaKey;
function down(event){
 if(!usable(event))return;
 if((event.currentTarget.id==='canvas3d')!==(workspace.mode==='3d'))return;
 event.preventDefault();event.stopImmediatePropagation();
 // The Scene takes the keyboard back (Ctrl+Z, [ ], Échap), as a click in the Scene view does in Unity.
 if(panel?.contains(document.activeElement))document.activeElement.blur();
 event.currentTarget.setPointerCapture?.(event.pointerId);
 stroke={erase:event.shiftKey,roots:[],erased:0,last:null,pointer:event.pointerId};
 if(stroke.erase)eraseAt(event);else placeAt(event);
}
function move(event){
 if(!placementTool.active||state.playing)return;
 hover=event;
 if(stroke&&event.pointerId===stroke.pointer){if(stroke.erase)eraseAt(event);else if(placementTool.brush.spacing>0)placeAt(event)}
 preview(event);
}
function up(event){if(stroke&&event.pointerId===stroke.pointer){event.stopImmediatePropagation();finishStroke()}}
function preview(event){
 if(workspace.mode==='3d'){
  view3d.assetPlacementPreview=null;clearMarkers('editor-brush');
  if(!event||event.shiftKey||placementTool.source?.kind!=='asset')return;
  const at=pointerTarget(event);if(!at)return;
  const made=placementCandidate(at,{preview:true});const o=made?.entities?.[0];if(!o)return;
  const blocked=placementTool.brush.avoidOverlap&&made.entities.map(e=>placementBlockedBy(state.entities,e,{mode:'3d',ignore:made.entities.map(m=>m.id)})).find(Boolean);
  view3d.assetPlacementPreview={...o,_survivalPreview:true};status(blocked?'Occupé par « '+blocked.name+' »':'');
  // FP.07: its footprint on the ground (the area the overlap test checks), green or red.
  const outline=footprintOutline(o,'3d'),h=(Number(o.elevation3d)||0)*64;
  showMarkers('editor-brush',[{type:'path',points:[...outline,outline[0]].map(([x,z])=>({x:x*64,y:z*64,h})),color:blocked?'#ff6b6b':'#5be3a0',dashed:!!blocked}],{editorOnly:true});
  return;
 }
 drawOverlay2d();
}

// ---- 2D ghost (an overlay canvas over the Scene: the scene renderer is not touched) ------------------------------
let overlay=null;const images=new Map();
function drawOverlay2d(){
 if(!overlay)return;const canvas=document.getElementById('canvas');
 const show=placementTool.active&&workspace.mode==='2d'&&!state.playing&&hover&&canvas;
 overlay.hidden=!show;if(!show)return;
 const r=canvas.getBoundingClientRect(),host=overlay.parentElement.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
 Object.assign(overlay.style,{left:(r.left-host.left)+'px',top:(r.top-host.top)+'px',width:r.width+'px',height:r.height+'px'});
 if(overlay.width!==Math.round(r.width*dpr)||overlay.height!==Math.round(r.height*dpr)){overlay.width=Math.round(r.width*dpr);overlay.height=Math.round(r.height*dpr)}
 const g=overlay.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,overlay.width,overlay.height);
 const k=r.width/canvas.clientWidth,c=state.camera;g.setTransform(dpr*k*c.zoom,0,0,dpr*k*c.zoom,dpr*k*c.x,dpr*k*c.y);
 const at=pointerTarget(hover);
 if(hover.shiftKey){g.strokeStyle='#ff6b6b';g.lineWidth=2/c.zoom;g.beginPath();g.arc(at.point.x,at.point.y,placementTool.eraseRadius*32,0,Math.PI*2);g.stroke();return}
 const made=placementCandidate(at,{preview:true});if(!made?.entities)return;
 const blocked=placementTool.brush.avoidOverlap&&made.entities.map(o=>placementBlockedBy(state.entities,o,{mode:'2d'})).find(Boolean);
 for(const o of made.entities){
  if(o.visible===false)continue;g.globalAlpha=.55;
  const src=o.assetId&&urlFor(o.assetId);let img=src&&images.get(src);if(src&&!img){img=new Image();img.onload=()=>drawOverlay2d();img.src=src;images.set(src,img)}
  if(img?.complete&&img.naturalWidth)g.drawImage(img,o.x,o.y,o.w,o.h);else{g.fillStyle=o.color||'#8195ef';g.fillRect(o.x,o.y,o.w,o.h)}
  // FP.07: the footprint the overlap test uses (Placement Footprint, else the rectangle).
  g.globalAlpha=1;g.strokeStyle=blocked?'#ff6b6b':'#5be3a0';g.lineWidth=2/c.zoom;const f=footprintOutline(o,'2d');g.beginPath();f.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.stroke();
 }
 status(blocked?'Occupé par « '+blocked.name+' »':'');
}

// ---- Panel --------------------------------------------------------------------------------------------------------
let panel=null,toggle=null,statusLine=null,sourceLine=null,prefabSelect=null;
const status=text=>{placementTool.status=text;if(statusLine)statusLine.textContent=text};
function refreshPanel(){
 if(!panel)return;
 panel.hidden=!placementTool.active;toggle?.setAttribute('aria-pressed',String(placementTool.active));
 sourceLine.textContent=placementTool.source?(placementTool.source.kind==='prefab'?'Prefab : ':'Asset : ')+sourceName(placementTool.source):'Aucune source : clique un asset dans Project, ou choisis un prefab';
 const prefabs=readPrefabs().filter(p=>prefabMode(p)===workspace.mode);
 prefabSelect.replaceChildren(new Option('Prefab du projet…',''),...prefabs.map(p=>new Option(p.name,p.id)));
 prefabSelect.value=placementTool.source?.kind==='prefab'?placementTool.source.id:'';
 for(const input of panel.querySelectorAll('[data-brush]')){const key=input.dataset.brush,value=key==='eraseRadius'?placementTool.eraseRadius:placementTool.brush[key];if(input.type==='checkbox')input.checked=!!value;else if(document.activeElement!==input)input.value=String(value)}
 panel.querySelector('[data-brush="alignToNormal"]').closest('label').hidden=workspace.mode!=='3d';
 panel.querySelector('[data-brush="snapIso"]').closest('label').hidden=workspace.mode!=='2d';
 panel.querySelector('.placement-grid-unit').textContent=workspace.mode==='3d'?'m':'px';
}
function buildPanel(){
 const viewport=document.getElementById('viewport'),actions=document.querySelector('.scene-actions');if(!viewport||panel)return;
 toggle=document.createElement('button');toggle.type='button';toggle.id='sceneObjectBrushToggle';toggle.className='scene-view-toggle';toggle.textContent='Pinceau';
 toggle.title='Pinceau d’objets : placer des assets ou des prefabs en cliquant, les peindre en glissant (Maj + clic : effacer)';toggle.onclick=()=>setPlacementActive(!placementTool.active);
 if(actions)actions.insertBefore(toggle,actions.querySelector('.reference-scene-menu')||null);
 panel=document.createElement('section');panel.id='placementPanel';panel.className='placement-panel';panel.setAttribute('aria-label','Pinceau d’objets');panel.hidden=true;
 const title=document.createElement('strong');title.textContent='Pinceau d’objets';
 sourceLine=document.createElement('p');sourceLine.className='placement-source';
 const fromProject=document.createElement('button');fromProject.type='button';fromProject.textContent='Sélection du Project';fromProject.title='Utiliser l’asset sélectionné dans la fenêtre Project';
 fromProject.onclick=()=>{if(!lastAsset||!setPlacementSource(lastAsset))status('Sélectionne d’abord un asset ou un prefab dans Project')};
 prefabSelect=document.createElement('select');prefabSelect.setAttribute('aria-label','Prefab à placer');prefabSelect.onchange=()=>{if(prefabSelect.value)setPlacementSource({kind:'prefab',id:prefabSelect.value})};
 const field=(key,label,attrs={})=>{const row=document.createElement('label');row.className='placement-field';const input=document.createElement('input');input.dataset.brush=key;Object.assign(input,attrs);input.setAttribute('aria-label',label);
  input.onchange=()=>{const value=input.type==='checkbox'?input.checked:Number(input.value);if(key==='eraseRadius'){placementTool.eraseRadius=Math.max(.1,Math.min(50,Number(value)||1.5))}else{placementTool.brush=placementBrush({...placementTool.brush,[key]:value});saveBrush()}refreshPanel()};
  row.append(input.type==='checkbox'?input:document.createTextNode(label+' '),input.type==='checkbox'?document.createTextNode(' '+label):input);return row};
 const grid=field('grid','Grille',{type:'number',min:'0',step:'any'});const unit=document.createElement('span');unit.className='placement-grid-unit';grid.append(unit);
 panel.append(title,sourceLine,fromProject,prefabSelect,grid,
  field('rotationStep','Pas de rotation (°)',{type:'number',min:'1',max:'180'}),field('randomYaw','Rotation aléatoire',{type:'checkbox'}),
  field('scaleMin','Taille min',{type:'number',min:'.05',max:'20',step:'.05'}),field('scaleMax','Taille max',{type:'number',min:'.05',max:'20',step:'.05'}),
  field('spacing','Espacement en peignant (0 = un par clic)',{type:'number',min:'0',step:'any'}),field('avoidOverlap','Ne pas chevaucher',{type:'checkbox'}),
  field('alignToNormal','Aligner sur la pente',{type:'checkbox'}),field('snapIso','Sur les losanges iso',{type:'checkbox'}),field('group','Ranger dans un groupe',{type:'checkbox'}),
  field('eraseRadius','Rayon d’effacement (m / cases)',{type:'number',min:'.1',max:'50',step:'.1'}));
 const help=document.createElement('small');help.textContent='Clic : placer · glisser : peindre · Maj + clic : effacer cette source · [ ] : tourner · Échap : quitter';
 statusLine=document.createElement('p');statusLine.className='placement-status';statusLine.setAttribute('role','status');
 panel.append(help,statusLine);viewport.append(panel);
 overlay=document.createElement('canvas');overlay.className='placement-overlay-2d';overlay.hidden=true;overlay.setAttribute('aria-hidden','true');viewport.append(overlay);
 refreshPanel();
}
export function initPlacementTool(){
 buildPanel();
 for(const id of ['canvas','canvas3d']){
  const canvas=document.getElementById(id);if(!canvas)continue;
  canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move,true);
  canvas.addEventListener('pointerup',up,true);canvas.addEventListener('pointercancel',up,true);
  canvas.addEventListener('pointerleave',()=>{hover=null;if(workspace.mode==='3d'){view3d.assetPlacementPreview=null;clearMarkers('editor-brush')}drawOverlay2d()});
 }
 // The Project window says which asset or prefab is selected (cards of the Project window and of the asset library).
 document.addEventListener('warlike:inspect-asset',event=>{const id=event.detail?.id;lastAsset=id?{kind:event.detail?.kind==='prefab'?'prefab':'asset',id}:null;if(placementTool.active&&lastAsset)setPlacementSource(lastAsset)});
 window.addEventListener('keydown',event=>{
  if(!placementTool.active||event.ctrlKey||event.metaKey||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
  if(event.key==='Escape'){setPlacementActive(false);return}
  if(event.key==='['||event.key===']'){event.preventDefault();placementTool.yaw=(placementTool.yaw+(event.key===']'?1:-1)*placementTool.brush.rotationStep+360)%360;status('Rotation '+placementTool.yaw+'°');if(hover)preview(hover)}
 });
 // A prefab saved or deleted in the project appears in (or leaves) the list at once.
 document.addEventListener('warlike:prefabs',()=>refreshPanel());
 document.addEventListener('warlike:workspace',()=>{placementTool.source=null;placementTool.brush=readBrush();setPlacementActive(false)});
 document.addEventListener('warlike:change',()=>{if(state.playing&&placementTool.active)setPlacementActive(false);else if(placementTool.active){refreshPanel();if(workspace.mode==='2d')drawOverlay2d()}});
}
