// Search the displayed authoring/runtime document. This does not open other scenes.
import {componentChoices} from '../core/component-definitions.js';
import {componentRegistryVersion} from '../core/component-registry.js';
import {REMOVED_COMPONENT_FIELDS} from '../core/removed-components.js';
import {hasObjectMesh3d,hasObjectSprite2d} from '../core/object-visual.js';
import {componentSearchAliases} from '../core/component-search-terms.js';
import {createSearchMatcher} from '../core/component-search.js';
let cached=null;
export function createHierarchySearch(query,mode,project){
 const records=(Array.isArray(project.scripts)?project.scripts:[]).filter(s=>s&&typeof s==='object');
 const scripts=records.map(s=>[s.id,s.name,s.className]),key=JSON.stringify([query,mode,componentRegistryVersion(),scripts]);
 if(cached?.key===key)return cached.matcher;
 const catalog=new Map([...componentChoices('2d'),...componentChoices('3d')].map(d=>[d.id,d]));
 const definitions=[...catalog.values()].map(d=>({...d,aliases:Object.hasOwn(componentSearchAliases,d.id)?componentSearchAliases[d.id]:''}));
 const extra=[{id:'Transform',name:'Transform',present:()=>true},
  {id:'audio',name:'Audio Source',aliases:componentSearchAliases.audio,present:o=>Object.hasOwn(o,'audioEnabled')||!!o.audioClip||!!o.audioFileName},
  {id:'light',name:'Light · Lumière',aliases:componentSearchAliases.light,present:o=>!!o.lightType&&o.lightType!=='none'},
  ...(mode==='3d'?[{id:'MeshRenderer',name:'Mesh Renderer · Matériau',present:hasObjectMesh3d}]:[{id:'SpriteRenderer',name:'Sprite Renderer',present:hasObjectSprite2d}]),
  ...Object.entries(REMOVED_COMPONENT_FIELDS).map(([id,name])=>({id,name}))];
 const used=new Set(definitions.map(d=>d.id));for(const d of extra)if(!used.has(d.id)){definitions.push(d);used.add(d.id)}
 const scriptNames=new Map(records.map(s=>[s.id,{name:s.name,className:s.className}]));
 const matcher=createSearchMatcher(query,definitions,{scriptNames});cached={key,matcher};return matcher;
}
