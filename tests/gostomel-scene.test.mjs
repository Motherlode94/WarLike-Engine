import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGostomelScene,GOSTOMEL_SECTORS,GOSTOMEL_BOUNDS,GOSTOMEL_TITLE} from '../js/core/gostomel-scene.js';
import {resetCompany,companyMatch as match,tickCompany} from '../js/core/company-runtime.js';
import {companyUnitTypes} from '../js/core/company-units.js';
import {cinematicHints} from '../js/core/cinematic-hints.js';
import {inspectPlayableDirector,parseDirectorSignals} from '../js/core/unity-standard-components.js';
import {parseCameraTrack,inspectSplineAnimate,splineTravelTime} from '../js/core/cinematics.js';
import {gameUiElements,gameUiSignal} from '../js/core/ui-game-overlay.js';
import {uiLayoutTree,validateUiCanvas,defaultUiCanvas,defaultUiRect,defaultUiElement} from '../js/core/ui-canvas-layout.js';
import {uiTextStyle} from '../js/core/ui-layout-components.js';
import {sequenceInstructions} from '../js/core/logic-sequences.js';
import {activeSceneCamera} from '../js/core/scene-camera-3d.js';
import {resolveGameGenre,genreCompatible} from '../js/core/game-genres.js';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('GOSTOMEL is a 3D Company mission: two HQs, five sectors, both forces, unique ids',()=>{
 assert.throws(()=>createGostomelScene('2d'),/projet 3D/);
 const scene=createGostomelScene('3d'),e=scene.entities;
 assert.equal(scene.title,GOSTOMEL_TITLE);assert.equal(scene.genre,'company');
 assert.equal(new Set(e.map(o=>o.id)).size,e.length);assert.equal(scene.nextId,Math.max(...e.map(o=>o.id))+1);
 assert.deepEqual(e.filter(o=>o.companyBase).map(o=>o.team).sort(),[1,2]);
 const controller=e.find(o=>o.company?.enabled);assert.ok(controller&&controller.cameraRig.mode==='orbit');
 assert.deepEqual(controller.company.sectors.map(s=>s.id),['A','B','C','M','F']);assert.deepEqual(controller.company.bounds,{...GOSTOMEL_BOUNDS});
 assert.deepEqual(GOSTOMEL_SECTORS.filter(s=>s.kind==='victory').map(s=>s.owner),[1,0,2],'tower held, hangars to take, radar lost');
 resetCompany(e);assert.equal(match.squads.size,10);
 for(const unit of e.filter(o=>o.companyUnit))assert.ok(Object.hasOwn(companyUnitTypes,unit.companyUnit.role));
 for(const o of e.filter(o=>o.companyUnit||o.companyBase||o.companyCover))assert.ok(o.x>=0&&o.x+o.w<=GOSTOMEL_BOUNDS.maxX&&o.y>=0&&o.y+(o.depth3d??o.h)<=GOSTOMEL_BOUNDS.maxY,o.name+' inside the map');
 assert.ok(scene.selected.length>0&&scene.selected.every(id=>e.find(o=>o.id===id)?.team===1));
 // A second build is independent (no shared objects between scenes).
 const again=createGostomelScene('3d');again.entities[0].name='x';assert.notEqual(createGostomelScene('3d').entities[0].name,'x');
 assert.deepEqual(JSON.parse(JSON.stringify(e)),e,'plain JSON data: saved and reopened unchanged');
});

test('doing nothing loses the hangars: the mission needs orders',()=>{
 const e=createGostomelScene('3d').entities;resetCompany(e);
 for(let t=0;t<90&&match.winner===null;t+=.1)tickCompany(e,.1);
 assert.equal(match.sectors.find(s=>s.id==='B').owner,2);assert.equal(match.sectors.find(s=>s.id==='A').owner,1,'the tower is still held at 90 s');
 assert.equal(match.winner,null);assert.ok(match.points[1]<240&&match.points[2]===240);
});

test('introduction: valid Director, shots on Timeline-only cameras, helicopters landed before hand-over',()=>{
 const e=createGostomelScene('3d').entities;
 for(const o of e)assert.deepEqual(cinematicHints(o,e),[],String(o.name));
 const director=e.find(o=>o.playableDirector),c=director.playableDirector;
 assert.deepEqual(inspectPlayableDirector(c),[]);assert.ok(c.letterbox&&c.lockInput&&c.skippable&&c.fadeIn>0);
 const shots=parseCameraTrack(c.cameras);assert.equal(shots.length,2);
 for(const shot of shots){const camera=e.find(o=>o.id===shot.id);assert.ok(camera.sceneCamera3d&&camera.lookAtConstraint.sourceId>0);assert.equal(camera.sceneCamera3d.enabled,false)}
 assert.equal(activeSceneCamera(e),null,'no camera replaces the tactical view outside the Timeline');
 const shot=e.find(o=>o.id===shots[0].id);shot._timelineShot=true;assert.equal(activeSceneCamera(e),shot);
 const transports=e.filter(o=>o.splineAnimate?.startSignal==='gostomel:start');assert.equal(transports.length,3);
 for(const o of e.filter(o=>o.splineAnimate)){assert.deepEqual(inspectSplineAnimate(o.splineAnimate),[]);assert.equal(o.collision3d,false)}
 for(const o of transports)assert.ok(splineTravelTime(o.splineAnimate)<c.duration,o.name+' lands during the introduction');
 const signals=parseDirectorSignals(c.signals).map(m=>m.signal);
 for(const sequence of director.sequences.filter(s=>s.event==='signal'&&s.signal!=='gostomel:briefing'))assert.ok(signals.includes(sequence.signal),sequence.signal);
 for(const sequence of director.sequences)for(const step of sequence.instructions){assert.ok(sequenceInstructions.includes(step.type),step.type);assert.notEqual(step.type,'message','mission texts go through the Canvas')}
});

