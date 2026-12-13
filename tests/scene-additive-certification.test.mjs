import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gameProject} from '../js/core/game-project.js';
import {gameSession,resetGameSession,queueScene,queueUnloadScene,applySessionChange,loadedScenes,captureGameSave,validateGameSave,setActiveScene} from '../js/core/game-session.js';
import {sequenceRuntime,purgeSequenceState} from '../js/core/logic-sequences.js';
import {SCENE_KEY_FIELD,AUTHORED_ID_FIELD} from '../js/core/scene-instance.js';

const rich=(id,extra={})=>({id,name:'O'+id,type:'object',x:id,y:0,w:8,h:8,
 animatorController:{controllerId:'c1',state:'Run',time:.4,parameters:{speed:2,grounded:true}},
 fxEmitter:{enabled:true,preset:'smoke',rate:12,seed:7},audioClip:'door',audioLoop:true,audioInterval:2.5,
 sequence:{event:'start',instructions:[{type:'emitSignal',value:'hello'}]},blueprintComponents:[{id:'bp1',enabled:true,sequence:{event:'update',instructions:[]}}],
 unknownLegacyComponent:{keep:[1,2,{deep:true}]},...extra});
const level=()=>[rich(1),rich(2,{parentId:1}),rich(3,{targetId:2})];
const setup=()=>{
 gameProject.scenes=['a','b','c'].map(id=>({id,name:id.toUpperCase(),entities:level(),camera:{x:0,y:0}}));
 gameProject.activeSceneId='a';resetGameSession();
 return {entities:JSON.parse(JSON.stringify(gameProject.scenes[0].entities)),globals:{score:3},fired:new Set(['once'])};
};
const add=(ctx,id)=>{queueScene(id,{mode:'additive'});return applySessionChange(ctx)};
const alive=ctx=>ctx.entities.filter(o=>!o._sequenceDestroyed);
const strip=list=>list.map(o=>{const c={...o};delete c[SCENE_KEY_FIELD];delete c[AUTHORED_ID_FIELD];delete c._persistOrigin;return c});

test('A multi-scene save restores every scene, owner, id, active scene and counter',()=>{
 const ctx=setup();add(ctx,'b');add(ctx,'c');setActiveScene('c#1');
 const save=JSON.parse(JSON.stringify(captureGameSave(ctx)));
 assert.equal(save.sceneSet.instances.length,3);assert.equal(save.sceneId,'c');assert.ok(!JSON.stringify(save.entities).includes('_sceneKey'));
 // A new session, as after a reload of the page.
 resetGameSession();const fresh={entities:[],globals:{},fired:new Set()};
 gameSession.pending={kind:'restore',data:validateGameSave(save)};assert.equal(applySessionChange(fresh).kind,'restore');
 assert.deepEqual(loadedScenes().map(i=>[i.key,i.sceneId,i.active]),[['a#1','a',false],['b#1','b',false],['c#1','c',true]]);
 assert.deepEqual(fresh.entities.map(o=>[o.id,o[SCENE_KEY_FIELD],o[AUTHORED_ID_FIELD]]),ctx.entities.map(o=>[o.id,o[SCENE_KEY_FIELD],o[AUTHORED_ID_FIELD]]));
 assert.deepEqual(strip(fresh.entities),strip(ctx.entities),'every object, component and reference is identical');
 assert.equal(gameSession.currentSceneId,'c');
 // The restored session behaves: unload, then load again with fresh ids; a second save/restore is a fixed point.
 queueUnloadScene('b#1',fresh.entities);applySessionChange(fresh);
 const next=add(fresh,'b');const used=fresh.entities.map(o=>o.id);assert.equal(new Set(used).size,used.length);assert.ok(next.loaded.every(id=>id>9),'ids of the unloaded scene are not reused');
 const again=JSON.parse(JSON.stringify(captureGameSave({...fresh,entities:alive(fresh)})));assert.deepEqual(again.sceneSet.instances.map(i=>i.key),['a#1','c#1','b#2']);
});

