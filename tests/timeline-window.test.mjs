import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directorTracks,formatSignals,formatClips,TimelinePreview,PREVIEW_FIELDS} from '../js/core/timeline-preview.js';
import {parseDirectorSignals,parseDirectorActivation} from '../js/core/unity-standard-components.js';
import {parseCameraTrack} from '../js/core/cinematics.js';
import {hasAnimationEditorPreviews,stopAnimationEditorPreviews} from '../js/core/animation-clips.js';
import {createWarlikeOneTrailerScene,WARLIKE_ONE_IDS as I} from '../js/core/warlike-one-trailer.js';

const pose=o=>Object.fromEntries(PREVIEW_FIELDS.map(f=>[f,o[f]]));

test('Timeline reads a Director into signal, Cinemachine, activation and path tracks',()=>{
 const {entities}=createWarlikeOneTrailerScene();
 const chase=entities.find(o=>o.id===I.directorChase);
 const tracks=directorTracks(chase,entities);
 assert.equal(tracks.duration,chase.playableDirector.duration);
 assert.ok(tracks.signals.some(s=>s.signal==='chase:start'));
 assert.deepEqual(tracks.cameras.map(c=>c.id),parseCameraTrack(chase.playableDirector.cameras).map(c=>c.id));
 assert.ok(tracks.cameras.every(c=>c.name&&!c.name.startsWith('#')));
 const pursuer=tracks.splines.find(s=>s.id===I.pursuerA);
 assert.ok(pursuer,'pursuer path bound to chase:start');
 assert.equal(pursuer.start,tracks.signals.find(s=>s.signal==='chase:start').time);
 assert.ok(pursuer.end>pursuer.start);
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
 const {entities}=createWarlikeOneTrailerScene();
 const chase=entities.find(o=>o.id===I.directorChase),pursuer=entities.find(o=>o.id===I.pursuerA);
 const before=JSON.stringify(entities);
 const preview=new TimelinePreview();
 const start=pose(pursuer);
 const r=preview.seek(chase,6,entities);
 assert.equal(r.time,6);
 assert.notDeepEqual(pose(pursuer),start,'the path moved the pursuer');
 assert.ok(hasAnimationEditorPreviews(),'autosave pauses during the preview');
 const shot=parseCameraTrack(chase.playableDirector.cameras).find(c=>6>=c.start&&6<=c.end);
 assert.equal(r.cameraId,shot?shot.id:0);
 // Scrubbing back and forth is deterministic.
 const at6=pose(pursuer);preview.seek(chase,2,entities);preview.seek(chase,6,entities);
 assert.deepEqual(pose(pursuer),at6);
 // The shared stop path (Play, Save, scene change) restores the authored scene.
 stopAnimationEditorPreviews();
 assert.equal(preview.active,false);
 assert.equal(JSON.stringify(entities),before);
 assert.equal(hasAnimationEditorPreviews(),false);
});

test('Timeline preview clamps to the Director duration and ignores non-Directors',()=>{
 const {entities}=createWarlikeOneTrailerScene();
 const chase=entities.find(o=>o.id===I.directorChase),preview=new TimelinePreview();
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
