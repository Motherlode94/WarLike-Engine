// Normalized pivot within the unrotated sprite rectangle; legacy sprites default to center.
const unit=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):.5;
export function spritePivot2d(o){return {x:Number(o.x)+Number(o.w)*unit(o.spriteRenderer2d?.pivotX),y:Number(o.y)+Number(o.h)*unit(o.spriteRenderer2d?.pivotY)}}
export function spriteCenterOffset2d(o){const p=spritePivot2d(o),dx=Number(o.x)+Number(o.w)/2-p.x,dy=Number(o.y)+Number(o.h)/2-p.y,a=(Number(o.rotation)||0)*Math.PI/180;return {x:Math.cos(a)*dx-Math.sin(a)*dy-dx,y:Math.sin(a)*dx+Math.cos(a)*dy-dy}}
export function visiblePivot2d(data,width,height){let l=width,r=-1,t=height,b=-1;for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>16){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}return r<0?null:{x:(l+r+1)/(2*width),y:(t+b+1)/(2*height)}}
