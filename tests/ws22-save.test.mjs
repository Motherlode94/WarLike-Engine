// WS.22 — Save System: persistent variables, player profiles, game slots, auto-save,
// [Persist] fields and JSON from WarScript.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript,runWarScriptPreview} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {callSaveScript,prefsStorageKey,scriptJson,parseScriptJson,listGameSlots,scriptAutoSave,resetScriptSaves,tickScriptAutoSave} from '../js/core/script-api-save.js';
import {saveGameSlot,readGameSlot,validateGameSave} from '../js/core/game-session.js';
import {gameProject} from '../js/core/game-project.js';

// localStorage-like storage, with key() / length so slots can be listed.
const memoryStorage=()=>{const map=new Map();return {map,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>{map.set(k,String(v))},removeItem:k=>{map.delete(k)},key:i=>[...map.keys()][i]??null,get length(){return map.size}}};
const project={id:'ws22',scripts:[]};
const ctxFor=(storage,extra={})=>({project,storage,...extra});
const run=(source,{storage=memoryStorage(),hooks={},entityId=1,component={}}={})=>{
 const entity={id:entityId,name:'Player',type:'player',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'save',name:'Save.wls',source,...component}]};
 const ctx={mode:'2d',entities:[entity],project,globals:{},keys:new Set(),pressedKeys:new Set(),storage,...hooks};
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx);
 return {entity,ctx,storage,runtime,errors:runtime.errors,fields:entity.warScripts[0].runtime.fields};
};

test('persistent variables survive a new game (a new runtime) and keep their type',()=>{
 const storage=memoryStorage();
 assert.deepEqual(run('Start(){Save.SetInt("best",120);Save.SetFloat("volume",.5);Save.SetString("name","Hardi");Save.SetBool("tutorial",true);}',{storage}).errors,[]);
 const second=run('public int best;public float volume;public string who;public bool done;\nStart(){best=Save.GetInt("best",0);volume=Save.GetFloat("volume",1);who=Save.GetString("name","?");done=Save.GetBool("tutorial",false);}',{storage});
 assert.deepEqual(second.errors,[]);
 assert.deepEqual({...second.fields},{best:120,volume:.5,who:'Hardi',done:true});
 assert.ok(storage.map.has('warlike.prefs.v1:ws22'),'stored apart from the game slots');
 assert.ok(storage.map.has('warlike.prefs.v1:ws22#backup'),'with a backup copy');
});

test('missing or differently typed values give the default; HasKey, DeleteKey and DeleteAll',()=>{
 const {fields,errors}=run('public int a;public bool had;public bool still;public bool any;\nStart(){Save.SetString("level","2");a=Save.GetInt("level",7);had=Save.HasKey("level");Save.DeleteKey("level");still=Save.HasKey("level");Save.SetInt("x",1);Save.DeleteAll();any=Save.HasKey("x");}');
 assert.deepEqual(errors,[]);
 assert.deepEqual({...fields},{a:7,had:true,still:false,any:false});
});

test('a damaged record is recovered from its backup; with no backup the defaults are used',()=>{
 const storage=memoryStorage(),ctx=ctxFor(storage);
 callSaveScript(ctx,'Save.SetInt',['coins',40]);
 storage.setItem(prefsStorageKey(ctx),'{damaged');
 assert.equal(callSaveScript(ctx,'Save.GetInt',['coins',0]),40,'read from the backup');
 assert.match(storage.getItem(prefsStorageKey(ctx)),/"coins"/,'and the main record is repaired');
 storage.setItem(prefsStorageKey(ctx),'{damaged');storage.setItem(prefsStorageKey(ctx)+'#backup','also bad');
 assert.equal(callSaveScript(ctx,'Save.GetInt',['coins',3]),3,'never stops the game');
 callSaveScript(ctx,'Save.SetInt',['coins',4]);assert.equal(callSaveScript(ctx,'Save.GetInt',['coins',0]),4,'replaced on the next Set');
});

