// Gaia worlds in one action (GAIA.01 / GAIA.03 / GAIA.10): relief, colours, lake and planted biome, from one seed.
// Built from the existing tools only (relief generator, automatic paint, lakes, spawners): everything stays editable.
import {generateTerrainRelief,autoPaintTerrain,terrainBiomeSettings,terrainNatureLook} from './gaia-terrain-generator.js';
import {createLake,lakeEntity,refreshWaterFootprint,lakeMesh} from './gaia-water.js';
import {defaultVolume} from './volume.js';
import {biomeSpawners,spawnerEntity,gaiaBiomes} from './gaia-spawner.js';
export const gaiaWorlds=Object.freeze({
 temperate:{label:'Vallée boisée',terrain:'temperate',biome:'temperate',relief:{preset:'hills',ratio:.09},lake:true},
 pine:{label:'Forêt de sapins',terrain:'temperate',biome:'pine',relief:{preset:'valley',ratio:.2},lake:true},
 autumn:{label:'Collines d’automne',terrain:'temperate',biome:'autumn',relief:{preset:'hills',ratio:.09},lake:true},
 meadow:{label:'Grande prairie',terrain:'temperate',biome:'meadow',relief:{preset:'hills',ratio:.04},lake:false},
 tropical:{label:'Île tropicale',terrain:'tropical',biome:'tropical',relief:{preset:'island',ratio:.12},sand:.1,lake:false},
 desert:{label:'Désert',terrain:'desert',biome:'desert',relief:{preset:'hills',ratio:.06},haze:'#dccfb4',lake:false},
 mountain:{label:'Haute montagne',terrain:'alpine',biome:'mountain',relief:{preset:'mountains',ratio:.3},snow:.62,lake:false}
});
export const gaiaWorldIds=Object.freeze(Object.keys(gaiaWorlds));
/** Distance fog for a landscape of this size, in metres. @param {number} size */
export const worldHaze=size=>({fog:true,fogMode:'linear',fogStart:Math.round(size*.7),fogEnd:Math.round(size*5),fogSky:0});
/** The lowest ground away from the borders: where water gathers. */
function basin(t){
 const n=t.resolution,a=Math.floor(n*.22),b=Math.ceil(n*.78);let best=null;
 for(let z=a;z<b;z++)for(let x=a;x<b;x++){const h=t.heights[z*n+x]*t.height;if(!best||h<best.h)best={h,x:t.offsetX+(x/(n-1)-.5)*t.size,z:t.offsetZ+(z/(n-1)-.5)*t.size}}
 return best;
}
/**
 * The objects of a new world, ready to be added to the scene: terrain, lake, and the biome's spawners under a group.
 * @param {string} id @param {{size?:number,seed?:number,firstId:number,center?:number[],assetFor:(id:string)=>any}} options
 */
export function createGaiaWorld(id,{size=240,seed=1,firstId,center=[0,0],assetFor}){
 const world=gaiaWorlds[id];if(!world)throw Error('Monde Gaia inconnu : '+id);
 size=Math.round(Math.min(1000,Math.max(40,Number(size)||240)));let next=firstId;
 const settings=terrainBiomeSettings(world.terrain,{size}),height=Math.min(320,Math.max(2,Math.round(size*world.relief.ratio)));
 const terrain={id:next++,name:'Terrain · '+world.label,type:'mesh3d',assetId:'primitive-platform',shape:'box',meshShape:'slab',x:(center[0]-size/2)*64,y:(center[1]-size/2)*64,w:size*64,h:16,depth3d:size*64,elevation3d:0,rotation:0,color:'#6f9a55',visible:true,collision3d:true,solid3d:true,parentId:null,layer:'Ground',
  terrainNature3d:terrainNatureLook({seed,blendRadius:1,enabled:true})};
 generateTerrainRelief(terrain,{preset:world.relief.preset,size,height,seed,detail:.4,erosion:.45,terraces:0});
 autoPaintTerrain(terrain,{...settings.paint,...(world.snow?{snowLine:world.snow}:{}),...(world.sand?{sandHeight:height*world.sand}:{})});
 const entities=[terrain];
 if(world.lake)try{
  const low=basin(terrain.terrainHeightfield),lake=createLake({x:low.x,z:low.z,level:low.h+Math.max(.8,height*.1),radius:Math.max(12,size*.16),style:'clear',temperature:settings.world.temperature});
  if(lakeMesh(lake,[terrain]).flooded){const o=refreshWaterFootprint(lakeEntity(next,lake),[terrain]);next++;entities.push(o)}
 }catch{/* no hollow deep enough on this seed: a world without a lake */}
 const group={id:next++,name:'Biome · '+gaiaBiomes[world.biome].label,type:'object',x:center[0]*64-32,y:center[1]*64-32,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,color:'#7fd08a',visible:false,collision3d:false,solid2d:false,solid3d:false,parentId:null};
 entities.push(group);
 for(const s of biomeSpawners(world.biome,assetFor,seed))entities.push(spawnerEntity(next++,s.name,s.spawner,center,group.id));
 // The default distance haze is made for small scenes and turns a landscape grey: the world brings its own, to its scale.
 entities.push({...group,id:next++,name:'Atmosphère · '+world.label,color:'#8bb8e8',volume:{...defaultVolume(),mode:'global',...worldHaze(size),fogColor:world.haze||'#b7cbdc'}});
 return {entities,terrain,nextId:next};
}
