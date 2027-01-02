// Relieving the browser: editor frame pacing, dynamic resolution, WebGL context
// loss recovery, undo history memory budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFramePacer,installEditorActivity,activityEvents} from '../js/core/frame-pacing.js';
import {createDynamicResolution,resolutionSteps} from '../js/core/dynamic-resolution.js';
import {contextLossAction,installContextRecovery,contextLossMessages,readReloadHistory} from '../js/core/webgl-context-recovery.js';
import {trimHistory,HISTORY_BUDGET_CHARS} from '../js/core/history.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('editor pacing: full rate while active, about ten images per second at rest',()=>{
 const pacer=createFramePacer({activeMs:1500,idleIntervalMs:100});let drawn=0;
 pacer.activity(0);
 for(let t=0;t<1500;t+=16)if(pacer.shouldRender(t))drawn++;
 assert.equal(drawn,94,'every frame during the active window');
 drawn=0;for(let t=1500;t<4500;t+=16)if(pacer.shouldRender(t))drawn++;
 assert.ok(drawn>=26&&drawn<=31,'about 10 per second at rest, got '+drawn);
 // First input: the very next frame is drawn, and full rate resumes.
 pacer.activity(4500);drawn=0;for(let t=4500;t<5000;t+=16)if(pacer.shouldRender(t))drawn++;assert.equal(drawn,32);
 // Animating (preview, drag) keeps full rate without input; a window without focus is at rest even after input.
 const b=createFramePacer();drawn=0;for(let t=0;t<1000;t+=16)if(b.shouldRender(t,{animating:true}))drawn++;assert.equal(drawn,63);
 const c=createFramePacer();c.activity(0);drawn=0;for(let t=0;t<1000;t+=16)if(c.shouldRender(t,{focused:false}))drawn++;assert.ok(drawn<=11);
 assert.equal(createFramePacer().shouldRender(NaN),true,'an unusable clock never blocks drawing');
 // Two views sharing the pacer each keep their own ten images per second.
 const two=createFramePacer();let a=0,b2=0;for(let t=0;t<3000;t+=16){if(two.shouldRender(t,{view:'3d'}))a++;if(two.shouldRender(t,{view:'2d'}))b2++}assert.ok(a>=26&&b2>=26,'neither view starves the other: '+a+' / '+b2);
 const s=pacer.stats();assert.ok(s.rendered>0&&s.skipped>0);
});

