import test from 'node:test';
import assert from 'node:assert/strict';
import {previewTerrainCut,applyTerrainCut} from '../js/core/gaia-terrain-cut.js';
import {GAIA_TERRAIN_SCHEMA,terrainFloorAt3d} from '../js/core/gaia-terrain-physics.js';
import {navGroundHeight,navTerrainSegment} from '../js/core/nav-mesh-agent.js';
const terrain=()=>({id:9,type:'terrain3d',enabled:true,solid3d:true,collision3d:true,elevation3d:0,terrainRevision3d:0,terrainHeightfield:{schema:GAIA_TERRAIN_SCHEMA,resolution:65,size:16,height:8,offsetX:0,offsetZ:0,heights:Array(65*65).fill(.5)}});
const point=(x,z)=>({x:x*64,y:z*64});
const options={points:[{x:-5,z:0},{x:5,z:0}],width:2,depth:1.5,falloff:.5,pathMode:'linear',startRamp:3,endRamp:3};
test('cut and undo update existing collision floor and navigation height without a second terrain',()=>{
 const e=terrain(),body={x:-16,y:-16,w:32,h:64,depth3d:32};
 const plan=previewTerrainCut(e,options);
 assert.equal(terrainFloorAt3d(body,[e]).height,4);
 applyTerrainCut(plan,[e]);
 assert.equal(terrainFloorAt3d(body,[e]).height,2.5);
 assert.equal(navGroundHeight([e],point(0,0)),2.5);
 assert.equal(navGroundHeight([e],point(0,3)),4);
 applyTerrainCut(plan,[e],{reverse:true});
 assert.equal(terrainFloorAt3d(body,[e]).height,4);
 assert.equal(navGroundHeight([e],point(0,0)),4);
});
test('existing navigation accepts access ramps and rejects steep lateral banks',()=>{
 const e=terrain();applyTerrainCut(previewTerrainCut(e,options),[e]);
 assert.equal(navTerrainSegment([e],point(-5,0),point(5,0),45),true);
 assert.equal(navTerrainSegment([e],point(0,0),point(0,3),45),false);
 assert.equal(navTerrainSegment([e],point(-5,0),point(-2,0),15),false);
});
test('wide collision footprints still sample the bank, not only the excavation centre',()=>{
 const e=terrain();applyTerrainCut(previewTerrainCut(e,options),[e]);
 const wide={x:-32,y:-128,w:64,h:64,depth3d:256};
 assert.equal(terrainFloorAt3d(wide,[e]).height,4);
});
