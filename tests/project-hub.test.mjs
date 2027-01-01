import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';
import {workspace,switchWorkspace} from '../js/core/workspaces.js';
import {gameProject,captureGameScene} from '../js/core/game-project.js';
const elements=new Map();
globalThis.localStorage={
 getItem:k=>elements.get(k)??null,
 setItem:(k,v)=>{elements.set(k,String(v))},
 removeItem:k=>elements.delete(k)
};
globalThis.document={
 dispatchEvent:()=>true,
 querySelector:()=>({replaceChildren(){},append(){},disabled:false,textContent:''}),
 createElement:()=>({textContent:'',classList:{toggle(){}},onclick:null})
};
const {createProject,openProject,saveProject,listProjects,renameProject,deleteProject,chooseProjectGenre,hub}=await import('../js/core/project-hub.js');

test('Hub saves independently named 2D and 3D projects',()=>{
 state.playing=false;
 const a=createProject('Arena 2D','2d');
 assert.equal(workspace.mode,'2d');
 state.entities.push({id:2,name:'Arena wall',type:'object',x:100,y:100,w:50,h:50,color:'#aabbcc'});
 state.nextId=3;assert.equal(saveProject(),true);
 const b=createProject('World 3D','3d');
 assert.equal(workspace.mode,'3d');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 assert.equal(listProjects().length,2);
 assert.ok(renameProject(b,'World Renamed'));
 assert.equal(listProjects().find(p=>p.id===b).name,'World Renamed');
 openProject(a);
 assert.ok(state.entities.some(o=>o.name==='Arena wall'));
 assert.equal(state.entities.some(o=>o.type==='mesh3d'),false);
 openProject(b);
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 deleteProject(a);
 assert.equal(listProjects().length,1);
});

test('Hub preserves custom game title, scenes and initial variables independently of project name',()=>{
 state.playing=false;const id=createProject('Prototype de travail','2d');
 gameProject.title='Les Trois Lanternes';gameProject.variables=[{name:'coins',type:'number',value:7}];
 captureGameScene(state.entities,state.camera,{id:'chapter-one',name:'Chapitre 1'});gameProject.startupSceneId='chapter-one';
 assert.equal(saveProject(),true);createProject('Autre projet','3d');openProject(id);
 assert.equal(gameProject.title,'Les Trois Lanternes');assert.equal(gameProject.startupSceneId,'chapter-one');assert.equal(gameProject.scenes[0].name,'Chapitre 1');assert.equal(gameProject.variables[0].value,7);assert.equal(gameProject.id,id);
});
test('new project never installs Adventure chapters or demo GameObjects',()=>{
 state.playing=false;
 const id=createProject('Le phare et la vallée','2d','starter','adventure');
 assert.equal(gameProject.genre,'sandbox');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 assert.equal(gameProject.scenes.length,0,'Blank projects must not preload authored game levels');
 saveProject();switchWorkspace('3d');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 createProject('Autre projet témoin','2d');openProject(id);
 assert.equal(gameProject.genre,'sandbox');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
});

test('requested genre does not inject demo gameplay; explicitly assigned metadata survives reopen',()=>{
 state.playing=false;
 const id=createProject('Mon survival','3d','starter','survival');
 assert.equal(gameProject.genre,'sandbox');
 assert.equal(hub.genre,'sandbox');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 assert.equal(chooseProjectGenre(id,'survival'),true);
 assert.equal(gameProject.genre,'survival');
 switchWorkspace('2d');assert.equal(gameProject.genre,'sandbox');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 saveProject();
 createProject('RPG séparé','3d','starter','rpg');openProject(id);
 assert.equal(workspace.mode,'2d');
 assert.equal(gameProject.title,'Mon survival');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
});

test('platformer request also creates blank project without character or packaged physics course',()=>{
 state.playing=false;
 const id=createProject('Plateforme Kenney','2d','starter','platformer');
 assert.equal(gameProject.genre,'sandbox');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 assert.equal(state.entities.some(o=>o.controller2d),false);
 switchWorkspace('3d');
 assert.equal(gameProject.genre,'sandbox');
 assert.equal(gameProject.id,id);
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 switchWorkspace('2d');
 assert.deepEqual(state.entities.map(o=>o.name),[]);
 const another=createProject('Sans démo même en 3D','3d','starter','platformer');
 assert.ok(another);
 assert.deepEqual(state.entities.map(o=>o.name),[]);
});

