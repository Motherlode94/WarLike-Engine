// TextMesh Pro by WarLike (TMP.05) — questions asked to a laid-out text: which link, character or line is under a
// point. Pure; the point is in the coordinates of the layout (same origin and unit as layoutTextPro).
// Used for clickable links, for hovering and for the Editor; the caller converts the pointer into text coordinates.

/** Link under the point, or null. @returns {{id:string,index:number,rect:{x:number,y:number,width:number,height:number}}|null} */
export function textProLinkAt(layout,x,y){
 const clip=layout?.clip;if(clip&&(x<clip.x||y<clip.y||x>clip.x+clip.width||y>clip.y+clip.height))return null;
 const links=layout?.links||[];
 for(let index=0;index<links.length;index++)for(const rect of links[index].rects)if(x>=rect.x&&x<=rect.x+rect.width&&y>=rect.y&&y<=rect.y+rect.height)return {id:links[index].id,index,rect};
 return null;
}
/** Line under the point, or the nearest one. `inside` tells whether the point is within its height. */
export function textProLineAt(layout,y){
 const lines=layout?.lines||[];if(!lines.length)return null;
 let best=0,distance=Infinity;
 lines.forEach((l,i)=>{const d=y<l.y?l.y-y:y>l.y+l.height?y-(l.y+l.height):0;if(d<distance){distance=d;best=i}});
 return {line:best,inside:distance===0};
}
/**
 * Character under the point, or the nearest one on the nearest line.
 * @param {{visibleOnly?:boolean}} [options] ignore characters that are not displayed (progressive display)
 * @returns {{index:number,line:number,inside:boolean,after:boolean,character:object}|null} `after`: the point is in
 *   the second half of the character, in reading order (where a caret would go after it).
 */
export function textProCharacterAt(layout,x,y,{visibleOnly=false}={}){
 const at=textProLineAt(layout,y);if(!at)return null;
 let best=null,distance=Infinity;
 for(const c of layout.characters||[]){
  if(c.line!==at.line||(visibleOnly&&!c.visible))continue;
  const d=x<c.x?c.x-x:x>c.x+c.advance?x-(c.x+c.advance):0;
  if(d<distance||(d===distance&&d===0&&best&&c.advance>0&&best.advance===0)){distance=d;best=c}
 }
 if(!best)return null;
 const half=x>best.x+best.advance/2;
 return {index:best.index,line:at.line,inside:at.inside&&distance===0,after:(best.level&1)?!half:half,character:best};
}
