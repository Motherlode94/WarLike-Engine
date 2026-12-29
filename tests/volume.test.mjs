// Volume component (Unity URP Volume framework): scene-owned post-processing and fog.
import {LEGACY_HAZE,skyEffects} from '../js/core/atmosphere.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as volume from '../js/core/volume.js';
import {postSettings,postColorMatrix,whiteBalanceGains,POST_DEFAULTS} from '../js/core/post-process-3d.js';
import {GRAPHICS_LEVELS_3D} from '../js/core/render-quality.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const near=(a,b,e=1e-9)=>Math.abs(a-b)<=e;
let nextId=1;
const thing=(name,extra={})=>({id:nextId++,name,type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,...extra});
const global=(values={},extra={})=>thing('Global Volume',{visible:false,volume:{...volume.defaultVolume(),...values},...extra});
// A box from 0 to 4 m on the ground and 0 to 2 m high.
const box=(values={},extra={})=>thing('Box Volume',{w:256,depth3d:256,h:128,visible:false,volume:{...volume.defaultVolume(),mode:'local',...values},...extra});
const legacy=GRAPHICS_LEVELS_3D.legacy.post,high=GRAPHICS_LEVELS_3D.high.post;

test('Volume: a component of 2D and 3D scenes with a label for every field, created from the menus',async()=>{
 for(const mode of ['2d','3d'])assert.ok(componentChoices(mode).some(c=>c.id==='volume'),mode);
 const definition=componentChoices('3d').find(c=>c.id==='volume'),defaults=volume.defaultVolume();
 assert.equal(definition.category,'Rendu');assert.deepEqual(Object.keys(defaults).filter(key=>!definition.fieldLabels[key]),[],'every field is named in the Inspector');
 assert.deepEqual(definition.fieldOptions.mode.map(o=>o[0]),['global','local']);
 // Nothing is ticked on a new volume: adding the component changes nothing until an effect is chosen.
 assert.deepEqual(volume.volumeEffects.filter(effect=>defaults[effect]!==false),[]);assert.equal(defaults.weight,1);assert.equal(defaults.mode,'global');
 assert.ok(read('js/ui/component-browser.js').includes("'meshShadows','volume','sky','weather']"));
 const menu=read('js/ui/unity-menubar.js');assert.match(menu,/sub\('Volume',\[createItem\('Global Volume','global-volume'\),createItem\('Box Volume','box-volume'\)\]\)/);
 assert.ok(read('js/core/player-modules.js').includes('"js/core/volume.js"'),'shipped with exported games');
 // Created like any scene object, in a 3D scene and in a 2D scene.
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]}),previous=globalThis.document;
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null,addEventListener(){}};
 try{
  const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,sceneCreateItems}=await import('../js/core/editor-create-catalog.js');
  const kinds=sceneCreateItems.flatMap(group=>group.items.map(item=>item[0]));assert.ok(kinds.includes('global-volume')&&kinds.includes('box-volume'));
  const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode};
  try{
   workspace.mode='3d';state.playing=false;state.entities=[];state.nextId=1;
   assert.ok(createSceneItem('global-volume'));assert.ok(createSceneItem('box-volume'));
   const [g,b]=state.entities;assert.deepEqual(g.volume,defaults);assert.equal(g.visible,false);assert.equal(b.volume.mode,'local');assert.equal(b.volume.blendDistance,2);assert.ok(b.w>0&&b.depth3d>0&&b.h>0);assert.ok(!b.solid3d&&!b.collision3d,'a volume is not an obstacle');
   const {lighting}=await import('../js/core/lighting.js'),clock={...lighting};Object.assign(lighting,{hour:20.5,dayNight:true,speed:120});
   workspace.mode='2d';state.entities=[];assert.ok(createSceneItem('global-volume'));assert.ok(createSceneItem('box-volume'));assert.ok(createSceneItem('sky'));assert.ok(createSceneItem('weather'));
   assert.deepEqual(state.entities.map(o=>o.solid2d),[false,false,false,false],'never an obstacle in a 2D game');assert.deepEqual(state.entities.map(o=>o.visible),[false,false,false,false],'never drawn in Play');
   assert.ok(state.entities[1].spriteRenderer2d.opacity<.3,'the box of a local volume is see-through in the 2D editor');assert.deepEqual(state.entities[0].volume,defaults);
   const made=state.entities[2].sky;assert.deepEqual([made.hour,made.cycle,made.dayMinutes],[20.5,true,12],'a new Sky takes over the clock of the scene: same hour, same cycle');
   Object.assign(lighting,clock,{dayNight:false});state.entities=[];createSceneItem('sky');assert.deepEqual([state.entities[0].sky.cycle,state.entities[0].sky.dayMinutes],[false,24]);Object.assign(lighting,clock);
  }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode}
 }finally{globalThis.document=previous}
});

