import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReferenceIndex,referencesTo,assetsUsedBy,missingReferences,deleteWarning,renameReference,prefabCycles,exportAssetList,visitReferences} from '../js/core/asset-references.js';

const sceneA={id:'a',name:'CENDRE-01',entities:[
 {id:1,assetId:'warlike-kit2-barracks',model3dId:'warlike-kit2-barracks',scripts:['Hud','Unit'],warScripts:[{scriptId:'s1',values:{faction:'RDC'}}],animatorGraph:{states:[{clip:'idle',blend:[{clip:'walk'}]}]}},
 {id:2,assetId:'cube',audioClip:'boom',baseColorTexture:'rock'}
]};
const sceneB={id:'b',name:'Menu',entities:[{id:9,assetId:'cube',environmentHdri:'sky1'}]};
const index=buildReferenceIndex([sceneA,sceneB]);

test('each scene lists the assets it uses, with the entities and field paths',()=>{
 const used=assetsUsedBy(index,'a').map(r=>r.kind+':'+r.id);
 for(const expect of ['asset:cube','model:warlike-kit2-barracks','script:Hud','script:s1','clip:walk','audio:boom','texture:rock'])assert.ok(used.includes(expect),expect);
 assert.deepEqual(assetsUsedBy(index,'b').map(r=>r.kind+':'+r.id),['asset:cube','hdri:sky1']);
 const clip=referencesTo(index,'clip','walk')[0];assert.equal(clip.entityId,1);assert.match(clip.path,/animatorGraph.*clip/);
 assert.deepEqual(assetsUsedBy(index,'zzz'),[]);
});

test('reverse references span scenes',()=>{
 const users=referencesTo(index,'asset','cube');
 assert.deepEqual(users.map(u=>u.sceneId+'/'+u.entityId).sort(),['a/2','b/9']);
 assert.deepEqual(referencesTo(index,'asset','nothing'),[]);
});

test('missing resources are reported against the catalogue the caller provides',()=>{
 const known=new Set(['asset:cube','asset:warlike-kit2-barracks','model:warlike-kit2-barracks','script:Hud','script:Unit','script:s1','clip:idle','clip:walk','audio:boom','texture:rock','hdri:sky1']);
 assert.deepEqual(missingReferences(index,(k,i)=>known.has(k+':'+i)),[]);
 known.delete('audio:boom');known.delete('hdri:sky1');
 const missing=missingReferences(index,(k,i)=>known.has(k+':'+i));
 assert.deepEqual(missing.map(m=>m.kind+':'+m.id),['audio:boom','hdri:sky1']);assert.equal(missing[0].users[0].entityId,2);
});

test('deleting a used asset warns with scene names; an unused one does not',()=>{
 const warning=deleteWarning(index,'asset','cube','Cube');
 assert.match(warning,/Cube/);assert.match(warning,/2 référence\(s\) dans 2 scène\(s\)/);assert.match(warning,/CENDRE-01, Menu/);
 assert.equal(deleteWarning(index,'asset','unused'),null);
});

test('rename keeps the links: every reference of that kind and id is rewritten, nothing else',()=>{
 const entities=JSON.parse(JSON.stringify([...sceneA.entities,...sceneB.entities]));
 assert.equal(renameReference(entities,'asset','cube','cube-v2'),2);
 assert.equal(entities[1].assetId,'cube-v2');assert.equal(entities[2].assetId,'cube-v2');
 assert.equal(entities[0].assetId,'warlike-kit2-barracks','other ids untouched');
 assert.equal(renameReference(entities,'script','Hud','HudV2'),1);assert.deepEqual(entities[0].scripts,['HudV2','Unit']);
 assert.equal(renameReference(entities,'model','cube','x'),0,'a script or asset id is never renamed through another kind');
 const after=buildReferenceIndex([{id:'a',entities}]);assert.equal(referencesTo(after,'asset','cube').length,0);assert.equal(referencesTo(after,'asset','cube-v2').length,2);
});

test('prefab cycles are reported once, self references included',()=>{
 assert.deepEqual(prefabCycles([{id:'a',nested:['b']},{id:'b',nested:['c']},{id:'c',nested:[]}]),[]);
 const c=prefabCycles([{id:'a',nested:['b']},{id:'b',nested:['c']},{id:'c',nested:['a']},{id:'d',nested:['d']},{id:'e',nested:['missing']}]);
 assert.equal(c.length,2);assert.deepEqual(c.find(x=>x.includes('a')),['a','b','c','a']);assert.deepEqual(c.find(x=>x.includes('d')),['d','d']);
});

test('the export list names each asset once with the scenes that need it and flags absent ones',()=>{
 const list=exportAssetList(index,(k,i)=>!(k==='audio'&&i==='boom'));
 const cube=list.find(r=>r.id==='cube'&&r.kind==='asset');assert.deepEqual(cube.scenes.sort(),['a','b']);
 assert.equal(list.find(r=>r.id==='boom').present,false);
 assert.equal(list.filter(r=>r.id==='cube').length,1);
});

test('hostile data: deep nesting, huge arrays, cycles and non-string ids are ignored safely',()=>{
 const deep={};let node=deep;for(let i=0;i<50;i++){node.child={assetId:'deep'+i};node=node.child.next={}}
 const seen=[];visitReferences(deep,(k,i)=>seen.push(i));assert.ok(seen.length>0&&seen.length<=9);
 const big={scripts:Array.from({length:5000},(_,i)=>'s'+i),assetId:'ok'};const got=[];visitReferences(big,(k,i)=>got.push(i));assert.equal(got.length,2001);
 visitReferences({assetId:42,model3dId:'',scriptId:null,clip:{}},()=>assert.fail('not references'));
});
