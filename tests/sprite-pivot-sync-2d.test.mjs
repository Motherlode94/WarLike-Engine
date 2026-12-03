import test from 'node:test';
import assert from 'node:assert/strict';
import {spriteCorners2d,spriteContains2d,spriteBounds2d,setSpritePivot2d,keepSpritePoint2d,spritePivot2d} from '../js/core/sprite-pivot-2d.js';
import {propagatePose2d,snapshotPose2d,localPose2d,setLocalPose2d} from '../js/core/local-transform-editor.js';
import {touchesSelection,pickEntity2d} from '../js/core/input.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

const close=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,`${msg||''} ${a} ≠ ${b}`);
const samePoints=(a,b,msg)=>a.forEach((p,i)=>{close(p.x,b[i].x,msg);close(p.y,b[i].y,msg)});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('changing the pivot of a turned sprite keeps it where it is drawn',()=>{
 const o={x:10,y:20,w:100,h:40,rotation:35,spriteRenderer2d:{pivotX:.5,pivotY:.5}};
 const before=spriteCorners2d(o);setSpritePivot2d(o,.5,1);
 assert.deepEqual([o.spriteRenderer2d.pivotX,o.spriteRenderer2d.pivotY],[.5,1]);
 samePoints(spriteCorners2d(o),before);
 const flat={x:10,y:20,w:100,h:40,rotation:0};setSpritePivot2d(flat,0,0);assert.deepEqual([flat.x,flat.y],[10,20],'unturned: x and y unchanged');
});

test('a parent turns its children rigidly about its own pivot',()=>{
 const parent={id:1,x:0,y:0,w:100,h:100,rotation:0,spriteRenderer2d:{pivotX:.5,pivotY:1}};
 const child={id:2,parentId:1,x:150,y:20,w:40,h:20,rotation:10,spriteRenderer2d:{pivotX:0,pivotY:0}};
 const entities=[parent,child],pivot=spritePivot2d(parent),corners=spriteCorners2d(child);
 const before=snapshotPose2d(parent);parent.rotation=90;propagatePose2d(entities,parent,before);
 // Every corner of the child keeps its distance to the parent's pivot and turns by 90°.
 const after=spriteCorners2d(child);
 corners.forEach((c,i)=>{close(dist(c,pivot),dist(after[i],pivot),'distance');const r={x:pivot.x-(c.y-pivot.y),y:pivot.y+(c.x-pivot.x)};close(after[i].x,r.x,'x');close(after[i].y,r.y,'y')});
 close(child.rotation,100);
});

test('local position is measured between pivots and round-trips',()=>{
 const parent={id:1,x:0,y:0,w:100,h:100,scaleBase:{w:100,h:100},rotation:30,spriteRenderer2d:{pivotX:0,pivotY:1}};
 const child={id:2,parentId:1,x:0,y:0,w:20,h:20,rotation:0,spriteRenderer2d:{pivotX:1,pivotY:1}};
 const entities=[parent,child];setLocalPose2d(entities,child,{x:50,y:0,rotation:0});
 const p=spritePivot2d(parent),c=spritePivot2d(child);
 // This fixture isolates pivot and rotation with an explicit unit-scale parent.
 close(c.x,p.x+50*Math.cos(Math.PI/6));close(c.y,p.y+50*Math.sin(Math.PI/6));close(child.rotation,30);
 const local=localPose2d(child,parent);close(local.x,50);close(local.y,0);close(local.rotation,0);
});

test('the Scale tool grows about the pivot, the Rect Tool keeps the top-left corner',()=>{
 const start={x:0,y:0,w:100,h:50,rotation:40};
 const o={...start,w:200,h:100,spriteRenderer2d:{pivotX:.25,pivotY:.75}};
 const pivotBefore=spritePivot2d({...start,spriteRenderer2d:o.spriteRenderer2d});
 keepSpritePoint2d(o,start,.25,.75);const pivotAfter=spritePivot2d(o);close(pivotAfter.x,pivotBefore.x);close(pivotAfter.y,pivotBefore.y);
 const r={...start,w:160,h:70,spriteRenderer2d:{pivotX:.5,pivotY:.5}},corner=spriteCorners2d({...start,spriteRenderer2d:r.spriteRenderer2d})[0];
 keepSpritePoint2d(r,start,0,0);const c=spriteCorners2d(r)[0];close(c.x,corner.x);close(c.y,corner.y);
});

test('editor picking and marquee follow the drawn, turned sprite',()=>{
 const bar={id:1,x:0,y:45,w:100,h:10,rotation:90,spriteRenderer2d:{pivotX:.5,pivotY:.5}};
 assert.ok(spriteContains2d(bar,{x:50,y:5}),'top of the vertical bar');
 assert.ok(!spriteContains2d(bar,{x:5,y:50}),'left end of the unturned rectangle is empty on screen');
 assert.equal(pickEntity2d([bar],{x:50,y:90})?.id,1);
 const b=spriteBounds2d(bar);close(b.x,45);close(b.y,0);close(b.w,10);close(b.h,100);
 assert.ok(touchesSelection(bar,{x:40,y:0,w:20,h:10}));assert.ok(!touchesSelection(bar,{x:0,y:40,w:10,h:20}));
});

test('WarScript transform.position is the sprite pivot (Unity frame)',()=>{
 const hero={id:1,name:'Hero',x:0,y:0,w:64,h:128,rotation:0,spriteRenderer2d:{enabled:true,pivotX:.5,pivotY:1},
  warScripts:[{scriptId:'Hero',name:'Hero.wls',enabled:true,values:{},unityAxes:true}]};
 const project={id:'pivot-sync',scripts:[{id:'Hero',name:'Hero.wls',language:'warscript',source:`using UnityEngine;
public class Hero : MonoBehaviour {
  public Vector3 start;
  void Start(){ start = transform.position; transform.position = new Vector3(2, 0, 0); }
}`}]};
 const ctx={mode:'2d',entities:[hero],project,globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log(){}};
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx);runtime.late();assert.deepEqual(runtime.errors,[]);
 assert.deepEqual(hero.warScripts[0].runtime.fields.start,{x:.5,y:-2,z:0},'feet of the sprite: bottom-centre pivot');
 assert.equal(hero.x,2*64-32);assert.equal(hero.y,-128,'pivot (feet) placed on y = 0');
});
