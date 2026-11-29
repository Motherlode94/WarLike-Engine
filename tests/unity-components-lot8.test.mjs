// Lot 8 · Engine + Editor: Halo, Text Mesh, UI Shadow, UI Outline.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {componentChoices,addObjectComponent} from '../js/core/component-definitions.js';
import {haloDiscs,defaultHalo,drawEffectRenderers2d,effectComponentIds} from '../js/core/effect-renderers.js';
import {defaultTextMesh,textMeshStyle,textMeshPivot,textMeshKey,textMeshBlock,textMeshQuad,textMeshActive,rasterizeTextMesh,drawTextMeshes2d,textMeshFont,TEXT_MESH_RASTER} from '../js/core/text-mesh.js';
import {uiEffectStyle,defaultUiShadow,defaultUiOutline} from '../js/core/ui-layout-components.js';
import {sceneCreateItems} from '../js/core/editor-create-catalog.js';
import {defaultParticleSystem,particleSystemSettings,particleSystemEmission,particleSystemFxOptions,particleSystemActive} from '../js/core/particle-system.js';
import {fxRuntime,resetFxRuntime,tickFxRuntime} from '../js/core/fx-runtime.js';
import {defaultMeshShadows,shadowCasting,receivesShadows} from '../js/core/unity-misc-components.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
// Records what a 2D context is asked to draw.
function fakeContext(){
 const calls=[],state={font:'',fillStyle:'',globalAlpha:1,textAlign:'',textBaseline:'',globalCompositeOperation:'source-over'},stack=[];
 const ctx=new Proxy(state,{get(target,key){
  if(key in target)return target[key];
  if(key==='measureText')return text=>({width:String(text).length*parseFloat(target.font.match(/(\d+(?:\.\d+)?)px/)?.[1]||10)*.5});
  if(key==='createRadialGradient')return (...a)=>{const g={args:a,stops:[],addColorStop(o,c){g.stops.push([o,c])}};calls.push(['gradient',g]);return g};
  if(key==='save')return ()=>stack.push({...target});
  if(key==='restore')return ()=>Object.assign(target,stack.pop());
  return (...args)=>calls.push([key,...args,{font:target.font,fillStyle:target.fillStyle,alpha:target.globalAlpha,align:target.textAlign,composite:target.globalCompositeOperation}]);
 }});
 return {ctx,calls};
}

test('the four components are offered in 2D and 3D and are added with their defaults',()=>{
 for(const mode of ['2d','3d']){const ids=componentChoices(mode).map(c=>c.id);for(const id of ['halo','textMesh','uiShadow','uiOutline','particleSystem'])assert.ok(ids.includes(id),mode+' '+id)}
 assert.ok(componentChoices('3d').some(c=>c.id==='meshShadows')&&!componentChoices('2d').some(c=>c.id==='meshShadows'),'Mesh Renderer shadows are 3D only');
 const o={id:1,name:'Lamp',x:0,y:0,w:64,h:64,legacyExtension:{keep:true},unknownComponent:{a:1}};
 for(const id of ['halo','textMesh','uiShadow','uiOutline'])addObjectComponent(o,id,'3d');
 assert.deepEqual(o.halo,defaultHalo());assert.deepEqual(o.textMesh,defaultTextMesh());assert.deepEqual(o.uiShadow,defaultUiShadow());assert.deepEqual(o.uiOutline,defaultUiOutline());
 assert.deepEqual(o.legacyExtension,{keep:true});assert.deepEqual(o.unknownComponent,{a:1},'unknown data preserved');
 assert.ok(effectComponentIds.includes('halo'));
 const browser=read('js/ui/component-browser.js');assert.match(browser,/Mesh:\['textMesh'\]/);assert.match(browser,/'lensFlare','halo'\]/);assert.match(browser,/'rectMask2d','uiShadow','uiOutline'\]/);
});

