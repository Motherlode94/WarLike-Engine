import test from 'node:test';
import assert from 'node:assert/strict';
import {createUiHover,takeUiEvents,resetUiEvents,emitUiEvent} from '../js/core/ui-events.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

test('hover transitions are deduplicated and silent reset is possible',()=>{
 resetUiEvents();
 const h=createUiHover(2);
 h.set(false);h.set(true);h.set(true);h.set(false);h.set(false);
 assert.deepEqual(takeUiEvents(),[{id:2,type:'pointerEnter'},{id:2,type:'pointerExit'}]);
 h.set(true);takeUiEvents();h.set(false,false);
 assert.deepEqual(takeUiEvents(),[]);
 h.set(true);
 assert.deepEqual(takeUiEvents(),[{id:2,type:'pointerEnter'}]);
 resetUiEvents();
});
test('WarScript pointer listeners receive enter and exit without click or value events',()=>{
 resetUiEvents();
 const source=`using UnityEngine;
using UnityEngine.UI;
public class HoverMenu : MonoBehaviour {
 public Button button; public int entered; public int exited; public int clicked;
 void Start() {
  button.onPointerEnter.AddListener(Enter);
  button.onPointerExit.AddListener(() => exited++);
  button.onClick.AddListener(() => clicked++);
 }
 void Enter() { entered++; button.onPointerEnter.RemoveListener(Enter); }
}`;
 const entities=[
 {id:2,name:'Button',type:'object',x:0,y:0,w:32,h:32,uiElement:{kind:'button',interactable:true}},
 {id:3,name:'Menu',type:'object',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'hover',name:'HoverMenu.wls',enabled:true,unityAxes:true,values:{button:2}}]}
 ];
 const ctx={mode:'2d',entities,project:{id:'hover-test',scripts:[{id:'hover',name:'HoverMenu.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set()};
 const r=new WarScriptRuntime();
 try{
  r.update(.02,ctx);assert.deepEqual(r.errors,[]);
  for(let i=0;i<2;i++){emitUiEvent(2,'pointerEnter');emitUiEvent(2,'pointerExit')}
  r.update(.02,ctx);assert.deepEqual(r.errors,[]);
  const f=entities[1].warScripts[0].runtime.fields;
  assert.deepEqual([f.entered,f.exited,f.clicked],[1,2,0]);
 }finally{r.stop()}
});
