import test from 'node:test';
import assert from 'node:assert/strict';
import {uiMinimapBounds,uiMinimapProject,uiMinimapUnproject,uiMinimapTargetIds,uiMinimapMarkers,drawUiMinimapMarkers} from '../js/core/ui-layout-components.js';

const map={mapMinX:-20,mapMaxX:20,mapMinY:-10,mapMaxY:10,mapTargets:'1, 2, 3, 4',mapMarkerColor:'#ff8800'};
test('map projection and inverse agree in scene ground-plane metres',()=>{
 assert.deepEqual(uiMinimapBounds(map),{x:-20,y:-10,width:40,height:20});
 assert.deepEqual(uiMinimapProject(map,0,0),{u:.5,v:.5});
 assert.deepEqual(uiMinimapProject(map,-20,-10),{u:0,v:0});
 assert.deepEqual(uiMinimapUnproject(map,.75,.25),{x:10,y:-5});
 assert.equal(uiMinimapProject(map,21,0),null);
 assert.equal(uiMinimapUnproject(map,-.1,.5),null);
 assert.equal(uiMinimapBounds({...map,mapMaxX:-20}),null);
});
test('only explicit, enabled, visible and in-bounds objects produce markers',()=>{
 const entities=[
  {id:1,x:-32,y:-32,w:64,h:64},
  {id:2,x:0,y:0,w:64,h:64,enabled:false},
  {id:3,x:0,y:0,w:64,h:64,visible:false},
  {id:4,x:2000,y:0,w:64,h:64},
  {id:5,x:0,y:0,w:64,h:64}
 ];
 assert.deepEqual(uiMinimapMarkers(map,entities),[{id:1,u:.5,v:.5,color:'#ff8800'}]);
 entities[0]._sequenceDestroyed=true;
 assert.deepEqual(uiMinimapMarkers(map,entities),[]);
});
test('3D map uses ground depth, not height, for object centre',()=>{
 const entity={id:1,x:-32,y:-128,w:64,h:64,depth3d:256};
 assert.deepEqual(uiMinimapMarkers({...map,mapPlane:'xz'},[entity]),[{id:1,u:.5,v:.5,color:'#ff8800'}]);
});
test('target IDs are deduplicated and bounded',()=>{
 assert.deepEqual(uiMinimapTargetIds({mapTargets:'1, 1; 2 invalid -3 0 2.5'}),[1,2]);
 assert.equal(uiMinimapTargetIds({mapTargets:Array.from({length:200},(_,i)=>i+1).join(',')}).length,128);
});
test('drawing uses projected marker centre and restores clipping',()=>{
 const calls=[],ctx={save(){calls.push('save')},beginPath(){},rect(...a){calls.push(a)},clip(){},arc(...a){calls.push(a)},fill(){},restore(){calls.push('restore')}};
 drawUiMinimapMarkers(ctx,{mapMarkerSize:8},{x:10,y:20,width:200,height:100},[{u:.5,v:.25,color:'#ff8800'}]);
 assert.deepEqual(calls,['save',[10,20,200,100],[110,45,4,0,Math.PI*2],'restore']);
});
