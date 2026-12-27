// Lot 8 · Engine + Editor: Halo, Text Mesh, UI Shadow, UI Outline.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {componentChoices,addObjectComponent} from '../js/core/component-definitions.js';
import {haloDiscs,defaultHalo,drawEffectRenderers2d,effectComponentIds} from '../js/core/effect-renderers.js';
import {defaultTextMesh,textMeshStyle,textMeshPivot,textMeshKey,textMeshBlock,textMeshQuad,textMeshActive,rasterizeTextMesh,drawTextMeshes2d,textMeshFont,TEXT_MESH_RASTER} from '../js/core/text-mesh.js';
import {uiEffectStyle,defaultUiShadow,defaultUiOutline} from '../js/core/ui-layout-components.js';
import {sceneCreateItems} from '../js/core/editor-create-catalog.js';
import {defaultParticleSystem,particleSystemSettings,particleSystemEmission,particleSystemActive,spawnParticle,ageParticle,parseParticleBursts,playParticleSystem,stopParticleSystem,emitParticles} from '../js/core/particle-system.js';
import {fxRuntime,resetFxRuntime,tickFxRuntime} from '../js/core/fx-runtime.js';
import {defaultMeshShadows,shadowCasting,receivesShadows} from '../js/core/unity-misc-components.js';
import {createInstanceBatches3d} from '../js/core/instancing-3d.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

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
 const view=viewport3dSource();assert.match(view,/if\(textMeshActive\(o\)\)\{/);assert.match(view,/&&!textMeshActive\(o\)\)\{/,'never frustum-culled on the carrier bounds');assert.match(view,/alphaMode:'BLEND',unlit:true/);assert.match(view,/gl\.deleteTexture\(entry\.mesh\.texture\)/,'unused text textures are freed');
 assert.match(read('js/core/renderer.js'),/byLightLayer2d\(drawEffectRenderers2d\);byLightLayer2d\(drawTextMeshes2d\);/);assert.match(read('js/core/renderer.js'),/const byLightLayer2d=draw=>\{if\(!light2dLayers\)\{draw\(ctx,state\.entities\);return\}/,'without Light 2D: one call with every object, as before');
 assert.match(read('js/core/ui-game-overlay.js'),/uiEffectStyle\(effectOwners\.get\(item\.id\),e\.kind,/);
 assert.match(read('js/core/effect-renderers.js'),/Halos: camera-facing additive discs/);
});

test('Particle System: delay, rate, bursts, duration, looping and Max Particles',()=>{
 // 1/16 s frames and 16 particles per second: one particle per frame, exact in binary.
 const base=particleSystemSettings({...defaultParticleSystem(),rateOverTime:16,burstCount:5,duration:1,startDelay:.5,maxParticles:1000});
 const run=(settings,frames,alive=0)=>{const t={time:0,accumulator:0,cycle:-1};let total=0;for(let i=0;i<frames;i++)total+=particleSystemEmission(settings,t,.0625,alive);return total};
 assert.equal(run(base,7),0,'nothing during Start Delay');
 assert.equal(run(base,23),5+15,'only elapsed active time after Start Delay contributes');
 assert.equal(run(base,55),3*5+47,'looping: a burst at the start of each cycle');
 const once={...base,looping:false};assert.equal(run(once,160),5+16,'not looping: stops after Duration');
 assert.equal(run({...base,maxParticles:8},55,8),0,'Max Particles reached: no emission');
 const t={time:0,accumulator:0,cycle:-1};assert.equal(particleSystemEmission({...base,startDelay:0,maxParticles:3},t,.05,1),2,'never more than the room left');
 // Play On Awake off waits for playing:true; playing:false stops and rewinds.
 const idle=particleSystemSettings({...defaultParticleSystem(),playOnAwake:false,burstCount:4});assert.equal(run(idle,32),0);
 assert.ok(run(particleSystemSettings({...defaultParticleSystem(),playOnAwake:false,playing:true,burstCount:4}),16)>=4);
 const stopped={time:3,accumulator:.5,cycle:2};assert.equal(particleSystemEmission(particleSystemSettings({...defaultParticleSystem(),playing:false}),stopped,.05),0);assert.deepEqual(stopped,{time:0,accumulator:0,cycle:-1,distance:0});
 // A long frame cannot dump an unbounded number of particles.
 const hitch={time:0,accumulator:0,cycle:-1};assert.ok(particleSystemEmission(particleSystemSettings({...defaultParticleSystem(),rateOverTime:500,maxParticles:1600}),hitch,5)<=126);
});

const seeded=(seed=1)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
test('Particle System: settings are clamped; older data without the new fields keeps its behaviour',()=>{
 const wild=particleSystemSettings({duration:-1,startLifetime:999,startSize:0,maxParticles:1e9,rateOverTime:-5,burstCount:'x',shape:'star',sizeOverLifetime:7,angle:400,axis:'sideways',simulationSpace:'moon',radius:-4,drag:99});
 assert.deepEqual([wild.duration,wild.lifetime,wild.size,wild.maxParticles,wild.rateOverTime,wild.bursts,wild.shape,wild.sizeOverLifetime,wild.angle,wild.axis,wild.simulationSpace,wild.radius,wild.drag],[.05,[8,8],[.5,.5],1600,0,[],'cone','shrink',90,'up','world',0,10]);
 // Data saved before this lot: no max values, no radius, no bursts list.
 const old=particleSystemSettings({enabled:true,startLifetime:1.5,startSpeed:60,startSize:8,burstCount:4,shape:'sphere'});
 assert.deepEqual([old.lifetime,old.speed,old.size,old.bursts,old.radius,old.simulationSpace,old.prewarm],[[1.5,1.5],[60,60],[8,8],[{time:0,count:4}],0,'world',false]);
 assert.deepEqual(particleSystemSettings({startSpeed:100,startSpeedMax:40}).speed,[40,100],'the two constants are ordered');
 assert.equal(particleSystemActive({particleSystem:defaultParticleSystem()}),true);assert.equal(particleSystemActive({enabled:false,particleSystem:defaultParticleSystem()}),false);assert.equal(particleSystemActive({particleSystem:{enabled:false}}),false);
 assert.deepEqual(parseParticleBursts('0.5:20 ; 0:10 ; bad ; 2:-3 ; 1:5:9'),[{time:0,count:10},{time:.5,count:20}]);assert.deepEqual(parseParticleBursts(null),[]);
});

test('Particle System: exact Start values, or a value between the two constants',()=>{
 const pose={x:100,y:200,z:64,rotation:0};
 const exact=particleSystemSettings({...defaultParticleSystem(),startSpeed:120,startLifetime:2,startSize:12,startColor:'#ff0000',endColor:'#0000ff',gravityModifier:1,drag:2,collision:true,angle:0});
 const p=spawnParticle(exact,pose,'2d',seeded(),7);
 assert.deepEqual([p.life,p.size,p.color,p.endColor,p.drag,p.collision,p.ownerId,p.mode,p.age,p.anchorId],[2,12,'#ff0000','#0000ff',2,true,7,'2d',0,null]);
 assert.ok(Math.abs(Math.hypot(p.vx,p.vy)-120)<1e-9,'Start Speed is exact');assert.ok(Math.abs(p.gravity-627.84)<1e-9);
 assert.ok(Math.abs(p.vx)<1e-9&&p.vy<0,'2D default direction −90° is up the screen');
 const ranged=particleSystemSettings({...defaultParticleSystem(),startSpeed:50,startSpeedMax:150,startLifetime:1,startLifetimeMax:3,startSize:4,startSizeMax:20}),rng=seeded(5);
 const many=Array.from({length:200},()=>spawnParticle(ranged,pose,'2d',rng));
 const span=f=>[Math.min(...many.map(f)),Math.max(...many.map(f))],speed=span(q=>Math.hypot(q.vx,q.vy)),life=span(q=>q.life),size=span(q=>q.size);
 assert.ok(speed[0]>=50-1e-9&&speed[1]<=150+1e-9&&speed[1]-speed[0]>60);assert.ok(life[0]>=1&&life[1]<=3&&life[1]-life[0]>1);assert.ok(size[0]>=4&&size[1]<=20&&size[1]-size[0]>8);
 assert.equal(spawnParticle(particleSystemSettings({...defaultParticleSystem(),simulationSpace:'local'}),pose,'2d',seeded(),7).anchorId,7);
 assert.equal(spawnParticle(particleSystemSettings({...defaultParticleSystem(),sizeOverLifetime:'grow',fadeOut:false}),pose,'2d',seeded()).sizeCurve.at(-1).value,1);
});

test('Particle System shapes in 2D: cone, circle, box, edge, and the object rotation',()=>{
 const pose={x:0,y:0,z:0,rotation:0},make=(extra,rotation=0,count=300)=>{const s=particleSystemSettings({...defaultParticleSystem(),...extra}),rng=seeded(3);return Array.from({length:count},()=>spawnParticle(s,{...pose,rotation},'2d',rng))};
 const angleOf=p=>Math.atan2(p.vy,p.vx)*180/Math.PI;
 const cone=make({shape:'cone',angle:30,direction:0});assert.ok(cone.every(p=>Math.abs(angleOf(p))<=30+1e-6));assert.ok(Math.max(...cone.map(angleOf))>20&&Math.min(...cone.map(angleOf))<-20);
 const turned=make({shape:'cone',angle:0,direction:0},90);assert.ok(turned.every(p=>Math.abs(angleOf(p)-90)<1e-6),'the emitter rotation turns the cone');
 const ring=make({shape:'circle',radius:50,emitFromShell:true});assert.ok(ring.every(p=>Math.abs(Math.hypot(p.x,p.y)-50)<1e-6));assert.ok(ring.every(p=>p.x*p.vx+p.y*p.vy>0),'moving outwards');
 const disc=make({shape:'circle',radius:50});assert.ok(disc.every(p=>Math.hypot(p.x,p.y)<=50+1e-6));assert.ok(disc.some(p=>Math.hypot(p.x,p.y)<25));
 const box=make({shape:'box',boxWidth:200,boxHeight:40,direction:-90});assert.ok(box.every(p=>Math.abs(p.x)<=100+1e-6&&Math.abs(p.y)<=20+1e-6&&p.vy<0&&Math.abs(p.vx)<1e-6));assert.ok(Math.max(...box.map(p=>p.x))>70);
 const edge=make({shape:'edge',radius:80,direction:-90});assert.ok(edge.every(p=>Math.abs(p.y)<1e-6&&Math.abs(p.x)<=80+1e-6&&p.vy<0));
});

test('Particle System shapes in 3D: axis up / forward / down, sphere, box',()=>{
 const pose={x:0,y:0,z:640,rotation:0},make=(extra,rotation=0)=>{const s=particleSystemSettings({...defaultParticleSystem(),startSpeed:100,...extra}),rng=seeded(9);return Array.from({length:300},()=>spawnParticle(s,{...pose,rotation},'3d',rng))};
 const up=make({shape:'cone',angle:20,axis:'up'});assert.ok(up.every(p=>p.vz>=100*Math.cos(20*Math.PI/180)-1e-6),'within 20° of straight up');assert.ok(up.every(p=>Math.abs(Math.hypot(p.vx,p.vy,p.vz)-100)<1e-6));
 const down=make({shape:'cone',angle:0,axis:'down'});assert.ok(down.every(p=>Math.abs(p.vz+100)<1e-6));
 // Forward follows the facing used by the rest of the engine (rotation 0 looks along +y on the ground).
 const forward=make({shape:'cone',angle:0,axis:'forward'});assert.ok(forward.every(p=>Math.abs(p.vx)<1e-6&&Math.abs(p.vy-100)<1e-6&&Math.abs(p.vz)<1e-6));
 const turned=make({shape:'cone',angle:0,axis:'forward'},90);assert.ok(turned.every(p=>Math.abs(p.vx+100)<1e-6&&Math.abs(p.vy)<1e-6));
 const ball=make({shape:'sphere',radius:100,emitFromShell:true});assert.ok(ball.every(p=>Math.abs(Math.hypot(p.x,p.y,p.z-640)-100)<1e-6));assert.ok(ball.some(p=>p.vz>50)&&ball.some(p=>p.vz<-50)&&ball.some(p=>p.vx>50));
 const box=make({shape:'box',boxWidth:100,boxHeight:300,boxDepth:20,axis:'up'});assert.ok(box.every(p=>Math.abs(p.x)<=50+1e-6&&Math.abs(p.y)<=150+1e-6&&Math.abs(p.z-640)<=10+1e-6&&p.vz===100));
 const low=spawnParticle(particleSystemSettings({...defaultParticleSystem(),shape:'sphere',radius:500,emitFromShell:true}),{x:0,y:0,z:0,rotation:0},'3d',seeded(2));assert.ok(low.z>=0,'never below the ground');
});

test('Particle System: timed bursts, rate over distance, prewarm ageing',()=>{
 const s=particleSystemSettings({...defaultParticleSystem(),rateOverTime:0,duration:1,bursts:'0:3 ; 0.5:7',maxParticles:1000});
 const t={time:0,accumulator:0,cycle:-1},out=[];for(let i=0;i<32;i++)out.push(particleSystemEmission(s,t,.0625,0));
 assert.deepEqual(out.map((c,i)=>c?[i,c]:null).filter(Boolean),[[0,3],[7,7],[15,3],[23,7],[31,3]],'each burst at its time, every cycle');
 const trail=particleSystemSettings({...defaultParticleSystem(),rateOverTime:0,rateOverDistance:.5,maxParticles:1000}),tt={time:0,accumulator:0,cycle:-1};
 assert.equal(particleSystemEmission(trail,tt,.0625,0,0),0,'standing still: nothing');assert.equal(particleSystemEmission(trail,tt,.0625,0,10),5,'10 units × 0.5');
 assert.equal(particleSystemEmission(trail,tt,.0625,0,1),0);assert.equal(particleSystemEmission(trail,tt,.0625,0,1),1,'fractions accumulate');
 assert.ok(particleSystemEmission(trail,{time:0,accumulator:0,cycle:-1},.0625,0,1e9)<=64,'a teleport cannot flood the scene');
 const p=ageParticle({x:0,y:0,z:100,vx:10,vy:0,vz:0,gravity:20,life:4,mode:'3d',age:0},2);
 assert.deepEqual([p.x,p.z,p.vz,p.age],[20,60,-40,2]);
 const q=ageParticle({x:0,y:0,z:0,vx:0,vy:0,vz:0,gravity:10,life:1,mode:'2d',age:0},9);assert.ok(q.age<1&&q.y>0,'aged at most to the end of its life; 2D gravity pulls down the screen');
});

test('Particle System: the runtime emits real particles, capped, and obeys Play / Stop / Emit',()=>{
 resetFxRuntime();
 const emitter={id:7,x:100,y:100,w:32,h:32,particleSystem:{...defaultParticleSystem(),rateOverTime:40,burstCount:10,maxParticles:25,startLifetime:4,startColor:'#00ff00'}},plain={id:8,x:0,y:0,w:32,h:32},authored=JSON.stringify(emitter);
 for(let i=0;i<20;i++)tickFxRuntime([emitter,plain],.05,'2d');
 const mine=fxRuntime.particles.filter(p=>p.ownerId===7);assert.equal(mine.length,25,'Max Particles');assert.equal(fxRuntime.particles.length,25,'objects without the component emit nothing');
 assert.ok(mine.every(p=>p.color==='#00ff00'&&p.mode==='2d'&&p.vy<=0));assert.ok(mine.some(p=>p.y<116),'they move up');
 assert.equal(JSON.stringify(emitter),authored,'the object data is never written to');
 stopParticleSystem(emitter);fxRuntime.particles.length=0;for(let i=0;i<10;i++)tickFxRuntime([emitter],.05,'2d');assert.equal(fxRuntime.particles.length,0,'Stop: no emission');
 emitParticles(emitter,6);tickFxRuntime([emitter],.05,'2d');assert.equal(fxRuntime.particles.length,6,'Emit(6) works while stopped');
 fxRuntime.particles.length=0;playParticleSystem(emitter);tickFxRuntime([emitter],.05,'2d');assert.ok(fxRuntime.particles.length>=10,'Play restarts the cycle: the burst fires again');
 assert.equal(JSON.stringify(emitter),authored);
 resetFxRuntime();
 // Play On Awake off: silent until Play.
 const waiting={id:11,x:0,y:0,w:32,h:32,particleSystem:{...defaultParticleSystem(),playOnAwake:false,burstCount:5}};for(let i=0;i<5;i++)tickFxRuntime([waiting],.05,'2d');assert.equal(fxRuntime.particles.length,0);
 playParticleSystem(waiting);tickFxRuntime([waiting],.05,'2d');assert.ok(fxRuntime.particles.length>=5);resetFxRuntime();
 // Simulation Space local: living particles follow the emitter; world: they stay.
 for(const [space,expected] of [['local',1000],['world',0]]){
  const mover={id:20,x:0,y:0,w:32,h:32,particleSystem:{...defaultParticleSystem(),simulationSpace:space,rateOverTime:0,burstCount:1,startSpeed:0,startLifetime:5}};
  tickFxRuntime([mover],.05,'2d');const p=fxRuntime.particles[0],x0=p.x;mover.x+=1000;tickFxRuntime([mover],.05,'2d');assert.equal(p.x-x0,expected,space);resetFxRuntime();
 }
 // Prewarm: the first frame already shows a cycle's worth of particles, at different ages.
 const warm={id:30,x:0,y:0,w:32,h:32,particleSystem:{...defaultParticleSystem(),prewarm:true,rateOverTime:20,startLifetime:1,duration:5}};tickFxRuntime([warm],.05,'2d');
 assert.ok(fxRuntime.particles.length>=18,'about Rate × Lifetime');assert.ok(new Set(fxRuntime.particles.map(p=>p.age.toFixed(2))).size>5);resetFxRuntime();
 const three={id:9,x:0,y:0,w:64,h:64,depth3d:64,elevation3d:1,particleSystem:{...defaultParticleSystem(),burstCount:6,rateOverTime:0}};tickFxRuntime([three],.05,'3d');
 assert.equal(fxRuntime.particles.length,6);assert.ok(fxRuntime.particles.every(p=>p.mode==='3d'&&p.z>=64&&p.vz>0),'3D default: upwards');resetFxRuntime();
});

test('Mesh Renderer shadows: Cast Shadows and Receive Shadows, with the older flag still honoured',()=>{
 assert.equal(shadowCasting({}),'on');assert.equal(receivesShadows({}),true);
 assert.equal(shadowCasting({castShadows:false}),'off','older per-object flag');
 assert.equal(shadowCasting({meshShadows:{...defaultMeshShadows(),castShadows:'off'}}),'off');assert.equal(shadowCasting({meshShadows:{...defaultMeshShadows(),castShadows:'shadowsOnly'}}),'shadowsOnly');
 assert.equal(shadowCasting({meshShadows:{enabled:false,castShadows:'off'}}),'on','a disabled component changes nothing');assert.equal(shadowCasting({meshShadows:{castShadows:'weird'}}),'on');
 assert.equal(receivesShadows({meshShadows:{...defaultMeshShadows(),receiveShadows:false}}),false);assert.equal(receivesShadows({meshShadows:{enabled:false,receiveShadows:false}}),true);
 const view=viewport3dSource();
 assert.match(view,/const casting=shadowCasting\(o\);if\(casting==='off'\)inShadow=false;else if\(casting==='shadowsOnly'\)shadowOnly=true;/);
 assert.match(view,/const lit=unshadowed&&shadowsLive;if\(lit\)gl\.uniform1i\(u\.shadowEnabled,0\);/);assert.match(view,/if\(lit\)gl\.uniform1i\(u\.shadowEnabled,1\);/);
 assert.match(view,/\(\)=>drawSingle\(\),unshadowed,vertices\);return\}/,'the renderer passes both shadow reception and exact pose to the batch');
 const batches=createInstanceBatches3d(),mesh={},pose=new Float32Array(6);
 const add=(unshadowed,vertices)=>batches.add(mesh,.5,0,true,false,[0,0,0],[1,1,1],[0,0,0,1],[1,1,1,1],()=>{},unshadowed,vertices);
 const lit=add(false,pose),unlit=add(true,pose);
 assert.notEqual(lit,unlit,'unshadowed meshes are batched apart from shadowed ones');
 assert.equal(add(false,pose),lit,'matching shadow settings and exact poses share a batch');
 assert.notEqual(add(false,new Float32Array(6)),lit,'independent pose buffers remain separate');
 assert.deepEqual(batches.list().map(batch=>[batch.unshadowed,batch.count]),[[false,2],[true,1],[false,1]]);
 assert.match(view,/const lit=batch\.unshadowed&&shadowsLive;/);
 assert.match(read('js/ui/unity-menubar.js'),/componentObject\('Particle System','particleSystem','Particle System'\)/);
 assert.match(view,/o\.fxEmitter\?\.preview\|\|o\.particleSystem\?\.preview/);assert.match(read('js/core/renderer.js'),/o\.fxEmitter\?\.preview\|\|o\.particleSystem\?\.preview/);
});

