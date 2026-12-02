// WS.24 in a real browser, exported game: a switch broadcasts an event to three lamps,
// SendTo reaches one object, SendMessage calls a method, handlers chain events in one frame,
// and the Blueprint bridge works both ways (script event → Blueprint, Blueprint signal → script).
import assert from 'node:assert/strict';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const switcher=`public int sent = 0;
public int alarm = 0;
public int alarmFrom = -1;
Start() { Events.On("alarm", "Alarm"); }
Update() {
    if (sent == 0 && Time.time > .2) {
        sent = 1;
        Events.Emit("light", 3);
        Events.SendTo(12, "only", 1);
        SendMessage(13, "Boost", 5);
        Events.Emit("door");
    }
}
void Alarm() { alarm = alarm + 1; alarmFrom = Events.Sender(); }`;
const lamp=`public int level = 0;
public int only = 0;
public int boost = 0;
public int chain = 0;
Start() { Events.On("light", "Light"); Events.On("only", "Only"); Events.On("chain", "Chain"); }
void Light(int n) { level = n; Events.Emit("chain", gameObject.id); }
void Only() { only = only + 1; }
void Boost(int n) { boost = n; }
void Chain(int from) { chain = chain + 1; }`;
const entities=[
 {id:1,name:'Switch',type:'object',x:0,y:0,w:32,h:32,color:'#6f9eaf',warScripts:[{scriptId:'switch',name:'Switch.wls',source:switcher}]},
 ...[11,12,13].map((id,i)=>({id,name:'Lamp'+i,type:'object',x:64*(i+1),y:0,w:16,h:16,color:'#ffcc00',warScripts:[{scriptId:'lamp'+id,name:'Lamp.wls',source:lamp}]})),
 {id:20,name:'Board',type:'object',x:0,y:128,w:32,h:32,color:'#aa6688',sequences:[
  {enabled:true,event:'start',once:true,conditions:[],instructions:[{type:'emitSignal',value:'alarm'}]},
  {enabled:true,event:'signal',signal:'door',once:true,conditions:[],instructions:[{type:'setVariable',key:'doorHeard',value:1}]}
 ]}
];
const folder=await exportScene({entities,mode:'2d',id:'ws24-events',title:'WS.24 Events'});
const {server,origin}=await serve(folder);
const browser=await launch(),errors=[],checks=[];
try{
 const page=await play(await browser.newContext(),origin,{errors});
 const look=()=>page.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {sequenceRuntime}=await globalThis.__WARLIKE_IMPORT__('js/core/logic-sequences.js');const rt=id=>state.entities.find(o=>o.id===id).warScripts[0].runtime;return {switch:{...rt(1).fields,error:rt(1).error},lamps:[11,12,13].map(id=>({...rt(id).fields,error:rt(id).error})),doorHeard:sequenceRuntime.globals.doorHeard??0}});
 const seen=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.find(o=>o.id===1).warScripts[0].runtime?.fields?.sent===1}).then(()=>page.waitForTimeout(200)).then(look);
 assert.equal(seen.switch.error,'');assert.ok(seen.lamps.every(l=>l.error===''),JSON.stringify(seen.lamps));
 assert.deepEqual(seen.lamps.map(l=>l.level),[3,3,3],'Emit reached the three lamps');checks.push('Events.Emit broadcast to 3 lamps with its value');
 assert.deepEqual(seen.lamps.map(l=>l.only),[0,1,0],'SendTo reached one lamp');checks.push('Events.SendTo reached only its target');
 assert.deepEqual(seen.lamps.map(l=>l.boost),[0,0,5],'SendMessage called Boost on one lamp');checks.push('SendMessage called a method on one object');
 assert.deepEqual(seen.lamps.map(l=>l.chain),[3,3,3],'each chained event reached every lamp once');checks.push('events emitted by handlers chained in the same frame (3×3 deliveries)');
 assert.equal(seen.switch.alarm,1,'the Blueprint signal reached the script once');checks.push('Blueprint signal « alarm » → script handler (sender '+seen.switch.alarmFrom+')');
 assert.equal(seen.doorHeard,1,'the script event reached the Blueprint');checks.push('script Events.Emit("door") → Blueprint « On signal »');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'ws24-events-browser',result:'PASS',checks},null,1));
}catch(error){console.log(JSON.stringify({test:'ws24-events-browser',result:'FAIL',error:String(error?.stack||error),errors,checks}));process.exitCode=1}
finally{await browser.close();server.close()}
