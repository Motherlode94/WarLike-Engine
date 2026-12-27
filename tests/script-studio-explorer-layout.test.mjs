import test from 'node:test';
import assert from 'node:assert/strict';
import {ScriptDocument,scriptExplorerFolders,scriptExplorerRows,scriptExplorerPreferences,validateExplorerMoves,applyScriptSave} from '../script-editor/core.js';
const doc=(id,name,folder='')=>new ScriptDocument({id,name,folder,source:'// '+id,revision:1});
const sample=()=>[doc('a','Root.wls'),doc('b','Tank.wls','Units/Vehicles'),doc('c','Infantry.wls','Units/Infantry'),doc('d','Hud.wls','UI')];
const labels=rows=>rows.map(r=>r.kind==='folder'?'['+r.folder+']':r.doc.name);

test('legacy flat projects are displayed unchanged, without manufacturing folders or rewriting documents',()=>{
 const docs=[doc('a','Zulu.wls'),doc('b','Alpha.wls')],before=docs.map(d=>d.record());
 assert.deepEqual(labels(scriptExplorerRows(docs)),['[]','Alpha.wls','Zulu.wls']);
 assert.deepEqual(docs.map(d=>d.record()),before);
});
test('empty and nested folders have their ancestors, one heading each and stable tree order',()=>{
 const docs=sample();
 assert.deepEqual(scriptExplorerFolders(docs,['Units/Vehicles','Empty/Child','UI']),['','Empty','Empty/Child','UI','Units','Units/Infantry','Units/Vehicles']);
 const rows=scriptExplorerRows(docs,['Empty/Child']);
 assert.deepEqual(labels(rows),['[]','Root.wls','[Empty]','[Empty/Child]','[UI]','Hud.wls','[Units]','[Units/Infantry]','Infantry.wls','[Units/Vehicles]','Tank.wls']);
 assert.equal(rows.find(r=>r.kind==='folder'&&r.folder==='Units').count,2);
 assert.equal(rows.find(r=>r.kind==='file'&&r.doc.id==='b').depth,3);
});
test('collapsing a parent hides all descendants, never removes scripts',()=>{
 const docs=sample(),before=docs.map(d=>d.record());
 assert.deepEqual(labels(scriptExplorerRows(docs,['Units/Empty'],new Set(['Units']))),['[]','Root.wls','[UI]','Hud.wls','[Units]']);
 assert.deepEqual(labels(scriptExplorerRows(docs,[],new Set(['']))),['[]']);
 assert.deepEqual(docs.map(d=>d.record()),before);
});
test('empty folder preferences persist independently, corrupt and old records degrade safely',()=>{
 const v=scriptExplorerPreferences({version:1,folders:['Units/Infantry','Units/Infantry','../oops',4,'','A/B'],width:999,detailsHeight:0,linkedOpen:true,keysOpen:'yes',hidden:true});
 assert.deepEqual(v,{version:1,folders:['Units/Infantry','A/B'],width:600,detailsHeight:64,linkedOpen:true,keysOpen:false,hidden:true});
 assert.deepEqual(scriptExplorerPreferences(JSON.parse(JSON.stringify(v))),v);
 assert.deepEqual(scriptExplorerPreferences({version:99,folders:['Bad'],width:500}),scriptExplorerPreferences(null));
 assert.equal(scriptExplorerPreferences({version:1,width:NaN}).width,230);
});
test('moving metadata does not change sources, drafts, IDs or revisions and duplicate names are rejected',()=>{
 const a=doc('a','Unit.wls','Player'),b=doc('b','unit.wls','Enemy'),c=doc('c','Other.wls','Player');
 a.edit('// draft');const docs=[a,b,c],before=docs.map(d=>({...d.record(),text:d.text}));
 assert.throws(()=>validateExplorerMoves(docs,[{doc:a,folder:'Enemy'}]),/porte déjà/);
 assert.throws(()=>validateExplorerMoves(docs,[{doc:c,folder:'../invalid'}]),/invalide/);
 assert.deepEqual(docs.map(d=>({...d.record(),text:d.text})),before);
 const paths=validateExplorerMoves(docs,[{doc:a,folder:'Squad/Alpha'},{doc:b,folder:'Squad/Bravo'}]);
 assert.deepEqual([...paths],[['a','Squad/Alpha'],['b','Squad/Bravo']]);
 for(const d of docs)if(paths.has(d.id))d.folder=paths.get(d.id);
 assert.deepEqual(docs.map(d=>[d.id,d.source,d.text,d.revision]),before.map(d=>[d.id,d.source,d.text,d.revision]));
});
test('saved folder metadata round-trips through the existing project script save protocol',()=>{
 const a=doc('a','Unit.wls'),project={scripts:[a.record()]};
 const moved=applyScriptSave(project,{baseRevision:a.revision,script:{...a.record(),folder:'Units/Infantry'}});
 assert.ok(moved.ok);assert.equal(moved.script.folder,'Units/Infantry');assert.equal(moved.script.source,a.source);assert.equal(moved.script.id,a.id);
 const reopened=new ScriptDocument(moved.script);assert.deepEqual(labels(scriptExplorerRows([reopened])),['[]','[Units]','[Units/Infantry]','Unit.wls']);
});
