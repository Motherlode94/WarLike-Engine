import test from 'node:test';
import assert from 'node:assert/strict';
import {ANIMATOR_AIRBORNE_3D,defaultAnimatorGraph,inspectAnimatorGraph,animatorBlendSamples,stepAnimator,noteAnimatorAction,playAnimatorState,setAnimatorParameter,animatorPoseOptions,resetAnimators} from '../js/core/animator-graph.js';
import {sampleRigPose} from '../js/core/gltf-animation.js';
import {defaultFxEmitter,emitFx,tickFxRuntime,resetFxRuntime,fxRuntime,sampleFxCurve,mixFxColor,setFxQuality} from '../js/core/fx-runtime.js';
import {sequenceInstructions,sequenceConditions,resetSequences,updateSequences,sequenceRuntime} from '../js/core/logic-sequences.js';
import {instructionLabels,conditionLabels,actionFields} from '../js/core/blueprint-catalog.js';
const actor=()=>({id:1,type:'mesh3d',x:0,y:0,w:32,h:96,depth3d:32,elevation3d:0,grounded3d:true,stats:{health:100},animatorGraph:defaultAnimatorGraph()});
test('Animator locomotion uses real movement and true continuous blend weights',()=>{
 resetAnimators();const o=actor();stepAnimator(o,.05);o.x+=4.2*64*.05;const frame=stepAnimator(o,.05);assert.equal(frame.stateId,'motion');assert.ok(Math.abs(frame.parameters.speed-4.2)<.00001);const mix=animatorBlendSamples(o.animatorGraph.states[0],{speed:5.6});assert.equal(mix.length,2);assert.ok(Math.abs(mix[0].weight-.5)<.00001);assert.equal(mix[1].clip,'run');
});
test('Animator transitions cover powers, flight, jump, fall, death and forced states',()=>{
 const o=actor();stepAnimator(o,.05);noteAnimatorAction(o,'nova',.1);assert.equal(stepAnimator(o,.05).stateId,'cast');stepAnimator(o,.05);o.heroState={flight:true};assert.equal(stepAnimator(o,.05).stateId,'flight');o.heroState.flight=false;o.grounded3d=false;o.elevation3d=.2;assert.equal(stepAnimator(o,.05).stateId,'jump');o.elevation3d=-.05;assert.equal(stepAnimator(o,.05).stateId,'fall');assert.equal(playAnimatorState(o,'attack',.5),true);assert.equal(stepAnimator(o,.05).stateId,'attack');o.stats.health=0;assert.equal(stepAnimator(o,.05).stateId,'death');assert.equal(playAnimatorState(o,'missing'),false);
});
test('Animator events fire at normalized times once, and loops repeat deliberately',()=>{
 const o=actor(),events=[];o.animatorGraph.states[0].events=[{time:.25,type:'fx',value:'energy'}];for(let i=0;i<10;i++)stepAnimator(o,.05,{onEvent:e=>events.push(e)});assert.equal(events.filter(e=>e.type==='fx').length,1);for(let i=0;i<20;i++)stepAnimator(o,.05,{onEvent:e=>events.push(e)});assert.equal(events.filter(e=>e.type==='fx').length,2);
});
test('Animator validation and parameters reject malformed topology and prototype names',()=>{
 const o=actor();assert.deepEqual(inspectAnimatorGraph(o.animatorGraph),[]);o.animatorGraph.transitions[0].to='absent';assert.ok(inspectAnimatorGraph(o.animatorGraph).length);assert.equal(stepAnimator(o,.05),null);assert.equal(setAnimatorParameter(o,'constructor',2),false);assert.equal(setAnimatorParameter(o,'weaponReady',true),true);assert.equal(o.animatorParameters.weaponReady,true);
});

