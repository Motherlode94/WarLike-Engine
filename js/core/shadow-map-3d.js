// WebGL1 directional shadow-map support. RGBA8 depth packing avoids requiring
// depth-texture extensions and is compatible with isolated Web exports.
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length=v=>Math.hypot(...v);
const normal=v=>{const n=length(v);return n>1e-6?v.map(x=>x/n):null;};
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const scale=(v,n)=>v.map(x=>x*n);
export function sunShadowFrame3d(camera,sun,{focusDistance=16,distance=65,extent=38,near=.1,far=145}={}){
 if(!Array.isArray(camera?.eye)||!Array.isArray(camera?.forward))return null;
 const light=normal(sun),look=normal(camera.forward);
 if(!light||!look||![...camera.eye,...sun,...camera.forward,focusDistance,distance,extent,near,far].every(Number.isFinite)||extent<=0||near<=0||far<=near)return null;
 const target=add(camera.eye,scale(look,focusDistance));
 const eye=add(target,scale(light,distance));
 const forward=scale(light,-1),upGuide=Math.abs(forward[1])>.97?[0,0,1]:[0,1,0];
 const right=normal(cross(forward,upGuide));
 if(!right)return null;
 const up=normal(cross(right,forward));
 return {eye,right,up,forward,extent,near,far,target};
}
export function createSunShadowMap3d(gl,{size=1024,width=size,height=size}={}){
 if(!gl||![width,height].every(v=>Number.isInteger(v)&&v>=64&&v<=4096))throw Error('Shadow map invalide');
 const texture=gl.createTexture(),depth=gl.createRenderbuffer(),framebuffer=gl.createFramebuffer();
 if(!texture||!depth||!framebuffer)throw Error('Allocation shadow map impossible');
 gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 const valid=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.bindRenderbuffer(gl.RENDERBUFFER,null);
 gl.bindTexture(gl.TEXTURE_2D,null);
 if(!valid){
  gl.deleteFramebuffer(framebuffer);gl.deleteRenderbuffer(depth);gl.deleteTexture(texture);
  throw Error('Shadow framebuffer incomplet');
 }
 return {texture,framebuffer,depth,size,width,height,destroy(){
  gl.deleteFramebuffer(framebuffer);gl.deleteRenderbuffer(depth);gl.deleteTexture(texture);
 }};
}

// ---- Shadows of Point and Spot lights (Unity Light › Shadow Type) ----
// One atlas of 4 × 2 tiles. A Spot light uses one tile (its cone), a Point light six (one per cube face,
// +X −X +Y −Y +Z −Z, 90° each). The nearest shadowed lights take tiles first, up to 8 tiles a frame.
export const LOCAL_SHADOW_COLUMNS=4,LOCAL_SHADOW_ROWS=2,LOCAL_SHADOW_TILES=8,LOCAL_SHADOW_NEAR=.05;
export const POINT_SHADOW_FACES=Object.freeze([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]);
/** The same basis as the shader: right and up of a shadow view looking along `forward`. */
export function shadowBasis3d(forward){
 const f=normal(forward)||[0,0,1],g=Math.abs(f[1])>.97?[0,0,1]:[0,1,0],right=normal(cross(f,g))||[1,0,0],up=cross(right,f);
 return {forward:f,right,up};
}
/**
 * Tiles of the shadow atlas for the lights of this frame (same order as the shader's lights).
 * @param {{spot:boolean,shadows:string}[]} lamps
 * @returns {number[]} first tile of each light, −1 without shadows
 */
export function planLocalShadows3d(lamps,{tiles=LOCAL_SHADOW_TILES}={}){
 let next=0;
 return lamps.map(l=>{if(!l||l.shadows==='none'||!l.shadows)return -1;const need=l.spot?1:6;if(next+need>tiles)return -1;const start=next;next+=need;return start});
}
/**
 * Shadow views to render for one light: one per tile ({tile, eye, forward, right, up, factor, near, far}).
 * factor = 1 / tan(half field of view): the spot's outer angle, 90° for a cube face.
 */
export function localShadowViews3d(light,start){
 if(start<0)return [];
 const near=LOCAL_SHADOW_NEAR,far=Math.max(near+.1,light.range);
 if(light.spot){const b=shadowBasis3d(light.direction),half=Math.min(Math.PI*.49,Math.acos(Math.max(-1,Math.min(1,light.cone)))+.02);return [{tile:start,eye:light.position,...b,factor:1/Math.tan(half),near,far}]}
 return POINT_SHADOW_FACES.map((face,i)=>({tile:start+i,eye:light.position,...shadowBasis3d(face),factor:1,near,far}));
}

// Conservative perspective shadow-face rejection. The sphere must be in world
// coordinates and enclose the entire caster. Unknown bounds always draw.
export function shadowFaceContainsSphere3d(view,sphere){
 if(!view||!sphere||!Array.isArray(sphere.c)||sphere.c.length!==3||!Number.isFinite(sphere.r)||sphere.r<0)return true;
 const {eye,right,up,forward,factor,near,far}=view;
 if(![eye,right,up,forward].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||!sphere.c.every(Number.isFinite)||![factor,near,far].every(Number.isFinite)||factor<=0||near<0||far<near)return true;
 const d=sphere.c.map((v,i)=>v-eye[i]),r=sphere.r,dot=v=>d[0]*v[0]+d[1]*v[1]+d[2]*v[2];
 const z=dot(forward),x=dot(right),y=dot(up),margin=r*Math.hypot(factor,1);
 if(z+r<near||z-r>far)return false;
 return factor*Math.abs(x)-z<=margin&&factor*Math.abs(y)-z<=margin;
}
