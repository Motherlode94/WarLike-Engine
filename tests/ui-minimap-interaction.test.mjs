import test from 'node:test';
import assert from 'node:assert/strict';
import {uiMinimapClickPoint} from '../js/core/ui-layout-components.js';
import {gameUiMinimapClick,gameUiMinimapNavigate} from '../js/core/ui-game-overlay.js';

const item={id:42,element:{kind:'minimap',mapInteractive:true,mapMinX:-20,mapMaxX:20,mapMinY:-10,mapMaxY:10},rect:{x:10,y:20,width:200,height:100}};
test('click converts screen position into scene metres',()=>{
 assert.deepEqual(uiMinimapClickPoint(item,110,70),{x:0,y:0});
 assert.deepEqual(uiMinimapClickPoint(item,160,45),{x:10,y:-5});
 assert.equal(uiMinimapClickPoint(item,211,70),null);
});
test('inverse rotation respects map orientation',()=>{
 const rotated={...item,rect:{...item.rect,rotation:90}};
 const p=uiMinimapClickPoint(rotated,135,120);
 assert.ok(Math.abs(p.x-10)<1e-8);
 assert.ok(Math.abs(p.y+5)<1e-8);
});
test('disabled, clipped, world-space and invalid maps refuse clicks',()=>{
 for(const patch of [{interactable:false},{blocksRaycasts:false},{hiddenGraphic:true},{world:1},{clip:{x:10,y:20,width:10,height:10}}])assert.equal(uiMinimapClickPoint({...item,...patch},110,70),null);
 for(const patch of [{mapInteractive:false},{interactable:false},{mapMaxX:-20}])assert.equal(uiMinimapClickPoint({...item,element:{...item.element,...patch}},110,70),null);
});
test('coordinate variables are committed before a single signal',()=>{
 const globals={},signals=[];
 assert.equal(gameUiMinimapClick(item,160,45,globals,(signal,id)=>signals.push({signal,id,values:{...globals}})),true);
 assert.deepEqual(globals,{minimap_42_x:10,minimap_42_y:-5});
 assert.deepEqual(signals,[{signal:'ui:minimap:42',id:42,values:{...globals}}]);
 const custom={...item,element:{...item.element,mapVariableX:'mapX',mapVariableY:'mapZ',eventName:'map:move'}};
 assert.equal(gameUiMinimapClick(custom,110,70,globals,(signal,id)=>signals.push({signal,id})),true);
 assert.equal(globals.mapX,0);assert.equal(globals.mapZ,0);
 assert.deepEqual(signals.at(-1),{signal:'map:move',id:42});
});
test('unsafe and duplicate variable names never write or emit',()=>{
 for(const patch of [{mapVariableX:'__proto__'},{mapVariableX:'constructor'},{mapVariableX:'same',mapVariableY:'same'}]){
  const globals={};assert.equal(gameUiMinimapClick({...item,element:{...item.element,...patch}},110,70,globals,()=>assert.fail('unexpected signal')),false);assert.deepEqual(globals,{});
 }
});

test('CAM.04 opt-in 3D navigation changes only live camera pivot',()=>{
 const camera={id:1,x:64,y:128,elevation3d:3,sceneCamera3d:{mode:'strategy',strategy:{controls:true,zoom:30,yaw:25}}};
 const before=JSON.stringify(camera),map={...item,element:{...item.element,mapNavigateCamera:true,mapPlane:'xz'}};
 assert.equal(gameUiMinimapNavigate(map,160,45,[camera],'3d'),true);
 assert.deepEqual(camera._strategy3d.pivot,[10,3,-5]);
 assert.equal(camera._strategy3d.zoom,30);assert.equal(camera._strategy3d.yaw,25);
 assert.equal(JSON.stringify(camera),before);
});
test('CAM.04 2D navigation converts metres to scene units',()=>{
 const camera={id:1,x:0,y:0,w:64,h:64,camera2d:{mode:'strategy'}};
 const map={...item,element:{...item.element,mapNavigateCamera:true,mapPlane:'xy'}};
 assert.equal(gameUiMinimapNavigate(map,160,45,[camera],'2d'),true);
 assert.equal(camera._strategy2d.x,640);assert.equal(camera._strategy2d.y,-320);
});
test('CAM.04 refuses legacy, mismatched, disabled and out-of-map navigation',()=>{
 const camera={id:1,x:0,y:0,sceneCamera3d:{mode:'strategy',strategy:{controls:false}}};
 const map={...item,element:{...item.element,mapNavigateCamera:true,mapPlane:'xz'}};
 assert.equal(gameUiMinimapNavigate(item,110,70,[camera],'3d'),false);
 assert.equal(gameUiMinimapNavigate(map,110,70,[camera],'3d'),false);
 camera.sceneCamera3d.strategy.controls=true;
 assert.equal(gameUiMinimapNavigate(map,110,70,[camera],'2d'),false);
 assert.equal(gameUiMinimapNavigate(map,900,900,[camera],'3d'),false);
 assert.equal(camera._strategy3d,undefined);
});