test('changing a project genre retains authored entities, title and scenes',()=>{
 state.playing=false;const id=createProject('Projet personnalisé','3d','starter','sandbox');gameProject.title='Mon titre conservé';state.entities.push({id:1,name:'Mon personnage',type:'object',x:0,y:0,w:32,h:32});captureGameScene(state.entities,state.camera,{id:'custom'});const entities=JSON.stringify(state.entities),scenes=JSON.stringify(gameProject.scenes);assert.equal(chooseProjectGenre(id,'rpg'),true);assert.equal(gameProject.genre,'rpg');assert.equal(JSON.stringify(state.entities),entities);assert.equal(JSON.stringify(gameProject.scenes),scenes);assert.equal(gameProject.title,'Mon titre conservé');createProject('Autre','2d');openProject(id);assert.equal(gameProject.genre,'rpg');assert.equal(state.entities[0].name,'Mon personnage');state.playing=true;assert.throws(()=>chooseProjectGenre(id,'survival'),/Arrête Play/);state.playing=false;
});
test('changing a closed project genre leaves the current project untouched',()=>{
 const closed=createProject('Projet fermé','2d');createProject('Actuel','3d','starter','survival');const activeId=gameProject.id;assert.equal(chooseProjectGenre(closed,'rpg'),true);assert.equal(gameProject.id,activeId);assert.equal(gameProject.genre,'sandbox');openProject(closed);assert.equal(gameProject.genre,'rpg');
});
test('legacy Hub data migrates a stored top-level genre into the active game configuration',()=>{
 const id=createProject('Ancien RPG','3d','starter','rpg');chooseProjectGenre(id,'rpg');const key='warlike.hub.project.'+id,data=JSON.parse(elements.get(key));for(const slot of Object.values(data.workspaces))delete slot.game.genre;elements.set(key,JSON.stringify(data));createProject('Intermédiaire','2d');openProject(id);assert.equal(gameProject.genre,'rpg');assert.equal(hub.genre,'rpg');
});

test('changing a legacy closed project genre preserves its existing project name as game title',()=>{
 const id=createProject('Ancien projet sans configuration','2d');const key='warlike.hub.project.'+id,data=JSON.parse(elements.get(key));delete data.workspaces['2d'].game;elements.set(key,JSON.stringify(data));createProject('Projet témoin','3d');assert.equal(chooseProjectGenre(id,'rpg'),true);openProject(id);assert.equal(gameProject.title,'Ancien projet sans configuration');assert.equal(gameProject.genre,'rpg');
});

test('duplicating a Hub project keeps a full independent copy of its scenes, functions and exposed variables',async()=>{
 const {duplicateProject,projectSummary}=await import('../js/core/project-hub.js');state.playing=false;const source=createProject('Source complète','2d');state.entities.push({id:1,name:'Objet configuré',type:'object',x:0,y:0,w:32,h:32});state.entities[0].blueprintVariables=[{name:'vitesse',type:'number',value:5,exposed:true}];state.entities[0].blueprintOverrides={vitesse:8};gameProject.functions=[{id:'echo',name:'Echo',parameters:[],returnType:'void',instructions:[]}];captureGameScene(state.entities,state.camera,{id:'chapter'});saveProject();const current=hub.projectId,copy=duplicateProject(source,'Copie indépendante');assert.equal(hub.projectId,current);assert.equal(projectSummary(copy).functions,1);openProject(copy);assert.equal(gameProject.id,copy);assert.equal(gameProject.functions[0].id,'echo');assert.equal(state.entities[0].blueprintOverrides.vitesse,8);state.entities[0].blueprintOverrides.vitesse=99;saveProject();openProject(source);assert.equal(state.entities[0].blueprintOverrides.vitesse,8);assert.equal(gameProject.scenes[0].id,'chapter');assert.equal(projectSummary(source).objects,state.entities.length);state.playing=true;assert.throws(()=>duplicateProject(source),/Arrête Play/);state.playing=false;
});

