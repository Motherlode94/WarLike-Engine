import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPhysics3d} from '../js/core/physics-3d.js';
import {defaultSceneCamera,sceneCameraView,cameraMovementYaw} from '../js/core/scene-camera-3d.js';
const ground=()=>({id:2,type:'object',x:-300,y:-300,w:600,depth3d:600,h:16,elevation3d:-.25,collision3d:true,solid3d:true});
test('a nonkinematic 3D body falls without a floor and lands on a real one',()=>{const body={id:3,type:'object',x:0,y:0,w:24,h:24,depth3d:24,elevation3d:1,collision3d:true,rigidbody3d:{enabled:true,gravity:15,restitution:0,friction:1,vx:0,vy:0,vz:0}};for(let i=0;i<90;i++)stepPhysics3d([body],1/60);assert.ok(body.elevation3d<0);body.elevation3d=1;body.rigidbody3d.vy=0;const floor=ground();for(let i=0;i<90;i++)stepPhysics3d([body,floor],1/60);assert.ok(Math.abs(body.elevation3d)<.01);assert.equal(body.grounded3d,true)});

