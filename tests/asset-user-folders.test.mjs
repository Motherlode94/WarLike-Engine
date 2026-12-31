import test from 'node:test';
import assert from 'node:assert/strict';
import {createFolder,renameFolder,deleteFolder,moveFolder,fileAsset,sanitizeAssetFolders,emptyAssetFolders,assetInUserFolder,folderCounts,folderTree,folderPath,cleanFolderName,maxFolderDepth} from '../js/core/asset-user-folders.js';
const make=(...names)=>{let m=emptyAssetFolders(),ids=[];for(const n of names){const r=createFolder(m,n);assert.ok(r.ok);m=r.model;ids.push(r.id)}return {m,ids}};
test('create trims names, rejects empty and duplicates per level',()=>{
 const {m,ids}=make('  Armes  ');assert.equal(m.folders[0].name,'Armes');
 assert.equal(createFolder(m,'   ').ok,false);assert.equal(createFolder(m,'armes').ok,false);
 const sub=createFolder(m,'Armes',ids[0]);assert.ok(sub.ok,'same name allowed under another parent');
 assert.equal(createFolder(m,'x',ghost()).ok,false);
});
const ghost=()=>'nope';
test('names are cleaned of path and markup characters',()=>{assert.equal(cleanFolderName('a/b<c>\\d'),'a b c d');assert.equal(cleanFolderName('x'.repeat(100)).length,48)});
test('operations never mutate their input',()=>{
 const {m,ids}=make('A','B');const before=JSON.stringify(m);
 renameFolder(m,ids[0],'C');moveFolder(m,ids[0],ids[1]);fileAsset(m,'rock',ids[0]);deleteFolder(m,ids[0]);
 assert.equal(JSON.stringify(m),before);
});
test('rename keeps uniqueness',()=>{const {m,ids}=make('A','B');assert.equal(renameFolder(m,ids[0],'b').ok,false);assert.equal(renameFolder(m,ids[0],'A').ok,true);assert.equal(renameFolder(m,'zz','A').ok,false)});
test('move refuses cycles, duplicates and excess depth',()=>{
 let {m,ids}=make('A');const b=createFolder(m,'B',ids[0]);m=b.model;
 assert.equal(moveFolder(m,ids[0],b.id).ok,false);assert.equal(moveFolder(m,ids[0],ids[0]).ok,false);
 assert.equal(moveFolder(m,b.id,null).ok,true);
 let chain=emptyAssetFolders(),parent=null;for(let i=0;i<maxFolderDepth;i++){const r=createFolder(chain,'n'+i,parent);chain=r.model;parent=r.id}
 assert.equal(createFolder(chain,'too deep',parent).ok,false);
});
test('files an asset in one folder, can move and release it, counts include sub-folders',()=>{
 let {m,ids}=make('A');const sub=createFolder(m,'S',ids[0]);m=sub.model;
 m=fileAsset(m,'rock',sub.id).model;m=fileAsset(m,'tree',ids[0]).model;
 assert.ok(assetInUserFolder(m,'rock',ids[0]));assert.ok(assetInUserFolder(m,'rock',sub.id));assert.ok(!assetInUserFolder(m,'tree',sub.id));
 assert.deepEqual(folderCounts(m,['rock','tree','x']),{[ids[0]]:2,[sub.id]:1});
 m=fileAsset(m,'rock',null).model;assert.ok(!('rock' in m.items));
 assert.equal(fileAsset(m,'rock','missing').ok,false);assert.equal(fileAsset(m,'__proto__',ids[0]).ok,false);
});
test('delete removes sub-folders and releases assets without touching others',()=>{
 let {m,ids}=make('A','B');const sub=createFolder(m,'S',ids[0]);m=sub.model;
 m=fileAsset(fileAsset(m,'r',sub.id).model,'t',ids[1]).model;
 const r=deleteFolder(m,ids[0]);assert.deepEqual([r.removed,r.released],[2,1]);assert.deepEqual(r.model.items,{t:ids[1]});assert.equal(r.model.folders.length,1);
 assert.equal(deleteFolder(m,'zz').ok,false);
});
test('sanitize tolerates old, hostile and cyclic data',()=>{
 assert.deepEqual(sanitizeAssetFolders(undefined),emptyAssetFolders());assert.deepEqual(sanitizeAssetFolders('x'),emptyAssetFolders());assert.deepEqual(sanitizeAssetFolders({folders:5}),emptyAssetFolders());
 const out=sanitizeAssetFolders({folders:[{id:'a',name:'A',parent:'b'},{id:'b',name:'B',parent:'a'},{id:'a',name:'dup'},{id:'c',name:'  ',parent:null},{id:'d',name:'A',parent:'zzz'},{id:'__x y',name:'bad'}],items:{rock:'a',ghost:'zz','__proto__':'a',tree:'b'}});
 assert.deepEqual(out.folders.map(f=>f.id),['a','b','d']);
 assert.equal(out.folders.find(f=>f.id==='d').name,'A (2)');
 assert.deepEqual(out.items,{rock:'a',tree:'b'});
 const roots=out.folders.filter(f=>!f.parent).length;assert.ok(roots>=1,'cycle broken');
 for(const f of out.folders)assert.doesNotThrow(()=>folderPath(out,f.id));
});
test('tree is depth-first and sorted',()=>{
 let {m,ids}=make('B','A');m=createFolder(m,'z',ids[0]).model;
 assert.deepEqual(folderTree(m).map(x=>x.folder.name+':'+x.depth),['A:0','B:0','z:1']);
});
test('restoreGameProject keeps folders and defaults old projects to none',async()=>{
 const {restoreGameProject,freshGameProject}=await import('../js/core/game-project.js');
 assert.deepEqual(freshGameProject().assetFolders,emptyAssetFolders());
 assert.deepEqual(restoreGameProject({id:'old',scenes:[]}).assetFolders,emptyAssetFolders());
 const kept=restoreGameProject({id:'p',assetFolders:{folders:[{id:'a',name:'Mes props',parent:null}],items:{rock:'a'}}}).assetFolders;
 assert.deepEqual(kept,{folders:[{id:'a',name:'Mes props',parent:null}],items:{rock:'a'}});
 restoreGameProject({id:'x'});
});

