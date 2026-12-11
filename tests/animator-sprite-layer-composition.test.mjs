import test from 'node:test';
import assert from 'node:assert/strict';
import {drawSpriteSheet2d,spriteLayerDrawPlan2d,spriteClipDuration2d} from '../js/core/sprite-animation-2d.js';
import {stepAnimator,inspectAnimatorGraph,resetAnimators} from '../js/core/animator-graph.js';
import {currentSpriteFrame2d} from '../js/core/sprite-sockets-2d.js';
const clip=(name,sequence,fps=2)=>({name,frames:sequence.length,fps,loop:true,grid:{columns:8,rows:1,sequence}});
const clips=[clip('walk',[0,1]),clip('hands',[2,3]),clip('wave',[4,5],4)];
const state=(id)=>({id,name:id,clip:id,duration:1});
const actor=()=>({id:1,x:10,y:20,w:16,h:16,animation:'walk',spriteAnimation2d:{enabled:true,...clips[0],activeClip:'walk',clips},animatorGraph:{entry:'walk',states:[state('walk')],transitions:[],parameters:[{name:'show',type:'float',default:.5},{name:'wave',type:'bool',default:false}],layers:[{name:'Hands',clip:'hands',weight:.8,weightParameter:'show',spriteComposite:true,stateMachine:{entry:'hands',states:[state('hands'),state('wave')],transitions:[{from:'hands',to:'wave',conditions:[{parameter:'wave',operator:'==',value:true}],blend:.4}]}}]}});
const image={complete:true,naturalWidth:128,naturalHeight:16};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,JSON.stringify({a,b}));
function recorder(){const draws=[],stack=[];const ctx={globalAlpha:.6,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},translate(){},scale(){},drawImage(...args){draws.push({cell:args[1]/16,alpha:this.globalAlpha})}};return {ctx,draws,stack};}
test('opt-in sprite overlay uses the real atlas frame and weight parameter without mutating the entity or base socket',()=>{
 resetAnimators();const o=actor();assert.deepEqual(inspectAnimatorGraph(o.animatorGraph),[]);stepAnimator(o,.1,{mode:'2d'});const {ctx,draws,stack}=recorder(),before=JSON.stringify(o),socket=currentSpriteFrame2d(o,0,true);
 assert.equal(drawSpriteSheet2d(ctx,image,o,0,true),true);assert.deepEqual(draws.map(d=>d.cell),[0,2]);near(draws[1].alpha,.24);near(ctx.globalAlpha,.6);assert.equal(stack.length,0);assert.equal(JSON.stringify(o),before);assert.deepEqual(currentSpriteFrame2d(o,0,true),socket);
});
test('existing graphs, disabled layers and editor static drawing do not acquire overlays',()=>{
 resetAnimators();const o=actor();delete o.animatorGraph.layers[0].spriteComposite;stepAnimator(o,.1,{mode:'2d'});let r=recorder();drawSpriteSheet2d(r.ctx,image,o,0,true);assert.equal(r.draws.length,1);
 o.animatorGraph.layers[0].spriteComposite=true;o.animatorGraph.layers[0].enabled=false;stepAnimator(o,.1,{mode:'2d'});assert.deepEqual(spriteLayerDrawPlan2d(o),[]);
 o.animatorGraph.layers[0].enabled=true;stepAnimator(o,.1,{mode:'2d'});r=recorder();drawSpriteSheet2d(r.ctx,image,o,0,false);assert.equal(r.draws.length,1);
});
test('transition composes previous and current sprite clips with local clocks and alpha weights',()=>{
 resetAnimators();const o=actor();stepAnimator(o,.1,{mode:'2d'});o.animatorParameters={wave:true};stepAnimator(o,.1,{mode:'2d'});
 const plan=spriteLayerDrawPlan2d(o);assert.deepEqual(plan.map(p=>p.clip.name),['hands','wave']);near(plan[0].alpha,.3);near(plan[1].alpha,.1);near(plan[0].time,.2);near(plan[1].time,.1);
});
test('phase locking uses variable frame duration and preserves non-looping endpoint',()=>{
 resetAnimators();const o=actor();o.spriteAnimation2d.clips[1].grid.durations=[1,3];o.animatorGraph.layers[0].syncPhase=true;o.animatorGraph.states[0].loop=false;o.animatorGraph.states[0].duration=.1;
 stepAnimator(o,.1,{mode:'2d'});const p=spriteLayerDrawPlan2d(o)[0];near(spriteClipDuration2d(p.clip),2);near(p.time,2);assert.equal(p.loop,false);const r=recorder();drawSpriteSheet2d(r.ctx,image,o,0,true);assert.equal(r.draws.at(-1).cell,3);
});
test('clip overlays follow order, skip absent clips, and reject invalid option data',()=>{
 resetAnimators();const o=actor();o.animatorGraph.layers.push({clip:'missing',weight:1,spriteComposite:true},{clip:'wave',weight:.5,spriteComposite:true});stepAnimator(o,.1,{mode:'2d'});assert.deepEqual(spriteLayerDrawPlan2d(o).map(p=>p.clip.name),['hands','wave']);o.animatorGraph.layers[0].spriteComposite='true';assert.ok(inspectAnimatorGraph(o.animatorGraph).length);
});
