import test from 'node:test';
import assert from 'node:assert/strict';

// The real editor controls exist in browser; this minimal surface exercises
// the actual togglePlay transaction without replacing the engine runtime.
const elements=new Map();
const control=id=>{
 if(!elements.has(id))elements.set(id,{
  textContent:'',disabled:false,attributes:{},
  classList:{add(){},remove(){},toggle(){}},
  setAttribute(k,v){this.attributes[k]=v},
  replaceChildren(){},append(){},querySelector(){return null}
 });
 return elements.get(id);
};
globalThis.document={
 dispatchEvent:()=>true,
 querySelector:selector=>control(selector),
 getElementById:id=>id==='rpgShortcuts'?null:null,
 createTextNode:text=>({textContent:text}),
 createElement:tag=>control('element-'+tag)
};
globalThis.CustomEvent??=class extends Event{constructor(type,opts){super(type);this.detail=opts?.detail}};
const {togglePlay}=await import('../js/core/scene.js');
const {state}=await import('../js/core/state.js');
const {gameProject,restoreGameProject,freshGameProject}=await import('../js/core/game-project.js');
const {workspace}=await import('../js/core/workspaces.js');
const {record,undo,redo,resetHistory}=await import('../js/core/history.js');
const {webScriptRuntime}=await import('../js/core/web-script-runtime.js');
const {AnimationPreview,animationEditorPreview,createClip,hasAnimationEditorPreviews}=await import('../js/core/animation-clips.js');

function setup(mode){
 if(state.playing)togglePlay();
 workspace.mode=mode;
 restoreGameProject({...freshGameProject(),id:'legacy-play-'+mode,title:'Ancien projet',runtimeBackend:'web'});
 state.playing=false;
 state.keys.clear();state.keyPresses.clear();
 const actor={id:1,type:mode==='3d'?'mesh3d':'player',name:'Personnage',x:40,y:70,w:40,h:78,
  playable3d:mode==='3d',color:'#aabbcc',legacyCustom:{nested:{value:3}},
  sequence:{enabled:true,event:'start',instructions:[{type:'setVariable',key:'score',value:1}]}};
 const prop={id:2,type:mode==='3d'?'mesh3d':'object',name:'Décor',x:140,y:70,w:50,h:50,color:'#ffcc88',customComponent:{active:true}};
 state.entities=[actor,prop];state.selected=[2];state.nextId=3;state.camera={x:25,y:75,zoom:1.5};
 return {entities:structuredClone(state.entities),selection:[...state.selected],camera:structuredClone(state.camera),game:structuredClone(gameProject)};
}
for(const mode of ['2d','3d'])test(mode+' Play/Stop isolates runtime objects, selection, camera, and original project',()=>{
 const expected=setup(mode),originalActor=state.entities[0];
 togglePlay();assert.equal(state.playing,true);
 assert.notEqual(state.entities[0],originalActor,'Play must use cloned GameObjects');
 state.entities[0].x=999;
 state.entities[0].legacyCustom.nested.value=99;
 state.entities.push({id:3,name:'Spawned',type:'object',x:2,y:2,w:12,h:12});
 state.selected=[3];state.nextId=4;state.camera.x=999;
 gameProject.title='Mutated in Play';gameProject.scenes.push({id:'runtime',entities:[]});
 togglePlay();assert.equal(state.playing,false);
 assert.deepEqual(state.entities,expected.entities);
 assert.deepEqual(state.selected,expected.selection);
 assert.deepEqual(state.camera,expected.camera);
 assert.equal(state.nextId,3);
 assert.deepEqual(gameProject,expected.game);
 assert.equal(state.playBackup,null);
});
for(const mode of ['2d','3d'])test(mode+' Play snapshots authored poses instead of active multi-object previews',()=>{
 const expected=setup(mode),clip=createClip('Group',2);clip.keys=[{time:0,x:200,elevation3d:2},{time:2,x:300,elevation3d:4}];
 animationEditorPreview.seek(state.entities[1],clip,1);new AnimationPreview({editor:true}).seek(state.entities[0],clip,1);
 togglePlay();assert.equal(hasAnimationEditorPreviews(),false);assert.deepEqual(JSON.parse(state.playBackup),expected.entities);
 togglePlay();assert.deepEqual(state.entities,expected.entities);
});
test('compiled Blueprint instructions never leak back into authored graph',()=>{
 const expected=setup('2d');
 const sequence=state.entities[0].sequence;
 sequence.graph={nodes:[{id:'event',kind:'event',event:'start',x:0,y:0},{id:'action1',kind:'action',action:{type:'message',value:'test'},x:200,y:0}],links:[{from:'event',to:'action1',port:'next'}]};
 const authored=structuredClone(state.entities);
 togglePlay();
 assert.deepEqual(state.entities[0].sequence.instructions,[{type:'message',value:'test',_nodeId:'action1'}]);
 togglePlay();
 assert.deepEqual(state.entities,authored,'Stop must restore instructions from before compilation');
 assert.deepEqual(state.selected,expected.selection);
});
test('Stop restores authored state after script teardown fails, across two sessions and Undo/Redo',()=>{
 const expected=setup('2d');resetHistory();record('Before edit');
 state.entities[0].x=80;record('Move');const edited=structuredClone(state.entities);
 const originalStop=webScriptRuntime.stop,originalError=console.error;
 try{
  for(let i=0;i<2;i++){
   togglePlay();state.entities[0].x=999;state.selected=[];state.nextId=99;
   webScriptRuntime.stop=()=>{throw Error('OnDestroy failure')};console.error=()=>{};
   togglePlay();webScriptRuntime.stop=originalStop;
   assert.equal(state.playing,false);assert.deepEqual(state.entities,edited);assert.deepEqual(state.selected,expected.selection);assert.equal(state.nextId,3);
  }
  undo();assert.equal(state.entities[0].x,40);redo();assert.equal(state.entities[0].x,80);
 }finally{webScriptRuntime.stop=originalStop;console.error=originalError}
});

for(const mode of ['2d','3d'])test(mode+' Play never injects a player into an empty or scenery-only authored scene',()=>{
 for(const empty of [true,false]){setup(mode);state.entities=empty?[]:[{id:41,type:'object',name:'Camera et décor',x:0,y:0,w:32,h:32,collision3d:false,legacyCustom:{keep:42}}];state.nextId=42;state.selected=empty?[]:[41];const before=structuredClone(state.entities);togglePlay();assert.deepEqual(state.entities.map(e=>e.id),before.map(e=>e.id));assert.equal(state.nextId,42);assert(!state.entities.some(e=>/Test Player/.test(e.name)));togglePlay();assert.deepEqual(state.entities,before);assert.equal(state.nextId,42);}
});
