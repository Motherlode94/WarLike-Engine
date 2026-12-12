import test from 'node:test';
import assert from 'node:assert/strict';
import {gameTime,advanceGameTime,resetGameTime} from '../js/core/game-time.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {emitUiEvent} from '../js/core/ui-events.js';

test('unscaled clock advances at zero and fractional scale and resets on Stop',()=>{
 resetGameTime();
 try{
  gameTime.scale=.5;
  assert.equal(advanceGameTime(.04),.02);
  gameTime.scale=0;
  assert.equal(advanceGameTime(.04),0);
  assert.equal(gameTime.unscaledDelta,.04);
  assert.equal(gameTime.unscaledTime,.08);
  assert.equal(advanceGameTime(Infinity),0);
  assert.equal(gameTime.unscaledTime,.08);
 }finally{resetGameTime()}
 assert.equal(gameTime.unscaledTime,0);
 assert.equal(gameTime.scale,1);
});

test('paused UI listener reads current real time and resumes the scaled clock',()=>{
 resetGameTime();
 const source=`using UnityEngine;
using UnityEngine.UI;
public class PauseMenu : MonoBehaviour {
 public Button resume;
 public int fixedTicks;
 public float scaled;
 public float real;
 public float callbackDelta = -1;
 public float callbackReal;
 void Start() { resume.onClick.AddListener(Resume); }
 void Update() { scaled = Time.time; real = Time.unscaledTime; }
 void FixedUpdate() { fixedTicks++; }
 void Resume() { callbackDelta = Time.deltaTime; callbackReal = Time.unscaledDeltaTime; Time.timeScale = 1; }
}`;
 const entities=[
  {id:2,name:'Resume',type:'object',x:0,y:0,w:32,h:32,uiElement:{kind:'button',interactable:true}},
  {id:3,name:'Menu',type:'object',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'pause',name:'PauseMenu.wls',enabled:true,unityAxes:true,values:{resume:2}}]}
 ];
 const ctx={mode:'2d',entities,project:{id:'pause-test',scripts:[{id:'pause',name:'PauseMenu.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),time:gameTime};
 const r=new WarScriptRuntime(),fields=()=>entities[1].warScripts[0].runtime.fields;
 const step=()=>r.update(advanceGameTime(.02),ctx);
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
 try{
  step();assert.deepEqual(r.errors,[]);
  const before=fields().fixedTicks;
  gameTime.scale=0;step();step();
  close(fields().scaled,.02);close(fields().real,.06);assert.equal(fields().fixedTicks,before);
  emitUiEvent(2,'click');step();
  assert.deepEqual(r.errors,[]);
  assert.equal(fields().callbackDelta,0);close(fields().callbackReal,.02);
  assert.equal(gameTime.scale,1);assert.equal(fields().fixedTicks,before);
  step();close(fields().scaled,.04);close(fields().real,.10);
  assert.equal(fields().fixedTicks,before+1);
 }finally{r.stop();resetGameTime()}
});
