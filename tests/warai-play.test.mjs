// WarAI in Play: the component, OnThink() and the WarAI.* calls, through the real WarScript runtime.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {componentChoices,addObjectComponent} from '../js/core/component-definitions.js';
import {defaultWaraiAgent,waraiSettings,WARAI_SCRIPT_CALLS} from '../js/core/warai-runtime.js';
import {compileWarScript,runWarScriptPreview} from '../script-editor/warscript.js';
const make=(id,source,extra={})=>({id,name:'O'+id,type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,...(source?{warScripts:[{scriptId:'s'+id,name:'S'+id+'.wls',source,enabled:true,values:{},unityAxes:true}]}:{}),...extra});
const world=(entities,mode='3d')=>{const logs=[],ctx={mode,entities,project:{id:'t',scripts:[]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:(m,l)=>logs.push(l+':'+m)},runtime=new WarScriptRuntime();
 return {ctx,runtime,logs,play(frames,dt=.02){for(let i=0;i<frames;i++){runtime.update(dt,ctx);runtime.late()}assert.deepEqual(runtime.errors,[])}}};
const fields=o=>o.warScripts[0].runtime.fields;
const COUNT='public int n;\npublic float dt;\nvoid OnThink(){n=n+1;dt=Time.deltaTime;}';

test('OnThink runs at the rhythm of the component, in 2D and in 3D, with the time since the last thought',()=>{
 for(const mode of ['2d','3d']){const o=make(1,COUNT,{waraiAgent:{...defaultWaraiAgent(),frequencyHz:5}}),w=world([o],mode);w.play(500);
  assert.ok(Math.abs(fields(o).n-50)<=1,mode+' '+fields(o).n);assert.ok(Math.abs(fields(o).dt-.2)<.021,mode+' '+fields(o).dt)}
});

test('without the component nothing changes: OnThink is a method like any other, and no agent exists',()=>{
 const o=make(1,COUNT),w=world([o]);w.play(100);assert.equal(fields(o).n,0);assert.equal(w.runtime.warai.snapshot().agents.length,0);assert.equal(w.runtime.warai.snapshot().frame,0);
});

test('paused component, inactive object, disabled script and frozen time do not think; they come back',()=>{
 const o=make(1,COUNT,{waraiAgent:defaultWaraiAgent()}),w=world([o]);w.play(50);const n=fields(o).n;assert.ok(n>=9);
 o.waraiAgent.enabled=false;w.play(50);assert.equal(fields(o).n,n);o.waraiAgent.enabled=true;
 o.enabled=false;w.play(50);assert.equal(fields(o).n,n);o.enabled=true;
 o.warScripts[0].enabled=false;w.play(50);assert.equal(fields(o).n,n);o.warScripts[0].enabled=true;
 w.play(50,0);assert.ok(fields(o).n<=n+1);w.play(50);assert.ok(fields(o).n>=n+9);
});

test('Stop, a new scene and a destroyed object leave no agent behind',()=>{
 const a=make(1,COUNT,{waraiAgent:defaultWaraiAgent()}),b=make(2,COUNT,{waraiAgent:defaultWaraiAgent()}),w=world([a,b]);w.play(20);assert.equal(w.runtime.warai.snapshot().agents.length,2);
 b._sequenceDestroyed=true;w.play(1);assert.equal(w.runtime.warai.snapshot().agents.length,1);
 const next=make(1,COUNT,{waraiAgent:defaultWaraiAgent()}),seen=fields(a).n;w.ctx.entities=[next];w.play(50);assert.equal(fields(a).n,seen,'same id, other object');assert.ok(fields(next).n>=9);
 w.runtime.stop();const n=fields(next).n;assert.equal(w.runtime.warai.snapshot().agents.length,0);assert.equal(fields(next).n,n);
});

test('scripts create, pause, tune and wake agents, on any object',()=>{
 const other=make(2,COUNT),o=make(1,`public bool had;public bool has;public bool paused;public int step;
void Update(){step=step+1;
 if(step==1){had=WarAI.HasAgent(2);WarAI.CreateAgent(2,20);has=WarAI.HasAgent(2);}
 if(step==51){WarAI.SetPaused(2,true);paused=WarAI.IsPaused(2);}
 if(step==101){WarAI.SetPaused(2,false);WarAI.SetFrequency(2,0.05);WarAI.SetPriority(2,7);}
 if(step==151){WarAI.ThinkNow(2);}
 if(step==201){WarAI.RemoveAgent(2);}
}`),w=world([o,other]);
 w.play(50);assert.deepEqual([fields(o).had,fields(o).has],[false,true]);const fast=fields(other).n;assert.ok(Math.abs(fast-20)<=1,String(fast));
 w.play(50);assert.equal(fields(other).n,fast);assert.equal(fields(o).paused,true);
 w.play(50);const slow=fields(other).n;assert.ok(slow<=fast+1);assert.equal(other.waraiAgent.priority,7);w.play(2);assert.equal(fields(other).n,slow+1,'ThinkNow');w.play(60);assert.equal(other.waraiAgent,undefined);assert.equal(w.runtime.warai.snapshot().agents.length,0);
});

test('wrong calls say what is wrong; a script error stops that script only',()=>{
 for(const [call,message] of [['WarAI.SetFrequency(1,0)',/fréquence entre/],['WarAI.SetPaused(9,true)',/introuvable/],['WarAI.IsPaused(1)',/n’a pas de composant WarAI Agent/],['WarAI.CreateAgent()',/attend/]]){
  const w=world([make(1,'void Start(){'+call+';}',call.includes('SetFrequency')?{waraiAgent:defaultWaraiAgent()}:{})]);w.runtime.update(.02,w.ctx);assert.match(w.runtime.errors[0],message)}
 const bad=make(1,'void OnThink(){WarAI.SetPaused(99,true);}',{waraiAgent:defaultWaraiAgent()}),good=make(2,COUNT,{waraiAgent:defaultWaraiAgent()}),w=world([bad,good]);for(let i=0;i<50;i++)w.runtime.update(.02,w.ctx);assert.equal(w.runtime.errors.length,1);assert.ok(fields(good).n>=9);
});

test('a GDScript thinks too',()=>{
 const o=make(1,null,{waraiAgent:defaultWaraiAgent()});o.warScripts=[{scriptId:'g',name:'g.gd',source:'extends Node3D\nvar n = 0\nfunc OnThink():\n\tn += 1\n',enabled:true,values:{}}];const w=world([o]);w.play(50);assert.ok(fields(o).n>=9);
});

test('an agent without OnThink is reported once, in the Console',()=>{const w=world([make(1,'void Update(){}',{waraiAgent:defaultWaraiAgent()})]);w.play(100);assert.equal(w.logs.filter(l=>/OnThink/.test(l)).length,1)});

test('the component is in the Inspector, in 2D and 3D; old or damaged settings stay usable and are not rewritten',()=>{
 for(const mode of ['2d','3d']){assert.ok(componentChoices(mode).some(c=>c.id==='waraiAgent'),mode);const o=make(1);assert.ok(addObjectComponent(o,'waraiAgent',mode));assert.deepEqual(o.waraiAgent,defaultWaraiAgent())}
 const damaged={frequencyHz:'x',priority:null,phase:'?',budgetMs:-4,future:{a:1}},copy=structuredClone(damaged);assert.deepEqual(waraiSettings(damaged),{frequencyHz:10,priority:0,phase:'decision',budgetMs:0});
 const o=make(1,COUNT,{waraiAgent:damaged}),w=world([o]);w.play(50);assert.ok(fields(o).n>=9);assert.deepEqual(o.waraiAgent,copy);
});

test('the compiler and the preview know every WarAI call',()=>{
 for(const call of WARAI_SCRIPT_CALLS)assert.equal(compileWarScript('void Start(){'+call+'(1);}').ok,true,call);
 assert.equal(compileWarScript('void Start(){WarAI.Dance(1);}').ok,false);assert.equal(runWarScriptPreview('void Start(){WarAI.CreateAgent(1);bool a=WarAI.HasAgent(1);}',{frames:2}).ok,true);
});

test('a hundred agents placed together do not think in the same frame',()=>{
 const all=Array.from({length:100},(_,i)=>make(i+1,COUNT,{waraiAgent:{...defaultWaraiAgent(),frequencyHz:5}})),w=world(all);let most=0;
 for(let i=0;i<100;i++){w.play(1);most=Math.max(most,w.runtime.warai.snapshot().last.processed)}assert.ok(most<=25,String(most));assert.ok(all.every(o=>fields(o).n>=7));
});

test('the guard of the documentation patrols, chases what it sees and goes back',()=>{
 const source=readFileSync(new URL('../docs/warai-cognitive-core.md',import.meta.url),'utf8').match(/```csharp\n([\s\S]*?)```/)[1];
 const guard=make(1,source,{name:'Garde',waraiAgent:{...defaultWaraiAgent(),frequencyHz:5}}),player=make(2,null,{name:'Joueur',x:64*40}),w=world([guard,player]);
 const at=()=>guard.x/64,run=f=>w.play(f);
 run(500);const patrol=fields(guard);assert.equal(patrol.etat,'patrouille');let lo=1e9,hi=-1e9;for(let i=0;i<1000;i++){run(1);lo=Math.min(lo,at());hi=Math.max(hi,at())}assert.ok(hi-lo>5&&hi-lo<9,'patrol '+lo+' '+hi);
 player.x=(at()+6)*64;run(20);assert.equal(fields(guard).etat,'poursuite');run(200);assert.ok(Math.abs(player.x/64-at())<2,'reached');
 player.x=64*80;run(30);assert.equal(fields(guard).etat,'patrouille');run(1500);assert.ok(Math.abs(at())<5,'back home '+at());
});