test('Deeper: Blueprint instructions, UI effects follow the Canvas scale, Text Mesh fonts',async()=>{
 const {sequenceInstructions}=await import('../js/core/logic-sequences.js'),catalog=read('js/core/blueprint-catalog.js');
 for(const id of ['playParticles','stopParticles','emitParticles']){assert.ok(sequenceInstructions.includes(id),id);assert.ok(catalog.includes(id+":'Particle System"),id+' has a label')}
 assert.match(catalog,/'Particules':\['playParticles','stopParticles','emitParticles'\]/);
 assert.match(read('js/core/logic-sequences.js'),/if\(!targetObject\.particleSystem\)throw Error\('Particle System requis sur la cible'\)/);
 assert.equal(uiEffectStyle({uiShadow:{...defaultUiShadow(),distanceX:2,distanceY:-4}},'text',.5).textShadow,'1px 2px 0 rgba(0,0,0,0.5)');
 assert.equal(uiEffectStyle({uiShadow:defaultUiShadow()},'text',NaN).textShadow,'1px 1px 0 rgba(0,0,0,0.5)','an unusable scale is ignored');
 assert.match(read('js/core/ui-game-overlay.js'),/uiEffectStyle\(effectOwners\.get\(item\.id\),e\.kind,canvasScaleOf\(item\.canvasId\)\)/);
 assert.match(textMeshFont(textMeshStyle({font:'mono'}),20),/monospace$/);assert.match(textMeshFont(textMeshStyle({font:'serif',fontStyle:'bold'}),20),/^700 20px Georgia/);
 assert.equal(textMeshStyle({font:'comic'}).font,'sans');assert.equal(textMeshStyle({}).font,'sans','older Text Mesh data keeps the sans font');
 assert.notEqual(textMeshKey(textMeshStyle({text:'a',font:'serif'})),textMeshKey(textMeshStyle({text:'a'})),'a font change needs a new texture');
 const batches=(await import('../js/core/instancing-3d.js')).createInstanceBatches3d(),mesh={count:36};
 batches.add(mesh,.7,0,true,false,[0,0,0],[1,1,1],[0,0,0,1],[1,1,1,1],()=>{});batches.add(mesh,.7,0,true,false,[1,0,0],[1,1,1],[0,0,0,1],[1,1,1,1],()=>{},true);
 assert.deepEqual(batches.list().map(b=>[b.count,b.unshadowed]),[[1,false],[1,true]]);
});
