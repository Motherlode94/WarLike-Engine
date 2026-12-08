// Lighting in 2D (URP Light 2D) and 3D (Unity Light: shadows of Point / Spot lights, Lighting window).
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultLight2d,light2dSettings,lights2dActive,activeLights2d,globalLight2d,falloff2d,light2dAngle} from '../js/core/light-2d.js';
import {defaultRenderSettings,sanitizeRenderSettings,ambientColors3d,renderSettingsFog,sunSourceId} from '../js/core/render-settings.js';
import {lightFromEntity,lightShadowType,lightShadowStrength} from '../js/core/lighting.js';
import {planLocalShadows3d,localShadowViews3d,LOCAL_SHADOW_TILES} from '../js/core/shadow-map-3d.js';
import {restoreGameProject,freshGameProject} from '../js/core/game-project.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Light 2D settings are validated and keep Unity defaults',()=>{
 assert.deepEqual(defaultLight2d(),{enabled:true,lightType:'spot',color:'#ffffff',intensity:1,innerRadius:0,outerRadius:192,innerAngle:360,outerAngle:360,falloffIntensity:.5});
 const s=light2dSettings({lightType:'weird',color:'red',intensity:99,innerRadius:500,outerRadius:100,innerAngle:200,outerAngle:90,falloffIntensity:-1});
 assert.equal(s.lightType,'spot');assert.equal(s.color,'#ffffff');assert.equal(s.intensity,20);assert.equal(s.innerRadius,100,'inner ≤ outer');
 assert.equal(s.innerAngle,90,'inner angle ≤ outer angle');assert.equal(s.falloffIntensity,0);
 assert.equal(falloff2d(0,.5),1);assert.equal(falloff2d(1,.5),0);assert.ok(falloff2d(.5,1)<falloff2d(.5,0),'a stronger falloff is darker half-way');
 assert.ok(Math.abs(light2dAngle({rotation:0})+Math.PI/2)<1e-9,'a spot points up at rotation 0');
});

test('only enabled lights on enabled objects light the scene; Global lights add up',()=>{
 const g=(id,color,intensity,extra={})=>({id,light2d:{...defaultLight2d('global'),color,intensity},...extra});
 const scene=[g(1,'#ff0000',.5),g(2,'#0000ff',1),g(3,'#00ff00',1,{enabled:false}),{id:4,light2d:{...defaultLight2d(),enabled:false}},{id:5}];
 assert.deepEqual(activeLights2d(scene).map(o=>o.id),[1,2]);assert.equal(lights2dActive(scene),true);
 assert.deepEqual(globalLight2d(scene),[128,0,255]);
 assert.equal(lights2dActive([{id:1},{id:2,light2d:{enabled:false}}]),false,'a scene without an active Light 2D is drawn as before');
});

