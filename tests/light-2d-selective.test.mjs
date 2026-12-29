import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LIGHT2D_LAYERS,DEFAULT_LIGHT2D_TARGETS,LIGHT2D_OBJECT_LAYERS,defaultLight2d,light2dSettings,light2dTargets,lightLayerOf2d,lightsForLayer2d,layerLit2d,lightSegments2d} from '../js/core/light-2d.js';

/** A canvas context that records the calls the light segments make. */
const fakeContext=(name,log)=>{const transform={a:2,b:0,c:0,d:2,e:0,f:0};let current=transform;const canvas={width:40,height:30,name};
 const ctx=new Proxy({canvas,lineWidth:1,globalAlpha:1,globalCompositeOperation:'source-over',fillStyle:'#000'},{get(t,k){
  if(k in t)return t[k];
  if(k==='getTransform')return ()=>current;
  if(k==='setTransform')return (...a)=>{current=typeof a[0]==='object'?a[0]:{a:a[0],b:a[1],c:a[2],d:a[3],e:a[4],f:a[5]}};
  if(k==='createRadialGradient'||k==='createConicGradient')return ()=>({addColorStop(){}});
  return (...args)=>{if(k==='drawImage')log.push(name+'<-'+args[0].name)}},set(t,k,v){t[k]=v;return true}});return ctx};

test('Light 2D targets: known layers, default excludes background, effects and HUD',()=>{
 assert.deepEqual(LIGHT2D_LAYERS,['background','tilemaps','sprites','props','effects','hud']);
 assert.deepEqual(DEFAULT_LIGHT2D_TARGETS,['tilemaps','sprites','props']);
 assert.deepEqual(light2dSettings(defaultLight2d()).targets,['tilemaps','sprites','props'],'an older light without targets keeps lighting the world');
 assert.deepEqual(light2dTargets(['hud','nope','background','hud']),['background','hud']);
 assert.deepEqual(light2dTargets([]),[],'a light can target nothing');
 assert.deepEqual(LIGHT2D_OBJECT_LAYERS,['auto','background','tilemaps','sprites','props','effects','hud','unlit']);
});

test('each renderer finds its light layer; the object can choose one',()=>{
 assert.equal(lightLayerOf2d({tilemap2d:{}}),'tilemaps');
 assert.equal(lightLayerOf2d({spriteRenderer2d:{}}),'sprites');
 assert.equal(lightLayerOf2d({particleSystem:{}}),'effects');
 assert.equal(lightLayerOf2d({uiCanvas:{}}),'hud');assert.equal(lightLayerOf2d({camera2d:{}}),'hud');
 assert.equal(lightLayerOf2d({},{hud:true}),'hud','a World Space Canvas is HUD');
 assert.equal(lightLayerOf2d({lightLayer2d:'props'}),'props');assert.equal(lightLayerOf2d({tilemap2d:{},lightLayer2d:'background'}),'background');
 assert.equal(lightLayerOf2d({lightLayer2d:'unlit'}),'unlit');assert.equal(lightLayerOf2d({lightLayer2d:'auto',tilemap2d:{}}),'tilemaps');
 assert.equal(lightLayerOf2d({lightLayer2d:'bogus'}),'sprites');
});

test('lights per layer: HUD and unlit stay unlit by default, a light can opt in the background',()=>{
 const scene=[{id:1,light2d:{...defaultLight2d('global')}},{id:2,light2d:{...defaultLight2d(),targets:['background','sprites']}},{id:3,light2d:{...defaultLight2d(),enabled:false,targets:['hud']}},{id:4}];
 assert.deepEqual(lightsForLayer2d(scene,'sprites').map(o=>o.id),[1,2]);
 assert.deepEqual(lightsForLayer2d(scene,'tilemaps').map(o=>o.id),[1]);
 assert.deepEqual(lightsForLayer2d(scene,'background').map(o=>o.id),[2]);
 assert.equal(layerLit2d(scene,'hud'),false,'HUD is excluded by default (the disabled light does not count)');
 assert.equal(layerLit2d(scene,'effects'),false);assert.equal(layerLit2d(scene,'unlit'),false);
});

