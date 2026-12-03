// Unity 2D rendering components: Sorting Group and Sprite Mask.
// Sorting Group: every renderer below it sorts as one unit (group order),
// then by its own order inside the group. Sprite Mask: hides or reveals the
// sprites whose Sprite Renderer Mask Interaction asks for it.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const on=c=>c&&typeof c==='object'&&c.enabled!==false;
export const defaultSortingGroup=()=>({enabled:true,sortingOrder:0});
export const defaultSpriteMask=()=>({enabled:true,shape:'rectangle',customRange:false,frontSortingOrder:0,backSortingOrder:0});
export const sprite2dUnityLabels=Object.freeze({
 sortingGroup:{enabled:'Actif',sortingOrder:'Order in Layer · ordre du groupe entier'},
 spriteMask:{enabled:'Actif',shape:'Forme du masque',customRange:'Custom Range (ordre limité)',frontSortingOrder:'Front · ordre max',backSortingOrder:'Back · ordre min'}
});
export const sprite2dUnityOptions=Object.freeze({spriteMask:{shape:[['rectangle','Rectangle'],['ellipse','Ellipse']]}});
export const maskInteractionOptions=[['none','None'],['visibleInsideMask','Visible Inside Mask'],['visibleOutsideMask','Visible Outside Mask']];
// A World Space Canvas sorts with the sprites by its Canvas Sort Order, like Unity's Order in Layer.
const ownOrder=o=>o?.uiCanvas?.renderMode==='world'&&!o.spriteRenderer2d?n(o.uiCanvas.sortOrder):n(o?.spriteRenderer2d?.sortingOrder);
// Nearest Sorting Group ancestor (including the object itself).
export function sortingGroupOf(o,byId){
 const seen=new Set();let cur=o;
 while(cur&&!seen.has(cur.id)){seen.add(cur.id);if(on(cur.sortingGroup))return cur;cur=cur.parentId!=null?byId.get(cur.parentId):null}
 return null;
}
// Y-sort (top-down view): the lower an object stands on screen, the later it is drawn, so a character
// walks in front of a tree when below its foot and behind it when above. The depth is the object's
// bottom edge, where it touches the ground. Tilemaps are the ground itself: they do not take part and
// are drawn first among equal orders.
// _isoDepth2d (ISO.09, runtime only): an object standing on a raised isometric cell sorts after its block.
export const ySortDepth2d=o=>o?.tilemap2d||o?.type==='tilemap'?-Infinity:n(o?.y)+n(o?.h)+n(o?._isoDepth2d);
// Unity draw order: groups and loose renderers sort by their order; members
// of a group stay together and sort inside it. Equal orders keep scene order,
// or, with {ySort:true}, sort by depth first (a group sorts by its root).
export function sortRenderers2d(list,{ySort=false}={}){
 const byId=new Map(list.map(o=>[o.id,o])),index=new Map(list.map((o,i)=>[o,i]));
 const depth=o=>ySort?ySortDepth2d(o):0;
 const key=o=>{const g=sortingGroupOf(o,byId);return g?{outer:n(g.sortingGroup.sortingOrder),depth:depth(g),unit:index.get(g)??index.get(o),inner:g===o?-Infinity:ownOrder(o)}:{outer:ownOrder(o),depth:depth(o),unit:index.get(o),inner:0}};
 const keys=new Map(list.map(o=>[o,key(o)]));
 // Depths are compared, never subtracted: two tilemaps both sit at -Infinity.
 const byDepth=(x,y)=>x.depth<y.depth?-1:x.depth>y.depth?1:0;
 return [...list].sort((a,b)=>{const x=keys.get(a),y=keys.get(b);return x.outer-y.outer||byDepth(x,y)||x.unit-y.unit||x.inner-y.inner||index.get(a)-index.get(b)});
}
export const maskInteraction=o=>{const m=o?.spriteRenderer2d?.maskInteraction;return m==='visibleInsideMask'||m==='visibleOutsideMask'?m:'none'};
export function activeSpriteMasks(entities,order=0){
 return (entities||[]).filter(o=>o&&o.enabled!==false&&on(o.spriteMask)&&!o._sequenceDestroyed&&(!o.spriteMask.customRange||order>=n(o.spriteMask.backSortingOrder)&&order<=n(o.spriteMask.frontSortingOrder)));
}
function addMaskPath(ctx,m){
 const cx=n(m.x)+n(m.w,32)/2,cy=n(m.y)+n(m.h,32)/2,r=n(m.rotation)*Math.PI/180;
 ctx.save();ctx.translate(cx,cy);ctx.rotate(r);
 const w=n(m.w,32),h=n(m.h,32);
 if(m.spriteMask.shape==='ellipse'){ctx.moveTo(w/2,0);ctx.ellipse(0,0,w/2,h/2,0,0,Math.PI*2)}else ctx.rect(-w/2,-h/2,w,h);
 ctx.restore();
}
// Called after ctx.save() for one sprite: clips it to (or outside of) the masks.
export function applySpriteMask2d(ctx,o,entities,view){
 const mode=maskInteraction(o);if(mode==='none')return false;
 const masks=activeSpriteMasks(entities,ownOrder(o));
 if(!masks.length){if(mode==='visibleInsideMask'){ctx.beginPath();ctx.rect(0,0,0,0);ctx.clip()}return true}
 ctx.beginPath();
 if(mode==='visibleOutsideMask')ctx.rect(view.left-1e5,view.top-1e5,view.right-view.left+2e5,view.bottom-view.top+2e5);
 for(const m of masks)addMaskPath(ctx,m);
 ctx.clip(mode==='visibleOutsideMask'?'evenodd':'nonzero');
 return true;
}
