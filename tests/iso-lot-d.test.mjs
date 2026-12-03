import test from 'node:test';
import assert from 'node:assert/strict';
import {segmentHitsBox3d,occlusionFades3d} from '../js/core/occlusion-3d.js';
import {defaultSceneCamera,sceneCameraView} from '../js/core/scene-camera-3d.js';
import {defaultStrategyCamera3d,strategySettings3d} from '../js/core/strategy-camera.js';
import {evaluateDataExpression,dataNodePorts,dataOperations} from '../js/core/blueprint-ports.js';
import {defaultTilemap2d} from '../js/core/tilemap-2d.js';
import {cellCenter2d} from '../js/core/gaia-2d-look.js';
import {generateWorld2d} from '../js/core/gaia-2d.js';
import {isoStepAllowed2d,isoCell2d} from '../js/core/iso-heights-2d.js';
import {isWater2d} from '../js/core/gaia-2d-look.js';

// Same bounds rule as the renderer (centre and size in metres) for plain boxes.
const bounds=o=>({x:(o.x+o.w/2)/64,y:(o.h/64)/2+(o.elevation3d||0),z:(o.y+(o.depth3d??o.h)/2)/64,w:o.w/64,h:o.h/64,d:(o.depth3d??o.h)/64});
const box=(id,x,y,w,h,d,extra={})=>({id,name:'B'+id,type:'object',x,y,w,h,depth3d:d,elevation3d:0,...extra});

test('ISO.10 3D — segment against a box', () => {
 const b={x:0,y:0,z:0,w:2,h:2,d:2};
 assert.equal(segmentHitsBox3d([-5,0,0],[5,0,0],b),true);
 assert.equal(segmentHitsBox3d([-5,3,0],[5,3,0],b),false);
 assert.equal(segmentHitsBox3d([-5,0,0],[-2,0,0],b),false,'stops before the box');
});

test('ISO.10 3D — a wall between the player and the isometric camera fades, not one behind', () => {
 const hero=box(2,0,0,64,128,64,{type:'player'});
 const cam={id:1,name:'Iso',x:0,y:0,elevation3d:0,visible:false,sceneCamera3d:{...defaultSceneCamera(),mode:'isometric',priority:10,strategy:defaultStrategyCamera3d('isometric')}};
 // The isometric view looks along +x, +z (heading 45°) and down: the camera is towards −x, −z, above.
 const front=box(3,-160,-160,64,192,64),behind=box(4,160,160,64,192,64),ground={...box(5,-640,-640,1280,16,1280),terrainHeightfield:{size:20}};
 const entities=[cam,hero,front,behind,ground];
 const view=sceneCameraView(cam,entities);
 const fades=occlusionFades3d(entities,view,bounds);
 assert.deepEqual([...fades.keys()],[3]);assert.equal(fades.get(3),.3);
 // A camera saved without the option (lot B) keeps every object opaque.
 const old={...cam,sceneCamera3d:{...cam.sceneCamera3d,strategy:{zoom:10}}};
 assert.equal(strategySettings3d(old.sceneCamera3d.strategy,'isometric').fadeOccluders,false);
 assert.equal(occlusionFades3d([old,hero,front],sceneCameraView(old,[old,hero,front]),bounds).size,0);
 // Other camera modes: never.
 const third={...cam,sceneCamera3d:{...cam.sceneCamera3d,mode:'thirdPerson'}};
 assert.equal(occlusionFades3d([third,hero,front],sceneCameraView(third,[third,hero,front]),bounds).size,0);
});

// 10 × 10 isometric map with a wall line on row 5 except column 8, and a plateau on columns 0–2 of rows 0–2.
const grid=()=>{const t={id:1,name:'Carte',type:'tilemap',x:0,y:0,w:640,h:320,visible:true,tilemap2d:{...defaultTilemap2d(),columns:10,rows:10,layout:'isometric',cells:{}}};
 for(let c=0;c<10;c++)for(let r=0;r<10;r++)t.tilemap2d.cells[c+','+r]=r===5&&c!==8?'wall':'grass';
 t.tilemap2d.heights={'0,0':1,'1,0':1,'0,1':1,'1,1':1};return t};
