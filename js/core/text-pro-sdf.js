// TextMesh Pro by WarLike (TMP.02) — signed distance fields.
// A glyph is stored as the distance to its outline instead of its coverage: the renderer rebuilds a sharp edge at
// any size, and gets outline, shadow and glow from the same data. Pure: typed arrays in, typed arrays out.
//
// The transform is the anti-aliased Euclidean distance transform (Gustavson and Strand, 2011): the coverage of an
// edge pixel and the local slope of the coverage say where the outline passes inside that pixel, and every other
// pixel takes its distance from the nearest edge pixel plus that sub-pixel offset.
const FAR=1e6;
// Distance from the centre of an edge pixel to the outline, seen along direction (gx, gy), for coverage a.
function edgeDistance(gx,gy,a){
 if(gx===0||gy===0)return .5-a;
 const l=Math.hypot(gx,gy);gx=Math.abs(gx/l);gy=Math.abs(gy/l);
 if(gx<gy){const t=gx;gx=gy;gy=t}
 const a1=.5*gy/gx;
 if(a<a1)return .5*(gx+gy)-Math.sqrt(2*gx*gy*a);
 if(a<1-a1)return (.5-a)*gx;
 return -.5*(gx+gy)+Math.sqrt(2*gx*gy*(1-a));
}
// Distance of every pixel to the region where coverage is 1, in pixels (0 inside that region).
function transform(a,width,height){
 const n=width*height,dist=new Float32Array(n),ox=new Int16Array(n),oy=new Int16Array(n),gx=new Float32Array(n),gy=new Float32Array(n);
 const at=(x,y)=>a[Math.max(0,Math.min(height-1,y))*width+Math.max(0,Math.min(width-1,x))];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,v=a[i];
  if(v<=0){dist[i]=FAR;continue}
  if(v>=1){dist[i]=0;continue}
  const dx=at(x+1,y-1)+1.41421356*at(x+1,y)+at(x+1,y+1)-at(x-1,y-1)-1.41421356*at(x-1,y)-at(x-1,y+1),dy=at(x-1,y+1)+1.41421356*at(x,y+1)+at(x+1,y+1)-at(x-1,y-1)-1.41421356*at(x,y-1)-at(x+1,y-1);
  gx[i]=dx;gy[i]=dy;dist[i]=Math.max(0,edgeDistance(dx,dy,v));
 }
 // Candidate: reach pixel i through its neighbour j, whose nearest edge pixel is at offset (ox, oy) from j.
 const relax=(i,x,y,sx,sy)=>{
  const nx=x+sx,ny=y+sy;if(nx<0||ny<0||nx>=width||ny>=height)return false;
  const j=ny*width+nx;if(dist[j]>=FAR)return false;
  const cx=ox[j]+sx,cy=oy[j]+sy,e=(ny+oy[j])*width+nx+ox[j],v=a[e];
  if(v<=0||v>=1&&dist[e]!==0)return false;
  const d=v>=1?Math.hypot(cx,cy)-.5:Math.hypot(cx,cy)+edgeDistance(cx,cy,v);
  if(d<dist[i]-1e-4){dist[i]=d;ox[i]=cx;oy[i]=cy;return true}
  return false;
 };
 for(let pass=0,changed=true;pass<6&&changed;pass++){
  changed=false;
  for(let y=0;y<height;y++){
   for(let x=0;x<width;x++){const i=y*width+x;if(dist[i]<=0)continue;if(relax(i,x,y,-1,-1)|relax(i,x,y,0,-1)|relax(i,x,y,1,-1)|relax(i,x,y,-1,0))changed=true}
   for(let x=width-1;x>=0;x--){const i=y*width+x;if(dist[i]<=0)continue;if(relax(i,x,y,1,0))changed=true}
  }
  for(let y=height-1;y>=0;y--){
   for(let x=width-1;x>=0;x--){const i=y*width+x;if(dist[i]<=0)continue;if(relax(i,x,y,1,1)|relax(i,x,y,0,1)|relax(i,x,y,-1,1)|relax(i,x,y,1,0))changed=true}
   for(let x=0;x<width;x++){const i=y*width+x;if(dist[i]<=0)continue;if(relax(i,x,y,-1,0))changed=true}
  }
 }
 return dist;
}
/**
 * Signed distance field of a coverage bitmap.
 * @param {ArrayLike<number>} alpha coverage 0..255, row by row
 * @param {number} width @param {number} height
 * @param {number} spread distance, in pixels, mapped to the ends of the 8-bit range
 * @returns {Uint8Array} 128 on the outline, more inside, less outside: distance = (value/255 - 0.5) * 2 * spread
 */
export function coverageToSdf(alpha,width,height,spread){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||alpha.length<width*height)throw Error('SDF : dimensions invalides');
 if(!(spread>0))throw Error('SDF : portée invalide');
 const n=width*height,a=new Float32Array(n),b=new Float32Array(n);
 for(let i=0;i<n;i++){const v=alpha[i]>=255?1:alpha[i]<=0?0:alpha[i]/255;a[i]=v;b[i]=1-v}
 const outside=transform(a,width,height),inside=transform(b,width,height),out=new Uint8Array(n);
 for(let i=0;i<n;i++){const d=Math.min(inside[i],FAR)-Math.min(outside[i],FAR);out[i]=Math.max(0,Math.min(255,Math.round(127.5+Math.max(-spread,Math.min(spread,d))/spread*127.5)))}
 return out;
}
/** Distance in pixels (positive inside) stored in one SDF value. */
export const sdfDistance=(value,spread)=>(value/255-.5)*2*spread;
/** Bilinear sample of an 8-bit field, 0..1, clamped to the edges. x and y are in pixels, pixel centres at +0.5. */
export function sampleSdf(data,stride,x0,y0,width,height,x,y){
 const fx=Math.max(0,Math.min(width-1,x-.5)),fy=Math.max(0,Math.min(height-1,y-.5)),ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy;
 const ix1=Math.min(width-1,ix+1),iy1=Math.min(height-1,iy+1),row0=(y0+iy)*stride+x0,row1=(y0+iy1)*stride+x0;
 return ((data[row0+ix]*(1-tx)+data[row0+ix1]*tx)*(1-ty)+(data[row1+ix]*(1-tx)+data[row1+ix1]*tx)*ty)/255;
}
