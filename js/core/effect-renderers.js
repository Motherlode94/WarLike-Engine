// Unity "Effects" components with a real 2D (canvas) and 3D (WebGL) renderer.
// Line Renderer · Trail Renderer · Particle System Force Field · Lens Flare.
// Positions are scene units (64 = 1 m in 3D). In 3D, a point "x,y,z" maps to
// X, ground Y (world Z) and height z (scene units), like the rest of the engine.
import {profileDraw} from './runtime-profiler.js';
import {markerStrips} from './ground-markers.js';
import {rotationQuaternion3d} from './collider-3d.js';
import {quaternionRotate3} from './math-kernel.js';
import {clothTriangles} from './cloth-3d.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const hex=value=>{const m=/^#([0-9a-f]{6})$/i.exec(String(value||''));const v=m?m[1]:'ffffff';return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255)};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const css=(rgb,alpha)=>`rgba(${rgb.map(v=>Math.round(v*255)).join(',')},${clamp(alpha,0,1)})`;

export const effectComponentIds=Object.freeze(['lineRenderer','trailRenderer','particleSystemForceField','lensFlare','halo']);
export const defaultLineRenderer=()=>({enabled:true,positions:'0,0,0 ; 128,0,0',useWorldSpace:false,loop:false,startWidth:4,endWidth:4,startColor:'#ffffff',endColor:'#ffffff',startAlpha:1,endAlpha:1});
export const defaultTrailRenderer=()=>({enabled:true,time:1,minVertexDistance:4,startWidth:12,endWidth:0,startColor:'#ffffff',endColor:'#ffffff',startAlpha:1,endAlpha:0,emitting:true});
export const defaultParticleSystemForceField=()=>({enabled:true,radius:160,directionX:0,directionY:0,directionZ:0,gravity:0,drag:0});
export const defaultLensFlare=()=>({enabled:true,brightness:1,color:'#fff1c4',fadeSpeed:3});
// Unity Halo: a soft glow around the object (lamp, pickup, magic).
export const defaultHalo=()=>({enabled:true,color:'#ffd27a',size:96,intensity:1});
export const effectComponentLabels=Object.freeze({
 lineRenderer:{enabled:'Actif',positions:'Positions · « x,y,z ; x,y,z » (unités de scène)',useWorldSpace:'Use World Space (sinon relatif à l’objet)',loop:'Loop · relier le dernier au premier',startWidth:'Start Width',endWidth:'End Width',startColor:'Start Color',endColor:'End Color',startAlpha:'Start Alpha (0–1)',endAlpha:'End Alpha (0–1)'},
 trailRenderer:{enabled:'Actif',time:'Time · durée de la traînée (s)',minVertexDistance:'Min Vertex Distance',startWidth:'Start Width',endWidth:'End Width',startColor:'Start Color',endColor:'End Color',startAlpha:'Start Alpha (0–1)',endAlpha:'End Alpha (0–1)',emitting:'Emitting'},
 particleSystemForceField:{enabled:'Actif',radius:'Rayon (unités de scène)',directionX:'Direction X',directionY:'Direction Y / Z au sol',directionZ:'Direction verticale (3D)',gravity:'Gravity · attire vers le centre (+) ou repousse (−)',drag:'Drag (0–10)'},
 lensFlare:{enabled:'Actif',brightness:'Brightness (0–4)',color:'Color',fadeSpeed:'Fade Speed'},
 halo:{enabled:'Actif',color:'Color',size:'Size · rayon (unités de scène)',intensity:'Intensité (0–4)'}
});