test('player profiles keep separate variables and game slots, and are remembered',()=>{
 const storage=memoryStorage(),saved=[];
 const hooks={saveGame:slot=>{saved.push(slot);storage.setItem('warlike.save.v1:ws22:'+slot,JSON.stringify({savedAt:Date.now()}))},hasSave:slot=>storage.getItem('warlike.save.v1:ws22:'+slot)!==null};
 const {errors,fields}=run('public string who;public int lea;public int tom;public int defaultCoins;public int slotsOfTom;\nStart(){Save.SetInt("coins",1);Save.SetProfile("lea");Save.SetInt("coins",50);Save.Game("s1");Save.SetProfile("tom");slotsOfTom=Save.SlotCount();Save.SetInt("coins",7);tom=Save.GetInt("coins",0);Save.SetProfile("lea");lea=Save.GetInt("coins",0);who=Save.Profile();Save.SetProfile("");defaultCoins=Save.GetInt("coins",0);Save.SetProfile("lea");}',{storage,hooks});
 assert.deepEqual(errors,[]);
 assert.deepEqual({...fields},{who:'lea',lea:50,tom:7,defaultCoins:1,slotsOfTom:0});
 assert.deepEqual(saved,['lea.s1'],'the slot belongs to the profile');
 assert.equal(callSaveScript(ctxFor(storage),'Save.Profile',[]),'lea','the active profile is remembered for the next session');
 callSaveScript(ctxFor(storage),'Save.DeleteProfile',['lea']);
 assert.equal(storage.getItem('warlike.save.v1:ws22:lea.s1'),null,'deleting a profile deletes its slots');
 assert.equal(callSaveScript(ctxFor(storage),'Save.Profile',[]),'','and returns to the default profile');
 assert.ok(storage.getItem('warlike.prefs.v1:ws22@tom'),'other profiles are untouched');
 assert.throws(()=>callSaveScript(ctxFor(storage),'Save.DeleteProfile',['']),/profil par défaut/);
});

test('slots are listed most recent first, with their date and age; DeleteSlot removes one',()=>{
 const storage=memoryStorage(),ctx=ctxFor(storage),now=Date.now();
 storage.setItem('warlike.save.v1:ws22:old',JSON.stringify({savedAt:now-60000}));
 storage.setItem('warlike.save.v1:ws22:new',JSON.stringify({savedAt:now-1000}));
 storage.setItem('warlike.save.v1:ws22:legacy',JSON.stringify({format:'warlike.save.v1'}));
 storage.setItem('warlike.save.v1:other-project:x',JSON.stringify({savedAt:now}));
 storage.setItem('warlike.save.v1:ws22:lea.mine',JSON.stringify({savedAt:now}));
 assert.deepEqual(listGameSlots(ctx).map(s=>s.slot),['new','old','legacy'],'this project and profile only; a save without a date comes last');
 assert.equal(callSaveScript(ctx,'Save.SlotCount',[]),3);assert.equal(callSaveScript(ctx,'Save.SlotName',[0]),'new');assert.equal(callSaveScript(ctx,'Save.SlotName',[9]),'');
 assert.match(callSaveScript(ctx,'Save.SlotDate',['new']),/^\d{4}-\d\d-\d\d \d\d:\d\d$/);assert.equal(callSaveScript(ctx,'Save.SlotDate',['legacy']),'');
 const age=callSaveScript(ctx,'Save.SlotAge',['old']);assert.ok(age>=59&&age<120,String(age));assert.equal(callSaveScript(ctx,'Save.SlotAge',['missing']),-1);
 callSaveScript(ctx,'Save.DeleteSlot',['old']);assert.equal(callSaveScript(ctx,'Save.SlotCount',[]),2);
});

test('Save.Game writes a real, dated engine save that the game reads back; old saves without a date stay valid',()=>{
 const storage=memoryStorage(),entities=[{id:1,name:'Hero',type:'player',x:10,y:20,w:32,h:32}];
 const saveGame=slot=>saveGameSlot({entities,globals:{coins:3},fired:new Set(),storage},slot);
 assert.deepEqual(run('Start(){Save.Game("slot1");}',{hooks:{saveGame},storage}).errors,[]);
 const data=readGameSlot({storage},'slot1');
 assert.equal(data.format,'warlike.save.v1');assert.equal(data.projectId,gameProject.id);assert.equal(data.globals.coins,3);assert.equal(data.entities[0].x,10);
 assert.ok(Math.abs(data.savedAt-Date.now())<5000);
 const {savedAt,...legacy}=data;assert.equal(validateGameSave(legacy).format,'warlike.save.v1');
});

test('auto-save: every N seconds of game time into its slot; 0 stops it; reset at Play/Stop',()=>{
 resetScriptSaves();const saves=[],storage=memoryStorage(),ctx=ctxFor(storage,{saveGame:()=>true});
 callSaveScript(ctx,'Save.AutoSave',[10,'auto']);
 for(let i=0;i<99;i++)tickScriptAutoSave(.1,slot=>saves.push(slot),ctx);
 assert.deepEqual(saves,[],'not before 10 s');
 for(let i=0;i<2;i++)tickScriptAutoSave(.1,slot=>saves.push(slot),ctx);
 assert.deepEqual(saves,['auto']);
 callSaveScript(ctx,'Save.SetProfile',['lea']);for(let i=0;i<101;i++)tickScriptAutoSave(.1,slot=>saves.push(slot),ctx);assert.deepEqual(saves,['auto','lea.auto'],'follows the active profile');
 callSaveScript(ctx,'Save.AutoSave',[0]);for(let i=0;i<200;i++)tickScriptAutoSave(.1,slot=>saves.push(slot),ctx);assert.equal(saves.length,2);
 assert.throws(()=>callSaveScript(ctx,'Save.AutoSave',[2]),/10 à 3600/);
 assert.throws(()=>callSaveScript(ctxFor(storage),'Save.AutoSave',[30]),/uniquement en Play/);
 callSaveScript(ctx,'Save.AutoSave',[30]);resetScriptSaves();assert.equal(scriptAutoSave.seconds,0);
});

