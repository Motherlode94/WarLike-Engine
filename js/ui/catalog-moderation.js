import {assetStateGroups} from '../core/asset-browser.js';
// Global visibility is an editor-only policy, never a runtime asset deletion.
export const isRetired=(asset,retiredIds)=>retiredIds.has(asset.id);
// Resolve canonical families once from the complete shared source, never from a folder subset.
export function catalogFamilies(records){
 const index=new Map();
 for(const {asset,variants} of assetStateGroups(records)){
  const ids=[...new Set([asset.id,...variants.map(v=>v.asset.id)])];
  for(const id of ids)index.set(id,ids);
 }
 return id=>index.get(id)||[id];
}
export const familyRetired=(asset,retiredIds,familyOf=id=>[id])=>familyOf(asset.id).some(id=>retiredIds.has(id));
export function catalogVisible(records,retiredIds,showRetired=false,isShared=()=>true,familyOf=id=>[id]){
 return records.filter(asset=>!isShared(asset)||showRetired||!familyRetired(asset,retiredIds,familyOf));
}
// The server decides permissions; the account header binds each action to the verified session.
export function createCatalogModeration(fetcher=globalThis.fetch){
 let generation=0,request=0,account=null,canModerate=false,retiredIds=new Set(),pending=false;
 const read=async(path,options={})=>{
  const res=await fetcher('/api/engine/'+path,{credentials:'same-origin',cache:'no-store',...options});
  if(!res.ok)throw Error('Catalogue WarLike : '+res.status);
  return res.json();
 };
 const invalidate=()=>{generation++;request++;account=null;canModerate=false};
 const refresh=async()=>{
  const epoch=generation,sequence=++request;
  try{
   const me=await read('me');
   if(typeof me.userId!=='string'||me.engineAccess!==true)throw Error('Identité invalide.');
   const data=await read('catalog',{headers:{'X-Warlike-Engine-Account':me.userId}});
   if(data.userId!==me.userId||!Array.isArray(data.retiredIds)||!data.retiredIds.every(id=>typeof id==='string'))throw Error('Catalogue invalide.');
   if(epoch!==generation||sequence!==request)return false;
   const next=new Set(data.retiredIds),changed=account!==me.userId||canModerate!==(data.canModerate===true)||next.size!==retiredIds.size||[...next].some(id=>!retiredIds.has(id));
   account=me.userId;canModerate=data.canModerate===true;retiredIds=next;return changed;
  }catch{
   if(epoch!==generation||sequence!==request)return false;
   const changed=canModerate||account!==null;
   account=null;canModerate=false;return changed;
  }
 };
 return {invalidate,refresh,get retiredIds(){return retiredIds},get canModerate(){return canModerate&&!pending},get ready(){return account!==null},
 async change(assetIds,retired){
  if(!canModerate||!account||pending)throw Error('Action réservée au propriétaire connecté.');
  const epoch=generation,expected=account;pending=true;
  try{
   const data=await read('catalog',{method:'POST',headers:{'Content-Type':'application/json','X-Warlike-Engine-Account':expected},body:JSON.stringify({assetIds,retired})});
   if(!data.ok||epoch!==generation||expected!==account)throw Error('Session modifiée ; actualise le catalogue.');
   request++;for(const id of assetIds)if(retired)retiredIds.add(id);else retiredIds.delete(id);
  }finally{pending=false}
 }};
}
