import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directorFade,cinematic,resetCinematics,updateCinematics,defaultSplineAnimate,inspectSplineAnimate,rampSpeed,splineDistanceAtTime,splineTravelTime,splinePathLength,splineState,entityPivot3d} from '../js/core/cinematics.js';
import {updateStandardComponents,resetStandardComponents,defaultPlayableDirector,inspectPlayableDirector,skipDirector} from '../js/core/unity-standard-components.js';
import {cinematicHints} from '../js/core/cinematic-hints.js';
import {signalTimeline,TimelinePreview} from '../js/core/timeline-preview.js';
import {createWarlikeOneTrailerScene,WARLIKE_ONE_IDS as I} from '../js/core/warlike-one-trailer.js';

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,a+' ≈ '+b);

test('Director fades: from black at the start, to black at the end, never when looping',()=>{
 const c={...defaultPlayableDirector(),duration:10,fadeIn:2,fadeOut:4};
 near(directorFade(c,0),1);near(directorFade(c,1),.5);near(directorFade(c,2),0);near(directorFade(c,5),0);near(directorFade(c,8),.5);near(directorFade(c,10),1);
 assert.equal(directorFade({...c,wrapMode:'loop'},0),0);
 assert.equal(directorFade(defaultPlayableDirector(),0),0,'no fade by default');
 assert.equal(directorFade({duration:5,signals:''},0),0,'a Director saved before the fade fields does not fade');
 assert.deepEqual(inspectPlayableDirector({...defaultPlayableDirector()}),[]);
 const legacy=defaultPlayableDirector();delete legacy.fadeIn;delete legacy.fadeOut;assert.deepEqual(inspectPlayableDirector(legacy),[]);
 assert.equal(inspectPlayableDirector({...defaultPlayableDirector(),fadeIn:-1}).length,1);
});

test('the fade follows the playing Director and clears when it ends or is skipped',()=>{
 resetStandardComponents();resetCinematics();
 const director={id:1,name:'Intro',playableDirector:{...defaultPlayableDirector(),duration:2,signals:'',fadeIn:1,fadeOut:.5,letterbox:true,skippable:true}};
 const step=dt=>updateStandardComponents(dt,{playing:true,mode:'3d',entities:[director],player:null,signals:[]},{emitSignal(){}});
 step(.05);assert.ok(cinematic.fade>.9,'starts black');
 for(let i=0;i<19;i++)step(.05);assert.ok(cinematic.fade<.05,'picture after the fade in');
 for(let i=0;i<17;i++)step(.05);assert.ok(cinematic.fade>.5,'fading out near the end');
 for(let i=0;i<10;i++)step(.05);assert.equal(cinematic.fade,0,'cleared once the Director stopped');assert.equal(cinematic.active,false);
 resetStandardComponents();resetCinematics();step(.05);assert.ok(cinematic.fade>.9);
 assert.ok(skipDirector(director));step(.05);assert.equal(cinematic.fade,0,'cleared after a skip');
});

test('Spline Animate acceleration: pulls away from rest and stops on the last point',()=>{
 const base={...defaultSplineAnimate(),points:'0,0 ; 100,0',speed:10,smooth:false,loopMode:'once'};
 assert.equal(defaultSplineAnimate().acceleration,0);
 assert.equal(rampSpeed(base,0,0,100,.1),10,'no acceleration: constant speed, as before');
 near(splineDistanceAtTime(base,3),30);near(splineTravelTime(base),10);
 const legacy={...base};delete legacy.acceleration;assert.deepEqual(inspectSplineAnimate(legacy),[]);near(splineTravelTime(legacy),10);
 const eased={...base,acceleration:5};
 assert.deepEqual(inspectSplineAnimate(eased),[]);assert.ok(inspectSplineAnimate({...base,acceleration:-1}).length);
 assert.ok(splineDistanceAtTime(eased,1)<4,'slow start');
 const time=splineTravelTime(eased);assert.ok(time>11&&time<14,'takes longer than cruise only: '+time);
 near(splineDistanceAtTime(eased,time+1),100);
 // Play follows the same profile and arrives with its signal.
 resetCinematics();
 const car={id:5,x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,splineAnimate:{...eased,completeSignal:'arrived'}};
 const emitted=[];let clock=0,early=null,peak=0,last=0;
 while(!emitted.length&&clock<30){updateCinematics(1/60,{entities:[car],signals:[]},{emit:s=>emitted.push(s)});clock+=1/60;const x=entityPivot3d(car)[0];peak=Math.max(peak,(x-last)*60);last=x;if(early==null&&clock>=1)early=x}
 assert.deepEqual(emitted,['arrived']);near(clock,time,.1);assert.ok(early<4);near(peak,10,.05);near(entityPivot3d(car)[0],100,1e-6);
 assert.ok(splineState(car).ramp<1,'nearly stopped on arrival');
});

