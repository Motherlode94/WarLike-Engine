import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {gaiaWorldToEntities,heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';
import {fillTerrainScatter,scatterInstances} from '../js/core/gaia-scatter.js';
import {ENGINE_VERSION} from '../js/core/engine-version.js';
import {cpus} from 'node:os';
const out='.validation-tools/perf-rts';
await mkdir(out,{recursive:true});
const report={schema:'warlike.perf-rts.environment.v1',version:ENGINE_VERSION,cpu:cpus()[0]?.model,cases:[],limitations:['CPU generation and sampling only; no GPU, streaming or browser FPS certification.','Synthetic building footprints, not GLB models.','Fixed 129 samples per tile edge; spatial sampling differs across tile sizes.','Vegetation density is capped by existing Gaia rules.']};
for(const km of [1,2,4,8]){
 try{
  const side=Math.ceil(km*1000/2048),size=km*1000/side,resolution=129,tiles=[];
  const height=(x,z)=>.25+.12*Math.sin(x/170)*Math.cos(z/210);
  const started=performance.now();
  for(let tz=0;tz<side;tz++)for(let tx=0;tx<side;tx++){
   const offsetX=(tx+.5)*size,offsetZ=(tz+.5)*size;
   const heights=Array.from({length:resolution**2},(_,i)=>height(tx*size+(i%resolution)*size/(resolution-1),tz*size+Math.floor(i/resolution)*size/(resolution-1)));
   tiles.push({tileX:tx,tileZ:tz,collision:{schema:'warlike.terrain.heightfield.v1',resolution,size,height:80,offsetX,offsetZ,heights}});
  }
  const terrain=gaiaWorldToEntities({schema:'warlike.gaia.world.v1',tiles}),generationMs=performance.now()-started;
  const buildings=[];
  for(const t of terrain){
   const f=t.terrainHeightfield;
   for(let i=0;i<64;i++){
    const x=f.offsetX-size*.4+(i%8)*size*.1,z=f.offsetZ-size*.4+Math.floor(i/8)*size*.1;
    buildings.push({id:terrain.length+buildings.length+1,type:'mesh3d',assetId:'primitive-cube',x:x*64,y:z*64,w:512,h:384,depth3d:512,elevation3d:heightfieldAt3d(f,x+4,z+4),collision3d:true,solid3d:true});
   }
   fillTerrainScatter(t,{kind:'tree',density:2});fillTerrainScatter(t,{kind:'rock',density:1});
  }
  let seamError=0;
  for(let tz=0;tz<side;tz++)for(let tx=0;tx<side;tx++){
   const a=terrain[tz*side+tx].terrainHeightfield;
   for(let k=0;k<resolution;k++){
    if(tx+1<side){const b=terrain[tz*side+tx+1].terrainHeightfield;seamError=Math.max(seamError,Math.abs(a.heights[k*resolution+resolution-1]-b.heights[k*resolution])*80)}
    if(tz+1<side){const b=terrain[(tz+1)*side+tx].terrainHeightfield;seamError=Math.max(seamError,Math.abs(a.heights[(resolution-1)*resolution+k]-b.heights[k])*80)}
   }
  }
  const entities=[...terrain,...buildings],memBefore=process.memoryUsage(),t0=performance.now();let instances=0,chunks=0,instanceBytes=0,limitedTiles=0;
  for(const t of terrain){const result=scatterInstances(t,entities);instances+=result.total;limitedTiles+=Number(result.limited.length>0);for(const list of Object.values(result.kinds))for(const c of list){chunks++;instanceBytes+=c.data.byteLength;assert.equal(c.data.length,c.count*14)}}
  const scatterMs=performance.now()-t0;
  assert.ok(seamError<1e-8);assert.ok(instances>0);assert.ok(buildings.every(o=>Number.isFinite(o.elevation3d)));
  report.cases.push({areaKm2:km*km,tileCount:terrain.length,tileSizeM:size,resolution,heightSamples:tiles.length*resolution**2,buildings:buildings.length,instances,chunks,instanceBytes,limitedTiles,seamErrorM:seamError,generationMs,scatterMs,memBefore,memAfter:process.memoryUsage(),passed:true});
 }catch(error){report.cases.push({areaKm2:km*km,passed:false,error:String(error)})}
 await writeFile(out+'/environment.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report.cases.at(-1)));
}
report.passed=report.cases.length===4&&report.cases.every(c=>c.passed);
await writeFile(out+'/environment.json',JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
