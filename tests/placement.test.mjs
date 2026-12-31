import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultPlacementBrush,placementBrush,snapValue,placementVariation,spacingReached,placementObstacle,placementBlockedBy,
 applyPlacedRootPose3d,placeAt2d,snapPoint3d,scaleObject,objectsInRadius,footprint3d} from '../js/core/placement.js';

test('brush: defaults, validation, unknown fields dropped', () => {
 assert.deepEqual(placementBrush(null),defaultPlacementBrush());
 const b=placementBrush({grid:-4,rotationStep:0,scaleMin:3,scaleMax:.5,spacing:'x',avoidOverlap:false,extra:1});
 assert.equal(b.grid,0);assert.equal(b.rotationStep,1);assert.deepEqual([b.scaleMin,b.scaleMax],[.5,3]);assert.equal(b.spacing,0);
 assert.equal(b.avoidOverlap,false);assert.equal(Object.hasOwn(b,'extra'),false);
 assert.equal(snapValue(3.26,.5),3.5);assert.equal(snapValue(3.26,0),3.26);
});

test('variation: reproducible from the seed, yaw on the rotation step, scale in range', () => {
 const brush={randomYaw:true,rotationStep:90,scaleMin:.8,scaleMax:1.2};
 assert.deepEqual(placementVariation(brush,42),placementVariation(brush,42));
 const seen=new Set();
 for(let s=1;s<200;s++){const v=placementVariation(brush,s);assert.equal(v.yaw%90,0);assert.ok(v.scale>=.8&&v.scale<=1.2);seen.add(v.yaw)}
 assert.deepEqual([...seen].sort((a,b)=>a-b),[0,90,180,270]);
 assert.deepEqual(placementVariation(defaultPlacementBrush(),7,30),{yaw:30,scale:1},'no randomness by default');
});

test('painting: a new object only once the stroke moved by the spacing', () => {
 assert.equal(spacingReached(null,{x:0,y:0},2),true);
 assert.equal(spacingReached({x:0,y:0,z:0},{x:1,y:0,z:1},2),false);
 assert.equal(spacingReached({x:0,y:0,z:0},{x:2,y:0,z:0},2),true);
 assert.equal(spacingReached({x:0,y:0},{x:50,y:0},0),false,'spacing 0 = one object per click');
});

test('obstacles: ground, helpers and hidden objects never block', () => {
 for(const o of [{tilemap2d:{}},{terrainHeightfield:{}},{roadSpline:{}},{gaiaLake3d:{}},{sceneCamera3d:{}},{lightType:'point'},{audioEnabled:true},{uiCanvas:{}},{visible:false},{enabled:false},{placementIgnore:true}])
  assert.equal(placementObstacle({id:1,...o}),false,JSON.stringify(o));
 assert.equal(placementObstacle({id:1,x:0,y:0,w:64,h:64}),true);
});

test('3D overlap: turned footprints, side by side allowed, stacked heights separate', () => {
 const house={id:1,x:0,y:0,w:256,h:192,depth3d:256,elevation3d:0};// 4 m × 4 m, centre (2, 2)
 const at=(x,z,extra={})=>({id:9,w:128,h:128,depth3d:128,elevation3d:0,x:(x-1)*64,y:(z-1)*64,...extra});// 2 m cube centred on (x, z)
 assert.equal(placementBlockedBy([house],at(3,3))?.id,1,'inside');
 assert.equal(placementBlockedBy([house],at(5,2)),null,'touching the side only');
 assert.equal(placementBlockedBy([house],at(5.2,2,{rotation:45}))?.id,1,'turned 45°, its corner enters the house');
 assert.equal(placementBlockedBy([house],at(6,2,{rotation:45})),null,'turned, far enough');
 assert.equal(placementBlockedBy([house],at(2,2,{elevation3d:3})),null,'on the roof (above the house height)');
 assert.equal(placementBlockedBy([{...house,lightType:'point'}],at(2,2)),null,'helpers do not block');
 assert.equal(placementBlockedBy([house],at(2,2),{ignore:[1]}),null);
 const f=footprint3d({x:0,y:0,w:128,depth3d:64,h:64,rotation:90});
 assert.ok(Math.abs(Math.abs(f.axes[0][1])-1)<1e-9,'90°: the width runs along Z');
});