test('editor pacing listens to input and scene changes, and is never applied to Play or built games',()=>{
 const win={listeners:{},addEventListener(type,fn){this.listeners[type]=fn}},doc={listeners:{},addEventListener(type,fn){this.listeners[type]=fn}};
 const pacer=createFramePacer();let clock=0;assert.equal(installEditorActivity(win,doc,pacer,()=>clock),true);
 for(const type of activityEvents)assert.equal(typeof win.listeners[type],'function',type);
 for(let t=16;t<3000;t+=16)pacer.shouldRender(t);clock=3000;doc.listeners['warlike:change']();assert.equal(pacer.shouldRender(3001),true);assert.equal(pacer.shouldRender(3017),true,'a scene change wakes the view');
 assert.equal(installEditorActivity(null,null),false);
 const view=viewport3dSource(),two=read('js/core/renderer.js');
 assert.match(view,/editorPacing\.enabled&&!state\.playing&&!globalThis\.__WARLIKE_BUILD__&&!document\.hidden&&!editorPacer\.shouldRender\(/);
 assert.match(two,/editorPacing\.enabled&&!state\.playing&&!globalThis\.__WARLIKE_BUILD__&&!editorPacer\.shouldRender\(/);
 assert.match(view,/hasAnimationEditorPreviews\(\)/);assert.match(view,/o\.particleSystem\?\.preview/);
});

test('dynamic resolution: steps down when slow, back up when there is room',()=>{
 const d=createDynamicResolution();let now=0;const run=(ms,seconds)=>{for(let t=0;t<seconds*1000;t+=ms){now+=ms;d.update(ms,now)}return d.scale};
 assert.equal(run(16,3),1,'a smooth game keeps full resolution');
 assert.equal(run(40,1.5),.85,'slow for over a second: one step down');
 // The reduction helped (40 → 22 ms): kept. Still a little slow? No: 22 ms is inside the comfort band.
 assert.equal(run(22,4),.85);assert.equal(d.locked,false);
 assert.equal(run(40,1.4),.7,'slow again: a second step down');assert.equal(run(30,2),.7,'30 ms after 40 ms: it helped, kept');
 // Room again: goes back up, but only after a growing delay (no flicker between two steps).
 assert.equal(run(10,8),.7,'the up delay has doubled twice (20 s)');assert.equal(run(10,14),.85);assert.equal(d.locked,false);
 assert.deepEqual([...resolutionSteps],[1,.85,.7,.55]);
 const floor=createDynamicResolution({minGain:-10});now=0;const slow=(ms,seconds)=>{for(let t=0;t<seconds*1000;t+=ms){now+=ms;floor.update(ms,now)}return floor.scale};
 assert.equal(slow(60,30),.55,'never below the last step');
});

test('dynamic resolution: gives up when fewer pixels do not help (30 Hz display, CPU-bound game)',()=>{
 const d=createDynamicResolution();let now=0;const run=(ms,seconds)=>{for(let t=0;t<seconds*1000;t+=ms){now+=ms;d.update(ms,now)}return d.scale};
 run(33.3,1.5);assert.equal(d.scale,.85);
 run(33.3,3);assert.equal(d.scale,1,'no gain: the reduction is undone');assert.equal(d.locked,true);
 run(33.3,20);assert.equal(d.scale,1,'and the scaler stays out of the way');
 // One long frame is a pause (tab switch, loading), not slowness.
 const e=createDynamicResolution();now=0;for(let i=0;i<40;i++){now+=16;e.update(16,now);if(i%10===5){now+=3000;e.update(3000,now)}}assert.equal(e.scale,1);
 // A machine that needs a second per image is slow, not paused: the scaler acts.
 const slow=createDynamicResolution();now=0;for(let i=0;i<6;i++){const ms=slow.scale===1?1300:950;now+=ms;slow.update(ms,now)}assert.equal(slow.scale,.85,'sustained very long frames count, and the gain is seen');assert.equal(slow.locked,false);
 const stuck=createDynamicResolution();now=0;for(let i=0;i<12;i++){now+=1300;stuck.update(1300,now)}assert.deepEqual([stuck.scale,stuck.locked],[1,true],'no gain on a very slow machine either: undone');
 assert.equal(e.update(-5,1),1);assert.equal(e.update(16,NaN),1);
 e.update(40,1);e.reset();assert.deepEqual([e.scale,e.locked],[1,false]);
 const view=viewport3dSource();
 assert.match(view,/if\(state\.playing&&workspace\.mode==='3d'&&view3d\.dynamicResolution!==false&&gameIsRunning\(\)\)\{view3d\.renderScale=(?:vp\.)?dynamicResolution\.update\(frameMs,now\)\}/,'Play only, with a switch');
 assert.match(view,/\(window\.devicePixelRatio\|\|1\)\*\(view3d\.renderScale\|\|1\)/);
});

test('WebGL context loss: a game reloads itself (bounded), the editor saves and asks',()=>{
 assert.equal(contextLossAction({build:false,history:[1,2,3],now:10}).action,'prompt','the editor never reloads unasked');
 const first=contextLossAction({build:true,history:[],now:1000});assert.deepEqual(first,{action:'reload',history:[1000]});
 assert.equal(contextLossAction({build:true,history:[1000],now:2000}).action,'reload');
 assert.equal(contextLossAction({build:true,history:[1000,2000],now:3000}).action,'give-up','no reload loop');
 assert.equal(contextLossAction({build:true,history:[1000,2000],now:200000}).action,'reload','old reloads are forgotten');
 assert.equal(contextLossAction({build:true,history:'junk',now:5}).action,'reload');
 // Wiring on a canvas.
 const fakeDoc=()=>{const made=[],el=tag=>({tag,style:{},dataset:{},children:[],textContent:'',setAttribute(k,v){this[k]=v},append(...c){this.children.push(...c)},remove(){}});return {made,createElement:t=>{const e=el(t);made.push(e);return e},getElementById:()=>null,body:{children:[],append(e){this.children.push(e)}}}};
 const make=(build,stored='[]')=>{const handlers={},data=new Map([['warlike.webgl.reloads',stored]]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},doc=fakeDoc(),calls={lost:[],reloads:0,prevented:0};
  installContextRecovery({addEventListener:(t,f)=>{handlers[t]=f}},{build,doc,storage,now:()=>5000,onLost:a=>calls.lost.push(a),reload:()=>calls.reloads++});return {handlers,storage,doc,calls,banner:()=>doc.body.children.at(-1),button:()=>doc.made.find(e=>e.tag==='button')}};
 const editor=make(false);editor.handlers.webglcontextlost({preventDefault(){editor.calls.prevented++}});
 assert.equal(editor.calls.prevented,1,'preventDefault lets the browser restore the context');assert.deepEqual(editor.calls.lost,['prompt']);
 assert.equal(editor.banner().role,'alert');assert.equal(editor.banner().children[0].textContent,contextLossMessages.prompt);
 assert.equal(editor.calls.reloads,0);editor.button().onclick();assert.equal(editor.calls.reloads,1,'reload on click only');
 const game=make(true);game.handlers.webglcontextlost({preventDefault(){}});assert.deepEqual(game.calls.lost,['reload']);assert.deepEqual(readReloadHistory(game.storage),[5000]);assert.equal(game.button(),undefined,'a reloading game shows no button');
 const looping=make(true,'[4000,4500]');looping.handlers.webglcontextlost({});assert.deepEqual(looping.calls.lost,['give-up']);assert.equal(looping.banner().children[0].textContent,contextLossMessages['give-up']);assert.ok(looping.button(),'the player can still reload by hand');
 assert.equal(installContextRecovery(null),false);
 const view=viewport3dSource();assert.match(view,/if\(view3d\.contextLost\)return(?: null)?;/);assert.match(view,/installContextRecovery\(canvas,\{build:!!globalThis\.__WARLIKE_BUILD__/);
 assert.match(read('js/editor.js'),/addEventListener\('warlike:webgl-context-lost',\(\)=>\{try\{if\(hub\.projectId&&!state\.playing\)saveProject\(\)\}/);
});

test('undo history: oldest steps are dropped beyond the memory budget, never the last two',()=>{
 const entries=Array.from({length:10},(_,i)=>({label:'s'+i,snapshot:'x'.repeat(100)}));
 assert.equal(trimHistory(entries,1000),0);assert.equal(entries.length,10);
 assert.equal(trimHistory(entries,450),6);assert.deepEqual(entries.map(e=>e.label),['s6','s7','s8','s9']);
 assert.equal(trimHistory(entries,1),2);assert.deepEqual(entries.map(e=>e.label),['s8','s9'],'the current step and the one before stay, whatever their size');
 assert.ok(HISTORY_BUDGET_CHARS>=8_000_000);
 const prefabs=[{snapshot:'a',librarySize:100},{snapshot:'b'},{snapshot:'c'},{snapshot:'d'}];
 assert.equal(trimHistory(prefabs,4),1,'count removed prefabs and release their cost on eviction');
 assert.deepEqual(prefabs.map(e=>e.snapshot),['b','c','d']);
 assert.match(read('js/core/history.js'),/entries\.push\(\{label,snapshot,removedPrefabs,librarySize:removedPrefabs\?JSON\.stringify\(removedPrefabs\)\.length:0\}\);if\(entries\.length>limit\)entries\.shift\(\);trimHistory\(entries\);history\(\)\.cursor=entries\.length-1/);
});

test('opaque Hub blocks previews and demand rendering wakes each view independently',()=>{
 let covered=true;
 const pacer=createFramePacer({activeMs:180,idleIntervalMs:Infinity,covered:()=>covered});
 pacer.activity(0);
 for(const view of ['2d','3d'])assert.equal(pacer.shouldRender(10,{view,animating:true}),false);
 covered=false;
 for(const view of ['2d','3d']){
  assert.equal(pacer.shouldRender(500,{view}),true);
  assert.equal(pacer.shouldRender(60000,{view}),false);
  assert.equal(pacer.shouldRender(60001,{view,animating:true}),true);
 }
 pacer.activity(61000);
 for(const view of ['2d','3d']){
  assert.equal(pacer.shouldRender(61001,{view,focused:false}),true);
  assert.equal(pacer.shouldRender(61300,{view}),false);
 }
});

test('late catalog images and animation frames wake a resting editor',async()=>{
 const {catalog,imageFor,spriteFrameFor}=await import('../js/assets/catalog.js');
 const {editorPacer}=await import('../js/core/frame-pacing.js');
 const previous=globalThis.Image,images=[];
 globalThis.Image=class{set src(value){assert.equal(typeof this.onload,'function');images.push(this)}};
 const asset={id:'late-image-test',spriteUrl:'base.png',frames:{walk:['frame.png']}};
 catalog.push(asset);
 try{
  imageFor(asset.id);
  spriteFrameFor(asset.id,'walk',0,true);
  assert.equal(images.length,2);
  for(const image of images){
   editorPacer.shouldRender(performance.now()+1000);
   assert.equal(editorPacer.shouldRender(performance.now()+2000),false);
   image.onload();
   assert.equal(editorPacer.shouldRender(performance.now()+3000),true);
  }
 }finally{
  catalog.pop();
  if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;
 }
});

test('severe GPU pressure, recovery on a 60 Hz display, and CPU-bound rollback',()=>{
 const d=createDynamicResolution();let now=0;
 const run=(ms,count)=>{for(let i=0;i<count;i++){now+=ms;d.update(ms,now)}return d.scale};
 assert.equal(run(70,21),.7);
 assert.equal(run(25,75),.7);
 assert.equal(run(1000/60,750),.85);
 d.reset();
 assert.equal(run(70,21),.7);
 assert.equal(run(70,30),1);
 assert.equal(d.locked,true);
});
