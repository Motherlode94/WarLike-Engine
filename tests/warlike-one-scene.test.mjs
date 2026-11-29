import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWarlikeOneScene,DISTRICTS,PERSONAS} from '../js/core/warlike-one-scene.js';
import {validEntities} from '../js/core/game-project.js';
import {get3dAsset} from '../js/assets/catalog-3d.js';

const make=()=>createWarlikeOneScene('3d');
const all=s=>s.entities.flatMap(e=>[e.sequence,...(e.sequences||[])].filter(Boolean));

test('WARLIKE ONE is a native editable 3D scene with valid, uniquely numbered entities',()=>{
 const s=make();
 assert.ok(validEntities(s.entities));
 assert.deepEqual(s.entities.map(e=>e.id),Array.from({length:s.entities.length},(_,i)=>i+1));
 assert.ok(s.entities.every(e=>e.type==='mesh3d'&&get3dAsset(e.assetId)),'every object uses a catalog asset');
 assert.ok(s.entities.filter(e=>e.model3dId).every(e=>get3dAsset(e.model3dId)),'every GLB model exists in the catalog');
 // Mêmes règles que importScene : couleur hexadécimale, taille positive, nom court.
 for(const e of s.entities){assert.match(e.color,/^#[0-9a-f]{6}$/i,e.name);assert.ok(e.w>0&&e.h>0&&e.depth3d>0,e.name);assert.ok(e.name.length<=100)}
 const player=s.entities.filter(e=>e.playable3d);assert.equal(player.length,1);
 assert.equal(player[0].cameraRig.mode,'thirdPerson');assert.ok(player[0].weaponSystem&&player[0].adventure.combatEnabled);
});

test('same layout and objects as WARLIKE ONE: six districts, seventeen characters, store models',()=>{
 const s=make(),names=s.entities.map(e=>e.name);
 for(const d of DISTRICTS){assert.ok(names.includes(d.name),d.name);assert.ok(names.includes('Entrée · '+d.name))}
 for(const [name] of PERSONAS)assert.ok(names.includes(name),name);
 assert.ok(names.includes('Monsieur Carlin'));
 const used=new Set(s.entities.map(e=>e.assetId));
 for(const id of ['quaternius-cyberpunkgamekit-enemy-flying-gun','quaternius-cyberpunkgamekit-enemy-2legs','quaternius-cyberpunkgamekit-enemy-large-gun','quaternius-cyberpunkgamekit-pickup-health','quaternius-cyberpunkgamekit-door','quaternius-cyberpunkgamekit-lootbox','free-blaster-kit-blaster-b','free-blaster-kit-target-large','quaternius-cyberpunkgamekit-collectible-gear'])assert.ok(used.has(id),id);
});

test('training steps are chained: each gate opens only after its objective',()=>{
 const s=make(),seqs=all(s),emitted=new Set(seqs.flatMap(q=>[...(q.instructions||[]),...(q.branches||[]).flatMap(b=>b.instructions)]).filter(i=>i.type==='emitSignal').map(i=>i.value));
 // Components emit signals too: traffic honks through Spline Animate's Yield Signal.
 for(const o of s.entities)for(const key of ['yieldSignal','completeSignal'])if(o.splineAnimate?.[key])emitted.add(o.splineAnimate[key]);
 const listened=new Set(seqs.filter(q=>q.event==='signal').map(q=>q.signal));
 for(const sig of listened)assert.ok(emitted.has(sig),'signal never emitted: '+sig);
 for(const g of ['one:gate1','one:gate2','one:gate3','one:gate4','one:portal'])assert.ok(listened.has(g)&&emitted.has(g),g);
 assert.equal(s.entities.filter(e=>e.tags?.includes('warlike-one-target')).length,3);
 const enemies=s.entities.filter(e=>e.tags?.includes('warlike-one-enemy'));
 assert.equal(enemies.length,4);assert.ok(enemies.every(e=>e.team===2&&e.stats.health>0&&e.ai.enabled===false));
 const portal=s.entities.find(e=>e.name==='Portail · vers le hub');
 assert.deepEqual(portal.sequence.conditions,[{type:'variable',key:'oneBoss',operator:'==',value:1}]);
 const tp=portal.sequence.instructions.find(i=>i.type==='setPosition');assert.equal(tp.targetRole,'player');
 const hub=s.entities.find(e=>e.name==='Sol · hub');assert.ok(tp.x>hub.x&&tp.x<hub.x+hub.w&&tp.y>hub.y&&tp.y<hub.y+hub.depth3d,'portal lands inside the hub');
 assert.equal(s.entities.find(e=>e.playable3d).adventure.demo.steps.length,7);
});

test('hub discoveries and district entrances are interactive',()=>{
 const s=make();
 assert.equal(s.entities.filter(e=>e.tags?.includes('warlike-one-fragment')).length,5);
 assert.ok(s.entities.filter(e=>e.tags?.includes('warlike-one-entrance')).every(e=>e.adventureInteractable&&e.sequence.event==='interact'));
 assert.ok(s.entities.find(e=>e.name==='Fontaine').sequences.length>=3);
});

test('scene is registered for saved projects and shipped as an importable JSON',()=>{
 assert.match(readFileSync(new URL('../js/core/scene.js',import.meta.url),'utf8'),/warlikeone:createWarlikeOneScene/);
 const json=JSON.parse(readFileSync(new URL('../examples/warlike-one/warlike-one.scene.json',import.meta.url),'utf8'));
 assert.equal(json.version,5);assert.deepEqual(json.entities,make().entities);
 assert.throws(()=>createWarlikeOneScene('2d'),/projet 3D/);
});
