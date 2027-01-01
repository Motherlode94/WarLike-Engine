// 3D renderer: frustum culling and GPU instancing (pure parts + wiring).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cullSphere3d,sphereInFrustum3d,screenRadiusPixels3d,skinUpdateInterval3d,sphereInShadowFrame3d,cullState3d} from '../js/core/frustum-culling-3d.js';
import {createInstanceBatches3d,instanceStride3d} from '../js/core/instancing-3d.js';
import {sunShadowFrame3d} from '../js/core/shadow-map-3d.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const cam={eye:[0,0,0],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],fieldOfView:60,nearClip:.1,farClip:100};
const at=(x,y,z,radius=1)=>({center:[x,y,z],radius});

test('perspective frustum: in front is visible, behind / beside / beyond far is not',()=>{
 assert.equal(sphereInFrustum3d(cam,16/9,at(0,0,-10)),true);
 assert.equal(sphereInFrustum3d(cam,16/9,at(0,0,10)),false,'behind the camera');
 assert.equal(sphereInFrustum3d(cam,16/9,at(0,0,-150)),false,'beyond the far clip');
 assert.equal(sphereInFrustum3d(cam,16/9,at(0,0,-100.5)),true,'touching the far clip');
 assert.equal(sphereInFrustum3d(cam,16/9,at(40,0,-10)),false,'far to the side');
 assert.equal(sphereInFrustum3d(cam,16/9,at(0,30,-10)),false,'far above');
 // Half width at depth 10 = 10·tan(30°)·16/9 ≈ 10.26.
 assert.equal(sphereInFrustum3d(cam,16/9,at(10,0,-10,.1)),true);
 assert.equal(sphereInFrustum3d(cam,16/9,at(12,0,-10,.1)),false);
 assert.equal(sphereInFrustum3d(cam,16/9,at(12,0,-10,3)),true,'a large object straddling the edge stays');
 assert.equal(sphereInFrustum3d(cam,16/9,at(0,0,.5,1)),true,'an object around the camera stays');
 // Narrow lens sees less.
 assert.equal(sphereInFrustum3d({...cam,fieldOfView:20},16/9,at(10,0,-10,.1)),false);
});

test('orthographic camera uses its Size',()=>{
 const ortho={...cam,projection:'orthographic',orthographicSize:5};
 assert.equal(sphereInFrustum3d(ortho,2,at(9,4,-50,.5)),true);
 assert.equal(sphereInFrustum3d(ortho,2,at(11,0,-50,.5)),false);
 assert.equal(sphereInFrustum3d(ortho,2,at(0,6,-50,.5)),false);
});

test('never hides an object on unusable input',()=>{
 assert.equal(sphereInFrustum3d(null,1,at(0,0,50)),true);
 assert.equal(sphereInFrustum3d({...cam,eye:[NaN,0,0]},1,at(0,0,50)),true);
 assert.equal(sphereInFrustum3d(cam,0,at(0,0,50)),true);
 assert.equal(sphereInFrustum3d(cam,1,null),true);
 assert.equal(cullSphere3d({x:0,y:0,z:0,w:NaN,h:1,d:1}),null);
 assert.equal(cullState3d(cam,1,cullSphere3d({x:NaN,y:0,z:0,w:1,h:1,d:1})),'visible');
});

test('bounding sphere: margin, and the parent correction moves and scales it',()=>{
 const s=cullSphere3d({x:1,y:2,z:3,w:2,h:2,d:1});
 assert.deepEqual(s.center,[1,2,3]);assert.equal(s.radius,1.5*1.5+.5);
 // Parent: scale ×3, translation (10,0,0).
 const m=[3,0,0,0, 0,3,0,0, 0,0,3,0, 10,0,0,1],p=cullSphere3d({x:1,y:2,z:3,w:2,h:2,d:1},m);
 assert.deepEqual(p.center,[13,6,9]);assert.equal(p.radius,1.5*3*1.5+.5);
 assert.equal(cullSphere3d({x:0,y:0,z:0,w:1,h:1,d:1},[1,2,3]),null,'a malformed matrix is not trusted');
});

test('an off-screen object inside the sun shadow volume is kept for shadows only',()=>{
 const frame=sunShadowFrame3d(cam,[.3,.8,.2]);assert.ok(frame);
 const behind=at(0,1,6,1);
 assert.equal(sphereInFrustum3d(cam,16/9,behind),false);assert.equal(sphereInShadowFrame3d(frame,behind),true);
 assert.equal(cullState3d(cam,16/9,behind,frame,true),'shadow');
 assert.equal(cullState3d(cam,16/9,behind,frame,false),'culled','Cast Shadows off');
 assert.equal(cullState3d(cam,16/9,behind,null,true),'culled','shadows disabled');
 assert.equal(cullState3d(cam,16/9,at(0,1,400,1),frame,true),'culled','outside the shadow volume');
 assert.equal(cullState3d(cam,16/9,at(0,0,-10),frame,true),'visible');
});

