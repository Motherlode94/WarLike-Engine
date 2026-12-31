// Behaviour.enabled of ANOTHER script, as in Unity: a menu puts the game's scripts to sleep, then wakes them up.
import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

function scene(objects,scripts){
 const project={id:'enabled-test',scripts:Object.entries(scripts).map(([id,source])=>({id,name:id+'.wls',language:'warscript',source}))};
 const ctx={mode:'3d',entities:objects,project,globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log(){}};
 const runtime=new WarScriptRuntime();return {runtime,step(n=1){for(let i=0;i<n;i++){runtime.update(.02,ctx);runtime.late()}}};
}
const attach=(id,values={},enabled=true)=>({scriptId:id,name:id+'.wls',enabled,values,unityAxes:true});
const object=(id,name,warScripts)=>({id,name,type:'object',x:0,y:0,w:64,h:64,depth3d:64,warScripts});
const orders='using UnityEngine;\npublic class Orders : MonoBehaviour { public int ticks; public int slept; public int woke; void OnEnable(){ woke++; } void OnDisable(){ slept++; } void Update(){ ticks++; } }';
const menu='using UnityEngine;\npublic class Menu : MonoBehaviour { public Orders orders; public bool open = true; public bool seen; void Update(){ orders.enabled = !open; seen = orders.enabled; } }';
const field=(s,o,name)=>[...s.runtime.instances.values()].find(e=>e.entity===o).instance.fields[name];

test('a menu switches another script off and on; OnDisable and OnEnable follow',()=>{
 const m=object(1,'Menu',[attach('Menu',{orders:2})]),g=object(2,'Game',[attach('Orders')]),s=scene([m,g],{Menu:menu,Orders:orders});
 s.step(3);const asleep=field(s,g,'ticks');s.step(5);assert.deepEqual(s.runtime.errors,[]);assert.equal(field(s,g,'ticks'),asleep,'no Update while disabled');assert.equal(field(s,g,'slept'),1);assert.equal(field(s,m,'seen'),false);
 [...s.runtime.instances.values()].find(e=>e.entity===m).instance.fields.open=false;s.step(5);
 assert.deepEqual(s.runtime.errors,[]);assert.ok(field(s,g,'ticks')>=asleep+4,'Update runs again');assert.equal(field(s,m,'seen'),true);
});
test('a link to a script further down the hierarchy is not empty at start, in either order',()=>{
 for(const flip of [false,true]){const m=object(1,'Menu',[attach('Menu',{orders:2,open:false})]),g=object(2,'Game',[attach('Orders')]),s=scene(flip?[g,m]:[m,g],{Menu:menu,Orders:orders});s.step(2);assert.deepEqual(s.runtime.errors,[]);assert.equal(field(s,m,'seen'),true)}
 const m=object(1,'Menu',[attach('Menu',{orders:2})]),s=scene([m,object(2,'Empty',[])],{Menu:menu,Orders:orders});s.step(1);assert.equal(field(s,m,'orders'),null,'no such script: still null');
});
test('only a boolean is accepted, an unknown field is still an error',()=>{
 for(const [body,pattern] of [['orders.enabled = 3;',/bool/i],['orders.missing = 1;',/pas de champ missing/]]){
  const m=object(1,'Menu',[attach('Menu',{orders:2})]),g=object(2,'Game',[attach('Orders')]),s=scene([m,g],{Menu:'using UnityEngine;\npublic class Menu : MonoBehaviour { public Orders orders; void Update(){ '+body+' } }',Orders:orders});s.step(2);assert.match(s.runtime.errors.join('\n'),pattern);
 }
});
