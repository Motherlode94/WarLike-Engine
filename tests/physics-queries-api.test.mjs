import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {castRoundedBox} from '../js/core/physics-queries.js';

function scene(objects,{mode='3d',scripts={}}={}){
 const project={id:'physics-queries',scripts:Object.entries(scripts).map(([id,source])=>({id,name:id+'.wls',language:'warscript',source}))};
 const ctx={mode,entities:objects,project,globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}};
 const runtime=new WarScriptRuntime();
 return {step(){runtime.update(.02,ctx);runtime.late();if(runtime.errors.length)throw Error(runtime.errors.join('\n'))}};
}
const attach=id=>({scriptId:id,name:id+'.wls',enabled:true,values:{},unityAxes:true});
const near=(a,b,e=1e-4)=>Math.abs(a-b)<=e;

test('3D: CapsuleCast, SphereCastAll, BoxCast, OverlapCapsule on real collider shapes, with surface normals',()=>{
 const me={id:1,name:'Probe',type:'object',x:-640,y:-640,w:32,h:32,depth3d:32,elevation3d:20,warScripts:[attach('Probe')]};
 // Wall 1 m thick at x = 4..5 m, 2 m high; a 45° ramp; a sphere collider beside the path.
 const wall={id:2,name:'Wall',type:'object',x:256,y:0,w:64,h:128,depth3d:256,elevation3d:0,boxCollider:{enabled:true},layer:'Obstacle'};
 const ramp={id:3,name:'Ramp',type:'object',x:0,y:512,w:128,h:128,depth3d:128,elevation3d:0,rotationX3d:45,boxCollider:{enabled:true}};
 const ball={id:4,name:'Ball',type:'object',x:640,y:0,w:64,h:64,depth3d:64,elevation3d:0,collider3d:{shape:'sphere',radius:.5}};
 const s=scene([me,wall,ramp,ball],{scripts:{Probe:`using UnityEngine;
public class Probe : MonoBehaviour {
  public bool capsule; public float capsuleDistance; public float capsuleNormalX;
  public int sphereAll; public float sphereFirst; public bool box; public float boxDistance;
  public int overlap; public bool checkFree; public float rampAngle; public bool masked;
  void Start(){
    // A character-sized capsule (0.5 m radius) moving +x at mid height: stops 0.5 m before the wall.
    capsule = Physics.CapsuleCast(new Vector3(0f, 0.6f, 2f), new Vector3(0f, 1.4f, 2f), 0.5f, Vector3.right, out RaycastHit hit, 20f);
    capsuleDistance = hit.distance; capsuleNormalX = hit.normal.x;
    RaycastHit[] all = Physics.SphereCastAll(new Vector3(0f, 0.5f, 0.5f), 0.4f, Vector3.right, 20f); sphereAll = all.Length; sphereFirst = all[0].distance;
    box = Physics.BoxCast(new Vector3(0f, 1f, 2f), new Vector3(0.5f, 0.5f, 0.5f), Vector3.right, out RaycastHit b, Quaternion.identity, 20f); boxDistance = b.distance;
    overlap = Physics.OverlapCapsule(new Vector3(4.5f, 0.5f, 2f), new Vector3(4.5f, 1.5f, 2f), 0.3f).Length;
    checkFree = Physics.CheckCapsule(new Vector3(-3f, 0.5f, -3f), new Vector3(-3f, 1.5f, -3f), 0.3f);
    // Surface detection: a downward ray on the ramp gives a 45° slope.
    if (Physics.Raycast(new Vector3(1f, 5f, 9f), Vector3.down, out RaycastHit r, 10f)) rampAngle = Vector3.Angle(r.normal, Vector3.up);
    masked = Physics.CapsuleCast(new Vector3(0f, 0.6f, 2f), new Vector3(0f, 1.4f, 2f), 0.5f, Vector3.right, out RaycastHit m, 20f, LayerMask.GetMask("Nothing"));
  } }`}});
 s.step();const f=me.warScripts[0].runtime.fields;
 assert.equal(f.capsule,true);assert.ok(near(f.capsuleDistance,3.5),'capsule stops 0.5 m before the wall: '+f.capsuleDistance);assert.ok(near(f.capsuleNormalX,-1),'wall normal');
 assert.equal(f.sphereAll,2,'the wall, then the sphere collider further on the same line');assert.ok(near(f.sphereFirst,3.6),'sphere cast exact: '+f.sphereFirst);
 assert.equal(f.box,true);assert.ok(near(f.boxDistance,3.5,1e-3),'box front face reaches the wall: '+f.boxDistance);
 assert.equal(f.overlap,1,'capsule inside the wall');assert.equal(f.checkFree,false,'free space');
 assert.ok(near(f.rampAngle,45,.01),'ramp slope: '+f.rampAngle);
 assert.equal(f.masked,false,'layer mask honoured');
});