test('[Persist] fields come back in the next session and are saved when they change',()=>{
 const storage=memoryStorage();
 const first=run('[Persist] public int best=0;\n[Persist] public Vector3 checkpoint;\npublic int notKept=0;\nStart(){best=250;checkpoint=Vector3(1,2,3);notKept=9;}',{storage});
 assert.deepEqual(first.errors,[]);
 const second=run('[Persist] public int best=0;\n[Persist] public Vector3 checkpoint;\npublic int notKept=0;\npublic int seenAtStart;\nStart(){seenAtStart=best;}',{storage});
 assert.deepEqual(second.errors,[]);
 assert.equal(second.fields.best,250);assert.deepEqual(second.fields.checkpoint,{x:1,y:2,z:3});assert.equal(second.fields.notKept,0);assert.equal(second.fields.seenAtStart,250,'restored before Start');
 const other=run('[Persist] public int best=0;\nStart(){}',{storage,entityId:2});assert.equal(other.fields.best,0,'per object');
 const restored=run('[Persist] public int best=0;\nStart(){}',{storage,component:{runtime:{started:true,awakened:true,fields:{best:5},error:''}}});
 assert.equal(restored.fields.best,5,'a script restored from a game save keeps the value of that save');
 assert.equal(compileWarScript('[Persist] void Start(){}').ok,false,'fields only');
 assert.equal(compileWarScript('[Persist] [SerializeField] private int a;').ok,true,'combines with SerializeField');
});

test('invalid keys, values, slots and profiles are refused with a clear message',()=>{
 const ctx=ctxFor(memoryStorage());
 assert.throws(()=>callSaveScript(ctx,'Save.SetInt',['bad key!',1]),/Nom de variable/);
 assert.throws(()=>callSaveScript(ctx,'Save.SetInt',['n',1.5]),/incompatible avec int/);
 assert.throws(()=>callSaveScript(ctx,'Save.Game',['../x']),/emplacement/);
 assert.throws(()=>callSaveScript(ctx,'Save.Game',['slot']),/uniquement en Play/);
 assert.throws(()=>callSaveScript(ctx,'Save.SetProfile',['a.b']),/profil invalide/);
 assert.throws(()=>callSaveScript({project,storage:{}},'Save.GetInt',['n',0]),/indisponible/);
 for(let i=0;i<256;i++)callSaveScript(ctx,'Save.SetInt',['k'+i,i]);
 assert.throws(()=>callSaveScript(ctx,'Save.SetInt',['one-more',1]),/256 variables/);
});

test('JSON: numbers, text, booleans, Vector3; no prototype keys; size limits',()=>{
 const {fields,errors}=run('public string text;public var back;\nStart(){text=JSON.Stringify(Vector3(1,2,3));back=JSON.Parse("12.5");}');
 assert.deepEqual(errors,[]);
 assert.equal(fields.text,'{"x":1,"y":2,"z":3}');assert.equal(fields.back,12.5);
 assert.equal(scriptJson([1,'a',true,{k:2}]),'[1,"a",true,{"k":2}]');
 assert.throws(()=>parseScriptJson('{"__proto__":{"x":1}}'),/JSON invalide/);
 assert.throws(()=>parseScriptJson('{'),/JSON invalide/);
 assert.throws(()=>scriptJson('x'.repeat(70000)),/64 Ko/);
});

test('the compiler knows every Save and JSON call; the editor preview runs variables in memory and simulates slots',()=>{
 assert.equal(compileWarScript('Start(){Save.SetInt("a",1);Log(JSON.Stringify(Save.GetInt("a",0)));Save.SetProfile("p");Log(Save.SlotCount());}').ok,true);
 assert.equal(compileWarScript('Start(){Save.Write("a",1);}').ok,false,'unknown method');
 const preview=runWarScriptPreview('public int n;\nStart(){Save.SetInt("n",5);n=Save.GetInt("n",0);Save.Game("s");Log(Save.SlotCount());}',{frames:1});
 assert.equal(preview.ok,true);assert.equal(preview.fields.n,5);
 assert.deepEqual(preview.logs.map(l=>l.method),['simulated:Save.SetInt','simulated:Save.Game','simulated:Save.SlotCount','Log']);
});