const expr=(op,inputs)=>({$expr:op,type:dataNodePorts({kind:'data',op}).outputs[0].type,inputs});

test('ISO.12 — Blueprint / WarNode isometric grid nodes', () => {
 const t=grid(),hero={id:7,name:'Héros',type:'object',x:0,y:0,w:24,h:40};const scope={entities:[t,hero]};
 for(const op of ['isoCellOf','isoPointToCell','isoCellCenter','isoStandAt','isoWalkable','isoHeight','isoCanStep','isoPathLength','isoPathCell','isoNextCell','isoDirection'])assert.ok(dataOperations[op],op);
 const c34=cellCenter2d(t.tilemap2d,0,0,3,4);
 // Stand the hero on 3,4, then read its cell back.
 const stand=evaluateDataExpression(expr('isoStandAt',{object:{entityId:7},cell:[3,4]}),scope);
 Object.assign(hero,{x:stand[0],y:stand[1]});
 assert.deepEqual(evaluateDataExpression(expr('isoCellOf',{object:{entityId:7}}),scope),[3,4]);
 assert.deepEqual(evaluateDataExpression(expr('isoCellCenter',{cell:[3,4]}),scope),[c34.x,c34.y]);
 assert.deepEqual(evaluateDataExpression(expr('isoPointToCell',{point:[c34.x,c34.y]}),scope),[3,4]);
 assert.equal(evaluateDataExpression(expr('isoWalkable',{cell:[3,5]}),scope),false);
 assert.equal(evaluateDataExpression(expr('isoWalkable',{cell:[8,5]}),scope),true);
 assert.equal(evaluateDataExpression(expr('isoHeight',{cell:[1,1]}),scope),1);
 assert.equal(evaluateDataExpression(expr('isoCanStep',{start:[2,1],goal:[1,1]}),scope),false,'cliff');
 assert.equal(evaluateDataExpression(expr('isoCanStep',{start:[2,2],goal:[3,2]}),scope),true);
 // Through the gap of the wall line: from 3,4 to 3,7.
 const length=evaluateDataExpression(expr('isoPathLength',{start:[3,4],goal:[3,7]}),scope);assert.ok(length>4);
 assert.deepEqual(evaluateDataExpression(expr('isoPathCell',{start:[3,4],goal:[3,7],index:length-1}),scope),[3,7]);
 assert.deepEqual(evaluateDataExpression(expr('isoPathCell',{start:[3,4],goal:[3,7],index:0}),scope),[3,4]);
 const next=evaluateDataExpression(expr('isoNextCell',{start:[3,4],goal:[3,7]}),scope);assert.equal(Math.max(Math.abs(next[0]-3),Math.abs(next[1]-4)),1);
 assert.throws(()=>evaluateDataExpression(expr('isoPathCell',{start:[3,4],goal:[3,7],index:99}),scope),/hors du chemin/);
 assert.equal(evaluateDataExpression(expr('isoDirection',{input:[1,1]}),scope),'NE');
 assert.throws(()=>evaluateDataExpression(expr('isoCellOf',{object:{entityId:7}}),{entities:[hero]}),/aucun Tilemap isométrique/);
});

