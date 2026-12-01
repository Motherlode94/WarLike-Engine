import './core/safe-storage.js'; // first: storage refused by the browser must not stop the game
import {initRuntimeProfilerUi} from './runtime/ui/profiler.js';
import {installEditorServices} from './core/editor-services.js';
import {drawOverlay2d} from './ui/scene-overlay-2d.js';
import {initSceneGizmo3d} from './core/gizmos-3d.js';
import {makeWindowResizable} from './ui/resizable-window.js';
import {initReferenceWorkspace} from './ui/reference-workspace.js';
import {initSceneViewToolbar} from './ui/scene-view-toolbar.js';
import {restoreLocalModels} from './core/local-asset-library.js';
import {initSkeletalStudio} from './ui/skeletal-studio.js';
import {initScriptStudio} from './ui/script-studio.js';
import {initLifeUi} from './ui/life-ui.js';
import {initCompanyUi} from './ui/company-ui.js';
import {initResponsiveEditor} from './ui/responsive-editor.js';
import {initAnnotationEditor} from './ui/annotation-editor.js';
import {initAdventureUi} from './ui/adventure-ui.js';
import {initSurvivalUi} from './ui/survival-ui.js';
import {initCreativeStudios} from './ui/creative-studios.js';
import {initCreativeRuntime} from './core/creative-runtime.js';
import {initLanPanel} from './ui/lan-panel.js';
import {initHeroForgeUi} from './ui/hero-forge-ui.js';
import {initDesktopInteractions} from './ui/desktop-interactions.js';
import {initClipboardControls} from './ui/clipboard-controls.js';
import {isTypingTarget} from './core/editor-clipboard.js';
import {initSimpleHub} from './ui/simple-hub.js';
import {openComponentBrowser} from './ui/component-browser.js';
import {initCinematicUi} from './runtime/ui/cinematic-ui.js';
import {initCharacterSelectUi} from './runtime/ui/character-select-ui.js';
import {initLinkOfferUi} from './runtime/ui/link-offer-ui.js';
import {initRtsHudUi} from './runtime/ui/rts-hud-ui.js';
import {initWeatherOverlay} from './runtime/ui/weather-overlay.js';
import {initGenreKitHud} from './runtime/ui/genre-kit-hud.js';
import {initTimelineWindow} from './ui/timeline-window.js';
import {initGameFlowUi} from './ui/game-flow-ui.js';
import {initStudioPolish} from './ui/studio-polish.js';
import {horrorAudio,horrorAmbiences,setHorrorAmbience,unlockHorrorAudio,playHorrorCue} from './core/horror-audio.js';
import {initExternalAssetLibrary} from './ui/external-asset-library.js';
import {installGameSoundsBrowser} from './ui/game-sound-browser.js';
import {hydrateLibraryModels} from './core/library-transfer.js';
import {registerLocalModel} from './assets/real-models-3d.js';
import {initVisualAssetPacks} from './ui/visual-asset-packs.js';
import {initCommunityManager} from './ui/community-manager.js';
import {initGodotSceneImport} from './ui/godot-scene-import.js';
import {initUnityPackageImport} from './ui/unitypackage-import.js';
import {horror,horrorEnabledForScene,horrorPlayerFor,defaultHorrorSettings} from './core/horror-survival.js';
import {gameProject} from './core/game-project.js';
import {renderQuality,loadRenderQuality,setRenderQuality,saveRenderQuality,applyHorrorAtmosphere} from './core/render-quality.js';
import {initBlueprintWorkspace} from './ui/blueprint-workspace.js?v=blueprint-game-builder-20261028';
import {initEditorAppearance} from './ui/editor-appearance.js?v=theme-sync-20261027';
import {initEditorPalette} from './ui/editor-palette.js?v=readable-custom-themes-20261028';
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
import {motion} from './core/player-controller.js';
import {bindModeInput} from './core/game-modes.js';
import {initializeRpgUi} from './core/rpg-systems.js';
import {initDocking} from './ui/docking.js';
import {initStudioMenus} from './ui/studio-menu.js';
import {bindGameInput,startGameSimulation} from './core/gameplay.js';
import {initWorkspace,log} from './ui/workspace.js';
import {catalog,urlFor} from './assets/catalog.js';
import {state,notify} from './core/state.js';
import {gaiaWorldToEntities} from './core/gaia-terrain-physics.js';
import {readGaiaWorldFile} from './core/gaia-world-import-preview.js';
import {gaiaWorldPreviewMesh,drawGaiaWorldPreview} from './core/gaia-world-preview-3d.js';
import {autoSave,recoverLocal,hasLocalSave,backupLocalSave,beginAutoSave,connectCloud} from './core/storage.js';
import {zoomAt,resetCamera} from './core/camera.js';
import {record,undo,redo,renderHistory} from './core/history.js';
import {addEntity,addPrefab,addLogicHotspot,addLight,addAudioEmitter,duplicateSelected,togglePlay,exportScene,importScene,loadAuthoredDemo} from './core/scene.js';
import {sceneCreateItems,createSceneItem} from './core/editor-create-catalog.js';
import {initTilemapEditor2d} from './ui/tilemap-editor-2d.js';
import {mountProjectCreateBrowser} from './ui/project-create-browser.js';
import {installAnimatorControllerSceneDrop} from './ui/project-animator-assets.js';
import {renderUI} from './ui/inspector.js';
import {attachInput} from './core/input.js';
import {startRenderer} from './core/renderer.js';
import {createGameUiOverlay} from './core/ui-game-overlay.js';
import {emitSequenceSignal} from './core/logic-sequences.js';
import {createUnityMediaRuntime} from './core/unity-media-events.js';
installEditorServices({record,renderHistory,drawOverlay2d,initSceneGizmo3d,makeWindowResizable});
const $=s=>document.querySelector(s),canvas=$('#canvas'),host=$('#viewport');
// One gameplay overlay serves both 2D Canvas and 3D WebGL views.
const gameUiOverlay=createGameUiOverlay(host,{onSignal:signal=>emitSequenceSignal(signal)});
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
const horrorToggle=document.getElementById('horrorSurvivalToggle');
if(horrorToggle){
 const horrorPlayer=()=>horrorPlayerFor(state.entities);
 const syncHorrorToggle=()=>{horrorToggle.checked=state.playing?horror.enabled:horrorEnabledForScene(state.entities,{genre:gameProject.genre});horrorToggle.disabled=state.playing||!horrorPlayer()};
 horrorToggle.addEventListener('change',()=>{const player=horrorPlayer();if(!player||state.playing)return;player.horrorSettings??=defaultHorrorSettings();player.horrorSettings.enabled=horrorToggle.checked;record('Survival Horror : activation du joueur');notify()});
 document.addEventListener('warlike:change',syncHorrorToggle);syncHorrorToggle();
}
const enableLight=document.getElementById('render2dLight');
if(enableLight){enableLight.checked=renderQuality.lighting2d;enableLight.addEventListener('change',()=>{setRenderQuality({lighting2d:enableLight.checked});saveRenderQuality()})}
if(!globalThis.__WARLIKE_BUILD__)try{await restoreLocalModels()}catch(error){log('Bibliothèque locale : '+error.message,'warn')}
initUnityPackageImport();
initGodotSceneImport();
initVisualAssetPacks();
const importedLibraryModels=globalThis.__WARLIKE_BUILD__?{loaded:0,errors:[]}:await hydrateLibraryModels(registerLocalModel);
if(importedLibraryModels.errors.length)console.warn('[WarLike Library] Importation partielle :',importedLibraryModels.errors);
initHub();
// WARLIKE ONE : la scène du jeu, ouverte en un clic (bouton du Hub ou lien ?open=warlike-one depuis le jeu).
function openWarlikeOne(){
 if(state.playing)return;
 // One WARLIKE ONE project, reused: same entry as Fichier ▸ Ouvrir WARLIKE ONE (never a second copy).
 import('./ui/warlike-one-demo.js').then(m=>{
  m.openWarlikeOne({preview:false});
  // Cadre la vue 3D sur le joueur (point d'arrivée de l'entraînement), sinon la caméra regarde le vide.
  const player=state.entities.find(o=>o.playable3d);if(player)state.selected=[player.id];notify();
  for(const wait of [300,1200])setTimeout(()=>document.getElementById('view3dFocus')?.click(),wait);
 }).catch(error=>{const m=document.querySelector('#hubMessage');if(m)m.textContent='WARLIKE ONE : '+error.message});
}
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
function audioFrame(timestamp){
 requestAnimationFrame(audioFrame);
 if(wasPlaying&&!state.playing)stopSources();
 wasPlaying=state.playing;
 updateAudioSources(timestamp/1000);
 gameUiOverlay.update(state.entities,{playing:state.playing,width:host.clientWidth,height:host.clientHeight});
 unityMedia.update(state.entities,{playing:state.playing});
 if(timestamp-lastClock>300){clockText();lastClock=timestamp}
}
requestAnimationFrame(audioFrame);

