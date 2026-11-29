import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseSplinePoints,inspectSplineAnimate,updateCinematics,resetCinematics,cinematic,completeSplines,headingFromDirection,entityPivot3d} from '../js/core/cinematics.js';
import {updateStandardComponents,resetStandardComponents,directorState,skipDirector,defaultPlayableDirector,inspectPlayableDirector} from '../js/core/unity-standard-components.js';
import {activeSceneCamera,defaultSceneCamera} from '../js/core/scene-camera-3d.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {sequenceInstructions} from '../js/core/logic-sequences.js';
import {createWarlikeOneTrailerScene,WARLIKE_ONE_IDS as I,WARLIKE_ONE_ARRIVAL} from '../js/core/warlike-one-trailer.js';

const frames=(entities,seconds,{player=null,signals=[],emitted=[]}={})=>{for(let t=0;t<seconds;t+=1/30)updateStandardComponents(1/30,{playing:true,mode:'3d',entities,player,signals},{emitSignal:s=>emitted.push(s)});return emitted};

test('Spline Animate parses metre points and validates its settings',()=>{
 assert.deepEqual(parseSplinePoints('0,0 ; 10,5,3'),[[0,0,0],[10,3,5]]);
 assert.deepEqual(inspectSplineAnimate({points:'0,0 ; 1,1',speed:4,loopMode:'once'}),[]);
 assert.ok(inspectSplineAnimate({points:'oops',speed:0,loopMode:'x'}).length>=3);
});

test('Spline Animate moves along the path, faces its direction and signals arrival',()=>{
 resetStandardComponents();
 const car={id:1,x:0,y:0,w:64,h:64,depth3d:64,splineAnimate:{enabled:true,points:'0,0 ; 0,-20',speed:10,loopMode:'once',alignToPath:true,bank:0,playOnAwake:true,startSignal:'',completeSignal:'arrived',smooth:false}};
 const emitted=frames([car],1);
 const [x,,z]=entityPivot3d(car);assert.ok(Math.abs(x)<1e-6&&Math.abs(z+10)<.6,'halfway after 1 s at 10 m/s: '+z);
 assert.equal(Math.round(car.rotation),0,'gameplay objects face -Z at rotation 0');
 frames([car],2,{emitted});assert.ok(emitted.includes('arrived'));
 const [,,end]=entityPivot3d(car);assert.ok(Math.abs(end+20)<1e-6);
});

test('Spline Animate waits for its start signal; skipping completes one-shot paths',()=>{
 resetStandardComponents();
 const heli={id:2,x:0,y:0,w:64,h:64,depth3d:64,splineAnimate:{enabled:true,points:'0,0,30 ; 40,0,30',speed:5,loopMode:'once',alignToPath:true,bank:0,playOnAwake:false,startSignal:'go',completeSignal:'landed',smooth:false}};
 frames([heli],1);assert.equal(Math.round(entityPivot3d(heli)[0]),0,'idle before the signal');assert.equal(heli.elevation3d,30);
 frames([heli],1,{signals:['go']});assert.ok(entityPivot3d(heli)[0]>3);
 const emitted=[];completeSplines([heli],s=>emitted.push(s));assert.equal(Math.round(entityPivot3d(heli)[0]),40);assert.deepEqual(emitted,['landed']);
 assert.equal(Math.round(headingFromDirection(1,0)),90);assert.equal(Math.round(headingFromDirection(1,0,{camera:true})),-90);
});