test('Animator handles loop-end events and forced states with no matching transition',()=>{
 const o=actor(),events=[];o.animatorGraph.states[0].events=[{time:1,type:'signal',value:'loop:end'}];
 for(let i=0;i<21;i++)stepAnimator(o,.1,{onEvent:e=>events.push(e)});assert.equal(events.filter(e=>e.value==='loop:end').length,2);
 o.animatorGraph.transitions=[];playAnimatorState(o,'attack',.5);assert.equal(stepAnimator(o,.05).stateId,'attack');
});
const node=name=>({name,translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]});
const clip=(name,target,value)=>({name,duration:1,channels:[{node:target,path:'translation',times:new Float32Array([0,1]),values:new Float32Array([...value,...value]),components:3,interpolation:'LINEAR'}]});
test('skeletal sampling blends original clips and isolates upper-body layers by bone descendants',()=>{
 const rig={nodes:[node('Root'),node('Spine'),node('Arm')],parents:new Int32Array([-1,0,1]),skins:[]},a=clip('Idle',0,[0,0,0]),b=clip('Walk',0,[10,0,0]),upper=clip('Attack',1,[0,6,0]);
 const pose=sampleRigPose(rig,null,0,{samples:[{clip:a,time:0,weight:.5},{clip:b,time:0,weight:.5}],layers:[{clip:upper,time:0,weight:.5,bones:['Spine']}]});assert.equal(pose.world[0][12],5);assert.equal(pose.world[0][13],0);assert.equal(pose.world[1][13],3);assert.equal(pose.world[2][13],3);
 const o=actor(),frame=stepAnimator(o,.05),options=animatorPoseOptions(frame,[{...a,name:'idle'},{...b,name:'walk'}]);assert.ok(options.samples.every(s=>s.clip));
});
test('FX curves interpolate deterministically without mutating their points',()=>{
 const points=[{time:1,value:0},{time:0,value:2}],before=structuredClone(points);assert.equal(sampleFxCurve(points,.25),1.5);assert.equal(sampleFxCurve([],0,.4),.4);assert.deepEqual(points,before);assert.equal(mixFxColor('#000000','#ffffff',.5),'#808080');
});
test('FX use lifetime size/color/alpha, bounded trails and directional emission',()=>{
 resetFxRuntime();const cfg={...defaultFxEmitter(),kind:'energy',shape:'cone',direction:0,spread:0,speed:100,lifetime:2,trail:true,color:'#ff0000',endColor:'#0000ff',count:3};emitFx('energy',{x:0,y:0,z:0},{...cfg,mode:'2d'});assert.ok(fxRuntime.particles.every(p=>p.vx>0&&p.vy===0));for(let i=0;i<12;i++)tickFxRuntime([],1/60);assert.ok(fxRuntime.particles.every(p=>p.trail.length<=10&&p.renderColor!==p.color&&p.renderAlpha<1&&p.renderSize>=0));
 setFxQuality('low');emitFx('energy',{x:0,y:0,z:0},{count:10000});assert.ok(fxRuntime.particles.length<=280);setFxQuality('standard');resetFxRuntime();
});
test('FX collisions remove particles on a swept wall crossing, with owner exclusion',()=>{
 resetFxRuntime();emitFx('energy',{x:0,y:0,z:32},{mode:'3d',shape:'cone',direction:0,spread:0,speed:10000,lifetime:2,count:1,collision:true,ownerId:1});const owner={id:1,type:'mesh3d',x:-10,y:-10,w:30,h:64,depth3d:30},wall={id:2,type:'mesh3d',x:50,y:-200,w:1,h:200,depth3d:400};tickFxRuntime([owner,wall],.1,'3d');assert.equal(fxRuntime.particles.length,0);resetFxRuntime();
});
test('Blueprint exposes and executes Animator parameters, states and authored FX',()=>{
 for(const opcode of ['playAnimatorState','setAnimatorParameter','emitOwnedFx']){assert.ok(sequenceInstructions.includes(opcode));assert.ok(instructionLabels[opcode]);assert.ok(actionFields(opcode).length)}assert.ok(sequenceConditions.includes('animatorStateIs'));assert.ok(conditionLabels.animatorStateIs);
 const o=actor();o.fxEmitter=defaultFxEmitter();o.sequence={enabled:true,event:'start',once:true,instructions:[{type:'setAnimatorParameter',key:'alert',value:'true',valueType:'boolean'},{type:'playAnimatorState',value:'attack',duration:.5},{type:'emitOwnedFx',value:5}]};resetSequences();resetFxRuntime();updateSequences(.05,{playing:true,entities:[o],player:o,mode:'3d',keys:new Set()});assert.equal(o.animatorParameters.alert,true);assert.equal(stepAnimator(o,.05).stateId,'attack');assert.equal(fxRuntime.particles.length,5);assert.equal(sequenceRuntime.errors.length,0);resetFxRuntime();
});

