import {syncNoCameraCover} from './game-camera-source.js';
import {beginVisibilityFrame,markRendered} from './render-visibility.js';
import {hasObjectSprite2d} from './object-visual.js';
import {editorViewActive,scenePlayView} from './play-view.js';
import {detachedGameViewActive,drawBothViews,withCamera2d,withPreviewCamera2d,gameViewGizmos,gameViewCamera} from './game-view-detached.js';
import {gamePreviewActive} from './play-view.js';
import {spritePivot2d} from './sprite-pivot-2d.js';
import {gameProject} from './game-project.js';
import {lights2dActive,lightSegments2d,lightLayerOf2d} from './light-2d.js';
import {applySpriteSockets2d} from './sprite-sockets-2d.js';
// Light 2D: the world is drawn on its own layer, lit by the light map, then put on the screen (light-2d.js).
const lightLayers2d={};
function lightLayer2d(name,canvas){let c=lightLayers2d[name];if(!c){const el=document.createElement('canvas');c=lightLayers2d[name]=el.getContext('2d')}if(c.canvas.width!==canvas.width||c.canvas.height!==canvas.height){c.canvas.width=canvas.width;c.canvas.height=canvas.height}return c}
// Rapier 2D turns colliders with the sprite about its pivot; the native solver keeps them axis-aligned.
function turnCollider2d(ctx,o){if(gameProject.physics2d!=='rapier'||!Number(o.rotation))return;const p=spritePivot2d(o);ctx.translate(p.x,p.y);ctx.rotate(Number(o.rotation)*Math.PI/180);ctx.translate(-p.x,-p.y)}
import {editedCollider,drawColliderHandles} from './collider-editor-2d.js';
import {editorPacer,editorPacing,invalidateEditorView} from './frame-pacing.js';import {hasAnimationEditorPreviews} from './animation-clips.js';
import {editorHiddenIds,editorHiddenInactiveIds,effectEntitiesForView,effectOwnerVisible} from './active-hierarchy.js';
import {spriteFlipX2d} from './animator-graph.js';
import {findPlayerActor} from './player-actor.js';
import {runtimeProfiler,profileStart} from './runtime-profiler.js';
import {editorServices} from './editor-services.js';
import {drawPhysicsOverlay2d} from './physics-overlay-2d.js';
import {hasCollider2dComponent} from './unity-physics-2d.js';
import {drawWater2d} from './stylized-water.js';
import {renderTilemap2d,tileSizeFor} from './tilemap-2d.js';import {prepareIsoHeights2d,isoRevealers2d,isoOccludes2d} from './iso-heights-2d.js';import {look2d,drawParallax2d} from './gaia-2d-look.js';import {drawEffectRenderers2d,drawStrips2d} from './effect-renderers.js';import {markerStrips} from './ground-markers.js';import {ghostObjects} from './ghost-preview.js';import {drawTextMeshes2d} from './text-mesh.js';import {drawTextPro2d,textProRenderer} from './text-pro-render.js';import {sortRenderers2d,applySpriteMask2d,ySortDepth2d} from './sprite-2d-unity.js';import {sceneIsIsometric2d,drawIsoSelection2d} from './isometric-2d.js';import {drawVideoPlayers2d} from './video-frames.js';import {drawCameraBackground2d,cameraView2d,activeSceneCamera2d,applyCameraOutput2d,cameraLayout2d,cameraOutput2d,ySortActive2d} from './scene-camera-2d.js';
import {drawSpriteSheet2d,spriteTint2d,tintedSpriteImage2d,multiplySpriteColor2d} from './sprite-animation-2d.js';
import {isLanGuest} from './lan-state.js';
import {drawFx2d,tickFxRuntime,fxRuntime} from './fx-runtime.js';
import {solidCollider2d,actor2d} from './physics-2d.js';
import {gameIsRunning,gameSession} from './game-session.js';
import {drawLighting2d} from './render-quality.js';
import {lighting} from './lighting.js';import {syncSkyClock} from './atmosphere.js';
import {atmosphere2dFrame,drawDaylight2d,drawSky2d,drawAtmosphere2d} from './atmosphere-2d.js';
import {postLayersContext2d,hidePostLayers2d} from './post-2d-layers.js';
import {atmosphereHoldOpen2d,holdAtmosphere2d,canvasYoung2d} from './atmosphere-hold.js';
import {workspace} from './workspaces.js';
import {buildingPreviewState} from '../assets/buildings.js';
import {drawHumanoid,isPuppet} from '../assets/humanoid-rigs.js';
import {drawAnimatedAsset,drawEffect} from '../assets/animation-vfx.js';
import {drawGame} from './play-2d.js';
import {toolsState} from './view-options.js';
import {getAsset,imageFor,spriteFrameFor,spritesLoading} from '../assets/catalog.js';
import {state} from './state.js';
import {worldCanvasRasters} from './ui-world-raster.js';
import {worldCanvasCenter2d} from './ui-world-canvas.js';
/** @param {CanvasRenderingContext2D} ctx @param {{canvas:any,raster:any,size:number[]}} w */
function drawWorldCanvas2d(ctx,{canvas,raster,size}){const k=(Number(canvas.uiCanvas?.worldScale)||.01)*64,c=worldCanvasCenter2d(canvas);ctx.save();ctx.translate(c.x,c.y);ctx.rotate((Number(canvas.rotation)||0)*Math.PI/180);ctx.drawImage(raster.canvas,-size[0]*k/2,-size[1]*k/2,size[0]*k,size[1]*k);ctx.restore()}
import clamp from '../../src/math/clamp.js';
const skins={};for(const name of ['scout','soldier']){const img=new Image();img.onload=invalidateEditorView;img.src='./assets/characters/'+name+'.svg';skins[name]=img}
const importedSprites=new Map();
function resolveImportedSprite(source){
 if(!source||!source.startsWith('data:image/png;base64,'))return null;
 if(!importedSprites.has(source)){const img=new Image();img.onload=invalidateEditorView;img.src=source;importedSprites.set(source,img);
 if(importedSprites.size>120)importedSprites.delete(importedSprites.keys().next().value)}
 return importedSprites.get(source);
}
export function startRenderer(canvas,host){const screen=canvas.getContext('2d');let ctx=screen;function resize(){const d=Math.min(2,window.devicePixelRatio||1),width=Math.max(1,Math.round(host.clientWidth*d)),height=Math.max(1,Math.round(host.clientHeight*d));if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}ctx.setTransform(d,0,0,d,0,0)}new ResizeObserver(resize).observe(host);resize();let last=performance.now(),backgroundElapsed=0,backgroundWasPlaying=false;function loop(now){ctx=screen;if(document.hidden||workspace.mode!=='2d'||globalThis.__WARLIKE_EDITOR_SUSPENDED__){if(workspace.mode!=='2d')hidePostLayers2d(canvas);last=now;requestAnimationFrame(loop);return}
// The layers of the post-processing (post-2d-layers.js) only belong to a game: running, or built (its menu included).
const built=globalThis.__WARLIKE_BUILD__===true,live=state.playing||built,young=canvasYoung2d(built,now);if(!live)hidePostLayers2d(canvas);
// Editor overlays (grid, selection, gizmos): outside Play, or in the Scene view during Play.
let editorOverlay2d=!built&&editorViewActive();
// Editor at rest: draw only on demand (never in Play nor in a built game).
if(editorPacing.enabled&&!state.playing&&!globalThis.__WARLIKE_BUILD__&&!editorPacer.shouldRender(now,{view:'2d',focused:document.hasFocus?.()!==false,animating:hasAnimationEditorPreviews()||state.entities.some(o=>o.fxEmitter?.preview||o.particleSystem?.preview||o.animationPreview||o.videoPlayer)})){requestAnimationFrame(loop);return}const finishProfile=runtimeProfiler.frame(now,{mode:'2d',phase:state.playing?gameSession.phase:'editor',entities:state.entities.length}),endRenderProfile=profileStart('render2d');const dt=Math.min((now-last)/1000,.05);last=now;if(!state.playing){const hidden=editorHiddenIds(state.entities);tickFxRuntime(state.entities.filter(o=>!hidden.has(o.id)&&(o.fxEmitter?.preview||o.particleSystem?.preview)),dt,'2d')}const w=host.clientWidth,h=host.clientHeight;
// One image of the view. With the detached Game view (game-view-detached.js) it is drawn twice: through
// the game camera (copied into the Game window), then through the editor camera (this canvas).
let firstPass=true;const drawPass2d=()=>{ctx=screen;beginVisibilityFrame(now);editorOverlay2d=!built&&(editorViewActive()||gameViewGizmos());const c=state.camera;
const sceneVisibility=!built&&editorViewActive(),inactiveHidden=sceneVisibility?editorHiddenIds(state.entities):editorHiddenInactiveIds(state.entities);
const effectEntities=effectEntitiesForView(state.entities,inactiveHidden),particleVisible=p=>effectOwnerVisible(p,inactiveHidden);
// Sky, Weather, Volume: null in a scene that has none of them, and then nothing below changes.
if(!state.playing)syncSkyClock(state.entities,lighting,false);const air=atmosphereHoldOpen2d()&&holdAtmosphere2d(built,spritesLoading())?null:atmosphere2dFrame(effectEntities,{x:(w/2-c.x)/c.zoom,y:(h/2-c.y)/c.zoom,zoom:c.zoom,originY:c.y},lighting.hour,{playing:state.playing});
if(firstPass){if(live&&!backgroundWasPlaying)backgroundElapsed=0;if(live)backgroundElapsed+=dt;else backgroundElapsed=0;backgroundWasPlaying=live;}firstPass=false;
// Resolve animated attachments before any light segment, including the background.
applySpriteSockets2d(state.entities,now/1000,state.playing);
ctx.clearRect(0,0,w,h);
// Light 2D (LIGHT.2D.01): each renderer is drawn in its light layer; the lights that target it multiply it.
const lit2d=lights2dActive(effectEntities)&&!(!state.playing&&toolsState.lighting2d===false),light2dLayers=lit2d?lightSegments2d({entities:effectEntities,screen,layer:()=>lightLayer2d('world',canvas),light:()=>lightLayer2d('light',canvas),scratch:()=>lightLayer2d('scratch',canvas),view:{x:c.x,y:c.y,zoom:c.zoom,scale:screen.getTransform().a||1,width:canvas.width,height:canvas.height}}):null;
const lightLayer=name=>{if(light2dLayers)ctx=light2dLayers.use(name);return ctx};const finishLight2d=()=>{if(light2dLayers){light2dLayers.flush();ctx=screen}};
lightLayer('background');if(live)drawCameraBackground2d(ctx,activeSceneCamera2d(state.entities),w,h,{resolveImage:resolveImportedSprite,view:c,elapsed:backgroundElapsed});{
// Gaia 2D side view: mountains in parallax behind the scene, under the tilemap that asks for them.
const world=effectEntities.find(o=>o.tilemap2d&&o.enabled!==false&&o.visible!==false&&look2d(o.tilemap2d.look2d)?.view==='side'&&look2d(o.tilemap2d.look2d).parallax);
if(world){const map=world.tilemap2d,size=tileSizeFor(map),row=Number.isFinite(map.world2d?.groundRow)?map.world2d.groundRow:map.rows*.5,ground=(Number(world.y)||0)+row*size;drawParallax2d(ctx,{camera:c,w,h,seed:look2d(map.look2d).seed,horizon:ground*c.zoom+c.y})}}finishLight2d();ctx.save();ctx.translate(c.x,c.y);ctx.scale(c.zoom,c.zoom);const left=-c.x/c.zoom,right=(w-c.x)/c.zoom,top=-c.y/c.zoom,bottom=(h-c.y)/c.zoom;ctx.lineWidth=1/c.zoom;const step=32,major=step*5,gridLine=(x1,y1,x2,y2,v)=>{ctx.strokeStyle=Math.abs(v)<1e-6?'#4a5d75':Math.abs(v%major)<1e-6?'#2f3f53':'#232f3e';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()};for(let x=Math.floor(left/step)*step;editorOverlay2d&&toolsState.grid&&x<=right;x+=step)gridLine(x,top,x,bottom,x);for(let y=Math.floor(top/step)*step;editorOverlay2d&&toolsState.grid&&y<=bottom;y+=step)gridLine(left,y,right,y,y);const worldUi2d=new Map(worldCanvasRasters(state.entities,{editor:sceneVisibility}).map(w=>[w.canvas.id,w]));
// Passes drawn after the sorted renderers (videos, effect renderers, Text Mesh): each object in its own light layer.
const shown2d=inactiveHidden?.size?state.entities.filter(o=>!inactiveHidden.has(o.id)):state.entities;const byLightLayer2d=draw=>{if(!light2dLayers){draw(ctx,shown2d);return}const groups=new Map();for(const o of shown2d){const l=lightLayerOf2d(o,{hud:worldUi2d.has(o.id)});if(!groups.has(l))groups.set(l,[]);groups.get(l).push(o)}for(const [l,list] of groups){lightLayer(l);draw(ctx,list)}};const ySort2d=ySortActive2d(state.entities),isoProps=ySort2d&&sceneIsIsometric2d(state.entities)?[]:null;let isoSorted=false;prepareIsoHeights2d(state.entities);
// Isometric maps: their blocks and plants are drawn in depth order with the objects (foot = bottom of the object).
const revealers=isoProps?isoRevealers2d(state.entities,{selected:editorOverlay2d?state.selected:[]}):[];const flushIsoProps=depth=>{if(!isoProps?.length)return;if(!isoSorted){isoProps.sort((a,b)=>a.y-b.y||a.x-b.x);isoSorted=true}while(isoProps.length&&isoProps[0].y<=depth){const p=isoProps.shift();lightLayer('props');if(p.fade&&isoOccludes2d(p,revealers)){ctx.save();ctx.globalAlpha*=p.fade;p.draw(ctx);ctx.restore()}else p.draw(ctx)}};
// FP.02 ghosts are drawn among the sprites (same sort), never added to the scene.
editorServices.syncFootprintGizmos(state.entities,state.selected,'2d',editorViewActive());
const ghosts2d=ghostObjects(effectEntities,'2d'),drawn2d=ghosts2d.length?[...state.entities,...ghosts2d]:state.entities;
for(const o of sortRenderers2d(drawn2d,{ySort:ySort2d})){if(inactiveHidden?.has(o.id))continue;if(isoProps&&!o.tilemap2d&&o.visible!==false)flushIsoProps(ySortDepth2d(o));if(state.playing&&o.spriteMask&&o.spriteMask.enabled!==false)continue;lightLayer(lightLayerOf2d(o,{hud:worldUi2d.has(o.id)}));
  // World Space Canvas: its image is drawn here, sorted with the sprites (the overlay above it only takes the clicks).
  if(worldUi2d.has(o.id)){drawWorldCanvas2d(ctx,worldUi2d.get(o.id));continue}
 if(o.tilemap2d){if(o.visible!==false&&o.enabled!==false){renderTilemap2d(ctx,o,{editor:!state.playing,view:{left,top,right,bottom},time:now/1000,props:isoProps});isoSorted=false}continue;}
  // Camera2D is a scene tool: show its marker in Editor, not in the game output.
  if(o.camera2d){
   if(editorOverlay2d&&toolsState.gizmos!==false){
    // Unity-style camera bounds: the exact rectangle Play renders, from the same cameraView2d().
    const viewport={width:w,height:h,pixelRatio:Math.min(2,window.devicePixelRatio||1)},view=cameraView2d(o,state.entities,viewport,0,{snap:true}),layout=cameraLayout2d(o,viewport);
    // Bounds = the cropped rectangle Play shows (Pixel Perfect crop frame included).
    if(view&&layout){ctx.save();const active=activeSceneCamera2d(state.entities)===o,r=layout.rect;ctx.strokeStyle=active?'#e6ecf2cc':'#9fb0c288';ctx.lineWidth=(active?1.5:1)/c.zoom;if(!active)ctx.setLineDash([6/c.zoom,4/c.zoom]);ctx.strokeRect((r.x-view.x)/view.zoom,(r.y-view.y)/view.zoom,r.width/view.zoom,r.height/view.zoom);ctx.restore()}
    const cx=o.x+o.w/2,cy=o.y+o.h/2;
    ctx.save();ctx.translate(cx,cy);ctx.lineWidth=2/c.zoom;
    ctx.strokeStyle=state.selected.includes(o.id)?'#70e5d0':'#87cbec';
    ctx.fillStyle='#1b344c';ctx.fillRect(-15,-10,30,20);
    ctx.strokeRect(-15,-10,30,20);ctx.beginPath();ctx.moveTo(15,-6);ctx.lineTo(23,-11);
    ctx.lineTo(23,11);ctx.lineTo(15,6);ctx.closePath();ctx.stroke();
    ctx.font=(11/c.zoom)+'px system-ui';ctx.fillStyle='#e2f4fd';ctx.fillText(o.name,28,-6);
    ctx.restore();
   }continue;
  }
  // Invisible GameObjects are transform-only in Scene too; editor gizmos are drawn separately.
  if(o.visible===false||!hasObjectSprite2d(o))continue;
  if(state.playing&&o.spriteRenderer2d?.enabled===false)continue;if(state.playing&&(o.enabled===false||(o.audioEnabled||o.lightType)&&!o.assetId||o.visible===false||o.sequenceEnabled===false||o._hiddenInVehicle||o._hiddenInHouse||o._modeEliminated))continue;
  // Drawn and inside this camera's view (margin for rotation and pivot): what Animator.cullingMode reads.
  {const x=Number(o.x)||0,y=Number(o.y)||0,ow=Number(o.w)||32,oh=Number(o.h)||32,m=Math.max(ow,oh);if(!o._ghost&&x-m<right&&x+ow+m>left&&y-m<bottom&&y+oh+m>top)markRendered(o)}
  ctx.save();applySpriteMask2d(ctx,o,state.entities,{left,top,right,bottom});if(o._isoLift2d)ctx.translate(0,-o._isoLift2d);if(o._survivalPreview)ctx.globalAlpha=.55;if(o._ghost){ctx.globalAlpha*=o._ghost.opacity;
  // FP.02: a glow of the ghost's colour around its silhouette (holograms of strategy and building games), so it reads
  // on any ground — a green ghost on grass included. Canvas shadows follow the drawn pixels of any sprite.
  const t=o._ghost.tint;if(t){ctx.shadowColor='rgb('+t.map(v=>Math.round(v*255)).join(',')+')';ctx.shadowBlur=7}}
  if(o.spriteRenderer2d)ctx.globalAlpha*=clamp(Number(o.spriteRenderer2d.opacity ?? 1),0,1);const pivot=spritePivot2d(o);ctx.translate(pivot.x,pivot.y);if(!isPuppet(o.assetId)&&!(state.playing&&(o.type==='character'||o.type==='player'||getAsset(o.assetId)?.kind==='actor')))ctx.rotate((o.rotation||0)*Math.PI/180);ctx.translate(-pivot.x,-pivot.y);ctx.save();if(spriteFlipX2d(o)){ctx.translate(2*o.x+o.w,0);ctx.scale(-1,1)}if(o.flipY===true){ctx.translate(0,2*o.y+o.h);ctx.scale(1,-1)}if(o.water2d?.enabled){drawWater2d(ctx,o,now/1000)}else if(o.spriteDataUrl){const imported=resolveImportedSprite(o.spriteDataUrl);if(imported?.complete&&imported.naturalWidth){ctx.imageSmoothingEnabled=false;if(!drawSpriteSheet2d(ctx,imported,o,now/1000,state.playing&&o._ghost?.pose!=='rest'))ctx.drawImage(tintedSpriteImage2d(imported,spriteTint2d(o),o.spriteRenderer2d?.materialMask),o.x,o.y,o.w,o.h)}else{ctx.fillStyle=multiplySpriteColor2d(o.color,spriteTint2d(o));ctx.fillRect(o.x,o.y,o.w,o.h)}}else if(o.type==='prefab'&&getAsset(o.assetId)){const asset=getAsset(o.assetId),img=imageFor(o.assetId);if(asset.sourceType==='png'){const frame=spriteFrameFor(o.assetId,o.animation,now,state.playing&&(o.animationAuto!==false||o.animatorGraph||o.animationStudio||o.animationRig)||o.animationPreview);if(frame?.complete&&frame.naturalWidth){ctx.imageSmoothingEnabled=!asset.pixelArt;if(o.tileSize>0){const size=Math.max(16,o.tileSize);ctx.save();ctx.beginPath();ctx.rect(o.x,o.y,o.w,o.h);ctx.clip();for(let y=o.y;y<o.y+o.h;y+=size)for(let x=o.x;x<o.x+o.w;x+=size)ctx.drawImage(tintedSpriteImage2d(frame,spriteTint2d(o)),x,y,size,size);ctx.restore()}else ctx.drawImage(tintedSpriteImage2d(frame,spriteTint2d(o)),o.x,o.y,o.w,o.h)}}else if(isPuppet(o.assetId)){drawHumanoid(ctx,state.playing?{...o,rotation:0}:o,now,state.playing&&o.animationAuto!==false)}else if(asset.kind==='effect'){drawEffect(ctx,o.assetId,o.x,o.y,o.w,o.h,now/1000,o.animationSpeed||1)}else if(img?.complete&&img.naturalWidth){const walking=state.playing&&o===findPlayerActor(state.entities,{mode:'2d'})&&asset.kind==='actor'&&(state.keys.has('arrowright')||state.keys.has('arrowleft')||state.keys.has('arrowup')||state.keys.has('arrowdown')||state.keys.has('w')||state.keys.has('s')||state.keys.has('a')||state.keys.has('d')||state.keys.has('z')||state.keys.has('q'));drawAnimatedAsset(ctx,tintedSpriteImage2d(img,spriteTint2d(o)),walking&&o.animation==='idle'?{...o,animation:'walk'}:o,now,state.playing&&(o.animationAuto!==false||o.animatorGraph||o.animationStudio||o.animationRig),asset.kind,walking)}else{ctx.fillStyle=multiplySpriteColor2d(o.color,spriteTint2d(o));ctx.fillRect(o.x,o.y,o.w,o.h)}}else if(o.type==='character'&&skins[o.skin||'scout']?.complete&&skins[o.skin||'scout']?.naturalWidth){const img=skins[o.skin||'scout'];const moving=state.playing&&o===findPlayerActor(state.entities,{mode:'2d'})&&(state.keys.has('arrowright')||state.keys.has('arrowleft')||state.keys.has('arrowup')||state.keys.has('arrowdown')||state.keys.has('w')||state.keys.has('a')||state.keys.has('s')||state.keys.has('d')||state.keys.has('z')||state.keys.has('q'));const anim=state.playing&&o===findPlayerActor(state.entities,{mode:'2d'})?(state.keys.has('f')?'attack':moving?'walk':'idle'):(o.animation||'idle');const frame=anim==='walk'?2+Math.floor(now/130)%4:anim==='attack'?6+Math.floor(now/170)%2:Math.floor(now/450)%2;ctx.imageSmoothingEnabled=true;ctx.drawImage(tintedSpriteImage2d(img,spriteTint2d(o)),frame*64,0,64,96,o.x,o.y,o.w,o.h)}else{ctx.fillStyle=multiplySpriteColor2d(o.color,spriteTint2d(o));ctx.fillRect(o.x,o.y,o.w,o.h)}ctx.restore();if(o.type==='prefab'&&getAsset(o.assetId)?.category==='Buildings')buildingPreviewState(ctx,o,now);if(editorOverlay2d&&state.selected.includes(o.id)&&editedCollider(state.entities,state.selected)!==o){ctx.lineWidth=2/c.zoom;ctx.strokeStyle='#70e5d0';ctx.lineWidth=2.2/c.zoom;ctx.strokeRect(o.x-2/c.zoom,o.y-2/c.zoom,o.w+4/c.zoom,o.h+4/c.zoom);ctx.fillStyle='#70e5d0';const k=6/c.zoom;for(const [px,py] of [[o.x-2/c.zoom,o.y-2/c.zoom],[o.x+o.w+2/c.zoom,o.y-2/c.zoom],[o.x-2/c.zoom,o.y+o.h+2/c.zoom],[o.x+o.w+2/c.zoom,o.y+o.h+2/c.zoom]])ctx.fillRect(px-k/2,py-k/2,k,k)}if(state.playing&&o.showLabelInPlay===true){ctx.fillStyle='#dfe8f3';ctx.font=(12/c.zoom)+'px system-ui';ctx.fillText(o.name,o.x,o.y-7/c.zoom)}ctx.restore();if(editedCollider(state.entities,state.selected)!==o&&toolsState.colliders&&(solidCollider2d(o)||hasCollider2dComponent(o)||o.collider2d?.enabled!==false&&actor2d(o))){ctx.save();turnCollider2d(ctx,o);drawPhysicsOverlay2d(ctx,o,state.entities,c.zoom);ctx.restore()}}if(state.playing)byLightLayer2d(drawVideoPlayers2d);byLightLayer2d(drawEffectRenderers2d);byLightLayer2d(drawTextMeshes2d);{const textPro=textProRenderer();textPro.beginFrame();byLightLayer2d((target,list)=>drawTextPro2d(target,list,{zoom:c.zoom*Math.min(2,window.devicePixelRatio||1),renderer:textPro}))}drawStrips2d(ctx,markerStrips(state.entities,'2d'));finishLight2d();if(editorOverlay2d){editorServices.drawOverlay2d(ctx,c);const edited=editedCollider(state.entities,state.selected);if(edited){ctx.save();turnCollider2d(ctx,edited);drawPhysicsOverlay2d(ctx,edited,state.entities,c.zoom);drawColliderHandles(ctx,edited,c.zoom);ctx.restore()}}
flushIsoProps(Infinity);finishLight2d();if(editorOverlay2d&&isoProps)drawIsoSelection2d(ctx,state.entities,state.selected);ctx.restore();if(air){drawDaylight2d(ctx,w,h,air);drawSky2d(ctx,canvas,w,h,air)}drawLighting2d(ctx,effectEntities,c,w,h);if(light2dLayers){const owners=new Map(state.entities.map(o=>[o.id,o])),layerOf=p=>{const o=owners.get(p.ownerId);return o?lightLayerOf2d(o):'effects'},layers=new Set(['effects',...fxRuntime.particles.filter(p=>p.mode==='2d').map(layerOf)]);for(const l of layers){lightLayer(l);drawFx2d(ctx,c,w,h,state.playing?effectEntities:[],{particle:p=>particleVisible(p)&&layerOf(p)===l,ring:particleVisible,extras:l==='effects'})}}else drawFx2d(ctx,c,w,h,state.playing?effectEntities:[],{particle:particleVisible,ring:particleVisible});finishLight2d();if(air)drawAtmosphere2d(ctx,canvas,w,h,air,{layers:live&&cameraOutput2d.layout?.pixelPerfect?.gridSnapping!=='upscaleRenderTexture',game:live,young});
// Camera bars and interface: over the layers of the post-processing when they show this image, on the canvas otherwise.
const over=postLayersContext2d(canvas,ctx)||ctx;if(state.playing&&!scenePlayView()){applyCameraOutput2d(over,w,h,{canvas});drawGame(over,w,h)}};
const viewOf2d=cam=>cameraView2d(cam,state.entities,{width:w,height:h,pixelRatio:Math.min(2,window.devicePixelRatio||1)},0,{snap:true});
// Game view: the camera chosen in its « Display » list, else the running game's camera (Play), else the preview of the active Camera2D (Edit).
if(detachedGameViewActive())drawBothViews({source:canvas,game:()=>{const forced=gameViewCamera(state.entities);if(forced?.camera2d)withPreviewCamera2d(forced,viewOf2d,drawPass2d);else if(state.playing)withCamera2d('game',drawPass2d);else withPreviewCamera2d(activeSceneCamera2d(state.entities),viewOf2d,drawPass2d)},scene:()=>state.playing?withCamera2d('scene',drawPass2d):drawPass2d()});else if(gamePreviewActive())withPreviewCamera2d(activeSceneCamera2d(state.entities),viewOf2d,drawPass2d);else drawPass2d();
syncNoCameraCover(canvas);endRenderProfile();finishProfile();requestAnimationFrame(loop)}requestAnimationFrame(loop)}