$('#undo').onclick=undo;
$('#redo').onclick=redo;
$('#play').onclick=()=>{try{togglePlay()}catch(error){console.error('[WarLike Play]',error);const message='Play impossible : '+(error?.message||String(error));log(message);window.alert(message)}};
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
initializeRpgUi();
bindModeInput();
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
startRenderer(canvas,host);
startGameSimulation();
const viewport3d=init3d($('#canvas3d'),host,{toggle:$('#view3dToggle'),focus:$('#view3dFocus'),status:$('#view3dStatus')});

const sceneTab=$('#sceneTab'),gameTab=$('#gameTab');
function syncTabs(){sceneTab.classList.toggle('active',!state.playing);gameTab.classList.toggle('active',state.playing);$('#gameHint').hidden=!state.playing;$('#gameHint').textContent=(state.demoGuide|| (state.entities.some(o=>o.enabled!==false&&(o.simStock||o.simMachine))&&!state.entities.some(o=>o.enabled!==false&&(o.playable3d||o.type==='player'||o.controller2d||o.controller3d))?'Simulation • Le panneau à droite arrête, répare et améliore les machines • Objectif et stocks en haut':state.entities.some(o=>o.enabled!==false&&o.rtsHeadquarters&&o.rtsHeadquarters.enabled!==false)&&!state.entities.some(o=>o.enabled!==false&&(o.playable3d||o.type==='player'||o.controller2d||o.controller3d))?'RTS • Clic : sélectionner • Clic droit : ordre • Flèches ou ZQSD, bords de l’écran : caméra • Molette : zoom • Clic sur la minicarte : y aller':workspace.mode==='3d'?(state.entities.some(o=>o.enabled!==false&&(o.fpsWeapon&&o.fpsWeapon.enabled!==false||o.fpsLoadout&&o.fpsLoadout.enabled!==false))?'FPS • Clic dans la vue : capturer la souris • ZQSD/WASD : avancer • Clic gauche ou F : tirer • Clic droit : viser • R : recharger • 1–9 ou molette : changer d’arme • G : grenade':'3D Play • ZQSD/WASD : avancer • Maj : courir • Souris droite : orienter caméra • Molette : zoom'):'2D Play • ZQSD/WASD : marcher • E : interagir/véhicule • F : tirer'));$('#status').textContent=(workspace.mode==='3d'?'3D':'2D')+' • '+(state.playing?'Play':'Édition');$('#workspace2d').disabled=state.playing||!!hub.projectId&&hub.type!=='2d';$('#workspace3d').disabled=state.playing||!!hub.projectId&&hub.type!=='3d'}
sceneTab.onclick=()=>{if(state.playing)$('#play').click();syncTabs()};
gameTab.onclick=()=>{if(!state.playing)$('#play').click();syncTabs()};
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
initDocking();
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
 else if(!created&&['cube','sphere','capsule','cylinder','cone','plane','quad','ramp'].includes(kind))window.alert('Active la vue 3D avant de créer cette primitive.');
 else if(!created&&kind.startsWith('platformer-'))window.alert('L’extension Action-Plateforme fonctionne en 2D : ouvre un projet 2D ou active la vue 2D.');
 else if(!created&&kind.startsWith('royale-'))window.alert('L’extension Battle Royale fonctionne en 3D : ouvre un projet 3D ou active la vue 3D.');
 else if(!created&&kind==='showcase-3d')window.alert('La vitrine 3D se crée dans un projet 3D (ou vue 3D active).');
 else if(!created&&kind==='showcase-2d')window.alert('La vitrine 2D se crée dans un projet 2D (ou vue 2D active).');
 else if(!created&&kind.startsWith('fps-'))window.alert('L’extension FPS fonctionne en 3D : ouvre un projet 3D ou active la vue 3D.');
 else if(!created&&['camera-2d','player-2d','sprite-2d','platform-2d','trigger-2d','physics-2d'].includes(kind))window.alert('Active la vue 2D avant de créer cet objet.');
 if(created)quickCreate.open=false;
});
mountProjectCreateBrowser();
installAnimatorControllerSceneDrop();
document.addEventListener('pointerdown',event=>{if(quickCreate?.open&&!quickCreate.contains(event.target))quickCreate.open=false});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&quickCreate?.open)quickCreate.open=false});
document.getElementById('quickCreateObject')?.addEventListener('click',()=>addEntity('object'));
document.getElementById('quickCreateCharacter')?.addEventListener('click',()=>addEntity('character'));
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
initStudioMenus();
initCommunityManager();
initEditorAppearance();
initEditorPalette();
initCursorSettings();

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

