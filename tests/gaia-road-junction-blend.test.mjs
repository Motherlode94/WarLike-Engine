// Roads meet their junction plateau without a step on slopes; junctions follow their roads; the road collider is the
// very mesh that is drawn (same plateaus); sidewalks stop at the plateau.
import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeEditableTerrain,applyTerrainBrush} from '../js/core/gaia-terrain-sculpt.js';
import {createRoadSpline,roadSplineEntity,roadSurfaceBuffers3d,roadSurfaceGeometry3d,roadJunctionBlend,editRoadSpline,setRoadEntitySpline} from '../js/core/gaia-road-spline.js';
import {findGaiaRoadJunctions,roadJunctionEntity,roadJunctionBuffers3d,junctionPlateau3d,roadJunctionPlateaus3d,syncRoadJunctions3d} from '../js/core/gaia-road-junctions.js';
import {roadStreetscapeBuffers3d} from '../js/core/gaia-road-streetscape.js';
import {followRoadJunctions3d} from '../js/core/gaia-road-follow.js';

// A 20 m Gaia tile with a hill east of the crossing: the junction footprint is higher on one side.
function slope(){
 const t={id:1,name:'Gaia',type:'terrain3d',x:-640,y:-640,w:1280,h:16,depth3d:1280,enabled:true,visible:true,collision3d:true,color:'#557755'};
 initializeEditableTerrain(t,{resolution:33,maxHeight:8});
 for(let i=0;i<3;i++)applyTerrainBrush(t,{x:6,z:0,radius:6,mode:'raise',strength:1});
 const a=roadSplineEntity(2,createRoadSpline([{x:-9,z:0},{x:9,z:0}],{width:4,elevationOffset:.05}));
 const b=roadSplineEntity(3,createRoadSpline([{x:0,z:-9},{x:0,z:9}],{width:4,elevationOffset:.05}));
 const j=roadJunctionEntity(4,findGaiaRoadJunctions([a,b])[0]);
 return {t,a,b,j,entities:[t,a,b,j]};
}
test('a road ramps into its junction plateau: no step at the edge, smooth ramp', () => {
 const {t,a,b,j,entities}=slope(),plateau=junctionPlateau3d(j.roadJunction3d,[a,b],[t]);
 const plain=roadSurfaceGeometry3d(b.roadSpline,[t]);
 const edge=s=>Math.hypot((s.left.x+s.right.x)/2,(s.left.z+s.right.z)/2);
 // Before: the road meets the plateau with a step (the plateau stands on the highest point of its footprint).
 const before=Math.max(...plain.crossSections.filter(s=>Math.abs(edge(s)-j.roadJunction3d.radius)<.8).map(s=>Math.abs(plateau.y-s.left.y)));
 assert.ok(before>.2,'there was a step before: '+before);
 const plateaus=roadJunctionPlateaus3d(b,entities);assert.equal(plateaus.length,1);assert.equal(plateaus[0].y,plateau.y);
 const blended=roadSurfaceGeometry3d(b.roadSpline,[t],{plateaus}).crossSections;
 for(const s of blended){const d=edge(s);if(d<=j.roadJunction3d.radius)assert.equal(s.left.y,plateau.y,'on the plateau at '+d)}
 // Between consecutive sections the height changes gently (no step), and far away the road is unchanged.
 let steepest=0;for(let i=1;i<blended.length;i++){const run=Math.hypot(blended[i].left.x-blended[i-1].left.x,blended[i].left.z-blended[i-1].left.z);steepest=Math.max(steepest,Math.abs(blended[i].left.y-blended[i-1].left.y)/run)}
 assert.ok(steepest<.45,'ramp slope '+steepest);
 for(let i=0;i<blended.length;i++)if(edge(blended[i])>j.roadJunction3d.radius+roadJunctionBlend(b.roadSpline))assert.equal(blended[i].left.y,plain.crossSections[i].left.y);
});
test('render mesh = Rapier mesh: same plateaus, no triangles under the plateau, sidewalks stop at it', () => {
 const {t,a,b,entities}=slope(),plateaus=roadJunctionPlateaus3d(a,entities);
 const mesh=roadSurfaceBuffers3d(a.roadSpline,[t],{plateaus}),full=roadSurfaceBuffers3d(a.roadSpline,[t]);
 assert.ok(mesh.triangleCount<full.triangleCount,'triangles under the plateau left to the plateau');
 for(let i=0;i<mesh.indices.length;i++){const v=mesh.indices[i]*3,r=i*6;for(let k=0;k<3;k++)assert.equal(mesh.positions[v+k],mesh.renderVertices[r+k])}
 const street=roadStreetscapeBuffers3d(a.roadSpline,[t],[],{plateaus}),r=plateaus[0].radius;
 for(let i=0;i<street.sidewalks.positions.length;i+=3)assert.ok(Math.hypot(street.sidewalks.positions[i],street.sidewalks.positions[i+2])>r-.01||Math.abs(street.sidewalks.positions[i+2])>2,'no sidewalk across the junction');
 assert.ok(roadStreetscapeBuffers3d(a.roadSpline,[t],[]).sidewalks.positions.length>street.sidewalks.positions.length);
});
test('junctions follow their roads; removed when the roads no longer cross; the follower sees every editor change', () => {
 const {a,b,j,entities}=slope();
 setRoadEntitySpline(b,editRoadSpline(b.roadSpline,{action:'translate',dx:2,dz:0}));
 assert.deepEqual(syncRoadJunctions3d(entities,[b.id]),{updated:[4],removed:[]});
 assert.ok(Math.abs(j.roadJunction3d.center.x-2)<1e-6&&Math.abs(j.roadJunction3d.center.z)<1e-6);assert.equal(j.x,(2-j.roadJunction3d.radius)*64);
 assert.deepEqual(syncRoadJunctions3d(entities,[b.id]),{updated:[],removed:[]},'idempotent');
 const seen=new Map();followRoadJunctions3d(entities,seen);
 setRoadEntitySpline(b,editRoadSpline(b.roadSpline,{action:'translate',dx:-1,dz:0}));
 assert.deepEqual(followRoadJunctions3d(entities,seen),{updated:[4],removed:[]});assert.ok(Math.abs(j.roadJunction3d.center.x-1)<1e-6);
 setRoadEntitySpline(b,editRoadSpline(b.roadSpline,{action:'translate',dx:30,dz:0}));
 assert.deepEqual(followRoadJunctions3d(entities,seen),{updated:[],removed:[4]});assert.equal(entities.some(e=>e.roadJunction3d),false);
 assert.deepEqual(followRoadJunctions3d(entities,seen),{updated:[],removed:[]});void a;
});
