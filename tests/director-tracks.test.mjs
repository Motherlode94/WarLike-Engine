// Playable Director: keyframes, subtitles, camera blends and shake.
// Runtime tests go through updateStandardComponents, the frame entry point of Play and exports.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSubtitleTrack,formatSubtitles,subtitleAt,parseKeyTrack,formatKeys,sampleKeys,easeKey,captureKey,parseShakeTrack,formatShake,shakeAt,shakeCameraPose3d,inspectDirectorTracks,MAX_SHAKE} from '../js/core/director-tracks.js';
import {updateStandardComponents,resetStandardComponents,defaultPlayableDirector,skipDirector,playDirector,directorState,inspectPlayableDirector} from '../js/core/unity-standard-components.js';
import {cinematic,parseCameraTrack} from '../js/core/cinematics.js';
import {CameraTransition3d} from '../js/core/camera-transition-3d.js';
import {TimelinePreview,directorTracks,formatClips} from '../js/core/timeline-preview.js';
import {cinematicHints} from '../js/core/cinematic-hints.js';

const director=(extra={})=>({id:1,name:'Director',type:'object',x:0,y:0,playableDirector:{...defaultPlayableDirector(),signals:'',duration:4,...extra}});
const box=(id,extra={})=>({id,name:'Box'+id,type:'object',x:0,y:0,w:32,h:32,rotation:0,...extra});
const step=(entities,dt=1/30,emitted=[])=>updateStandardComponents(dt,{playing:true,mode:'2d',entities,player:null,signals:[]},{emitSignal:s=>emitted.push(s)});
const run=(entities,seconds,emitted=[])=>{for(let i=0;i<Math.round(seconds*30);i++)step(entities,1/30,emitted);return emitted};
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,a+' ≈ '+b);

test('subtitle track: parse, speaker, limits and round trip',()=>{
 const lines=parseSubtitleTrack('0-2:Mara|On y va ; 2.5-4: Sans nom ; bad ; 5-3:inversé ; 6-7:|   ; 8-9:A|B|C');
 assert.deepEqual(lines,[{start:0,end:2,speaker:'Mara',text:'On y va'},{start:2.5,end:4,speaker:'',text:'Sans nom'},{start:8,end:9,speaker:'A',text:'B|C'}]);
 assert.deepEqual(parseSubtitleTrack(formatSubtitles(lines)),lines);
 assert.equal(formatSubtitles([{start:1,end:2,speaker:'A;B|C',text:'x ; y\nz'}]),'1-2:A,B/C|x , y z');
 assert.equal(parseSubtitleTrack('0-1:'+'x'.repeat(999))[0].text.length,240);
 assert.equal(subtitleAt(lines,1).text,'On y va');assert.equal(subtitleAt(lines,2.2),null);
 assert.equal(subtitleAt([{start:0,end:5,text:'a'},{start:1,end:2,text:'b'}],1.5).text,'b');
 assert.deepEqual(parseSubtitleTrack(undefined),[]);
});

test('key track: parse rejects what it cannot read, format round trips',()=>{
 const text='7@0:x=0,y=10,visible=1 ; 7@2:x=100,rotation=90,ease=inOut ; 8@1:elevation3d=2.5,ease=step';
 const keys=parseKeyTrack(text);
 assert.equal(keys.length,3);assert.deepEqual(keys[0],{id:7,time:0,ease:'linear',values:{x:0,y:10,visible:true}});
 assert.equal(keys[1].id,8);assert.equal(keys[2].ease,'inOut');
 assert.deepEqual(parseKeyTrack(formatKeys(keys)),keys);
 for(const bad of ['7@0:','7@0:foo=1','7@0:x=abc','7@0:x=1,ease=wobble','0@0:x=1','7@0:w=0','7@0:x=1e9','7:x=1','7@0:visible=2','7@0:__proto__=1','7@0:x=1,zzz'])assert.deepEqual(parseKeyTrack(bad),[],bad);
 assert.equal(inspectDirectorTracks({keys:text}).length,0);
 assert.equal(inspectDirectorTracks({keys:'7@0:foo=1',subtitles:'x',shake:'0-1:0'}).length,3);
 assert.deepEqual(inspectPlayableDirector({...defaultPlayableDirector()}),[]);
 assert.match(inspectPlayableDirector({...defaultPlayableDirector(),keys:'nope'}).join(' '),/Piste de clés/);
});

