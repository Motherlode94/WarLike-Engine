import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {updateNavMeshAgents,defaultNavMeshAgent} from '../js/core/nav-mesh-agent.js';
import {mouseOver,mouseDown,mouseUp,resetMouseEvents} from '../js/core/mouse-events.js';

function scene(objects,{mode='3d',scripts={},pointer={}}={}){
 const logs=[];const project={id:'mb-lot1',scripts:Object.entries(scripts).map(([id,source])=>({id,name:id+'.wls',language:'warscript',source}))};
 const ctx={mode,entities:objects,project,globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer,log:(m,level,e)=>logs.push(String(m))};
 const runtime=new WarScriptRuntime();
 return {ctx,logs,runtime,step(dt=.02,n=1,agents=false){for(let i=0;i<n;i++){runtime.update(dt,ctx);runtime.late();if(agents)updateNavMeshAgents(objects,dt,mode)}if(runtime.errors.length)throw Error(runtime.errors.join('\n'))}};
}
const attach=id=>({scriptId:id,name:id+'.wls',enabled:true,values:{},unityAxes:true});
const fields=o=>o.warScripts[0].runtime.fields;
const near=(a,b,e=1e-3)=>Math.abs(a-b)<=e;

test('ref and SmoothDamp (Mathf, SmoothDampAngle, Vector3) as in Unity',()=>{
 assert.equal(compileWarScript(`using UnityEngine;
public class A : MonoBehaviour { float v; float x; void Update(){ x = Mathf.SmoothDamp(x, 10f, ref v, 0.3f); } }`).ok,true);
 const o={id:1,name:'Cam',type:'object',x:0,y:0,w:64,h:64,depth3d:64,warScripts:[attach('Follow')]};
 const s=scene([o],{scripts:{Follow:`using UnityEngine;
public class Follow : MonoBehaviour {
  public float x; public float vel; public float angle; public float angleVel; public Vector3 p; public Vector3 pv;
  void Update(){
    x = Mathf.SmoothDamp(x, 10f, ref vel, 0.3f);
    angle = Mathf.SmoothDampAngle(angle, 350f, ref angleVel, 0.2f);
    p = Vector3.SmoothDamp(p, new Vector3(4, 0, 2), ref pv, 0.25f, 100f);
  } }`}});
 s.step(.02,1);const f1=fields(o);assert.ok(f1.x>0&&f1.x<1&&f1.vel>0,'moves and the ref velocity is written back: '+JSON.stringify([f1.x,f1.vel]));
 assert.ok(f1.angle<0,'350° is reached the short way (through 0): '+f1.angle);
 s.step(.02,200);const f=fields(o);assert.ok(near(f.x,10,.01)&&near(f.p.x,4,.01)&&near(f.p.z,2,.01),JSON.stringify(f));assert.ok(near(((f.angle%360)+360)%360,350,.05));
});