test('Objects, animations, particles, audio and unknown components survive the round trip untouched',()=>{
 const ctx=setup();add(ctx,'b');
 const save=JSON.parse(JSON.stringify(captureGameSave(ctx)));resetGameSession();const fresh={entities:[],globals:{},fired:new Set()};
 gameSession.pending={kind:'restore',data:validateGameSave(save)};applySessionChange(fresh);
 for(const o of fresh.entities){assert.deepEqual(o.animatorController,{controllerId:'c1',state:'Run',time:.4,parameters:{speed:2,grounded:true}});
  assert.equal(o.fxEmitter.seed,7);assert.equal(o.audioInterval,2.5);assert.deepEqual(o.unknownLegacyComponent,{keep:[1,2,{deep:true}]});assert.equal(o.blueprintComponents[0].id,'bp1')}
 // References were remapped inside the renumbered scene before saving, and stay consistent after restoring.
 const b=fresh.entities.filter(o=>o[SCENE_KEY_FIELD]==='b#1');assert.equal(b[1].parentId,b[0].id);assert.equal(b[2].targetId,b[1].id);
});

test('A corrupt, incomplete or foreign scene list is refused and nothing is half-restored',()=>{
 const ctx=setup();add(ctx,'b');const good=JSON.parse(JSON.stringify(captureGameSave(ctx)));
 const mutate=fn=>{const c=JSON.parse(JSON.stringify(good));fn(c);return c};
 const cases={'version':c=>{c.sceneSet.version=2},'no active':c=>{c.sceneSet.instances.forEach(i=>{i.active=false})},'two active':c=>{c.sceneSet.instances.forEach(i=>{i.active=true})},
  'active mismatch':c=>{c.sceneId='b'},'unknown owner key':c=>{c.sceneSet.owners[0][1]='zz#9'},'unknown owner id':c=>{c.sceneSet.owners[0][0]=999},'duplicate owner':c=>{c.sceneSet.owners.push([...c.sceneSet.owners[0]])},
  'duplicate key':c=>{c.sceneSet.instances[1].key=c.sceneSet.instances[0].key},'too many':c=>{c.sceneSet.instances=Array.from({length:17},(_,i)=>({key:'x#'+i,sceneId:'a',mode:'additive',loadOrder:i,active:i===0}))},
  'bad counters':c=>{c.sceneSet.nextId=0},'prototype key':c=>{c.sceneSet.opened=JSON.parse('{"__proto__":1}')},'not an object':c=>{c.sceneSet='x'}};
 for(const [name,fn] of Object.entries(cases))assert.throws(()=>validateGameSave(mutate(fn)),/Scènes sauvegardées invalides|Sauvegarde incompatible|invalide/,name);
 assert.doesNotThrow(()=>validateGameSave(mutate(()=>{})));
 // A save from before SCENE.ADD (no scene list) is still accepted unchanged.
 const old=mutate(c=>{delete c.sceneSet});assert.doesNotThrow(()=>validateGameSave(old));
});

test('Repeated loads and unloads leave no object, instance, queue or id collision behind',()=>{
 const ctx=setup();const base=alive(ctx).length;let lastMax=0;
 for(let i=0;i<60;i++){
  const id='bc'[i%2];const change=add(ctx,id);assert.equal(loadedScenes().length,2);
  const maxId=Math.max(...change.loaded);assert.ok(maxId>lastMax,'ids only grow');lastMax=maxId;
  queueUnloadScene(loadedScenes()[1].key,ctx.entities);applySessionChange(ctx);ctx.entities=alive(ctx);
  assert.equal(ctx.entities.length,base,'cycle '+i);assert.equal(loadedScenes().length,1);assert.equal(gameSession.unloads.length,0);
  assert.equal(new Set(ctx.entities.map(o=>o.id)).size,base);
 }
 assert.deepEqual(Object.keys(gameSession.sceneSet.opened).sort(),['a','b','c']);
});

