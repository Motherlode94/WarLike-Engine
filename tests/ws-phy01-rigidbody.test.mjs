import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript} from '../script-editor/warscript.js';
import {createScriptApi,WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {defaultRigidbody2d,stepPhysics2d} from '../js/core/physics-2d.js';

test('WarScript jump compiles and applies real upward rigidbody velocity',()=>{
 const source='public class Jump : MonoBehaviour { public float jumpSpeed = 7; void Update(){ if(Input.GetKeyDown("space") && Rigidbody.IsGrounded()){ Rigidbody.SetVelocityY(-jumpSpeed); } } }';
 assert.equal(compileWarScript(source).ok,true);
 const entity={id:1,name:'Player',type:'object',x:0,y:0,w:32,h:32,grounded2d:true,rigidbody2d:defaultRigidbody2d(),warScripts:[{scriptId:'jump',name:'Jump.wls',source}]};
 const ctx={mode:'2d',entities:[entity],keys:new Set(['space']),pressedKeys:new Set(['space']),project:{scripts:[]},globals:{}};
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx);assert.deepEqual(runtime.errors,[]);assert.equal(entity.rigidbody2d.vy,-448);
 stepPhysics2d(ctx.entities,.02);assert.ok(entity.y<0);assert.ok(entity.rigidbody2d.vy>-448);
 entity.grounded2d=false;const before=entity.rigidbody2d.vy;runtime.update(.02,ctx);assert.equal(entity.rigidbody2d.vy,before);
});

test('Rigidbody velocity and impulse use scene metres and mass in both dimensions',()=>{
 for(const mode of ['2d','3d']){
  const rb={enabled:true,mass:2,vx:0,vy:0,vz:0},entity={id:1,x:0,y:0,[mode==='3d'?'rigidbody3d':'rigidbody2d']:rb};
  const api=createScriptApi(entity,{mode,entities:[entity]},{delta:.02,elapsed:0},{});
  api.call('Rigidbody.SetVelocityY',[-7]);assert.equal(rb.vy,mode==='3d'?-7:-448);assert.equal(api.call('Rigidbody.GetVelocityY',[]),-7);
  api.call('Rigidbody.AddImpulse',mode==='3d'?[4,0,0]:[4,0]);assert.equal(api.call('Rigidbody.GetVelocityX',[]),2);
  api.call('Rigidbody.AddForce',mode==='3d'?[100,0,0]:[100,0]);assert.equal(api.call('Rigidbody.GetVelocityX',[]),3);
  assert.throws(()=>api.call('Rigidbody.SetVelocityY',[NaN]));rb.kinematic=true;assert.throws(()=>api.call('Rigidbody.SetVelocityY',[-7]),/dynamique/);
 }
});
