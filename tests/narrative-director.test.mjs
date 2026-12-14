import test from 'node:test';
import assert from 'node:assert/strict';
import {createNarrativeState,chooseNarrativeBeat,applyNarrativeBeat,advanceNarrativeTime,nextNarrativeEpisode} from '../js/core/narrative-director.js';
test('genre and context select deterministic cinematic beat',()=>{
 const s=createNarrativeState({genre:'rts'}),beats=[
 {id:'horror-scare',genres:['horror'],priority:90},
 {id:'arrival',genres:['rts'],conditions:[{type:'context',key:'reinforcements',value:true}],priority:4},
 {id:'generic',priority:1}];
 assert.equal(chooseNarrativeBeat(s,beats,{reinforcements:true}).id,'arrival');
});
test('continuity, cooldown, relationships and episodic progression',()=>{
 const s=createNarrativeState({genre:'horror'});
 const beat={id:'reveal',once:true,priority:5,tensionDelta:30,cooldown:3,flags:{liaKnown:true},relationships:{lia:15},cues:[{type:'dialogue',text:'Secret'},{type:'eval',code:'danger'}]};
 const result=applyNarrativeBeat(s,beat);
 assert.equal(s.tension,30);assert.equal(s.relationships.lia,15);assert.equal(result.cues.length,1);
 assert.equal(chooseNarrativeBeat(s,[beat]),null);
 advanceNarrativeTime(s,3);assert.equal(chooseNarrativeBeat(s,[beat]),null);
 nextNarrativeEpisode(s);assert.equal(s.episode,2);assert.equal(s.flags.liaKnown,true);
});
test('unknown conditions fail closed; priority ties are stable',()=>{
 const s=createNarrativeState();
 assert.equal(chooseNarrativeBeat(s,[{id:'unsafe',conditions:[{type:'js',code:'true'}]}]),null);
 assert.equal(chooseNarrativeBeat(s,[{id:'b'},{id:'a'}]).id,'a');
});

test('malformed narrative conditions and genre filters fail closed',()=>{
 const s=createNarrativeState();
 for(const beat of [{id:'bad',conditions:{}},{id:'bad',genres:'adventure'},{id:'bad',conditions:[{type:'relationship',key:'friend',value:'invalid'}]},{id:'bad',conditions:[{type:'flag',key:'constructor',value:undefined}]}]){
  assert.equal(chooseNarrativeBeat(s,[beat]),null);
 }
 assert.equal(chooseNarrativeBeat(s,{}),null);
});
test('unsafe keys and invalid relation deltas cannot alter narrative records',()=>{
 const s=createNarrativeState();
 applyNarrativeBeat(s,JSON.parse('{"id":"test","flags":{"__proto__":true,"constructor":true,"known":true},"relationships":{"__proto__":99,"prototype":99,"friend":20,"invalid":"20"}}'));
 assert.equal(s.flags.known,true);
 assert.equal(s.relationships.friend,20);
 assert.equal(Object.hasOwn(s.flags,'constructor'),false);
 assert.equal(Object.hasOwn(s.relationships,'__proto__'),false);
 assert.equal(Object.hasOwn(s.relationships,'prototype'),false);
 assert.equal(Object.hasOwn(s.relationships,'invalid'),false);
 assert.equal(Object.getPrototypeOf(s.flags),Object.prototype);
 applyNarrativeBeat(s,{id:'increase',relationships:{friend:100}});
 assert.equal(s.relationships.friend,100);
});

test('once-only beats remain ineligible after rolling history eviction and JSON roundtrip',()=>{
 const state=createNarrativeState(),once={id:'unique',once:true};
 applyNarrativeBeat(state,once);
 for(let i=0;i<257;i++)applyNarrativeBeat(state,{id:'repeat-'+i});
 assert.equal(state.history.length,256);
 assert.equal(state.history.some(event=>event.id==='unique'),false);
 assert.equal(chooseNarrativeBeat(JSON.parse(JSON.stringify(state)),[once]),null);
});
test('legacy history remains readable without completedOnce field',()=>{
 const state=createNarrativeState();
 delete state.completedOnce;
 state.history.push({id:'legacy',episode:1,beatIndex:1});
 assert.equal(chooseNarrativeBeat(state,[{id:'legacy',once:true}]),null);
 applyNarrativeBeat(state,{id:'new',once:true});
 assert.deepEqual(state.completedOnce,['new']);
});
test('missing condition values do not match absent flags or context',()=>{
 const state=createNarrativeState();
 for(const type of ['flag','context']){
  assert.equal(chooseNarrativeBeat(state,[{id:'invalid',conditions:[{type,key:'missing'}]}]),null);
 }
});
test('malformed scalar numeric inputs fall back instead of throwing',()=>{
 const state=createNarrativeState({episode:{valueOf:null,toString:null}});
 assert.equal(state.episode,1);
 applyNarrativeBeat(state,{id:'safe',tensionDelta:{valueOf:null,toString:null},cooldown:null});
 assert.equal(state.tension,0);
 assert.equal(state.cooldown,0);
});
