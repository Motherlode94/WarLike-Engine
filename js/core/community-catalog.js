// WarLike ships no premade pack: the catalog is empty. Packs are imported by the user from a file.
export const communityCatalog=[];
export async function loadCatalogEntry(id,{fetcher=fetch}={}){
 const item=communityCatalog.find(entry=>entry.id===id);
 if(!item)throw Error('Pack du catalogue inconnu.');
 const response=await fetcher(item.source,{credentials:'same-origin'});
 if(!response.ok)throw Error('Impossible de charger le pack intégré.');
 const length=Number(response.headers?.get('content-length')||0);
 if(length>131072)throw Error('Pack trop volumineux.');
 const text=await response.text();
 if(new TextEncoder().encode(text).byteLength>131072)throw Error('Pack trop volumineux.');
 return JSON.parse(text);
}
