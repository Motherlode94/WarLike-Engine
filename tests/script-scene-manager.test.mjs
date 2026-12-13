import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

const scenes=[{id:'main',name:'Main'},{id:'ui',name:'Hud'},{id:'lvl2',name:'Level2'}];
function world(){
 const loaded=[{key:'main#1',sceneId:'main',active:true,loadOrder:0},{key:'ui#1',sceneId:'ui',active:false,loadOrder:1}];
 const calls=[];
 const ctx={scenes:()=>loaded.map(i=>({...i})),requestScene:(id,opts)=>{calls.push([id,opts])},setActiveScene:key=>{for(const i of loaded)i.active=i.key===key;calls.push(['active',key]);return true}};
 return {loaded,calls,ctx};
}
function run(source,{ctx={},extra={}}={}){
 const o={id:3,name:'Script',type:'object',x:0,y:0,w:10,h:10,_sceneKey:'main#1',warScripts:[{scriptId:'a',enabled:true,values:{},unityAxes:true}]};
 const root2={id:4,name:'Hud root',type:'object',x:0,y:0,w:1,h:1,_sceneKey:'ui#1'},child={id:5,name:'child',type:'object',x:0,y:0,w:1,h:1,parentId:4,_sceneKey:'ui#1'};
 const c={mode:'2d',entities:[o,root2,child],project:{id:'app',title:'Jeu',scenes,scripts:[{id:'a',name:'App.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{},...ctx,...extra};
 const rt=new WarScriptRuntime();rt.update(.02,c);rt.late();
 assert.deepEqual(rt.errors,[]);return {fields:o.warScripts[0].runtime?.fields||{},rt};
}
const cls=body=>'using UnityEngine;\nusing UnityEngine.SceneManagement;\npublic class App : MonoBehaviour { '+body+' }';

test('LoadScene stays Single by default and Additive is explicit',()=>{
 const w=world();
 run(cls('void Start(){ SceneManager.LoadScene("Level2"); SceneManager.LoadScene("lvl2", LoadSceneMode.Single); SceneManager.LoadScene(1, LoadSceneMode.Additive); SceneManager.LoadScene("Hud", LoadSceneMode.Additive); }'),{ctx:w.ctx});
 assert.deepEqual(w.calls,[['lvl2',undefined],['lvl2',undefined],['ui',{mode:'additive'}],['ui',{mode:'additive'}]]);
 assert.throws(()=>run(cls('void Start(){ SceneManager.LoadScene("Hud", 1); }'),{ctx:w.ctx}),/LoadSceneMode|Erreur|attendu/i);
});

test('sceneCount, GetSceneAt, GetActiveScene and GetSceneByName describe the loaded scenes',()=>{
 const w=world();
 const {fields}=run(cls('public int count; public int loaded; public int builds; public string active; public string second; public bool hudLoaded; public int hudBuild; public bool ghost; public int roots; public int rootsMain; void Start(){ count=SceneManager.sceneCount; loaded=SceneManager.loadedSceneCount; builds=SceneManager.sceneCountInBuildSettings; active=SceneManager.GetActiveScene().name; second=SceneManager.GetSceneAt(1).name; Scene hud=SceneManager.GetSceneByName("Hud"); hudLoaded=hud.isLoaded; hudBuild=hud.buildIndex; roots=hud.rootCount; rootsMain=SceneManager.GetActiveScene().rootCount; ghost=SceneManager.GetSceneByName("Level2").isLoaded; }'),{ctx:w.ctx});
 assert.deepEqual([fields.count,fields.loaded,fields.builds,fields.active,fields.second],[2,2,3,'Main','Hud']);
 assert.deepEqual([fields.hudLoaded,fields.hudBuild,fields.ghost,fields.roots,fields.rootsMain],[true,1,false,1,1],'root objects only; an unloaded scene is not loaded');
});

test('SetActiveScene switches only to a loaded scene; GetSceneAt rejects a bad index',()=>{
 const w=world();
 const {fields}=run(cls('public bool ok; public bool no; public string now; void Start(){ ok=SceneManager.SetActiveScene(SceneManager.GetSceneByName("Hud")); now=SceneManager.GetActiveScene().name; no=SceneManager.SetActiveScene(SceneManager.GetSceneByName("Level2")); }'),{ctx:w.ctx});
 assert.deepEqual([fields.ok,fields.no,fields.now],[true,false,'Hud']);assert.deepEqual(w.calls,[['active','ui#1']]);
 assert.throws(()=>run(cls('void Start(){ SceneManager.GetSceneAt(5); }'),{ctx:world().ctx}),/hors limites|Erreur/);
});

test('without a game session, the scene API keeps its old answers (one scene, the project active scene)',()=>{
 const {fields}=run(cls('public int count; public string active; void Start(){ count=SceneManager.sceneCount; active=SceneManager.GetActiveScene().name; }'),{extra:{project:{id:'app',title:'Jeu',activeSceneId:'ui',scenes,scripts:[{id:'a',name:'App.wls',language:'warscript',source:cls('public int count; public string active; void Start(){ count=SceneManager.sceneCount; active=SceneManager.GetActiveScene().name; }')}]}}});
 assert.deepEqual([fields.count,fields.active],[1,'Hud']);
});

test('the Blueprint / WarNode « Changer de scène » action exposes the mode and defaults to single',async()=>{
 const {readFileSync}=await import('node:fs');
 const cat=readFileSync(new URL('../js/core/blueprint-catalog.js',import.meta.url),'utf8'),seq=readFileSync(new URL('../js/core/logic-sequences.js',import.meta.url),'utf8');
 assert.match(cat,/key:'mode',label:'Mode de chargement[^']*',type:'select',choices:\['single','additive'\],default:'single'/);
 assert.match(seq,/case 'loadScene':queueScene\(String\(val\|\|key\),\{\.\.\.a,mode:a\.mode==='additive'\?'additive':'single'\}\)/);
});
