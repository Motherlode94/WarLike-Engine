// ED.UI.04: based on the existing feat/ed-ui04-component-search prototype.
// Plain queries preserve the historical name/group/tag substring match.
// Structured filters are AND-combined: c:/comp:/has:, t:/tag:, l:/layer:, p:/prop:.
import {normalizeComponentSearch} from './component-search-terms.js';
const PREFIXES={c:'component',comp:'component',has:'component',t:'tag',tag:'tag',l:'layer',layer:'layer',p:'property',prop:'property'};
const own=(o,key)=>o!=null&&Object.hasOwn(o,key),lower=value=>String(value??'').toLocaleLowerCase('fr');
const visible=key=>!key.startsWith('_')&&!['runtime','__proto__','constructor','prototype'].includes(key);
const unquote=value=>/^(["']).*\1$/.test(value)?value.slice(1,-1):value;
export function parseSearchQuery(raw){
 const source=String(raw||'').trim(),filters=[],text=[];
 const tokens=[];let token='',quote=null;
 for(const char of source){if(quote){token+=char;if(char===quote)quote=null}else if(/\s/.test(char)){if(token){tokens.push(token);token=''}}else{if((char==='"'||char==="'")&&(!token||token.endsWith(':')||token.endsWith('=')))quote=char;token+=char}}
 if(token)tokens.push(token);
 for(const token of tokens){
  const colon=token.indexOf(':'),prefix=lower(token.slice(0,colon)),kind=colon>0&&own(PREFIXES,prefix)?PREFIXES[prefix]:null,value=colon>0?unquote(token.slice(colon+1)):'';
  if(kind&&value.trim()){const eq=kind==='property'?value.indexOf('='):-1;
   filters.push(kind==='property'?{kind,key:lower(eq>0?value.slice(0,eq):value),value:eq>0?lower(unquote(value.slice(eq+1))):'',hasValue:eq>0}:{kind,value:kind==='component'?normalizeComponentSearch(value).trim().replace(/\s+/g,' '):lower(value)});
  }else text.push(token);
 }
 return {filters,text:filters.length?lower(text.join(' ')):lower(source)};
}
const present=(object,d)=>d.present?d.present(object):own(object,d.id)&&object[d.id]!=null&&(!Array.isArray(object[d.id])||object[d.id].length>0);
const namedInstances=(object,scriptNames)=>{
 const found=[];
 for(const field of ['warScripts','webScripts','csharpComponents','editorComponents','components'])for(const item of Array.isArray(object[field])?object[field]:[]){
  if(!item||typeof item!=='object')continue;
  const record=scriptNames?.get(item.scriptId),id=item.kind||item.type||item.scriptId||item.name||field;
  found.push({id:String(id),name:[item.name,item.kind,item.type,item.className,record?.name,record?.className].filter(Boolean).join(' '),part:item});
 }
 if(object.csharpScript&&typeof object.csharpScript==='object')found.push({id:'csharpScript',name:object.csharpScript.name||'C#',part:object.csharpScript});
 for(const id of Object.keys(object.pluginComponents||{}))if(visible(id)&&own(object,id)&&object[id]!=null)found.push({id,name:id,part:object[id]});
 return found;
};
/** Component data present on an object. Disabled components still count. */
export const objectComponents=(object,definitions)=>definitions.filter(d=>present(object,d));
function propertyMatches(object,filter,definitions,instances){
 const test=source=>source&&typeof source==='object'&&!Array.isArray(source)&&Object.keys(source).some(key=>visible(key)&&lower(key).includes(filter.key)&&(!filter.hasValue||['string','number','boolean'].includes(typeof source[key])&&lower(source[key])===filter.value));
 if(test(object))return true;
 for(const d of definitions)if(present(object,d)&&test(object[d.id]))return true;
 return instances.some(d=>test(d.part)||test(d.part.values)||test(d.part.properties));
}
/** Compile candidate component names once; read live ownership/values on each pass.
 * No script is compiled or executed, and no project data or runtime cache is indexed. */
export function createSearchMatcher(raw,definitions,{scriptNames=null}={}){
 const query=parseSearchQuery(raw),componentText=d=>normalizeComponentSearch([d.id,d.name,d.aliases].join(' ')).replace(/\s+/g,' ');
 const candidates=new Map(query.filters.filter(f=>f.kind==='component').map(f=>[f,definitions.filter(d=>componentText(d).includes(f.value))]));
 const matcher=object=>{
  if(!query.filters.length&&!query.text)return true;
  const tags=Array.isArray(object.tags)?object.tags.join(' '):'';
  if(query.text&&!lower(object.name+' '+(object.hierarchyGroup||'')+' '+tags).includes(query.text))return false;
  let instances;
  for(const f of query.filters){
   if(f.kind==='tag'&&!lower(tags).includes(f.value))return false;
   if(f.kind==='layer'&&!lower(typeof object.layer==='string'&&object.layer.trim()?object.layer:'Default').includes(f.value))return false;
   if(f.kind==='component'&&!candidates.get(f).some(d=>present(object,d))){
    instances??=namedInstances(object,scriptNames);if(!instances.some(d=>componentText(d).includes(f.value)))return false;
   }
   if(f.kind==='property'){instances??=namedInstances(object,scriptNames);if(!propertyMatches(object,f,definitions,instances))return false;}
  }
  return true;
 };
 matcher.query=query;return matcher;
}