test('brush hierarchy on a raised platform: socket equipment stands on the surface, real overlap still blocks', () => {
 // Regression (Codex on #976): the brush gave only the root the surface elevation, so socket
 // equipment kept elevation3d 0 and avoidOverlap rejected a tactical variant (MANPADS) placed
 // on a 1 m platform — the equipment footprint overlapped the platform itself.
 const platform={id:1,name:'Plateforme',x:0,y:0,w:256,h:64,depth3d:256,elevation3d:0};// 4 m × 4 m, 1 m high
 const hierarchy=()=>[
  {id:10,name:'MANPADS',x:96,y:96,w:53,h:115,depth3d:48,elevation3d:0,rotation:0},
  {id:11,name:'Lanceur',parentId:10,x:96,y:96,w:6,h:21,depth3d:93,elevation3d:0,rotation:0,socket3d:{enabled:true,targetId:10,bone:'Socket_Weapon'}},
  {id:12,name:'Tube de rechange',parentId:10,x:96,y:96,w:9,h:74,depth3d:9,elevation3d:.5,rotation:0,socket3d:{enabled:true,targetId:10,bone:'Socket_Carry'}},
 ];
 const blockedBy=(entities,made)=>made.map(o=>placementBlockedBy(entities,o,{mode:'3d',ignore:made.map(m=>m.id)})).find(Boolean)||null;
 // On the platform top (surface elevation 1 m): nothing overlaps the platform any more, and
 // each child keeps its authored offset above the root base.
 const onPlatform=hierarchy();
 const root=applyPlacedRootPose3d(onPlatform,10,{...onPlatform[0],elevation3d:1});
 assert.equal(root.elevation3d,1);
 assert.deepEqual(onPlatform.map(o=>o.elevation3d),[1,1,1.5],'children translated with the root, offsets kept');
 assert.equal(blockedBy([platform],onPlatform),null,'variant accepted on the raised platform');
 // A real obstacle standing on the platform still blocks the placement.
 const wall={id:2,name:'Mur',x:64,y:64,w:128,h:128,depth3d:128,elevation3d:1};
 assert.equal(blockedBy([platform,wall],onPlatform)?.id,2,'real overlap on the platform still blocked');
 // At ground level the same hierarchy still overlaps the platform: anti-overlap is not weakened.
 const onGround=hierarchy();
 applyPlacedRootPose3d(onGround,10,{...onGround[0],elevation3d:0});
 assert.equal(blockedBy([platform],onGround)?.id,1,'ground-level overlap with the platform still blocked');
});

test('2D: grid snap of the foot, overlap of rectangles, isometric diamonds', () => {
 const crate={id:5,w:32,h:32,x:0,y:0};
 placeAt2d(crate,{x:47,y:61},[],{grid:16,snapIso:false});
 assert.deepEqual([crate.x+16,crate.y+32],[48,64],'foot on the grid');
 const wall={id:1,x:40,y:40,w:64,h:64};
 assert.equal(placementBlockedBy([wall],{id:2,x:60,y:60,w:16,h:16},{mode:'2d'})?.id,1);
 assert.equal(placementBlockedBy([wall],{id:2,x:104,y:40,w:16,h:16},{mode:'2d'}),null,'touching');
 const cells={};for(let c=0;c<6;c++)for(let r=0;r<6;r++)cells[c+','+r]='grass';
 const map={id:1,x:0,y:0,w:384,h:192,tilemap2d:{tileSize:32,columns:6,rows:6,cells,layout:'isometric',look2d:{enabled:true,view:'iso'}}};
 const a={id:2,w:24,h:40,x:0,y:0},b={id:3,w:24,h:40,x:0,y:0};
 const cell=placeAt2d(a,{x:200,y:100},[map],{});
 assert.ok(cell&&Number.isInteger(cell.col),'snapped on a diamond');
 placeAt2d(b,{x:a.x+12+2,y:a.y+40-1},[map,a],{});
 assert.equal(placementBlockedBy([map,a],b,{mode:'2d'})?.id,2,'same diamond is taken');
 placeAt2d(b,{x:a.x+12+64,y:a.y+40},[map,a],{});
 assert.equal(placementBlockedBy([map,a],b,{mode:'2d'}),null,'next diamond is free');
});