initCSharpBridge();
initScriptStudio();

initExternalAssetLibrary();

// Horror Audio Settings use the existing editor and browser audio policy.
const horrorPanel=document.getElementById('projectContent');
if(horrorPanel&&!document.getElementById('warlikeHorrorAudioSettings')){
 const panel=document.createElement('details');panel.id='warlikeHorrorAudioSettings';
 const title=document.createElement('summary');title.textContent='🔊 Horror Audio · Ambiance et poursuite';
 const body=document.createElement('div');body.style.cssText='display:grid;gap:8px;padding:10px';
 const enabled=document.createElement('label'),enable=document.createElement('input');enable.type='checkbox';enable.checked=horrorAudio.enabled;enabled.append(enable,document.createTextNode(' Activer sons Horror'));enable.onchange=()=>{horrorAudio.enabled=enable.checked};
 const volume=document.createElement('input');volume.type='range';volume.min='0';volume.max='1';volume.step='.05';volume.value=String(horrorAudio.volume);volume.setAttribute('aria-label','Volume des sons Horror');volume.oninput=()=>{horrorAudio.volume=Number(volume.value)};
 const test=document.createElement('button');test.type='button';test.textContent='▶ Écouter un son Horror';test.onclick=()=>{unlockHorrorAudio();playHorrorCue('alert')};
 const ambienceLabel=document.createElement('label');ambienceLabel.textContent='Ambiance de la scène';
 const ambienceSelect=document.createElement('select');ambienceSelect.setAttribute('aria-label','Ambiance Horror');
 for(const [key,name] of Object.entries(horrorAmbiences)){const option=document.createElement('option');option.value=key;option.textContent=name;ambienceSelect.append(option)}
 ambienceSelect.value=horrorAudio.environment;
 ambienceSelect.onchange=()=>{setHorrorAmbience(ambienceSelect.value);try{localStorage.setItem('warlike.horror.ambience.v1',ambienceSelect.value)}catch{}};
 ambienceLabel.append(ambienceSelect);
 const detailsLabel=document.createElement('label'),detailsToggle=document.createElement('input');detailsToggle.type='checkbox';detailsToggle.checked=horrorAudio.details;detailsToggle.onchange=()=>{horrorAudio.details=detailsToggle.checked};detailsLabel.append(detailsToggle,document.createTextNode(' Bruits environnementaux'));
 const heartLabel=document.createElement('label'),heartToggle=document.createElement('input');heartToggle.type='checkbox';heartToggle.checked=horrorAudio.heartbeat;heartToggle.onchange=()=>{horrorAudio.heartbeat=heartToggle.checked};heartLabel.append(heartToggle,document.createTextNode(' Battements de coeur selon la peur'));
 body.append(ambienceLabel,detailsLabel,heartLabel);
 try{setHorrorAmbience(localStorage.getItem('warlike.horror.ambience.v1')||'abandoned')}catch{}
 ambienceSelect.value=horrorAudio.environment;
 body.append(enabled,document.createTextNode('Volume Horror'),volume,test);panel.append(title,body);horrorPanel.append(panel);
}
document.getElementById('play')?.addEventListener('click',()=>{unlockHorrorAudio()},{capture:true});