test('instance batches group by mesh and material and keep per-instance data',()=>{
 const batches=createInstanceBatches3d(),cube={count:36},ball={count:96},singles=[];
 const add=(mesh,r,m,cast,shadowOnly,x,color)=>batches.add(mesh,r,m,cast,shadowOnly,[x,0,0],[1,2,3],[0,0,0,1],color,()=>singles.push(x));
 add(cube,.7,0,true,false,1,[1,0,0,1]);add(cube,.7,0,true,false,2,[0,1,0]);add(ball,.7,0,true,false,3,[1,1,1,1]);
 add(cube,.2,0,true,false,4,[1,1,1,1]);add(cube,.7,0,false,false,5,[1,1,1,1]);add(cube,.7,0,true,true,6,[1,1,1,1]);
 const list=batches.list();assert.deepEqual(list.map(b=>[b.mesh.count,b.count]),[[36,2],[96,1],[36,1],[36,1],[36,1]]);
 const data=list[0].data();assert.ok(data instanceof Float32Array);assert.equal(data.length,2*instanceStride3d);
 assert.deepEqual([...data.slice(0,14)],[1,0,0, 1,2,3, 0,0,0,1, 1,0,0,1]);
 assert.deepEqual([...data.slice(14,28)],[2,0,0, 1,2,3, 0,0,0,1, 0,1,0,1],'missing alpha defaults to opaque');
 assert.deepEqual([list[3].castShadows,list[4].shadowOnly],[false,true]);
 list[1].singles[0]();assert.deepEqual(singles,[3],'a lone mesh keeps its ordinary draw');
});

test('renderer wiring: culling and instancing can be switched off and never apply to shared draw lists',()=>{
 const source=viewport3dSource();
 assert.match(source,/view3d\.frustumCulling!==false&&cameraStack\.length<=1/);
 assert.match(source,/view3d\.instancing!==false/);
 assert.match(source,/getExtension\('ANGLE_instanced_arrays'\)/);
 assert.match(source,/if\(!entry\.shadowOnly\)entry\.draw\(\)/,'shadow-only objects are skipped in the main pass');
 assert.match(source,/bindAttribLocation\(p,0,'aPosition'\)/);
 assert.match(source,/uInstanced\)\{iPosition=aInstPosition/);
 // The non-instanced path still reads the uniforms: existing fixtures keep working.
 assert.match(source,/else\{iPosition=uPosition;iScale=uScale;iRotation=uRotation;vVertexColor=aVertexColor;\}/);
 assert.match(source,/!socketParents\.has\(o\.id\)/,'objects carrying sockets are never culled');
});

test('shadow pass: objects outside the sun shadow volume are skipped, also when frustum culling is off for camera stacks',()=>{
 const source=viewport3dSource();
 assert.match(source,/entry\.castShadow!==false&&entry\.inShadow!==false\)entry\.draw\(\)/,'sun pass uses the shared castShadow predicate');
 assert.match(source,/shadowCasting\(object\)!=='off'/,'Cast Shadows Off never casts, sun or local');
 assert.match(source,/if\(\(cullActive\|\|cullShadowFrame\)&&o!==view3d\.assetPlacementPreview/);
 assert.match(source,/o\.castShadows!==false&&inShadow,shadowOnly/,'instances inside and outside the volume are batched apart');
 const frame=sunShadowFrame3d(cam,[.3,.8,.2]);
 assert.equal(sphereInShadowFrame3d(frame,at(0,0,-16,1)),true,'around the shadow focus');
 assert.equal(sphereInShadowFrame3d(frame,at(0,0,-120,1)),false,'a distant building');
 assert.equal(sphereInShadowFrame3d(frame,at(0,0,-120,90)),true,'unless it is big enough to reach the volume');
 assert.equal(sphereInShadowFrame3d(null,at(0,0,0,1)),false);
});

