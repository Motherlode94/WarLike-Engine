// LOD.01 — direct clip sharing for compatible GLB rigs. No retargeting or mesh substitution.
import {nodeMatrix} from './gltf-animation.js';
const close=(a,b)=>a.length===b.length&&a.every((v,i)=>Number.isFinite(v)&&Number.isFinite(b[i])&&Math.abs(v-b[i])<=1e-5*Math.max(1,Math.abs(v),Math.abs(b[i])));
const fail=message=>{throw Error('Animations partagées : '+message)};
function namedIndex(rig){
 const index=new Map();
 rig.nodes.forEach((n,i)=>{if(n.name)index.set(n.name,index.has(n.name)?-1:i)});
 return index;
}
function joints(rig){return new Set((rig.skins||[]).flatMap(s=>s.joints));}
/** Source/target can use different node indices, skin ordering and geometry.
 * Every joint and every animated node must correspond by unique name, exact
 * parent path and equivalent local rest matrix. Target owns its inverse binds.
 */
export function bindSharedAnimationRig(source,target){
 if(!source?.nodes?.length||!target?.nodes?.length||!source.animations?.length)fail('source animée ou armature cible absente.');
 if(target.animations?.length)fail('la cible doit être dépourvue de clips embarqués.');
 const a=namedIndex(source),b=namedIndex(target),sj=joints(source),tj=joints(target);
 if(!sj.size||sj.size!==tj.size)fail('nombre d’os incompatible.');
 const mapped=new Map(),checking=new Set();
 const match=(i,j)=>{
  if(mapped.has(i)){if(mapped.get(i)!==j)fail('correspondance incohérente.');return;}
  if(checking.has(i))fail('hiérarchie cyclique.');
  const x=source.nodes[i],y=target.nodes[j];if(!x||!y||x.name!==y.name||!close(Array.from(nodeMatrix(x)),Array.from(nodeMatrix(y))))fail('pose de référence incompatible : '+(x?.name||i));
  checking.add(i);
  const p=source.parents[i],q=target.parents[j];
  if(!Number.isInteger(p)||!Number.isInteger(q)||(p<0)!==(q<0))fail('hiérarchie incompatible : '+(x.name||i));
  if(p>=0)match(p,q);
  checking.delete(i);mapped.set(i,j);
 };
 const remap=i=>{
  const name=source.nodes[i]?.name,j=b.get(name);
  if(!name||a.get(name)!==i||j===undefined||j<0)fail('nœud absent ou ambigu : '+(name||i));
  match(i,j);return j;
 };
 const used=new Set();
 for(const i of sj){const j=remap(i);if(!tj.has(j)||used.has(j))fail('os cible incompatible.');used.add(j)}
 const names=new Set();
 const animations=source.animations.map(clip=>{
  if(typeof clip.name!=='string'||!clip.name||names.has(clip.name)||!Number.isFinite(clip.duration)||clip.duration<0||!clip.channels?.length)fail('clip source invalide.');
  names.add(clip.name);
  // New channel descriptors, same immutable-by-convention keyframe buffers.
  // Never clone times/values or overwrite the source rig.
  return {...clip,channels:clip.channels.map(channel=>({...channel,node:remap(channel.node)}))};
 });
 return {...target,animations};
}
/** A single direct dependency; restrict v1 to bundled, same-origin GLB assets. */
export function sharedAnimationSource(asset,lookup){
 const id=asset?.animationSourceId;
 if(id===undefined||id===null)return null;
 if(typeof id!=='string'||!id||id===asset.id)fail('référence source invalide ou autoréférence.');
 const source=lookup(id);
 const bundled=x=>x?.shape==='glb'&&!x.file&&typeof x.url==='string'&&/^\.\/assets\/free\/[a-zA-Z0-9_./-]+\.glb$/i.test(x.url)&&!x.url.includes('..');
 if(!bundled(asset)||!bundled(source))fail('source et cible GLB intégrées requises : '+id);
 if(source.animationSourceId!=null)fail('les chaînes et cycles de sources sont interdits.');
 return source;
}