test('influence: Global everywhere, Local inside its box, fading over Blend Distance, times Weight',()=>{
 const g=global(),b=box({blendDistance:2});
 assert.equal(volume.volumeInfluence(g,[100,50,-30]),1);g.volume.weight=.25;assert.equal(volume.volumeInfluence(g,[0,0,0]),.25);
 g.volume.weight=0;assert.equal(volume.volumeInfluence(g,[0,0,0]),0);g.volume.weight=7;assert.equal(volume.volumeInfluence(g,[0,0,0]),1,'Weight is clamped to 0–1');
 // The box: x and z from 0 to 4 m, y from 0 to 2 m.
 assert.equal(volume.volumeInfluence(b,[2,1,2]),1);assert.equal(volume.volumeInfluence(b,[4,2,4]),1,'on the surface');
 assert.ok(near(volume.volumeInfluence(b,[5,1,2]),.5),'1 m out of 2: half');assert.ok(near(volume.volumeInfluence(b,[2,3.5,2]),.25),'height counts too');
 assert.equal(volume.volumeInfluence(b,[6,1,2]),0);assert.equal(volume.volumeInfluence(b,[60,1,2]),0);
 assert.ok(near(volume.volumeInfluence(b,[5,1,5]),1-Math.SQRT2/2),'distance to the nearest point of the box (a corner)');
 b.volume.weight=.5;assert.ok(near(volume.volumeInfluence(b,[5,1,2]),.25));b.volume.weight=1;
 // Blend Distance 0: the overrides apply at once on entry, as in Unity.
 b.volume.blendDistance=0;assert.equal(volume.volumeInfluence(b,[3.99,1,2]),1);assert.equal(volume.volumeInfluence(b,[4.01,1,2]),0);
 // Elevation moves the box; an object switched off or a component switched off counts for nothing.
 b.elevation3d=10;assert.equal(volume.volumeInfluence(b,[2,1,2]),0);assert.equal(volume.volumeInfluence(b,[2,11,2]),1);b.elevation3d=0;
 b.enabled=false;assert.equal(volume.volumeInfluence(b,[2,1,2]),0);b.enabled=true;b.volume.enabled=false;assert.equal(volume.volumeInfluence(b,[2,1,2]),0);
 assert.equal(volume.volumeInfluence({id:1},[0,0,0]),0);assert.equal(volume.volumeInfluence(null,[0,0,0]),0);assert.equal(volume.volumeInfluence(box(),[NaN,0,0]),0);
});

