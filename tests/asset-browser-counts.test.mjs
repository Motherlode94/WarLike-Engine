import test from 'node:test';
import assert from 'node:assert/strict';
import {uniqueAssets,filterAssetRecords,paginateAssets,assetStateGroups,visibleAssetRecords,collectionPacks,warlikeFolderGroups} from '../js/core/asset-browser.js';
import {freeModels3d} from '../js/assets/free-game-assets.js';
import {quaterniusModels3d} from '../js/assets/quaternius-game-assets.js';
import {prefabsForMode,savePrefab,readPrefabs,updatePrefab} from '../js/core/prefab-library.js';
const models=[...freeModels3d,...quaterniusModels3d];
test('every included model is reachable once through library pages and counts match the cards',()=>{
 const assets=uniqueAssets(models),ids=[];
 for(let page=1;page<=Math.ceil(assets.length/48);page++){const r=paginateAssets(assets,{page});ids.push(...r.items.map(a=>a.id));assert.equal(r.visible,r.end-r.start+1);assert.equal(r.total,assets.length)}
 assert.equal(ids.length,models.length);assert.equal(new Set(ids).size,models.length);assert.deepEqual(ids,models.map(a=>a.id));
});
test('category, author, animation and accent-insensitive search counts use the same records',()=>{
 for(const category of new Set(models.map(a=>a.category))){const expected=models.filter(a=>a.category===category&&a.author==='Quaternius'&&a.animationClips?.length>0),found=filterAssetRecords(models,{category,author:'Quaternius',animated:true});assert.deepEqual(found,expected);const page=paginateAssets(found);assert.equal(page.total,found.length);assert.equal(page.visible,Math.min(48,expected.length))}
 assert.equal(filterAssetRecords([{id:'a',name:'Épée dorée'},{id:'b',name:'Épée bleue'}],{query:'epee doree'}).length,1);
});
test('empty filters, changed page sizes, stale pages and duplicate IDs remain consistent',()=>{
 assert.deepEqual(uniqueAssets([{id:'a'},null,{id:'a'},{id:'b'}]).map(a=>a.id),['a','b']);
 const rows=Array.from({length:55},(_,i)=>({id:String(i)}));const last=paginateAssets(rows,{page:200,size:48});assert.equal(last.page,2);assert.equal(last.start,49);assert.equal(last.end,55);assert.equal(last.visible,7);
 const wide=paginateAssets(rows,{page:2,size:96});assert.equal(wide.page,1);assert.equal(wide.visible,55);
 const empty=paginateAssets([],{page:9});assert.equal(empty.start,0);assert.equal(empty.end,0);assert.equal(empty.visible,0);assert.equal(empty.page,1);
});
test('saved prefab counters and lists share 2D/3D compatibility and update notifications',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};let changes=0;globalThis.document={dispatchEvent:e=>{assert.equal(e.type,'warlike:prefabs');changes++}};
 try{const two=savePrefab({id:1,name:'Sprite',type:'prefab',x:0,y:0},storage,{mode:'2d'});const three=savePrefab({id:2,name:'Lampe',type:'object',x:0,y:0},storage,{mode:'3d'});assert.deepEqual(prefabsForMode(readPrefabs(storage),'2d').map(p=>p.id),[two.id]);assert.deepEqual(prefabsForMode(readPrefabs(storage),'3d').map(p=>p.id),[three.id]);updatePrefab({...three,name:'Lampe modifiée'},storage);assert.equal(changes,3);assert.equal(prefabsForMode(readPrefabs(storage),'3d')[0].name,'Lampe modifiée');assert.equal(prefabsForMode([{id:'old',components:{type:'mesh3d'}}],'3d').length,1)}finally{delete globalThis.document}
});

test('WarLike damage variants group without mutating historical IDs or mixing views',()=>{
 const master={id:'warlike-car',author:'WarLike',pack:'cars',view:'iso',states:{damaged:{url:'wreck.png'},damagedLight:{url:'light.png'}}};
 const wreck={id:master.id+'-damaged',author:master.author,pack:master.pack,view:master.view,spriteUrl:'wreck.png'};
 const other={...wreck,id:master.id+'-damaged-light',view:'side',spriteUrl:'light.png'};
 const rows=[wreck,master,other];
 const groups=assetStateGroups(rows);
 assert.deepEqual(groups.map(g=>g.asset.id),[master.id,other.id]);
 assert.deepEqual(groups[0].variants.map(v=>v.asset.id),[master.id,wreck.id]);
 assert.deepEqual(uniqueAssets(rows),rows);
 assert.deepEqual(visibleAssetRecords([wreck]),[wreck]);
 assert.equal(assetStateGroups([{id:'car',author:'Other'},{id:'car-damaged',author:'Other'}]).length,2);
});