test('sampling: holds before and after, eases toward the next key, visibility steps',()=>{
 const keys=parseKeyTrack('7@1:x=0,visible=1 ; 7@3:x=100,visible=0 ; 7@5:rotation=90');
 assert.deepEqual(sampleKeys(keys,7,0),{x:0,rotation:90,visible:true});
 near(sampleKeys(keys,7,2).x,50);assert.equal(sampleKeys(keys,7,2.99).visible,true);assert.equal(sampleKeys(keys,7,3).visible,false);
 assert.equal(sampleKeys(keys,7,9).x,100);assert.deepEqual(sampleKeys(keys,99,1),{});
 const eased=parseKeyTrack('7@0:x=0 ; 7@2:x=100,ease=in');near(sampleKeys(eased,7,1).x,25);
 const stepped=parseKeyTrack('7@0:x=0 ; 7@2:x=100,ease=step');assert.equal(sampleKeys(stepped,7,1.99).x,0);assert.equal(sampleKeys(stepped,7,2).x,100);
 for(const ease of ['linear','in','out','inOut','step']){assert.equal(easeKey(ease,0),0);assert.equal(easeKey(ease,1),1);assert.equal(easeKey(ease,7),1)}
 near(easeKey('out',.5),.75);near(easeKey('inOut',.5),.5);
 // A field keyed on some keys only is interpolated between the keys that carry it.
 const sparse=parseKeyTrack('7@0:x=0,y=0 ; 7@1:y=50 ; 7@2:x=100,y=100');near(sampleKeys(sparse,7,1).x,50);near(sampleKeys(sparse,7,1).y,50);
});

test('Play: keys move the object while the Director plays, then release it',()=>{
 resetStandardComponents();
 const d=director({keys:'2@0:x=0,y=0,rotation=0 ; 2@2:x=300,rotation=180 ; 404@1:x=5'}),b=box(2,{x:999,y:999}),free=box(3,{x:7});
 const entities=[d,b,free];
 step(entities);near(b.x,5,1e-6);assert.equal(b.y,0);
 run(entities,1-1/30);near(b.x,150,1e-6);near(b.rotation,90,1e-6);assert.equal(free.x,7);
 run(entities,3.2);assert.equal(directorState(d).playing,false);assert.equal(b.x,300);assert.equal(b.rotation,180);
 // Finished: gameplay owns the object again.
 b.x=42;run(entities,.5);assert.equal(b.x,42);
});

test('Play: a Director that waits does not pose anything; skipping lands on the last key',()=>{
 resetStandardComponents();
 const d=director({playOnAwake:false,letterbox:true,skippable:true,keys:'2@0:x=10 ; 2@4:x=400'}),b=box(2,{x:1});
 const entities=[d,b];
 run(entities,.5);assert.equal(b.x,1,'not started: authored position kept');
 playDirector(d);run(entities,1);near(b.x,10+390/4,1e-6);
 assert.equal(skipDirector(d),true);step(entities);assert.equal(b.x,400);
 b.x=3;step(entities);assert.equal(b.x,3);
});

test('Play: a looping Director keeps posing; a project without the new tracks is untouched',()=>{
 resetStandardComponents();
 const d=director({wrapMode:'loop',duration:2,keys:'2@0:x=0 ; 2@2:x=200'}),b=box(2);
 run([d,b],3);near(b.x,100,1e-6);
 resetStandardComponents();
 const legacy={id:1,name:'Old',type:'object',x:0,y:0,playableDirector:{enabled:true,playOnAwake:true,duration:2,speed:1,wrapMode:'hold',signals:'0:go',activation:'',cameras:''}},other=box(2,{x:5});
 const before=JSON.stringify([legacy,other]),emitted=run([legacy,other],3);
 assert.equal(JSON.stringify([legacy,other]),before);assert.deepEqual(emitted,['go','director:1:stopped']);
 assert.equal(cinematic.subtitle,'');assert.equal(cinematic.shake,0);
});