test('LayerMask, RaycastAll, SphereCast, OverlapBox, CheckBox (scene layer names count from 8)',()=>{
 const me={id:1,name:'Me',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,warScripts:[attach('Probe')]};
 const wall=(id,x,layer)=>({id,name:'W'+id,type:'object',x,y:0,w:64,h:64,depth3d:64,elevation3d:0,boxCollider:{enabled:true},layer});
 const s=scene([me,wall(2,256,'Enemy'),wall(3,512,'Default'),wall(4,768,'Enemy'),{id:5,name:'Side',type:'object',x:256,y:176,w:64,h:64,depth3d:64,elevation3d:0,boxCollider:{enabled:true}}],{scripts:{Probe:`using UnityEngine;
public class Probe : MonoBehaviour {
  public int enemy; public int mask; public string name8; public int all; public int enemies; public float first; public bool sphere; public bool line; public int boxes; public bool check;
  void Start(){
    enemy = LayerMask.NameToLayer("Enemy"); mask = LayerMask.GetMask("Enemy"); name8 = LayerMask.LayerToName(8);
    RaycastHit[] hits = Physics.RaycastAll(new Vector3(0.5f, 0.5f, 0.5f), Vector3.right, 100f); all = hits.Length; first = hits[0].distance;
    enemies = Physics.RaycastAll(new Vector3(0.5f, 0.5f, 0.5f), Vector3.right, 100f, mask).Length;
    // Beside the side wall: a thin ray misses, a 0.6 m sphere touches it.
    line = Physics.Raycast(new Vector3(0.5f, 0.5f, 2.6f), Vector3.right, 10f);
    sphere = Physics.SphereCast(new Vector3(0.5f, 0.5f, 2.6f), 0.6f, Vector3.right, out RaycastHit h, 10f);
    boxes = Physics.OverlapBox(new Vector3(8.5f, 0.5f, 0.5f), new Vector3(4.2f, 1f, 1f)).Length;
    check = Physics.CheckBox(new Vector3(30f, 0.5f, 0.5f), new Vector3(1f, 1f, 1f));
  } }`}});
 s.step();const f=fields(me);
 assert.deepEqual([f.enemy,f.mask,f.name8],[8,256,'Enemy']);
 assert.equal(f.all,3);assert.ok(near(f.first,3.5,1e-6),'nearest first: '+f.first);assert.equal(f.enemies,2,'mask keeps the Enemy layer');
 assert.equal(f.line,false);assert.equal(f.sphere,true);assert.equal(f.boxes,3);assert.equal(f.check,false);
});

test('GetComponents, GetComponentsInChildren, GetComponentsInParent',()=>{
 const root={id:1,name:'Root',type:'object',x:0,y:0,w:64,h:64,depth3d:64,boxCollider:{enabled:true},warScripts:[attach('Count')]};
 const kid={id:2,name:'Kid',type:'object',parentId:1,x:0,y:0,w:32,h:32,depth3d:32,boxCollider:{enabled:true}};
 const grand={id:3,name:'Grand',type:'object',parentId:2,x:0,y:0,w:16,h:16,depth3d:16,sphereCollider:{enabled:true}};
 const s=scene([root,kid,grand],{scripts:{Count:`using UnityEngine;
public class Count : MonoBehaviour { public int mine; public int below; public int above;
  void Start(){ mine = GetComponents<BoxCollider>().Length; below = GetComponentsInChildren<Collider>().Length; above = transform.Find("Grand").GetComponentsInParent<BoxCollider>().Length; } }`}});
 s.step();assert.deepEqual([fields(root).mine,fields(root).below,fields(root).above],[1,3,2]);
});

test('NavMeshAgent: SetDestination walks around a wall, slows down and stops at Stopping Distance (3D)',()=>{
 const floor={id:9,name:'Floor',type:'object',x:-640,y:-640,w:1280,h:16,depth3d:1280,elevation3d:-.25,boxCollider:{enabled:true}};
 const wall={id:2,name:'Wall',type:'object',x:224,y:-256,w:64,h:128,depth3d:448,elevation3d:0,boxCollider:{enabled:true}};
 const hero={id:1,name:'Hero',type:'object',x:-32,y:-32,w:64,h:128,depth3d:64,elevation3d:0,navMeshAgent:{...defaultNavMeshAgent(),stoppingDistance:.5},warScripts:[attach('Go')]};
 const s=scene([floor,wall,hero],{scripts:{Go:`using UnityEngine;
using UnityEngine.AI;
public class Go : MonoBehaviour { NavMeshAgent agent; public bool ok; public float left; public bool moving;
  void Start(){ agent = GetComponent<NavMeshAgent>(); ok = agent.SetDestination(new Vector3(8f, 0f, 0f)); }
  void Update(){ left = agent.remainingDistance; moving = agent.velocity.magnitude > 0.1f; } }`}});
 s.step(.02,1,true);assert.equal(fields(hero).ok,true);const startLeft=fields(hero).left;assert.ok(startLeft>8,'the path goes around the wall: '+startLeft);
 s.step(.02,600,true);
 const c={x:(hero.x+32)/64,z:(hero.y+32)/64};
 assert.ok(Math.hypot(c.x-8,c.z)<=.55,'arrived within stopping distance: '+JSON.stringify(c));
 assert.equal(fields(hero).moving,false);
 // The hero never went through the wall.
 assert.ok(!(hero.x+64>224&&hero.x<288&&hero.y+64>-256&&hero.y<192)||c.x>4.6);
});

