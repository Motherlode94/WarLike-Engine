import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultUiCanvas,defaultUiRect,defaultUiElement,validateUiCanvas,validateUiRect,resolveUiRect,uiCanvasScale,uiLayoutTree,visibleUiCanvases} from '../js/core/ui-canvas-layout.js';
test('Canvas Scaler uses reference resolution and responsive geometric blend',()=>{
 const canvas=defaultUiCanvas();
 assert.equal(uiCanvasScale(canvas,1920,1080),1);
 assert.equal(uiCanvasScale({...canvas,scaleMode:'constantPixelSize'},960,540),1);
 assert.ok(Math.abs(uiCanvasScale(canvas,960,540)-.5)<1e-8);
 assert.ok(Math.abs(uiCanvasScale(canvas,1920,540)-Math.sqrt(.5))<1e-8);
});
test('RectTransform centers a fixed-size element at its pivot',()=>{
 const resolved=resolveUiRect(defaultUiRect(),{x:0,y:0,width:1000,height:600});
 assert.deepEqual(resolved,{x:400,y:270,width:200,height:60,rotation:0});
 const topRight=resolveUiRect({anchorMin:[1,1],anchorMax:[1,1],pivot:[1,1],anchoredPosition:[-20,-10],sizeDelta:[140,40]}, {x:0,y:0,width:1000,height:600});
 assert.deepEqual(topRight,{x:840,y:10,width:140,height:40,rotation:0});
});
test('RectTransform supports stretch anchors and layout adapts to parent',()=>{
 const rect={anchorMin:[0,0],anchorMax:[1,1],pivot:[.5,.5],sizeDelta:[-30,-20]};
 assert.deepEqual(resolveUiRect(rect,{x:0,y:0,width:800,height:600}),{x:15,y:10,width:770,height:580,rotation:0});
});
test('invalid UI properties fail explicitly without unsafe HTML or scripts',()=>{
 assert.equal(validateUiCanvas({renderMode:'world'}).worldScale,.01);assert.equal(validateUiCanvas({renderMode:'camera'}).planeDistance,100);
 assert.throws(()=>validateUiCanvas({renderMode:'hologram'}),/Mode de rendu/);
 assert.throws(()=>validateUiCanvas({referenceResolution:[0,0]}));
 assert.throws(()=>validateUiRect({anchorMin:[1,1],anchorMax:[0,0]}));
 assert.equal(defaultUiElement().kind,'panel');
});
test('Canvas renders nested elements in native parent-child hierarchy',()=>{
 const entities=[
  {id:1,uiCanvas:defaultUiCanvas()},
  {id:2,parentId:1,uiRect:{anchorMin:[0,1],anchorMax:[0,1],pivot:[0,1],anchoredPosition:[20,-30],sizeDelta:[250,140]},uiElement:{kind:'panel',color:'#123456'}},
  {id:3,parentId:2,uiRect:{anchorMin:[.5,.5],anchorMax:[.5,.5],sizeDelta:[100,40]},uiElement:{kind:'button',text:'Jouer'}},
  {id:4,parentId:100,uiRect:defaultUiRect(),uiElement:{kind:'text',text:'Detached'}}
 ];
 const items=uiLayoutTree(entities,1920,1080);
 assert.deepEqual(items.map(x=>x.id),[2,3]);
 assert.deepEqual(items[0].rect,{x:20,y:30,width:250,height:140,rotation:0});
 assert.ok(Math.abs(items[1].rect.x-95)<1e-8);
 assert.ok(Math.abs(items[1].rect.y-80)<1e-8);
});
test('different viewport resolutions preserve relative UI scale and ordering',()=>{
 const entities=[
  {id:1,uiCanvas:{...defaultUiCanvas(),sortOrder:9}},
  {id:2,parentId:1,uiRect:defaultUiRect(),uiElement:{kind:'text',text:'HUD'}},
  {id:3,uiCanvas:{...defaultUiCanvas(),sortOrder:-1}},
  {id:4,parentId:3,uiRect:defaultUiRect(),uiElement:{kind:'panel'}}
 ];
 const large=uiLayoutTree(entities,1920,1080),small=uiLayoutTree(entities,960,540);
 assert.deepEqual(large.map(x=>x.id),[4,2]);
 assert.deepEqual(small.map(x=>x.id),[4,2]);
 assert.ok(Math.abs(small[0].rect.width-large[0].rect.width*.5)<1e-8);
});

