import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localShadowViews3d,shadowFaceContainsSphere3d} from '../js/core/shadow-map-3d.js';

test('point shadow only draws a bounded caster into intersecting cube faces',()=>{
 const views=localShadowViews3d({position:[0,0,0],range:20,spot:false},0);
 const sphere={c:[8,0,0],r:.5};
 assert.deepEqual(views.filter(v=>shadowFaceContainsSphere3d(v,sphere)).map(v=>v.tile),[0]);
 // At a face seam both faces must render the caster.
 assert.deepEqual(views.filter(v=>shadowFaceContainsSphere3d(v,{c:[8,8,0],r:.5})).map(v=>v.tile),[0,2]);
 assert.equal(views.filter(v=>shadowFaceContainsSphere3d(v,null)).length,6);
});
test('spot cone keeps intersecting bounds and rejects outside bounds',()=>{
 const [v]=localShadowViews3d({position:[0,0,0],direction:[0,0,1],range:20,spot:true,cone:Math.cos(Math.PI/6)},0);
 assert.equal(shadowFaceContainsSphere3d(v,{c:[0,0,10],r:1}),true);
 assert.equal(shadowFaceContainsSphere3d(v,{c:[15,0,10],r:1}),false);
 assert.equal(shadowFaceContainsSphere3d(v,{c:[0,0,-10],r:1}),false);
 assert.equal(shadowFaceContainsSphere3d(v,{c:[0,0,21],r:2}),true);
 assert.equal(shadowFaceContainsSphere3d(v,{c:[0,0,24],r:1}),false);
});
test('shadow shader branches before RGB conversion and preserves alpha clipping',()=>{
 const s=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 const shader=s.slice(s.indexOf('const fs='));
 assert.match(shader,/if\(uShadowPass\)\{\s*if\(uAlphaCutoff>=0\.\)\{\s*float alpha=uColor\.a\*vVertexColor\.a;\s*if\(uUseTexture\)alpha\*=texture2D\(uBaseColorTexture,vTexcoord\)\.a;\s*if\(alpha<uAlphaCutoff\)discard;/);
 assert.ok(shader.indexOf('if(uShadowPass)')<shader.indexOf('pow(texel.rgb'));
 assert.match(s,/bind\(mesh,vertexBuffer,shadowDrawing&&!fade\)/);
 assert.match(s,/shadowDrawing=false;gl\.uniform1i\(u\.shadowPass,0\)/);
});
