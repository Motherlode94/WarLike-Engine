// ED.UI.04 — search the Hierarchy by component, tag, layer and property (combined, incremental).
// Grammar (space separated, all terms must match):
//   c:rigidbody  comp:  has:     objects that own a component whose id or name contains the text
//   t:enemy      tag:            objects with a tag containing the text
//   l:ui         layer:          objects on a layer containing the text
//   p:mass  p:mass=5  prop:      objects with a field named like that (top level or one level into a
//                                component), optionally with that value
//   anything else                the historical name / group / tag substring filter
// A query without any prefix behaves exactly as before.
const PREFIXES={c:'component',comp:'component',has:'component',t:'tag',tag:'tag',l:'layer',layer:'layer',p:'property',prop:'property'};
const lower=text=>String(text).toLocaleLowerCase('fr');

export function parseSearchQuery(raw){
 const filters=[],text=[];
 for(const token of String(raw||'').trim().split(/\s+/).filter(Boolean)){
  const colon=token.indexOf(':'),kind=colon>0?PREFIXES[lower(token.slice(0,colon))]:undefined,value=colon>0?token.slice(colon+1):'';
  if(kind&&value)filters.push(kind==='property'?propertyFilter(value):{kind,value:lower(value)});
  else text.push(token);
 }
 // No prefixed term: keep the whole trimmed query as one substring, exactly like the former filter.
 return {filters,text:filters.length?lower(text.join(' ')):lower(String(raw||'').trim())};
}
function propertyFilter(value){
 const eq=value.indexOf('=');
 return eq>0?{kind:'property',key:lower(value.slice(0,eq)),value:lower(value.slice(eq+1)),hasValue:true}:{kind:'property',key:lower(value),value:'',hasValue:false};
}

/** Component ids present on an object, given the definitions for the current mode ({id,name}). */
export const objectComponents=(object,definitions)=>{const found=[];for(const d of definitions)if(d.id==='sequence'?!!object.sequence:object[d.id]!=null)found.push(d);return found};

function propertyMatches(object,filter,componentIds){
 const test=(source,key)=>lower(key).includes(filter.key)&&(!filter.hasValue||(['string','number','boolean'].includes(typeof source[key])&&lower(source[key])===filter.value));
 for(const key of Object.keys(object))if(test(object,key))return true;
 for(const id of componentIds){const part=object[id];if(part&&typeof part==='object'&&!Array.isArray(part))for(const key of Object.keys(part))if(test(part,key))return true}
 return false;
}

/**
 * Compiles a query into a predicate `(object)=>boolean`. `definitions` are the component definitions of
 * the current mode. Per-object data (component list, haystack) is cached and rebuilt only when the
 * object's name, group, tags, layer or set of components changed — typing in the filter box does not
 * re-scan unchanged objects.
 */
export function createSearchMatcher(raw,definitions){
 const query=parseSearchQuery(raw),cache=new WeakMap();
 const entry=object=>{
  const comps=objectComponents(object,definitions),ids=comps.map(d=>d.id).join(','),tags=Array.isArray(object.tags)?object.tags.join(' '):'',layer=typeof object.layer==='string'?object.layer:'';
  const signature=object.name+'|'+(object.hierarchyGroup||'')+'|'+tags+'|'+layer+'|'+ids;
  const hit=cache.get(object);if(hit&&hit.signature===signature)return hit;
  const next={signature,comps,tags:lower(tags),layer:lower(layer||'Default'),ids:comps.map(d=>d.id),haystack:lower(object.name+' '+(object.hierarchyGroup||'')+' '+tags)};
  cache.set(object,next);return next;
 };
 const matcher=object=>{
  if(!query.filters.length&&!query.text)return true;
  const e=entry(object);
  if(query.text&&!e.haystack.includes(query.text))return false;
  for(const f of query.filters){
   if(f.kind==='component'&&!e.comps.some(d=>lower(d.id).includes(f.value)||lower(d.name||'').includes(f.value)))return false;
   if(f.kind==='tag'&&!e.tags.includes(f.value))return false;
   if(f.kind==='layer'&&!e.layer.includes(f.value))return false;
   if(f.kind==='property'&&!propertyMatches(object,f,e.ids))return false;
  }
  return true;
 };
 matcher.query=query;return matcher;
}
