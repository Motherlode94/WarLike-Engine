import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadCommunityPacks,installCommunityPack,uninstallCommunityPack,setCommunityPackEnabled,satisfiesCommunityRange,installedCommunityPacks,activeCommunityPacks,validateCommunityPack,communityRecipes} from '../js/core/community-plugins.js';
import {initPluginComponents} from '../js/core/plugin-components.js';
import {componentChoices} from '../js/core/component-definitions.js';
const read=name=>JSON.parse(readFileSync(new URL('./fixtures/community/'+name,import.meta.url),'utf8'));
const notes=read('editor-notes.json'),review=read('notes-review.json'),field=read('field-tools.json');
const store=()=>{const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,String(value))}};

test('PLUG.02: version ranges (exact, ^, ~, >=)',()=>{
 for(const [v,r,ok] of [['1.2.3','1.2.3',true],['1.2.4','1.2.3',false],['1.9.0','^1.2.3',true],['2.0.0','^1.2.3',false],['1.2.0','^1.2.3',false],
  ['0.3.9','^0.3.1',true],['0.4.0','^0.3.1',false],['1.2.9','~1.2.3',true],['1.3.0','~1.2.3',false],['3.0.0','>=1.2.3',true],['1.2.2','>=1.2.3',false],['1.2.3','latest',false]])
  assert.equal(satisfiesCommunityRange(v,r),ok,v+' '+r);
 assert.throws(()=>validateCommunityPack({...review,dependencies:{'editor-notes':'*'}}),/Version de dépendance/);
 assert.throws(()=>validateCommunityPack({...review,dependencies:{'notes-review':'1.0.0'}}),/Dépendance invalide/);
 assert.throws(()=>validateCommunityPack({...field,dependencies:{'editor-notes':'1.0.0'}}),/API 1.1/);
});

test('PLUG.02: dependencies, enable / disable, uninstall order, upgrade, persistence',()=>{
 const storage=store();loadCommunityPacks(storage);initPluginComponents();
 assert.throws(()=>installCommunityPack(review,storage),/Dépendances manquantes : editor-notes \^1\.0\.0 \(absent\)/);
 installCommunityPack(notes,storage);installCommunityPack(review,storage);installCommunityPack(field,storage);
 assert.ok(componentChoices('3d').some(d=>d.id==='reviewStamp'));
 assert.throws(()=>setCommunityPackEnabled('editor-notes',false,storage),/Utilisé par Notes Review/);
 assert.throws(()=>uninstallCommunityPack('editor-notes',storage),/Utilisé par Notes Review/);
 // Disabled: components and recipes leave, the pack stays installed.
 setCommunityPackEnabled('notes-review',false,storage);
 assert.equal(componentChoices('3d').some(d=>d.id==='reviewStamp'),false);
 assert.deepEqual(activeCommunityPacks().map(p=>p.id).sort(),['editor-notes','field-tools']);
 assert.equal(installedCommunityPacks().find(p=>p.id==='notes-review').enabled,false);
 setCommunityPackEnabled('field-tools',false,storage);assert.equal(communityRecipes().length,0);setCommunityPackEnabled('field-tools',true,storage);assert.equal(communityRecipes().length,2);
 setCommunityPackEnabled('editor-notes',false,storage);
 assert.throws(()=>setCommunityPackEnabled('notes-review',true,storage),/editor-notes \^1\.0\.0 \(désactivé\)/);
 setCommunityPackEnabled('editor-notes',true,storage);setCommunityPackEnabled('notes-review',true,storage);
 assert.ok(componentChoices('3d').some(d=>d.id==='reviewStamp'));
 // An update that breaks a dependent's range is refused; one inside it is accepted.
 assert.throws(()=>installCommunityPack({...notes,version:'2.0.0'},storage),/Notes Review demande editor-notes \^1\.0\.0/);
 installCommunityPack({...notes,version:'1.4.0'},storage);
 // Reload: the state comes back.
 setCommunityPackEnabled('notes-review',false,storage);
 loadCommunityPacks(storage);
 assert.equal(installedCommunityPacks().find(p=>p.id==='notes-review').enabled,false);
 assert.equal(componentChoices('3d').some(d=>d.id==='reviewStamp'),false);
 // Uninstall in order.
 uninstallCommunityPack('notes-review',storage);uninstallCommunityPack('editor-notes',storage);uninstallCommunityPack('field-tools',storage);
 assert.deepEqual(installedCommunityPacks(),[]);
});
