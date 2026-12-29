import {profileDraw} from './runtime-profiler.js';
import {fxRuntime,fxColor,activeParticleTextures,particleTextureImage} from './fx-runtime.js';
import {particleTile} from './particle-system.js';
import {effectOwnerVisible} from './active-hierarchy.js';
// At most 8 embedded textures plus procedural, per blend mode.
export function createFxRenderer3d(gl){
 const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const vs=compile(gl.VERTEX_SHADER,`precision highp float;attribute vec3 aPosition;attribute float aSize;attribute vec4 aColor;attribute vec2 aStyle;attribute vec4 aTile;attribute vec2 aAspect;uniform vec3 uEye,uRight,uUp,uForward;uniform vec2 uViewport;uniform float uMaxPoint,uProjection,uNear,uFar,uOrthoSize;uniform bool uOrtho;varying vec4 vColor;varying vec2 vStyle;varying mediump vec4 vTile;varying mediump vec2 vAspect;void main(){vec3 rel=aPosition-uEye;float aspect=uViewport.x/uViewport.y;if(uOrtho){float od=dot(rel,uForward);gl_Position=vec4(dot(rel,uRight)/(uOrthoSize*aspect),dot(rel,uUp)/uOrthoSize,2.*(od-uNear)/(uFar-uNear)-1.,1.);gl_PointSize=clamp(aSize*uViewport.y*.5/uOrthoSize,1.,uMaxPoint);}else{float d=max(.01,dot(rel,uForward));gl_Position=vec4(dot(rel,uRight)*uProjection/aspect,dot(rel,uUp)*uProjection,d*(uFar+uNear)/(uFar-uNear)-2.*uFar*uNear/(uFar-uNear),d);gl_PointSize=clamp(aSize*uViewport.y*.5*uProjection/d,1.,uMaxPoint);}vColor=aColor;vStyle=aStyle;vTile=aTile;vAspect=aAspect;}`);
 const fs=compile(gl.FRAGMENT_SHADER,`precision mediump float;varying vec4 vColor;varying vec2 vStyle;varying mediump vec4 vTile;varying mediump vec2 vAspect;uniform sampler2D uTexture;void main(){vec2 p=(gl_PointCoord-vec2(.5))*2.;float c=cos(vStyle.x),s=sin(vStyle.x);vec2 q=vec2(c*p.x-s*p.y,s*p.x+c*p.y);float r=length(p);if(vStyle.y>3.5){vec2 uv=q/vAspect*.70710678+vec2(.5);if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)discard;gl_FragColor=texture2D(uTexture,vTile.xy+uv*vTile.zw)*vColor;return;}if(vStyle.y>2.5){if(max(abs(q.x),abs(q.y))>.7071)discard;gl_FragColor=vColor;return;}if(r>1.)discard;if(vStyle.y>1.5){gl_FragColor=vColor;return;}float glow=pow(1.-r,1.6);vec3 core=vStyle.y>.5?vColor.rgb:mix(vColor.rgb,vec3(1.),pow(max(0.,1.-r*4.),2.)*.65);gl_FragColor=vec4(core,vColor.a*glow);}`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const buffer=gl.createBuffer(),attributes=['aPosition','aSize','aColor','aStyle','aTile','aAspect'].map(name=>gl.getAttribLocation(program,name)),u=Object.fromEntries(['Eye','Right','Up','Forward','Viewport','MaxPoint','Projection','Near','Far','Ortho','OrthoSize','Texture'].map(k=>[k,gl.getUniformLocation(program,'u'+k)])),maxPoint=Math.max(1,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]);
 let storage=new Float32Array(16*20000);const stats={particles:0,drawCalls:0};const colors=new Map();
 const textures=new Map();let fallbackTexture=null;
 const textureFor=source=>{
  const image=particleTextureImage(source);if(!image)return null;
  let entry=textures.get(source);if(entry)return entry;
  const texture=gl.createTexture();if(!texture)return null;gl.bindTexture(gl.TEXTURE_2D,texture);
  const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),premultiply=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
  try{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}
  catch{gl.deleteTexture(texture);return null}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premultiply)}
  entry={texture,width:image.naturalWidth,height:image.naturalHeight};textures.set(source,entry);return entry;
 };
 const rgb=color=>{const key=fxColor(color);if(!colors.has(key)){if(colors.size>128)colors.clear();colors.set(key,[1,3,5].map(i=>parseInt(key.slice(i,i+2),16)/255))}return colors.get(key)};
 function draw(camera,width,height,entities=[],viewportSize=null,hidden=null){
  stats.particles=0;stats.drawCalls=0;const active=activeParticleTextures(fxRuntime.particles,'3d');for(const [key,entry] of textures)if(!active.has(key)){gl.deleteTexture(entry.texture);textures.delete(key)}if(!fxRuntime.particles.length&&!fxRuntime.rings.length&&!entities.some(o=>o.heroState?.shield>0))return;
  gl.useProgram(program);gl.uniform3fv(u.Eye,camera.eye);gl.uniform3fv(u.Right,camera.right);gl.uniform3fv(u.Up,camera.up);gl.uniform3fv(u.Forward,camera.forward);gl.uniform2f(u.Viewport,viewportSize?.[0]||gl.drawingBufferWidth||width,viewportSize?.[1]||gl.drawingBufferHeight||height);gl.uniform1f(u.MaxPoint,Math.min(128,maxPoint));
  // Same lens as the scene (was hard-coded to 60° / 0.1–300).
  gl.uniform1f(u.Projection,1/Math.tan((camera.fieldOfView||60)*Math.PI/360));gl.uniform1f(u.Near,camera.nearClip||.1);gl.uniform1f(u.Far,camera.farClip||300);gl.uniform1i(u.Ortho,camera.projection==='orthographic'?1:0);gl.uniform1f(u.OrthoSize,Math.max(.01,Number(camera.orthographicSize)||5));gl.enable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(false);
  const oldUnit=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0);const oldBinding=gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.uniform1i(u.Texture,0);
  const ready=new Map();for(const key of active){const entry=textureFor(key);if(entry)ready.set(key,entry)}
  // Complete sampler for procedural batches as well.
  if(!fallbackTexture){fallbackTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,fallbackTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)}
  for(const smoke of [false,true])for(const key of [null,...ready.keys()]){let cursor=0;
   const entry=ready.get(key);gl.bindTexture(gl.TEXTURE_2D,entry?.texture||fallbackTexture);
   const add=(x,y,z,size,color,alpha,rotation=0,shape=0,uv=[0,0,1,1],aspect=[1,1])=>{const px=x/64,py=z/64,pz=y/64;if((px-camera.eye[0])*camera.forward[0]+(py-camera.eye[1])*camera.forward[1]+(pz-camera.eye[2])*camera.forward[2]<=.1)return;if(cursor+16>storage.length)return;const c=rgb(color);storage.set([px,py,pz,size/64,...c,alpha,rotation,shape,...uv,...aspect],cursor);cursor+=16};
   const batch=fxRuntime.particles.filter(p=>effectOwnerVisible(p,hidden)&&p.mode==='3d'&&(p.blendMode==='alpha'||p.kind==='smoke')===smoke&&(ready.has(p.textureDataUrl)?p.textureDataUrl:null)===key);
   if(smoke){const depth=p=>(p.x/64-camera.eye[0])*camera.forward[0]+(p.z/64-camera.eye[1])*camera.forward[1]+(p.y/64-camera.eye[2])*camera.forward[2];batch.sort((a,b)=>depth(b)-depth(a))}
   for(const p of batch){const fade=p.renderAlpha??1-p.age/p.life;let color=p.renderColor||p.color,size=(p.renderSize??p.size*(.65+fade*.4))*5,shape=({glow:0,soft:1,disc:2,square:3})[p.renderShape]??0,rotation=p.renderRotation||0,uv=[0,0,1,1],aspect=[1,1];
    if(entry){const tile=particleTile(p.renderFrame||0,p.tilesX||1,p.tilesY||1,entry.width,entry.height);if(tile.w>0&&tile.h>0){shape=4;uv=tile.uv;const max=Math.max(tile.w,tile.h);aspect=[tile.w/max,tile.h/max];size*=Math.SQRT2;if(p.textureTint===false)color='#ffffff'}}
    add(p.x,p.y,p.z,size,color,fade*.9,rotation,shape,uv,aspect);if(p.trail)for(let i=0;i<p.trail.length;i++){const at=p.trail[i];add(at.x,at.y,at.z,size*.35,color,fade*.4*(i+1)/p.trail.length,rotation,shape,uv,aspect)}}
   if(!smoke&&key===null){
    for(const ring of fxRuntime.rings){if(ring.mode!=='3d'||!effectOwnerVisible(ring,hidden))continue;const t=ring.age/ring.life,radius=ring.radius*t;for(let i=0;i<36;i++){const a=i/36*Math.PI*2;add(ring.x+Math.cos(a)*radius,ring.y+(ring.plane==='vertical'?0:Math.sin(a)*radius),ring.z+(ring.plane==='vertical'?Math.sin(a)*radius:0),9,ring.color,(1-t)*.8)}}
   }
   if(!cursor)continue;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,storage.subarray(0,cursor),gl.DYNAMIC_DRAW);
   for(let i=0;i<attributes.length;i++){gl.enableVertexAttribArray(attributes[i]);gl.vertexAttribPointer(attributes[i],[3,1,4,2,4,2][i],gl.FLOAT,false,64,[0,12,16,32,40,56][i])}
   gl.blendFunc(gl.SRC_ALPHA,smoke?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);profileDraw(cursor/16,'points');gl.drawArrays(gl.POINTS,0,cursor/16);stats.particles+=cursor/16;stats.drawCalls++;
  }
  gl.bindTexture(gl.TEXTURE_2D,oldBinding);gl.activeTexture(oldUnit);
  for(const a of attributes)gl.disableVertexAttribArray(a);gl.depthMask(true);gl.disable(gl.BLEND);
 }
 return {draw,stats,dispose(){for(const entry of textures.values())gl.deleteTexture(entry.texture);textures.clear();if(fallbackTexture)gl.deleteTexture(fallbackTexture);gl.deleteBuffer(buffer);gl.deleteProgram(program);storage=new Float32Array(0)}};
}