test('Playable Director camera track drives the live camera and the cinematic flags',()=>{
 resetStandardComponents();
 const gameplay={id:10,x:0,y:0,sceneCamera3d:{...defaultSceneCamera(),priority:5}};
 const shot={id:11,x:0,y:0,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed',priority:0}};
 const director={id:12,playableDirector:{...defaultPlayableDirector(),duration:2,signals:'2:done',cameras:'0-1.5:11',letterbox:true,lockInput:true,skippable:true}};
 assert.deepEqual(inspectPlayableDirector(director.playableDirector),[]);
 const all=[gameplay,shot,director];
 frames(all,.5);
 assert.equal(activeSceneCamera(all),shot,'the clip camera overrides priorities');
 assert.ok(cinematic.active&&cinematic.letterbox&&cinematic.lockInput&&cinematic.skippable);
 frames(all,1.2);assert.equal(activeSceneCamera(all),gameplay,'after the clip the gameplay camera is live again');
 const emitted=frames(all,1);assert.ok(emitted.includes('done'));assert.equal(cinematic.active,false);
});

test('skipping a Director fires its remaining signals once',()=>{
 resetStandardComponents();
 const director={id:20,playableDirector:{...defaultPlayableDirector(),duration:10,signals:'0:a ; 5:b ; 10:c',letterbox:true}};
 frames([director],.2);
 const emitted=[];assert.ok(skipDirector(director,s=>emitted.push(s)));
 assert.deepEqual(emitted.filter(s=>!s.startsWith('director:')),['b','c']);assert.equal(directorState(director).playing,false);
});

test('Timeline Trigger plays its Director when the player vehicle arrives, once',()=>{
 resetStandardComponents();resetCinematics();
 const director={id:30,playableDirector:{...defaultPlayableDirector(),playOnAwake:false,duration:3,signals:'0:started'}};
 const zone={id:31,x:640,y:640,w:0,h:0,depth3d:0,timelineTrigger:{enabled:true,directorId:30,radius:5,target:'vehicle',once:true,signal:'zone'}};
 const player={id:32,x:0,y:0,w:24,h:64,depth3d:24,_hiddenInVehicle:true},car={id:33,x:0,y:0,w:64,h:64,depth3d:64};
 const run=s=>updateStandardComponents(1/30,{playing:true,mode:'3d',entities:[director,zone,player,car],player,signals:[]},{emitSignal:x=>s.push(x),vehicleOf:p=>p._hiddenInVehicle?car:null});
 const emitted=[];run(emitted);assert.equal(directorState(director).playing,false);
 Object.assign(car,{x:610,y:610});run(emitted);run(emitted);
 assert.ok(emitted.includes('zone')&&emitted.includes('started'));
 const count=emitted.filter(s=>s==='zone').length;car.x=0;run(emitted);car.x=610;run(emitted);assert.equal(emitted.filter(s=>s==='zone').length,count,'once');
});

test('cinematic components are registered and Blueprint vehicle commands exist',()=>{
 const ids=componentChoices('3d').map(d=>d.id);
 assert.ok(ids.includes('splineAnimate')&&ids.includes('timelineTrigger'));
 for(const type of ['enterVehicle','exitVehicle','skipDirector'])assert.ok(sequenceInstructions.includes(type),type);
 assert.match(readFileSync(new URL('../js/core/gameplay-input.js',import.meta.url),'utf8'),/cinematic\.lockInput/);
});

test('WARLIKE ONE trailer scene: chase, drive, arrival trigger, disembark, open map',()=>{
 const scene=createWarlikeOneTrailerScene(),byId=new Map(scene.entities.map(e=>[e.id,e]));
 assert.equal(byId.size,scene.entities.length,'unique IDs');
 assert.ok(scene.nextId>Math.max(...scene.entities.map(e=>e.id)));
 const chase=byId.get(I.directorChase).playableDirector,arrival=byId.get(I.directorArrival).playableDirector;
 assert.deepEqual(inspectPlayableDirector(chase),[]);assert.deepEqual(inspectPlayableDirector(arrival),[]);
 assert.ok(chase.playOnAwake&&chase.letterbox&&chase.lockInput&&!arrival.playOnAwake);
 for(const clip of [...chase.cameras.split(';'),...arrival.cameras.split(';')]){const id=Number(clip.split(':')[1]);assert.ok(byId.get(id)?.sceneCamera3d,'camera '+id)}
 const signals=byId.get(I.directorChase).sequences.flatMap(s=>s.instructions.map(i=>i.type));
 assert.ok(signals.includes('enterVehicle'));
 assert.ok(byId.get(I.directorArrival).sequences.flatMap(s=>s.instructions.map(i=>i.type)).includes('exitVehicle'));
 const trigger=byId.get(I.arrivalTrigger);assert.equal(trigger.timelineTrigger.directorId,I.directorArrival);
 assert.deepEqual(entityPivot3d(trigger).filter((_,i)=>i!==1).map(Math.round),[...WARLIKE_ONE_ARRIVAL]);
 assert.ok(byId.get(I.heroCar).vehicleController?.enabled);
 assert.equal(scene.entities.filter(e=>e.ai?.relation==='hostile').length>=5,true,'enemies');
 assert.ok(scene.entities.some(e=>e.assetId==='aircraft-gunship')&&scene.entities.some(e=>e.assetId==='aircraft-fighter')&&scene.entities.some(e=>e.assetId==='aircraft-helicopter'),'aircraft');
 assert.ok(scene.entities.filter(e=>/Barrage|Caisses|Fûts|Camion|Rocher/.test(e.name)).length>=15,'obstacles');
 assert.ok(byId.get(2).solid3d&&byId.get(2).w>=400*64,'solid open map');
});

test('the demo opens only on request, as a new project',()=>{
 const menu=readFileSync(new URL('../js/ui/unity-menubar.js',import.meta.url),'utf8'),demo=readFileSync(new URL('../js/ui/warlike-one-demo.js',import.meta.url),'utf8');
 assert.match(menu,/Ouvrir la démo WARLIKE ONE \(trailer\)/);
 assert.match(demo,/createProject\(WARLIKE_ONE_PROJECT,'3d'\)/);
 assert.doesNotMatch(readFileSync(new URL('../js/core/project-hub.js',import.meta.url),'utf8'),/warlike-one/i,'new projects stay empty');
});

test('Vehicle Pursuit chases the player, brakes at the follow distance, avoids obstacles and signals contact',async()=>{
 const {defaultVehiclePursuit,pursuitState}=await import('../js/core/cinematics.js');
 resetStandardComponents();
 const M=64,box=(id,x,z,size=2)=>({id,type:'object',x:x*M-size*M/2,y:z*M-size*M/2,w:size*M,h:size*M,depth3d:size*M,elevation3d:0,rotation:0});
 const pursuer={...box(1,0,0),vehiclePursuit:{...defaultVehiclePursuit(),startSignal:'go',stopSignal:'halt',maxSpeed:15,followDistance:6,contactDistance:7,contactSignal:'hit'}};
 const player=box(2,0,-60,1);
 const wall={...box(3,0,-25,3),collision3d:true,solid3d:true};
 const entities=[pursuer,player,wall];
 const pivot=o=>entityPivot3d(o);
 frames(entities,1,{player});
 assert.deepEqual(pivot(pursuer),[0,0,0],'waits for its start signal');
 const emitted=[];let minWall=Infinity;
 updateStandardComponents(1/30,{playing:true,mode:'3d',entities,player,signals:['go']},{emitSignal:s=>emitted.push(s)});
 for(let t=0;t<12;t+=1/30){updateStandardComponents(1/30,{playing:true,mode:'3d',entities,player,signals:[]},{emitSignal:s=>emitted.push(s)});const p=pivot(pursuer);minWall=Math.min(minWall,Math.hypot(p[0],p[2]+25))}
 const p=pivot(pursuer),d=Math.hypot(p[0],p[2]+60);
 assert.ok(d<8,'caught up with the player: '+d);
 assert.ok(d>2,'stops behind, not on top of the player: '+d);
 assert.ok(minWall>1.5,'went around the obstacle: '+minWall);
 assert.ok(emitted.includes('hit'),'contact signal');
 // Breaking off: the stop signal brakes it to a halt.
 player.y-=200*M;
 updateStandardComponents(1/30,{playing:true,mode:'3d',entities,player,signals:['halt']},{emitSignal:()=>{}});
 frames(entities,4,{player});
 assert.equal(pursuitState(pursuer).speed,0);
});

test('WARLIKE ONE trailer: an interceptor pursues the player during the drive',()=>{
 const {entities}=createWarlikeOneTrailerScene();
 const c=entities.find(o=>o.id===I.pursuerC);
 assert.equal(c.vehiclePursuit.startSignal,'chase:end');
 assert.equal(c.vehiclePursuit.stopSignal,'arrival:start');
 assert.ok(componentChoices('3d').some(d=>d.id==='vehiclePursuit'));
});

test('Procedural audio loops are deterministic, normalized and seamless; the trailer has sound sources',async()=>{
 const {synthLoop,PROCEDURAL_LOOPS,isProceduralLoop}=await import('../js/core/procedural-loops.js');
 const {soundChoices}=await import('../js/core/audio-sources.js');
 for(const [id] of PROCEDURAL_LOOPS){
  const a=synthLoop(id,22050,id==='loop-siren'||id==='loop-wind'?2:1),b=synthLoop(id,22050,id==='loop-siren'||id==='loop-wind'?2:1);
  assert.deepEqual(a,b,id+' deterministic');
  const peak=Math.max(...a.map(Math.abs));assert.ok(peak>.79&&peak<=.8001,id+' normalized');
  assert.ok(a.every(Number.isFinite),id+' finite');
  assert.ok(soundChoices.includes(id),id+' offered in the Inspector');
 }
 // The siren is purely periodic: the loop seam is as smooth as any other sample step.
 const siren=synthLoop('loop-siren',22050,2);let step=0;for(let i=1;i<siren.length;i++)step=Math.max(step,Math.abs(siren[i]-siren[i-1]));
 assert.ok(Math.abs(siren[0]-siren.at(-1))<=step*1.01);
 assert.equal(synthLoop('nope'),null);assert.equal(isProceduralLoop('vehicle'),false);
 const {entities}=createWarlikeOneTrailerScene();
 const sounds=entities.filter(o=>o.audioEnabled&&isProceduralLoop(o.audioClip));
 assert.ok(sounds.length>=9);
 for(const o of sounds.filter(o=>o.positionConstraint))assert.ok(entities.some(e=>e.id===o.positionConstraint.sourceId),'rides on an existing vehicle');
 assert.ok(sounds.some(o=>o.positionConstraint?.sourceId===I.pursuerC&&o.audioClip==='loop-siren'));
});

test('Cinematic components are validated in the Inspector without locking old data',async()=>{
 const {inspectVehiclePursuit,inspectTimelineTrigger,defaultVehiclePursuit,defaultTimelineTrigger}=await import('../js/core/cinematics.js');
 const src=readFileSync(new URL('../js/ui/generic-component-inspector.js',import.meta.url),'utf8');
 assert.match(src,/componentValidators=Object\.freeze\(\{splineAnimate:inspectSplineAnimate,timelineTrigger:inspectTimelineTrigger,vehiclePursuit:inspectVehiclePursuit,playableDirector:inspectPlayableDirector\}\)/);
 assert.deepEqual(inspectVehiclePursuit(defaultVehiclePursuit()),[]);
 assert.ok(inspectVehiclePursuit({...defaultVehiclePursuit(),maxSpeed:-1,followDistance:'x',targetId:1.5}).length>=3);
 assert.ok(inspectTimelineTrigger(defaultTimelineTrigger()).length===1,'a new trigger asks for its Director');
 assert.deepEqual(inspectTimelineTrigger({...defaultTimelineTrigger(),directorId:4}),[]);
 // Coordinates that would overflow path lengths are rejected, not turned into NaN poses.
 assert.equal(parseSplinePoints('0,0 ; 1e308,1e308').length,1);
 assert.ok(inspectSplineAnimate({points:'0,0 ; 1e308,1e308',speed:4,loopMode:'once'}).length>=1);
 // An old component with a bad path stays editable; only a new problem is refused.
 const {validateComponentEdit}=await import('../js/ui/generic-component-inspector.js');
 const old={enabled:true,points:'oops',speed:4,loopMode:'once'};
 assert.deepEqual(validateComponentEdit('splineAnimate',old,['speed'],6),[]);
 assert.deepEqual(validateComponentEdit('splineAnimate',old,['speed'],-1),['Vitesse strictement positive requise.']);
 assert.equal(old.speed,4,'validation never mutates the component');
 // Every cinematic component of the trailer is valid.
 const {entities}=createWarlikeOneTrailerScene();
 for(const o of entities){
  if(o.vehiclePursuit)assert.deepEqual(inspectVehiclePursuit(o.vehiclePursuit),[],o.name);
  if(o.timelineTrigger)assert.deepEqual(inspectTimelineTrigger(o.timelineTrigger),[],o.name);
  if(o.splineAnimate)assert.deepEqual(inspectSplineAnimate(o.splineAnimate),[],o.name);
  if(o.playableDirector)assert.deepEqual(inspectPlayableDirector(o.playableDirector),[],o.name);
 }
});
