export const evidenceKinds=Object.freeze(['emf','temperature','voice','apparition','object']);
export function recordEvidence(journal,entry){
 if(!entry||typeof entry.id!=='string'||!entry.id.trim()||entry.id.length>96||!evidenceKinds.includes(entry.kind)||!Number.isFinite(entry.time)||entry.time<0)return {journal,added:false};
 const entries=Array.isArray(journal)?journal:[];
 if(entries.length>=512||entries.some(e=>e.id===entry.id))return {journal,added:false};
 return {journal:[...entries,{id:entry.id,kind:entry.kind,time:entry.time,sourceId:typeof entry.sourceId==='string'?entry.sourceId.slice(0,96):null}],added:true};
}
export function evidenceProgress(journal,required=[]){
 const found=new Set((journal??[]).map(e=>e.kind)),goals=[...new Set(required.filter(k=>evidenceKinds.includes(k)))];
 return {found:goals.filter(k=>found.has(k)),missing:goals.filter(k=>!found.has(k)),complete:goals.length>0&&goals.every(k=>found.has(k))};
}
