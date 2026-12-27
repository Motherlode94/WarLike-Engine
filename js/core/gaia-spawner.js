// Gaia spawner (GAIA.04 / GAIA.05): plants models of the Library — trees, rocks, bushes, ruins — over the terrains,
// following rules. The scene saves the rules only: instances are computed again from the seed and the terrain, so they
// follow every sculpt, road, lake and building, and a forest of thousands of trees weighs a few hundred bytes.
import {createGaiaPlanting,emptyRejections} from './gaia-planting.js';

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const num=(v,fallback,a,b)=>clamp(Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v):fallback,a,b);
export const SPAWNER_SCHEMA='warlike.gaia.spawner.v1';
export const SPAWNER_LAYERS=Object.freeze(['grass','soil','rock','sand','snow']);
export const SPAWNER_ITEMS=16,SPAWNER_CHUNK=32,SPAWNER_STRIDE=10;
export const SPAWNER_SHAPES=Object.freeze(['terrain','circle','rect']);
export const SPAWNER_COLLISIONS=Object.freeze(['none','trunk','full']);

export const defaultSpawnerRules=()=>({density:1.5,spacing:3,layers:['grass','soil'],slopeMin:0,slopeMax:30,heightMin:-1000,heightMax:9000,clusterSize:60,coverage:1,edge:4,roadMargin:2,waterMargin:1.5,objectMargin:1});
export function defaultGaiaSpawner(seed=1){return {schema:SPAWNER_SCHEMA,enabled:true,seed:Math.max(1,Math.round(Number(seed))||1),shape:'terrain',radius:40,width:80,depth:80,rules:defaultSpawnerRules(),items:[]}}
/** Settings within bounds, whatever was typed or saved. Null when the data belongs to another schema. */
export function gaiaSpawnerSettings(raw){
 if(!raw||typeof raw!=='object'||raw.schema!==SPAWNER_SCHEMA)return null;
 const d=defaultSpawnerRules(),r=raw.rules&&typeof raw.rules==='object'?raw.rules:{};
 const slopeMin=num(r.slopeMin,0,0,90),heightMin=num(r.heightMin,d.heightMin,-1000,9000);
 return {schema:SPAWNER_SCHEMA,...(typeof raw.biome==='string'&&raw.biome?{biome:raw.biome.slice(0,40)}:{}),...(raw.everywhere===true?{everywhere:true}:{}),enabled:raw.enabled!==false,seed:Math.round(num(raw.seed,1,1,999999)),shape:SPAWNER_SHAPES.includes(raw.shape)?raw.shape:'terrain',
  radius:num(raw.radius,40,1,2000),width:num(raw.width,80,1,4000),depth:num(raw.depth,80,1,4000),
  rules:{density:num(r.density,d.density,0,200),spacing:num(r.spacing,d.spacing,0,200),layers:Array.isArray(r.layers)?SPAWNER_LAYERS.filter(l=>r.layers.includes(l)):d.layers,
   slopeMin,slopeMax:Math.max(slopeMin,num(r.slopeMax,d.slopeMax,0,90)),heightMin,heightMax:Math.max(heightMin,num(r.heightMax,d.heightMax,-1000,9000)),
   clusterSize:num(r.clusterSize,d.clusterSize,2,2000),coverage:num(r.coverage,1,0,1),edge:num(r.edge,d.edge,0,200),
   roadMargin:num(r.roadMargin,d.roadMargin,0,50),waterMargin:num(r.waterMargin,d.waterMargin,0,50),objectMargin:num(r.objectMargin,d.objectMargin,0,50)},
  items:(Array.isArray(raw.items)?raw.items:[]).filter(i=>i&&typeof i.assetId==='string'&&i.assetId).slice(0,SPAWNER_ITEMS).map(i=>{const height=num(i.height,4,.05,200);return {assetId:i.assetId.slice(0,160),weight:num(i.weight,1,0,100),height,variation:num(i.variation,.25,0,.9),
   align:num(i.align,0,0,1),sink:num(i.sink,.02,0,.9),collide:SPAWNER_COLLISIONS.includes(i.collide)?i.collide:'none',footprint:num(i.footprint,.5,.02,20),wind:num(i.wind,0,0,2),draw:num(i.draw,clamp(height*110,60,900),10,4000),leaf:/^#[0-9a-f]{6}$/i.test(i.leaf)?i.leaf:''}})};
}
/** The colour of a material once planted: `leaf` recolours the foliage (green materials) and leaves trunks, stones and flowers alone. @param {number[]} color @param {string} leaf */
export function plantedColor(color,leaf){
 if(!leaf||!(color?.[1]>color?.[0]*1.5))return color;const shade=Math.min(1.3,Math.max(color[1],color[2])/.79);
 return [...[1,3,5].map(i=>parseInt(leaf.slice(i,i+2),16)/255*shade),color[3]??1];
}
/** What a model of the Library is, from its name: how high it stands, whether it blocks, whether the wind moves it. @param {any} asset */
export function spawnerItemFor(asset){
 const text=(String(asset?.id||'')+' '+String(asset?.name||'')).toLowerCase(),size=Array.isArray(asset?.placeSize)?asset.placeSize:[64,64,64],height=Math.max(.05,Number((size[1]/64).toFixed(2))),footprint=Number((Math.max(size[0],size[2])/Math.max(1,size[1])/2).toFixed(3));
 const plant=/flower|grass|mushroom|clover|fern|petal|plant|bush|reed/.test(text),tree=!plant&&/tree|pine|oak|birch|maple|palm|cactus/.test(text),rock=/rock|stone|boulder|pebble/.test(text);
 return {assetId:String(asset?.id||''),weight:1,height,variation:rock?.45:.25,align:rock?.8:plant?.5:0,sink:rock?.12:.02,collide:tree?'trunk':plant||height<.5?'none':'full',footprint,wind:plant?.5:tree?.06:0,draw:Math.round(clamp(height*110,60,900)),leaf:/^free-nature-kit-/.test(String(asset?.id||''))?'#579a3f':''};
}

export const spawnerCenter=o=>[(Number(o.x)||0)/64+(Number(o.w)||64)/128,(Number(o.y)||0)/64+(Number(o.depth3d??o.h)||64)/128];
/**
 * Everything the spawner plants, at once (tests, small scenes). The editor, the game, the physics and the NavMesh use the
 * chunks of gaia-planting.js, which only compute what is near or touched. @param {any} entity @param {any[]} entities
 */
export function spawnerInstances(entity,entities=[]){
 const planting=createGaiaPlanting(),result={items:gaiaSpawnerSettings(entity?.gaiaSpawner3d)?.items||[],chunks:/** @type {any[]} */([]),total:0,limited:false,terrains:/** @type {number[]} */([]),rejected:emptyRejections()};
 planting.sync(entities,[entity]);const plan=planting.plan(entity?.id);if(!plan)return result;result.terrains=plan.terrains.map(t=>t.id);
 for(const [cx,cz] of plan.chunkKeys()){const chunk=planting.chunk(plan,cx,cz);result.total+=chunk.count;result.limited||=chunk.limited;for(const k of Object.keys(result.rejected))result.rejected[k]+=chunk.rejected[k];
  for(const part of chunk.parts)result.chunks.push({item:part.item,count:part.count,data:part.data,center:chunk.center,radius:chunk.radius})}
 return result;
}
export const gaiaSpawners=entities=>(entities||[]).filter(o=>o?.gaiaSpawner3d&&o.enabled!==false&&gaiaSpawnerSettings(o.gaiaSpawner3d)?.enabled);
// ---- Biomes ready to plant: each is a few spawners made of models present in the Library.
const nature='free-nature-kit-',kit='warlike-kit2-';
const spec=(name,ids,rules,change={})=>({name,ids,rules,change});
export const gaiaBiomes=Object.freeze({
 temperate:{label:'Forêt tempérée',leaf:'#4f9440',spawners:[
  spec('Arbres',[kit+'oak-tree',nature+'tree-default',nature+'tree-oak',nature+'tree-detailed',nature+'tree-fat'],{density:2.2,spacing:3.6,slopeMax:30,coverage:.72,clusterSize:70},{height:6.5}),
  spec('Buissons et fleurs',[nature+'plant-bushdetailed',nature+'plant-bushlarge',nature+'flower-purplea',nature+'flower-yellowa',nature+'flower-reda',nature+'grass-large'],{density:7,spacing:1.1,slopeMax:34,coverage:.6,clusterSize:26}),
  spec('Rochers',[nature+'rock-larged',nature+'rock-largef',nature+'rock-smallh',kit+'boulder'],{density:.45,spacing:5,slopeMax:60,layers:['grass','soil','rock']}),
  spec('Bois mort',[kit+'fallen-log',nature+'stump-old',nature+'mushroom-redgroup'],{density:.5,spacing:6,slopeMax:22,coverage:.6,clusterSize:40})]},
 pine:{label:'Forêt de sapins',leaf:'#2f6e40',spawners:[
  spec('Sapins',[kit+'pine-tree',nature+'tree-pinetalla-detailed',nature+'tree-pinetallb-detailed',nature+'tree-pinedefaulta',nature+'tree-pinerounda'],{density:3,spacing:3,slopeMax:38,coverage:.78,clusterSize:80,layers:['grass','soil','snow']},{height:8}),
  spec('Rochers',[nature+'stone-talla',nature+'stone-largeb',nature+'stone-largef',kit+'boulder'],{density:.7,spacing:4,slopeMax:70,layers:['grass','soil','rock','snow']}),
  spec('Sous-bois',[nature+'plant-bush',nature+'stump-round',nature+'log',nature+'mushroom-tangroup'],{density:3,spacing:1.5,slopeMax:30,coverage:.5,clusterSize:30})]},
 autumn:{label:'Forêt d’automne',leaf:'#6d8f3a',spawners:[
  spec('Arbres',[nature+'tree-default-fall',nature+'tree-oak-fall',nature+'tree-detailed-fall',nature+'tree-fat-fall',nature+'tree-cone-fall'],{density:2.3,spacing:3.6,slopeMax:30,coverage:.75,clusterSize:70},{height:6.5}),
  spec('Sol',[nature+'mushroom-redgroup',nature+'log',nature+'stump-old',nature+'plant-bush'],{density:3,spacing:1.6,slopeMax:28,coverage:.55,clusterSize:30})]},
 tropical:{label:'Jungle tropicale',leaf:'#3f9a3d',spawners:[
  spec('Palmiers',[nature+'tree-palmdetailedtall',nature+'tree-palmbend',nature+'tree-palmtall',nature+'tree-palmshort',nature+'tree-palmdetailedshort'],{density:2.6,spacing:3,slopeMax:32,coverage:.8,clusterSize:60,layers:['grass','soil','sand']},{height:7.5}),
  spec('Végétation basse',[nature+'plant-flattall',nature+'plant-bushlarge',nature+'grass-leafslarge',nature+'flower-redb',nature+'flower-purpleb'],{density:14,spacing:.8,slopeMax:36,coverage:.75,clusterSize:24}),
  spec('Rochers',[nature+'stone-largeb',nature+'stone-largef'],{density:.4,spacing:5,slopeMax:60,layers:['grass','soil','rock','sand']})]},
 desert:{label:'Désert',leaf:'#6b9445',spawners:[
  spec('Cactus',[nature+'cactus-tall',nature+'cactus-short'],{density:.5,spacing:5,slopeMax:22,coverage:.65,clusterSize:60,layers:['sand','soil','grass']},{height:2.6}),
  spec('Rochers',[nature+'rock-talla',nature+'rock-tallb',nature+'rock-largee',nature+'rock-largec',nature+'rock-smallflata'],{density:.8,spacing:4,slopeMax:70,coverage:.7,clusterSize:50,layers:['sand','soil','rock','grass']},{height:2})]},
 meadow:{label:'Prairie fleurie',leaf:'#64a848',spawners:[
  spec('Fleurs et herbes',[nature+'flower-purplea',nature+'flower-yellowb',nature+'flower-redc',nature+'grass',nature+'grass-large',nature+'plant-flatshort'],{density:22,spacing:.6,slopeMax:30,coverage:.6,clusterSize:18}),
  spec('Arbres isolés',[kit+'oak-tree',nature+'tree-oak'],{density:.12,spacing:16,slopeMax:20},{height:7}),
  spec('Pierres',[nature+'stone-smallh',nature+'stone-largec'],{density:.25,spacing:7,slopeMax:50,layers:['grass','soil','rock']})]},
 mountain:{label:'Haute montagne',leaf:'#336b45',spawners:[
  spec('Sapins clairsemés',[kit+'pine-tree',nature+'tree-pinetalla',nature+'tree-pinesmallb'],{density:1.6,spacing:3.5,slopeMax:44,coverage:.62,clusterSize:60,layers:['grass','soil','snow']},{height:6}),
  spec('Éboulis',[nature+'stone-talla',nature+'stone-tallb',nature+'stone-largeb',nature+'stone-largef',nature+'stone-smallh'],{density:2.2,spacing:2.4,slopeMax:75,coverage:.65,clusterSize:40,layers:['rock','snow','soil','grass']})]}
});
export const gaiaBiomeIds=Object.freeze(Object.keys(gaiaBiomes));
/** Leaf colour of a ready-made biome. @param {string} id */
export const biomeLeaf=id=>gaiaBiomes[id]?.leaf||'';
/** The spawners of a biome. `assetFor(id)` reads the Library; models it does not have are left out. @param {string} id @param {(id:string)=>any} assetFor */
export function biomeSpawners(id,assetFor,seed=1){
 const biome=gaiaBiomes[id];if(!biome)throw Error('Biome Gaia inconnu : '+id);
 return biome.spawners.map((s,k)=>{
  const items=s.ids.map(a=>assetFor(a)).filter(Boolean).map(a=>{const item=spawnerItemFor(a);if(item.leaf)item.leaf=biome.leaf;if(s.change.height&&item.height>1){item.height=Number((item.height*s.change.height/Math.max(3,item.height)).toFixed(2));item.draw=Math.round(clamp(item.height*110,60,900))}return item});
  return {name:s.name,spawner:{...defaultGaiaSpawner(seed+k*17),rules:{...defaultSpawnerRules(),...s.rules},items}};
 }).filter(s=>s.spawner.items.length);
}
/** A GameObject that carries a spawner (an empty one, as in Unity). @param {number} id @param {string} name @param {any} spawner */
export const spawnerEntity=(id,name,spawner,at=[0,0],parentId=null)=>({id,name,type:'object',x:at[0]*64-32,y:at[1]*64-32,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,color:'#7fd08a',visible:false,collision3d:false,solid2d:false,solid3d:false,parentId,gaiaSpawner3d:spawner});