test('purgeSequenceState forgets every runtime entry of removed objects (all key shapes) and nothing else',()=>{
 const rt=sequenceRuntime;
 rt.jobs=[{objectId:7,sequenceKey:7,steps:[],index:0},{objectId:8,sequenceKey:8,steps:[],index:0}];
 rt.inside=new Set(['7','7:blueprint:bp1','8']);rt.fired=new Set([7,'7:extra:0',8]);
 rt.cooldowns=new Map([['start:7',Infinity],['busy:7:blueprint:bp1',1],['inside-ok:7',1],['start:8',Infinity]]);
 rt.observed=new Map([['visible:7:extra:1',true],['visible:8',false]]);rt.customPayloads=new Map([['7',{}],['8',{}]]);
 rt.signalActors=new Map([['door',7],['gate',8]]);rt.interactions=[{objectId:7},{actorId:7},{objectId:8}];rt.pressed=new Set(['a','space']);
 const purged=purgeSequenceState([7]);
 assert.equal(purged,13);assert.deepEqual(rt.jobs.map(j=>j.objectId),[8]);assert.deepEqual([...rt.inside],['8']);assert.deepEqual([...rt.fired],[8]);
 assert.deepEqual([...rt.cooldowns.keys()],['start:8']);assert.deepEqual([...rt.observed.keys()],['visible:8']);assert.deepEqual([...rt.customPayloads.keys()],['8']);
 assert.deepEqual([...rt.signalActors],[['gate',8]]);assert.deepEqual(rt.interactions,[{objectId:8}]);assert.deepEqual([...rt.pressed],['a','space'],'keyboard state is not scene state');
 assert.equal(purgeSequenceState([]),0);
 rt.jobs=[];rt.inside.clear();rt.fired.clear();rt.cooldowns.clear();rt.observed.clear();rt.customPayloads.clear();rt.signalActors.clear();rt.interactions=[];rt.pressed.clear();
});

test('Audio timers follow their object (source check) and the unload handler uses the purge',()=>{
 const audio=readFileSync(new URL('../js/core/audio-sources.js',import.meta.url),'utf8'),seq=readFileSync(new URL('../js/core/logic-sequences.js',import.meta.url),'utf8');
 assert.match(audio,/for\(const id of \[\.\.\.last\.keys\(\)\]\)if\(!liveIds\.has\(id\)\)last\.delete\(id\)/);assert.match(audio,/dopplerState\.keys\(\)/);
 assert.match(seq,/change\?\.kind==='unload'[\s\S]*purgeSequenceState\(change\.removed\)/);
});

test('Native WarScript: Scene.Load stays single by default, "additive" adds, Scene.Unload removes the latest copy',async()=>{
 const {WarScriptRuntime}=await import('../js/core/war-script-runtime.js');
 const run=(source,ctx={})=>{const entity={id:1,name:'P',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'s',name:'S.wls',source}]};const calls=[];
  const rt=new WarScriptRuntime();rt.update(.02,{mode:'2d',entities:[entity],project:{scripts:[],scenes:[{id:'next'},{id:'ui'}]},globals:{},keys:new Set(),pressedKeys:new Set(),
   requestScene:(id,o)=>{calls.push(['load',id,o])},scenes:()=>[{key:'main#1',sceneId:'main',loadOrder:0,active:true},{key:'ui#1',sceneId:'ui',loadOrder:1,active:false},{key:'ui#2',sceneId:'ui',loadOrder:2,active:false}],unloadScene:k=>{calls.push(['unload',k])},...ctx});
  return {errors:rt.errors,calls}};
 let r=run('Start(){Scene.Load("next");Scene.Load("next","single");Scene.Load("ui","additive");Scene.Unload("ui");}');
 assert.deepEqual(r.errors,[]);assert.deepEqual(r.calls,[['load','next',undefined],['load','next',undefined],['load','ui',{mode:'additive'}],['unload','ui#2']]);
 assert.notDeepEqual(run('Start(){Scene.Load("next","merge");}').errors,[]);assert.notDeepEqual(run('Start(){Scene.Unload("zzz");}').errors,[]);assert.notDeepEqual(run('Start(){Scene.Load("nope","additive");}').errors,[]);
});

test('The Unity export keeps single as the default and writes LoadSceneMode.Additive / UnloadSceneAsync for the additive calls',async()=>{
 const {convertWarScriptToUnity}=await import('../script-editor/warscript-to-unity.js');
 const r=convertWarScriptToUnity('Start(){Scene.Load("next");Scene.Load("hud","additive");Scene.Unload("hud");}');
 const code=typeof r==='string'?r:r.code||r.source||JSON.stringify(r);
 assert.match(code,/SceneManager\.LoadScene\("next"\);/);assert.match(code,/SceneManager\.LoadScene\("hud", LoadSceneMode\.Additive\)/);assert.match(code,/SceneManager\.UnloadSceneAsync\("hud"\)/);
});
