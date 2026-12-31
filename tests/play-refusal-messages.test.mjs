import {test} from 'node:test';import assert from 'node:assert/strict';
import {validEntities,entityProblems} from '../js/core/game-project.js';
import {inspectBlueprintGame} from '../js/core/blueprint-validation.js';
const box=(id,name,more={})=>({id,name,type:'object',x:0,y:0,w:10,h:10,...more});
test('PLAY.REFUSAL.01: a refused scene says which object and why',()=>{
 assert.deepEqual(entityProblems([box(1,'A'),box(2,'B')]),[]);
 const twins=entityProblems([box(1,'A'),box(1,'B')]);assert.equal(twins.length,1);assert.match(twins[0].message,/« A » et « B » ont le même identifiant \(1\)/);assert.equal(twins[0].entityId,1);
 assert.match(entityProblems([box(0,'Zéro')])[0].message,/« Zéro » n’a pas d’identifiant valide \(0\)/);
 assert.match(entityProblems([box(3,'Plat',{h:0})])[0].message,/« Plat » a une taille nulle ou négative \(10 × 0\)/);
 assert.match(entityProblems([box(4,'Perdu',{x:NaN,y:undefined})])[0].message,/« Perdu » a une valeur illisible pour x, y/);
 assert.match(entityProblems([{id:5,x:0,y:0,w:1,h:0}])[0].message,/« sans nom »/);
 assert.match(entityProblems(null)[0].message,/pas de liste/);assert.match(entityProblems([null])[0].message,/n’est pas un objet/);
 assert.equal(entityProblems(Array.from({length:40},(_,i)=>box(1,'N'+i))).length,5,'never a wall of messages');
});
test('PLAY.REFUSAL.01: the detail never disagrees with the yes/no rule',()=>{
 for(const scene of [[box(1,'A'),box(2,'B')],[box(1,'A'),box(1,'B')],[box(1,'A',{w:-1})],[box(1.5,'A')],[{id:7,type:'road',x:0,y:0,w:0,h:0}],[]])
  assert.equal(entityProblems(scene).length===0,validEntities(scene),JSON.stringify(scene));
});
test('PLAY.REFUSAL.01: Play reports those messages, still starting with « Scène invalide »',()=>{
 const issues=inspectBlueprintGame([box(1,'A'),box(1,'B')]);
 assert.equal(issues.length,1);assert.equal(issues[0].severity,'error');assert.equal(issues[0].entityId,1);
 assert.match(issues[0].message,/^Scène invalide : « A » et « B » ont le même identifiant/);
});
