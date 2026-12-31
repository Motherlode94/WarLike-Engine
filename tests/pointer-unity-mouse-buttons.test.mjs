// Regression: Unity's mouse buttons are 0 left, 1 right, 2 middle; the browser's are 0 left, 1 middle, 2 right.
// Input.GetMouseButton(1) read the middle button, so a right click never reached the scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {unityMouseButton,feedGamePointer,pointerState,resetPointerState,bindPointerState} from '../js/core/pointer-state.js';
test('browser buttons are stored with Unity numbers (right = 1, middle = 2)',()=>{
 assert.deepEqual([0,1,2,3,4].map(unityMouseButton),[0,2,1,3,4]);
 resetPointerState();
 feedGamePointer('down',{x:10,y:20,width:100,height:100},{button:2});
 assert.ok(pointerState.buttons.has(1)&&pointerState.pressed.has(1),'browser right button → Unity 1');
 assert.deepEqual(pointerState.pressedAt.get(1),{x:10,y:20});
 feedGamePointer('up',null,{button:2});assert.ok(!pointerState.buttons.has(1)&&pointerState.released.has(1));
 resetPointerState();
});

test('Game View resize updates Screen dimensions before the next pointer move',()=>{
 const previousObserver=globalThis.ResizeObserver;let observer=null;
 globalThis.ResizeObserver=class{constructor(callback){observer=callback}observe(){}};
 try{
  const canvas={clientWidth:1280,clientHeight:720,getBoundingClientRect:()=>({left:0,top:0,width:canvas.clientWidth,height:canvas.clientHeight}),addEventListener(){}};
  bindPointerState(canvas);
  assert.deepEqual([pointerState.screenWidth,pointerState.screenHeight],[1280,720]);
  canvas.clientWidth=2560;canvas.clientHeight=1080;observer();
  assert.deepEqual([pointerState.screenWidth,pointerState.screenHeight],[2560,1080],'Canvas Scaler and selection frame see the new Game View size');
 }finally{
  if(previousObserver===undefined)delete globalThis.ResizeObserver;else globalThis.ResizeObserver=previousObserver;
  resetPointerState();
 }
});
