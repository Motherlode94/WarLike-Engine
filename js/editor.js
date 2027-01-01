import './core/safe-storage.js'; // first: storage refused by the browser must not stop the game
import {safeInit} from './core/safe-init.js';
import {syncFootprintGizmos} from './core/footprint-gizmo.js';
import {playView,setPlayView,setGamePreview} from './core/play-view.js';
import {strategySettings3d,strategySettings2d} from './core/strategy-camera.js';
import {activeSceneCamera as activeStrategyCamera3d} from './core/scene-camera-3d.js';
import {activeSceneCamera2d as activeStrategyCamera2d} from './core/scene-camera-2d.js';
import {initToolHandlePosition} from './ui/tool-handle-position.js';
import {initEditorShortcuts} from './ui/editor-shortcuts.js';
import {initRuntimeProfilerUi} from './runtime/ui/profiler.js';
import './ui/render-quality-low.js'; // « Bas » 3D level option (before the Qualité 3D control is read)
import {installEditorServices} from './core/editor-services.js';
import {csharpConversionHint} from './core/csharp-web-copy.js';
import {drawOverlay2d} from './ui/scene-overlay-2d.js';
import {initSceneGizmo3d} from './core/gizmos-3d.js';
import {makeWindowResizable} from './ui/resizable-window.js';
import './ui/perf-counter.js';
import {initReferenceWorkspace} from './ui/reference-workspace.js';
import {initSceneViewToolbar} from './ui/scene-view-toolbar.js';
import {initGameViewWindow} from './ui/game-view-window.js';
import {initPlacementTool} from './ui/placement-tool.js';
import {restoreLocalModels} from './core/local-asset-library.js';
import {initSkeletalStudio} from './ui/skeletal-studio.js';
import {initScriptStudio} from './ui/script-studio.js';
import {initResponsiveEditor} from './ui/responsive-editor.js';
import {initAnnotationEditor} from './ui/annotation-editor.js';
import {initCreativeStudios} from './ui/creative-studios.js';
import {initDesktopInteractions} from './ui/desktop-interactions.js';
import {initClipboardControls} from './ui/clipboard-controls.js';
import {isTypingTarget} from './core/editor-clipboard.js';
import {initSimpleHub} from './ui/simple-hub.js';
import {openComponentBrowser} from './ui/component-browser.js';
import {initCinematicUi} from './runtime/ui/cinematic-ui.js';
import {initLinkOfferUi} from './runtime/ui/link-offer-ui.js';
import {initWeatherOverlay} from './runtime/ui/weather-overlay.js';
import {initTimelineWindow} from './ui/timeline-window.js';
import {initGameFlowUi} from './ui/game-flow-ui.js';
import {initStudioPolish} from './ui/studio-polish.js';
import {initExternalAssetLibrary} from './ui/external-asset-library.js';
import {installGameSoundsBrowser} from './ui/game-sound-browser.js';
import {hydrateLibraryModels} from './core/library-transfer.js';
import {registerLocalModel} from './assets/real-models-3d.js';
import {initVisualAssetPacks} from './ui/visual-asset-packs.js';
import {initCommunityManager} from './ui/community-manager.js';
import {initPluginComponents} from './core/plugin-components.js';
import {initGodotSceneImport} from './ui/godot-scene-import.js';
import {initUnityPackageImport} from './ui/unitypackage-import.js';
import {gameProject} from './core/game-project.js';
import {renderQuality,loadRenderQuality,setRenderQuality,saveRenderQuality,applyHorrorAtmosphere} from './core/render-quality.js';
import {initBlueprintWorkspace} from './ui/blueprint-workspace.js?v=blueprint-game-builder-20261028';
import {initEditorAppearance} from './ui/editor-appearance.js?v=th02-20261202';
import {initEditorPalette} from './ui/editor-palette.js?v=th03-20261202';
import {initCursorSettings} from './ui/cursor-settings.js';
import {initCSharpBridge} from './ui/csharp-runtime.js';
import {initializeNative3d,nativeStatus} from './core/native-3d.js';
import {initHub,hub,createProject,saveProject} from './core/project-hub.js';
import {workspace} from './core/workspaces.js';
import {lighting,periodAt} from './core/lighting.js';import {syncSkyClock,setSceneHour} from './core/atmosphere.js';
import {view3d} from './core/viewport-3d.js';
import {updateAudioSources,stopSources} from './core/audio-sources.js';
import {bindAudioControls} from './core/audio.js';
import {init3d} from './core/viewport-3d.js';
import {motion} from './core/play-2d.js';
import {initDocking} from './ui/docking.js';
import {initStudioMenus} from './ui/studio-menu.js';
import {bindGameInput,startGameSimulation} from './core/play-2d.js';
import {initWorkspace,log} from './ui/workspace.js';
import {catalog,urlFor} from './assets/catalog.js';
import {state,notify} from './core/state.js';
import {gaiaWorldToEntities} from './core/gaia-terrain-physics.js';
import {readGaiaWorldFile} from './core/gaia-world-import-preview.js';
import {gaiaWorldPreviewMesh,drawGaiaWorldPreview} from './core/gaia-world-preview-3d.js';
import {autoSave,recoverLocal,hasLocalSave,backupLocalSave,beginAutoSave,connectCloud} from './core/storage.js';
import {zoomAt,resetCamera} from './core/camera.js';
import {record,undo,redo,renderHistory} from './core/history.js';
import {addPrefab,addLight,addAudioEmitter,duplicateSelected,togglePlay,exportScene,importScene} from './core/scene.js';
import {sceneCreateItems,createSceneItem} from './core/editor-create-catalog.js';
import {view3d as sceneView3d,homeView3d,restoreEditorView3d} from './core/viewport-3d-shared.js';
// SCENE.HOME.01: a project that opens shows its scene — framed, or the origin seen from close when it is empty — instead
// of the place the previous project left the Scene view. Only the editor's own camera moves: nothing of the project changes.
// Reopening the project that is already open (reload from storage, restore) leaves the view where the author put it.
let homedProjectId=null;
if(typeof window!=='undefined')window.addEventListener('warlike:hdri-project',event=>{const id=/** @type {CustomEvent} */(event).detail?.projectId??null;if(state.playing||(id!==null&&id===homedProjectId))return;homedProjectId=id;if(workspace.mode==='3d'&&restoreEditorView3d(sceneView3d,/** @type {any} */(state.camera)?.editorView3d))return;const home=homeView3d(state.entities);sceneView3d.target=home.target;sceneView3d.radius=home.radius});
import {setNoCameraAction} from './core/game-camera-source.js';
// ONBOARD.01: a first Play on a scene without a camera is a black screen. The Game view then offers to add one — after
// stopping, because what is created during Play is undone by Stop.
setNoCameraAction({hint:'Le jeu n’affiche une image que si la scène contient une caméra.',label:()=>state.playing?'■ Arrêter et ajouter une caméra':'＋ Ajouter une caméra',run(){if(state.playing)togglePlay();if(!state.playing)createSceneItem(workspace.mode==='3d'?'main-camera':'camera-2d')}});
import {initTilemapEditor2d} from './ui/tilemap-editor-2d.js';
import {mountProjectCreateBrowser} from './ui/project-create-browser.js';
import {installAnimatorControllerSceneDrop} from './ui/project-animator-assets.js';
import {renderUI} from './ui/inspector.js';
import {attachInput} from './core/input.js';
import {editorCovered,invalidateEditorView} from './core/frame-pacing.js';
import {startRenderer} from './core/renderer.js';
import {createGameUiOverlay} from './core/ui-game-overlay.js';
import {createUiRectTool,sceneUiVisible,setSceneUiVisible} from './ui/ui-rect-tool.js';
import {createCanvasView} from './ui/ui-canvas-view.js';
import {createTextBar} from './ui/ui-text-tools.js';
import {toolsState as uiToolsState} from './core/view-options.js';
import {workspace as uiWorkspace} from './core/workspaces.js';
import {view3d as uiView3d} from './core/viewport-3d-shared.js';
import {emitSequenceSignal} from './core/logic-sequences.js';
import {createUnityMediaRuntime} from './core/unity-media-events.js';
installEditorServices({record,renderHistory,drawOverlay2d,initSceneGizmo3d,makeWindowResizable,csharpConversionHint,syncFootprintGizmos});
const $=s=>document.querySelector(s),canvas=$('#canvas'),host=$('#viewport');
// One gameplay overlay serves both 2D Canvas and 3D WebGL views.
const gameUiOverlay=createGameUiOverlay(host,{onSignal:signal=>emitSequenceSignal(signal)});
// Unity: the Canvas is visible in the Scene view while editing, and the Rect Tool (T) moves and resizes it.
// Picking in the view shows the row in the Hierarchy.
const selectUi=ids=>{state.selected=ids;notify();if(ids.length)requestAnimationFrame(()=>document.querySelector('#objects [data-object-id="'+ids.at(-1)+'"]')?.scrollIntoView({block:'nearest'}))};
const uiEditing=()=>!state.playing&&sceneUiVisible()&&!playView.preview;
// The Canvas flat in the Scene view, in 2D and 3D: frame, zoom, pan, F, dropped pictures (js/ui/ui-canvas-view.js).
const canvasView=createCanvasView(host,{entities:()=>state.entities,selected:()=>state.selected,select:selectUi,changed:label=>{if(label)record(label);notify()},editing:uiEditing,tool:()=>uiToolsState.tool,mode:()=>uiWorkspace.mode,nextId:()=>state.nextId++,refresh:updateUiFrame,say:text=>log(text,'warn')});
const uiRectTool=createUiRectTool(host,{canvasView,entities:()=>state.entities,selected:()=>state.selected,select:id=>selectUi([id]),changed:label=>{if(label)record(label);notify()},editing:()=>!state.playing&&!playView.preview,tool:()=>uiToolsState.tool,view:()=>({mode:uiWorkspace.mode,camera2d:state.camera,camera3d:uiView3d.lastCamera})});
// The bar that shapes the selected text, above it.
const textBar=createTextBar(host,{where:()=>{if(!canvasView.open||uiRectTool.dragging)return null;const i=canvasView.items?.().find(i=>i.id===state.selected.at(-1));if(!i)return null;const p=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>i.map(i.local.x+i.local.width*u,i.local.y+i.local.height*v)),x=Math.min(...p.map(q=>q.x)),y=Math.min(...p.map(q=>q.y));return {x,y,width:Math.max(...p.map(q=>q.x))-x,height:Math.max(...p.map(q=>q.y))-y}}});
{const box=document.getElementById('sceneUiVisible');if(box){box.checked=sceneUiVisible();box.onchange=()=>setSceneUiVisible(box.checked)}}
// Unity Video Player, Event Trigger and Physics Raycaster (Play only).
const unityMedia=createUnityMediaRuntime(host,{emit:(signal,actorId)=>emitSequenceSignal(signal,actorId)});
// Make the project chooser visible before initializing optional editor systems.
loadRenderQuality();
for(const [id,key,scale] of [['render2dAmbient','ambient2d',100],['render2dRadius','lightRadius2d',1],['render3dExposure','exposure3d',100],['render3dFog','fog3d',1000]]){
 const input=document.getElementById(id);if(!input)continue;
 input.value=String(Math.round(renderQuality[key]*scale));
 input.addEventListener('input',()=>setRenderQuality({[key]:Number(input.value)/scale}));
 input.addEventListener('change',()=>saveRenderQuality());
}
document.getElementById('renderHorrorProfile')?.addEventListener('click',()=>{
 applyHorrorAtmosphere();saveRenderQuality();
 for(const [id,key,scale] of [['render2dAmbient','ambient2d',100],['render2dRadius','lightRadius2d',1],['render3dExposure','exposure3d',100],['render3dFog','fog3d',1000]]){
  const control=document.getElementById(id);if(control)control.value=String(Math.round(renderQuality[key]*scale));
 }
});
const hdriStatus=document.getElementById('render3dHdriStatus');
const hdriInput=document.getElementById('render3dHdriFile');
hdriInput?.addEventListener('change',()=>{
 const file=hdriInput.files?.[0];if(!file)return;
 if(!/\\.(hdr|pic)$/i.test(file.name)||file.size>64*1024*1024){if(hdriStatus)hdriStatus.textContent='Fichier HDR Radiance invalide ou trop volumineux (64 Mio maximum)';return;}
 if(hdriStatus)hdriStatus.textContent='Décodage et préfiltrage HDRI en cours…';
 window.dispatchEvent(new CustomEvent('warlike:hdri-import',{detail:file}));
});
window.addEventListener('warlike:hdri-ready',event=>{if(hdriStatus)hdriStatus.textContent='HDRI enregistré : '+event.detail.width+' × '+event.detail.height+' · '+(event.detail.persisted?'projet sauvegardé':'export autonome')});
window.addEventListener('warlike:hdri-cleared',()=>{if(hdriStatus)hdriStatus.textContent='Environnement procédural actif'});
window.addEventListener('warlike:hdri-error',event=>{if(hdriStatus)hdriStatus.textContent='Erreur HDRI : '+event.detail.message});
document.getElementById('render3dHdriClear')?.addEventListener('click',()=>{window.dispatchEvent(new Event('warlike:hdri-clear'));if(hdriStatus)hdriStatus.textContent='Environnement procédural rétabli';if(hdriInput)hdriInput.value=''});
const level3d=document.getElementById('render3dLevel');
if(level3d){level3d.value=renderQuality.graphics3d;level3d.addEventListener('change',()=>{const before=renderQuality.graphics3d;setRenderQuality({graphics3d:level3d.value});saveRenderQuality();
 // Shadow-map resolution is allocated with the GL context: note that a reload applies it.
 if(before!==renderQuality.graphics3d){let t=document.querySelector('.studio-toast');if(!t){t=document.createElement('div');t.className='studio-toast';t.setAttribute('role','status');document.body.append(t)}t.textContent='Qualité 3D : '+level3d.selectedOptions[0].textContent+'. Tonemapping et post-traitement immédiats ; résolution des ombres au prochain chargement.';t.hidden=false;setTimeout(()=>t.hidden=true,3200);}});}
