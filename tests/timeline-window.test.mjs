import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directorTracks,formatSignals,formatClips,TimelinePreview,PREVIEW_FIELDS} from '../js/core/timeline-preview.js';
import {parseDirectorSignals,parseDirectorActivation} from '../js/core/unity-standard-components.js';
import {parseCameraTrack} from '../js/core/cinematics.js';
import {hasAnimationEditorPreviews,stopAnimationEditorPreviews} from '../js/core/animation-clips.js';

const pose=o=>Object.fromEntries(PREVIEW_FIELDS.map(f=>[f,o[f]]));
// A plain Director scene: a car on a path started by a signal, three shots, nothing else.
const M=64,DIRECTOR=50,CAR=21,CAMS=[61,62,63];
const timelineScene=()=>{
 const entities=[];
 entities.push({id:CAR,name:'Voiture',type:'mesh3d',x:0,y:0,w:2*M,h:M,depth3d:4*M,elevation3d:0,rotation:0,
  splineAnimate:{enabled:true,points:'0,0 ; 20,0 ; 40,10 ; 60,10',speed:6,loopMode:'once',alignToPath:true,bank:0,playOnAwake:false,startSignal:'chase:start',completeSignal:'',smooth:true}});
 CAMS.forEach((id,i)=>entities.push({id,name:'Caméra '+(i+1),type:'object',x:i*M,y:-M,w:24,h:24,depth3d:24,elevation3d:2,visible:false,collision3d:false,sceneCamera3d:{enabled:true,mode:'fixed',fieldOfView:60,priority:0}}));
 entities.push({id:DIRECTOR,name:'Timeline · Poursuite',type:'object',x:0,y:0,w:32,h:32,depth3d:32,elevation3d:0,visible:false,collision3d:false,
  playableDirector:{enabled:true,playOnAwake:true,duration:12.8,speed:1,wrapMode:'hold',signals:'0:chase:start ; 4.2:chase:radio ; 12.8:chase:end',
   cameras:'0-3.6:'+CAMS[0]+' ; 3.6-8.2:'+CAMS[1]+' ; 8.2-12.8:'+CAMS[2],activation:'',letterbox:true,lockInput:true,skippable:true,fadeIn:0,fadeOut:0}});
 return {entities};
};


test('Timeline reads a Director into signal, Cinemachine, activation and path tracks',()=>{
 const {entities}=timelineScene();
 const chase=entities.find(o=>o.id===DIRECTOR);
 const tracks=directorTracks(chase,entities);
 assert.equal(tracks.duration,chase.playableDirector.duration);
 assert.ok(tracks.signals.some(s=>s.signal==='chase:start'));
 assert.deepEqual(tracks.cameras.map(c=>c.id),parseCameraTrack(chase.playableDirector.cameras).map(c=>c.id));
 assert.ok(tracks.cameras.every(c=>c.name&&!c.name.startsWith('#')));
 const car=tracks.splines.find(s=>s.id===CAR);
 assert.ok(car,'car path bound to chase:start');
 assert.equal(car.start,tracks.signals.find(s=>s.signal==='chase:start').time);
 assert.ok(car.end>car.start);
});

test('Timeline writers keep the Inspector text formats and round-trip',()=>{
 const signals=[{time:3.333,signal:'b'},{time:0,signal:'timeline:start'},{time:1.5,signal:'door;open'}];
 const text=formatSignals(signals);
 assert.equal(text,'0:timeline:start ; 1.5:door,open ; 3.33:b');
 assert.deepEqual(parseDirectorSignals(text).map(s=>s.signal),['timeline:start','door,open','b']);
 const clips=formatClips([{start:2,end:1,id:7},{start:0,end:1.256,id:12.9}]);
 assert.equal(clips,'0-1.26:12 ; 2-2:7');
 assert.equal(parseDirectorActivation(clips).length,2);
});



test('Timeline preview poses the scene at a time and restores it exactly',()=>{
 const {entities}=timelineScene();
 const chase=entities.find(o=>o.id===DIRECTOR),car=entities.find(o=>o.id===CAR);
 const before=JSON.stringify(entities);
 const preview=new TimelinePreview();
 const start=pose(car);
 const r=preview.seek(chase,6,entities);
 assert.equal(r.time,6);
 assert.notDeepEqual(pose(car),start,'the path moved the car');
 assert.ok(hasAnimationEditorPreviews(),'autosave pauses during the preview');
 const shot=parseCameraTrack(chase.playableDirector.cameras).find(c=>6>=c.start&&6<=c.end);
 assert.equal(r.cameraId,shot?shot.id:0);
 const at6=pose(car);preview.seek(chase,2,entities);preview.seek(chase,6,entities);
 assert.deepEqual(pose(car),at6);
 stopAnimationEditorPreviews();
 assert.equal(preview.active,false);
 assert.equal(JSON.stringify(entities),before);
 assert.equal(hasAnimationEditorPreviews(),false);
});

test('Timeline preview clamps to the Director duration and ignores non-Directors',()=>{
 const {entities}=timelineScene();
 const chase=entities.find(o=>o.id===DIRECTOR),preview=new TimelinePreview();
 assert.equal(preview.seek(chase,999,entities).time,chase.playableDirector.duration);
 preview.stop();
 assert.equal(preview.seek({id:1},1,entities),null);
 assert.equal(preview.active,false);
});

test('Timeline window is docked, listed under Window › Sequencing and styled',()=>{
 const ws=readFileSync(new URL('../js/ui/workspace.js',import.meta.url),'utf8');
 assert.match(ws,/timelineDockTab/);assert.match(ws,/timelineDock\.hidden=which!=='timeline'/);
 const menu=readFileSync(new URL('../js/ui/unity-menubar.js',import.meta.url),'utf8');
 assert.match(menu,/sub\('Sequencing',\[\s*proxy\('Timeline','#timelineDockTab'\)/);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/css\/timeline-window\.css/);
 const css=readFileSync(new URL('../css/timeline-window.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/!important/);
 const ui=readFileSync(new URL('../js/ui/timeline-window.js',import.meta.url),'utf8');
 assert.match(ui,/timelinePreview\.stop\(\)/);assert.doesNotMatch(ui,/localStorage/);
});