test('the 2D renderer lights the world layer only when a Light 2D is active, gizmos stay unlit',()=>{
 const src=read('js/core/renderer.js');
 assert.match(src,/lights2dActive\(state\.entities\)/);
 assert.match(src,/lightSegments2d\(\{entities:state\.entities,screen/);
 assert.match(read('js/core/light-2d.js'),/drawLightmap2d\(map,lights,\{\.\.\.view,scratch\}\);lightWorldLayer2d\(current,map,scratch\(\)\)/);
 assert.ok(src.indexOf('finishLight2d();if(editorOverlay2d){editorServices.drawOverlay2d')>0,'the editor overlay is drawn after the light');
});

test('Light 2D survives the scene contract (save, export)',()=>{
 const light={...defaultLight2d(),outerRadius:320,color:'#ffaa00'};
 const back=runtimeEntities(canonicalScene([{id:1,name:'Spot Light 2D',type:'object',x:0,y:0,w:32,h:32,visible:false,light2d:light}]))[0];
 assert.deepEqual(back.light2d,light);
});

test('Lighting window settings: absent in older projects (historical rendering), validated otherwise',()=>{
 assert.equal(freshGameProject().lighting,null);
 const old=freshGameProject();delete old.lighting;assert.equal(restoreGameProject(old).lighting,null,'an old project keeps the historical rendering');
 assert.equal(sanitizeRenderSettings(null),null);assert.equal(sanitizeRenderSettings([1]),null);
 const s=sanitizeRenderSettings({ambientSource:'gradient',ambientIntensity:99,fog:true,fogMode:'linear',fogStart:50,fogEnd:10,shadowDistance:1,sunSourceId:7,junk:1});
 assert.equal(s.ambientIntensity,8);assert.equal(s.shadowDistance,5);assert.equal(s.sunSourceId,7);assert.ok(s.fogEnd>s.fogStart);assert.equal('junk' in s,false);
 assert.deepEqual(restoreGameProject({...freshGameProject(),lighting:{fog:true}}).lighting,{...defaultRenderSettings(),fog:true});
 assert.deepEqual(ambientColors3d(null),ambientColors3d(defaultRenderSettings()),'default settings look exactly like no settings');
 assert.equal(renderSettingsFog(defaultRenderSettings()),null);assert.equal(renderSettingsFog({fog:true,fogMode:'linear'}).mode,1);
 assert.equal(sunSourceId(null),0);
 const color=ambientColors3d({ambientSource:'color',ambientColor:'#ff0000',ambientIntensity:2});assert.deepEqual(color,{sky:[1,0,0],ground:[1,0,0],intensity:2,custom:true});
});

test('3D lights: Shadow Type and Strength, Inner Spot Angle, shadow tiles for Point and Spot lights',()=>{
 assert.equal(lightShadowType({lightType:'point'}),'none','older point lights cast no shadow');
 assert.equal(lightShadowType({lightType:'directional'}),'soft','the sun keeps its historical shadows');
 assert.equal(lightShadowType({lightType:'spot',lightShadows:'hard'}),'hard');assert.equal(lightShadowStrength({lightShadowStrength:3}),1);
 const lamp=lightFromEntity({id:1,x:0,y:0,w:64,h:64,lightType:'spot',lightIntensity:2,lightRange:10,lightAngle:60,lightInnerAngle:30,lightShadows:'soft',lightShadowStrength:.5});
 assert.equal(lamp.spot,true);assert.equal(lamp.shadows,'soft');assert.equal(lamp.shadowStrength,.5);assert.ok(lamp.inner>lamp.cone,'inner cone is narrower than the outer one');
 assert.equal(lightFromEntity({id:2,x:0,y:0,w:64,h:64,lightType:'point',lightIntensity:1}).inner,-2,'without Inner Spot Angle, the historical edge');
 // 8 tiles: a spot takes 1, a point light 6 (cube faces); lights that do not fit cast no shadow this frame.
 const plan=planLocalShadows3d([{spot:true,shadows:'hard'},{spot:false,shadows:'soft'},{spot:false,shadows:'soft'},{spot:true,shadows:'none'},{spot:true,shadows:'hard'}]);
 assert.deepEqual(plan,[0,1,-1,-1,7]);assert.equal(LOCAL_SHADOW_TILES,8);
 assert.equal(localShadowViews3d({position:[0,1,0],range:10,spot:false},1).length,6);
 assert.equal(localShadowViews3d({position:[0,1,0],range:10,spot:true,direction:[0,-1,0],cone:Math.cos(Math.PI/6)},0).length,1);
});

test('editor: GameObject › Light › Global / Spot Light 2D, Add Component › Light 2D, Window › Rendering › Lighting',()=>{
 const catalog=read('js/core/editor-create-catalog.js'),menu=read('js/ui/unity-menubar.js'),browser=read('js/ui/component-browser.js'),inspector=read('js/ui/inspector.js');
 assert.match(catalog,/\['global-light-2d','Global Light 2D'\],\['spot-light-2d','Spot Light 2D'\]/);
 assert.match(catalog,/'global-light-2d','spot-light-2d'\]\.includes\(kind\)&&workspace\.mode!=='2d'\)return false/,'2D projects only');
 assert.match(menu,/createItem\('Spot Light 2D','spot-light-2d','2d'\)/);assert.match(menu,/action\('Lighting',\(\)=>openLightingWindow\(\)/);
 assert.match(browser,/id:'light2d',name:unityComponentNames\.light2d/);
 assert.match(inspector,/component\(root,'Light 2D',body=>renderLight2d\(body,o\)\)/);
});
