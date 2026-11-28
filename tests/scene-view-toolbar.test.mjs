import test from 'node:test';
import assert from 'node:assert/strict';
import {orbitBasis,AXIS_VIEWS} from '../js/ui/scene-view-toolbar.js';
import {gameSession,setGamePhase,requestGameStep,gameIsRunning,resetGameSession} from '../js/core/game-session.js';
const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-3);
test('orientation gizmo: clicking an axis looks at the scene from that side',()=>{
 for(const [id,expected] of [['+x',[-1,0,0]],['-x',[1,0,0]],['+z',[0,0,-1]],['-z',[0,0,1]]]){const {forward}=orbitBasis(AXIS_VIEWS[id].yaw,AXIS_VIEWS[id].pitch);assert.ok(close(forward,expected),id+' '+forward)}
 assert.ok(orbitBasis(AXIS_VIEWS['+y'].yaw,AXIS_VIEWS['+y'].pitch).forward[1]<-.99,'top view looks down');
 const {forward,right,up}=orbitBasis(.7,.4),d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 assert.ok(Math.abs(d(forward,right))<1e-9&&Math.abs(d(forward,up))<1e-9&&Math.abs(d(right,up))<1e-9,'orthonormal basis');
});
test('Step runs exactly one frame while paused, then pauses again',async()=>{
 resetGameSession();assert.equal(requestGameStep(),false,'no step while playing');
 setGamePhase('paused');assert.equal(gameIsRunning(),false);
 assert.equal(requestGameStep(),true);assert.equal(gameIsRunning(),true,'next frame runs');assert.equal(gameSession.phase,'paused');
 assert.equal(requestGameStep(),false,'one step at a time');
 await new Promise(r=>setTimeout(r,40));assert.equal(gameIsRunning(),false,'paused again');
 resetGameSession();
});