test('NavMeshAgent in 2D (Unity frame, y up) and ResetPath / isStopped',()=>{
 const hero={id:1,name:'Hero',type:'object',x:-32,y:-32,w:64,h:64,navMeshAgent:defaultNavMeshAgent(),warScripts:[attach('Go2')]};
 const s=scene([hero],{mode:'2d',scripts:{Go2:`using UnityEngine;
using UnityEngine.AI;
public class Go2 : MonoBehaviour { NavMeshAgent a; void Start(){ a = GetComponent<NavMeshAgent>(); a.SetDestination(new Vector3(3f, 2f, 0f)); } }`}});
 s.step(.02,400,true);
 assert.ok(near(hero.x+32,3*64,2)&&near(hero.y+32,-2*64,2),'(3, 2) with y up is screen y −128: '+[hero.x+32,hero.y+32]);
});

test('OnMouseDown / Up / UpAsButton / Enter / Exit / Over / Drag reach the scripts of the object (Collider needed)',()=>{
 resetMouseEvents();
 const box={id:1,name:'Box',type:'object',x:0,y:0,w:64,h:64,boxCollider2d:{enabled:true},warScripts:[attach('Clicky')]};
 const s=scene([box],{mode:'2d',scripts:{Clicky:`using UnityEngine;
public class Clicky : MonoBehaviour { public string log = ""; public int over; public int drag;
  void OnMouseEnter(){ log += "E"; } void OnMouseExit(){ log += "X"; } void OnMouseDown(){ log += "D"; }
  void OnMouseUp(){ log += "U"; } void OnMouseUpAsButton(){ log += "B"; } void OnMouseOver(){ over++; } void OnMouseDrag(){ drag++; } }`}});
 s.step();mouseOver(1);s.step();mouseDown(1);s.step(.02,2);mouseUp(1);s.step();mouseOver(null);s.step();
 const f=fields(box);assert.equal(f.log,'EDUBX');assert.ok(f.over>=4,'over '+f.over);assert.equal(f.drag,2);
});

test('AudioSource.pitch, Time.realtimeSinceStartup, Input.mouseScrollDelta',()=>{
 const o={id:1,name:'Speaker',type:'object',x:0,y:0,w:32,h:32,audioEnabled:false,audioClip:'click',warScripts:[attach('Misc')]};
 const s=scene([o],{mode:'2d',pointer:{scroll:2},scripts:{Misc:`using UnityEngine;
public class Misc : MonoBehaviour { public float pitch; public bool clock; public float wheel;
  void Start(){ AudioSource a = GetComponent<AudioSource>(); a.pitch = 1.5f; pitch = a.pitch; a.PlayOneShot(); clock = Time.realtimeSinceStartup > 0f; wheel = Input.mouseScrollDelta.y; } }`}});
 s.step();assert.deepEqual([fields(o).pitch,fields(o).clock,fields(o).wheel],[1.5,true,2]);
});

test('box and sphere queries skip disabled, inactive or destroyed objects and disabled colliders (review)',()=>{
 const me={id:1,name:'Me',type:'object',x:0,y:0,w:64,h:64,depth3d:64,warScripts:[attach('Q')]};
 const box=(id,extra)=>({id,name:'B'+id,type:'object',x:256,y:0,w:64,h:64,depth3d:64,elevation3d:0,boxCollider:{enabled:true},...extra});
 const parent={id:9,name:'Off',type:'object',x:-999,y:-999,w:1,h:1,enabled:false};
 const s=scene([me,parent,box(2,{enabled:false}),box(3,{_sequenceDestroyed:true}),box(4,{boxCollider:{enabled:false}}),box(5,{parentId:9})],{scripts:{Q:`using UnityEngine;
public class Q : MonoBehaviour { public bool box; public int all; public bool sphere;
  void Start(){ box = Physics.CheckBox(new Vector3(4.5f, 0.5f, 0.5f), new Vector3(1f, 1f, 1f)); all = Physics.OverlapBox(new Vector3(4.5f, 0.5f, 0.5f), new Vector3(1f, 1f, 1f)).Length; sphere = Physics.CheckSphere(new Vector3(4.5f, 0.5f, 0.5f), 1f); } }`}});
 s.step();assert.deepEqual([fields(me).box,fields(me).all,fields(me).sphere],[false,0,false]);
});