test('3D grid, uniform scale around the centre, eraser radius', () => {
 assert.deepEqual(snapPoint3d([1.26,.4,-2.74],{grid:.5}),[1.5,.4,-2.5]);
 const o={id:1,x:0,y:0,w:64,h:64,depth3d:64};scaleObject(o,2);
 assert.deepEqual([o.x,o.y,o.w,o.h,o.depth3d],[-32,-32,128,128,128]);
 const scene=[{id:1,x:0,y:0,w:64,h:64,depth3d:64},{id:2,x:640,y:0,w:64,h:64,depth3d:64},{id:3,x:0,y:0,w:64,h:64,depth3d:64,lightType:'point'}];
 assert.deepEqual(objectsInRadius(scene,{x:.5,y:0,z:.5},1,'3d').map(o=>o.id),[1]);
 assert.deepEqual(objectsInRadius(scene,{x:10,y:0,z:.5},1,'3d',o=>o.id!==2).map(o=>o.id),[]);
});

import {evaluateDataExpression,dataNodePorts,dataOperations} from '../js/core/blueprint-ports.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const expr=(op,inputs)=>({$expr:op,type:dataNodePorts({kind:'data',op}).outputs[0].type,inputs});

test('Blueprint / WarNode: Placement · align a point, Placement · free spot for a copy', () => {
 assert.ok(dataOperations.placementSnap&&dataOperations.placementCanPlace);
 assert.deepEqual(dataNodePorts({kind:'data',op:'placementCanPlace'}).inputs.map(p=>p.name),['object','point','rotation']);
 const crate={id:1,name:'Caisse',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0},wall={id:2,name:'Mur',x:192,y:0,w:64,h:64,depth3d:64,elevation3d:0};
 const scope={mode:'3d',entities:[crate,wall]};
 assert.deepEqual(evaluateDataExpression(expr('placementSnap',{point:[2.6,0,1.2],grid:1}),scope),[3,0,1]);
 assert.equal(evaluateDataExpression(expr('placementCanPlace',{object:{entityId:1},point:[3.5,0,.5],rotation:0}),scope),false,'on the wall');
 assert.equal(evaluateDataExpression(expr('placementCanPlace',{object:{entityId:1},point:[5.5,0,.5],rotation:0}),scope),true,'beside it');
 assert.equal(evaluateDataExpression(expr('placementCanPlace',{object:{entityId:1},point:[.5,0,.5],rotation:0}),scope),true,'its own place does not count');
 const scope2d={mode:'2d',entities:[{id:1,name:'A',x:0,y:0,w:32,h:32},{id:2,name:'B',x:100,y:0,w:32,h:32}]};
 assert.deepEqual(evaluateDataExpression(expr('placementSnap',{point:[45,70,0],grid:32}),scope2d),[32,64,0]);
 assert.equal(evaluateDataExpression(expr('placementCanPlace',{object:{entityId:1},point:[116,32,0],rotation:0}),scope2d),false);
 assert.equal(evaluateDataExpression(expr('placementCanPlace',{object:{entityId:1},point:[60,32,0],rotation:0}),scope2d),true);
});

test('WarScript: Placement.Snap, Placement.CanPlace, Placement.BlockedBy (3D, Unity axes)', () => {
 const crate={id:1,name:'Caisse',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0};
 const wall={id:2,name:'Mur',type:'object',x:192,y:0,w:64,h:64,depth3d:64,elevation3d:0};
 const o={id:3,name:'Script',type:'object',x:0,y:0,w:10,h:10,visible:false,warScripts:[{scriptId:'b',enabled:true,values:{},unityAxes:true}]};
 const source=`using UnityEngine;
public class Builder : MonoBehaviour {
    public GameObject crate; public float sx; public float sz; public bool onWall; public bool beside; public string by = "";
    void Start() {
        crate = GameObject.Find("Caisse");
        Vector3 s = Placement.Snap(new Vector3(2.6f, 0f, 1.2f), 1f);
        sx = s.x; sz = s.z;
        onWall = Placement.CanPlace(crate, new Vector3(3.5f, 0.5f, 0.5f));
        beside = Placement.CanPlace(crate, new Vector3(5.5f, 0.5f, 0.5f), 90f);
        GameObject b = Placement.BlockedBy(crate, new Vector3(3.4f, 0.5f, 0.5f));
        if (b != null) by = b.name;
    }
}`;
 const ctx={mode:'3d',entities:[crate,wall,o],project:{id:'p',scripts:[{id:'b',name:'Builder.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,ctx);rt.late();
 assert.deepEqual(rt.errors,[]);
 const f=o.warScripts[0].runtime?.fields||{};
 assert.deepEqual([f.sx,f.sz],[3,1]);assert.equal(f.onWall,false);assert.equal(f.beside,true);assert.equal(f.by,'Mur');
});