test('Timeline preview uses the eased travel time and position',()=>{
 const director={id:1,playableDirector:{...defaultPlayableDirector(),duration:20,signals:'2:go'}};
 const car={id:2,x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,splineAnimate:{...defaultSplineAnimate(),points:'0,0 ; 100,0',speed:10,smooth:false,loopMode:'once',playOnAwake:false,startSignal:'go',completeSignal:'done',acceleration:5}};
 const {splines,times}=signalTimeline(director,[director,car]);
 near(splines[0].end,2+splineTravelTime(car.splineAnimate));near(times.get('done'),splines[0].end);
 const preview=new TimelinePreview();preview.seek(director,3,[director,car]);
 near(entityPivot3d(car)[0],splineDistanceAtTime(car.splineAnimate,1),1e-6);
 preview.stop();assert.equal(car.x,0,'preview restores the scene');
});

test('Inspector hints for cinematic components',()=>{
 const camera={id:10,name:'Cam',sceneCamera3d:{}},cube={id:11,name:'Cube'};
 const ok={id:1,playableDirector:{...defaultPlayableDirector(),duration:5,signals:'0:a ; 5:b',cameras:'0-5:10',activation:'1-2:11',letterbox:true,skippable:true}};
 assert.deepEqual(cinematicHints(ok,[ok,camera,cube]),[]);
 const bad={id:2,playableDirector:{...defaultPlayableDirector(),duration:5,signals:'0:a ; 9:late',cameras:'0-2:99 ; 2-4:11 ; 6-7:10',activation:'0-1:98 ; 0-1:2',skippable:true,fadeIn:4,fadeOut:4}};
 const hints=cinematicHints(bad,[bad,camera,cube]);
 for(const pattern of [/#99, qui n’existe pas/,/n’est pas une Camera/,/après la fin de la Timeline/,/#98, qui n’existe pas/,/Director lui-même/,/« late »/,/passable/,/fondus/])assert.ok(hints.some(h=>pattern.test(h)),String(pattern)+'\n'+hints.join('\n'));
 assert.ok(cinematicHints({id:3,playableDirector:{...defaultPlayableDirector(),wrapMode:'loop',fadeIn:1}},[]).some(h=>/boucle/.test(h)));
 assert.ok(cinematicHints({id:3,playableDirector:{...defaultPlayableDirector(),signals:'oops'}},[]).some(h=>/Piste de signaux/.test(h)));
 assert.deepEqual(cinematicHints({id:3,playableDirector:{enabled:false,signals:'oops'}},[]),[],'disabled component: nothing');
 assert.ok(cinematicHints({id:4,splineAnimate:{...defaultSplineAnimate(),points:'1,1'}},[]).some(h=>/Spline Animate : Au moins deux points/.test(h)));
 assert.ok(cinematicHints({id:5,timelineTrigger:{enabled:true,directorId:0,radius:6}},[]).some(h=>/indique l’ID/.test(h)));
 assert.ok(cinematicHints({id:5,timelineTrigger:{enabled:true,directorId:77,radius:6}},[]).some(h=>/#77 n’existe pas/.test(h)));
 assert.ok(cinematicHints({id:5,timelineTrigger:{enabled:true,directorId:11,radius:6}},[cube]).some(h=>/n’a pas de Playable Director/.test(h)));
 assert.deepEqual(cinematicHints({id:5,timelineTrigger:{enabled:true,directorId:1,radius:6}},[ok]),[]);
 assert.deepEqual(cinematicHints(null,[]),[]);assert.deepEqual(cinematicHints({id:9},[]),[]);
 assert.match(readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8'),/cinematicHints\(owner,state\.entities\)/);
});

test('WARLIKE ONE trailer: no hint, opening fade, gate fade out, Atlas lands on time',()=>{
 const scene=createWarlikeOneTrailerScene(),entities=scene.entities||scene;
 for(const o of entities)assert.deepEqual(cinematicHints(o,entities),[],String(o.name));
 const by=id=>entities.find(o=>o.id===id);
 assert.ok(by(I.directorChase).playableDirector.fadeIn>0);assert.ok(by(I.directorGate).playableDirector.fadeOut>0);
 const atlas=by(I.transport).splineAnimate,landed=splineTravelTime(atlas);
 assert.ok(atlas.acceleration>0);assert.ok(landed>5.5&&landed<7.2,'on the pad around the « Atlas au sol » line: '+landed);
 assert.ok(splinePathLength(atlas)>80);
});

test('cinematic UI: fade layer, clickable skip and gamepad skip',()=>{
 const ui=readFileSync(new URL('../js/runtime/ui/cinematic-ui.js',import.meta.url),'utf8');
 assert.match(ui,/cinematic-fade/);assert.match(ui,/cinematic\.fade/);assert.match(ui,/hint\.addEventListener\('click'/);assert.match(ui,/getGamepads/);
 assert.match(ui,/can-skip \.cinematic-skip-hint\{[^}]*pointer-events:auto/);
});
