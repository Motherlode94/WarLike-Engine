import test from 'node:test';
import assert from 'node:assert/strict';
import {audio,normalizeAudioMixerGroups,syncAudioMixer,audioMixerDestination} from '../js/core/audio.js';
import {freshGameProject,gameProject,restoreGameProject} from '../js/core/game-project.js';

test('mixer groups are bounded, unique, sanitized and survive project restoration',()=>{
 const previous=structuredClone(gameProject);
 try{
  const groups=normalizeAudioMixerGroups([{id:'music',name:'Music',gain:.4},{id:'sfx',gain:3,mute:true},{id:'music',gain:0},{id:'master'},{id:'bad id'},{id:'ui',gain:NaN}]);
  assert.deepEqual(groups,[{id:'music',name:'Music',gain:.4,mute:false},{id:'sfx',name:'sfx',gain:1,mute:true},{id:'ui',name:'ui',gain:1,mute:false}]);
  assert.equal(normalizeAudioMixerGroups(Array.from({length:40},(_,i)=>({id:'bus'+i}))).length,32);
  const p={...freshGameProject(),audioMixerGroups:groups};
  assert.deepEqual(restoreGameProject(JSON.parse(JSON.stringify(p))).audioMixerGroups,groups);
  assert.deepEqual(restoreGameProject({version:1}).audioMixerGroups,[]);
 }finally{restoreGameProject(previous)}
});
test('mixer routes independent gain nodes to master, mutes live, and falls back on removal',()=>{
 const previous={context:audio.context,master:audio.master};
 const nodes=[];
 const makeNode=()=>({gain:{value:1},target:null,connect(target){this.target=target},disconnect(){this.target=null}});
 try{
  audio.master=makeNode();audio.context={createGain(){const node=makeNode();nodes.push(node);return node}};
  const groups=[{id:'music',gain:.4},{id:'sfx',gain:.7}];
  syncAudioMixer(groups);
  const music=audioMixerDestination('music'),sfx=audioMixerDestination('sfx');
  assert.notEqual(music,sfx);assert.equal(music.target,audio.master);assert.equal(sfx.target,audio.master);
  assert.equal(music.gain.value,.4);assert.equal(sfx.gain.value,.7);
  syncAudioMixer([{id:'music',gain:.2,mute:true},{id:'sfx',gain:.8}]);
  assert.equal(audioMixerDestination('music'),music);
  assert.equal(music.gain.value,0);assert.equal(sfx.gain.value,.8);assert.equal(nodes.length,2);
  syncAudioMixer([{id:'music',gain:.2}]);assert.equal(music.gain.value,.2);
  assert.equal(sfx.target,null);assert.equal(audioMixerDestination('sfx'),audio.master);
  assert.equal(audioMixerDestination(undefined),audio.master);
  syncAudioMixer([]);assert.equal(music.target,null);
 }finally{Object.assign(audio,previous)}
});
