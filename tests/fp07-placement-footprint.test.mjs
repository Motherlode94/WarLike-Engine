// FP.07 — Placement Footprint: the ground area an object occupies for placement, independent of its visual size.
import test from 'node:test';
import assert from 'node:assert/strict';
import {footprintPolygon,convexOverlap,convexHull,inspectPlacementFootprint,defaultPlacementFootprint} from '../js/core/placement-footprint.js';
import {placementBlockedBy,footprintOutline} from '../js/core/placement.js';
import {previewPlacement,clearPlacementPreviews} from '../js/core/placement-preview.js';
import {markerStrips,clearAllMarkers} from '../js/core/ground-markers.js';
import {clearAllGhosts} from '../js/core/ghost-preview.js';
import {componentChoices} from '../js/core/component-definitions.js';
const box=(id,x,y,extra={})=>({id,name:'B'+id,type:'mesh3d',assetId:'primitive-cube',x,y,w:128,h:64,depth3d:128,elevation3d:0,rotation:0,...extra});
const near=(a,b,e=1e-9)=>Math.abs(a-b)<=e;
const fp=(o)=>({...defaultPlacementFootprint(),...o});

test('FP.07 shapes on the ground (3D metres): rectangle by default = the object\'s, diamond, circle, polygon; offset and yaw',()=>{
 const o=box(1,0,0,{placementFootprint:fp({})});
 assert.deepEqual(footprintPolygon(o,'3d').map(p=>p.map(v=>+v.toFixed(9))),footprintOutline(box(1,0,0),'3d').map(p=>p.map(v=>+v.toFixed(9))),'empty sizes: the object\'s own rectangle');
 const d=footprintPolygon(box(1,0,0,{placementFootprint:fp({shape:'diamond',width:4,depth:2})}),'3d');assert.deepEqual(d,[[1,0],[3,1],[1,2],[-1,1]]);
 const c=footprintPolygon(box(1,0,0,{placementFootprint:fp({shape:'circle',radius:.5})}),'3d');assert.equal(c.length,24);assert.ok(c.every(([x,z])=>near(Math.hypot(x-1,z-1),.5,1e-9)));
 const p=footprintPolygon(box(1,0,0,{placementFootprint:fp({shape:'polygon',points:'-1,-1 ; 1,-1 ; 0,0 ; 1,1 ; -1,1'})}),'3d');assert.equal(p.length,4,'concave: its convex hull');
 const t=footprintPolygon(box(1,0,0,{rotation:90,placementFootprint:fp({width:2,depth:.5,offsetX:1})}),'3d');
 const xs=t.map(q=>q[0]),zs=t.map(q=>q[1]);assert.ok(near(Math.max(...xs)-Math.min(...xs),.5,1e-9)&&near(Math.max(...zs)-Math.min(...zs),2,1e-9),'turned with the object');
});

test('FP.07 the overlap test uses the footprint, not the visual size',()=>{
 // Two 2 m buildings 1.25 m apart overlap visually; with 1 m footprints they fit.
 const a=box(1,0,0),b=box(2,80,0);
 assert.ok(placementBlockedBy([a],b,{mode:'3d'}),'without footprints: blocked (historical rectangles)');
 const small=fp({width:1,depth:1});
 assert.equal(placementBlockedBy([{...a,placementFootprint:small}],{...b,placementFootprint:small},{mode:'3d'}),null,'small footprints: they fit');
 assert.ok(placementBlockedBy([{...a,placementFootprint:small}],b,{mode:'3d'}),'one custom, one historical: compared as shapes');
 // A round tower: a building at its corner does not touch the circle.
 const tower={...box(3,0,0),placementFootprint:fp({shape:'circle'})},corner=box(4,118,118,{w:64,depth3d:64}); // its nearest corner is 1.19 m from the tower's centre (circle: 1 m)
 assert.ok(placementBlockedBy([box(3,0,0)],corner,{mode:'3d'}),'square: the corner overlaps');
 assert.equal(placementBlockedBy([tower],corner,{mode:'3d'}),null,'round: the corner is free');
 // Larger than the visual (a yard around a house): blocks earlier.
 assert.ok(placementBlockedBy([{...a,placementFootprint:fp({width:4,depth:4})}],box(5,160,0),{mode:'3d'}));
 assert.equal(placementBlockedBy([a],box(5,160,0),{mode:'3d'}),null,'clear of the visual house, inside its 4 m yard');
});

test('FP.07 without the component, the overlap test is the historical one (many random cases)',()=>{
 let rnd=7;const r=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
 const custom=fp({width:0,depth:0});
 for(let i=0;i<400;i++){
  const a=box(1,r()*256,r()*256,{rotation:r()*360,w:32+r()*128,depth3d:32+r()*128}),b=box(2,r()*256,r()*256,{rotation:r()*360,w:32+r()*128,depth3d:32+r()*128});
  const plain=!!placementBlockedBy([a],b,{mode:'3d'}),shaped=!!placementBlockedBy([{...a,placementFootprint:custom}],{...b,placementFootprint:custom},{mode:'3d'});
  assert.equal(shaped,plain,'a default-size rectangle footprint gives the same answer as the historical turned rectangles ('+i+')');
 }
});

