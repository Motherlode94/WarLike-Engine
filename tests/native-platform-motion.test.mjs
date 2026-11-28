import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import {defaultPlatformMotion,defaultCollider2d,defaultRigidbody2d,updateMovingPlatforms,walkPlatformer2d,inspectPlatformMotion} from '../js/core/physics-2d.js';
import {defaultStats,defaultController,updateController3d} from '../js/core/gameplay-components.js';
import {createRapierScene,activateRapierQueries3d,stepRapierScene,synchronizeRapierScene,disposeRapierScene,moveRapierCharacter3d} from '../js/core/rapier-physics-3d.js';
await RAPIER.init();
const scene=mode=>{
 const platform={id:20,type:'object',x:0,y:mode==='2d'?100:0,w:160,h:16,depth3d:160,elevation3d:0,collision3d:true,collider2d:defaultCollider2d(),rigidbody2d:{...defaultRigidbody2d(),bodyType:'kinematic'},rigidbody3d:{enabled:true,kinematic:true},platformMotion:defaultPlatformMotion()};
 const p={id:10,type:'player',x:30,y:mode==='2d'?36:30,w:24,h:64,depth3d:24,elevation3d:.25,stats:defaultStats(),controller3d:defaultController(),controller2d:{mode:'platformer'},collider2d:defaultCollider2d(),rigidbody2d:defaultRigidbody2d()};
 return {platform,p,entities:[platform,p]};
};
const frame=(s,mode,keys=new Set())=>{updateMovingPlatforms(s.entities,.1,{mode});if(mode==='2d')walkPlatformer2d(s.p,.1,keys,s.entities);else updateController3d(s.p,keys,.1,0,s.entities)};
for(const mode of ['2d','3d']){
 test(mode+': native platform completes a round trip and carries the standing character',()=>{
  const s=scene(mode);for(let i=0;i<15;i++)frame(s,mode);assert(s.platform.x>60);assert(Math.abs(s.p.x-s.platform.x-30)<.05);
  for(let i=15;i<60;i++)frame(s,mode);assert(Math.abs(s.platform.x)<.02);assert(Math.abs(s.p.x-30)<.1);
 });
 test(mode+': wall blocks platform and removing it resumes motion without teleport',()=>{
  const s=scene(mode),wall={id:30,type:'object',x:200,y:-100,w:10,h:300,depth3d:500,elevation3d:0,collision3d:true};s.entities.push(wall);
  for(let i=0;i<40;i++)frame(s,mode);assert(s.platform.x<=40.01);const before=s.platform.x;s.entities.pop();frame(s,mode);assert(s.platform.x>before&&s.platform.x-before<5);
 });
 test(mode+': disabling pauses phase and saved motion resumes from the same origin',()=>{
  const s=scene(mode);frame(s,mode);const before=structuredClone(s.platform);s.platform.platformMotion.enabled=false;frame(s,mode);assert.equal(s.platform.x,before.x);
  s.platform.platformMotion.enabled=true;const restored=structuredClone(s);frame(s,mode);frame(restored,mode);assert.equal(restored.platform.x,s.platform.x);
 });
}
test('vertical lift stops before crushing its rider into a ceiling',()=>{
 const s=scene('3d');Object.assign(s.platform.platformMotion,{offsetX:0,offsetElevation:1,duration:2});
 s.entities.push({id:30,type:'object',x:-100,y:-100,w:500,h:16,depth3d:500,elevation3d:1.5,collision3d:true});
 for(let i=0;i<35;i++)frame(s,'3d');assert(s.platform.elevation3d<=.251);assert(s.p.elevation3d+s.p.h/64<=1.501);assert(s.platform.elevation3d>.15);
});
test('a jumping character is released from the moving support',()=>{
 const s=scene('3d');frame(s,'3d');frame(s,'3d',new Set([' ']));const x=s.p.x;frame(s,'3d');assert.equal(s.p.x,x);assert(s.p.elevation3d>.3);
});
test('real Rapier motion carries the player through existing controller support',()=>{
 const s=scene('3d'),world=createRapierScene(RAPIER,s.entities);activateRapierQueries3d(world);stepRapierScene(world,1/60);
 try{for(let i=0;i<90;i++){synchronizeRapierScene(world,s.entities);updateMovingPlatforms(s.entities,1/60,{mode:'3d'});stepRapierScene(world,1/60);updateController3d(s.p,new Set(),1/60,0,s.entities,{moveCharacter:(p,x,y,z,o)=>moveRapierCharacter3d(world,p,x,y,z,o)})}assert(s.platform.x>60);assert(Math.abs(s.p.x-s.platform.x-30)<.15);}finally{disposeRapierScene(world)}
});
test('invalid duration, high speed and rotated supports are refused explicitly',()=>{
 const cfg=defaultPlatformMotion();for(const duration of [0,NaN,-1])assert(inspectPlatformMotion({...cfg,duration}).length);assert(inspectPlatformMotion({...cfg,offsetX:1e6}).length);assert(inspectPlatformMotion(cfg,{rotation:20}).length);
});

test('unsupported saved motion is preserved and never silently overwritten',()=>{
 const s=scene('3d');s.platform._platformMotion={version:99,payload:'retained'};const before=structuredClone(s.platform);updateMovingPlatforms(s.entities,.1,{mode:'3d'});assert.deepEqual(s.platform,before);assert(inspectPlatformMotion(s.platform.platformMotion,s.platform).length);
});
