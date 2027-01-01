// Unity components: Spring / Character / Configurable Joint (3D), Nav Mesh
// Obstacle / Surface / Link, LOD Group, Billboard, Wind Zone.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const on=c=>c&&typeof c==='object'&&c.enabled!==false;

export const defaultSpringJoint3d=()=>({enabled:true,connectedId:0,spring:10,damper:.2,minDistance:0,maxDistance:0,anchorX:0,anchorY:0,anchorZ:0});
export const defaultCharacterJoint3d=()=>({enabled:true,connectedId:0,anchorX:0,anchorY:0,anchorZ:0,targetAnchorX:0,targetAnchorY:0,targetAnchorZ:0});
export const defaultConfigurableJoint3d=()=>({enabled:true,connectedId:0,xMotion:'locked',yMotion:'locked',zMotion:'locked',angularXMotion:'free',angularYMotion:'free',angularZMotion:'free',anchorX:0,anchorY:0,anchorZ:0,targetAnchorX:0,targetAnchorY:0,targetAnchorZ:0});
export const defaultNavMeshObstacle=()=>({enabled:true,carve:true,sizeX:0,sizeZ:0,centerX:0,centerZ:0});
export const defaultNavMeshSurface=()=>({enabled:true,useObjectBounds:true,sizeX:0,sizeZ:0});
export const defaultNavMeshLink=()=>({enabled:true,startX:0,startZ:0,endX:128,endZ:0,bidirectional:true,width:0});
export const defaultLodGroup=()=>({enabled:true,cullScreenHeight:.01,catalogLods:true,lodDistanceScale:1});
export const defaultBillboard=()=>({enabled:true,mode:'cylindrical'});
export const defaultWindZone=()=>({enabled:true,mode:'directional',radius:320,windMain:120,turbulence:40,pulseMagnitude:.5,pulseFrequency:.3});

const motion=[['locked','Locked'],['free','Free']];
export const miscComponentLabels=Object.freeze({
 springJoint3d:{enabled:'Actif',connectedId:'Connected Body · ID (0 = point du monde au départ)',spring:'Spring',damper:'Damper',minDistance:'Min Distance · m',maxDistance:'Max Distance · m',anchorX:'Anchor X · m',anchorY:'Anchor Y · m',anchorZ:'Anchor Z · m'},
 characterJoint3d:{enabled:'Actif',connectedId:'Connected Body · ID',anchorX:'Anchor X · m',anchorY:'Anchor Y · m',anchorZ:'Anchor Z · m',targetAnchorX:'Connected Anchor X · m',targetAnchorY:'Connected Anchor Y · m',targetAnchorZ:'Connected Anchor Z · m'},
 configurableJoint3d:{enabled:'Actif',connectedId:'Connected Body · ID',xMotion:'X Motion',yMotion:'Y Motion',zMotion:'Z Motion',angularXMotion:'Angular X Motion',angularYMotion:'Angular Y Motion',angularZMotion:'Angular Z Motion',anchorX:'Anchor X · m',anchorY:'Anchor Y · m',anchorZ:'Anchor Z · m',targetAnchorX:'Connected Anchor X · m',targetAnchorY:'Connected Anchor Y · m',targetAnchorZ:'Connected Anchor Z · m'},
 navMeshObstacle:{enabled:'Actif',carve:'Carve · bloque le chemin des agents',sizeX:'Size X (0 = taille de l’objet)',sizeZ:'Size Z / Y au sol (0 = taille de l’objet)',centerX:'Center X',centerZ:'Center Z / Y au sol'},
 navMeshSurface:{enabled:'Actif',useObjectBounds:'Zone = taille de l’objet',sizeX:'Size X (si non)',sizeZ:'Size Z (si non)'},
 navMeshLink:{enabled:'Actif',startX:'Start X (relatif)',startZ:'Start Z / Y au sol',endX:'End X',endZ:'End Z / Y au sol',bidirectional:'Bidirectional',width:'Width'},
 lodGroup:{enabled:'Actif',cullScreenHeight:'Culled sous · part de l’écran (0,01 = 1 %)',catalogLods:'LOD catalogue selon distance',lodDistanceScale:'Échelle des distances LOD'},
 billboard:{enabled:'Actif',mode:'Mode'},
 windZone:{enabled:'Actif',mode:'Mode',radius:'Radius (sphérique)',windMain:'Main',turbulence:'Turbulence',pulseMagnitude:'Pulse Magnitude (0–1)',pulseFrequency:'Pulse Frequency · Hz'}
});
export const miscComponentOptions=Object.freeze({
 configurableJoint3d:{xMotion:motion,yMotion:motion,zMotion:motion,angularXMotion:motion,angularYMotion:motion,angularZMotion:motion},
 billboard:{mode:[['cylindrical','Cylindrical · tourne autour de Y'],['spherical','Spherical · fait face (lacet seul ici)']]},
 windZone:{mode:[['directional','Directional · suit la rotation'],['spherical','Spherical · depuis le centre']]}
});

