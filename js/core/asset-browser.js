// One source of truth for library totals, filtered results and visible page ranges.
export function uniqueAssets(records){const seen=new Set();return (Array.isArray(records)?records:[]).filter(a=>a&&typeof a.id==='string'&&!seen.has(a.id)&&seen.add(a.id))}
// Group actual catalog records, not another list of collection names. Keep pack IDs stable.
export function collectionPacks(records,mode){
 const groups=new Map();
 for(const a of uniqueAssets(records)){
  if(typeof a.pack!=='string'||!a.pack.trim())continue;
  if(!groups.has(a.pack))groups.set(a.pack,[]);
  groups.get(a.pack).push(a);
 }
 return [...groups].map(([pack,assets])=>({id:'warlike-collection-'+mode+'-'+pack,mode,type:mode,name:assets[0].packName||pack,assets:()=>assets}));
}
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function filterAssetRecords(records,{query='',author='',category='',animated=false,categoryNames={}}={}){
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
 return uniqueAssets(records).filter(a=>(!author||a.author===author||(author==='WarLike'&&a.author==='WarLike Originals'))&&(!category||a.category===category)&&(!animated||a.animationClips?.length>0)&&terms.every(t=>normalize([a.name,a.category,categoryNames[a.category],a.packName,a.author,a.id,a.url,a.filename].join(' ')).includes(t)));
}
export function paginateAssets(records,{page=1,size=48}={}){
 const total=records.length,perPage=Math.max(1,Math.min(192,Math.floor(Number(size)||48))),pages=Math.max(1,Math.ceil(total/perPage)),current=Math.max(1,Math.min(pages,Math.floor(Number(page)||1))),offset=(current-1)*perPage,items=records.slice(offset,offset+perPage);
 return {items,total,page:current,pages,size:perPage,start:total?offset+1:0,end:offset+items.length,visible:items.length};
}

const stateLabels={master:'Intact',damagedLight:'Endommagé',damaged:'Détruit'};
// Presentation only: never remove or rewrite a runtime asset identifier.
export function assetStateGroups(records){
 const rows=uniqueAssets(records),byId=new Map(rows.map(a=>[a.id,a])),hidden=new Set(),groups=new Map();
 for(const master of rows){
  if(!['WarLike','WarLike Originals'].includes(master.author)||/-damaged(?:-light)?$/.test(master.id))continue;
  const variants=[{key:'master',label:stateLabels.master,asset:master}];
  for(const [key,suffix] of [['damagedLight','-damaged-light'],['damaged','-damaged']]){
   const declared=master.states?.[key]||master[key];
   const candidate=byId.get(declared?.id||master.id+suffix);
   if(!candidate||candidate===master||candidate.author!==master.author||candidate.pack!==master.pack||candidate.view!==master.view)continue;
   if(declared?.url&&declared.url!==(candidate.url||candidate.spriteUrl))continue;
   variants.push({key,label:stateLabels[key],asset:candidate});hidden.add(candidate.id);
  }
  if(variants.length>1)groups.set(master.id,variants);
 }
 return rows.filter(a=>!hidden.has(a.id)).map(asset=>({asset,variants:groups.get(asset.id)||[]}));
}
export const visibleAssetRecords=records=>assetStateGroups(records).map(group=>group.asset);
