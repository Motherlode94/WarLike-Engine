// Script Studio — file management of the explorer: selection, rename, duplicate, deleting several scripts,
// and what the editor does with scripts the project no longer has.
import test from 'node:test';
import assert from 'node:assert/strict';
import {selectionAfterClick,renamedScript,duplicateScriptName,applyScriptDeleteMany,reconcileWithProject,applyScriptDelete} from '../script-editor/core.js';

const order=['a','b','c','d','e'];
const click=(state,id,keys={})=>selectionAfterClick({order,...state,id,...keys});
test('selection: click, Ctrl+click, Shift+click and Ctrl+Shift+click behave as in a file explorer',()=>{
 let s=click({selected:[],anchor:null},'b');assert.deepEqual(s,{selected:['b'],anchor:'b'});
 s=click(s,'d',{ctrl:true});assert.deepEqual(s,{selected:['b','d'],anchor:'d'});
 s=click(s,'b',{ctrl:true});assert.deepEqual(s,{selected:['d'],anchor:'b'},'Ctrl+click on a selected file removes it');
 s=click({selected:['b'],anchor:'b'},'e',{shift:true});assert.deepEqual(s,{selected:['b','c','d','e'],anchor:'b'});
 s=click(s,'a',{shift:true});assert.deepEqual(s,{selected:['a','b'],anchor:'b'},'the range turns around the anchor');
 s=click({selected:['a'],anchor:'a'},'c',{ctrl:true});s=click(s,'e',{ctrl:true,shift:true});assert.deepEqual(s,{selected:['a','c','d','e'],anchor:'c'},'Ctrl+Shift adds the range');
 s=click({selected:['a','c'],anchor:'c'},'d');assert.deepEqual(s,{selected:['d'],anchor:'d'},'a plain click selects one file');
 assert.deepEqual(click({selected:[],anchor:null},'c',{shift:true}),{selected:['c'],anchor:'c'},'Shift without an anchor starts at the file');
 assert.deepEqual(click({selected:['zz','a'],anchor:'zz'},'c',{shift:true}),{selected:['c'],anchor:'c'},'a deleted anchor is ignored');
 assert.deepEqual(click({selected:['a','zz'],anchor:'a'},'nope'),{selected:['a'],anchor:'a'},'an unknown file changes nothing');
});
test('rename: extension kept when omitted, invalid names refused',()=>{
 assert.equal(renamedScript('Player.wls','Hero'),'Hero.wls');
 assert.equal(renamedScript('Player.wls','  Hero.cs '),'Hero.cs','a typed extension changes the language');
 assert.equal(renamedScript('notes','todo'),'todo');
 for(const bad of ['','   ','a/b','a\\b','x'.repeat(101),null])assert.throws(()=>renamedScript('Player.wls',bad),/invalide/);
});
test('duplicate: a free name, counted, without case clashes',()=>{
 assert.equal(duplicateScriptName('Player.wls',['Player.wls']),'Player copie.wls');
 assert.equal(duplicateScriptName('Player.wls',['Player.wls','player COPIE.wls']),'Player copie 2.wls');
 assert.equal(duplicateScriptName('Player copie 2.wls',['Player.wls','Player copie.wls','Player copie 2.wls']),'Player copie 3.wls','a copy of a copy keeps counting');
 assert.equal(duplicateScriptName('README',[]),'README copie');
 assert.ok(duplicateScriptName('x'.repeat(96)+'.wls',[]).length<=100);
});
const project=()=>({scripts:[{id:'a',name:'A.wls',revision:1},{id:'b',name:'B.wls',revision:2},{id:'c',name:'C.wls',revision:1}],scenes:[{entities:[{id:9,scripts:['b','c'],warScripts:[{scriptId:'b'},{scriptId:'c'}]}]}]});
test('delete several: all or nothing, objects of every scene cleaned',()=>{
 const p=project(),entities=[{id:1,scripts:['a','b'],warScripts:[{scriptId:'a'},{scriptId:'b'}],webScripts:[{scriptId:'b'}],csharpScript:{scriptId:'c'}}];
 assert.deepEqual(applyScriptDeleteMany(p,[{id:'a',revision:1},{id:'c',revision:1}],entities),{ok:true,deletedIds:['a','c']});
 assert.deepEqual(p.scripts.map(s=>s.id),['b']);
 assert.deepEqual(entities[0],{id:1,scripts:['b'],warScripts:[{scriptId:'b'}],webScripts:[{scriptId:'b'}]});
 assert.deepEqual(p.scenes[0].entities[0],{id:9,scripts:['b'],warScripts:[{scriptId:'b'}]});
 const q=project(),before=JSON.stringify(q);
 assert.equal(applyScriptDeleteMany(q,[{id:'a',revision:1},{id:'b',revision:1}]).changedId,'b');assert.equal(JSON.stringify(q),before,'a changed script cancels the whole deletion');
 assert.equal(applyScriptDeleteMany(q,[{id:'a'},{id:'zz'}]).missingId,'zz');assert.equal(JSON.stringify(q),before);
 for(const bad of [[],null,[{id:'a'},{id:'a'}],[{id:''}],[{}]])assert.equal(applyScriptDeleteMany(q,bad).ok,false);
 assert.equal(JSON.stringify(q),before);
 assert.deepEqual(applyScriptDeleteMany(q,[{id:'b'}]),{ok:true,deletedIds:['b']},'without a revision the script is deleted as it is');
 assert.deepEqual(applyScriptDelete(project(),'a',[],1),{ok:true,deletedId:'a'},'deleting one script is unchanged');
});
test('scripts the project no longer has: removed, or kept as a new file when they hold unsaved changes',()=>{
 const local=[{id:'a',revision:2,dirty:false},{id:'b',revision:1,dirty:true},{id:'new',revision:0,dirty:true},{id:'draft',revision:0,dirty:false},{id:'kept',revision:3,dirty:true}];
 assert.deepEqual(reconcileWithProject(local,[{id:'kept'}]),{remove:['a'],orphan:['b']});
 assert.deepEqual(reconcileWithProject(local,[{id:'a'},{id:'b'},{id:'kept'}]),{remove:[],orphan:[]});
 assert.deepEqual(reconcileWithProject([],null),{remove:[],orphan:[]});
});
import {searchScripts} from '../script-editor/core.js';
test('search in every script: lines, columns, previews, case and limit',()=>{
 const docs=[{id:'a',name:'Player.wls',text:'void Start(){\n  speed = 4; // Speed of the player\n}\n'},{id:'b',name:'Hud.wls',folder:'UI',text:'int speed;\nint Speed;'}];
 const r=searchScripts(docs,'speed');
 assert.deepEqual(r.results.map(x=>[x.id,x.line,x.column]),[['a',2,3],['a',2,17],['b',1,5],['b',2,5]]);assert.deepEqual([r.files,r.truncated],[2,false]);
 assert.equal(r.results[0].preview.slice(r.results[0].at,r.results[0].at+r.results[0].length),'speed');assert.equal(r.results[2].folder,'UI');
 assert.deepEqual(searchScripts(docs,'Speed',{caseSensitive:true}).results.map(x=>[x.id,x.line]),[['a',2],['b',2]]);
 const long=searchScripts([{id:'l',name:'L.wls',text:'x'.repeat(80)+'needle'+'y'.repeat(200)}],'needle').results[0];
 assert.equal(long.column,81);assert.ok(long.preview.startsWith('…')&&long.preview.length<110);assert.equal(long.preview.slice(long.at,long.at+6),'needle');
 const many=searchScripts([{id:'m',name:'M.wls',text:'aa\n'.repeat(400)}],'a',{limit:50});assert.deepEqual([many.results.length,many.truncated],[50,true]);
 assert.deepEqual(searchScripts(docs,''),{results:[],files:0,truncated:false});assert.equal(searchScripts(docs,'zzz').results.length,0);
 assert.equal(searchScripts([{id:'o',name:'O',text:'aaaa'}],'aa').results.length,2,'matches do not overlap');
});

