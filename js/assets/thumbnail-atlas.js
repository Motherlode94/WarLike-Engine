// Model thumbnails ship packed in per-pack sheets (previews/atlas.json + atlas-N.webp) so the site
// stays under the Cloudflare Pages file limit. Catalog and saved thumbnailUrl strings never change:
// this resolves './assets/free/<vendor>/<pack>/previews/<name>' to a cropped image URL.
// URLs that are not in a sheet (remote thumbnails, user assets) are returned unchanged.
const indexes=new Map(),sheets=new Map(),crops=new Map();
const split=url=>{
 const match=/^(.*\/previews\/)([^/?#]+)$/.exec(String(url||''));
 return match?{dir:match[1],name:match[2]}:null;
};
const loadIndex=dir=>{
 if(!indexes.has(dir))indexes.set(dir,fetch(dir+'atlas.json').then(r=>r.ok?r.json():null).catch(()=>null));
 return indexes.get(dir);
};
const loadSheet=src=>{
 if(!sheets.has(src))sheets.set(src,new Promise((resolve,reject)=>{const image=new Image();image.decoding='async';image.onload=()=>resolve(image);image.onerror=()=>{sheets.delete(src);reject(Error('Thumbnail sheet failed: '+src))};image.src=src;}));
 return sheets.get(src);
};
async function crop(dir,index,name){
 const [sheet,x,y,w,h]=index.items[name],image=await loadSheet(dir+index.sheets[sheet]);
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 // CPU-backed canvas: the crop is read back at once (toBlob); a GPU canvas would force a slow readback.
 canvas.getContext('2d',{willReadFrequently:true}).drawImage(image,x,y,w,h,0,0,w,h);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 return blob?URL.createObjectURL(blob):canvas.toDataURL('image/png');
}
/** Resolve a thumbnailUrl to something an <img> can display. Never rejects. */
export async function resolveThumbnailUrl(url){
 const parts=split(url);if(!parts)return url;
 const key=parts.dir+parts.name;
 if(!crops.has(key))crops.set(key,(async()=>{
  const index=await loadIndex(parts.dir);
  if(!index?.items?.[parts.name])return url;
  try{return await crop(parts.dir,index,parts.name)}catch{crops.delete(key);return url}
 })());
 return crops.get(key);
}
/** Set image.src from a thumbnailUrl; onload/onerror handlers set beforehand still fire. */
export function setThumbnailSrc(image,url){
 const token=String(url);image.dataset.thumbnailFor=token;
 resolveThumbnailUrl(url).then(src=>{if(image.dataset.thumbnailFor===token)image.src=src});
}
/** Path pieces a game export must copy for a packed thumbnail, or null if it is not packed. */
export function thumbnailAtlasFiles(url,index){
 const parts=split(url);const item=parts&&index?.items?.[parts.name];
 return item?[parts.dir+'atlas.json',parts.dir+index.sheets[item[0]]]:null;
}