test('Hub recovers an earlier valid scene when the latest project snapshot is corrupt',()=>{
 state.playing=false;
 const id=createProject('Projet sauvegardé','3d');state.entities.push({id:1,name:'Objet configuré',type:'object',x:0,y:0,w:32,h:32});
 state.entities[0].name='Ancien personnage';
 assert.equal(saveProject(),true);
 state.entities[0].name='Version récente';
 assert.equal(saveProject(),true);
 const key='warlike.hub.project.'+id;
 assert.ok(elements.has(key+'.backup.v1'));
 elements.set(key,'{malformed');
 assert.equal(openProject(id),true);
 assert.ok(state.entities.some(o=>o.name==='Ancien personnage'));
 assert.match(state.demoGuide,/sauvegarde de secours/i);
 assert.equal(elements.get(key),'{malformed','Recovery must not overwrite the evidence');
});

test('new empty projects keep editor view metadata independent from scene contents',async()=>{
 const {createProject,openProject}=await import('../js/core/project-hub.js');state.playing=false;
 const id=createProject('Vue 2D centrée','2d');if(workspace.mode!=='2d')switchWorkspace('2d');
 assert.ok(state.entities.length===0&&Number.isFinite(state.camera.x)&&Number.isFinite(state.camera.y),'origin moved away from the top-left corner: '+JSON.stringify(state.camera));
 // An older project keeps exactly the editor view it was saved with.
 state.camera={x:0,y:0,zoom:1.5};const {saveProject}=await import('../js/core/project-hub.js');saveProject?.();
 openProject(id);if(workspace.mode!=='2d')switchWorkspace('2d');
 assert.deepEqual(state.camera,{x:0,y:0,zoom:1.5});
});

test('Hub imports a portable project under a new ID, preserves both workspaces and does not overwrite',async()=>{
 const {importHubFile}=await import('../js/core/project-hub.js');
 const source=createProject('Village','3d');
 const snapshot=JSON.parse(elements.get('warlike.hub.project.'+source));
 const original=structuredClone(snapshot);
 snapshot.workspaces['2d'].entities.push({id:42,name:'Background',type:'object'});
 const file={name:'Village.json',text:async()=>JSON.stringify(snapshot)};
 const [id]=await importHubFile(file);
 assert.notEqual(source,id);
 assert.equal(hub.projectId,source);
 assert.deepEqual(JSON.parse(elements.get('warlike.hub.project.'+source)),original);
 assert.equal(listProjects().find(p=>p.id===id).name,'Village (2)');
 openProject(id);
 assert.equal(workspace.mode,'3d');
 assert.equal(gameProject.id,id);
 switchWorkspace('2d');
 assert.equal(state.entities[0].name,'Background');
 assert.equal(gameProject.id,id);
});

test('Hub restores a backup as separate projects and rejects partial, malformed or invalid model archives',async()=>{
 const {importHubFile}=await import('../js/core/project-hub.js');
 const first=createProject('Origine','2d');
 const scene=JSON.parse(elements.get('warlike.hub.project.'+first));
 const row={scene,meta:{id:first,name:'Copie locale',ownerId:'another-account'}};
 const backup={format:'warlike.hub.backup.v1',projects:[row,row],importedModels:[]};
 const load=value=>importHubFile({name:'archive.json',text:async()=>JSON.stringify(value)});
 const previous=listProjects().length;
 for(const invalid of [{},null,{...backup,projects:[row,{}]},{...backup,importedModels:[{}]}]){
  await assert.rejects(load(invalid));
  assert.equal(listProjects().length,previous);
  assert.equal(hub.projectId,first);
 }
 const ids=await load(backup);
 assert.equal(new Set([first,...ids]).size,3);
 assert.equal(listProjects().length,previous+2);
 for(const id of ids)assert.equal(listProjects().find(p=>p.id===id).ownerId,undefined);
});