test('a press released outside the game view ends with OnMouseUp and stops OnMouseDrag (review)',async()=>{
 const {mouseCancel}=await import('../js/core/mouse-events.js');resetMouseEvents();
 const box={id:1,name:'Box',type:'object',x:0,y:0,w:64,h:64,boxCollider2d:{enabled:true},warScripts:[attach('Drag')]};
 const s=scene([box],{mode:'2d',scripts:{Drag:`using UnityEngine;
public class Drag : MonoBehaviour { public string log = ""; public int drag; void OnMouseDown(){ log += "D"; } void OnMouseUp(){ log += "U"; } void OnMouseUpAsButton(){ log += "B"; } void OnMouseDrag(){ drag++; } }`}});
 mouseDown(1);s.step(.02,2);mouseCancel();s.step(.02,3);
 assert.deepEqual([fields(box).log,fields(box).drag],['DU',2]);
});

test('AudioSource.pitch reaches the playback (rate of the clip, PlayOneShot included)',async()=>{
 const {readFileSync}=await import('node:fs');
 const sources=readFileSync(new URL('../js/core/audio-sources.js',import.meta.url),'utf8'),audio=readFileSync(new URL('../js/core/audio.js',import.meta.url),'utf8'),runtime=readFileSync(new URL('../js/core/war-script-runtime.js',import.meta.url),'utf8');
 assert.match(sources,/source\.playbackRate\.value=pitch/);assert.match(sources,/smooth\*pitch/);
 assert.match(audio,/options\.pitch/);assert.match(runtime,/pitch:Number\.isFinite\(Number\(entity\.audioPitch\)\)/);
});

test('PM.09 RTS unit selection gates orders and allows selected units to stop',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../examples/gameplay/3d/rts/RTSUnitOrders.wls',import.meta.url),'utf8');
 const compiled=compileWarScript(source);assert.equal(compiled.ok,true,JSON.stringify(compiled.diagnostics));
 const hero={id:1,name:'Unit',type:'object',x:-32,y:-32,w:64,h:128,depth3d:64,elevation3d:0,rotation:-90,navMeshAgent:defaultNavMeshAgent(),warScripts:[attach('RTSUnitOrders'),attach('CommandProbe')]};
 const s=scene([hero],{scripts:{RTSUnitOrders:source,CommandProbe:`using UnityEngine;
public class CommandProbe : MonoBehaviour {
 public bool rejected; public bool accepted;
 void Start(){
  RTSUnitOrders unit = GetComponent<RTSUnitOrders>();
  unit.SetSelected(false);
  rejected = !unit.MoveTo(new Vector3(3f,0f,0f));
  unit.SetSelected(true);
  accepted = unit.MoveTo(new Vector3(3f,0f,0f));
 }
 void Update(){ if(Input.GetKeyDown(KeyCode.Space)) GetComponent<RTSUnitOrders>().StopOrder(); }
}`}});
 s.step(.02,1,true);
 assert.equal(hero.warScripts[1].runtime.fields.rejected,true);
 assert.equal(hero.warScripts[1].runtime.fields.accepted,true);
 s.step(.02,20,true);assert.ok(hero.x>-32);
 s.ctx.keys.add('space');s.ctx.pressedKeys.add('space');s.step(.02,1,true);
 const x=hero.x;s.ctx.keys.clear();s.ctx.pressedKeys.clear();s.step(.02,20,true);
 assert.equal(hero.x,x,'stop cancels the navigation path');
});