test('Halo: one disc per enabled halo, sized and tinted by the component',()=>{
 const scene=[{id:1,x:100,y:200,w:64,h:64,halo:{...defaultHalo(),size:128,color:'#ff0000',intensity:2}},{id:2,x:0,y:0,w:10,h:10,halo:{...defaultHalo(),enabled:false}},{id:3,x:0,y:0,w:10,h:10,enabled:false,halo:defaultHalo()},{id:4,x:0,y:0,w:10,h:10,halo:{...defaultHalo(),size:0}},{id:5,x:0,y:0,w:10,h:10}];
 const discs=haloDiscs(scene,'2d');assert.equal(discs.length,1);
 assert.deepEqual(discs[0].center,[132,232,0]);assert.equal(discs[0].radius,128);assert.deepEqual(discs[0].color,[1,0,0]);assert.equal(discs[0].alpha,.9);
 assert.equal(haloDiscs([{id:1,x:0,y:0,w:64,h:64,depth3d:64,elevation3d:2,halo:defaultHalo()}],'3d')[0].center[2],2*64+32,'3D: centred at the object height');
 assert.deepEqual(haloDiscs([{id:1,x:0,y:0,halo:{size:'x',intensity:1}}],'2d'),[],'invalid size: nothing drawn, no error');
 const {ctx,calls}=fakeContext();drawEffectRenderers2d(ctx,scene);
 const gradient=calls.find(c=>c[0]==='gradient')[1];assert.deepEqual(gradient.args,[132,232,0,132,232,128]);assert.match(gradient.stops[0][1],/^rgba\(255,0,0,0\.9\)$/);assert.match(gradient.stops[1][1],/,0\)$/);
 assert.equal(calls.find(c=>c[0]==='fill').at(-1).composite,'lighter','additive glow');
 const none=fakeContext();drawEffectRenderers2d(none.ctx,[{id:9,x:0,y:0,w:1,h:1}]);assert.equal(none.calls.length,0,'scenes without effects draw nothing');
});

test('Text Mesh: settings are normalised and never throw',()=>{
 const s=textMeshStyle({text:'A\\nBB\nCCC',characterSize:48,color:'#12AB34',anchor:'lowerRight',alignment:'right',fontStyle:'boldItalic',lineSpacing:1.5,opacity:.5});
 assert.deepEqual(s.lines,['A','BB','CCC']);assert.equal(s.color,'#12ab34');assert.deepEqual([s.characterSize,s.anchor,s.alignment,s.fontStyle,s.lineSpacing,s.opacity],[48,'lowerRight','right','boldItalic',1.5,.5]);
 const bad=textMeshStyle({text:null,characterSize:'big',color:'red',anchor:'nowhere',alignment:5,fontStyle:'wide',lineSpacing:-3,opacity:9});
 assert.deepEqual([bad.lines,bad.characterSize,bad.color,bad.anchor,bad.alignment,bad.fontStyle,bad.lineSpacing,bad.opacity],[[''],1,'#ffffff','middleCenter','center','normal',.5,1]);
 assert.equal(textMeshStyle({text:'x'.repeat(999)}).lines[0].length,256);assert.equal(textMeshStyle({text:Array(99).fill('l').join('\n')}).lines.length,32);
 assert.equal(textMeshActive({textMesh:defaultTextMesh()}),true);assert.equal(textMeshActive({textMesh:{...defaultTextMesh(),text:''}}),false);assert.equal(textMeshActive({enabled:false,textMesh:defaultTextMesh()}),false);assert.equal(textMeshActive({}),false);
 assert.match(textMeshFont(s,64),/^italic 700 64px /);assert.match(textMeshFont(textMeshStyle({}),10),/^500 10px /);
 // Colour and opacity do not need a new texture; text, style and anchor do.
 const base=textMeshStyle(defaultTextMesh());assert.equal(textMeshKey(base),textMeshKey({...base,color:'#000000',opacity:.2,characterSize:99}));
 assert.notEqual(textMeshKey(base),textMeshKey({...base,lines:['Other']}));assert.notEqual(textMeshKey(base),textMeshKey({...base,anchor:'upperLeft'}));
 assert.deepEqual(textMeshBlock({characterSize:32,lineSpacing:1.5,lines:['a','b','c']},4),{width:128,height:32+48*2,lineHeight:48});
});

test('Text Mesh: the quad puts the anchor on the object and maps the texture upright',()=>{
 assert.deepEqual(textMeshPivot('middleCenter'),[.5,.5]);assert.deepEqual(textMeshPivot('upperLeft'),[0,0]);assert.deepEqual(textMeshPivot('lowerRight'),[1,1]);assert.deepEqual(textMeshPivot('??'),[.5,.5]);
 const centre=textMeshQuad('middleCenter');assert.equal(centre.vertices.length,36);assert.equal(centre.uvs.length,12);
 const xs=[],ys=[];for(let i=0;i<36;i+=6){xs.push(centre.vertices[i]);ys.push(centre.vertices[i+1]);assert.deepEqual([...centre.vertices.slice(i+3,i+6)],[0,0,-1])}
 assert.deepEqual([Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)],[-.5,.5,-.5,.5]);
 const corner=textMeshQuad('upperLeft'),cx=[],cy=[];for(let i=0;i<36;i+=6){cx.push(corner.vertices[i]);cy.push(corner.vertices[i+1])}
 assert.deepEqual([Math.min(...cx),Math.max(...cx),Math.min(...cy),Math.max(...cy)],[0,1,-1,0],'text hangs below and right of an upper-left anchor');
 // Top of the quad (largest y) samples the top row of the raster (v = 0).
 for(let v=0;v<6;v++)assert.equal(centre.uvs[v*2+1],centre.vertices[v*6+1]>0?0:1);
});

