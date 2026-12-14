import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanTag,tagsOf,hasTag,addTag,removeTag,setTags,entitiesWithTag,countTag,sceneTags,callTagsScript,tagScriptMethods,MAX_TAGS_PER_OBJECT,MAX_TAG_LENGTH,MAX_TAG_TARGETS} from '../js/core/object-tags.js';
import {newSequence,resetSequences,updateSequences,conditionPass,sequenceConditions} from '../js/core/logic-sequences.js';
import {conditionLabels} from '../js/core/blueprint-catalog.js';
import {warScriptCalls} from '../script-editor/warscript.js';

const body=(id,tags,extra={})=>({id,name:'Objet '+id,x:id*10,y:0,w:20,h:20,hp:100,...(tags?{tags}:{}),...extra});
const owner=(steps,extra={})=>({id:1,name:'Chef',x:0,y:0,w:32,h:32,hp:100,sequence:{...newSequence(),event:'start',instructions:steps,...extra}});
const tick=entities=>updateSequences(.016,{playing:true,entities,player:null,keys:new Set()});

test('an object carries several tags, cleaned and without duplicates',()=>{
 const coin=body(2);
 assert.deepEqual(tagsOf(coin),[]);
 assert.equal(addTag(coin,'  ramassables '),true);
 assert.equal(addTag(coin,'ramassables'),false,'already there');
 assert.equal(addTag(coin,'pièces'),true);
 assert.deepEqual(coin.tags,['ramassables','pièces']);
 assert.equal(hasTag(coin,'pièces'),true);assert.equal(hasTag(coin,'ennemis'),false);
 assert.equal(removeTag(coin,'ramassables'),true);assert.equal(removeTag(coin,'ramassables'),false);
 assert.deepEqual(coin.tags,['pièces']);
 assert.deepEqual(setTags(coin,[' a ','b','a','',null,42,'c']),['a','b','c']);
 for(const bad of ['','   ',null,undefined,7,{},'__proto__','constructor','prototype'])assert.equal(addTag(body(3),bad),false,String(bad));
 assert.equal(cleanTag('x'.repeat(200)).length,MAX_TAG_LENGTH);
 const full=body(4);for(let i=0;i<MAX_TAGS_PER_OBJECT;i++)assert.equal(addTag(full,'t'+i),true);
 assert.equal(addTag(full,'de trop'),false);
 assert.equal(setTags(body(5),Array.from({length:40},(_,i)=>'t'+i)).length,MAX_TAGS_PER_OBJECT);
});

test('objects saved before this module, or with damaged tags, are read without being rewritten',()=>{
 for(const tags of [undefined,null,'ennemis',[null,7,'',{}]]){
  const old=body(2);if(tags!==undefined)old.tags=tags;const before=JSON.stringify(old);
  assert.deepEqual(tagsOf(old),[]);assert.equal(hasTag(old,'ennemis'),false);
  assert.equal(countTag([old],'ennemis'),0);assert.deepEqual(sceneTags([old]),[]);
  assert.equal(JSON.stringify(old),before);
 }
 // The single tag the Inspector used to edit is the first of the list.
 const legacy=body(3,['player']);
 assert.deepEqual(tagsOf(legacy),['player']);assert.equal(hasTag(legacy,'player'),true);
 assert.deepEqual(entitiesWithTag(null,'x'),[]);assert.deepEqual(entitiesWithTag([legacy],''),[]);
});

test('a group is every object carrying the tag; the count ignores disabled and destroyed ones',()=>{
 const scene=[body(1,['ennemis']),body(2,['ennemis','boss']),body(3,['ramassables']),body(4,['ennemis'],{enabled:false}),body(5,['ennemis'],{_sequenceDestroyed:true}),body(6)];
 assert.deepEqual(entitiesWithTag(scene,'ennemis').map(o=>o.id),[1,2,4,5]);
 assert.deepEqual(entitiesWithTag(scene,'ennemis',{activeOnly:true}).map(o=>o.id),[1,2]);
 assert.equal(countTag(scene,'ennemis'),2);assert.equal(countTag(scene,'boss'),1);assert.equal(countTag(scene,'absent'),0);
 assert.deepEqual(sceneTags(scene),['boss','ennemis','ramassables']);
});

test('a Blueprint action aimed at a tag reaches every member, in scene order',()=>{
 resetSequences();
 const chief=owner([{type:'rotateBy',targetRole:'tag',targetTag:'ennemis',value:30},{type:'setAnimation',targetRole:'tag',targetTag:'ennemis',value:'flee'}]);
 const a=body(2,['ennemis']),b=body(3,['ennemis','boss']),ally=body(4,['alliés']),off=body(5,['ennemis'],{enabled:false});
 const authored=JSON.stringify(chief.sequence);
 tick([chief,a,b,ally,off]);
 assert.deepEqual([a.rotation||0,b.rotation||0,ally.rotation||0,off.rotation||0],[30,30,0,0]);
 assert.deepEqual([a.animation,b.animation,ally.animation,off.animation],['flee','flee',undefined,undefined]);
 assert.equal(chief.rotation||0,0,'the owner is not touched: it does not carry the tag');
 assert.equal(JSON.stringify(chief.sequence),authored,'the authored Blueprint is not modified by the expansion');
});

test('an empty group does nothing and the rest of the Blueprint still runs',()=>{
 resetSequences();
 const chief=owner([{type:'rotateBy',targetRole:'tag',targetTag:'fantômes',value:30},{type:'setAnimation',value:'done'}]);
 const a=body(2,['ennemis']);
 tick([chief,a]);
 assert.equal(a.rotation||0,0);assert.equal(chief.rotation||0,0);
 assert.equal(chief.animation,'done');
});