test('2D: CircleCastAll, BoxCast and CapsuleCast on 2D colliders',()=>{
 const me={id:1,name:'Probe',type:'object',x:0,y:0,w:32,h:32,warScripts:[attach('Probe2D')]};
 const wall={id:2,name:'Wall',type:'object',x:320,y:-64,w:64,h:192,boxCollider2d:{enabled:true}};
 const coin={id:3,name:'Coin',type:'object',x:640,y:0,w:64,h:64,circleCollider2d:{enabled:true,radius:32}};
 const s=scene([me,wall,coin],{mode:'2d',scripts:{Probe2D:`using UnityEngine;
public class Probe2D : MonoBehaviour {
  public float circle; public int count; public float box; public float capsule; public float normalX;
  void Start(){
    RaycastHit2D[] hits = Physics2D.CircleCastAll(new Vector2(0f, -0.5f), 0.25f, Vector2.right, 20f); count = hits.Length; circle = hits[0].distance;
    RaycastHit2D b = Physics2D.BoxCast(new Vector2(0f, -0.5f), new Vector2(1f, 1f), 0f, Vector2.right, 20f); box = b.distance; normalX = b.normal.x;
    RaycastHit2D c = Physics2D.CapsuleCast(new Vector2(0f, -0.5f), new Vector2(1f, 2f), CapsuleDirection2D.Vertical, 0f, Vector2.right, 20f); capsule = c.distance;
  } }`}});
 s.step();const f=me.warScripts[0].runtime.fields;
 assert.equal(f.count,2,'wall and coin on the line');assert.ok(near(f.circle,4.75),'circle stops at radius: '+f.circle);
 assert.ok(near(f.box,4.5,1e-3),'box half width: '+f.box);assert.ok(near(f.normalX,-1),'wall normal');
 assert.ok(near(f.capsule,4.5,1e-3),'capsule radius 0.5: '+f.capsule);
});

test('2D: CapsuleCast applies its angle, BoxCast keeps its corners',()=>{
 const me={id:1,name:'Probe',type:'object',x:0,y:0,w:32,h:32,warScripts:[attach('Turned')]};
 // A small obstacle 1.5 m above the line of travel, 3 m ahead; another just under a box corner, 5 m ahead.
 const high={id:2,name:'High',type:'object',x:192,y:-96,w:16,h:16,boxCollider2d:{enabled:true}};
 const corner={id:3,name:'Corner',type:'object',x:320,y:-28,w:4,h:4,boxCollider2d:{enabled:true}};
 const s=scene([me,high,corner],{mode:'2d',scripts:{Turned:`using UnityEngine;
public class Turned : MonoBehaviour {
  public bool upright; public bool turned; public float box;
  void Start(){
    upright = Physics2D.CapsuleCast(new Vector2(0f, 0f), new Vector2(1f, 4f), CapsuleDirection2D.Vertical, 0f, Vector2.right, 4f).distance > 0f;
    turned = Physics2D.CapsuleCast(new Vector2(0f, 0f), new Vector2(1f, 4f), CapsuleDirection2D.Vertical, 90f, Vector2.right, 2.5f).distance > 0f;
    box = Physics2D.BoxCast(new Vector2(0f, 0f), new Vector2(1f, 1f), 0f, Vector2.right, 20f).distance;
  } }`}});
 s.step();const f=me.warScripts[0].runtime.fields;
 assert.equal(f.upright,true,'upright 4 m capsule reaches the obstacle 1.5 m up');
 assert.equal(f.turned,false,'turned 90°, the capsule only spans 0.5 m vertically: it passes under (its front stops short of the corner obstacle)');
 assert.ok(Math.abs(f.box-4.5)<.05,'the box corner touches the low obstacle at once: '+f.box);
});


test('RAY.01: Ray overloads and Linecast masks',()=>{
 const me={id:1,name:'Probe',type:'object',x:-640,y:-640,w:32,h:32,warScripts:[attach('RayProbe')]};
 const wall=(id,x,layer)=>({id,name:'Wall'+id,type:'object',x,y:0,w:64,h:64,depth3d:64,elevation3d:0,boxCollider:{enabled:true},layer});
 const p=scene([me,wall(2,256,'Wall'),wall(3,512,'Target')],{scripts:{RayProbe:`using UnityEngine;
public class RayProbe : MonoBehaviour {
 public bool defaultDistance; public bool blocked; public bool masked; public int all; public int targetAll; public float distance;
 void Start(){
  Vector3 from = new Vector3(0f,0.5f,0.5f);
  Ray ray = new Ray(from,Vector3.right);
  defaultDistance = Physics.Raycast(ray, out RaycastHit hit);
  distance = hit.distance;
  all = Physics.RaycastAll(ray).Length;
  targetAll = Physics.RaycastAll(ray,20f,LayerMask.GetMask("Target")).Length;
  blocked = Physics.Linecast(from,new Vector3(10f,0.5f,0.5f),0);
  masked = Physics.Linecast(from,new Vector3(10f,0.5f,0.5f),LayerMask.GetMask("Target"));
 } }`}});p.step();const f=me.warScripts[0].runtime.fields;
 assert.equal(f.defaultDistance,true);assert.ok(near(f.distance,4));assert.equal(f.all,2);assert.equal(f.targetAll,1);assert.equal(f.blocked,false);assert.equal(f.masked,true);
 const probe={id:1,name:'Probe',type:'object',x:-640,y:-640,w:32,h:32,warScripts:[attach('Ray2')]};
 const target={id:2,x:256,y:0,w:64,h:64,boxCollider2d:{enabled:true},layer:'Target'};
 const q=scene([probe,target],{mode:'2d',scripts:{Ray2:`using UnityEngine;
public class Ray2 : MonoBehaviour {
 public bool ignored; public float distance; public float fraction;
 void Start(){
  RaycastHit2D miss = Physics2D.Linecast(new Vector2(0f,-0.5f),new Vector2(10f,-0.5f),0);
  ignored = false;
  if (miss) ignored = true;
  RaycastHit2D hit = Physics2D.Linecast(new Vector2(0f,-0.5f),new Vector2(10f,-0.5f),LayerMask.GetMask("Target"));
  distance=hit.distance;fraction=hit.fraction;
 } }`}});q.step();const k=probe.warScripts[0].runtime.fields;assert.equal(k.ignored,false);assert.ok(near(k.distance,4));assert.ok(near(k.fraction,.4));
});