test('Play: subtitles and shake follow the playing Director and stop with it',()=>{
 resetStandardComponents();
 const d=director({duration:3,subtitles:'0.5-1.5:Mara|Tiens bon ; 2-2.5:Presque',shake:'1-2:0.4'});
 const entities=[d];
 run(entities,.2);assert.equal(cinematic.subtitle,'');assert.equal(cinematic.active,false,'subtitles do not need a locked cinematic');
 run(entities,.8);assert.equal(cinematic.subtitle,'Tiens bon');assert.equal(cinematic.speaker,'Mara');
 run(entities,.5);near(cinematic.shake,.4,1e-6);
 run(entities,.3);assert.equal(cinematic.subtitle,'');
 run(entities,.5);assert.equal(cinematic.subtitle,'Presque');assert.equal(cinematic.speaker,'');assert.equal(cinematic.shake,0);
 run(entities,1);assert.equal(cinematic.subtitle,'');
});

test('shake: bounded, ramps in and out, keeps the look direction',()=>{
 const clips=parseShakeTrack('1-3:0.5 ; 4-5:99 ; 6-7:0 ; x');
 assert.deepEqual(clips,[{start:1,end:3,amplitude:.5},{start:4,end:5,amplitude:MAX_SHAKE}]);
 assert.deepEqual(parseShakeTrack(formatShake(clips)),clips);
 assert.equal(shakeAt(clips,.5),0);assert.equal(shakeAt(clips,1),0);near(shakeAt(clips,1.075),.25);near(shakeAt(clips,2),.5);assert.equal(shakeAt(clips,3),0);
 const pose={eye:[1,2,3],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],fieldOfView:60};
 assert.equal(shakeCameraPose3d(pose,0,1),pose);
 for(let t=0;t<5;t+=.013){const shaken=shakeCameraPose3d(pose,.3,t);assert.ok(Math.hypot(shaken.eye[0]-1,shaken.eye[1]-2)<=.3*Math.SQRT2+1e-9);assert.equal(shaken.eye[2],3);assert.equal(shaken.forward,pose.forward);assert.equal(shaken.fieldOfView,60)}
 assert.deepEqual(pose.eye,[1,2,3]);
});

test('camera track: a blend time per shot, old tracks read as before',()=>{
 assert.deepEqual(parseCameraTrack('0-2:5 ; 2-4:6~1.5 ; 4-6:7~0 ; 6-8:8~99 ; 1-2:9~x'),[{start:0,end:2,id:5},{start:2,end:4,id:6,blend:1.5},{start:4,end:6,id:7,blend:0},{start:6,end:8,id:8,blend:5}]);
 assert.equal(formatClips(parseCameraTrack('2-4:6~1.5 ; 0-2:5')),'0-2:5 ; 2-4:6~1.5');
 resetStandardComponents();
 const cam=(id,transitionDuration)=>({id,name:'Cam'+id,type:'object',x:0,y:0,sceneCamera3d:{enabled:true,transitionDuration}});
 const a=cam(5,0),b=cam(6,3),c=cam(7,3),d=director({duration:6,cameras:'0-2:5 ; 2-4:6~1 ; 4-6:7'});
 const entities=[d,a,b,c],frame=()=>updateStandardComponents(1/30,{playing:true,mode:'3d',entities,player:null,signals:[]},{});
 for(let i=0;i<30;i++)frame();assert.equal(a._timelineShot,true);assert.equal('_timelineBlend' in a,false);
 for(let i=0;i<45;i++)frame();assert.equal(b._timelineShot,true);assert.equal(b._timelineBlend,1);assert.equal(a._timelineShot,false);
 for(let i=0;i<60;i++)frame();assert.equal(c._timelineShot,true);assert.equal('_timelineBlend' in c,false);assert.equal('_timelineBlend' in b,false,'cleared when the shot ends');
 // The transition uses the clip's blend for a Timeline shot, the camera's own setting otherwise.
 const pose=x=>({eye:[x,0,0],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],fieldOfView:60});
 const transition=new CameraTransition3d();
 transition.update(a,pose(0),.05);
 const shot={...b,_timelineShot:true,_timelineBlend:1};
 transition.update(shot,pose(10),.05);for(let i=0;i<9;i++)transition.update(shot,pose(10),.05);
 near(transition.update(shot,pose(10),.05).eye[0],5.7475,1e-3);
 for(let i=0;i<10;i++)transition.update(shot,pose(10),.05);assert.equal(transition.update(shot,pose(10),.05).eye[0],10,'blend over after 1 s, not the camera’s 3 s');
 const cut=new CameraTransition3d();cut.update(a,pose(0),.05);
 assert.equal(cut.update({...b,_timelineShot:true,_timelineBlend:0},pose(10),.05).eye[0],10,'~0 is a hard cut');
 const own=new CameraTransition3d();own.update(a,pose(0),.05);
 assert.ok(own.update({...b,_timelineShot:true},pose(10),.05).eye[0]<1,'no blend written: the camera’s 3 s setting applies');
});

