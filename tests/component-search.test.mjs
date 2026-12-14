import test from 'node:test';
import assert from 'node:assert/strict';
import {hierarchyRows} from '../js/core/hierarchy-rows.js';
import {createHierarchySearch} from '../js/ui/hierarchy-search.js';
import {registerWarLikeComponent} from '../js/core/component-definitions.js';
import {unregisterComponentManifest} from '../js/core/component-registry.js';
import {parseSearchQuery,createSearchMatcher,objectComponents} from '../js/core/component-search.js';

const defs=[{id:'rigidbody3d',name:'Rigidbody 3D'},{id:'collider3d',name:'Collider 3D'},{id:'light',name:'Lumière'},{id:'sequence',name:'Séquence'}];
const world=[
 {id:1,name:'Caserne RDC',hierarchyGroup:'Bâtiments',tags:['Building'],layer:'Default',collider3d:{shape:'box',isTrigger:false}},
 {id:2,name:'Camion',hierarchyGroup:'Véhicules',tags:['Vehicle','Enemy'],layer:'Units',rigidbody3d:{mass:12,drag:0.1},collider3d:{shape:'capsule'}},
 {id:3,name:'Soleil',tags:[],light:{intensity:2}},
 {id:4,name:'Garde',tags:['Enemy'],layer:'Units',rigidbody3d:{mass:80},sequence:{steps:[]}}
];
const ids=(query,list=world)=>list.filter(createSearchMatcher(query,defs)).map(o=>o.id);
// The former filter, verbatim.
const legacy=(query,list=world)=>{const q=query.trim().toLocaleLowerCase('fr');return list.filter(object=>!q||(object.name+' '+(object.hierarchyGroup||'')+' '+(Array.isArray(object.tags)?object.tags.join(' '):'')).toLocaleLowerCase('fr').includes(q)).map(o=>o.id)};

test('a query without prefix behaves exactly like the former name / group / tag filter',()=>{
 for(const q of ['','caserne','  camion ','bâtiments','enemy','vehicle enemy','xyz','a:b','http://x','Garde'])assert.deepEqual(ids(q),legacy(q),JSON.stringify(q));
});

test('component search by id or display name, with navigation-ready ids',()=>{
 assert.deepEqual(ids('c:rigidbody'),[2,4]);
 assert.deepEqual(ids('comp:collider'),[1,2]);
 assert.deepEqual(ids('has:lumière'),[3]);
 assert.deepEqual(ids('c:RIGIDBODY'),[2,4],'case-insensitive');
 assert.deepEqual(ids('c:sequence'),[4]);
 assert.deepEqual(ids('c:nothing'),[]);
});

test('tag, layer and property searches',()=>{
 assert.deepEqual(ids('t:enemy'),[2,4]);
 assert.deepEqual(ids('tag:build'),[1]);
 assert.deepEqual(ids('l:units'),[2,4]);
 assert.deepEqual(ids('layer:default'),[1,3],'a missing layer counts as Default, like the row label');
 assert.deepEqual(ids('p:mass'),[2,4]);
 assert.deepEqual(ids('p:mass=80'),[4]);
 assert.deepEqual(ids('prop:shape=capsule'),[2]);
 assert.deepEqual(ids('p:intensity'),[3]);
 assert.deepEqual(ids('p:mass=999'),[]);
});

test('filters combine with each other and with free text (AND)',()=>{
 assert.deepEqual(ids('c:rigidbody t:enemy'),[2,4]);
 assert.deepEqual(ids('c:rigidbody l:units p:mass=80'),[4]);
 assert.deepEqual(ids('c:collider camion'),[2]);
 assert.deepEqual(ids('c:collider t:enemy'),[2]);
 assert.deepEqual(ids('c:light t:enemy'),[]);
});

test('parser: prefix needs a value; unknown prefixes stay text',()=>{
 assert.deepEqual(parseSearchQuery('c:').filters,[]);
 assert.equal(parseSearchQuery('c:').text,'c:');
 assert.deepEqual(parseSearchQuery('c:rb t:x foo').filters.map(f=>f.kind),['component','tag']);
 assert.equal(parseSearchQuery('c:rb foo bar').text,'foo bar');
 assert.equal(parseSearchQuery('zz:rb').filters.length,0);
 assert.deepEqual(parseSearchQuery('p:a=b').filters[0],{kind:'property',key:'a',value:'b',hasValue:true});
});

test('a compiled matcher follows live component and tag changes',()=>{
 const list=world.map(o=>({...o}));
 const matcher=createSearchMatcher('c:rigidbody',defs);
 assert.deepEqual(list.filter(matcher).map(o=>o.id),[2,4]);
 list[0].rigidbody3d={mass:1};assert.deepEqual(list.filter(matcher).map(o=>o.id),[1,2,4],'a new component is found');
 delete list[1].rigidbody3d;assert.deepEqual(list.filter(matcher).map(o=>o.id),[1,4],'a removed one is dropped');
 const tagged=createSearchMatcher('t:boss',defs);list[2].tags=['Boss'];assert.deepEqual(list.filter(tagged).map(o=>o.id),[3]);
 list[2].tags=[];assert.deepEqual(list.filter(tagged).map(o=>o.id),[]);
 assert.deepEqual(objectComponents(world[3],defs).map(d=>d.id),['rigidbody3d','sequence']);
});

