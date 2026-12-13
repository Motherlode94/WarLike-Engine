// TextMesh Pro by WarLike (TMP.02) — glyph atlas: square single-channel pages filled on demand.
// Pure: no canvas, no GPU. The renderer uploads a page when its `revision` changes, and draws every glyph of a
// page in one call. Memory is counted, and unused glyphs can be dropped by repacking the pages.
export const TEXT_PRO_ATLAS_LIMITS=Object.freeze({pageSize:[64,4096],pages:16});
/**
 * @param {{pageSize?:number,maxPages?:number,gutter?:number}} [options]
 */
export function createTextProAtlas({pageSize=1024,maxPages=8,gutter=1}={}){
 const size=Math.max(TEXT_PRO_ATLAS_LIMITS.pageSize[0],Math.min(TEXT_PRO_ATLAS_LIMITS.pageSize[1],Math.floor(pageSize)||1024)),limit=Math.max(1,Math.min(TEXT_PRO_ATLAS_LIMITS.pages,Math.floor(maxPages)||1));
 const pad=Math.max(0,Math.floor(gutter));
 /** @type {{data:Uint8Array,shelves:{y:number,height:number,x:number}[],bottom:number,revision:number,used:number}[]} */
 let pages=[];
 /** @type {Map<string,{key:string,page:number,x:number,y:number,width:number,height:number,lastUsed:number}>} */
 const entries=new Map();let frame=0,revision=0,evictions=0;
 const newPage=()=>{pages.push({data:new Uint8Array(size*size),shelves:[],bottom:0,revision:0,used:0});return pages.length-1};
 const place=(width,height)=>{
  const w=width+pad,h=height+pad;if(w>size||h>size)return null;
  for(let p=0;p<pages.length;p++){
   const page=pages[p];let best=null;
   for(const shelf of page.shelves)if(shelf.height>=h&&shelf.height<=h*1.3&&shelf.x+w<=size&&(!best||shelf.height<best.height))best=shelf;
   if(!best&&page.bottom+h<=size){best={y:page.bottom,height:h,x:0};page.shelves.push(best);page.bottom+=h}
   if(best){const x=best.x;best.x+=w;return {page:p,x,y:best.y}}
  }
  if(pages.length>=limit)return null;
  const p=newPage(),shelf={y:0,height:h,x:w};pages[p].shelves.push(shelf);pages[p].bottom=h;return {page:p,x:0,y:0};
 };
 const write=(slot,width,height,data)=>{const page=pages[slot.page];for(let y=0;y<height;y++)page.data.set(data.subarray(y*width,(y+1)*width),(slot.y+y)*size+slot.x);page.revision++;page.used+=width*height;revision++};
 const api={
  pageSize:size,maxPages:limit,
  /** Start of a frame: glyphs asked for from now on count as used in this frame. */
  beginFrame(){return ++frame},
  has:key=>entries.has(key),
  /** Region of a glyph already in the atlas, marked as used; undefined when absent. */
  get(key){const e=entries.get(key);if(e)e.lastUsed=frame;return e},
  /**
   * Store a bitmap. Returns its region, or null when it cannot fit (bigger than a page, or every page is full:
   * call trim() to free room, then add again).
   * @param {string} key @param {number} width @param {number} height @param {Uint8Array} data
   */
  add(key,width,height,data){
   if(entries.has(key))return api.get(key);
   if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length<width*height)throw Error('Atlas : image invalide');
   const slot=place(width,height);if(!slot)return null;
   write(slot,width,height,data);
   const entry={key,page:slot.page,x:slot.x,y:slot.y,width,height,lastUsed:frame};entries.set(key,entry);return entry;
  },
  /**
   * Drop the glyphs not used since `olderThan` frames and repack the others. Regions move: read them again with
   * get(). Returns the number of glyphs dropped.
   * @param {{olderThan?:number,keep?:(key:string)=>boolean}} [options]
   */
  trim({olderThan=1,keep=null}={}){
   const threshold=frame-Math.max(0,olderThan),kept=[];let dropped=0;
   for(const e of entries.values()){if(e.lastUsed>=threshold||keep?.(e.key))kept.push({e,data:api.read(e.key)});else dropped++}
   if(!dropped)return 0;
   kept.sort((a,b)=>b.e.height-a.e.height||b.e.width-a.e.width);
   pages=[];entries.clear();
   for(const {e,data} of kept){const slot=place(e.width,e.height);if(!slot)throw Error('Atlas : réorganisation impossible');write(slot,e.width,e.height,data);entries.set(e.key,{...e,page:slot.page,x:slot.x,y:slot.y})}
   evictions+=dropped;revision++;return dropped;
  },
  /** Copy of the bitmap of one glyph. */
  read(key){const e=entries.get(key);if(!e)return null;const out=new Uint8Array(e.width*e.height),page=pages[e.page];for(let y=0;y<e.height;y++)out.set(page.data.subarray((e.y+y)*size+e.x,(e.y+y)*size+e.x+e.width),y*e.width);return out},
  /** Page pixels (single channel, pageSize × pageSize) and its revision, for the renderer. */
  page:index=>pages[index]?{data:pages[index].data,revision:pages[index].revision,size}:null,
  get pageCount(){return pages.length},
  get revision(){return revision},
  stats(){const used=[...entries.values()].reduce((s,e)=>s+e.width*e.height,0),bytes=pages.length*size*size;return {pages:pages.length,pageSize:size,bytes,glyphs:entries.size,usedPixels:used,fill:bytes?used/bytes:0,evictions,frame}},
  clear(){pages=[];entries.clear();revision++}
 };
 return api;
}