// Walkable regions with the paths' step rule (4 directions).
function regions(map){
 const C=map.columns,R=map.rows,walk=(c,r)=>{const k=map.cells[c+','+r];return !!k&&!isWater2d(k)&&k!=='rock'&&k!=='wall'},id=new Int32Array(C*R).fill(-1);let n=0;
 for(let r0=0;r0<R;r0++)for(let c0=0;c0<C;c0++){if(id[r0*C+c0]>=0||!walk(c0,r0))continue;const q=[[c0,r0]];id[r0*C+c0]=n;
  while(q.length){const [c,r]=q.pop();for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=c+dc,y=r+dr;if(x<0||y<0||x>=C||y>=R||id[y*C+x]>=0||!walk(x,y)||!isoStepAllowed2d(map,c,r,dc,dr))continue;id[y*C+x]=n;q.push([x,y])}}n++}
 return n;
}
test('ISO.11 — Gaia isometric worlds in height levels, joined by stairs', () => {
 const flat={id:1,type:'tilemap',x:0,y:0,tilemap2d:defaultTilemap2d()},raised={id:2,type:'tilemap',x:0,y:0,tilemap2d:defaultTilemap2d()};
 generateWorld2d(flat,{view:'iso',preset:'highlands',columns:48,rows:48,seed:7});
 const r=generateWorld2d(raised,{view:'iso',preset:'highlands',columns:48,rows:48,seed:7,levels:3});
 assert.equal(flat.tilemap2d.heights,undefined,'levels 0: flat, as before');
 assert.deepEqual(raised.tilemap2d.cells,flat.tilemap2d.cells,'the same tiles');
 const levels=new Set(Object.values(raised.tilemap2d.heights));assert.deepEqual([...levels].sort(),[1,2,3]);
 assert.ok(r.stairs>0&&r.levels===3);
 // Every area that is connected on the flat world is still connected with the heights.
 assert.equal(regions(raised.tilemap2d),regions(flat.tilemap2d));
 // Water stays at level 0.
 for(const [k,v] of Object.entries(raised.tilemap2d.cells))if(isWater2d(v))assert.equal(isoCell2d(raised.tilemap2d,...k.split(',').map(Number)).height,0);
 // Regenerating flat removes the heights; other views ignore levels.
 generateWorld2d(raised,{view:'iso',preset:'highlands',columns:48,rows:48,seed:7,levels:0});assert.equal(raised.tilemap2d.heights,undefined);
 const top={id:3,type:'tilemap',x:0,y:0,tilemap2d:defaultTilemap2d()};generateWorld2d(top,{view:'top',columns:32,rows:32,levels:4});assert.equal(top.tilemap2d.heights,undefined);
});

test('review #476 — merged pockets connect through a real edge; CanStep never cuts corners', () => {
 const flat={id:1,type:'tilemap',x:0,y:0,tilemap2d:defaultTilemap2d()},raised={id:2,type:'tilemap',x:0,y:0,tilemap2d:defaultTilemap2d()};
 for(const seed of [1,2,3,7,11]){
  generateWorld2d(flat,{view:'iso',preset:'highlands',columns:48,rows:48,seed});generateWorld2d(raised,{view:'iso',preset:'highlands',columns:48,rows:48,seed,levels:3});
  assert.equal(regions(raised.tilemap2d),regions(flat.tilemap2d),'seed '+seed);
 }
 // Every preset, several seeds and level counts (300 worlds of 40 × 40 and 96 of 64 × 64 checked while fixing this).
 for(const preset of ['continent','islands','archipelago','highlands'])for(const seed of [1,2,3])for(const levels of [2,8]){
  generateWorld2d(flat,{view:'iso',preset,columns:32,rows:32,seed});generateWorld2d(raised,{view:'iso',preset,columns:32,rows:32,seed,levels});
  assert.equal(regions(raised.tilemap2d),regions(flat.tilemap2d),preset+' seed '+seed+' levels '+levels);
 }
 const t={id:1,type:'tilemap',x:0,y:0,tilemap2d:{...defaultTilemap2d(),columns:2,rows:2,layout:'isometric',cells:{'0,0':'grass','1,1':'grass','1,0':'wall','0,1':'wall'}}};
 assert.equal(evaluateDataExpression(expr('isoCanStep',{start:[0,0],goal:[1,1]}),{entities:[t]}),false);
 t.tilemap2d.cells['1,0']='grass';t.tilemap2d.cells['0,1']='grass';
 assert.equal(evaluateDataExpression(expr('isoCanStep',{start:[0,0],goal:[1,1]}),{entities:[t]}),true);
});