test('top-down 2D locomotion stays grounded even when the collision resolver has no floor',()=>{
 const o=actor();o.controller2d={mode:'topDown'};o.grounded2d=false;stepAnimator(o,.05,{mode:'2d'});o.x+=10;assert.equal(stepAnimator(o,.05,{mode:'2d'}).stateId,'motion');
});
test('an unmasked animation layer blends the whole skeleton',()=>{
 const rig={nodes:[node('Root')],parents:new Int32Array([-1]),skins:[]},base=clip('Idle',0,[0,0,0]),full=clip('Wave',0,[0,4,0]);const pose=sampleRigPose(rig,base,0,{layers:[{clip:full,time:0,weight:.5,bones:[]}]});assert.equal(pose.world[0][13],2);
});

test('default Animator remains dead during flight, falling, powers and attacks until revival',()=>{
 const o=actor();stepAnimator(o,.05);o.stats.health=0;o.grounded3d=false;o.heroState={flight:true};noteAnimatorAction(o,'nova',1);
 for(let i=0;i<20;i++){o.elevation3d+=i%2?.1:-.1;assert.equal(stepAnimator(o,.05).stateId,'death');}
 noteAnimatorAction(o,'attack',1);for(let i=0;i<20;i++)assert.equal(stepAnimator(o,.05).stateId,'death');
 o.stats.health=100;o.grounded3d=true;o.heroState.flight=false;assert.equal(stepAnimator(o,.05).stateId,'motion');
});

test('3D: a landing bounce of a few centimetres plays neither « jump » nor « fall »; real jumps and falls do; 2D unchanged',async()=>{
 const {createCharacterAnimatorGraph}=await import('../js/core/animator-model-template.js');
 const clips=['idle','walk','run','jump','fall'].map(name=>({name,duration:1}));
 assert.deepEqual(ANIMATOR_AIRBORNE_3D,{speed:2.5,time:.25});
 for(const make of [()=>defaultAnimatorGraph(),()=>createCharacterAnimatorGraph(clips).graph]){
  // Rigidbody (gravity 15, restitution 0.2) dropped from 1.75 m: back up at 1.45 m/s, 0.19 s in the air.
  const o={id:1,x:0,y:0,elevation3d:.25,grounded3d:true,animatorGraph:make()},dt=1/60,step=()=>stepAnimator(o,dt).stateId;
  assert.equal(step(),'motion');
  let v=1.45,z=.25;o.grounded3d=false;const air=[];
  while(true){v-=15*dt;z+=v*dt;if(z<=.25){o.elevation3d=.25;o.grounded3d=true;air.push(step());break}o.elevation3d=z;air.push(step())}
  assert.ok(air.length>=10,'about 0.19 s in the air: '+air.length+' frames');
  assert.ok(air.every(s=>s==='motion'),'no « jump » / « fall » for a bounce: '+air.join(','));
  // Long fall, then a bounce off the ground before physics reports the contact (grounded3d still false).
  const d={id:4,x:0,y:0,elevation3d:3,grounded3d:true,animatorGraph:make()};stepAnimator(d,dt);d.grounded3d=false;
  let fv=0;for(let i=0;i<40;i++){fv-=15*dt;d.elevation3d+=fv*dt;stepAnimator(d,dt)}
  fv-=15*dt;d.elevation3d+=fv*dt;assert.equal(stepAnimator(d,dt).stateId,'fall');
  d.elevation3d+=.8*dt;const after=[stepAnimator(d,dt).stateId];for(let i=0;i<6;i++){d.elevation3d+=(.8-15*dt*i)*dt;after.push(stepAnimator(d,dt).stateId)}
  assert.ok(!after.includes('jump'),'a bounce reported late is a landing, not a jump: '+after.join(','));
  // Same, with one frame where nothing moved between the fall and the bounce (seen in an exported game).
  const s5={id:5,x:0,y:0,elevation3d:3,grounded3d:true,animatorGraph:make()};stepAnimator(s5,dt);s5.grounded3d=false;
  let zv=0;for(let i=0;i<40;i++){zv-=15*dt;s5.elevation3d+=zv*dt;stepAnimator(s5,dt)}
  assert.equal(stepAnimator(s5,dt).stateId,'fall','a still frame keeps « fall »');
  const still=[];for(let i=0;i<6;i++){s5.elevation3d+=(.4-15*dt*i)*dt;still.push(stepAnimator(s5,dt).stateId)}
  assert.ok(!still.includes('jump'),'still frame, then bounce: a landing: '+still.join(','));
  // A real jump (5 m/s up) plays « jump » at once.
  o.grounded3d=false;o.elevation3d+=5*dt;assert.equal(step(),'jump');
  // Walking off a ledge: « fall » once it is really falling (about 0.17 s at gravity 15).
  const p={id:2,x:0,y:0,elevation3d:2,grounded3d:true,animatorGraph:make()};stepAnimator(p,dt);p.grounded3d=false;
  let w=0,frames=0,state='motion';while(state!=='fall'&&frames<60){w-=15*dt;p.elevation3d+=w*dt;state=stepAnimator(p,dt).stateId;frames++}
  assert.equal(state,'fall');assert.ok(frames*dt<.2,'falls after '+(frames*dt).toFixed(2)+' s');
  // 2D keeps its own grounded flag, as before.
  const q={id:3,x:0,y:0,grounded2d:true,animatorGraph:make()};stepAnimator(q,dt,{mode:'2d'});q.grounded2d=false;assert.equal(stepAnimator(q,dt,{mode:'2d'}).stateId,'fall');
 }
});