test('a scene without a volume in reach is rendered exactly as before',()=>{
 const scene=[thing('Cube'),thing('Light',{lightType:'point'})];
 for(const post of [legacy,high]){const r=volume.resolveVolumes(scene,[0,2,0],{post});assert.equal(r.post,post,'the very same settings object');assert.equal(r.fog.blend,0,'no fog laid over the engine’s own haze');assert.equal(r.count,0)}
 // The haze the shader always had is still computed first, with the same numbers; a volume's fog is mixed over it only when asked.
 const view=viewport3dSource();
 // Since the Sky's haze settings, its numbers are uniforms; without a Sky (or « Automatique ») they are the
 // historical ones: start 22 m, density × 1, tint (.24, .34, .43), no height thinning.
 assert.match(view,/float hazeThin=uHazeHeight>0\.\?exp\(-max\(\(uEye\.y\+vWorld\.y\)\*\.5,0\.\)\/uHazeHeight\):1\.;\n float fog=1\.-exp\(-pow\(max\(0\.,eyeDistance-uHazeStart\)\*uFogDensity\*uHazeDensity,2\.\)\);\n float fogAmount=clamp\(fog\*hazeThin,0\.,\.87\);vec3 fogTint=uHazeColor;/);
 assert.deepEqual(LEGACY_HAZE,{density:1,color:[.24,.34,.43],start:22,height:0});assert.deepEqual(skyEffects([]).haze,{...LEGACY_HAZE,color:[.24,.34,.43]});
 assert.match(view,/if\(uFogBlend>0\.\)\{/);assert.match(view,/vec3 fogged=mix\(lit,fogTint,fogAmount\);/);
 assert.match(view,/gl\.uniform1f\(u\.exposure,renderQuality\.exposure3d\);gl\.uniform1f\(u\.fogDensity,fogFrame\.legacyDensity\);\n[\s\S]{0,1200}?gl\.uniform1f\(u\.fogBlend,sceneFog\.blend\);/,'the display preference still feeds the haze');
 assert.match(view,/resolveVolumes\(effectEntities,viewCamera\.eye,\{sceneFog:renderSettingsFog\(gameProject\.lighting\),post:graphicsProfile3d\(\)\.post,weatherFog:atmosphere\.fog\}\)/);
 assert.equal(volume.resolveVolumes([],[0,2,0],{post:{},sceneFog:null}).fog.blend,0,'no Lighting-window fog: unchanged');
 assert.match(view,/postStack\?\.apply\(volumeFrame\.post,canvas\.width,canvas\.height,shafts\)/);assert.equal(skyEffects([]).rays,null,'no shafts without a Sky that asks for them');
 // A volume out of reach, switched off, with weight 0, or under an inactive parent: same thing.
 const parent=thing('Parent',{enabled:false}),child=global({colorAdjustments:true,saturation:-100},{parentId:parent.id});
 for(const idle of [[box({colorAdjustments:true,saturation:-100})],[global({colorAdjustments:true,saturation:-100,weight:0})],[global({colorAdjustments:true,saturation:-100},{enabled:false})],[parent,child]])assert.equal(volume.resolveVolumes(idle,[50,2,50],{post:high}).post,high);
 // A volume with nothing ticked leaves the image alone: on the classic level the stack stays off…
 const empty=volume.resolveVolumes([global()],[0,2,0],{post:legacy});assert.equal(empty.post,legacy);assert.equal(empty.count,1);
 // …and on a level with post-processing its settings come out the same.
 const same=volume.resolveVolumes([global()],[0,2,0],{post:high}).post,before=postSettings(high);for(const key of Object.keys(before))assert.deepEqual(same[key],before[key],key);
 // The graphics levels kept their numbers, and the new settings are neutral by default.
 assert.deepEqual([before.bloomIntensity,before.bloomThreshold,before.vignette,before.contrast,before.saturation,before.fxaa],[.45,.82,.18,1.04,1.06,true]);
 assert.deepEqual([before.hueShift,before.temperature,before.tint,before.chromaticAberration,before.grain,before.colorFilter,before.vignetteColor],[0,0,0,0,0,[1,1,1],[0,0,0]]);assert.equal(postColorMatrix(before),null,'no colour matrix pass when nothing is asked');
 assert.deepEqual(Object.keys(POST_DEFAULTS).filter(key=>!(key in before)),[]);
});

test('overrides: only ticked effects count, they blend by influence, the highest Priority wins',()=>{
 const eye=[0,2,0];
 // On the classic level (no post-processing), a volume switches on what it needs and nothing else.
 let r=volume.resolveVolumes([global({colorAdjustments:true,saturation:-100,contrast:20,postExposure:1,colorFilter:'#ff8000',hueShift:90})],eye,{post:legacy}).post;
 assert.deepEqual([r.enabled,r.saturation,r.postExposure,r.hueShift,r.fxaa,r.bloom,r.bloomIntensity,r.vignette],[true,0,1,90,false,false,0,0]);assert.ok(near(r.contrast,1.2));
 assert.ok(near(r.colorFilter[0],1)&&near(r.colorFilter[1],128/255)&&near(r.colorFilter[2],0));
 // Values typed in other fields are ignored while their effect is not ticked.
 r=volume.resolveVolumes([global({vignette:true,vignetteIntensity:.6,vignetteColor:'#200000',saturation:-100,bloomIntensity:3,chromaticIntensity:1})],eye,{post:legacy}).post;
 assert.deepEqual([r.vignette,r.saturation,r.bloom,r.chromaticAberration],[.6,1,false,0]);assert.ok(near(r.vignetteColor[0],32/255));
 // Weight: half way between the graphics level and the volume.
 r=volume.resolveVolumes([global({weight:.5,colorAdjustments:true,saturation:-100,vignette:true,vignetteIntensity:1,vignetteSmoothness:1})],eye,{post:high}).post;
 assert.ok(near(r.saturation,(1.06+0)/2));assert.ok(near(r.vignette,(.18+1)/2));assert.ok(near(r.vignetteSmoothness,(.45+1)/2));assert.equal(r.bloomIntensity,.45,'bloom of the level untouched');assert.equal(r.fxaa,true);
 // Bloom of the level retuned by a volume; bloom on the classic level takes the volume's shape and fades in by strength only.
 r=volume.resolveVolumes([global({bloom:true,bloomIntensity:2,bloomThreshold:.5,bloomScatter:1,bloomTint:'#ff0000',weight:.5})],eye,{post:high}).post;
 assert.ok(near(r.bloomIntensity,(.45+2)/2)&&near(r.bloomThreshold,(.82+.5)/2));assert.ok(near(r.bloomTint[1],.5));
 r=volume.resolveVolumes([global({bloom:true,bloomIntensity:2,bloomThreshold:.5,weight:.25})],eye,{post:legacy}).post;assert.deepEqual([r.bloom,r.bloomIntensity,r.bloomThreshold],[true,.5,.5]);
 r=volume.resolveVolumes([global({bloom:true,bloomIntensity:0})],eye,{post:high}).post;assert.equal(r.bloom,false,'a volume can switch the level’s bloom off');
 // Priority: both override saturation at full weight; the higher priority has the last word, whatever the scene order.
 const grey=global({priority:0,colorAdjustments:true,saturation:-100}),vivid=global({priority:5,colorAdjustments:true,saturation:60,whiteBalance:true,temperature:40});
 for(const scene of [[grey,vivid],[vivid,grey]]){r=volume.resolveVolumes(scene,eye,{post:legacy}).post;assert.ok(near(r.saturation,1.6));assert.equal(r.temperature,40)}
 vivid.volume.priority=-1;assert.equal(volume.resolveVolumes([grey,vivid],eye,{post:legacy}).post.saturation,0);
 // A higher volume at half weight blends from what the lower ones gave, not from the level.
 vivid.volume.priority=5;vivid.volume.weight=.5;assert.ok(near(volume.resolveVolumes([grey,vivid],eye,{post:legacy}).post.saturation,.8));
 // Same priority: scene order decides (later object last).
 const a=global({colorAdjustments:true,saturation:-100}),b2=global({colorAdjustments:true,saturation:100});assert.equal(volume.resolveVolumes([a,b2],eye,{post:legacy}).post.saturation,2);assert.equal(volume.resolveVolumes([b2,a],eye,{post:legacy}).post.saturation,0);
 // Local over Global: the room's look fades in as the camera approaches.
 const world=global({colorAdjustments:true,saturation:0}),room=box({priority:1,blendDistance:2,colorAdjustments:true,saturation:-100,filmGrain:true,grainIntensity:.8,chromaticAberration:true,chromaticIntensity:1});
 const at=x=>volume.resolveVolumes([world,room],[x,1,2],{post:legacy}).post;
 assert.equal(at(8),legacy,'out of reach of the room, the world volume asks for nothing visible: the stack stays off');assert.ok(near(at(5).saturation,.5)&&near(at(5).grain,.4)&&near(at(5).chromaticAberration,.5));assert.equal(at(2).saturation,0);assert.equal(at(2).grain,.8);
 // Out-of-range numbers are clamped, never passed raw to the shader.
 r=volume.resolveVolumes([global({colorAdjustments:true,saturation:-900,contrast:900,postExposure:99,hueShift:999,vignette:true,vignetteIntensity:9,filmGrain:true,grainIntensity:-3,chromaticAberration:true,chromaticIntensity:'x'})],eye,{post:legacy}).post;
 assert.deepEqual([r.saturation,r.contrast,r.postExposure,r.hueShift,r.vignette,r.grain,r.chromaticAberration],[0,2,5,180,1,0,.3]);
 // Resolving never writes into the scene.
 const scene=[global({colorAdjustments:true,saturation:-50,unknownField:{keep:1}}),box({fog:true})],snapshot=JSON.stringify(scene);volume.resolveVolumes(scene,eye,{post:high,weatherFog:{amount:.3,color:[1,1,1]}});assert.equal(JSON.stringify(scene),snapshot);
});

test('Fog override: Unity’s three modes, height falloff, sky and sun glow, without needing the post stack',()=>{
 const eye=[0,2,0],defaults=volume.defaultVolume();
 // Defaults are Unity's: Exponential Squared, grey, density 0.01, Linear from 0 to 300.
 assert.deepEqual([defaults.fogMode,defaults.fogColor,defaults.fogDensity,defaults.fogStart,defaults.fogEnd],['exponentialSquared','#808080',.01,0,300]);assert.deepEqual(volume.fogModes,['linear','exponential','exponentialSquared']);
 let r=volume.resolveVolumes([global({fog:true,fogMode:'linear',fogColor:'#ff0000',fogStart:4,fogEnd:40,fogSky:.5,fogSunScatter:.8,fogBaseHeight:1,fogHeightFalloff:.5})],eye,{post:legacy});
 assert.deepEqual(r.fog,{mode:1,color:[1,0,0],density:.01,start:4,end:40,base:1,falloff:.5,sky:.5,sun:.8,blend:1});assert.equal(r.post,legacy,'fog is drawn by the scene shader: the classic level stays without post-processing');
 assert.equal(volume.resolveVolumes([global({fog:true,fogMode:'exponential'})],eye,{post:legacy}).fog.mode,2);assert.equal(volume.resolveVolumes([global({fog:true})],eye,{post:legacy}).fog.mode,3);assert.equal(volume.resolveVolumes([global({fog:true,fogMode:'???'})],eye,{post:legacy}).fog.mode,3);
 // Weight fades the fog in over the engine's own haze, keeping its shape.
 r=volume.resolveVolumes([global({fog:true,fogDensity:.2,fogColor:'#ff0000',weight:.25})],eye,{post:legacy});assert.deepEqual([r.fog.blend,r.fog.density,r.fog.color],[.25,.2,[1,0,0]]);
 // Not ticked: nothing; out-of-range numbers are clamped; End stays after Start.
 assert.equal(volume.resolveVolumes([global({fogDensity:.5,fogColor:'#ff0000'})],eye,{post:legacy}).fog.blend,0);
 r=volume.resolveVolumes([global({fog:true,fogDensity:9,fogColor:'red',fogStart:50,fogEnd:10,fogHeightFalloff:-3,fogSky:7})],eye,{post:legacy}).fog;assert.deepEqual([r.density,r.color,r.start,r.falloff,r.sky],[1,[.5,.5,.5],50,0,1]);assert.ok(r.end>r.start);
 // Two fogs: the higher priority blends from the lower one; the mode follows the one that weighs most.
 const low=global({priority:0,fog:true,fogMode:'linear',fogStart:0,fogEnd:100,fogColor:'#000000',fogSky:0}),high2=global({priority:1,fog:true,fogMode:'exponential',fogDensity:.2,fogColor:'#ffffff',fogSky:1,weight:.5});
 r=volume.resolveVolumes([low,high2],eye,{post:legacy}).fog;assert.deepEqual([r.blend,r.mode,r.color,r.sky],[1,2,[.5,.5,.5],.5]);assert.ok(near(r.density,.105));
 high2.volume.weight=.4;assert.equal(volume.resolveVolumes([low,high2],eye,{post:legacy}).fog.mode,1,'under half weight the lower volume keeps its mode');
 // A local fog bank: nothing outside, building up while approaching.
 const bank=box({blendDistance:2,fog:true,fogDensity:.3});assert.equal(volume.resolveVolumes([bank],[8,1,2],{post:legacy}).fog.blend,0);assert.ok(near(volume.resolveVolumes([bank],[5,1,2],{post:legacy}).fog.blend,.5));assert.equal(volume.resolveVolumes([bank],[2,1,2],{post:legacy}).fog.blend,1);
 // The weather's fog is the starting point; a volume comes over it.
 r=volume.resolveVolumes([],eye,{post:legacy,weatherFog:{amount:.5,color:[.6,.6,.7]}});assert.deepEqual([r.fog.blend,r.fog.mode,r.fog.color,r.fog.sky],[1,3,[.6,.6,.7],1]);assert.ok(near(r.fog.density,.041));assert.equal(r.post,legacy);
 r=volume.resolveVolumes([global({fog:true,fogColor:'#ff0000',fogDensity:.5,weight:.5})],eye,{post:legacy,weatherFog:{amount:.5,color:[0,0,0]}}).fog;assert.deepEqual(r.color,[.5,0,0]);assert.ok(near(r.density,(.041+.5)/2));
 assert.equal(volume.resolveVolumes([],eye,{post:legacy,weatherFog:{amount:0,color:[1,1,1]}}).fog.blend,0);
});

test('colour maths: white balance, colour filter and hue shift in one matrix',()=>{
 assert.deepEqual(whiteBalanceGains(0,0).map(v=>Math.round(v*1e9)/1e9),[1,1,1]);
 const white=m=>m.map(row=>row[0]+row[1]+row[2]);
 const warm=white(postColorMatrix(postSettings({temperature:60}))),cold=white(postColorMatrix(postSettings({temperature:-60})));
 assert.ok(warm[0]>1.05&&warm[2]<.8,'warmer: white turns towards orange '+warm);assert.ok(cold[2]>1.2&&cold[0]<.95,'colder: towards blue '+cold);
 const magenta=white(postColorMatrix(postSettings({tint:60}))),green=white(postColorMatrix(postSettings({tint:-60})));
 assert.ok(magenta[1]<Math.min(magenta[0],magenta[2]),'positive tint: less green');assert.ok(green[1]>Math.max(green[0],green[2]),'negative tint: more green');
 // Hue: a third of a turn sends red to green and green to blue; grey does not move; a full half turn twice is the identity.
 const hue=postColorMatrix(postSettings({hueShift:120})),column=(m,i)=>m.map(row=>row[i]);
 for(const [i,expected] of [[0,[0,1,0]],[1,[0,0,1]],[2,[1,0,0]]])column(hue,i).forEach((v,k)=>assert.ok(near(v,expected[k],1e-9)));
 white(hue).forEach(v=>assert.ok(near(v,1,1e-9)));
 const half=postColorMatrix(postSettings({hueShift:180}));for(let i=0;i<3;i++)for(let j=0;j<3;j++){let sum=0;for(let k=0;k<3;k++)sum+=half[i][k]*half[k][j];assert.ok(near(sum,i===j?1:0,1e-9))}
 // Colour Filter multiplies each channel.
 assert.deepEqual(postColorMatrix(postSettings({colorFilter:[1,.5,.25]})),[[1,0,0],[0,.5,0],[0,0,.25]]);
 // Order: balance, then filter, then hue — a red filter followed by +120° gives green.
 const both=postColorMatrix(postSettings({colorFilter:[1,0,0],hueShift:120}));white(both).forEach((v,k)=>assert.ok(near(v,[0,1,0][k],1e-9)));
 // The shader receives them; the vignette colour is black unless a volume says otherwise.
 const shader=read('js/core/post-process-3d.js');
 for(const name of ['uColorMatrix','uGrade','uChroma','uGrain','uGrainResponse','uVignetteColor','uSeed'])assert.ok(shader.includes(name),name);
 assert.match(shader,/graded\*=mix\(uVignetteColor,vec3\(1\.\),mix\(1\.,v,uVignette\)\)/);assert.match(shader,/if\(uGrade\)lin=max\(uColorMatrix\*lin,0\.\)/);assert.match(shader,/if\(uChroma>0\.\)/);assert.match(shader,/if\(uGrain>0\.\)/);
});

test('Weight driven by the game: Blueprint « Volume · Weight », at once or as a fade',async()=>{
 const v=global({weight:1});
 assert.equal(volume.fadeVolume(v,.25),true);assert.equal(v.volume.weight,.25);assert.equal(v._volumeFade,undefined);
 assert.equal(volume.fadeVolume(v,1,2),true);assert.equal(v.volume.weight,.25,'a fade starts from where it is');
 for(let i=0;i<20;i++)volume.updateVolumeFades([v],.05);assert.ok(near(v.volume.weight,.625,1e-4),'half of the fade after half of its time: '+v.volume.weight);
 for(let i=0;i<25;i++)volume.updateVolumeFades([v],.05);assert.equal(v.volume.weight,1);assert.equal(v._volumeFade,undefined,'finished: nothing left on the object');
 volume.fadeVolume(v,-4,1);for(let i=0;i<30;i++)volume.updateVolumeFades([v],.05);assert.equal(v.volume.weight,0,'clamped to 0–1');
 assert.equal(volume.fadeVolume(thing('Rock'),1),false);volume.updateVolumeFades([{id:1,_volumeFade:{to:1,rate:1}}],.05);
 // A fade survives a saved game (the objects as JSON) and ends where it was going.
 volume.fadeVolume(v,1,1);volume.updateVolumeFades([v],.05);const loaded=JSON.parse(JSON.stringify(v));for(let i=0;i<30;i++)volume.updateVolumeFades([loaded],.05);assert.equal(loaded.volume.weight,1);
 // In a real sequence.
 const {updateSequences,resetSequences,sequenceRuntime,sequenceInstructions}=await import('../js/core/logic-sequences.js'),catalog=await import('../js/core/blueprint-catalog.js');
 assert.ok(sequenceInstructions.includes('volumeWeight'));assert.equal(catalog.labelFor('volumeWeight'),'Volume · Weight (fondu du rendu)');assert.equal(catalog.actionGroup('volumeWeight'),'Rendu');assert.deepEqual(catalog.actionFields('volumeWeight').map(f=>f.key),['value','duration']);
 resetSequences();
 const night=global({weight:0,colorAdjustments:true,postExposure:-2}),lamp=thing('Lamp',{sequences:[{enabled:true,event:'start',instructions:[{type:'volumeWeight',targetId:night.id,value:1,duration:.5}]}]}),rock=thing('Rock',{sequences:[{enabled:true,event:'start',instructions:[{type:'volumeWeight',value:1}]}]});
 const entities=[night,lamp],ctx={mode:'3d',playing:true,entities,keys:new Set(),pressedKeys:new Set(),player:null};
 for(let i=0;i<5;i++)updateSequences(.05,ctx);assert.ok(night.volume.weight>.3&&night.volume.weight<.7,'fading: '+night.volume.weight);
 for(let i=0;i<10;i++)updateSequences(.05,ctx);assert.equal(night.volume.weight,1);assert.equal(sequenceRuntime.errors.length,0,JSON.stringify(sequenceRuntime.errors));
 assert.equal(volume.resolveVolumes(entities,[0,2,0],{post:legacy}).post.postExposure,-2);
 // On an object without a Volume: a clear error, nothing else.
 entities.push(rock);for(let i=0;i<3;i++)updateSequences(.05,ctx);assert.ok(sequenceRuntime.errors.some(e=>/Volume requis sur la cible/.test(JSON.stringify(e))),JSON.stringify(sequenceRuntime.errors));
 resetSequences();
});