test('open by name: prefix, then name, then path, then letters in order; a move to the root is saved', async()=>{
 const {quickOpenMatches,applyScriptSave}=await import('../script-editor/core.js');
 const docs=[{id:'1',name:'PlayerController.wls',folder:'Client'},{id:'2',name:'Camera.wls',folder:'Client/Player'},{id:'3',name:'EnemyPlayer.wls'},{id:'4',name:'Hud.wls',folder:'UI'}];
 assert.deepEqual(quickOpenMatches(docs,'play').map(d=>d.id),['1','3','2']);
 assert.deepEqual(quickOpenMatches(docs,'PCtrl').map(d=>d.name),['PlayerController.wls']);
 assert.deepEqual(quickOpenMatches(docs,'ui/').map(d=>d.id),['4']);
 assert.equal(quickOpenMatches(docs,'').length,4);assert.equal(quickOpenMatches(docs,'zzz').length,0);assert.equal(quickOpenMatches(docs,'',2).length,2);
 // The engine keeps the folder when a save names none (older editors); an empty folder moves the script to the root.
 const project={scripts:[{id:'s',name:'S.wls',language:'warscript',source:'// s\n',folder:'Client',revision:1}]},script=project.scripts[0];
 const kept=applyScriptSave(project,{baseRevision:1,script:{id:'s',name:'S.wls',source:'// s2\n'}});assert.equal(kept.ok,true);assert.equal(project.scripts[0].folder,'Client');
 const moved=applyScriptSave(project,{baseRevision:project.scripts[0].revision,script:{id:'s',name:'S.wls',source:'// s2\n',folder:''}});assert.equal(moved.ok,true);assert.equal('folder' in project.scripts[0],false);
});