const shadows3dToggle=document.getElementById('render3dShadows');
if(shadows3dToggle){shadows3dToggle.checked=renderQuality.shadows3d;shadows3dToggle.addEventListener('change',()=>{setRenderQuality({shadows3d:shadows3dToggle.checked});saveRenderQuality()})}
const enableLight=document.getElementById('render2dLight');
if(enableLight){enableLight.checked=renderQuality.lighting2d;enableLight.addEventListener('change',()=>{setRenderQuality({lighting2d:enableLight.checked});saveRenderQuality()})}
if(!globalThis.__WARLIKE_BUILD__)try{await restoreLocalModels()}catch(error){log('Bibliothèque locale : '+error.message,'warn')}
initUnityPackageImport();
initGodotSceneImport();
initVisualAssetPacks();
const importedLibraryModels=globalThis.__WARLIKE_BUILD__?{loaded:0,errors:[]}:await hydrateLibraryModels(registerLocalModel);
if(importedLibraryModels.errors.length)console.warn('[WarLike Library] Importation partielle :',importedLibraryModels.errors);
initHub();
// A lost WebGL context: keep the work safe before the page is reloaded.
document.addEventListener('warlike:webgl-context-lost',()=>{try{if(hub.projectId&&!state.playing)saveProject()}catch(error){console.error('[WarLike WebGL]',error)}});
initBlueprintWorkspace();
initializeNative3d();
bindAudioControls($('#audioToggle'),$('#audioVolume'));

