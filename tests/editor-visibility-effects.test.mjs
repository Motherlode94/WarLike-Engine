import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeSelf,setActiveSelf,syncActiveHierarchy,editorHiddenIds,editorHiddenInactiveIds,effectEntitiesForView,effectOwnerVisible} from '../js/core/active-hierarchy.js';
import {sunAt,visibleLights} from '../js/core/lighting.js';
import {activeLights2d} from '../js/core/light-2d.js';
import {environmentProbeUniforms3d} from '../js/core/environment-probes-3d.js';
import {waterPhase,waterTemperature,setGlobalWaterTemperature,globalTemperatureOfWater} from '../js/core/gaia-water.js';
import {environmentTemperature,defaultWeather,defaultSky,weatherOwner,skyOwner} from '../js/core/atmosphere.js';
import {defaultVolume,activeVolumes} from '../js/core/volume.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement,visibleUiCanvases,uiLayoutTree} from '../js/core/ui-canvas-layout.js';
import {fogForView,renderQuality} from '../js/core/render-quality.js';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const view=(entities,scene)=>effectEntitiesForView(entities,scene?editorHiddenIds(entities):editorHiddenInactiveIds(entities));
const sun=(id,extra={})=>({id,lightType:'directional',lightDirectionMode:'transform',lightIntensity:2,...extra});
const point=(id,extra={})=>({id,lightType:'point',lightIntensity:2,x:0,y:0,w:64,h:64,...extra});
const light2=(id,extra={})=>({id,light2d:{enabled:true,lightType:'global',intensity:1},...extra});
test('Scene eye stops 2D and 3D lights without activating the fallback sun or modifying the Game view',()=>{
 const scene=[sun(1,{editorHidden:true}),point(2,{editorHidden:true}),light2(3,{editorHidden:true})],before=JSON.stringify(scene);
 const sceneView=view(scene,true);
 assert.equal(sunAt(14,sceneView).intensity,0);
 assert.equal(visibleLights(sceneView,[0,0,0]).length,0);
 assert.equal(activeLights2d(sceneView).length,0);
 assert.equal(view(scene,false),scene);
 assert.equal(sunAt(14,view(scene,false)).intensity,2);
 assert.equal(visibleLights(view(scene,false),[0,0,0]).length,1);
 assert.equal(activeLights2d(view(scene,false)).length,1);
 assert.equal(JSON.stringify(scene),before);
 assert.ok(scene.every(activeSelf));
 delete scene[0].editorHidden;
 assert.equal(sunAt(14,view(scene,true)).intensity,2);
});
test('hidden parent affects only its branch: unmasked lights and configured sun selection are preserved',()=>{
 const scene=[{id:10,editorHidden:true},sun(1,{parentId:10}),point(2,{parentId:10}),light2(3,{parentId:10}),sun(4),point(5)];
 const masked=view(scene,true);
 assert.equal(sunAt(14,masked,{sunSource:1}).intensity,0);
 assert.equal(sunAt(14,masked).intensity,2);
 assert.deepEqual(visibleLights(masked,[0,0,0]).map(x=>x.id),[5]);
 assert.equal(activeLights2d(masked).length,0);
});
test('Inspector deactivation and reactivation affect both views but do not switch on an independently inactive child',()=>{
 const root={id:10},s=sun(1,{parentId:10}),p=point(2,{parentId:10,enabled:false}),l=light2(3,{parentId:10}),scene=[root,s,p,l];
 setActiveSelf(root,false);syncActiveHierarchy(scene);
 for(const editor of [false,true]){
  const masked=view(scene,editor);
  assert.equal(sunAt(14,masked).intensity,0);
  assert.equal(visibleLights(masked,[0,0,0]).length,0);
  assert.equal(activeLights2d(masked).length,0);
 }
 setActiveSelf(root,true);syncActiveHierarchy(scene);
 assert.equal(sunAt(14,view(scene,false)).intensity,2);
 assert.equal(activeLights2d(view(scene,true)).length,1);
 assert.equal(activeSelf(p),false);
});
test('scene-wide Weather, Sky, Volume and environmental probe respect the same view mask',()=>{
 const root={id:10,editorHidden:true},scene=[root,{id:1,parentId:10,weather:{...defaultWeather(),type:'fog'}},{id:2,parentId:10,sky:defaultSky()},{id:3,parentId:10,volume:{...defaultVolume(),mode:'global',fog:true}},{id:4,parentId:10,environmentProbe3d:{enabled:true,radius:8,strength:1}}];
 const masked=view(scene,true),game=view(scene,false);
 assert.equal(weatherOwner(masked),null);assert.equal(skyOwner(masked),null);
 assert.equal(activeVolumes(masked,[0,0,0]).length,0);
 assert.equal(environmentProbeUniforms3d(masked).count,0);
 assert.ok(weatherOwner(game));assert.ok(skyOwner(game));assert.equal(activeVolumes(game,[0,0,0]).length,1);assert.equal(environmentProbeUniforms3d(game).count,1);
});
test('owned particles and rings respect the per-view mask without destroying effect state',()=>{
 const scene=[{id:1,editorHidden:true},{id:2},{id:3,enabled:false},{id:4,parentId:3}];
 const editor=editorHiddenIds(scene),game=editorHiddenInactiveIds(scene);
 const effects=[{ownerId:1},{ownerId:2},{ownerId:4},{ownerId:null}],before=JSON.stringify(effects);
 assert.deepEqual(effects.filter(e=>effectOwnerVisible(e,editor)).map(e=>e.ownerId),[2,null]);
 assert.deepEqual(effects.filter(e=>effectOwnerVisible(e,game)).map(e=>e.ownerId),[1,2,null]);
 assert.equal(JSON.stringify(effects),before);
});
test('Canvas overlay, world-space and camera modes inherit visibility; Game keeps the eye-independent layout',()=>{
 const root={id:10,editorHidden:true};
 const scene=[root,...['overlay','world','camera'].flatMap((mode,i)=>[{id:i+1,parentId:10,uiCanvas:{...defaultUiCanvas(),renderMode:mode}},{id:i+20,parentId:i+1,uiRect:defaultUiRect(),uiElement:defaultUiElement('text')}])];
 assert.equal(visibleUiCanvases(scene,{editor:true}).length,0);
 assert.equal(uiLayoutTree(scene,1920,1080,{editor:true}).length,0);
 assert.equal(visibleUiCanvases(scene).length,3);
 assert.ok(uiLayoutTree(scene,1920,1080).length>0);
 root.enabled=false;
 assert.equal(visibleUiCanvases(scene).length,0);
});
test('Scene-only Fog toggle switches off authored fog and historical haze, without changing project or graphics preferences',()=>{
 const fog={blend:1,color:[.5,.5,.5],density:.08},before=JSON.stringify(fog),quality=renderQuality.fog3d;
 const off=fogForView(fog,true,false,.01);
 assert.equal(off.fog.blend,0);assert.equal(off.legacyDensity,0);assert.equal(off.hazeEnabled,false);
 assert.equal(fogForView(fog,false,false,.01).fog,fog);
 assert.equal(fogForView(fog,false,false,.01).legacyDensity,.01);
 assert.equal(fogForView(fog,true,true,.01).hazeEnabled,true);
 assert.equal(JSON.stringify(fog),before);assert.equal(renderQuality.fog3d,quality);
});
test('actual renderers and Inspector are wired to these view-local controls',()=>{
 const two=source('js/core/renderer.js'),three=source('js/core/viewport-3d-renderer.js'),ui=source('js/core/ui-world-raster.js');
 for(const s of [two,three]){assert.match(s,/editorViewActive\(\)/);assert.match(s,/effectEntitiesForView\(state\.entities,/);}
 assert.match(three,/sunAt\(undefined,effectEntities,/);assert.match(three,/visibleLights\(effectEntities,/);assert.match(three,/resolveVolumes\(effectEntities,/);assert.match(three,/environmentProbeUniforms3d\(effectEntities,/);
 assert.match(three,/fogForView\(/);assert.match(three,/u\.fogDensity,fogFrame\.legacyDensity/);assert.match(three,/fogFrame\.hazeEnabled\?hz\.density:0/);
 assert.match(two,/lights2dActive\(effectEntities\)/);assert.match(two,/drawLighting2d\(ctx,effectEntities,/);
 assert.match(ui,/visibleUiCanvases\(entities,options\)/);
 assert.match(source('js/core/fx-runtime.js'),/const cfg=o\.fxEmitter;if\(o\.enabled===false\|\|/);
 assert.match(source('js/ui/inspector.js'),/sceneToggle\.onchange=\(\)=>\{o\.editorHidden=sceneToggle\.checked/);
 assert.match(source('js/ui/inspector-window.js'),/for\(const object of objects\)setActiveSelf\(object,active\.checked\)/);
 assert.match(source('js/ui/scene-view-toolbar.js'),/sceneFogToggle/);
});

test('Scene visibility during Play does not thaw ice, but disabling Weather does',()=>{
 const parent={id:1},weather={id:2,parentId:1,weather:{...defaultWeather(),globalTemperature:true,temperature:-10,dayNightSwing:0}};
 const scene=[parent,weather],lake={temperature:15},previous=globalTemperatureOfWater();
 const frozen=()=>{
  setGlobalWaterTemperature(environmentTemperature(scene,12,{playing:true}));
  return waterPhase(waterTemperature(lake)).frozen;
 };
 try{
  assert.equal(frozen(),true);
  parent.editorHidden=true;
  assert.equal(weatherOwner(view(scene,true)),null);
  assert.equal(frozen(),true);
  setActiveSelf(parent,false);syncActiveHierarchy(scene);
  assert.equal(frozen(),false);
 }finally{setGlobalWaterTemperature(previous)}
 assert.match(source('js/core/viewport-3d-renderer.js'),/setGlobalWaterTemperature\(environmentTemperature\(state\.entities,lighting\.hour,\{playing:state\.playing\}\)\)/);
});
