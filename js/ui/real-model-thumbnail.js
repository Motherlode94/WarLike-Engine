import {renderGlbPreview} from './glb-preview.js';
import {model3dById,onModelForgotten} from '../assets/real-models-3d.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {resolveThumbnailUrl} from '../assets/thumbnail-atlas.js';
import {createThumbnailCache,openIndexedDbThumbnailStore,pickNextJob} from '../core/thumbnail-cache.js';
// Thumbnail is rendered from the real mesh triangles, not a generic prefab symbol.
// Simple software raster preview (no additional WebGL contexts).
// ED.UI.05: bounded memory cache in front of a persistent IndexedDB store; the key carries the resource version.
const thumbnails=createThumbnailCache({store:openIndexedDbThumbnailStore()});
export const thumbnailCacheStats=()=>thumbnails.stats;
export const invalidateModelThumbnail=id=>thumbnails.invalidate(id);
onModelForgotten(id=>{invalidateModelThumbnail(id)});
const thumbnailKey=id=>{const e=model3dById(id);return id+'|'+(e?.url||'')+'|'+(e?.bytes??e?.size??e?.file?.size??'')+'|'+(e?.version??e?.updatedAt??e?.modified??e?.file?.lastModified??'')};
export function realModelThumbnail(id){
 return thumbnails.getOrCreate(thumbnailKey(id),async()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
  await renderGlbPreview(canvas,id);return canvas.toDataURL('image/png');
 });
}
const thumbnailPlaceholder=(title,subtitle)=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="10" fill="#1a2e3f"/><text x="60" y="54" fill="#b9d8e7" font-size="12" text-anchor="middle" font-family="Arial">'+title+'</text><text x="60" y="74" fill="#86a7ba" font-size="10" text-anchor="middle" font-family="Arial">'+subtitle+'</text></svg>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
};
// Geometry previews parse a GLB and raster it on the main thread: run them one by one in idle time,
// so a panel full of cards never freezes the editor.
const previewQueue=[];let previewRunning=false;
const idle=()=>new Promise(resolve=>typeof requestIdleCallback==='function'?requestIdleCallback(()=>resolve(),{timeout:500}):setTimeout(resolve,16));
function queueGeometryPreview(wanted,run,visible){
 return new Promise((resolve,reject)=>{previewQueue.push({wanted,run,visible,resolve,reject});pumpPreviews()});
}
async function pumpPreviews(){
 if(previewRunning)return;previewRunning=true;
 try{while(previewQueue.length){const job=previewQueue.splice(pickNextJob(previewQueue),1)[0];if(!job.wanted()){job.resolve(null);continue}await idle();if(!job.wanted()){job.resolve(null);continue}try{job.resolve(await job.run())}catch(error){job.reject(error)}}}
 finally{previewRunning=false}
}
const pending=new WeakMap();let observer=null;
function whenNearView(image,start){
 if(typeof IntersectionObserver!=='function'){start();return}
 observer??=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);const run=pending.get(entry.target);pending.delete(entry.target);run?.()}},{rootMargin:'200px'});
 pending.set(image,start);observer.unobserve(image);observer.observe(image);
}
export function assignModelThumbnail(image,id){
 const entry=model3dById(id);
 const official=entry?.url?.match(/\/Models\/([^/]+)\/glTF-Binary\/[^/]+\.glb(?:\?.*)?$/);
 const screenshots=official?['jpg','png'].map(ext=>'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/'+encodeURIComponent(official[1])+'/screenshot/screenshot.'+ext):[];
 const token=(Number(image.dataset.thumbToken)||0)+1;
 image.dataset.thumbToken=String(token);
 image.dataset.modelStatus='loading';
 image.src=thumbnailPlaceholder('GLB','Chargement…');
 image.alt='Chargement de la miniature de '+(entry?.name||id);
 let attempt=0;
 const current=()=>image.dataset.thumbToken===String(token);
 const renderGeometry=()=>{
  if(!current())return;
  image.onerror=null;
  image.dataset.modelStatus='loading';
  image.src=thumbnailPlaceholder('GLB','Calcul aperçu…');
  // One preview at a time, when the editor is idle; a card replaced or removed meanwhile is skipped.
  queueGeometryPreview(()=>current()&&image.isConnected,()=>realModelThumbnail(id),()=>{const r=image.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth}).then(src=>{
   if(src==null)return;
   if(!current())return;
   image.onerror=null;
   image.src=src;
   image.dataset.modelStatus='ready';
   image.alt='Aperçu de la géométrie du modèle '+(entry?.name||id);
   image.title='Aperçu géométrique calculé du modèle GLB, sans reproduction des textures';
  }).catch(error=>{
   if(!current())return;
   image.onerror=null;
   image.src=thumbnailPlaceholder('GLB','Indisponible');
   image.dataset.modelStatus='error';
   image.title='Aperçu impossible : '+String(error?.message||error);
   console.warn('[WarLike Thumbnail]',id,error);
  });
 };
 const tryScreenshot=()=>{
  if(!current())return;
  if(attempt>=screenshots.length){renderGeometry();return}
  const url=screenshots[attempt++];
  image.onerror=tryScreenshot;
  image.onload=()=>{
   if(!current())return;
   image.onerror=null;image.onload=null;
   image.dataset.modelStatus='reference';
   image.alt='Image officielle de référence pour '+(entry?.name||id);
   image.title='Capture officielle Khronos ; modèle GLB chargé séparément en scène';
  };
  image.src=url;
 };
 const start=()=>{if(!current())return;
 if(entry?.thumbnailUrl)resolveThumbnailUrl(entry.thumbnailUrl).then(src=>{
  // Resolved asynchronously from the pack sheet: attach handlers only now, so the placeholder's
  // own load event cannot be mistaken for the thumbnail's.
  if(!current())return;
  image.onload=()=>{
   if(!current())return;
   image.onload=null;image.onerror=null;
   image.dataset.modelStatus='reference';
   image.alt='Vignette officielle du modèle '+(entry.name||id);
   image.title='Vignette du modèle réel — source Polygonal Mind';
  };
  image.onerror=()=>{image.onload=null;renderGeometry()};
  image.src=src;
 });else tryScreenshot();
 };
 // Off-screen cards (other pages, folded lists) wait until they come near the view: opening a project
 // no longer crops or computes a hundred thumbnails nobody sees.
 whenNearView(image,start);
}