test('an object smaller than a pixel is culled, a nearby one of the same size is not',()=>{
 const camera={eye:[0,0,0],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],fieldOfView:60,nearClip:.1,farClip:1000};
 const small={center:[0,0,-600],radius:.5};
 assert.equal(sphereInFrustum3d(camera,1.6,small),true);
 assert.equal(sphereInFrustum3d(camera,1.6,small,720),false);
 assert.equal(sphereInFrustum3d(camera,1.6,{center:[0,0,-20],radius:.5},720),true);
 assert.equal(sphereInFrustum3d(camera,1.6,{center:[0,0,-400],radius:5},720),true);
});

test('far or tiny characters are re-posed less often, near ones every image',()=>{
 const camera={eye:[0,0,0],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],fieldOfView:60,nearClip:.1,farClip:1000};
 const near=screenRadiusPixels3d(camera,{center:[0,0,-5],radius:1},720),far=screenRadiusPixels3d(camera,{center:[0,0,-200],radius:1},720);
 assert.ok(near>far&&far>0);
 assert.equal(skinUpdateInterval3d(near),1);
 assert.equal(skinUpdateInterval3d(10),4);
 assert.equal(skinUpdateInterval3d(40),2);
 assert.equal(skinUpdateInterval3d(Infinity),1);
 assert.equal(screenRadiusPixels3d(null,{center:[0,0,0],radius:1},720),Infinity);
});

test('terrain draws merge contiguous ranges and keep offscreen casters in the sun pass',async()=>{
 const {terrainDrawRanges3d}=await import('../js/core/frustum-culling-3d.js');
 const tiles=[-1,0,20,1].map((x,i)=>({x,y:0,z:0,radius:.5,first:i*6,count:6}));
 const ranges=visible=>{
  const result=[];
  terrainDrawRanges3d(tiles,[0,0,-10],visible,(first,count)=>result.push([first,count]));
  return result;
 };
 assert.deepEqual(ranges(s=>sphereInFrustum3d(cam,1,s)),[[0,12],[18,6]]);
 assert.deepEqual(ranges(s=>sphereInShadowFrame3d({...cam,extent:25,near:0,far:30},s)),[[0,24]]);
 assert.deepEqual(ranges(()=>false),[]);
});

test('road batches keep whole triangles and conservative bounds across tile edges',async()=>{
 const {roadDrawTiles3d,terrainDrawRanges3d}=await import('../js/core/frustum-culling-3d.js');
 const data=new Float32Array(771*6);
 for(let i=0;i<771;i++)data.set([i,-i,i*2],i*6);
 const tiles=roadDrawTiles3d(data);
 assert.deepEqual(tiles.map(t=>[t.first,t.count]),[[0,768],[768,3]]);
 for(const t of tiles)for(let i=t.first;i<t.first+t.count;i++)
  assert.ok(Math.hypot(i-t.x,-i-t.y,2*i-t.z)<=t.radius);
 const ranges=[];
 terrainDrawRanges3d(tiles,[0,0,0],s=>s.center[0]>700,(...args)=>ranges.push(args));
 assert.deepEqual(ranges,[[768,3]]);
});

test('one opaque palette retains per-corner colours and excludes special materials',async()=>{
 const {palettePlan3d,packPose3d}=await import('../js/core/instancing-3d.js');
 const a={vertices:new Float32Array(18).fill(1),color:[1,0,0,1],alphaMode:'OPAQUE'};
 const b={...a,vertices:new Float32Array(36).fill(2),color:[0,1,0,1]};
 const group=palettePlan3d([a,b]);
 assert.equal(group.colors.length,36);
 assert.deepEqual([...group.colors.slice(8,16)],[1,0,0,1,0,1,0,1]);
 assert.deepEqual([...packPose3d(group,[a.vertices,b.vertices],[])],[...a.vertices,...b.vertices]);
 for(const extra of [{alphaMode:'BLEND'},{texture:{}},{emissive:[0,0,.1]},{vertexColors:new Float32Array(24)}])
  assert.equal(palettePlan3d([a,{...b,...extra}]),null);
});

test('tile index streams rebuild only on changes and support large road meshes',async()=>{
 const {updateTileIndices3d}=await import('../js/core/frustum-culling-3d.js');
 const stream={indices:new Uint32Array(9)};
 assert.equal(updateTileIndices3d(stream,[0,3,75000,6]),true);
 assert.deepEqual([...stream.indices],[0,1,2,75000,75001,75002,75003,75004,75005]);
 assert.equal(updateTileIndices3d(stream,[0,3,75000,6]),false);
 assert.equal(updateTileIndices3d(stream,[6,3,75000,3]),true);
 assert.equal(stream.count,6);
 assert.deepEqual([...stream.indices.slice(0,6)],[6,7,8,75000,75001,75002]);
});
