import test from 'node:test';
import assert from 'node:assert/strict';
import {glbStats,glbSummary} from '../js/core/glb-stats.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {flatGlbFixture} from './flat-glb-fixtures.mjs';

const tri=(n)=>new Float32Array(18*n);
test('counts triangles, parts, materials and dimensions from a geometry',()=>{
 const g={parts:[{vertices:tri(10),materialName:'Metal',roughness:.4,metallic:1,color:[.5,.5,.5,1]},{vertices:tri(5),materialName:'Metal'},{vertices:tri(2),materialName:'Glass',unlit:true}],sourceSize:[4,2,8],rig:null,materialWarnings:['texture manquante']};
 const s=glbStats(g);
 assert.equal(s.triangles,17);assert.equal(s.vertexSlots,51);assert.equal(s.parts,3);
 assert.deepEqual(s.materials.map(m=>[m.name,m.triangles]),[['Metal',15],['Glass',2]]);
 assert.equal(s.materials[0].metallic,1);assert.ok(s.materials[1].unlit);
 assert.deepEqual(s.dimensions,{x:4,y:2,z:8,longest:8});assert.deepEqual(s.warnings,['texture manquante']);assert.equal(s.hasAnimation,false);
 assert.equal(glbSummary(s),'17 triangles · 2 matériaux · 4.00 × 2.00 × 8.00 m');
});

test('animations and bones are listed; empty clips do not count as animated',()=>{
 const rig={nodes:new Array(12),animations:[{name:'walk',duration:1.2,channels:[1,2,3]},{name:'empty',duration:0,channels:[]}]};
 const s=glbStats({parts:[{vertices:tri(1)}],sourceSize:[1,1,1],rig});
 assert.equal(s.bones,12);assert.deepEqual(s.animations,[{name:'walk',duration:1.2,channels:3},{name:'empty',duration:0,channels:0}]);assert.ok(s.hasAnimation);
 assert.match(glbSummary(s),/2 animations$/);
 assert.equal(glbStats({parts:[{vertices:tri(1)}],sourceSize:[1,1,1],rig:{nodes:[],animations:[{duration:0,channels:[]}]}}).hasAnimation,false);
});

test('robust to missing or non finite data and does not mutate its input',()=>{
 const empty=glbStats(null);assert.equal(empty.triangles,0);assert.equal(empty.dimensions.longest,0);assert.deepEqual(empty.materials,[]);
 const g={parts:[{vertices:tri(1),color:[NaN,1,1,1]}],sourceSize:[NaN,2,1]};const before=JSON.stringify(g);
 const s=glbStats(g);assert.equal(s.dimensions.x,0);assert.deepEqual(s.materials[0].color,[0,1,1,1]);assert.equal(JSON.stringify(g),before);
});

test('statistics of a real parsed GLB match its geometry',()=>{
 const geometry=parseGlb(flatGlbFixture({axis:1}));
 const s=glbStats(geometry);
 assert.equal(s.triangles,geometry.triangleCount);assert.ok(s.triangles>0&&s.materials.length>=1);
 assert.ok(s.dimensions.longest>0);assert.equal(s.dimensions.y,0,'a flat model keeps its exact flat axis');
});