$('#newPointLight').onclick=()=>addLight('point');
$('#newSpotLight').onclick=()=>addLight('spot');
$('#newAudioSource').onclick=addAudioEmitter;
installGameSoundsBrowser({record,addAudioEmitter});
const hourInput=$('#sunHour'),clock=$('#sunClock'),cycle=$('#dayNightToggle'),speedInput=$('#dayNightSpeed'),period=$('#dayNightPeriod');
const clockText=()=>{if(!state.playing)syncSkyClock(state.entities,lighting,false);const h=((lighting.hour%24)+24)%24,hh=Math.floor(h),mm=Math.floor((h-hh)*60);clock.textContent=String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');hourInput.value=String(h);cycle.checked=lighting.dayNight;speedInput.value=String(lighting.speed>0?lighting.speed:60);period.textContent=periodAt(h)};
hourInput.addEventListener('input',()=>{setSceneHour(state.entities,lighting,Number(hourInput.value),state.playing);clockText()});
hourInput.addEventListener('change',()=>record('Lighting: time of day'));
cycle.addEventListener('change',()=>{lighting.dayNight=cycle.checked;if(lighting.dayNight&&lighting.speed<=0)lighting.speed=Number(speedInput.value)||60;record('Lighting: day night cycle');clockText()});
speedInput.addEventListener('change',()=>{lighting.speed=Number(speedInput.value)||60;record('Lighting: day night speed');clockText()});
document.querySelectorAll('[data-day-night-hour]').forEach(button=>button.addEventListener('click',()=>{setSceneHour(state.entities,lighting,Number(button.dataset.dayNightHour),state.playing);clockText();record('Lighting: preset '+periodAt())}));
document.addEventListener('warlike:change',clockText);
setInterval(()=>{if(lighting.dayNight&&document.visibilityState==='visible'){const h=((lighting.hour%24)+24)%24,hh=Math.floor(h),mm=Math.floor((h-hh)*60);clock.textContent=String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');hourInput.value=String(h);period.textContent=periodAt(h)}},500);
clockText();
let wasPlaying=false,lastClock=0;
// Resolution changes update the frame, layout and handles together, even when the next animation frame is delayed.
function updateUiFrame(){
 canvasView.update();const flat=canvasView.open?canvasView.size():null;
 gameUiOverlay.update(flat?canvasView.entities():state.entities,{playing:state.playing,edit:!state.playing&&sceneUiVisible(),width:flat?flat[0]:host.clientWidth,height:flat?flat[1]:host.clientHeight,frame:canvasView.frame,view:{mode:uiWorkspace.mode,camera2d:state.camera,camera3d:uiView3d.lastCamera,rasterized:true}});
 uiRectTool.update();textBar.update();
}
function audioFrame(timestamp){
 requestAnimationFrame(audioFrame);
 if(wasPlaying&&!state.playing)stopSources();
 wasPlaying=state.playing;
 updateAudioSources(timestamp/1000);
 if(!state.playing&&editorCovered())return;
 updateUiFrame();
 unityMedia.update(state.entities,{playing:state.playing});
 if(timestamp-lastClock>300){clockText();lastClock=timestamp}
}
requestAnimationFrame(audioFrame);

$('#undo').onclick=undo;
$('#redo').onclick=redo;
// Play refused: every blocking problem goes to the Console, each line selects its object.
$('#play').onclick=()=>{try{const started=togglePlay();for(const issue of started?.warnings?.slice(0,20)||[])log(issue.message,'warn',{entityId:issue.entityId})}catch(error){console.error('[WarLike Play]',error);reportPlayBlocked(error)}};
function reportPlayBlocked(/** @type {any} */error){
 const issues=Array.isArray(error?.issues)&&error.issues.length?error.issues:[{message:error?.message||String(error),entityId:null}];
 log('Play impossible : '+issues.length+' problème'+(issues.length>1?'s':'')+' à corriger.','error');
 for(const issue of issues)log(issue.message,'error',{entityId:issue.entityId});
 $('#consoleTab')?.click();$('#status')?.replaceChildren(document.createTextNode('Play impossible : voir la Console'));
}
$('#save').onclick=()=>exportScene().catch(error=>alert('Export impossible : '+error.message));
// Gaia remains a native WarLike Engine module. Preview first, import only on confirmation.
const gaiaDialog=$('#gaiaDialog'),gaiaFeedback=$('#gaiaFeedback'),gaiaConfirm=$('#gaiaConfirm'),gaiaTiles=$('#gaiaTileList');
let selectedGaia=null;
let gaiaPreviewMesh=null;
const gaia3d=$('#gaia3dCanvas'),gaia3dPanel=$('#gaia3dPreview');
const gaiaView={yaw:-.65,pitch:.7,zoom:1};
const paintGaiaPreview=()=>{
 if(!gaiaPreviewMesh||gaia3dPanel.hidden)return;
 drawGaiaWorldPreview(gaia3d,gaiaPreviewMesh,gaiaView);
};
const clearGaiaPreview=()=>{
 gaiaPreviewMesh=null;gaia3dPanel.hidden=true;
 gaiaView.yaw=-.65;gaiaView.pitch=.7;gaiaView.zoom=1;
 gaia3d.getContext('2d')?.clearRect(0,0,gaia3d.width,gaia3d.height);
};
$('#gaia3dOrbitLeft').onclick=()=>{gaiaView.yaw-=.25;paintGaiaPreview()};
$('#gaia3dOrbitRight').onclick=()=>{gaiaView.yaw+=.25;paintGaiaPreview()};
$('#gaia3dZoomIn').onclick=()=>{gaiaView.zoom=Math.min(3,gaiaView.zoom*1.2);paintGaiaPreview()};
$('#gaia3dZoomOut').onclick=()=>{gaiaView.zoom=Math.max(.4,gaiaView.zoom/1.2);paintGaiaPreview()};
$('#gaia3dReset').onclick=()=>{gaiaView.yaw=-.65;gaiaView.pitch=.7;gaiaView.zoom=1;paintGaiaPreview()};
let gaiaDrag=null;
gaia3d.addEventListener('pointerdown',event=>{
 if(event.button!==0||!gaiaPreviewMesh)return;
 gaiaDrag={x:event.clientX,y:event.clientY,id:event.pointerId};
 gaia3d.setPointerCapture(event.pointerId);
});
gaia3d.addEventListener('pointermove',event=>{
 if(!gaiaDrag||gaiaDrag.id!==event.pointerId)return;
 gaiaView.yaw+=(event.clientX-gaiaDrag.x)*.009;
 gaiaView.pitch=Math.max(.15,Math.min(1.35,gaiaView.pitch+(event.clientY-gaiaDrag.y)*.006));
 gaiaDrag.x=event.clientX;gaiaDrag.y=event.clientY;
 paintGaiaPreview();
});
for(const type of ['pointerup','pointercancel'])gaia3d.addEventListener(type,()=>{gaiaDrag=null});
gaia3d.addEventListener('wheel',event=>{
 if(!gaiaPreviewMesh)return;
 event.preventDefault();
 gaiaView.zoom=Math.max(.4,Math.min(3,gaiaView.zoom*(event.deltaY>0?.9:1.1)));
 paintGaiaPreview();
},{passive:false});
function gaiaStatus(message,isError=false){
 gaiaFeedback.textContent=message;
 gaiaFeedback.dataset.error=String(isError);
}
function resetGaiaSelection(){
 selectedGaia=null;gaiaConfirm.disabled=true;gaiaTiles.replaceChildren();clearGaiaPreview();
 $('#gaiaSummary').textContent='Sélectionne un fichier pour voir sa résolution et ses dimensions avant de l’importer.';
 $('#gaiaFileName').textContent='Aucun fichier sélectionné';
 gaiaStatus('');
}
$('#gaiaLoad').onclick=()=>{
 resetGaiaSelection();
 $('#gaiaChoose').disabled=state.playing;
 gaiaDialog.showModal();
 if(state.playing)gaiaStatus('Arrête le mode Play avant d’importer un terrain.',true);
};
$('#gaiaChoose').onclick=()=>$('#gaiaFile').click();
$('#gaiaCancel').onclick=()=>gaiaDialog.close();
$('#gaiaClose').onclick=()=>gaiaDialog.close();
$('#gaiaFile').onchange=async event=>{
 const file=event.target.files?.[0];
 gaiaConfirm.disabled=true;selectedGaia=null;gaiaTiles.replaceChildren();clearGaiaPreview();
 if(!file)return;
 $('#gaiaFileName').textContent=file.name;
 try{
  const {world,preview}=await readGaiaWorldFile(file);
  selectedGaia={world,preview};
  gaiaPreviewMesh=gaiaWorldPreviewMesh(world);gaia3dPanel.hidden=false;paintGaiaPreview();
  $('#gaiaSummary').textContent=preview.count+' tuile(s) · '+preview.sampleCount.toLocaleString('fr')+' points de hauteur · altitude '+preview.overallMinMeters.toFixed(1)+' à '+preview.overallMaxMeters.toFixed(1)+' m';
  for(const tile of preview.tiles){
   const card=document.createElement('div');card.className='gaia-tile';card.setAttribute('role','listitem');
   const title=document.createElement('strong');title.textContent=tile.name;
   const details=document.createElement('span');
   details.textContent=tile.resolution+' × '+tile.resolution+' · '+tile.sizeMeters+' m · hauteur '+tile.minMeters.toFixed(1)+'–'+tile.maxMeters.toFixed(1)+' m';
   card.append(title,details);gaiaTiles.append(card);
  }
  gaiaConfirm.disabled=false;gaiaStatus('Terrain vérifié : confirme pour l’ajouter à la scène.');
 }catch(error){clearGaiaPreview();selectedGaia=null;gaiaStatus('Import indisponible : '+error.message,true);$('#gaiaSummary').textContent='Le fichier n’a pas pu être validé.';}
 finally{event.target.value='';}
};
gaiaConfirm.onclick=()=>{
 if(!selectedGaia||state.playing){gaiaStatus('Quitte Play et sélectionne un terrain valide.',true);return;}
 try{
  // Validate twice before mutation; the existing heightfield collision contract is authoritative.
  const entities=gaiaWorldToEntities(selectedGaia.world,{firstId:state.nextId});
  if(!entities.length)throw Error('Aucun terrain à importer.');
  state.entities.push(...entities);state.nextId+=entities.length;state.selected=[entities[0].id];
  record('Importer '+entities.length+' colliders Gaia');notify();
  document.getElementById('workspace3d')?.click();
  log(entities.length+' terrains Gaia importés : collisions heightfield disponibles en Play.');
  gaiaDialog.close();
 }catch(error){gaiaStatus('Import impossible : '+error.message,true);}
};
$('#load').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{try{await importScene(e.target.files?.[0])}catch(error){alert('Impossible de charger la scène : '+error.message)}finally{e.target.value=''}};
$('#zoomIn').onclick=()=>zoomAt(1.25,{x:host.clientWidth/2,y:host.clientHeight/2});
$('#zoomOut').onclick=()=>zoomAt(.8,{x:host.clientWidth/2,y:host.clientHeight/2});
$('#resetView').onclick=resetCamera;
attachInput(canvas,host);
bindGameInput(canvas);
window.addEventListener('keydown',e=>{if(!state.playing||e.repeat||e.ctrlKey||e.metaKey||e.key.toLowerCase()!=='c'||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;motion.cameraFollow=!motion.cameraFollow;log('Caméra : '+(motion.cameraFollow?'suivi du joueur':'libre'))});
// The Hub handles legacy scene recovery explicitly; never overwrite a named project on startup.
record('Scène initiale');
beginAutoSave();
$('#cloudConnect').onclick=connectCloud;
// Populate the 2D/3D asset browser before starting either graphics renderer.
initWorkspace();
// After initWorkspace: it creates the TileMap / TileSet tabs the Tile Palette docks into (Unity-style window, not a bar over the scene).
initTilemapEditor2d(canvas);
renderUI();
new ResizeObserver(invalidateEditorView).observe(host);
startRenderer(canvas,host);
startGameSimulation();
const viewport3d=init3d($('#canvas3d'),host,{toggle:$('#view3dToggle'),focus:$('#view3dFocus'),status:$('#view3dStatus')});

const sceneTab=$('#sceneTab'),gameTab=$('#gameTab');
// ISO.01 / ISO.08: the active isometric / strategy camera tells its own controls.
function strategyCameraHint(){
 if(workspace.mode==='3d'){const c=activeStrategyCamera3d(state.entities)?.sceneCamera3d;if(!c||!['isometric','strategy'].includes(c.mode))return '';const s=strategySettings3d(c.strategy,c.mode);
  return s.controls?(c.mode==='isometric'?'Vue isométrique':'Vue stratégie')+' • ZQSD/WASD, flèches, bords de l’écran : déplacer • Molette : zoom'+(s.rotateStep>0?' • Q / E : tourner':'')+(s.tilt?' • R / F : incliner':''):''}
 const c=activeStrategyCamera2d(state.entities)?.camera2d;return c?.mode==='strategy'&&strategySettings2d(c).controls?'Vue stratégie 2D • ZQSD/WASD, flèches, bords de l’écran : déplacer • Molette : zoom':'';
}
function syncTabs(){const sceneShown=state.playing?playView.mode==='scene':!playView.preview;sceneTab.classList.toggle('active',sceneShown);gameTab.classList.toggle('active',!sceneShown);document.body.classList.toggle('play-scene-view',state.playing&&sceneShown);$('#gameHint').hidden=true;/* the Play help bar is no longer shown over the game view (its text stays up to date for tools) */$('#gameHint').textContent=(state.demoGuide||strategyCameraHint()||( (state.entities.some(o=>o.enabled!==false&&(o.simStock||o.simMachine))&&!state.entities.some(o=>o.enabled!==false&&(o.playable3d||o.type==='player'||o.controller2d||o.controller3d))?'Simulation • Le panneau à droite arrête, répare et améliore les machines • Objectif et stocks en haut':state.entities.some(o=>o.enabled!==false&&o.rtsHeadquarters&&o.rtsHeadquarters.enabled!==false)&&!state.entities.some(o=>o.enabled!==false&&(o.playable3d||o.type==='player'||o.controller2d||o.controller3d))?'RTS • Clic : sélectionner • Clic droit : ordre • Flèches ou ZQSD, bords de l’écran : caméra • Molette : zoom • Clic sur la minicarte : y aller':workspace.mode==='3d'?(state.entities.some(o=>o.enabled!==false&&(o.fpsWeapon&&o.fpsWeapon.enabled!==false||o.fpsLoadout&&o.fpsLoadout.enabled!==false))?'FPS • Clic dans la vue : capturer la souris • ZQSD/WASD : avancer • Clic gauche ou F : tirer • Clic droit : viser • R : recharger • 1–9 ou molette : changer d’arme • G : grenade':'3D Play • ZQSD/WASD : avancer • Maj : courir • Souris droite : orienter caméra • Molette : zoom'):'2D Play • ZQSD/WASD : marcher • E : interagir/véhicule • F : tirer')));$('#status').textContent=(workspace.mode==='3d'?'3D':'2D')+' • '+(state.playing?'Play':'Édition');$('#workspace2d').disabled=state.playing||!!hub.projectId&&hub.type!=='2d';$('#workspace3d').disabled=state.playing||!!hub.projectId&&hub.type!=='3d'}
// Unity: during Play, Scene and Game are two views of the running game (the Scene tab no longer stops it).
// Outside Play the Game tab shows the scene through the game camera; it never starts Play (Play does).
sceneTab.onclick=()=>{if(state.playing?setPlayView('scene'):setGamePreview(false))notify();syncTabs()};
gameTab.onclick=()=>{if(state.playing?setPlayView('game'):setGamePreview(true))notify();syncTabs()};
document.addEventListener('warlike:play-view',syncTabs);
// Unity: Scene and Game visible at the same time (detached Game view window).
initGameViewWindow({viewport:host,anchor:gameTab});
$('#play').addEventListener('click',syncTabs);
$('#play').disabled=false;
$('#play').setAttribute('aria-label','Lancer ou arrêter le jeu');
const setWorkspaceUi=()=>{
 const is3d=workspace.mode==='3d';
 document.dispatchEvent(new Event('warlike:workspace'));
 $('#workspace2d').classList.toggle('active',!is3d);
 $('#workspace3d').classList.toggle('active',is3d);
 document.body.dataset.workspace=workspace.mode;
 $('#view3dFocus').disabled=!is3d;
 renderHistory();syncTabs();
};
$('#workspace2d').onclick=()=>{if(state.playing||hub.projectId&&hub.type!=='2d')return;if(workspace.mode==='3d')$('#view3dToggle').click();setWorkspaceUi()};
$('#workspace3d').onclick=()=>{if(state.playing||hub.projectId&&hub.type!=='3d')return;if(workspace.mode==='2d')$('#view3dToggle').click();setWorkspaceUi()};
$('#view3dToggle').addEventListener('click',setWorkspaceUi);
setWorkspaceUi();
document.addEventListener('warlike:project',setWorkspaceUi);
document.addEventListener('warlike:change',()=>{
 // The viewport's earlier listener may already have changed view3d.enabled.
 // Compare the displayed mode too, so project changes update the shell.
 const modeChanged=document.body.dataset.workspace!==workspace.mode;
 if(viewport3d&&view3d.enabled!==(workspace.mode==='3d'))viewport3d.syncToWorkspace();
 if(modeChanged)setWorkspaceUi();else syncTabs();
});
$('#duplicate').onclick=duplicateSelected;
// Move existing controls into a single categorized library; preserve original IDs and handlers.
const relocateTools=(targetId,ids)=>{
 const target=document.getElementById(targetId);
 if(!target)return;
 for(const id of ids){const control=document.getElementById(id);if(control)target.append(control)}
};
relocateTools('warlikeCreationTools',['newPointLight','newSpotLight','newAudioSource']);
relocateTools('warlikeRenderingTools',['audioToggle']);
const volumeInput=document.getElementById('audioVolume');
if(volumeInput){
 const volumeLabel=volumeInput.closest('label');
 const target=document.getElementById('warlikeRenderingTools');
 if(volumeLabel&&target)target.append(volumeLabel);
}
// One transient menu at a time, across the whole editor (not only one menu group).
const library=document.getElementById('warlikeToolLibrary');
const isTransient=details=>details.matches('.studio-menus > details, #warlikeToolLibrary, #editorAppearance');
const transientMenus=()=>[...document.querySelectorAll('.studio-menus > details, #warlikeToolLibrary, #editorAppearance')];
document.addEventListener('click',event=>{
 const summary=event.target.closest('summary');
 const owner=summary?.parentElement;
 if(owner?.tagName==='DETAILS'&&isTransient(owner)){
  // Native <details> toggles after click; close other menus without preventing it.
  for(const other of transientMenus())if(other!==owner)other.open=false;
 }else if(!event.target.closest('.studio-menus, #warlikeToolLibrary, #editorAppearance')){
  for(const other of transientMenus())other.open=false;
 }
 if(library?.open&&event.target.closest('#warlikeToolLibrary button'))library.open=false;
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape')for(const other of transientMenus())other.open=false;
});
safeInit('initDocking',()=>{initDocking();});
safeInit('initToolHandlePosition',()=>{initToolHandlePosition();});
safeInit('initEditorShortcuts',()=>{initEditorShortcuts();});
// The primary toolbar favors creation over an extra visibility toggle.
document.body.classList.add('warlike-compact-editor');
const quickCreate=document.getElementById('studioQuickCreate');
const createMenu=quickCreate?.querySelector('.studio-quick-create-menu');
if(createMenu){
 createMenu.replaceChildren();
 const title=document.createElement('strong');title.textContent='Ajouter à la scène';createMenu.append(title);
 for(const group of sceneCreateItems){
  const section=document.createElement('section');section.className='warlike-create-category';
  const heading=document.createElement('h4');heading.textContent=group.group;section.append(heading);
  for(const [kind,label] of group.items){
   const button=document.createElement('button');button.type='button';button.dataset.quickCreate=kind;button.textContent=label;section.append(button);
  }createMenu.append(section);
 }
}
quickCreate?.addEventListener('click',event=>{
 const button=event.target.closest('[data-quick-create]');if(!button)return;
 const kind=button.dataset.quickCreate;
 const created=createSceneItem(kind,{openBlueprint:()=>document.getElementById('openBlueprint')?.click()});
 if(!created&&kind.startsWith('ui-'))window.alert('Crée ou sélectionne d’abord un Canvas.');
 else if(!created&&['cube','sphere','capsule','cylinder','plane','quad'].includes(kind))window.alert('Active la vue 3D avant de créer cette primitive.');
 else if(!created&&kind.startsWith('platformer-'))window.alert('L’extension Action-Plateforme fonctionne en 2D : ouvre un projet 2D ou active la vue 2D.');
 else if(!created&&kind.startsWith('royale-'))window.alert('L’extension Battle Royale fonctionne en 3D : ouvre un projet 3D ou active la vue 3D.');
 else if(!created&&kind==='showcase-3d')window.alert('La vitrine 3D se crée dans un projet 3D (ou vue 3D active).');
 else if(!created&&kind==='showcase-2d')window.alert('La vitrine 2D se crée dans un projet 2D (ou vue 2D active).');
 else if(!created&&kind.startsWith('fps-'))window.alert('L’extension FPS fonctionne en 3D : ouvre un projet 3D ou active la vue 3D.');
 else if(!created&&['camera-2d','sprite-2d','platform-2d','physics-2d'].includes(kind))window.alert('Active la vue 2D avant de créer cet objet.');
 if(created)quickCreate.open=false;
});
safeInit('mountProjectCreateBrowser',()=>{mountProjectCreateBrowser();});
safeInit('installAnimatorControllerSceneDrop',()=>{installAnimatorControllerSceneDrop();});
document.addEventListener('pointerdown',event=>{if(quickCreate?.open&&!quickCreate.contains(event.target))quickCreate.open=false});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&quickCreate?.open)quickCreate.open=false});
document.getElementById('quickCreateObject')?.addEventListener('click',()=>createSceneItem('empty'));
window.addEventListener('keydown',e=>{if(!e.defaultPrevented&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&!isTypingTarget(document.activeElement)){e.preventDefault();duplicateSelected()}});

document.getElementById('menuOpenBlueprint')?.addEventListener('click',()=>{
 document.getElementById('openBlueprint')?.click();
 document.getElementById('menuOpenBlueprint')?.closest('details')?.removeAttribute('open');
});
document.getElementById('menuAddComponent')?.addEventListener('click',()=>{
 const inspector=document.getElementById('inspectorPanel');
 if(inspector){inspector.scrollIntoView({block:'nearest'});}
 openComponentBrowser();
 document.getElementById('menuAddComponent')?.closest('details')?.removeAttribute('open');
});
safeInit('initStudioMenus',()=>{initStudioMenus();});
safeInit('initPluginComponents+initCommunityManager',()=>{initPluginComponents();initCommunityManager();});
safeInit('initEditorAppearance',()=>{initEditorAppearance();});
safeInit('initEditorPalette',()=>{initEditorPalette();});
safeInit('initCursorSettings',()=>{initCursorSettings();});

// Focus layout: frequent actions live on the first row, advanced toolbar opens on demand.
const primaryActions=document.getElementById('studioPrimaryActions');
const secondaryToolbar=document.getElementById('studioSecondaryToolbar');
const toolbarToggle=document.getElementById('studioToolbarToggle');
if(primaryActions&&secondaryToolbar&&toolbarToggle){
 for(const id of ['warlikeToolLibrary','studioQuickCreate','openBlueprint','undo','redo','play']){
  const element=document.getElementById(id);
  if(element){
   if(element.parentElement?.classList.contains('toolbar-group')&&element.parentElement.children.length===1)element.parentElement.remove();
   primaryActions.append(element);
  }
 }
 const setExpanded=expanded=>{
  document.body.classList.toggle('warlike-toolbar-expanded',expanded);
  toolbarToggle.setAttribute('aria-expanded',String(expanded));
  toolbarToggle.textContent=expanded?'▴ Moins':'☷ Plus';
  try{localStorage.setItem('warlike.toolbar.expanded.v1',String(expanded))}catch{}
  window.dispatchEvent(new Event('resize'));
 };
 let expanded=false;
 try{expanded=localStorage.getItem('warlike.toolbar.expanded.v1')==='true'}catch{}
 setExpanded(expanded);
 toolbarToggle.addEventListener('click',()=>setExpanded(!document.body.classList.contains('warlike-toolbar-expanded')));
}

safeInit('initCSharpBridge',()=>{initCSharpBridge();});
safeInit('initScriptStudio',()=>{initScriptStudio();});

safeInit('initExternalAssetLibrary',()=>{initExternalAssetLibrary();});



safeInit('initGameFlowUi+initCinematicUi+initLinkOfferUi+initWeatherOverlay+initTimelineWindow',()=>{initGameFlowUi();initCinematicUi();initLinkOfferUi();initWeatherOverlay();initTimelineWindow(document.getElementById('timelineDockContent'));});
safeInit('initStudioPolish',()=>{initStudioPolish();});
// Bundled demo gallery retired: start in an editable clean scene.
safeInit('initAnnotationEditor',()=>{initAnnotationEditor();});
safeInit('initResponsiveEditor',()=>{initResponsiveEditor();});
for(const event of ['warlike:annotation-open','warlike:annotation-close'])document.addEventListener(event,()=>{state.keys.clear();state.keyPresses?.clear()});


safeInit('initSimpleHub',()=>{initSimpleHub();});
safeInit('initClipboardControls',()=>{initClipboardControls();});

safeInit('initDesktopInteractions',()=>{initDesktopInteractions();});




safeInit('initCreativeStudios+initSkeletalStudio',()=>{initCreativeStudios();initSkeletalStudio();});

document.addEventListener('warlike:script-log',event=>log(event.detail.message,event.detail.level));

safeInit('initReferenceWorkspace+initSceneViewToolbar+initPlacementTool',()=>{initReferenceWorkspace();initSceneViewToolbar();initPlacementTool();});

safeInit('initRuntimeProfilerUi',()=>{initRuntimeProfilerUi();});