// Configurable Joint → the Rapier joint that matches its locked axes.
export function configurableJointKind(c){
 const lin=['xMotion','yMotion','zMotion'].map(k=>c?.[k]==='free'),ang=['angularXMotion','angularYMotion','angularZMotion'].map(k=>c?.[k]==='free');
 const freeLin=lin.filter(Boolean).length,freeAng=ang.filter(Boolean).length;
 if(!freeLin&&!freeAng)return {kind:'fixed'};
 if(!freeLin&&freeAng===3)return {kind:'ball'};
 if(!freeLin&&freeAng===1)return {kind:'hinge',axis:ang.map(v=>v?1:0)};
 if(freeLin===1&&!freeAng)return {kind:'prismatic',axis:lin.map(v=>v?1:0)};
 return {kind:'unsupported'};
}
// Spring Joint: Unity-like spring between anchors, applied to rigidbody velocity
// (synchronized to Rapier or the built-in solver). Distances in metres.
let springAnchors=new WeakMap();
export function resetUnityMisc(){springAnchors=new WeakMap();windClock=0}
const pos3=o=>[n(o.x)/64+n(o.w,32)/128,n(o.elevation3d)+n(o.h,32)/128,n(o.y)/64+n(o.depth3d,n(o.h,32))/128];
export function applySpringJoints3d(entities,dt){
 if(!(dt>0))return 0;let count=0;
 for(const o of entities||[]){
  const c=o?.springJoint3d,rb=o?.rigidbody3d;if(!on(c)||!rb||rb.enabled===false||rb.kinematic||o.enabled===false)continue;
  const other=n(c.connectedId)>0?(entities||[]).find(e=>e.id===n(c.connectedId)&&e!==o):null;
  const self=pos3(o).map((v,i)=>v+[n(c.anchorX),n(c.anchorY),n(c.anchorZ)][i]);
  let target=other?pos3(other):springAnchors.get(o);if(!target){target=self.slice();springAnchors.set(o,target)}
  const d=self.map((v,i)=>target[i]-v),len=Math.hypot(...d);
  const min=Math.max(0,n(c.minDistance)),max=Math.max(min,n(c.maxDistance));
  const stretch=len>max?len-max:len<min?len-min:0;if(len<1e-6&&!stretch)continue;
  const dir=len>1e-6?d.map(v=>v/len):[0,0,0],mass=Math.max(.001,n(rb.mass,1));
  const ov=other?.rigidbody3d?[n(other.rigidbody3d.vx)/64,n(other.rigidbody3d.vy),n(other.rigidbody3d.vz)/64]:[0,0,0];
  const v=[n(rb.vx)/64,n(rb.vy),n(rb.vz)/64],rel=dir.reduce((t,u,i)=>t+u*(v[i]-ov[i]),0);
  const force=n(c.spring,10)*stretch-n(c.damper,.2)*rel,a=dir.map(u=>u*force/mass*dt);
  rb.vx=n(rb.vx)+a[0]*64;rb.vy=n(rb.vy)+a[1];rb.vz=n(rb.vz)+a[2]*64;count++;
 }
 return count;
}
// Navigation: carved obstacles and walkable surfaces as blocking rectangles.
export function navBlockers(entities){
 const rects=[];const list=entities||[];
 for(const o of list){
  const c=o?.navMeshObstacle;if(!on(c)||c.carve===false||o.enabled===false)continue;
  const w=n(c.sizeX)>0?n(c.sizeX):n(o.w,32),h=n(c.sizeZ)>0?n(c.sizeZ):n(o.depth3d,n(o.h,32));
  const cx=n(o.x)+n(o.w,32)/2+n(c.centerX),cy=n(o.y)+n(o.depth3d,n(o.h,32))/2+n(c.centerZ);
  rects.push({id:'navObstacle:'+o.id,x:cx-w/2,y:cy-h/2,w,h,navObstacle:true});
 }
 const surfaces=list.filter(o=>on(o?.navMeshSurface)&&o.enabled!==false).map(o=>{const c=o.navMeshSurface,w=c.useObjectBounds===false&&n(c.sizeX)>0?n(c.sizeX):n(o.w,32),h=c.useObjectBounds===false&&n(c.sizeZ)>0?n(c.sizeZ):n(o.depth3d,n(o.h,32));return {x:n(o.x)+n(o.w,32)/2-w/2,y:n(o.y)+n(o.depth3d,n(o.h,32))/2-h/2,w,h}});
 if(surfaces.length){
  // Agents stay on the baked surfaces: everything around their union is blocked.
  const left=Math.min(...surfaces.map(s=>s.x)),top=Math.min(...surfaces.map(s=>s.y)),right=Math.max(...surfaces.map(s=>s.x+s.w)),bottom=Math.max(...surfaces.map(s=>s.y+s.h)),big=100000;
  rects.push({id:'navSurface:l',x:left-big,y:top-big,w:big,h:bottom-top+2*big},{id:'navSurface:r',x:right,y:top-big,w:big,h:bottom-top+2*big},{id:'navSurface:t',x:left,y:top-big,w:right-left,h:big},{id:'navSurface:b',x:left,y:bottom,w:right-left,h:big});
 }
 return rects;
}
export function navLinks(entities){
 return (entities||[]).filter(o=>on(o?.navMeshLink)&&o.enabled!==false).map(o=>{const c=o.navMeshLink,bx=n(o.x)+n(o.w,32)/2,by=n(o.y)+n(o.depth3d,n(o.h,32))/2;return {id:o.id,start:{x:bx+n(c.startX),y:by+n(c.startZ)},end:{x:bx+n(c.endX),y:by+n(c.endZ)},bidirectional:c.bidirectional!==false}});
}
// When no ground route exists, try one Off Mesh Link: start → link → target.
export function routeThroughLinks(from,to,links,find){
 let best=null;
 for(const l of links){
  for(const [a,b] of [[l.start,l.end],...(l.bidirectional?[[l.end,l.start]]:[])]){
   const p1=find(from,a);if(!p1?.length&&Math.hypot(from.x-a.x,from.y-a.y)>8)continue;
   const p2=find(b,to);if(!p2?.length&&Math.hypot(b.x-to.x,b.y-to.y)>8)continue;
   const route=[...(p1||[]),{x:a.x,y:a.y},{x:b.x,y:b.y,offMeshLink:l.id},...(p2||[])];
   const length=route.reduce((t,p,i)=>t+Math.hypot(p.x-(i?route[i-1].x:from.x),p.y-(i?route[i-1].y:from.y)),0);
   if(!best||length<best.length)best={route,length};
  }
 }
 return best?.route||null;
}
// LOD Group: culled when its height on screen falls below the threshold.
export function lodScreenHeight(o,cam,viewportHeight){
 const p=pos3(o),h=n(o.h,32)/64;
 if(cam.projection==='orthographic')return h/(2*Math.max(.01,n(cam.orthographicSize,5)));
 const d=[0,1,2].reduce((t,i)=>t+(p[i]-cam.eye[i])*cam.forward[i],0);if(d<=0)return 0;
 return h/(2*d*Math.tan((cam.fieldOfView||60)*Math.PI/360));
}
export const lodCulled=(o,cam,height)=>on(o?.lodGroup)&&!!cam&&lodScreenHeight(o,cam,height)<clamp(o.lodGroup.cullScreenHeight??.01,0,1);
// Billboard: the object's front (+Z) faces the camera around the vertical axis.
export function billboardRotation(o,cam){const p=pos3(o),dx=cam.eye[0]-p[0],dz=cam.eye[2]-p[2];return Math.hypot(dx,dz)<1e-6?n(o.rotation):Math.atan2(-dx,dz)*180/Math.PI}
// Wind Zone on FX particles (Unity wind affects particles and trees).
let windClock=0;
export function applyWindZones(particles,entities,dt,mode='2d'){
 const zones=(entities||[]).filter(o=>on(o?.windZone)&&o.enabled!==false);if(!zones.length||!(dt>0))return 0;
 windClock+=dt;let affected=0;
 for(const z of zones){
  const c=z.windZone,pulse=1+clamp(c.pulseMagnitude,0,1)*Math.sin(windClock*2*Math.PI*Math.max(0,n(c.pulseFrequency,.3))),main=n(c.windMain,120)*pulse,turb=Math.max(0,n(c.turbulence));
  const cx=n(z.x)+n(z.w,32)/2,cy=n(z.y)+n(z.h,32)/2,r=n(z.rotation)*Math.PI/180;
  const dir=mode==='3d'?[-Math.sin(r),Math.cos(r)]:[Math.cos(r),Math.sin(r)];
  for(const p of particles){
   if(p.mode&&p.mode!==mode)continue;let fx,fy;
   if(c.mode==='spherical'){const dx=p.x-cx,dy=p.y-cy,d=Math.hypot(dx,dy);if(d>Math.max(1,n(c.radius,320))||d<1e-6)continue;const fall=1-d/Math.max(1,n(c.radius,320));fx=dx/d*main*fall;fy=dy/d*main*fall}
   else{fx=dir[0]*main;fy=dir[1]*main}
   const seed=Math.sin((p.x*12.9898+p.y*78.233+windClock*3.1)*.01)*43758.5453,jitter=(seed-Math.floor(seed))*2-1;
   p.vx+=(fx+jitter*turb)*dt;p.vy+=(fy-jitter*turb*.5)*dt;affected++;
  }
 }
 return affected;
}

// Unity Mesh Renderer › Lighting: Cast Shadows (On / Off / Shadows Only) and Receive Shadows.
export const defaultMeshShadows=()=>({enabled:true,castShadows:'on',receiveShadows:true,offscreenCasters:true});
export const meshShadowsLabels=Object.freeze({enabled:'Actif',castShadows:'Cast Shadows',offscreenCasters:'Ombres hors champ',receiveShadows:'Receive Shadows'});
export const meshShadowsOptions=Object.freeze({castShadows:[['on','On'],['off','Off'],['shadowsOnly','Shadows Only · invisible, ombre seule']]});
// The older per-object flag `castShadows:false` keeps its meaning.
export function shadowCasting(o){
 if(o?.castShadows===false)return 'off';
 const c=o?.meshShadows;if(!on(c))return 'on';
 return c.castShadows==='off'||c.castShadows===false?'off':c.castShadows==='shadowsOnly'?'shadowsOnly':'on';
}
export const receivesShadows=o=>!(on(o?.meshShadows)&&o.meshShadows.receiveShadows===false);
