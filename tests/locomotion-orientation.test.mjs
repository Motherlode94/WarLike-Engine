// ORIENT.01 — every system must agree with the renderer on where an object faces, and an agent moves the way it faces
// unless sideways or backward moves are asked for. The front is measured on the drawn rotation (rotationQuaternion3d).
import test from 'node:test';
import assert from 'node:assert/strict';
import {rotationQuaternion3d} from '../js/core/collider-3d.js';
import {quaternionRotate3} from '../js/core/math-kernel.js';
import {FORWARD_AXES,defaultLocomotion,headingOf,headingTowards,rotationForHeading,setScriptFacing,wrapDegrees} from '../js/core/facing.js';
import {agentPoint,agentState,applyGroupPlan,defaultNavMeshAgent,planGroupDestination,setAgentDestination,updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {updateStandardComponents} from '../js/core/unity-standard-components.js';
import {instantiatePrefab} from '../js/core/prefab-library.js';
import {gameProject,restoreGameProject} from '../js/core/game-project.js';
import {playerFacing3d} from '../js/core/player-look-rotation.js';
import {createCharacterAnimatorGraph} from '../js/core/animator-model-template.js';
import {stepAnimator,resetAnimators} from '../js/core/animator-graph.js';
globalThis.document??={dispatchEvent:()=>true};

const AXIS={'+z':[0,0,1],'-z':[0,0,-1],'+x':[1,0,0],'-x':[-1,0,0]},ANGLES=[0,45,90,135,180,225,270,315];
const unit=(id,x=0,z=0,extra={})=>({id,name:'U'+id,type:'mesh3d',x:x*64-32,y:z*64-32,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,rotationX3d:0,rotationZ3d:0,...extra});
const agent=(id,x,z,{motion,agent:a={},...loco}={})=>unit(id,x,z,{navMeshAgent:{...defaultNavMeshAgent(),...a},...(motion?{locomotion:{...defaultLocomotion(),motion,...loco}}:{})});
/** Angle between the drawn front of the model and a ground direction. */
const off=(o,dx,dz,axis=o.locomotion?.forwardAxis||'+z')=>{const q=rotationQuaternion3d(o),f=quaternionRotate3([q.x,q.y,q.z,q.w],AXIS[axis]);return Math.abs(wrapDegrees(headingTowards(f[0],f[2])-headingTowards(dx,dz)))};
const dir=deg=>({x:Math.sin(deg*Math.PI/180),z:Math.cos(deg*Math.PI/180)});
/** Plays until every agent has arrived; the worst angle between the drawn front and the real movement of each. */
function drive(entities,movers,{seconds=40,fps=60,each=()=>{}}={}){
 const worst=new Map(movers.map(o=>[o,0]));let t=0;
 for(;t<seconds;t+=1/fps){
  const at=movers.map(o=>[o.x,o.y]);updateNavMeshAgents(entities,1/fps,'3d');
  movers.forEach((o,i)=>{const dx=o.x-at[i][0],dz=o.y-at[i][1];if(Math.hypot(dx,dz)*fps>12)worst.set(o,Math.max(worst.get(o),off(o,dx,dz)))});each(t);
  if(movers.every(o=>!agentState(o).path.length&&!agentState(o).vx&&!agentState(o).vy))break;
 }
 return {worst,t};
}
const script=(o,source,others=[])=>{const s={mode:'3d',entities:[o,...others],project:{id:'t',scripts:[{id:'A',name:'A.wls',language:'warscript',source:'using UnityEngine;public class A : MonoBehaviour {'+source+'}'}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log(){}};o.warScripts=[{scriptId:'A',name:'A.wls',enabled:true,values:{},unityAxes:true}];const r=new WarScriptRuntime();r.update(.02,s);assert.deepEqual(r.errors,[]);return o.warScripts[0].runtime.fields};
const near=(a,b,m,e=.05)=>assert.ok(Math.abs(a-b)<=e,m+' : '+a+' ≠ '+b);

for(const motion of [undefined,'character','animal','wheeled','tracked'])for(const speed of [1.5,6])test(`${motion||'sans composant'} à ${speed} m/s : départs à 45°, 90°, 135° et 180°, jamais de côté ni à reculons`,()=>{
 for(const a of ANGLES){
  const o=agent(1,0,0,{motion,agent:{speed}}),d=dir(a),{worst}=drive([o],[(setAgentDestination([o],o,{x:d.x*1000,y:d.z*1000},'3d'),o)]),p=agentPoint(o,'3d');
  assert.ok(worst.get(o)<=(motion==='wheeled'||motion==='animal'?1:30.01),a+'° glisse '+worst.get(o));
  assert.ok(Math.hypot(p.x-d.x*1000,p.y-d.z*1000)<3,a+'° arrivée');assert.ok(off(o,d.x,d.z)<(motion==='animal'||motion==='wheeled'?25:1),a+'° regard '+off(o,d.x,d.z));
 }
});

test('modèles dont l’avant est +Z, −Z, +X ou −X, avec décalage : même cap, même trajet',()=>{
 for(const forwardAxis of Object.keys(FORWARD_AXES))for(const a of ANGLES){
  const o=agent(1,0,0,{motion:'character',forwardAxis}),d=dir(a);setAgentDestination([o],o,{x:d.x*600,y:d.z*600},'3d');
  assert.ok(drive([o],[o]).worst.get(o)<=30.01,forwardAxis+' '+a);assert.ok(off(o,d.x,d.z)<1,forwardAxis+' '+a+'° : '+off(o,d.x,d.z));
 }
 const o={locomotion:{...defaultLocomotion(),rotationOffset:30}};near(headingOf({...o,rotation:rotationForHeading(o,50)}),50,'aller-retour');
});

test('pas de côté et marche arrière seulement quand ils sont demandés',()=>{
 const run=(extra,a,dist)=>{const o=agent(1,0,0,{motion:'wheeled',...extra}),d=dir(a);setAgentDestination([o],o,{x:d.x*dist*64,y:d.z*dist*64},'3d');return {o,worst:drive([o],[o]).worst.get(o)}};
 assert.ok(run({},180,3).worst<=1,'roues : demi-tour, pas de marche arrière');
 const back=run({reverse:true},180,3);assert.ok(back.worst>179,'marche arrière autorisée');near(headingOf(back.o),0,'garde son cap');
 assert.ok(run({reverse:true},180,12).worst<=1,'au-delà de la distance : demi-tour');
 assert.ok(run({motion:'character',strafe:true},90,5).worst>60,'pas de côté autorisé');
 // A script that turns the object itself (updateRotation = false) keeps the control of the facing.
 const o=agent(1,0,0,{agent:{updateRotation:false}});setAgentDestination([o],o,{x:640,y:0},'3d');drive([o],[o]);assert.equal(o.rotation,0);
});

test('rotation progressive : jamais plus vite que la vitesse réglée',()=>{
 for(const [extra,limit] of [[{agent:{angularSpeed:60}},60],[{motion:'tracked',turnSpeed:30},30],[{motion:'wheeled'},120]]){
  const o=agent(1,0,0,extra);setAgentDestination([o],o,{x:0,y:-900},'3d');let last=o.rotation,top=0;drive([o],[o],{each:()=>{top=Math.max(top,Math.abs(wrapDegrees(o.rotation-last))*60);last=o.rotation}});
  assert.ok(top<=limit+.01,top+' > '+limit);
 }
 const o=agent(1,0,0,{agent:{angularSpeed:0}});setAgentDestination([o],o,{x:500,y:0},'3d');drive([o],[o]);near(agentPoint(o,'3d').x,500,'Angular Speed 0 : avance comme avant',2);
});

test('arrêt, reprise, nouvel ordre en marche',()=>{
 for(const motion of ['character','animal','wheeled','tracked']){
  const o=agent(1,0,0,{motion});setAgentDestination([o],o,{x:900,y:0},'3d');for(let i=0;i<120;i++)updateNavMeshAgents([o],1/60,'3d');
  agentState(o).stopped=true;for(let i=0;i<60;i++)updateNavMeshAgents([o],1/60,'3d');const [x,r]=[o.x,o.rotation];for(let i=0;i<60;i++)updateNavMeshAgents([o],1/60,'3d');assert.deepEqual([o.x,o.rotation],[x,r],'immobile');
  agentState(o).stopped=false;for(let i=0;i<60;i++)updateNavMeshAgents([o],1/60,'3d');assert.ok(o.x>x);
  setAgentDestination([o],o,{x:-600,y:0},'3d');assert.ok(drive([o],[o]).worst.get(o)<=30.01,motion);near(agentPoint(o,'3d').x,-600,motion,3);
 }
});

test('contournement : le mur n’est jamais traversé, même en courbe',()=>{
 for(const motion of ['character','animal','wheeled','tracked'])for(const speed of [3.5,8]){
  const wall=unit(9,5,0,{w:64,h:200,depth3d:640,x:5*64,y:-320,collision3d:true,solid3d:true,boxCollider:{enabled:true}}),o=agent(1,0,0,{motion,agent:{speed}}),all=[wall,o];
  assert.ok(setAgentDestination(all,o,{x:640,y:0},'3d'));
  const {worst}=drive(all,[o],{each:()=>{const p=agentPoint(o,'3d');assert.ok(!(p.x>wall.x-20&&p.x<wall.x+wall.w+20&&p.y>wall.y-20&&p.y<wall.y+wall.depth3d+20),motion+' dans le mur '+JSON.stringify(p))}}),p=agentPoint(o,'3d');
  assert.ok(Math.hypot(p.x-640,p.y)<3,motion+' '+speed+' arrivé '+JSON.stringify(p));assert.ok(worst.get(o)<=30.01,motion+' '+worst.get(o));
 }
});

test('pente : suit le sol et regarde où il va',()=>{
 const resolution=33,size=40,heights=Array.from({length:resolution*resolution},(_,i)=>(i%resolution)/(resolution-1));
 const ground=unit(9,0,0,{type:'terrain3d',x:-1280,y:-1280,w:2560,h:16,depth3d:2560,collision3d:true,solid3d:true,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution,size,height:8,offsetX:0,offsetZ:0,heights}});
 for(const motion of ['character','wheeled','tracked'])for(const a of [90,270,45]){const o=agent(1,0,0,{motion,elevation3d:4}),d=dir(a),all=[ground,o];o.elevation3d=4;assert.ok(setAgentDestination(all,o,{x:d.x*700,y:d.z*700},'3d'));
  assert.ok(drive(all,[o]).worst.get(o)<=30.01);near(o.elevation3d,4+d.x*700/64*8/40,motion+' hauteur',.3);assert.ok(off(o,d.x,d.z)<25)}
});

test('formations : chaque unité avance de face et finit tournée du côté demandé',()=>{
 for(const motion of [undefined,'wheeled','tracked'])for(const shape of ['line','column','wedge','grid'])for(const [x,y] of [[1,0],[-1,0],[1,1],[0,-1]]){
  const g=Array.from({length:9},(_,i)=>agent(i+1,(i%3)*2,Math.floor(i/3)*2,{motion,forwardAxis:'-x'})),plan=planGroupDestination(g,g,{x:1200,y:900},'3d',{shape,spacing:160,forward:{x,y}});
  near(Math.abs(wrapDegrees(plan.facing-headingTowards(x,y))),0,'cap');applyGroupPlan(g,g,plan,'3d',{face:true});const {worst}=drive(g,g,{seconds:60});for(let i=0;i<240;i++)updateNavMeshAgents(g,1/60,'3d');
  for(const o of g){assert.ok(worst.get(o)<=46,shape+' '+worst.get(o));assert.ok(off(o,x,y)<1,motion+' '+shape+' face '+off(o,x,y))}
 }
});

test('scripts : LookAt, LookRotation, forward, RotateTowards et déplacement visent ce qui est affiché',()=>{
 for(const forwardAxis of [undefined,'-z','+x'])for(const a of ANGLES){
  const d=dir(a),t=`new Vector3(${(d.x*9).toFixed(5)}f,0.5f,${(d.z*9).toFixed(5)}f)`,make=()=>unit(1,0,0,forwardAxis?{locomotion:{...defaultLocomotion(),forwardAxis}}:{});
  for(const s of [`transform.LookAt(${t});`,`transform.rotation = Quaternion.LookRotation(${t} - transform.position);`,`transform.forward = ${t} - transform.position;`,`transform.rotation = Quaternion.RotateTowards(transform.rotation, Quaternion.LookRotation(${t} - transform.position), 360f);`]){const o=make();script(o,'void Start(){'+s+'}');assert.ok(off(o,d.x,d.z)<.1,s+' '+a+' : '+off(o,d.x,d.z))}
  const o=make();o.rotation=a;const x=o.x,y=o.y;script(o,'void Start(){transform.position += transform.forward * 4f;}');assert.ok(off(o,o.x-x,o.y-y)<.1,'avance '+a);
 }
});

test('scripts : angles de l’Inspector, sens de Rotate et enfants inchangés',()=>{
 const o=unit(1,0,0,{rotation:30,rotationX3d:10});const f=script(o,'public float y;public Vector3 a;public Vector3 b;void Start(){ y=transform.eulerAngles.y; transform.Rotate(0,20,0,Space.World); a=Quaternion.AngleAxis(40f,Vector3.up)*Vector3.forward; b=Quaternion.Euler(0,40,0)*Vector3.forward; }');
 near(f.y,30,'eulerAngles');near(o.rotation,50,'Rotate',.001);near(o.rotationX3d,10,'X',.001);near(f.a.x,f.b.x,'AngleAxis = Euler',1e-6);near(f.a.x,-Math.sin(40*Math.PI/180),'sens affiché',1e-6);
 const p=unit(1,0,0,{rotation:90}),g=script(p,'public Vector3 q;void Start(){ q=transform.TransformPoint(new Vector3(0,0,2)); }');near(g.q.x,-2,'TransformPoint suit le dessin');
 const x=unit(1,0,0,{locomotion:{...defaultLocomotion(),forwardAxis:'-z'}}),h=script(x,'public Vector3 q;void Start(){ q=transform.TransformPoint(new Vector3(0,0,2)); }');near(h.q.z,2,'point du modèle, pas du cap');
});

test('projets anciens : l’option « Ancienne » garde le miroir, enregistrée avec le projet',()=>{
 try{
  restoreGameProject({scriptFacing3d:'legacy'});assert.equal(JSON.parse(JSON.stringify(gameProject)).scriptFacing3d,'legacy');
  const o=unit(1);script(o,'void Start(){transform.rotation = Quaternion.LookRotation(Vector3.right);}');near(o.rotation,90,'miroir',.001);
 }finally{restoreGameProject({})}
 assert.equal(gameProject.scriptFacing3d,'render');const o=unit(1);script(o,'void Start(){transform.rotation = Quaternion.LookRotation(Vector3.right);}');near(wrapDegrees(o.rotation),-90,'affiché',.001);
});

test('Look At Constraint et contrôle du joueur : avant déclaré respecté, scènes enregistrées inchangées',()=>{
 for(const a of ANGLES){const d=dir(a),target=unit(2,d.x*8,d.z*8);
  const old=unit(1,0,0,{lookAtConstraint:{enabled:true,sourceId:2,weight:1,rotationOffset:0,maxDegreesPerSecond:0}}),now=structuredClone(old);now.locomotion=defaultLocomotion();
  updateStandardComponents(.02,{mode:'3d',playing:true,entities:[old,target]});updateStandardComponents(.02,{mode:'3d',playing:true,entities:[now,target]});assert.ok(off(old,d.x,d.z,'-z')<.1);assert.ok(off(now,d.x,d.z)<.1,a+' '+off(now,d.x,d.z));
  assert.ok(off({rotation:playerFacing3d({mode:'movement',right:d.x,forward:d.z})},d.x,d.z)<.1);
 }
});

test('duplication, prefab, sauvegarde : l’orientation et le réglage suivent',()=>{
 const o=agent(1,0,0,{motion:'tracked',forwardAxis:'-x',rotationOffset:5}),copy=JSON.parse(JSON.stringify(o)),{id,name,x,y,...components}=structuredClone(o),fab=instantiatePrefab({id:'p',name:'Char',components},7,-32,-32);copy.id=2;copy.y+=640;
 assert.deepEqual(copy.locomotion,o.locomotion);assert.deepEqual(fab.locomotion,o.locomotion);
 for(const c of [o,copy,fab]){const p=agentPoint(c,'3d');setAgentDestination([c],c,{x:p.x+700,y:p.y+300},'3d');drive([c],[c])}
 near(copy.rotation,o.rotation,'copie',1e-6);near(fab.rotation,o.rotation,'prefab',1e-6);near(headingOf(o),headingTowards(700,300),'cap',.5);
});

test('300 unités en ordre collectif : fluide',()=>{
 for(const count of [50,100,200,300]){
  const g=Array.from({length:count},(_,i)=>agent(i+1,(i%20)*3,Math.floor(i/20)*3,{motion:['character','animal','wheeled','tracked'][i%4]}));
  for(const o of g){const p=agentPoint(o,'3d');setAgentDestination(g,o,{x:p.x+900,y:p.y+900},'3d')}
  const times=[];for(let i=0;i<120;i++){const t=performance.now();updateNavMeshAgents(g,1/60,'3d');times.push(performance.now()-t)}
  times.sort((a,b)=>a-b);assert.ok(times[60]<16,count+' unités : '+times[60].toFixed(2)+' ms');console.log(count+' unités : '+times[60].toFixed(2)+' ms par image (95 % : '+times[114].toFixed(2)+')');
 }
});

const heavy=o=>[...o._animatorFrame.samples].sort((a,b)=>b.weight-a.weight)[0].clip;
test('Animator : la marche suit la vitesse et la direction réelles, dans le repère de l’avant du modèle',()=>{
 const graph=createCharacterAnimatorGraph([{name:'Idle',duration:1},{name:'Walk',duration:1},{name:'Run',duration:1}]).graph;
 for(const [forwardAxis,speed,clip] of [['+z',2.2,'Walk'],['-x',5.5,'Run']]){
  resetAnimators();const o=agent(1,0,0,{motion:'character',forwardAxis,agent:{speed}});o.animatorGraph=structuredClone(graph);o.grounded3d=true;stepAnimator(o,1/60,{mode:'3d'});assert.equal(heavy(o),'Idle');
  setAgentDestination([o],o,{x:1500,y:0},'3d');for(let i=0;i<150;i++){updateNavMeshAgents([o],1/60,'3d');stepAnimator(o,1/60,{mode:'3d'})}
  assert.equal(heavy(o),clip,forwardAxis);
  agentState(o).stopped=true;for(let i=0;i<90;i++){updateNavMeshAgents([o],1/60,'3d');stepAnimator(o,1/60,{mode:'3d'})}assert.equal(heavy(o),'Idle','à l’arrêt');
 }
});

test('10 images par seconde : pas de retour en arrière à l’arrivée',()=>{
 for(const motion of [undefined,'animal','wheeled','tracked'])for(const a of ANGLES)for(const speed of [3,7]){const o=agent(1,0,0,{motion,agent:{speed,acceleration:20}}),d=dir(a);setAgentDestination([o],o,{x:d.x*411,y:d.z*411},'3d');const r=drive([o],[o],{fps:10});assert.ok(r.worst.get(o)<=30.01,[motion,a,speed,r.worst.get(o)].join(' '));near(agentPoint(o,'3d').x,d.x*411,'arrivée',3)}
});
