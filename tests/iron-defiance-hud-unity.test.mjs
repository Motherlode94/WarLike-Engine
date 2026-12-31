// Comportement Unity demande pour Iron Defiance : Canvas Overlay en Play,
// Top Panel ancre en haut, MiniMap bas-gauche, SelectionFrame inactif au
// repos puis visible pendant le glisser, selection strictement dans le
// rectangle, Canvas Scaler au redimensionnement, oeil editeur != Actif.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {uiLayoutTree} from '../js/core/ui-canvas-layout.js';

const load=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const scenes={
 cendre01:load('../examples/iron-defiance/cendre-01/warlike-scene.json'),
 cendre02:load('../examples/iron-defiance/cendre-02/warlike-scene.json'),
};
const byName=(scene,name)=>scene.entities.find(e=>e.name===name);
const item=(scene,name,width=1920,height=1080,options={})=>{
 const entity=byName(scene,name);
 return uiLayoutTree(scene.entities,width,height,options).find(i=>i.id===entity.id)?.rect;
};
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;

test('CENDRE_01/02 : overlay Play, top panel, minimap bas-gauche sans chevauchement',()=>{
 for(const [width,height] of [[1920,1080],[1366,768],[2560,1080],[1024,768]]){
  const top=item(scenes.cendre01,'Barre du haut',width,height);
  assert.ok(Math.abs(top.x)<1&&Math.abs(top.y)<1&&Math.abs(top.width-width)<1,
   `CENDRE_01 top panel ${width}x${height}`);
  const map=item(scenes.cendre01,'Mini-carte',width,height);
  const squad=item(scenes.cendre01,'HUD Escouade',width,height);
  assert.ok(map.x<width/3&&map.y+map.height>height*2/3,`CENDRE_01 minimap bas-gauche ${width}x${height}`);
  assert.ok(!overlaps(map,squad),`CENDRE_01 minimap/escouade ${width}x${height}`);
  const objective=item(scenes.cendre01,'HUD Objectif',width,height);
  assert.ok(!overlaps(top,objective),`CENDRE_01 objectif sous top panel ${width}x${height}`);

  const top2=item(scenes.cendre02,'HUD Top Panel',width,height);
  assert.ok(Math.abs(top2.x)<1&&Math.abs(top2.y)<1&&Math.abs(top2.width-width)<1,
   `CENDRE_02 top panel ${width}x${height}`);
  const map2=item(scenes.cendre02,'HUD Mini-carte',width,height);
  const squad2=item(scenes.cendre02,'HUD Escouade',width,height);
  const command2=item(scenes.cendre02,'HUD Commandement',width,height);
  assert.ok(map2.x<width/3&&map2.y+map2.height>height*2/3,`CENDRE_02 minimap bas-gauche ${width}x${height}`);
  assert.ok(!overlaps(map2,squad2),`CENDRE_02 minimap/escouade ${width}x${height}`);
  assert.ok(!overlaps(map2,command2),`CENDRE_02 minimap/commandement ${width}x${height}`);
 }
});

test('SelectionFrame : sous Canvas Overlay, inactif au repos, visible seulement active pendant drag',()=>{
 for(const [key,canvasName] of [['cendre01','HUD Tactique'],['cendre02','HUD Tactique']]){
  const scene=scenes[key],frame=byName(scene,'Cadre de selection'),canvas=byName(scene,canvasName);
  assert.equal(frame.parentId,canvas.id,key+' cadre sous le Canvas');
  assert.equal(canvas.uiCanvas.renderMode,'overlay');
  assert.equal(frame.enabled,false,key+' inactif au repos');
  assert.equal(frame.uiElement.interactable,false);
  assert.equal(scene.entities.at(-1).id,frame.id,key+' dernier frere = au-dessus des panneaux');
  assert.ok(!item(scene,'Cadre de selection'),key+' absent du layout au repos');
  const object=scene.scene.objects.find(o=>o.id==='entity-'+frame.id);
  assert.equal(object.parentId,'entity-'+canvas.id);
  assert.equal(object.active,false,key+' copie scene.objects inactive');
  const clone=structuredClone(scene.entities);
  const shown=clone.find(e=>e.id===frame.id);
  delete shown.enabled;shown.uiRect={...shown.uiRect,anchoredPosition:[120,90],sizeDelta:[420,260]};
  const rect=uiLayoutTree(clone,1920,1080).find(i=>i.id===frame.id)?.rect;
  assert.ok(rect&&rect.width>0&&rect.height>0,key+' visible une fois active par le drag');
 }
});

test('oeil Hierarchy editeur seulement, Actif jeu : CENDRE_01 HUD visible avant Play',()=>{
 const scene=scenes.cendre01,ui=byName(scene,'UI');
 assert.notEqual(ui.editorHidden,true,'UI ne doit pas masquer tout le HUD dans l editeur');
 assert.ok(item(scene,'Barre du haut',1920,1080,{editor:true}),'HUD visible avant Play');
 const clone=structuredClone(scene.entities);
 clone.find(e=>e.name==='UI').editorHidden=true;
 const frameId=byName(scene,'Barre du haut').id;
 assert.ok(!uiLayoutTree(clone,1920,1080,{editor:true}).some(i=>i.id===frameId),'oeil masque en editeur');
 assert.ok(uiLayoutTree(clone,1920,1080).some(i=>i.id===frameId),'oeil ignore en Play');
});

test('RTSUnitSelection reutilisable : source repo = embarquee, rectangle strict, scaler Inspector',()=>{
 const repo=readFileSync(new URL('../examples/gameplay/3d/rts/RTSUnitSelection.wls',import.meta.url),'utf8');
 for(const scene of Object.values(scenes)){
  const embedded=scene.workspaces['3d'].game.scripts.find(s=>s.name==='RTSUnitSelection.wls');
  assert.equal(embedded.source,repo,'source embarquee synchronisee');
 }
 assert.match(repo,/p\.z > 0f && p\.x >= left && p\.x <= right && p\.y >= bottom && p\.y <= top/);
 assert.match(repo,/inside && orders\.CanReceiveOrders\(\)/);
 assert.match(repo,/canvasReferenceWidth = 1920f/);
 assert.match(repo,/canvasMatchWidthOrHeight = 0\.5f/);
 assert.match(repo,/void OnDisable\(\)[\s\S]*HideFrame\(\)/);
 assert.match(repo,/Screen\.width != startScreenWidth/);
});