initGameFlowUi();initCinematicUi();initCharacterSelectUi();initLinkOfferUi();initRtsHudUi();initWeatherOverlay();initGenreKitHud();initTimelineWindow(document.getElementById('timelineDockContent'));
initStudioPolish();
// Bundled demo gallery retired: start in an editable clean scene.
initAnnotationEditor();
initResponsiveEditor();
for(const event of ['warlike:annotation-open','warlike:annotation-close'])document.addEventListener(event,()=>{state.keys.clear();state.keyPresses?.clear()});


initSimpleHub();
// Bouton WARLIKE ONE dans la barre du Hub, à côté de « Nouveau projet ».
// Lien Engine → jeu : « Jouer dans WARLIKE ONE » ouvre le jeu et lui envoie la scène telle qu'elle est dans l'éditeur,
// sans exporter de fichier (le jeu répond « prêt », l'Engine envoie la scène par postMessage).
const WARLIKE_ONE='https://warlike-one.pages.dev/';
const isWarlikeOneScene=()=>state.entities.some(o=>(o.tags||[]).some(t=>String(t).startsWith('warlike-one-')));
async function playInWarlikeOne(){
 // La fenêtre s'ouvre tout de suite (geste de l'utilisateur) ; la scène part dès que le jeu dit « prêt » et qu'elle est préparée.
 const game=window.open(WARLIKE_ONE+'?engine=live','warlike-one');if(!game){alert('Autorise les fenêtres pop-up pour ouvrir WARLIKE ONE.');return}
 const origin=new URL(WARLIKE_ONE).origin;let ready=false,scene=null,definition=null;
 const send=()=>{if(ready&&scene){game.postMessage({type:'warlike-one:scene',scene,game:definition},origin);removeEventListener('message',onReady)}};
 const onReady=event=>{if(event.origin===origin&&event.source===game&&event.data?.type==='warlike-one:ready'){ready=true;send()}};
 addEventListener('message',onReady);setTimeout(()=>removeEventListener('message',onReady),60000);
 const {model3dById}=await import('./assets/real-models-3d.js');const models={};
 for(const e of state.entities)for(const id of [e.model3dId,e.assetId]){const a=id&&model3dById(id);if(a?.url?.startsWith('./assets/free/'))models[id]=a.url.slice(14).replace(/\.glb$/,'')}
 // WARLIKE ONE runs the Engine runtime (play.html): it receives the same game
 // definition as « Tester » and the Web export, built from the scene as it is now.
 try{const {prepareGameDefinition}=await import('./core/game-build.js'),{gameProject}=await import('./core/game-project.js');definition=prepareGameDefinition({entities:state.entities,camera:state.camera,mode:workspace.mode,project:gameProject})}
 catch(error){game.close();throw Error('scène non jouable · '+error.message)}
 scene={version:5,title:'WARLIKE ONE',source:'WarLike Engine (éditeur)',entities:structuredClone(state.entities),models};send();
}
if(!globalThis.__WARLIKE_BUILD__){const play=document.querySelector('#play');if(play){const b=document.createElement('button');b.id='playWarlikeOne';b.type='button';b.textContent='◈ Jouer dans WARLIKE ONE';b.title='Ouvre le jeu WARLIKE ONE avec la scène telle qu’elle est dans l’éditeur';b.className=play.className;b.hidden=true;b.onclick=()=>playInWarlikeOne().catch(e=>alert('WARLIKE ONE : '+e.message));
 // La barre d'outils est reconstruite par d'autres panneaux : le bouton se replace à côté de « Tester » si besoin.
 const sync=()=>{const p=document.querySelector('#play');if(p&&!b.isConnected)p.after(b);b.hidden=!(workspace.mode==='3d'&&isWarlikeOneScene())};document.addEventListener('warlike:change',sync);document.addEventListener('warlike:project',sync);setInterval(sync,2000);sync()}}
if(!globalThis.__WARLIKE_BUILD__){const anchor=document.querySelector('#hubNewProject')||document.querySelector('#hubCreate');if(anchor){const b=document.createElement('button');b.id='hubWarlikeOne';b.type='button';b.className=anchor.className;b.textContent='◈ WARLIKE ONE';b.title='Ouvrir la scène du jeu WARLIKE ONE : ce que tu modifies ici apparaît dans le jeu';b.onclick=openWarlikeOne;anchor.before(b)}
 if(new URLSearchParams(location.search).get('open')==='warlike-one')openWarlikeOne()}

initClipboardControls();

initDesktopInteractions();

initHeroForgeUi();initCompanyUi();initLifeUi();

initLanPanel();

initCreativeStudios();initSkeletalStudio();initCreativeRuntime();initSurvivalUi();initAdventureUi();

document.addEventListener('warlike:script-log',event=>log(event.detail.message,event.detail.level));

initReferenceWorkspace();initSceneViewToolbar();

initRuntimeProfilerUi();
