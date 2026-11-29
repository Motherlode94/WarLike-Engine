// Journal of discoveries (locked notes with hints) and web links offered by Blueprints.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {safeWebLink,offerLink,linkOffers,tickLinkOffers,resetLinkOffers} from '../js/core/link-offers.js';
import {sequenceInstructions,sequenceEntries} from '../js/core/logic-sequences.js';
import {inspectBlueprintGame} from '../js/core/blueprint-validation.js';
import {createWarlikeOneScene,DISCOVERIES,DISTRICTS} from '../js/core/warlike-one-scene.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('only plain https links are offered, and the player sees the host',()=>{
 assert.deepEqual(safeWebLink('https://warlike-engine.pages.dev/'),{url:'https://warlike-engine.pages.dev/',host:'warlike-engine.pages.dev'});
 for(const bad of ['http://example.com','javascript:alert(1)','data:text/html,x','https://user:pass@example.com','https://localhost','ftp://example.com','','   ',null,'https://'+'a'.repeat(400)+'.com','//example.com'])assert.equal(safeWebLink(bad),null,String(bad).slice(0,30));
 resetLinkOffers();assert.equal(offerLink('javascript:alert(1)'),null);assert.equal(linkOffers.length,0);
 offerLink('https://a.example.com',{label:'A'});offerLink('https://b.example.com',{label:'B',ttl:2});
 assert.deepEqual(linkOffers.map(o=>[o.host,o.label]),[['b.example.com','B']],'one offer at a time');
 tickLinkOffers(1);assert.equal(linkOffers.length,1);tickLinkOffers(1.5);assert.equal(linkOffers.length,0,'the offer expires');
});

test('openLink is a declared Blueprint instruction that never opens a page by itself',()=>{
 assert.ok(sequenceInstructions.includes('openLink'));
 const core=read('js/core/logic-sequences.js'),ui=read('js/runtime/ui/link-offer-ui.js');
 assert.doesNotMatch(core,/window\.open|location\.href\s*=/,'the simulation only records an offer');
 assert.match(ui,/window\.open\(offer\.url,'_blank','noopener,noreferrer'\)/);
 assert.equal(ui.match(/window\.open/g).length,1);assert.match(ui,/addEventListener\('click'/);
 for(const file of ['js/runtime/bootstrap.js','js/editor.js'])assert.match(read(file),/initLinkOfferUi\(\)/);
 assert.match(read('js/core/blueprint-catalog.js'),/openLink:'Proposer un lien web/);
});

test('journal lists found notes and shows a hint for the others; old notes are unchanged',()=>{
 const ui=read('js/runtime/ui/adventure-ui.js');
 assert.match(ui,/locked=allNotes\.filter\(note=>!globals\[note\.key\]&&typeof note\.hint==='string'/);
 assert.match(ui,/notes=allNotes\.filter\(note=>globals\[note\.key\]\)/,'a note without hint still appears only once found');
 assert.match(ui,/'Indices et notes'/,'projects without hints keep the original heading');
});

test('WARLIKE ONE: 12 discoveries in the journal, each one reachable in the scene',()=>{
 const scene=createWarlikeOneScene('3d').entities,player=scene.find(o=>o.playable3d);
 assert.equal(DISCOVERIES.length,12);assert.equal(player.adventure.notes.length,12);
 for(const note of player.adventure.notes)assert.ok(note.key.startsWith('oneD_')&&note.title&&note.text&&note.hint,note.key);
 const set=new Set(scene.flatMap(o=>sequenceEntries(o)).flatMap(e=>e.sequence.instructions||[]).filter(i=>i.type==='setVariable'&&String(i.key).startsWith('oneD_')).map(i=>i.key));
 for(const note of player.adventure.notes)assert.ok(set.has(note.key),'no object sets '+note.key);
 assert.equal(set.size,12);
});

test('WARLIKE ONE: each district door offers its own site, and the scene still validates',()=>{
 const scene=createWarlikeOneScene('3d').entities,doors=scene.filter(o=>(o.tags||[]).includes('warlike-one-entrance'));
 assert.equal(doors.length,6);
 for(const door of doors){
  const link=door.sequence.instructions.find(i=>i.type==='openLink'),district=DISTRICTS.find(d=>door.name.endsWith(d.name));
  assert.equal(link.value,district.site);assert.ok(safeWebLink(link.value),link.value);assert.equal(door.sequence.once,false,'the door can be used again');
 }
 assert.deepEqual(inspectBlueprintGame(scene,{requirePlayer:false}).filter(i=>i.severity==='error'),[]);
});
