// @ts-check
// Editing a RectTransform the way Unity does: Rect Tool drags, anchor presets (with Shift = pivot and
// Alt = position), Left/Top/Right/Bottom offsets. Pure maths on the uiRect data; the caller records undo.
import {validateUiRect} from './ui-canvas-layout.js';

/** @typedef {{x:number,y:number,width:number,height:number}} Box screen-style box: top-left origin, y down */

/** Anchor presets of Unity's RectTransform popup: horizontal × vertical, 'stretch' spans the parent. */
export const UI_ANCHOR_H=Object.freeze({left:[0,0],center:[.5,.5],right:[1,1],stretch:[0,1]});
export const UI_ANCHOR_V=Object.freeze({top:[1,1],middle:[.5,.5],bottom:[0,0],stretch:[0,1]});
const near=(/** @type {number} */a,/** @type {number} */b)=>Math.abs(a-b)<1e-6;

/** The preset an anchor pair matches ('custom' when none). @param {any} rect */
export function uiAnchorPresetOf(rect){
 const r=validateUiRect(rect);
 const h=Object.entries(UI_ANCHOR_H).find(([,v])=>near(v[0],r.anchorMin[0])&&near(v[1],r.anchorMax[0]))?.[0]||'custom';
 const v=Object.entries(UI_ANCHOR_V).find(([,x])=>near(x[0],r.anchorMin[1])&&near(x[1],r.anchorMax[1]))?.[0]||'custom';
 return {h,v};
}

/** Parent-relative anchor rectangle (screen frame). @param {any} r validated uiRect @param {Box} parent */
const anchorBox=(r,parent)=>({x:parent.x+parent.width*r.anchorMin[0],y:parent.y+parent.height*(1-r.anchorMax[1]),width:parent.width*(r.anchorMax[0]-r.anchorMin[0]),height:parent.height*(r.anchorMax[1]-r.anchorMin[1])});

/**
 * anchoredPosition and sizeDelta that put the element exactly on `target` with its current anchors and pivot
 * (the inverse of resolveUiRect).
 * @param {any} rect uiRect @param {Box} parent @param {Box} target
 */
export function uiRectPlacing(rect,parent,target){
 const r=validateUiRect(rect),a=anchorBox(r,parent);
 const width=Math.max(0,target.width),height=Math.max(0,target.height);
 const anchorX=a.x+a.width*r.pivot[0],anchorY=a.y+a.height*(1-r.pivot[1]);
 const round=(/** @type {number} */v)=>Math.round(v*1000)/1000;
 return {...r,sizeDelta:[round(width-a.width),round(height-a.height)],anchoredPosition:[round(target.x-anchorX+width*r.pivot[0]),round(anchorY-target.y-height*(1-r.pivot[1]))]};
}

/**
 * Applies an anchor preset. Like Unity: the element keeps its place on screen; with `pivot` the pivot follows
 * the preset; with `position` the element moves onto the anchors (a stretched axis then fills the parent).
 * @param {any} rect @param {Box} parent @param {Box} current @param {string} h @param {string} v @param {{pivot?:boolean,position?:boolean}} [options]
 */
export function applyUiAnchorPreset(rect,parent,current,h,v,{pivot=false,position=false}={}){
 if(!Object.hasOwn(UI_ANCHOR_H,h)||!Object.hasOwn(UI_ANCHOR_V,v))throw Error('Préréglage d’ancrage inconnu');
 const r=validateUiRect(rect),hx=UI_ANCHOR_H[/** @type {keyof typeof UI_ANCHOR_H} */(h)],vy=UI_ANCHOR_V[/** @type {keyof typeof UI_ANCHOR_V} */(v)];
 const next={...r,anchorMin:[hx[0],vy[0]],anchorMax:[hx[1],vy[1]]};
 if(pivot)next.pivot=[h==='stretch'?.5:hx[0],v==='stretch'?.5:vy[0]];
 if(!position)return uiRectPlacing(next,parent,current);
 // Alt: on the anchor point (offset 0), a stretched axis fills its parent.
 const placed=uiRectPlacing(next,parent,current);
 placed.anchoredPosition=[0,0];
 placed.sizeDelta=[h==='stretch'?0:current.width,v==='stretch'?0:current.height];
 return placed;
}

/** Unity's Left/Right/Top/Bottom fields of a stretched axis (offsets from the anchors). @param {any} rect */
export function uiRectOffsets(rect){
 const r=validateUiRect(rect),[w,h]=r.sizeDelta,[x,y]=r.anchoredPosition,[px,py]=r.pivot;
 return {left:x-w*px,right:-(x+w*(1-px)),bottom:y-h*py,top:-(y+h*(1-py))};
}
/** Inverse of uiRectOffsets: sets one of left/right/top/bottom. @param {any} rect @param {'left'|'right'|'top'|'bottom'} side @param {number} value */
export function setUiRectOffset(rect,side,value){
 const r=validateUiRect(rect),o=uiRectOffsets(r);o[side]=value;
 const [px,py]=r.pivot,w=-o.right-o.left,h=-o.top-o.bottom;
 return {...r,sizeDelta:[w,h],anchoredPosition:[o.left+w*px,o.bottom+h*py]};
}

/**
 * One Rect Tool drag step in canvas units. `handle`: 'move', or a side/corner made of n, s, e, w ('ne', 'w'…).
 * `dx`/`dy` are screen-frame deltas (y down). The opposite side stays put, like Unity; with `symmetric`
 * (Alt) both sides move around the centre.
 * @param {any} rect @param {Box} parent @param {Box} start @param {string} handle @param {number} dx @param {number} dy @param {{symmetric?:boolean,ratio?:boolean}} [options] ratio (Shift): a corner keeps the proportions
 */
export function dragUiRect(rect,parent,start,handle,dx,dy,{symmetric=false,ratio=false}={}){
 if(handle==='move')return uiRectPlacing(rect,parent,{...start,x:start.x+dx,y:start.y+dy});
 if(ratio&&handle.length===2&&start.width>0&&start.height>0){const sx=handle.includes('e')?1:-1,sy=handle.includes('s')?1:-1,k=Math.max((start.width+dx*sx)/start.width,(start.height+dy*sy)/start.height,.01);dx=(k-1)*start.width*sx;dy=(k-1)*start.height*sy}
 let {x,y,width,height}=start;
 if(handle.includes('e')){width+=dx;if(symmetric){x-=dx;width+=dx}}
 if(handle.includes('w')){x+=dx;width-=dx;if(symmetric)width-=dx}
 if(handle.includes('s')){height+=dy;if(symmetric){y-=dy;height+=dy}}
 if(handle.includes('n')){y+=dy;height-=dy;if(symmetric)height-=dy}
 if(width<0){x+=width;width=-width}if(height<0){y+=height;height=-height}
 return uiRectPlacing(rect,parent,{x,y,width,height});
}
