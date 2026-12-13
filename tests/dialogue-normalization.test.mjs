import test from 'node:test';
import assert from 'node:assert/strict';
import {makeGameDialogue,validGameDialogue,dialogueChoices} from '../js/core/game-dialogue.js';
test('missing dialogue payload and invalid actor IDs normalize safely',()=>{
 for(const actorId of [0,-1,NaN,1.5,null]){
  const d=makeGameDialogue(null,{actorId});
  assert.equal(d.actorId,null);
  assert.equal(validGameDialogue(d),true);
 }
 assert.equal(makeGameDialogue({text:'Hello'},{actorId:7}).actorId,7);
});
test('invalid choices do not consume the six available slots',()=>{
 const choices=[null,{}, {label:' '},...Array.from({length:8},(_,i)=>({label:'Choice '+i,signal:'choice:'+i}))];
 assert.equal(dialogueChoices(choices).length,6);
 assert.equal(dialogueChoices(choices)[5].label,'Choice 5');
 assert.equal(validGameDialogue(makeGameDialogue({choices})),true);
});