test('AN.23 Blueprint and WarNode shared runtime applies authored grip actions',()=>{
 const o=actor();o.animationRig={enabled:true,clips:[],ik:[{type:'twoBone',bone:'Arm',mid:'Forearm',tip:'Hand',anchorBone:'OtherHand',target:[0,0,0],weight:1,enabled:false}]};
 const instructions=[{type:'gripEnabled',value:'true'},{type:'gripOffset',x:.25,y:.5,z:.75},{type:'gripRotation',x:10,y:20,z:30},{type:'gripWeight',value:.5},{type:'gripRotationWeight',value:.75}];
 for(const a of instructions){assert.ok(sequenceInstructions.includes(a.type));assert.ok(instructionLabels[a.type]);assert.ok(actionFields(a.type).length)}
 o.sequence={enabled:true,event:'start',once:true,instructions};
 resetSequences();updateSequences(.05,{playing:true,entities:[o],player:o,mode:'3d',keys:new Set()});
 const g=o.animationRig.ik[0];assert.equal(g.enabled,true);assert.deepEqual(g.target,[.25,.5,.75]);assert.deepEqual(g.gripRotation,[10,20,30]);assert.equal(g.weight,.5);assert.equal(g.rotationWeight,.75);
});


test('explicit empty Motion and typed movement parameters select clips without idle fallback',()=>{
 const graph={enabled:true,entry:'rest',states:[
  {id:'rest',name:'Idle',clip:'',motionNone:true,duration:1},
  {id:'move',name:'Movement',clip:'WheelSpinPreview',speedParameter:'Speed',duration:1}
 ],parameters:[{name:'Speed',type:'float',default:0},{name:'Moving',type:'bool',default:false}],layers:[],transitions:[
  {from:'rest',to:'move',conditions:[{parameter:'Moving',operator:'==',value:true}],blend:0},
  {from:'move',to:'rest',conditions:[{parameter:'Moving',operator:'==',value:false}],blend:.2}
 ]};
 const o={x:0,y:0,animatorGraph:graph},clips=[{name:'Idle',duration:1,channels:[]},{name:'WheelSpinPreview',duration:1,channels:[]}];
 assert.deepEqual(inspectAnimatorGraph(graph),[]);
 let f=stepAnimator(o,.1);assert.equal(f.stateId,'rest');
 assert.deepEqual(animatorPoseOptions(f,clips).samples.map(s=>[s.clip,s.rest]),[[null,true]]);
 assert.equal(setAnimatorParameter(o,'Speed',2),true);assert.equal(setAnimatorParameter(o,'Moving',true),true);
 f=stepAnimator(o,.1);assert.equal(f.stateId,'move');assert.ok(Math.abs(f.time-.2)<1e-8);
 assert.equal(animatorPoseOptions(f,clips).samples[0].clip.name,'WheelSpinPreview');
 setAnimatorParameter(o,'Moving',false);f=stepAnimator(o,.1);assert.equal(f.stateId,'rest');
 const options=animatorPoseOptions(f,clips);assert.equal(options.samples[0].rest,true);assert.equal(options.previous.samples[0].clip.name,'WheelSpinPreview');assert.equal(f.blend,.5);
 assert.ok(inspectAnimatorGraph({...graph,states:[{...graph.states[0],motionNone:false},graph.states[1]]}).length);
});