test('Text Mesh: raster and 2D drawing use the same lines, alignment and style',()=>{
 const canvases=[],create=(w,h)=>{const f=fakeContext();const c={width:w,height:h,getContext:()=>f.ctx,calls:f.calls};canvases.push(c);return c};
 const style=textMeshStyle({text:'Shop\nOpen',alignment:'left',fontStyle:'bold'}),raster=rasterizeTextMesh(style,create);
 const texts=raster.canvas.calls.filter(c=>c[0]==='fillText');assert.deepEqual(texts.map(c=>c[1]),['Shop','Open']);
 assert.equal(texts[1][3]-texts[0][3],TEXT_MESH_RASTER,'one raster line apart');assert.equal(texts[0].at(-1).align,'left');assert.equal(texts[0].at(-1).fillStyle,'#ffffff','white: tinted at draw time');
 assert.ok(raster.widthEm>2&&raster.heightEm>2);assert.equal(raster.canvas.width,Math.round(raster.widthEm*TEXT_MESH_RASTER));
 const {ctx,calls}=fakeContext();
 drawTextMeshes2d(ctx,[{id:1,x:100,y:50,w:20,h:10,rotation:90,textMesh:{...defaultTextMesh(),text:'Hi',color:'#ff8800',opacity:.5,characterSize:20}},{id:2,x:0,y:0,visible:false,textMesh:defaultTextMesh()},{id:3,x:0,y:0,textMesh:{...defaultTextMesh(),enabled:false}},{id:4,x:0,y:0}]);
 assert.deepEqual(calls.filter(c=>c[0]==='translate').map(c=>c.slice(1,3)),[[110,55]]);assert.equal(calls.filter(c=>c[0]==='rotate').length,1);
 const drawn=calls.filter(c=>c[0]==='fillText');assert.equal(drawn.length,1);assert.equal(drawn[0][1],'Hi');assert.deepEqual([drawn[0].at(-1).fillStyle,drawn[0].at(-1).alpha],['#ff8800',.5]);assert.match(drawn[0].at(-1).font,/20px/);
 // Centred anchor: the single line is centred on the object.
 assert.deepEqual(drawn[0].slice(2,4),[0,0]);
});

test('UI Shadow and Outline become CSS; objects without them are left alone',()=>{
 assert.deepEqual(uiEffectStyle({},'text'),{textShadow:'',filter:''});assert.deepEqual(uiEffectStyle(undefined,'panel'),{textShadow:'',filter:''});
 assert.deepEqual(uiEffectStyle({uiShadow:{...defaultUiShadow(),enabled:false}},'text'),{textShadow:'',filter:''});
 const shadow=uiEffectStyle({uiShadow:{...defaultUiShadow(),effectColor:'#102030',effectAlpha:.25,distanceX:2,distanceY:-3}},'text');
 assert.equal(shadow.textShadow,'2px 3px 0 rgba(16,32,48,0.25)','Unity Y up → screen Y down');assert.equal(shadow.filter,'');
 const panel=uiEffectStyle({uiShadow:defaultUiShadow()},'button');assert.equal(panel.textShadow,'');assert.equal(panel.filter,'drop-shadow(1px 1px 0 rgba(0,0,0,0.5))');
 const outline=uiEffectStyle({uiOutline:{...defaultUiOutline(),distanceX:2,distanceY:-2}},'text').textShadow.split(', ');
 assert.deepEqual(outline.map(s=>s.split(' ').slice(0,2).join(' ')),['2px 2px','2px -2px','-2px 2px','-2px -2px']);
 assert.equal(uiEffectStyle({uiShadow:defaultUiShadow(),uiOutline:defaultUiOutline()},'image').filter.match(/drop-shadow/g).length,5);
 assert.match(uiEffectStyle({uiShadow:{effectColor:'nope',effectAlpha:7,distanceX:9999,distanceY:'x'}},'text').textShadow,/^64px 1px 0 rgba\(0,0,0,1\)$/,'bad values are clamped');
});

