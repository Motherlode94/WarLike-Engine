import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {scriptHost,resetScriptHost} from '../js/core/script-host.js';

function run(source,{frames=1,ctx={}}={}){
 const o={id:3,name:'Script',type:'object',x:0,y:0,w:10,h:10,warScripts:[{scriptId:'a',enabled:true,values:{},unityAxes:true}]};
 const c={mode:'2d',entities:[o],project:{id:'app',title:'Jeu',scripts:[{id:'a',name:'App.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{},...ctx};
 const rt=new WarScriptRuntime();for(let i=0;i<frames;i++){rt.update(.02,c);rt.late()}
 assert.deepEqual(rt.errors,[]);return {fields:o.warScripts[0].runtime?.fields||{},rt};
}

test('Application.Quit() reaches the host hook (the editor ends Play, the player goes back to its menu)',()=>{
 let quits=0;const before=scriptHost.quit;scriptHost.quit=()=>{quits++};
 try{
  run('using UnityEngine;\npublic class Q : MonoBehaviour { void Start(){ Application.Quit(); } }'.replace('class Q','class App'));
  assert.equal(quits,1);
  // A context may provide its own hook, which wins.
  let own=0;run('using UnityEngine;\npublic class App : MonoBehaviour { void Start(){ Application.Quit(); } }',{ctx:{quit:()=>{own++}}});
  assert.equal(own,1);assert.equal(quits,1);
 }finally{scriptHost.quit=before}
});

test('Application.builtInPause is readable and writable by scripts, true by default, reset at each Play and Stop',()=>{
 resetScriptHost();
 const {fields}=run('using UnityEngine;\npublic class App : MonoBehaviour { public bool before; public bool after; void Start(){ before = Application.builtInPause; Application.builtInPause = false; after = Application.builtInPause; } }');
 assert.equal(fields.before,true,'neutral default: the built-in pause answers Escape');assert.equal(fields.after,false);assert.equal(scriptHost.builtInPause,false);
 resetScriptHost();assert.equal(scriptHost.builtInPause,true);
});

test('Escape reaches scripts once the built-in pause is off, and the pause handler leaves it alone',()=>{
 const handler=readFileSync(new URL('../js/runtime/ui/game-flow-ui.js',import.meta.url),'utf8');
 assert.match(handler,/event\.key==='Escape'&&scriptHost\.builtInPause&&!isLanGuest\(\)/,'the pause toggle checks the flag');
 const session=readFileSync(new URL('../js/core/play-session.js',import.meta.url),'utf8');
 assert.match(session,/scriptHost\.quit=/);assert.match(session,/resetScriptHost\(\);\s*\n\s*if\(state\.playing\)/,'reset at each Play and Stop');
 const {fields}=run('using UnityEngine;\npublic class App : MonoBehaviour { public bool down; void Update(){ if(Input.GetKeyDown(KeyCode.Escape)) down = true; } }',{ctx:{keys:new Set(['escape']),pressedKeys:new Set(['escape'])}});
 assert.equal(fields.down,true);
});

test('PlayerPrefs.* aliases reach the Save.* store without a doubled prefix',()=>{
 const {fields}=run('using UnityEngine;\npublic class App : MonoBehaviour { public int i; public float f; public string s; public bool has; void Start(){ PlayerPrefs.SetInt("a",5); PlayerPrefs.SetFloat("b",1.5f); PlayerPrefs.SetString("c","x"); PlayerPrefs.Save(); i=PlayerPrefs.GetInt("a"); f=PlayerPrefs.GetFloat("b"); s=PlayerPrefs.GetString("c","z"); has=PlayerPrefs.HasKey("a"); PlayerPrefs.DeleteKey("a"); if(PlayerPrefs.HasKey("a")) has=false; } }',{ctx:{storage:{m:new Map(),getItem(k){return this.m.has(k)?this.m.get(k):null},setItem(k,v){this.m.set(k,String(v))},removeItem(k){this.m.delete(k)}}}});
 assert.equal(fields.i,5);assert.equal(fields.f,1.5);assert.equal(fields.s,'x');assert.equal(fields.has,true);
});

test('Input.GetAxis reads the analog sticks (Y up) and falls back to the keyboard axes; nothing without a pad',()=>{
 resetScriptHost();
 const src='using UnityEngine;\npublic class App : MonoBehaviour { public float h; public float v; public float rx; public float ry; void Update(){ h=Input.GetAxis("Horizontal"); v=Input.GetAxis("Vertical"); rx=Input.GetAxis("Gamepad Right X"); ry=Input.GetAxis("Gamepad Right Y"); } }';
 assert.deepEqual([run(src).fields.h,run(src).fields.rx],[0,0]);
 scriptHost.gamepadAxes={0:[.5,-.75,-.25,1]};
 const {fields}=run(src);
 assert.equal(fields.h,.5);assert.equal(fields.v,.75,'browser Y is down, Unity Y is up');assert.equal(fields.rx,-.25);assert.equal(fields.ry,-1);
 resetScriptHost();assert.deepEqual(scriptHost.gamepadAxes,{});
});

test('pollGamepadInput publishes dead-zoned sticks, and nothing once suspended',async()=>{
 const {pollGamepadInput,suspendGamepadInput}=await import('../js/core/input-actions.js');
 const input={keys:new Set(),keyPresses:new Set()};
 pollGamepadInput(input,{pads:[{index:0,connected:true,buttons:[],axes:[.1,.8,0,0]}]});
 assert.deepEqual(scriptHost.gamepadAxes[0],[0,.8,0,0]);
 suspendGamepadInput(input);assert.deepEqual(scriptHost.gamepadAxes,{});
 resetScriptHost();
});