test('RAY.01: capsule core containment and invalid distances',()=>{const v=(x=0,y=0,z=0)=>({x,y,z}),box={center:v(),q:{x:0,y:0,z:0,w:1},half:v(0,2,0),radius:.5};const h=castRoundedBox(v(),v(0,1,0),10,box);assert.equal(h.distance,0);assert.equal(h.inside,true);assert.equal(h.normal.y,-1);assert.equal(castRoundedBox(v(),v(1),-1,box),null);assert.equal(castRoundedBox(v(NaN),v(1),10,box),null);assert.equal(castRoundedBox(v(-2),v(1),10,box).distance,1.5)});


test('RAY.02: explicit trigger policy, masks and dimensional isolation',()=>{
 const me={id:1,name:'Probe',type:'object',x:-640,y:-640,w:32,h:32,warScripts:[attach('Filter')]};
 const body=(id,x,fields)=>({id,name:'Object'+id,type:'object',x,y:0,w:64,h:64,depth3d:64,elevation3d:0,...fields});
 const trigger=body(2,128,{boxCollider:{enabled:true,isTrigger:true},boxCollider2d:{enabled:true},layer:'Sensor'});
 const wall=body(3,256,{boxCollider:{enabled:true},boxCollider2d:{enabled:true,isTrigger:true}});
 const disabled=body(4,64,{type:'mesh3d',boxCollider:{enabled:false}});
 const p=scene([me,trigger,wall,disabled],{scripts:{Filter:`using UnityEngine;
public class Filter : MonoBehaviour {
 public float legacy; public float included; public float ignored; public int all; public int onlySensors; public bool noSensors; public bool nullCollider; public float sweep;
 void Start(){
  Vector3 from = new Vector3(0f,0.5f,0.5f);
  Physics.Raycast(from,Vector3.right,out RaycastHit a,20f);
  legacy=a.distance;
  Physics.Raycast(from,Vector3.right,out RaycastHit b,20f,-1,QueryTriggerInteraction.Collide);
  included=b.distance;
  Physics.Raycast(from,Vector3.right,out RaycastHit c,20f,-1,QueryTriggerInteraction.Ignore);
  ignored=c.distance;
  all=Physics.RaycastAll(from,Vector3.right,20f,-1,QueryTriggerInteraction.Collide).Length;
  int mask=LayerMask.GetMask("Sensor");
  onlySensors=Physics.RaycastAll(from,Vector3.right,20f,mask,QueryTriggerInteraction.Collide).Length;
  noSensors=Physics.Linecast(from,new Vector3(10f,0.5f,0.5f),mask,QueryTriggerInteraction.UseGlobal);
  Physics.Raycast(from,Vector3.right,out RaycastHit d,20f,0);
  nullCollider=d.collider==null;
  Physics.SphereCast(from,0.25f,Vector3.right,out RaycastHit e,20f,-1,QueryTriggerInteraction.Collide);
  sweep=e.distance;
 } }`}});p.step();const f=me.warScripts[0].runtime.fields;
 assert.ok(near(f.legacy,4));assert.ok(near(f.included,2));assert.ok(near(f.ignored,4));assert.equal(f.all,2);assert.equal(f.onlySensors,1);assert.equal(f.noSensors,false);assert.equal(f.nullCollider,true);assert.ok(near(f.sweep,1.75));
 const probe={id:1,name:'Probe',type:'object',x:-640,y:-640,w:32,h:32,warScripts:[attach('Filter2')]};
 const q=scene([probe,trigger,wall],{mode:'2d',scripts:{Filter2:`using UnityEngine;
public class Filter2 : MonoBehaviour {
 public float hitDistance; public int count;
 void Start(){
  RaycastHit2D hit=Physics2D.Raycast(new Vector2(0f,-0.5f),Vector2.right,20f);
  hitDistance=hit.distance;
  count=Physics2D.RaycastAll(new Vector2(0f,-0.5f),Vector2.right,20f).Length;
 } }`}});q.step();const k=probe.warScripts[0].runtime.fields;assert.ok(near(k.hitDistance,2));assert.equal(k.count,1);
});
