import test from 'node:test';
import assert from 'node:assert/strict';
import {componentChoices} from '../js/core/component-definitions.js';
import {unityComponentCategory} from '../js/ui/component-browser.js';
import {parsePositions,linePoints,effectStrips,updateEffectRenderers,resetEffectRenderers,trailPoints,applyParticleForceFields,lensFlareElements,drawEffectRenderers2d,effectStyleAt} from '../js/core/effect-renderers.js';
import {playerModules} from '../js/core/player-modules.js';

test('Effects components are listed and shipped in exported games',()=>{
 for(const id of ['lineRenderer','trailRenderer','particleSystemForceField'])for(const mode of ['2d','3d'])assert.equal(unityComponentCategory(componentChoices(mode).find(d=>d.id===id)),'Effects');
 assert.ok(componentChoices('3d').some(d=>d.id==='lensFlare')&&!componentChoices('2d').some(d=>d.id==='lensFlare'));
 assert.ok(playerModules.includes('js/core/effect-renderers.js'));
});

test('Line Renderer: local points follow the object position and rotation',()=>{
 assert.deepEqual(parsePositions('0,0 ; 10,5,2 ; bad'),[[0,0,0],[10,5,2]]);
 const o={x:100,y:100,w:20,h:20,rotation:90,lineRenderer:{enabled:true,positions:'0,0 ; 50,0',useWorldSpace:false}};
 const pts=linePoints(o,'2d');
 assert.deepEqual(pts.map(p=>p.map(v=>Math.round(v))),[[110,110,0],[110,160,0]],'2D: +90° turns +X toward +Y (canvas clockwise)');
 o.lineRenderer.useWorldSpace=true;assert.deepEqual(linePoints(o,'2d'),[[0,0,0],[50,0,0]]);
 const cube={type:'mesh3d',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:1,rotation:0,lineRenderer:{enabled:true,positions:'0,0,0 ; 0,0,64'}};
 const p3=linePoints(cube,'3d');assert.deepEqual(p3[1].map(Math.round),[32,32,160],'third value is height (scene units)');
 o.lineRenderer.loop=true;o.lineRenderer.positions='0,0;10,0;10,10';assert.equal(effectStrips([o],'2d')[0].points.length,4);
});

test('Trail Renderer records movement and fades out after Time',()=>{
 resetEffectRenderers();
 const o={id:1,x:0,y:0,w:10,h:10,trailRenderer:{enabled:true,time:.5,minVertexDistance:4,startWidth:10,endWidth:0,startAlpha:1,endAlpha:0}};
 const ctx={playing:true,mode:'2d',entities:[o]};
 for(let i=0;i<5;i++){o.x+=20;updateEffectRenderers(.1,ctx)}
 const pts=trailPoints(o,'2d');assert.equal(pts.length,6);
 assert.equal(pts.at(-1).age,0);assert.ok(pts[0].age>.7);
 for(let i=0;i<10;i++)updateEffectRenderers(.1,ctx);
 assert.ok(trailPoints(o,'2d').length<=2,'old points removed');
 assert.deepEqual(effectStyleAt(o.trailRenderer,1),{width:0,color:[1,1,1],alpha:0});
});

test('Force field pushes, pulls and only inside its radius',()=>{
 const field={x:0,y:0,w:0,h:0,particleSystemForceField:{enabled:true,radius:100,directionX:50,gravity:0,drag:0}};
 const near={mode:'2d',x:10,y:0,vx:0,vy:0},far={mode:'2d',x:500,y:0,vx:0,vy:0};
 assert.equal(applyParticleForceFields([near,far],[field],1,'2d'),1);
 assert.deepEqual([near.vx,far.vx],[50,0]);
 field.particleSystemForceField={enabled:true,radius:100,gravity:30};const p={mode:'2d',x:50,y:0,vx:0,vy:0};
 applyParticleForceFields([p],[field],1,'2d');assert.equal(p.vx,-30,'gravity pulls toward the centre');
});

test('Lens Flare elements run from the light through the screen centre and fade at edges',()=>{
 const els=lensFlareElements({x:200,y:150},800,600,{brightness:1});
 assert.equal(els.length,6);assert.deepEqual([els[0].x,els[0].y],[200,150]);assert.deepEqual([els[3].x,els[3].y],[400,300]);
 assert.equal(lensFlareElements({x:-500,y:300},800,600).length,0,'off-screen: no flare');
});

test('2D drawing strokes each segment with interpolated width and colour',()=>{
 const calls=[];const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){calls.push([this.lineWidth,this.strokeStyle])},set lineCap(v){},set lineJoin(v){}};
 drawEffectRenderers2d(ctx,[{x:0,y:0,w:0,h:0,lineRenderer:{enabled:true,positions:'0,0;10,0;20,0',useWorldSpace:true,startWidth:10,endWidth:2,startColor:'#ff0000',endColor:'#0000ff'}}]);
 assert.equal(calls.length,2);assert.equal(calls[0][0],8);assert.equal(calls[1][0],4);
 assert.match(calls[0][1],/^rgba\(191,0,64,1\)$/);
});