test('a folder can be created inside a project folder (Scripts, Prefabs…) and nested below it',()=>{
 const a=createFolder(emptyAssetFolders(),'Unités','project-scripts');assert.ok(a.ok);const b=createFolder(a.model,'Infanterie',a.id);assert.ok(b.ok);
 assert.equal(folderPath(b.model,b.id),'Scripts / Unités / Infanterie');
 assert.deepEqual(folderTree(b.model).map(x=>[x.folder.name,x.depth,x.system]),[['Unités',1,'project-scripts'],['Infanterie',2,'project-scripts']]);
 assert.deepEqual(sanitizeAssetFolders(JSON.parse(JSON.stringify(b.model))),b.model,'kept by save and reload');
 assert.equal(createFolder(a.model,'unités','project-scripts').ok,false,'no duplicate');assert.ok(createFolder(a.model,'Unités').ok,'same name at the root');
 assert.equal(createFolder(emptyAssetFolders(),'X','project-inconnu').ok,false);
});

test('project-local placement v2 migrates once and keeps an independent v1 recovery copy',async()=>{
 const {restoreGameProject,freshGameProject,gameProject}=await import('../js/core/game-project.js');
 const old={id:'legacy',version:1,assetFolders:{folders:[{id:'a',name:'Art',parent:null}],items:{rock:'a'}}};
 const original=structuredClone(old);
 try{
  assert.equal(freshGameProject().assetFoldersVersion,2);
  const loaded=restoreGameProject(old);
  assert.equal(loaded.assetFoldersVersion,2);
  loaded.assetFolders.items.rock='project-root';
  loaded.assetFolders.items['project-scripts::b']='project-scripts';
  assert.deepEqual(old,original);
  const saved=JSON.parse(JSON.stringify(loaded));
  for(let i=0;i<2;i++){
   restoreGameProject(JSON.parse(JSON.stringify(gameProject)));
   assert.deepEqual(gameProject.assetFolders,saved.assetFolders);
   assert.deepEqual(gameProject.assetFoldersBackup,{version:1,assetFolders:original.assetFolders});
  }
  const before=structuredClone(gameProject);
  for(const bad of [{assetFoldersVersion:99},{assetFolders:{folders:[],items:{rock:'missing'}}},{assetFolders:{folders:null}}]){
   assert.throws(()=>restoreGameProject({id:'invalid',...bad}),/assets/);
   assert.deepEqual(gameProject,before);
  }
  assert.equal(restoreGameProject({id:'older'}).assetFoldersBackup,null);
 }finally{restoreGameProject(freshGameProject())}
});