test('OPT.04 indexed layout preserves order and sees in-place reparenting and activation',()=>{
 const canvas={id:1,uiCanvas:defaultUiCanvas()},panel={id:2,parentId:1,uiRect:defaultUiRect(),uiElement:{kind:'panel'}};
 const a={id:3,parentId:2,uiRect:defaultUiRect(),uiElement:{kind:'text'}},b={id:4,parentId:1,uiRect:defaultUiRect(),uiElement:{kind:'button'}};
 const scene=[canvas,b,panel,a,...Array.from({length:3000},(_,i)=>({id:i+10,parentId:null}))];
 const layout=()=>uiLayoutTree(scene,960,540);
 assert.deepEqual(layout().map(x=>x.id),[4,2,3]);
 a.parentId=1;assert.deepEqual(layout().map(x=>x.id),[4,2,3]);
 panel.enabled=false;assert.deepEqual(layout().map(x=>x.id),[4,3]);
 b.uiRect.enabled=false;assert.deepEqual(layout().map(x=>x.id),[3]);
 canvas.uiCanvas.enabled=false;assert.deepEqual(layout(),[]);
});
test('OPT.04 world and overlay canvases each retain their own coordinate scale',()=>{
 const scene=[{id:1,uiCanvas:defaultUiCanvas()},{id:2,parentId:1,uiRect:defaultUiRect(),uiElement:{kind:'panel'}},
 {id:3,uiCanvas:{...defaultUiCanvas(),renderMode:'world'},uiRect:{...defaultUiRect(),sizeDelta:[800,600]}},
 {id:4,parentId:3,uiRect:defaultUiRect(),uiElement:{kind:'text'}}];
 const items=uiLayoutTree(scene,960,540,{all:true});
 assert.equal(items[0].rect.width,100);assert.equal(items[0].scale,.5);
 assert.equal(items[1].rect.width,200);assert.equal(items[1].scale,1);
 assert.equal(items[1].world,3);assert.deepEqual(items[1].worldSize,[800,600]);
});


test('Canvas chrome and actual layout share inherited active and eye visibility',()=>{
 const root={id:1},canvas={id:2,parentId:1,uiCanvas:defaultUiCanvas()},button={id:3,parentId:2,uiRect:defaultUiRect(),uiElement:{...defaultUiElement(),kind:'button'}};
 const other={id:4,uiCanvas:{...defaultUiCanvas(),renderMode:'world'}};
 const entities=[root,canvas,button,other],ids=(editor=true)=>visibleUiCanvases(entities,{editor}).map(e=>e.id);
 assert.deepEqual(ids(),[2,4]);assert.deepEqual(uiLayoutTree(entities,1920,1080,{editor:true}).map(e=>e.id),[3]);
 root.enabled=false;assert.deepEqual(ids(),[4]);assert.deepEqual(uiLayoutTree(entities,1920,1080,{editor:true}),[]);assert.deepEqual(ids(false),[4]);
 delete root.enabled;root.editorHidden=true;assert.deepEqual(ids(),[4]);assert.deepEqual(uiLayoutTree(entities,1920,1080,{editor:true}),[]);
 assert.deepEqual(ids(false),[2,4]);assert.deepEqual(uiLayoutTree(entities,1920,1080).map(e=>e.id),[3]);
 delete root.editorHidden;canvas.uiCanvas.enabled=false;assert.deepEqual(ids(),[4]);
 canvas.uiCanvas.enabled=true;assert.deepEqual(ids(),[2,4]);assert.deepEqual(uiLayoutTree(entities,1920,1080,{editor:true}).map(e=>e.id),[3]);
});
test('portrait Canvas uses new viewport, not a stale 1024 x 768 layout',()=>{
 const canvas={id:1,uiCanvas:defaultUiCanvas()},title={id:2,parentId:1,uiRect:{...defaultUiRect(),sizeDelta:[1200,120]},uiElement:{...defaultUiElement(),kind:'text'}};
 const arr=[canvas,title],landscape=uiLayoutTree(arr,1024,768)[0].rect,portrait=uiLayoutTree(arr,1080,1920)[0].rect;
 assert.ok(Math.abs(landscape.x*1080/1024-150.28567817450536)<.01, 'the old viewport reproduces the reported mismatch');
 assert.ok(Math.abs(portrait.x+60)<1e-8);assert.ok(Math.abs(portrait.width-1200)<1e-8);
 assert.deepEqual(uiLayoutTree(arr,1080,1920)[0].rect,portrait);
});

test('one corrupt Canvas/RectTransform does not take down the whole HUD layout',()=>{
 // Legacy save / script / imported scene: inverted anchors, out-of-range pivot, tiny reference
 // resolution, unknown render mode. Layout repairs a copy; authored data stays untouched and
 // the strict validators still reject these values for authoring.
 const badRect={anchorMin:[.8,1.4],anchorMax:[.2,-.5],pivot:[2,.5],anchoredPosition:[0,0],sizeDelta:[200,60]};
 const entities=[
  {id:1,uiCanvas:{...defaultUiCanvas(),referenceResolution:[10,10],renderMode:'hologram'}},
  {id:2,parentId:1,uiRect:defaultUiRect(),uiElement:{kind:'text',text:'ok'}},
  {id:3,parentId:1,uiRect:badRect,uiElement:{kind:'text',text:'corrupt'}},
  {id:4,uiCanvas:defaultUiCanvas()},
  {id:5,parentId:4,uiRect:defaultUiRect(),uiElement:{kind:'panel'}}
 ];
 const items=uiLayoutTree(entities,1920,1080);
 assert.deepEqual(items.map(x=>x.id).sort(),[2,3,5]);
 for(const item of items)assert.ok([item.rect.x,item.rect.y,item.rect.width,item.rect.height].every(Number.isFinite));
 assert.deepEqual(badRect.anchorMin,[.8,1.4]);
 assert.deepEqual(entities[0].uiCanvas.referenceResolution,[10,10]);
 assert.throws(()=>validateUiRect(badRect));
 assert.throws(()=>validateUiCanvas(entities[0].uiCanvas));
});