test('Editor: creation entries and renderer wiring',()=>{
 assert.ok(sceneCreateItems.flatMap(g=>g.items.map(i=>i[0])).includes('text-mesh'));
 const menu=read('js/ui/unity-menubar.js');assert.match(menu,/componentObject\('Halo','halo','Halo'\)/);assert.match(menu,/createItem\('Text Mesh','text-mesh','3d'\)/);assert.match(menu,/createItem\('Text Mesh','text-mesh','2d'\)/);
 const view=read('js/core/viewport-3d.js');assert.match(view,/if\(textMeshActive\(o\)\)\{/);assert.match(view,/&&!textMeshActive\(o\)\)\{/,'never frustum-culled on the carrier bounds');assert.match(view,/alphaMode:'BLEND',unlit:true/);assert.match(view,/gl\.deleteTexture\(entry\.mesh\.texture\)/,'unused text textures are freed');
 assert.match(read('js/core/renderer.js'),/drawEffectRenderers2d\(ctx,state\.entities\);drawTextMeshes2d\(ctx,state\.entities\);/);
 assert.match(read('js/core/ui-game-overlay.js'),/uiEffectStyle\(effectOwners\.get\(item\.id\),e\.kind\)/);
 assert.match(read('js/core/effect-renderers.js'),/Halos: camera-facing additive discs/);
});

test('Particle System: delay, rate, bursts, duration, looping and Max Particles',()=>{
 // 1/16 s frames and 16 particles per second: one particle per frame, exact in binary.
 const base=particleSystemSettings({...defaultParticleSystem(),rateOverTime:16,burstCount:5,duration:1,startDelay:.5,maxParticles:1000});
 const run=(settings,frames,alive=0)=>{const t={time:0,accumulator:0,cycle:-1};let total=0;for(let i=0;i<frames;i++)total+=particleSystemEmission(settings,t,.0625,alive);return total};
 assert.equal(run(base,7),0,'nothing during Start Delay');
 assert.equal(run(base,23),5+16,'one cycle: its burst plus one particle per frame');
 assert.equal(run(base,55),3*5+48,'looping: a burst at the start of each cycle');
 const once={...base,looping:false};assert.equal(run(once,160),5+16,'not looping: stops after Duration');
 assert.equal(run({...base,maxParticles:8},55,8),0,'Max Particles reached: no emission');
 const t={time:0,accumulator:0,cycle:-1};assert.equal(particleSystemEmission({...base,startDelay:0,maxParticles:3},t,.05,1),2,'never more than the room left');
 // Play On Awake off waits for playing:true; playing:false stops and rewinds.
 const idle=particleSystemSettings({...defaultParticleSystem(),playOnAwake:false,burstCount:4});assert.equal(run(idle,32),0);
 assert.ok(run(particleSystemSettings({...defaultParticleSystem(),playOnAwake:false,playing:true,burstCount:4}),16)>=4);
 const stopped={time:3,accumulator:.5,cycle:2};assert.equal(particleSystemEmission(particleSystemSettings({...defaultParticleSystem(),playing:false}),stopped,.05),0);assert.deepEqual(stopped,{time:0,accumulator:0,cycle:-1});
 // A long frame cannot dump an unbounded number of particles.
 const hitch={time:0,accumulator:0,cycle:-1};assert.ok(particleSystemEmission(particleSystemSettings({...defaultParticleSystem(),rateOverTime:500,maxParticles:1600}),hitch,5)<=126);
});

test('Particle System: settings are clamped and mapped onto the FX particles',()=>{
 const s=particleSystemSettings({startSize:13,startSpeed:135,startLifetime:1.6,gravityModifier:1,shape:'sphere',angle:30,direction:45,startColor:'#FF0000',endColor:'bad',sizeOverLifetime:'grow',fadeOut:false,collision:true});
 const fx=particleSystemFxOptions(s,'3d');
 assert.equal(fx.scale,2);assert.equal(Math.round(fx.speed*fx.scale*.675),135,'average speed is Start Speed');assert.equal(fx.lifetime,2);assert.ok(Math.abs(fx.gravity-627.84)<1e-9);
 assert.deepEqual([fx.shape,fx.spread,fx.direction,fx.mode,fx.collision,fx.color,fx.endColor],['burst',60,45,'3d',true,'#FF0000','#FF0000']);
 assert.equal(fx.sizeCurve.at(-1).value,1);assert.equal(fx.alphaCurve.at(-1).value,1);
 assert.equal(particleSystemFxOptions(particleSystemSettings({}),'2d').shape,'cone');
 const wild=particleSystemSettings({duration:-1,startLifetime:999,startSize:0,maxParticles:1e9,rateOverTime:-5,burstCount:'x',shape:'star',sizeOverLifetime:7,angle:400});
 assert.deepEqual([wild.duration,wild.startLifetime,wild.startSize,wild.maxParticles,wild.rateOverTime,wild.burstCount,wild.shape,wild.sizeOverLifetime,wild.angle],[.05,8,.5,1600,0,0,'cone','shrink',90]);
 assert.equal(particleSystemActive({particleSystem:defaultParticleSystem()}),true);assert.equal(particleSystemActive({enabled:false,particleSystem:defaultParticleSystem()}),false);assert.equal(particleSystemActive({particleSystem:{enabled:false}}),false);
});

test('Particle System: the runtime emits real particles, owned by the object and capped',()=>{
 resetFxRuntime();
 const emitter={id:7,x:100,y:100,w:32,h:32,particleSystem:{...defaultParticleSystem(),rateOverTime:40,burstCount:10,maxParticles:25,startLifetime:4,startColor:'#00ff00'}},plain={id:8,x:0,y:0,w:32,h:32};
 for(let i=0;i<20;i++)tickFxRuntime([emitter,plain],.05,'2d');
 const mine=fxRuntime.particles.filter(p=>p.ownerId===7);assert.equal(mine.length,25,'Max Particles');assert.equal(fxRuntime.particles.length,25,'objects without the component emit nothing');
 assert.ok(mine.every(p=>p.color==='#00ff00'&&p.mode==='2d'));assert.ok(mine.some(p=>p.x!==116||p.y!==116),'they move');
 assert.ok(mine.every(p=>p.vy<=0),'default cone points up in 2D');
 emitter.particleSystem.enabled=false;const before=fxRuntime.particles.length;for(let i=0;i<10;i++)tickFxRuntime([emitter],.05,'2d');assert.ok(fxRuntime.particles.length<=before,'disabled: no new particle');
 resetFxRuntime();
 const three={id:9,x:0,y:0,w:64,h:64,depth3d:64,elevation3d:1,particleSystem:{...defaultParticleSystem(),burstCount:6,rateOverTime:0}};tickFxRuntime([three],.05,'3d');
 assert.equal(fxRuntime.particles.length,6);assert.ok(fxRuntime.particles.every(p=>p.mode==='3d'&&p.z>=64));resetFxRuntime();
});

test('Mesh Renderer shadows: Cast Shadows and Receive Shadows, with the older flag still honoured',()=>{
 assert.equal(shadowCasting({}),'on');assert.equal(receivesShadows({}),true);
 assert.equal(shadowCasting({castShadows:false}),'off','older per-object flag');
 assert.equal(shadowCasting({meshShadows:{...defaultMeshShadows(),castShadows:'off'}}),'off');assert.equal(shadowCasting({meshShadows:{...defaultMeshShadows(),castShadows:'shadowsOnly'}}),'shadowsOnly');
 assert.equal(shadowCasting({meshShadows:{enabled:false,castShadows:'off'}}),'on','a disabled component changes nothing');assert.equal(shadowCasting({meshShadows:{castShadows:'weird'}}),'on');
 assert.equal(receivesShadows({meshShadows:{...defaultMeshShadows(),receiveShadows:false}}),false);assert.equal(receivesShadows({meshShadows:{enabled:false,receiveShadows:false}}),true);
 const view=read('js/core/viewport-3d.js');
 assert.match(view,/const casting=shadowCasting\(o\);if\(casting==='off'\)inShadow=false;else if\(casting==='shadowsOnly'\)shadowOnly=true;/);
 assert.match(view,/const lit=unshadowed&&shadowsLive;if\(lit\)gl\.uniform1i\(u\.shadowEnabled,0\);/);assert.match(view,/if\(lit\)gl\.uniform1i\(u\.shadowEnabled,1\);/);
 assert.match(view,/instancingActive&&!unshadowed&&/,'unshadowed meshes are not batched with shadowed ones');
 assert.match(read('js/ui/unity-menubar.js'),/componentObject\('Particle System','particleSystem','Particle System'\)/);
 assert.match(view,/o\.fxEmitter\?\.preview\|\|o\.particleSystem\?\.preview/);assert.match(read('js/core/renderer.js'),/o\.fxEmitter\?\.preview\|\|o\.particleSystem\?\.preview/);
});