test('mission interface is an engine UI Canvas that stays inside the game view at every size',()=>{
 const e=createGostomelScene('3d').entities,canvas=e.find(o=>o.uiCanvas);
 assert.ok(canvas);assert.equal(validateUiCanvas(canvas.uiCanvas).scaleText,true);
 const kinds=e.filter(o=>o.uiElement).map(o=>o.uiElement.kind);
 for(const kind of ['text','panel','button'])assert.ok(kinds.includes(kind),kind);
 for(const o of e.filter(o=>o.uiRect&&!o.uiCanvas)){let parent=o;for(let i=0;i<8&&parent&&!parent.uiCanvas;i++)parent=e.find(x=>x.id===parent.parentId);assert.equal(parent,canvas,o.name+' is a child of the Canvas')}
 for(const [w,h] of [[1920,1080],[1280,720],[730,470],[2560,1080],[390,780]]){
  const items=gameUiElements(e,w,h);assert.equal(items.length,7);
  for(const item of items){const r=item.rect;assert.ok(r.x>=-.5&&r.y>=-.5&&r.x+r.width<=w+.5&&r.y+r.height<=h+.5,e.find(o=>o.id===item.id).name+' inside '+w+'×'+h)}
 }
 assert.deepEqual(e.filter(o=>o.uiElement?.dataBinding==='variable').map(o=>o.uiElement.dataKey),['gostomel_line','gostomel_hint']);
 const director=e.find(o=>o.playableDirector);
 assert.ok(director.sequences.some(s=>s.instructions.some(i=>i.type==='setVariable'&&i.key==='gostomel_line')));
 const button=gameUiElements(e,1920,1080).find(i=>i.element.kind==='button');assert.equal(gameUiSignal(button),'gostomel:briefing');
 assert.ok(director.sequences.some(s=>s.signal==='gostomel:briefing'&&s.once===false));
 // The title card and the objectives are switched by Blueprint « enableObject ».
 const title=e.find(o=>o.name==='UI · Carton de titre'),objectives=e.find(o=>o.name==='UI · Objectifs');
 title.sequenceEnabled=false;objectives.sequenceEnabled=false;
 assert.deepEqual(gameUiElements(e,1920,1080).map(i=>e.find(o=>o.id===i.id).name),['UI · Sous-titres','UI · Messages']);
});

test('UI Canvas: inactive GameObjects draw nothing, text scaling is opt-in',()=>{
 const canvas={id:1,uiCanvas:defaultUiCanvas(),uiRect:defaultUiRect()};
 const panel={id:2,parentId:1,uiRect:defaultUiRect(),uiElement:{...defaultUiElement(),kind:'panel'}};
 const text={id:3,parentId:2,uiRect:defaultUiRect(),uiElement:{...defaultUiElement(),kind:'text',text:'a',fontSize:40}};
 const ids=()=>uiLayoutTree([canvas,panel,text],960,540).map(i=>i.id);
 assert.deepEqual(ids(),[2,3]);
 panel.enabled=false;assert.deepEqual(ids(),[],'Actif unchecked hides the object and its children');delete panel.enabled;
 panel.sequenceEnabled=false;assert.deepEqual(ids(),[]);panel.sequenceEnabled=true;assert.deepEqual(ids(),[2,3]);
 text.sequenceEnabled=false;assert.deepEqual(ids(),[2]);delete text.sequenceEnabled;
 canvas.sequenceEnabled=false;assert.deepEqual(ids(),[]);delete canvas.sequenceEnabled;
 // A canvas saved before the option keeps unscaled text.
 assert.equal(defaultUiCanvas().scaleText,false);assert.equal(validateUiCanvas({renderMode:'overlay'}).scaleText,false);
 assert.ok(uiLayoutTree([canvas,panel,text],960,540).every(i=>i.textScale===1));
 canvas.uiCanvas.scaleText=true;assert.ok(uiLayoutTree([canvas,panel,text],960,540).every(i=>Math.abs(i.textScale-.5)<1e-9));
 assert.equal(uiTextStyle(text.uiElement).fontSize,'40px');
 assert.match(source('js/core/ui-game-overlay.js'),/item\.textScale/);assert.match(source('js/ui/ui-components-inspector.js'),/'uiCanvas','scaleText'/);
});

test('GOSTOMEL opens from the File menu into one reused project and is a registered scene',()=>{
 const menu=source('js/ui/unity-menubar.js'),demo=source('js/ui/gostomel-demo.js'),scene=source('js/core/scene.js');
 assert.match(menu,/Ouvrir GOSTOMEL \(mission tactique\)/);assert.match(menu,/import\('\.\/gostomel-demo\.js'\)/);
 assert.match(demo,/findGostomelProject/);assert.match(demo,/createProject\(GOSTOMEL_TITLE,'3d'\)/);assert.doesNotMatch(demo,/localStorage/);
 assert.match(scene,/gostomel:createGostomelScene/);
 assert.equal(resolveGameGenre('',createGostomelScene('3d').entities),'company');assert.ok(genreCompatible('company','3d'));
 assert.match(source('js/runtime/ui/cinematic-ui.js'),/\.company-hud/);
});