test('WarLike folders use canonical packs once and nest legacy subsets',()=>{
 const kit=[{id:'house',pack:'originals-kit2',packName:'WarLike Originals · Kit 2',category:'Buildings'},{id:'tree',pack:'originals-kit2',packName:'WarLike Originals · Kit 2',category:'Nature'}];
 const tactical=[{id:'tank',pack:'tactical-pack',packName:'WarLike Tactical Pack',category:'Vehicles'}];
 const vehicles=[{id:'car',pack:'warlike-civilian-vehicles',packName:'WarLike Originals · Voitures civiles',category:'Vehicles'}];
 const rows=[...kit,...tactical,...vehicles];
 const aliases=[{id:'warlike-kit2-3d',mode:'3d',assets:()=>kit},{id:'warlike-kit2-3d-nature',mode:'3d',assets:()=>[kit[1]]},{id:'warlike-tactical-pack',mode:'3d',assets:()=>tactical},{id:'warlike-tactical-Ground',mode:'3d',assets:()=>tactical},{id:'warlike-registry-all-3d',mode:'3d',assets:()=>rows}];
 const groups=warlikeFolderGroups([...aliases,...collectionPacks(rows,'3d')]);
 const items=groups.flatMap(g=>g.items);
 assert.equal(items.length,3);
 assert.equal(new Set(items.map(i=>i.pack.id)).size,3);
 assert.deepEqual(items.flatMap(i=>i.pack.assets()).map(a=>a.id).sort(),rows.map(a=>a.id).sort());
 assert.deepEqual(items.find(i=>i.label==='Kit 2').children.map(p=>p.id),['warlike-kit2-3d-nature']);
 assert.deepEqual(items.find(i=>i.label==='Tactical Pack').children.map(p=>p.id),['warlike-tactical-Ground']);
 assert.equal(groups.find(g=>g.id==='vehicles').items[0].label,'Voitures civiles');
 const sprites=[{id:'side',pack:'originals-kit2-side',packName:'WarLike Originals · Kit 2 · Profil',category:'Nature'},{id:'iso',pack:'originals-kit2-iso',packName:'WarLike Originals · Kit 2 · Isométrique',category:'Nature'}];
 const spriteGroups=warlikeFolderGroups(collectionPacks(sprites,'2d'));
 assert.equal(spriteGroups[0].items.length,1,'side/iso views share one collection folder');
 assert.equal(spriteGroups[0].items[0].label,'Kit 2');
 assert.deepEqual(spriteGroups[0].items[0].pack.assets().map(a=>a.id),['side','iso']);
 assert.deepEqual(spriteGroups[0].items[0].children.map(p=>[p.id,p.label]),[['warlike-collection-2d-originals-kit2-side','Profil'],['warlike-collection-2d-originals-kit2-iso','Isométrique']]);
});

test('mixed category collections retain explicit VEH, weapons and infrastructure families in both modes',()=>{
 const vehicles=["warlike-civilian-vehicles","warlike-racing-vehicles","warlike-motorcycles","warlike-logistics-vehicles","warlike-construction-vehicles","warlike-agricultural-vehicles","warlike-emergency-vehicles","warlike-civil-aircraft","warlike-civil-ships","warlike-rail-expansion","warlike-military-expansion","warlike-scifi-vehicles","warlike-rail","warlike-airport","warlike-military-armor","warlike-military-land","warlike-military-aircraft","warlike-military-ships","warlike-military-drones","warlike-military-artillery"];
 const cases=[...vehicles.map(key=>[key,'vehicles']),['warlike-military-weapons','weapons'],['warlike-creatures-props','weapons'],['warlike-military-structures','environment']];
 for(const mode of ['3d','2d']){
  const records=cases.flatMap(([key],i)=>['Props','Buildings'].map((category,j)=>({id:mode+'-'+i+'-'+j,pack:key+(mode==='2d'?'-iso':''),packName:key==='warlike-military-land'?'WarLike Originals · Véhicules terrestres':key,category})));
  const groups=warlikeFolderGroups(collectionPacks(records,mode));
  for(const [key,family] of cases)assert.ok(groups.find(g=>g.id===family).items.some(item=>item.pack.assets()[0].pack===key+(mode==='2d'?'-iso':'')),key);
  assert.equal(groups.flatMap(g=>g.items.flatMap(item=>item.pack.assets())).length,records.length);
  assert.equal(groups.find(g=>g.id==='vehicles').items.find(i=>i.pack.assets()[0].pack.startsWith('warlike-military-land')).label,'Véhicules terrestres militaires');
 }
});