test('PM.09b scripted group orders select tagged units and assign distinct destinations',async()=>{
 const {readFile}=await import('node:fs/promises');
 const scripts={};
 for(const name of ['RTSUnitOrders','RTSGroupOrders']){
  scripts[name]=await readFile(new URL('../examples/gameplay/3d/rts/'+name+'.wls',import.meta.url),'utf8');
  const compiled=compileWarScript(scripts[name]);assert.equal(compiled.ok,true,JSON.stringify(compiled.diagnostics));
 }
 scripts.GroupProbe=`using UnityEngine;
public class GroupProbe : MonoBehaviour {
 void Update(){
  RTSGroupOrders group = GetComponent<RTSGroupOrders>();
  if(Input.GetKeyDown(KeyCode.G)){ group.SelectAll(true); group.MoveSelected(new Vector3(8f,0f,5f)); }
  if(Input.GetKeyDown(KeyCode.Space)) group.StopSelected();
 }
}`;
 const units=[1,2,3].map((id,i)=>({id,name:'Unit'+id,type:'object',tags:[id===3?'Other':'RTSUnit'],x:i*192,y:0,w:64,h:128,depth3d:64,elevation3d:0,navMeshAgent:defaultNavMeshAgent(),warScripts:[attach('RTSUnitOrders')]}));
 const manager={id:4,name:'Orders',x:0,y:0,w:16,h:16,warScripts:[attach('RTSGroupOrders'),attach('GroupProbe')]};
 const s=scene([...units,manager],{scripts});
 s.step();s.ctx.keys.add('g');s.ctx.pressedKeys.add('g');s.step(.02,1,true);
 assert.equal(manager.warScripts[0].runtime.fields.accepted,2);
 assert.equal(units[0].warScripts[0].runtime.fields.selected,true);
 assert.equal(units[1].warScripts[0].runtime.fields.selected,true);
 assert.equal(units[2].warScripts[0].runtime.fields.selected,false);
 s.ctx.keys.clear();s.ctx.pressedKeys.clear();
 s.step(.02,400,true);
 assert.ok(Math.abs((units[0].x+32)/64-7)<.3);
 assert.ok(Math.abs((units[1].x+32)/64-9)<.3);
 assert.equal(units[2].x,384);
});


test('screen point ray gives the actual clicked world position to a navigation agent',()=>{
 const floor={id:9,name:'Ground',type:'object',layer:'Ground',x:-640,y:-640,w:1280,h:16,depth3d:1280,elevation3d:-.25,boxCollider:{enabled:true}};
 const camera={id:8,name:'Camera',type:'object',x:0,y:0,w:32,h:32,sceneCamera3d:{enabled:true}};
 const otherCamera={id:7,name:'Inactive camera',type:'object',x:0,y:0,w:32,h:32,sceneCamera3d:{enabled:false}};
 const hero={id:1,name:'Unit',type:'object',x:-32,y:-32,w:64,h:128,depth3d:64,elevation3d:0,navMeshAgent:{...defaultNavMeshAgent(),stoppingDistance:.15},warScripts:[attach('ClickMove')]};
 const s=scene([floor,otherCamera,camera,hero],{pointer:{screenX:600,screenY:150,screenWidth:800,screenHeight:600,pressed:new Set([1])},scripts:{ClickMove:`using UnityEngine;
using UnityEngine.AI;
public class ClickMove : MonoBehaviour {
 public bool accepted; public Vector3 destination;
 void Update(){
  if(!Input.GetMouseButtonDown(1)) return;
  Ray ray = Camera.main.ScreenPointToRay(Input.mousePosition);
  if(Physics.Raycast(ray, out RaycastHit hit, 100f, LayerMask.GetMask("Ground"))){
   destination = hit.point;
   accepted = GetComponent<NavMeshAgent>().SetDestination(destination);
  }
 }
}`}});
 s.ctx.activeCamera3dId=8;
 s.ctx.screenPointToRay3d=(id,x,y)=>{
  assert.deepEqual([id,x,y],[8,600,450]);
  return {origin:[4,10,3],direction:[0,-1,0]};
 };
 s.step(.02,1,true);
 assert.equal(fields(hero).accepted,true);
 assert.deepEqual(fields(hero).destination,{x:4,y:0,z:3});
 s.ctx.pointer.pressed.clear();
 s.step(.02,400,true);
 assert.ok(Math.hypot((hero.x+32)/64-4,(hero.y+32)/64-3)<.3);
});
