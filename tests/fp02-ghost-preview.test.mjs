// FP.02 — Runtime Ghost Renderer: the ghost registry (what the 2D and 3D renderers draw).
import test from 'node:test';
import assert from 'node:assert/strict';
import {showGhosts,clearGhosts,clearAllGhosts,ghostObjects,ghostShade,ghostGroups,ghostSpecs,GHOST_DEFAULTS} from '../js/core/ghost-preview.js';
import {stopRuntimeSession} from '../js/core/runtime-session.js';
const unit=(id,x,y,extra={})=>({id,name:'Unit '+id,type:'mesh3d',x,y,w:64,h:64,depth3d:32,elevation3d:2,rotation:10,model3dId:'soldier',navMeshAgent:{enabled:true},warScripts:[{scriptId:'s'}],rigidbody:{mass:1},tags:['Player'],parentId:7,...extra});

test('FP.02 a ghost takes its source look, with its own place, facing, opacity and tint',()=>{
 clearAllGhosts();const a=unit(1,0,0),scene=[a];
 assert.equal(showGhosts('formation',[{source:a,x:500,y:300,rotation:90,opacity:.3,tint:'#ff0000',tintStrength:.5}]),1);
 const [g]=ghostObjects(scene,'3d');
 assert.equal(g.model3dId,'soldier');assert.equal(g.x,500-32);assert.equal(g.y,300-16);assert.equal(g.elevation3d,2);assert.equal(g.rotation,90);
 assert.deepEqual(g._ghost,{opacity:.3,state:'neutral',pulse:0,tint:[1,0,0],strength:.5,pose:'rest',clip:'',time:0,castShadows:false,sourceId:1});
 assert.deepEqual(ghostShade(g,[1,1,1,1]),[1,.5,.5,1]);
 assert.equal(g.castShadows,false);
 // Never a GameObject: no id of the scene, no scripts, physics, navigation, tags or parent.
 assert.ok(String(g.id).startsWith('ghost:'));for(const k of ['warScripts','rigidbody','navMeshAgent','tags','parentId'])assert.equal(g[k],undefined,k);
 assert.deepEqual(scene,[a],'the scene is untouched');assert.equal(a.x,0);assert.equal(a.rotation,10);
});

test('FP.02 ghosts follow their source each frame, reuse one object, and vanish with it',()=>{
 clearAllGhosts();const a=unit(1,0,0),scene=[a];showGhosts('k',[{source:1,x:100,y:100,pose:'rest'}]);
 const g1=ghostObjects(scene,'3d')[0];a.model3dId='knight';const g2=ghostObjects(scene,'3d')[0];
 assert.equal(g1,g2,'same object frame after frame');assert.equal(g2.model3dId,'knight');assert.equal(g2._ghost.pose,'rest');
 assert.equal(g2.rotation,10,'default facing: the source\'s');assert.equal(g2._ghost.opacity,.45);
 a.visible=false;assert.deepEqual(ghostObjects(scene,'3d'),[]);a.visible=true;
 assert.deepEqual(ghostObjects([],'3d'),[],'source removed from the scene');
});

test('FP.02 2D: the spec point is the sprite pivot; tint uses the Sprite Renderer tint; rest = first image',()=>{
 clearAllGhosts();const s={id:3,name:'S',x:10,y:20,w:40,h:60,spriteRenderer2d:{pivotX:.5,pivotY:1,tint:'#ffffff'},spriteAnimation2d:{enabled:true,frames:4,fps:8,preview:true}};
 showGhosts('k',[{source:s,x:200,y:300,tint:'#0000ff',tintStrength:1,pose:'rest'}]);
 const [g]=ghostObjects([s],'2d');
 assert.equal(g.x+g.w*.5,200);assert.equal(g.y+g.h*1,300);
 assert.equal(g.spriteRenderer2d.tint,'#0000ff');assert.equal(s.spriteRenderer2d.tint,'#ffffff');
 assert.equal(g.spriteAnimation2d.editorFrame,0);assert.equal(g.spriteAnimation2d.preview,false);assert.equal(s.spriteAnimation2d.preview,true);
});

test('FP.02 groups: replace, clear one, clear all; Stop removes every ghost; bad specs are ignored',()=>{
 clearAllGhosts();const a=unit(1,0,0);
 showGhosts('a',[{source:a,x:1,y:1},{source:a,x:NaN,y:1},null,{x:1,y:1}]);showGhosts('b',[{source:a,x:2,y:2}]);
 assert.deepEqual(ghostGroups(),['a','b']);assert.equal(ghostSpecs('a').length,1);
 showGhosts('a',[]);assert.deepEqual(ghostGroups(),['b'],'an empty list removes the group');
 assert.equal(clearGhosts('b'),true);assert.equal(ghostObjects([a],'3d').length,0);
 showGhosts('c',[{source:a,x:3,y:3}]);stopRuntimeSession();assert.deepEqual(ghostGroups(),[],'Play stop clears ghosts');
 showGhosts('d',[{source:a,x:3,y:3,opacity:0}]);assert.equal(ghostObjects([a],'3d').length,0,'opacity 0 draws nothing');clearAllGhosts();
});