export function parsePositions(text){
 return String(text??'').split(';').slice(0,256).map(part=>part.split(',').map(v=>v.trim()).filter(Boolean).map(Number)).filter(p=>p.length>=2&&p.every(Number.isFinite)).map(p=>[p[0],p[1],p[2]??0]);
}
const mode3d=(o,mode)=>mode==='3d'||o?.type==='mesh3d';
// Centre of an object in scene units: [x, groundY, height].
export function effectAnchor(o,mode){
 const is3d=mode3d(o,mode);
 return [n(o.x)+n(o.w,32)/2,n(o.y)+(is3d?n(o.depth3d,n(o.h,32)):n(o.h,32))/2,is3d?n(o.elevation3d)*64+n(o.h,32)/2:0];
}
// World points of a Line Renderer (scene units).
export function linePoints(o,mode){
 const c=o?.lineRenderer;if(!c)return [];
 const local=parsePositions(c.positions);if(c.useWorldSpace)return local;
 const a=effectAnchor(o,mode);
 if(!mode3d(o,mode)){
  const r=n(o.rotation)*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r);
  return local.map(([x,y,z])=>[a[0]+x*cs-y*sn,a[1]+x*sn+y*cs,z]);
 }
 const q=rotationQuaternion3d(o),Q=[q.x,q.y,q.z,q.w];
 // Engine axes: X, up (height), Z (ground Y).
 return local.map(([x,y,z])=>{const v=quaternionRotate3(Q,[x,z,y]);return [a[0]+v[0],a[1]+v[2],a[2]+v[1]]});
}

// Trail Renderer runtime: sampled positions, aged out after `time` seconds.
let trails=new WeakMap(),clock=0;
export function resetEffectRenderers(){trails=new WeakMap();clock=0}
export function updateEffectRenderers(dt,ctx){
 if(!ctx?.playing)return;const step=Math.min(.1,Math.max(0,n(dt)));clock+=step;
 for(const o of Array.isArray(ctx.entities)?ctx.entities:[]){
  const c=o?.trailRenderer;if(!c||c.enabled===false||o.enabled===false)continue;
  const list=trails.get(o)||[];trails.set(o,list);
  const life=clamp(c.time??1,.01,60);
  while(list.length&&clock-list[0].t>life)list.shift();
  if(c.emitting===false||o._sequenceDestroyed)continue;
  const p=effectAnchor(o,ctx.mode),last=list.at(-1);
  if(!last||Math.hypot(p[0]-last.p[0],p[1]-last.p[1],p[2]-last.p[2])>=Math.max(0,n(c.minVertexDistance,4)))list.push({p,t:clock});
  else last.head=p;
  if(list.length>2048)list.shift();
 }
}
// Trail points, oldest first, with their age ratio (0 = newest, 1 = oldest).
export function trailPoints(o,mode){
 const c=o?.trailRenderer,list=trails.get(o);if(!c||!list?.length)return [];
 const life=clamp(c.time??1,.01,60),points=list.map(s=>({p:s.p,age:clamp((clock-s.t)/life,0,1)}));
 const head=list.at(-1).head||effectAnchor(o,mode);points.push({p:head,age:0});
 return points;
}
// Strips to draw: [{points:[[x,y,z]…], width(t), color(t), alpha(t)}], t=0 start (Unity)
export function effectStrips(entities,mode){
 const strips=[];
 for(const o of entities||[]){
  if(!o||o.enabled===false||o.visible===false||o._sequenceDestroyed)continue;
  const line=o.lineRenderer;
  if(line&&line.enabled!==false){const points=linePoints(o,mode);if(line.loop&&points.length>2)points.push(points[0]);if(points.length>1)strips.push({points,style:line,ts:points.map((_,i)=>i/(points.length-1))})}
  const trail=o.trailRenderer;
  if(trail&&trail.enabled!==false){const pts=trailPoints(o,mode);if(pts.length>1)strips.push({points:pts.map(p=>p.p),style:trail,ts:pts.map(p=>p.age)})}
 }
 return strips;
}
const styleAt=(s,t)=>({width:Math.max(0,n(s.startWidth,4)+(n(s.endWidth,4)-n(s.startWidth,4))*t),color:mix(hex(s.startColor),hex(s.endColor),t),alpha:clamp(n(s.startAlpha,1)+(n(s.endAlpha,1)-n(s.startAlpha,1))*t,0,1)});
export {styleAt as effectStyleAt};

