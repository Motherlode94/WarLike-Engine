// CERT.03: same isolated cubes, explicit floor, fixed time step, no renderer.
import assert from 'node:assert/strict';
import {cpus} from 'node:os';
import {defaultCollider3d} from '../js/core/collider-3d.js';
import {supportBody3d} from '../js/core/collision-3d.js';
import {defaultRigidbody3d,stepPhysics3d} from '../js/core/physics-3d.js';
import {loadRapier3d,createRapierScene,stepRapierScene,synchronizeRapierScene,disposeRapierScene} from '../js/core/rapier-physics-3d.js';

const dt=1/60, api=await loadRapier3d();
assert.ok(api,'Real Rapier WASM required');
const report={node:process.version,cpu:cpus()[0].model,rapier:api.version(),dt,warmup:10,samples:41,cases:[],landings:[]};
function fixture(count,height) {
  const box={type:'mesh3d',w:64,h:64,depth3d:64,solid3d:true,collision3d:true};
  const floor={...box,id:1,x:-128,y:-128,w:4096,depth3d:4096,elevation3d:-1,collider3d:defaultCollider3d()};
  return [floor,...Array.from({length:count},(_,i)=>({...box,id:i+2,
    x:(i%16)*160,y:Math.floor(i/16)*160,elevation3d:height,collider3d:defaultCollider3d(),
    rigidbody3d:{...defaultRigidbody3d(),restitution:0,gravity:15}}))];
}
function create(objects) {
  const scene=createRapierScene(api,objects);
  assert.deepEqual(scene.errors,[]);
  assert.equal(scene.actors.size,objects.length);
  return scene;
}
function stats(times) {
  times.sort((a,b)=>a-b);
  const p=q=>Number(times[Math.ceil(q*times.length)-1].toFixed(4));
  return {median:p(.5),p95:p(.95)};
}
function bench(count,backend) {
  const objects=fixture(count,12), bodies=objects.slice(1);
  const scene=backend==='rapier'?create(objects):null;
  const total=[],sync=[],world=[],support=[];
  let nativeMs=0;
  if(scene) {
    const step=scene.world.step.bind(scene.world);
    scene.world.step=(...args)=>{
      const start=performance.now();
      const value=step(...args);
      nativeMs=performance.now()-start;
      return value;
    };
  }
  try {
    for(let i=-report.warmup;i<report.samples;i++) {
      const t=performance.now();
      if(scene) assert.ok(synchronizeRapierScene(scene,objects));
      const s=performance.now();
      if(scene) stepRapierScene(scene,dt);
      else stepPhysics3d(objects,dt);
      const end=performance.now();
      if(i>=0) {
        total.push(end-t);
        if(scene){sync.push(s-t);world.push(nativeMs)}
      }
    }
    assert.ok(bodies.every(o=>o.elevation3d>5 && o.elevation3d<8 && !o.grounded3d));
    const row={count,backend,totalMs:stats(total)};
    if(scene) {
      // Separate replay, not an additive component of totalMs.
      for(let i=-report.warmup;i<report.samples;i++){
        const start=performance.now();
        let hits=0;
        for(const o of bodies) if(supportBody3d(o,objects,.3)) hits++;
        if(i>=0) support.push(performance.now()-start);
        assert.equal(hits,0);
      }
      Object.assign(row,{syncMs:stats(sync),worldStepMs:stats(world),supportReplayMs:stats(support)});
    }
    report.cases.push(row);
  } finally { if(scene) disposeRapierScene(scene); }
}
function landing(switchAt) {
  const objects=fixture(1,2), o=objects[1];
  o.rigidbody3d.vx=64;
  let scene=null,minHeight=Infinity,firstGrounded=null;
  try {
    for(let i=0;i<120;i++) {
      if(i===switchAt) {
        scene=create(objects);
        const body=scene.actors.get(o.id).body;
        assert.ok(Math.abs(body.translation().y-.5-o.elevation3d)<1e-5);
        assert.ok(Math.abs(body.translation().x*64-32-o.x)<1e-4);
        assert.ok(Math.abs(body.linvel().y-o.rigidbody3d.vy)<1e-5);
        assert.ok(Math.abs(body.linvel().x*64-o.rigidbody3d.vx)<1e-4);
      }
      if(scene){assert.ok(synchronizeRapierScene(scene,objects));stepRapierScene(scene,dt)}
      else stepPhysics3d(objects,dt);
      minHeight=Math.min(minHeight,o.elevation3d);
      if(o.grounded3d && firstGrounded===null) firstGrounded=i+1;
    }
    report.landings.push({switchAt,firstGrounded,minHeight,finalHeight:o.elevation3d,grounded:o.grounded3d});
  } finally {if(scene) disposeRapierScene(scene)}
}
for(const step of [null,0,15,60]) landing(step);
for(const count of [20,50,100,200]) {
  bench(count,'rapier');
  bench(count,'builtin');
}
console.log(JSON.stringify(report,null,2));
assert.ok(report.landings.every(r=>r.grounded && r.minHeight>-.05 && Math.abs(r.finalHeight)<.01));