test('FP.07 isometric 2D: a diamond footprint spans several cells (a large building blocks its neighbours)',()=>{
 const cells={};for(let c=0;c<8;c++)for(let r=0;r<8;r++)cells[c+','+r]='grass';
 const map={id:100,name:'Iso',type:'tilemap',x:0,y:0,w:16*32,h:16*16,tilemap2d:{tileSize:32,columns:8,rows:8,cells,layout:'isometric'}};
 const house={id:1,name:'House',type:'object',x:240,y:100,w:24,h:30},barn={id:2,name:'Barn',type:'object',x:270,y:110,w:24,h:30};
 const plain=placementBlockedBy([map,house],barn,{mode:'2d'});
 const big={...house,placementFootprint:fp({shape:'diamond',width:96,depth:48})};
 assert.equal(placementBlockedBy([map,big],barn,{mode:'2d'})?.id,1,'the big diamond reaches the next cell');
 assert.equal(plain,null,'without it, different cells do not block');
 assert.deepEqual(footprintPolygon(big,'2d'),[[252,106],[300,130],[252,154],[204,130]],'diamond around the foot, 2:1');
});

test('FP.07 Inspector warnings, component registered, preview outline = the tested footprint',()=>{
 assert.deepEqual(inspectPlacementFootprint(fp({})),[]);
 assert.match(inspectPlacementFootprint(fp({shape:'polygon',points:'0,0 ; 1,0'}))[0],/moins de 3 points/);
 assert.match(inspectPlacementFootprint(fp({shape:'polygon',points:'-1,-1 ; 1,-1 ; 0,0 ; 1,1 ; -1,1'}))[0],/enveloppe convexe/);
 assert.match(inspectPlacementFootprint(fp({shape:'hexagon'}))[0],/forme inconnue/);
 for(const mode of ['2d','3d'])assert.ok(componentChoices(mode).some(d=>d.id==='placementFootprint'),mode);
 clearPlacementPreviews();clearAllGhosts();clearAllMarkers();
 const tower={...box(3,-2000,-2000),placementFootprint:fp({shape:'circle',radius:.75})};
 previewPlacement('k',[tower],tower,{x:0,y:0,elevation3d:0},'3d');
 const [strip]=markerStrips([tower],'3d');assert.equal(strip.points.length,25,'the circle drawn, closed');
 assert.ok(strip.points.every(([x,y])=>near(Math.hypot(x/64-1,y/64-1),.75,1e-6)),'centred on the placed copy');
 clearPlacementPreviews();clearAllMarkers();clearAllGhosts();
 assert.equal(convexHull([[0,0],[1,0],[1,1],[0,1],[.5,.5]]).length,4);assert.equal(convexOverlap([[0,0],[1,0],[1,1],[0,1]],[[1,0],[2,0],[2,1],[1,1]],.01),false,'touching edges do not overlap');
});

test('FP.07: editor-only marker groups (footprint gizmo, editor brush) are drawn in the Scene view only', async()=>{
 const {showMarkers}=await import('../js/core/ground-markers.js');
 const {state}=await import('../js/core/state.js');
 const {playView}=await import('../js/core/play-view.js');
 const {syncFootprintGizmos}=await import('../js/core/footprint-gizmo.js');
 const saved={playing:state.playing,mode:playView.mode,preview:playView.preview};
 const path={type:'path',points:[{x:0,y:0},{x:64,y:0}],color:'#ffd166'};
 const strips=()=>markerStrips([],'2d').length;
 try{
  clearAllMarkers();showMarkers('editor-brush',[path],{editorOnly:true});
  const views=[['Edit, Scene',false,'game',false,true],['Edit, Game tab',false,'game',true,false],['Play, Game view',true,'game',false,false],['Play, Scene view',true,'scene',false,true]];
  for(const [name,playing,mode,preview,shown] of views){
   Object.assign(state,{playing});Object.assign(playView,{mode,preview});
   assert.equal(strips()>0,shown,name);
  }
  // A player-facing group (FP.06 placement preview) is drawn in every view.
  showMarkers('placement:7',[path]);
  Object.assign(state,{playing:true});Object.assign(playView,{mode:'game',preview:false});
  assert.ok(strips()>0,'player preview in the Game view');
  // Showing the same key again without the flag makes it a player group; clearing drops the flag.
  clearAllMarkers();showMarkers('k',[path],{editorOnly:true});showMarkers('k',[path]);assert.ok(strips()>0);
  // Exported game: never drawn, even if a group were flagged.
  clearAllMarkers();Object.assign(state,{playing:false});Object.assign(playView,{mode:'game',preview:false});
  globalThis.__WARLIKE_BUILD__=true;showMarkers('editor-brush',[path],{editorOnly:true});assert.equal(strips(),0,'exported game');
  delete globalThis.__WARLIKE_BUILD__;assert.ok(strips()>0);
  // The footprint gizmo is editor-only whatever the pass order: shown once, filtered per pass.
  clearAllMarkers();
  const o={id:5,x:0,y:0,w:64,h:64,placementFootprint:fp({shape:'circle',radius:40})};
  syncFootprintGizmos([o],[5],'2d',true);assert.ok(strips()>0,'Scene view');
  Object.assign(state,{playing:true});Object.assign(playView,{mode:'game'});
  syncFootprintGizmos([o],[5],'2d',false);assert.equal(strips(),0,'Game view pass');
  Object.assign(playView,{mode:'scene'});assert.ok(strips()>0,'Scene view pass after the Game view pass');
 }finally{Object.assign(state,{playing:saved.playing});Object.assign(playView,{mode:saved.mode,preview:saved.preview});clearAllMarkers();delete globalThis.__WARLIKE_BUILD__}
});
