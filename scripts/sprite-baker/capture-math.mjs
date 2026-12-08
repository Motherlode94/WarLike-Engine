// Capture camera: yaw 0 looks from +Z, pitch 90 looks down from +Y.
export function spriteCamera({width,height,pixelsPerMeter=64,yaw=0,pitch=0,pivot=[0,0,0],anchor=[width/2,height/2],distance}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>2048||height>2048||width*height>4194304)throw Error('Invalid capture dimensions (max 2048 × 2048)');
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