test('10 000 objects: combined queries return the exact intersection without writing data',()=>{
 const big=Array.from({length:10000},(_,i)=>({id:i+1,name:'Objet '+i,tags:i%7===0?['Enemy']:[],layer:i%3===0?'Units':'Default',...(i%5===0?{rigidbody3d:{mass:i}}:{})}));
 const matcher=createSearchMatcher('c:rigidbody t:enemy l:units',defs);
 let t=performance.now();const first=big.filter(matcher).length;const cold=performance.now()-t;
 t=performance.now();big.filter(matcher);const warm=performance.now()-t;
 assert.equal(first,big.filter(o=>o.id%1===0&&(o.id-1)%35===0&&(o.id-1)%3===0).length);
 console.log(`# 10000 objects: cold ${cold.toFixed(1)} ms, warm ${warm.toFixed(1)} ms, ${first} matches`);
 assert.equal(big[0].rigidbody3d.mass,0);assert.equal(big.length,10000);
});

test('component matches retain only their ancestors through closed groups and branches',()=>{
 const objects=[{id:1,name:'Root',hierarchyGroup:'Végétation'},{id:2,parentId:1,name:'Other'},{id:3,parentId:1,name:'Match',rigidbody3d:{mass:3}}],folds={'object:1':false,'Végétation':false};
 const before=JSON.stringify(objects),view=hierarchyRows(objects,{query:'c:rigidbody',folds,matches:createSearchMatcher('c:rigidbody',defs)});
 assert.deepEqual(view.ids,[1,3]);assert.deepEqual([...view.directMatches],[3]);assert.equal(folds['object:1'],false);assert.equal(JSON.stringify(objects),before);
});
test('quoted component/property values, accents and apostrophes compose with prefixes',()=>{
 assert.deepEqual(ids('c:"Rigidbody 3D"'),[2,4]);assert.deepEqual(ids('c:"Rigidbody   3D"'),[2,4]);assert.deepEqual(ids('c:"   "'),[]);assert.deepEqual(ids('c:"Rigidbody 3D" p:mass="12"'),[2]);
 assert.deepEqual(ids('has:lumiere'),[3]);assert.deepEqual(ids("c:rigidbody L'aventurier",[{id:9,name:"L'aventurier",rigidbody3d:{}}]),[9]);
 assert.deepEqual(ids('c:"unterminated'),[]);assert.deepEqual(ids('constructor:rigidbody'),[]);
});
test('presence requires owned data, includes disabled components and excludes empty lists',()=>{
 const inherited=Object.create({rigidbody3d:{}}),disabled={rigidbody3d:{enabled:false}};
 assert.equal(createSearchMatcher('c:rigidbody',defs)(inherited),false);assert.equal(createSearchMatcher('c:rigidbody',defs)(disabled),true);
 assert.equal(createSearchMatcher('c:warScripts',[{id:'warScripts'}])({warScripts:[]}),false);
});
test('stored property filters read current values and ignore runtime/private caches',()=>{
 const object={name:'Thing',rigidbody3d:{mass:3,runtime:{mass:9},_cache:1},_internal:4,runtime:{mass:9}},matcher=createSearchMatcher('p:mass=3',defs);
 assert.equal(matcher(object),true);object.rigidbody3d.mass=4;assert.equal(matcher(object),false);
 for(const q of ['p:_cache','p:_internal','p:runtime','p:constructor'])assert.equal(createSearchMatcher(q,defs)(object),false);
});
test('scene descriptors find flat components, named scripts, native data and missing plugins',()=>{
 const project={scripts:[{id:'wls',name:'Hero.wls'},{id:'js',name:'Agent.js'}]},objects=[
 {name:'Sun',type:'object',lightType:'point'},{name:'Silent',audioEnabled:false},
 {warScripts:[{scriptId:'wls',values:{speed:7},enabled:false}]},{webScripts:[{scriptId:'js'}]},
 {csharpComponents:[{kind:'Rigidbody',mass:8}]},{pluginComponents:{lostProbe:{pack:'lost'}},lostProbe:{power:5}}];
 const found=q=>objects.map((o,i)=>createHierarchySearch(q,'3d',project)(o)?i:null).filter(i=>i!==null);
 assert.equal(createHierarchySearch('c:rigidbody3d','2d',project)({rigidbody3d:{enabled:false}}),true,'unsupported-mode data is still discoverable');
 assert.deepEqual(found('c:lumiere'),[0]);assert.deepEqual(found('c:audio'),[1]);assert.deepEqual(found('c:Hero'),[2]);assert.deepEqual(found('c:Agent'),[3]);
 assert.deepEqual(found('c:Rigidbody p:mass=8'),[4]);assert.deepEqual(found('c:lostProbe'),[5]);assert.deepEqual(found('p:speed=7'),[2]);
 project.scripts[0].name='Renamed.wls';assert.deepEqual(found('c:Hero'),[]);assert.deepEqual(found('c:Renamed'),[2]);
});
test('the descriptor cache follows registry changes without mutating older scene data',()=>{
 const object={id:1,name:'Existing',searchProbe:{power:4}},before=JSON.stringify(object),project={scripts:[]};
 assert.equal(createHierarchySearch('c:MagicProbe','2d',project)(object),false);
 const id=registerWarLikeComponent({id:'searchProbe',name:'MagicProbe',category:'Tests',supportedModes:['2d'],defaults:{power:1},properties:{power:{type:'number'}}});
 try{assert.equal(createHierarchySearch('c:MagicProbe','2d',project)(object),true)}finally{unregisterComponentManifest(id)}
 assert.equal(createHierarchySearch('c:MagicProbe','2d',project)(object),false);assert.equal(JSON.stringify(object),before);
});
