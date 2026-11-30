import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';
import {runtime,startComponentRuntime,resetComponentRuntime,updateComponentRuntime,applyComponentDamage,tryComponentFire} from '../js/core/component-runtime.js';
const original=globalThis.document;
globalThis.document={dispatchEvent(){}};
globalThis.CustomEvent=class{constructor(type,options){this.type=type;this.detail=options.detail}};
test('Deathmatch runtime: teams, score, match timer and respawn',()=>{
 const before={entities:state.entities,playing:state.playing};
 try{
 const attacker={id:1,hp:100,csharpComponents:[{kind:'Team',teamId:1},{kind:'Weapon',damage:120,fireRate:8}]};
 const victim={id:2,hp:100,csharpComponents:[{kind:'Team',teamId:2},{kind:'Damageable',armor:0},{kind:'Respawn',delay:1}]};
 const ally={id:3,hp:100,csharpComponents:[{kind:'Team',teamId:1},{kind:'Damageable'}]};
 state.entities=[attacker,victim,ally,{id:4,csharpComponents:[{kind:'DeathmatchRules',countdown:0,matchDuration:10,scoreLimit:1}]}];
 state.playing=true;startComponentRuntime();updateComponentRuntime(.01);
 assert.equal(runtime.phase,'playing');
 assert.equal(applyComponentDamage(ally,50,attacker),0);
 assert.equal(tryComponentFire(attacker,victim),true);
 assert.equal(victim._componentDead,true);
 assert.equal(runtime.scores.get(attacker.id).kills,1);
 updateComponentRuntime(.02);assert.equal(runtime.phase,'finished');
 for(let i=0;i<12;i++)updateComponentRuntime(.1);
 assert.equal(victim._componentDead,false);assert.equal(victim.hp,100);
 }finally{resetComponentRuntime();state.entities=before.entities;state.playing=before.playing}
});

test('browser component damage and regeneration share Stats health and respect component activation',()=>{
 const entity={id:1,hp:100,stats:{health:60,maxHealth:150},csharpComponents:[{kind:'Health',regen:10},{kind:'Damageable'}]};state.entities=[entity];state.playing=true;startComponentRuntime();applyComponentDamage(entity,10);assert.equal(entity.hp,50);assert.equal(entity.stats.health,50);updateComponentRuntime(.1);assert.equal(entity.hp,51);assert.equal(entity.stats.health,51);entity.csharpComponents[0].enabled=false;updateComponentRuntime(.1);assert.equal(entity.hp,51);entity.enabled=false;assert.equal(applyComponentDamage(entity,10),0);resetComponentRuntime();state.playing=false;
});

test('an actor starting above 100 HP keeps its health through regeneration and respawn',()=>{
 const before={entities:state.entities,playing:state.playing};
 try{
 const boss={id:1,hp:250,csharpComponents:[{kind:'Health',regen:5},{kind:'Damageable'},{kind:'Respawn',delay:0}]};
 const scout={id:2,hp:60,csharpComponents:[{kind:'Health',regen:100}]};
 state.entities=[boss,scout];state.playing=true;startComponentRuntime();
 updateComponentRuntime(.05);
 assert.equal(boss.hp,250,'regeneration may not lower health to the default maximum');
 for(let i=0;i<10;i++)updateComponentRuntime(.1);
 assert.equal(scout.hp,100,'legacy actors without a maximum still regenerate up to 100');
 applyComponentDamage(boss,100);updateComponentRuntime(.1);
 assert.ok(boss.hp>150&&boss.hp<=250);
 applyComponentDamage(boss,10000);assert.equal(boss._componentDead,true);
 updateComponentRuntime(.05);
 assert.equal(boss._componentDead,false);assert.equal(boss.hp,250,'respawn restores the starting health');
 assert.deepEqual(Object.keys(scout),['id','hp','csharpComponents'],'Play adds no field to an actor that was never hit');
 }finally{resetComponentRuntime();state.entities=before.entities;state.playing=before.playing}
});
