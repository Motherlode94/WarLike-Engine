// Capture camera: yaw 0 looks from +Z, pitch 90 looks down from +Y.
export function spriteCamera({width,height,pixelsPerMeter=64,yaw=0,pitch=0,pivot=[0,0,0],anchor=[width/2,height/2],distance,tiled=false}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>(tiled?8192:2048)||height>(tiled?8192:2048)||width*height>(tiled?67108864:4194304))throw Error(tiled?'Invalid tiled capture dimensions (max 8192 × 8192)':'Invalid capture dimensions (max 2048 × 2048)');
 if(!Number.isFinite(pixelsPerMeter)||pixelsPerMeter<=0||pixelsPerMeter>1024||!Number.isFinite(yaw)||!Number.isFinite(pitch)||pitch< -90||pitch>90||!Number.isFinite(distance)||distance<=0)throw Error('Invalid capture camera');
 if(!Array.isArray(pivot)||pivot.length!==3||!pivot.every(Number.isFinite)||!Array.isArray(anchor)||anchor.length!==2||!anchor.every(Number.isFinite)||anchor[0]<0||anchor[0]>width||anchor[1]<0||anchor[1]>height)throw Error('Invalid pivot/anchor');
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
 const right=[ca,0,-sa],up=[-sa*sb,cb,-ca*sb],forward=[-sa*cb,-sb,-ca*cb];
 const center=pivot.map((v,i)=>v+right[i]*(width/2-anchor[0])/pixelsPerMeter+up[i]*(anchor[1]-height/2)/pixelsPerMeter);
 const eye=center.map((v,i)=>v-forward[i]*distance);
 return {width,height,pixelsPerMeter,anchor:[...anchor],pivot:[...pivot],eye,center,right,up,forward,projection:'orthographic',orthographicSize:height/(2*pixelsPerMeter),nearClip:Math.max(.0001,distance/10000),farClip:distance*2};
}
// WebGL target is bottom-up and accumulates premultiplied RGBA. Produce straight alpha, top-left.
export function straightSpritePixels(bytes,width,height,scale=1){
 if(![1,2].includes(scale)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||bytes.length!==width*height*scale*scale*4)throw Error('Invalid RGBA dimensions');
 const out=new Uint8ClampedArray(width*height*4),sw=width*scale,sh=height*scale;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let r=0,g=0,b=0,a=0;
  for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const i=((sh-1-y*scale-dy)*sw+x*scale+dx)*4;r+=bytes[i];g+=bytes[i+1];b+=bytes[i+2];a+=bytes[i+3]}
  const i=(y*width+x)*4;out[i+3]=Math.round(a/(scale*scale));if(out[i+3]){out[i]=Math.round(r*255/a);out[i+1]=Math.round(g*255/a);out[i+2]=Math.round(b*255/a)}
 }
 return out;
}

/** Top-left output tiles, with a bottom-left WebGL viewport offset.
 * All tiles share the full camera, projection, depth and lighting. */
export function spriteCaptureTiles(width,height,{tileSize=2048,supersample=1,bufferLimit=2048,viewportLimit=[16384,16384]}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>8192||height>8192||!Number.isInteger(tileSize)||tileSize<1||tileSize>2048||![1,2].includes(supersample)||!Number.isInteger(bufferLimit)||bufferLimit<supersample)throw Error('Invalid tiled capture dimensions or tile budget');
 const sw=width*supersample,sh=height*supersample;
 if(sw>viewportLimit[0]||sh>viewportLimit[1])throw Error('Full capture exceeds GPU viewport dimensions');
 const edge=Math.min(tileSize,Math.floor(Math.min(bufferLimit,2048)/supersample));
 const tiles=[];
 for(let y=0;y<height;y+=edge)for(let x=0;x<width;x+=edge){
  const w=Math.min(edge,width-x),h=Math.min(edge,height-y);
  tiles.push({x,y,width:w,height:h,viewport:[0-x*supersample,0-(height-y-h)*supersample,sw,sh]});
 }
 return tiles;
}
export function copySpriteTile(target,width,height,tile,rgba){
 const {x,y,width:w,height:h}=tile;
 if(target.length!==width*height*4||rgba.length!==w*h*4||![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<1||h<1||x+w>width||y+h>height)throw Error('Invalid sprite tile');
 for(let row=0;row<h;row++)target.set(rgba.subarray(row*w*4,(row+1)*w*4),((y+row)*width+x)*4);
}