// 2D: drawn in world space, above sprites.
// Halos of the scene: centre [x, groundY, height] and radius in scene units.
export function haloDiscs(entities,mode){
 const discs=[];
 for(const o of entities||[]){
  const c=o?.halo;if(!c||c.enabled===false||o.enabled===false||o.visible===false)continue;
  const radius=clamp(c.size,0,4096),alpha=clamp(c.intensity,0,4)*.45;if(!(radius>0)||!(alpha>0))continue;
  discs.push({id:o.id,center:effectAnchor(o,mode),radius,color:hex(c.color||'#ffd27a'),alpha:Math.min(1,alpha)});
 }
 return discs;
}
export function drawEffectRenderers2d(ctx,entities){
 const halos=haloDiscs(entities,'2d');
 if(halos.length){
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const h of halos){
   const gradient=ctx.createRadialGradient(h.center[0],h.center[1],0,h.center[0],h.center[1],h.radius);
   gradient.addColorStop(0,css(h.color,h.alpha));gradient.addColorStop(1,css(h.color,0));
   ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(h.center[0],h.center[1],h.radius,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
 }
 drawStrips2d(ctx,effectStrips(entities,'2d'));
}
/** Strips in world space on a 2D canvas (Line / Trail Renderers, ground markers). @param {any} ctx @param {any[]} strips */
export function drawStrips2d(ctx,strips){
 if(!strips.length)return;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 for(const strip of strips)for(let i=1;i<strip.points.length;i++){
  const a=strip.points[i-1],b=strip.points[i],st=styleAt(strip.style,(strip.ts[i-1]+strip.ts[i])/2);
  if(st.width<=0||st.alpha<=0)continue;
  ctx.strokeStyle=css(st.color,st.alpha);ctx.lineWidth=st.width;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
 }
 ctx.restore();
}

// Particle System Force Field: acts on FX particles inside its radius.
export function applyParticleForceFields(particles,entities,dt,mode='2d'){
 const fields=(entities||[]).filter(o=>o?.particleSystemForceField&&o.particleSystemForceField.enabled!==false&&o.enabled!==false);
 if(!fields.length||!(dt>0))return 0;let affected=0;
 for(const f of fields){
  const c=f.particleSystemForceField,center=effectAnchor(f,mode),radius=Math.max(1,n(c.radius,160));
  const dir=[n(c.directionX),n(c.directionY),n(c.directionZ)],gravity=n(c.gravity),drag=clamp(c.drag,0,10);
  for(const p of particles){
   if(p.mode&&p.mode!==mode)continue;
   const d=[center[0]-p.x,center[1]-p.y,mode==='3d'?center[2]-n(p.z):0],dist=Math.hypot(...d);
   if(dist>radius)continue;affected++;
   const pull=dist>1e-6?d.map(v=>v/dist*gravity):[0,0,0];
   p.vx+=(dir[0]+pull[0])*dt;p.vy+=(dir[1]+pull[1])*dt;if(mode==='3d')p.vz=n(p.vz)+(dir[2]+pull[2])*dt;
   if(drag>0){const k=Math.exp(-drag*dt);p.vx*=k;p.vy*=k;if(mode==='3d')p.vz*=k}
  }
 }
 return affected;
}

// Lens Flare: screen elements along the line from the light to the centre.
export function lensFlareElements(screen,width,height,{brightness=1,color='#fff1c4'}={}){
 if(!screen)return [];
 const cx=width/2,cy=height/2,dx=cx-screen.x,dy=cy-screen.y,rgb=hex(color),b=clamp(brightness,0,4);
 const edge=Math.max(Math.abs(screen.x-cx)/(width/2),Math.abs(screen.y-cy)/(height/2));
 const fade=clamp(1.15-edge,0,1)*b;if(fade<=0)return [];
 return [[0,.16,.9],[.35,.05,.35],[.6,.09,.25],[1,.035,.4],[1.35,.12,.18],[1.8,.06,.3]].map(([t,size,a])=>({x:screen.x+dx*t,y:screen.y+dy*t,radius:size*height,color:rgb,alpha:a*fade}));
}

// 3D: camera-facing ribbons and screen-space flares, same lens as the scene.
export function createEffectRenderer3d(gl){
 const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const vs=compile(gl.VERTEX_SHADER,`precision highp float;attribute vec3 aPosition;attribute vec4 aColor;uniform vec3 uEye,uRight,uUp,uForward;uniform float uAspect,uProjection,uNear,uFar,uOrthoSize;uniform bool uOrtho,uScreen;varying vec4 vColor;void main(){vColor=aColor;if(uScreen){gl_Position=vec4(aPosition.xy,0.,1.);return;}vec3 rel=aPosition-uEye;if(uOrtho){float od=dot(rel,uForward);gl_Position=vec4(dot(rel,uRight)/(uOrthoSize*uAspect),dot(rel,uUp)/uOrthoSize,2.*(od-uNear)/(uFar-uNear)-1.,1.);}else{float d=max(.01,dot(rel,uForward));gl_Position=vec4(dot(rel,uRight)*uProjection/uAspect,dot(rel,uUp)*uProjection,d*(uFar+uNear)/(uFar-uNear)-2.*uFar*uNear/(uFar-uNear),d);}}`);
 const fs=compile(gl.FRAGMENT_SHADER,`precision mediump float;varying vec4 vColor;void main(){gl_FragColor=vColor;}`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const buffer=gl.createBuffer(),aPosition=gl.getAttribLocation(program,'aPosition'),aColor=gl.getAttribLocation(program,'aColor');
 const u=Object.fromEntries(['Eye','Right','Up','Forward','Aspect','Projection','Near','Far','OrthoSize','Ortho','Screen'].map(k=>[k,gl.getUniformLocation(program,'u'+k)]));
 const flareAlpha=new Map();const stats={vertices:0};
 const upload=data=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(aPosition);gl.vertexAttribPointer(aPosition,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(aColor);gl.vertexAttribPointer(aColor,4,gl.FLOAT,false,28,12)};
 function draw(cam,entities,size,{dt=0,project=null}={}){
  stats.vertices=0;if(!cam)return;
  const strips=[...effectStrips(entities,'3d'),...markerStrips(entities,'3d')],flares=(entities||[]).filter(o=>o?.lensFlare&&o.lensFlare.enabled!==false&&o.enabled!==false),halos=haloDiscs(entities,'3d');
  const cloth=clothTriangles(entities);
  if(!strips.length&&!flares.length&&!flareAlpha.size&&!halos.length&&!cloth.length)return;
  gl.useProgram(program);
  gl.uniform3fv(u.Eye,cam.eye);gl.uniform3fv(u.Right,cam.right);gl.uniform3fv(u.Up,cam.up);gl.uniform3fv(u.Forward,cam.forward);
  gl.uniform1f(u.Aspect,size[0]/Math.max(1,size[1]));gl.uniform1f(u.Projection,1/Math.tan((cam.fieldOfView||60)*Math.PI/360));gl.uniform1f(u.Near,cam.nearClip||.1);gl.uniform1f(u.Far,cam.farClip||300);
  gl.uniform1i(u.Ortho,cam.projection==='orthographic'?1:0);gl.uniform1f(u.OrthoSize,Math.max(.01,Number(cam.orthographicSize)||5));
  // Unity Cloth: opaque, two-sided, written to depth so the rest of the scene sorts against it.
  if(cloth.length){gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);upload(cloth);gl.uniform1i(u.Screen,0);gl.drawArrays(gl.TRIANGLES,0,cloth.length/7);profileDraw(cloth.length/7,'triangles','markers-and-effects');stats.vertices+=cloth.length/7}
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthMask(false);
  const data=[];
  for(const strip of strips){
   const pts=strip.points.map(p=>[p[0]/64,p[2]/64,p[1]/64]);
   for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
    const view=[cam.eye[0]-(a[0]+b[0])/2,cam.eye[1]-(a[1]+b[1])/2,cam.eye[2]-(a[2]+b[2])/2];
    let side=[t[1]*view[2]-t[2]*view[1],t[2]*view[0]-t[0]*view[2],t[0]*view[1]-t[1]*view[0]];const len=Math.hypot(...side);if(len<1e-9)continue;side=side.map(v=>v/len);
    const sa=styleAt(strip.style,strip.ts[i-1]),sb=styleAt(strip.style,strip.ts[i]);
    const wa=sa.width/128,wb=sb.width/128,ca=[...sa.color,sa.alpha],cb=[...sb.color,sb.alpha];
    const a1=a.map((v,k)=>v+side[k]*wa),a2=a.map((v,k)=>v-side[k]*wa),b1=b.map((v,k)=>v+side[k]*wb),b2=b.map((v,k)=>v-side[k]*wb);
    data.push(...a1,...ca,...a2,...ca,...b1,...cb,...a2,...ca,...b2,...cb,...b1,...cb);
   }
  }
  if(data.length){upload(data);gl.uniform1i(u.Screen,0);gl.drawArrays(gl.TRIANGLES,0,data.length/7);profileDraw(data.length/7,'triangles','markers-and-effects');stats.vertices+=data.length/7}
  // Halos: camera-facing additive discs in the world, hidden by nearer geometry.
  if(halos.length){
   const haloData=[],segs=24;
   for(const h of halos){
    const c=[h.center[0]/64,h.center[2]/64,h.center[1]/64],r=h.radius/64,inner=[...h.color,h.alpha],outer=[...h.color,0];
    const rim=t=>[c[0]+(cam.right[0]*Math.cos(t)+cam.up[0]*Math.sin(t))*r,c[1]+(cam.right[1]*Math.cos(t)+cam.up[1]*Math.sin(t))*r,c[2]+(cam.right[2]*Math.cos(t)+cam.up[2]*Math.sin(t))*r];
    for(let s=0;s<segs;s++)haloData.push(...c,...inner,...rim(s/segs*Math.PI*2),...outer,...rim((s+1)/segs*Math.PI*2),...outer);
   }
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE);upload(haloData);gl.uniform1i(u.Screen,0);gl.drawArrays(gl.TRIANGLES,0,haloData.length/7);profileDraw(haloData.length/7,'triangles','markers-and-effects');stats.vertices+=haloData.length/7;gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  }
  // Lens flares: additive, no depth, faded in/out like Unity's Fade Speed.
  const flareData=[];const seen=new Set();
  for(const o of flares){
   seen.add(o.id);const a=effectAnchor(o,'3d'),world=[a[0]/64,a[2]/64,a[1]/64];
   const screen=project?project(world,cam,size[0],size[1]):null;
   const onScreen=!!screen&&screen.x>=0&&screen.x<=size[0]&&screen.y>=0&&screen.y<=size[1];
   const target=onScreen?1:0,speed=Math.max(.01,n(o.lensFlare.fadeSpeed,3));
   const current=flareAlpha.get(o.id)??0,next=current+(target-current)*Math.min(1,dt*speed);flareAlpha.set(o.id,next);
   if(!screen||next<=.002)continue;
   for(const e of lensFlareElements(screen,size[0],size[1],o.lensFlare)){
    const cx=e.x/size[0]*2-1,cy=1-e.y/size[1]*2,rx=e.radius/size[0]*2,ry=e.radius/size[1]*2,c=[...e.color,e.alpha*next];
    const segs=20;for(let s=0;s<segs;s++){const t0=s/segs*Math.PI*2,t1=(s+1)/segs*Math.PI*2;flareData.push(cx,cy,0,...c,cx+Math.cos(t0)*rx,cy+Math.sin(t0)*ry,0,...e.color,0,cx+Math.cos(t1)*rx,cy+Math.sin(t1)*ry,0,...e.color,0)}
   }
  }
  for(const id of flareAlpha.keys())if(!seen.has(id))flareAlpha.delete(id);
  if(flareData.length){gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);upload(flareData);gl.uniform1i(u.Screen,1);gl.drawArrays(gl.TRIANGLES,0,flareData.length/7);profileDraw(flareData.length/7,'triangles','markers-and-effects');stats.vertices+=flareData.length/7;gl.enable(gl.DEPTH_TEST)}
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.disableVertexAttribArray(aPosition);gl.disableVertexAttribArray(aColor);
 }
 return {draw,stats};
}