test('Timeline preview: keys are shown at the scrubbed time and the authored scene comes back',()=>{
 const d=director({keys:'2@0:x=0,w=32,visible=1 ; 2@2:x=200,w=64,visible=0',subtitles:'1-3:Mara|Regarde'}),b=box(2,{x:55,rotationY3d:3});
 const authored=JSON.stringify(b),preview=new TimelinePreview();
 preview.seek(d,1,[d,b]);near(b.x,100);near(b.w,48);assert.equal(b.visible,true);assert.equal(preview.subtitle.text,'Regarde');
 preview.seek(d,2,[d,b]);assert.equal(b.visible,false);
 preview.seek(d,.5,[d,b]);assert.equal(preview.subtitle,null);
 preview.stop();assert.equal(JSON.stringify(b),authored);assert.equal(preview.subtitle,null);
 const tracks=directorTracks(d,[d,b]);
 assert.deepEqual(tracks.keyed,[{id:2,name:'Box2',missing:false}]);assert.equal(tracks.keys.length,2);assert.equal(tracks.subtitles[0].name,'Mara · Regarde');
 assert.deepEqual(directorTracks(director({keys:'9@0:x=1'}),[]).keyed,[{id:9,name:'#9',missing:true}]);
});

test('captureKey records the transform of the mode, rounded',()=>{
 const o=box(4,{x:10.126,y:20,rotation:45,elevation3d:1.5,rotationX3d:2,rotationZ3d:3,visible:false});
 assert.deepEqual(captureKey(o,1.234),{id:4,time:1.23,ease:'inOut',values:{x:10.13,y:20,rotation:45,visible:false}});
 assert.deepEqual(Object.keys(captureKey(o,0,{mode:'3d'}).values),['x','y','elevation3d','rotation','rotationX3d','rotationZ3d','visible']);
 assert.equal(parseKeyTrack(formatKeys([captureKey(o,1.234,{mode:'3d'})])).length,1);
});

test('hints warn about tracks that would silently do nothing',()=>{
 const d=director({duration:2,keys:'2@0:x=0 ; 9@0:x=0 ; 9@1:x=1 ; 3@0:x=0 ; 3@5:x=9',subtitles:'3-4:Trop tard'}),hints=cinematicHints(d,[d,box(2),box(3)]).join('\n');
 assert.match(hints,/#9, qui n’existe pas/);assert.match(hints,/Box2 » n’a qu’une clé/);assert.match(hints,/une clé de l’objet #3 est placée à 5 s/);assert.match(hints,/Trop tard/);
 assert.deepEqual(cinematicHints(director({keys:'2@0:x=0 ; 2@1:x=9',subtitles:'0-1:ok'}),[box(2)]),[]);
});