test('light segments keep draw order: one offscreen layer per run of renderers lit by the same lights',()=>{
 const log=[],screen=fakeContext('screen',log),world=fakeContext('world',log),light=fakeContext('light',log),scratch=fakeContext('scratch',log);
 const entities=[{id:1,light2d:{...defaultLight2d('global')}},{id:2,light2d:{...defaultLight2d(),targets:['props']}}];
 const seg=lightSegments2d({entities,screen,layer:()=>world,light:()=>light,scratch:()=>scratch,view:{x:0,y:0,zoom:1,scale:2,width:40,height:30}});
 assert.equal(seg.use('background'),screen,'no light targets the background: drawn straight on the screen');
 assert.equal(seg.use('tilemaps'),world);assert.equal(seg.use('sprites'),world,'tilemaps and sprites share the global light: same segment');
 assert.deepEqual(world.getTransform(),screen.getTransform(),'the layer draws with the screen transform');
 assert.equal(seg.flushes,0);
 assert.equal(seg.use('props'),world,'props add the spot: a new segment');assert.equal(seg.flushes,1);
 assert.equal(seg.use('hud'),screen,'HUD goes to the screen, unlit');assert.equal(seg.flushes,2);
 assert.equal(seg.use('hud'),screen);seg.flush();seg.flush();assert.equal(seg.flushes,2,'flush is idempotent');
 assert.equal(log.filter(l=>l==='screen<-world').length,2,'each lit segment is put on the screen once');
});

test('a scene without a light targeting a layer draws it exactly as before',()=>{
 const log=[],screen=fakeContext('screen',log);
 const seg=lightSegments2d({entities:[{id:1}],screen,layer:()=>{throw Error('no layer')},light:()=>{throw Error('no map')},scratch:()=>{throw Error('no scratch')},view:{x:0,y:0,zoom:1,scale:1,width:1,height:1}});
 for(const layer of LIGHT2D_LAYERS)assert.equal(seg.use(layer),screen);seg.flush();assert.deepEqual(log,[]);
});

test('renderer: background, renderers, décor and effects each go through their light layer; HUD drawn after',()=>{
 const src=readFileSync(new URL('../js/core/renderer.js',import.meta.url),'utf8');
 assert.ok(src.indexOf("lightLayer('background');if(live)drawCameraBackground2d")>0);
 assert.match(src,/lightLayer\(lightLayerOf2d\(o,\{hud:worldUi2d\.has\(o\.id\)\}\)\)/);
 assert.match(src,/isoProps\.shift\(\);lightLayer\('props'\)/);
 assert.match(src,/lightLayer\(l\);drawFx2d\(ctx,c,w,h,state\.playing\?effectEntities:\[\],\{particle:p=>particleVisible\(p\)&&layerOf\(p\)===l,ring:particleVisible,extras:l==='effects'\}\)/,'particles drawn in their emitter\'s light layer');
 assert.match(src,/byLightLayer2d\(drawVideoPlayers2d\);byLightLayer2d\(drawEffectRenderers2d\);byLightLayer2d\(drawTextMeshes2d\)/,'deferred passes per object layer, not the last renderer\'s');
 assert.ok(src.indexOf("lightLayer(l);drawFx2d")<src.indexOf('drawGame(over'),'the screen HUD is drawn after every lit layer');
});

test('drawFx2d draws only the particles asked for; rings, shields and shake once',async()=>{
 const {drawFx2d,fxRuntime}=await import('../js/core/fx-runtime.js');
 const calls=[];const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):(...a)=>calls.push(k),set:(t,k,v)=>{t[k]=v;return true}});
 const saved={p:fxRuntime.particles,r:fxRuntime.rings,s:fxRuntime.shake};
 fxRuntime.particles=[{mode:'2d',x:0,y:0,age:0,life:1,size:2,color:'#ffffff',ownerId:1},{mode:'2d',x:5,y:0,age:0,life:1,size:2,color:'#ffffff',ownerId:2}];
 fxRuntime.rings=[{mode:'2d',x:0,y:0,age:0,life:1,color:'#ffffff',radius:4}];fxRuntime.shake=0;
 const count=only=>{calls.length=0;drawFx2d(ctx,{x:0,y:0,zoom:1},10,10,[],only);return calls.filter(k=>k==='arc').length};
 assert.equal(count(null),3,'2 particles + 1 ring');
 assert.equal(count({particle:p=>p.ownerId===1,extras:false}),1);
 assert.equal(count({particle:p=>p.ownerId===2,extras:true}),2);
 Object.assign(fxRuntime,{particles:saved.p,rings:saved.r,shake:saved.s});
});