test('FP.02 distinguishable by default: a light-blue tint and translucency; tint null keeps the source colours',()=>{
 clearAllGhosts();const a=unit(1,0,0);showGhosts('k',[{source:a,x:0,y:0},{source:a,x:9,y:9,tint:null,opacity:1}]);
 const [g,plain]=ghostObjects([a],'3d');
 assert.equal(GHOST_DEFAULTS.tint,'#5ec8ff');assert.ok(g._ghost.tint&&g._ghost.strength>.5&&g._ghost.opacity<.6);
 assert.equal(plain._ghost.tint,null);assert.deepEqual(ghostShade(plain,[.2,.3,.4,1]),[.2,.3,.4,1]);
});

test('FP.02 pose: rest by default, current, one image of a clip, or bind; unknown names fall back to rest',()=>{
 clearAllGhosts();const a=unit(1,0,0);
 showGhosts('k',[{source:a,x:0,y:0},{source:a,x:0,y:0,pose:'current'},{source:a,x:0,y:0,pose:'clip',clip:'Walk',time:.4},{source:a,x:0,y:0,pose:'bind'},{source:a,x:0,y:0,pose:'dance'}]);
 assert.deepEqual(ghostObjects([a],'3d').map(g=>[g._ghost.pose,g._ghost.clip,g._ghost.time]),[['rest','',0],['current','',0],['clip','Walk',.4],['bind','',0],['rest','',0]]);
 // 2D: a named clip's image, still.
 const s={id:3,x:0,y:0,w:32,h:32,spriteAnimation2d:{enabled:true,frames:4,fps:8,preview:true,clips:[{name:'Run',frames:6,fps:10}]}};
 showGhosts('k',[{source:s,x:0,y:0,pose:'clip',clip:'Run',time:.35}]);const [g2]=ghostObjects([s],'2d');
 assert.equal(g2.spriteAnimation2d.editorFrame,3);assert.equal(g2.spriteAnimation2d.frames,6);assert.equal(g2.spriteAnimation2d.preview,false);
});

test('FP.02 facing and height are the ghost\'s own: fixed when first drawn, never following the source',()=>{
 clearAllGhosts();const a=unit(1,0,0);showGhosts('k',[{source:a,x:0,y:0},{source:a,x:0,y:0,rotation:-45}]);
 ghostObjects([a],'3d');a.rotation=170;const [g,h]=ghostObjects([a],'3d');
 assert.equal(g.rotation,10,'kept the facing it was shown with');assert.equal(h.rotation,-45);
 a.elevation3d=7;assert.equal(ghostObjects([a],'3d')[0].elevation3d,2,'nor its height: no bobbing with the source');
 a.rotation=10;a.elevation3d=2;
});

test('FP.02 shadows off by default, configurable; never a collider, Rigidbody or physics body',()=>{
 clearAllGhosts();const a=unit(1,0,0,{collider3d:{enabled:true},rigidbody:{mass:2},collider2d:{enabled:true},characterController:{height:2},joints:[{}]});
 showGhosts('k',[{source:a,x:0,y:0},{source:a,x:0,y:0,castShadows:true}]);
 const [off,on]=ghostObjects([a],'3d');
 assert.equal(off.castShadows,false);assert.deepEqual(off.meshShadows,{enabled:true,castShadows:'off',receiveShadows:false});assert.equal(on.meshShadows.castShadows,'on');assert.equal(off._ghost.castShadows,false);assert.equal(on.castShadows,true);assert.equal(on._ghost.castShadows,true);
 for(const g of [off,on])for(const k of ['collider3d','rigidbody','collider2d','characterController','joints','navMeshAgent'])assert.equal(g[k],undefined,k);
 assert.ok(a.collider3d&&a.rigidbody,'the source keeps its own');
});

test('FP.02 states as in games: blue by default, green valid, red (more opaque) invalid; explicit values win; pulse',()=>{
 clearAllGhosts();const a=unit(1,0,0);
 showGhosts('k',[{source:a,x:0,y:0},{source:a,x:0,y:0,state:'valid'},{source:a,x:0,y:0,state:'invalid'},{source:a,x:0,y:0,state:'invalid',tint:'#ffffff',opacity:.2},{source:a,x:0,y:0,pulse:2,opacity:.5}]);
 const [n,v,i,custom,pulsing]=ghostObjects([a],'3d'),hex=g=>'#'+g._ghost.tint.map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('');
 assert.deepEqual([hex(n),hex(v),hex(i)],['#5ec8ff','#46e07a','#ff4040']);
 assert.ok(i._ghost.opacity>v._ghost.opacity,'invalid stands out more');assert.equal(i._ghost.state,'invalid');
 assert.equal(hex(custom),'#ffffff');assert.equal(custom._ghost.opacity,.2);
 assert.ok(pulsing._ghost.opacity<=.5&&pulsing._ghost.opacity>=.5*.3-1e-9);assert.equal(pulsing._ghost.pulse,2);
});