test('group conditions: at least N members, and none left',()=>{
 const scene=[body(1,['ennemis']),body(2,['ennemis']),body(3,['ennemis'],{enabled:false})];
 const ctx={entities:scene,player:null};
 assert.equal(conditionPass({type:'tagCountAtLeast',key:'ennemis',value:2},scene[0],ctx),true);
 assert.equal(conditionPass({type:'tagCountAtLeast',key:'ennemis',value:3},scene[0],ctx),false);
 assert.equal(conditionPass({type:'tagNoneLeft',key:'ennemis'},scene[0],ctx),false);
 scene[0].enabled=false;scene[1]._sequenceDestroyed=true;
 assert.equal(conditionPass({type:'tagNoneLeft',key:'ennemis'},scene[0],ctx),true);
 assert.equal(conditionPass({type:'tagNoneLeft',key:'jamais utilisé'},scene[0],ctx),true);
 for(const type of ['tagCountAtLeast','tagNoneLeft']){assert.ok(sequenceConditions.includes(type),type);assert.ok(conditionLabels[type],type)}
 // A condition whose subject is a tag looks at the first member still in play.
 const live=[body(1),body(2,['boss'],{visible:false}),body(3,['boss'])];
 assert.equal(conditionPass({type:'isVisible',targetRole:'tag',targetTag:'boss'},live[0],{entities:live,player:null}),false,'the first member decides');
});

test('win when the last enemy is gone: the whole flow through the Blueprint runtime',()=>{
 resetSequences();
 const referee=owner([{type:'setAnimation',value:'victoire'}],{event:'interval',interval:.01,conditions:[{type:'tagNoneLeft',key:'ennemis'}]});
 const a=body(2,['ennemis']),b=body(3,['ennemis']);
 for(let i=0;i<5;i++)tick([referee,a,b]);
 assert.equal(referee.animation,undefined);
 a.enabled=false;for(let i=0;i<5;i++)tick([referee,a,b]);
 assert.equal(referee.animation,undefined,'one enemy left');
 b.enabled=false;for(let i=0;i<5;i++)tick([referee,a,b]);
 assert.equal(referee.animation,'victoire');
});

test('WarScript: Tags.Has, Add, Remove on the object; Count and SetActive on the group',()=>{
 const me=body(1,['ennemis']),other=body(2,['ennemis']),coin=body(3,['ramassables']),ctx={entities:[me,other,coin]};
 const call=(method,...args)=>callTagsScript(me,ctx,method,args);
 assert.equal(call('Has','ennemis'),true);assert.equal(call('Has','boss'),false);
 assert.equal(call('Add','boss'),null);assert.deepEqual(me.tags,['ennemis','boss']);
 assert.equal(call('Remove','boss'),null);assert.deepEqual(me.tags,['ennemis']);
 assert.equal(call('Count','ennemis'),2);
 assert.equal(call('SetActive','ennemis',false),null);
 assert.deepEqual([me.enabled,other.enabled,coin.enabled],[false,false,undefined]);
 assert.equal(call('Count','ennemis'),0);
 assert.equal(call('SetActive','ennemis',true),null,'a disabled group can be switched back on');
 assert.equal(call('Count','ennemis'),2);
 for(const [method,args] of [['Has',[]],['Has',[7]],['Add',['']],['Count',['a','b']],['SetActive',['ennemis']],['SetActive',['ennemis','oui']],['Explode',['x']],['Add',['__proto__']]])assert.throws(()=>callTagsScript(me,ctx,method,args),/Tags\./,method);
 for(const method of tagScriptMethods)assert.ok(warScriptCalls.includes('Tags.'+method),'WarScript accepts Tags.'+method);
 const many=Array.from({length:MAX_TAG_TARGETS+40},(_,i)=>body(i+10,['foule']));
 callTagsScript(me,{entities:many},'SetActive',['foule',false]);
 assert.equal(many.filter(o=>o.enabled===false).length,MAX_TAG_TARGETS,'one call reaches a bounded number of objects');
});

test('the editor exposes tags: Inspector list, Blueprint target, Hierarchy filter, exported runtime',()=>{
 const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
 const inspector=read('../js/ui/inspector.js');
 assert.match(inspector,/setTags\(o,input\.value\.split\(','\)\)/);
 assert.match(inspector,/tagsOf\(o\)\.join\(', '\)/);
 const controls=read('../js/ui/blueprint-controls.js');
 assert.match(controls,/value:'tag',label:'Tous les objets portant un tag'/);
 assert.match(controls,/data\.targetTag=v/);
 // The tag filter moved into the shared matcher (ED.UI.04); the Hierarchy delegates to it.
 assert.match(read('../js/core/component-search.js'),/object\.tags\.join\(' '\)/);
 assert.match(read('../js/ui/hierarchy-view.js'),/createSearchMatcher/);
 assert.match(read('../js/core/war-script-runtime.js'),/name\.startsWith\('Tags\.'\)\)return callTagsScript\(entity,ctx,name\.slice\(5\),args,\{setActive:setActiveSelf\}\)/);
 assert.ok(read('../js/core/player-modules.js').includes('js/core/object-tags.js'),'the module ships in the exported player');
 assert.doesNotMatch(read('../js/core/object-tags.js'),/from '\.\.\/ui\/|localStorage|document\./);
});
