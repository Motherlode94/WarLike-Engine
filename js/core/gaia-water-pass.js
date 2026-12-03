// Water shader of Gaia rivers and lakes (WebGL1). Drawn in the transparent pass:
// colour from shallow to deep by the real water depth, Fresnel reflection of the sky,
// sun glints, flowing ripples, foam on the shores, in rapids and on waterfalls.
// Same projection, haze, exposure and tone mapping as the main 3D shader.
// Every GL state it touches is restored.
import {WATER_STRIDE} from './gaia-water.js';
const VS=`precision highp float;
attribute vec3 aPosition;attribute vec3 aNormal;attribute vec4 aFlow;
uniform vec3 uEye,uRight,uUp,uForward;uniform float uAspect,uProjectionFactor,uNearClip,uFarClip,uOrthoSize,uLift;uniform bool uOrthographic;
varying vec3 vWorld,vNormal;varying vec4 vFlow;
void main(){
 vec3 world=aPosition+vec3(0.,uLift,0.);vWorld=world;vNormal=aNormal;vFlow=aFlow;vec3 rel=world-uEye;
 if(uOrthographic){float od=dot(rel,uForward);gl_Position=vec4(dot(rel,uRight)/(uOrthoSize*uAspect),dot(rel,uUp)/uOrthoSize,2.0*(od-uNearClip)/(uFarClip-uNearClip)-1.0,1.0);return;}
 float d=max(0.01,dot(rel,uForward)),f=uProjectionFactor;
 gl_Position=vec4(dot(rel,uRight)*f/uAspect,dot(rel,uUp)*f,d*(uFarClip+uNearClip)/(uFarClip-uNearClip)-2.0*uFarClip*uNearClip/(uFarClip-uNearClip),d);
}`;
const FS=`precision highp float;
varying vec3 vWorld,vNormal;varying vec4 vFlow;
uniform vec3 uEye,uSunDir,uSunColor,uSky,uShallow,uDeep,uFoam;
uniform vec4 uRipples[16];
uniform float uTime,uFlow,uSunIntensity,uAmbient,uExposure,uFogDensity,uDepthScale,uIce,uSteam,uLift;uniform int uToneMapping;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float waves(vec2 p){return noise(p)*.5+noise(p*2.1+3.7)*.3+noise(p*4.3-1.3)*.2;}
void main(){
 bool lake=vFlow.w<0.;float steep=max(vFlow.w,0.),depth=vFlow.z;
 float dist=length(uEye-vWorld),fog=clamp(1.-exp(-pow(max(0.,dist-22.)*uFogDensity,2.)),0.,.87);
 // Steam layers (hot water): soft wisps drifting up and away, drawn over the surface.
 if(uSteam>0.){
  float w=noise(vWorld.xz*.22+vec2(uTime*.25,-uTime*.4)+uLift*3.)*.6+noise(vWorld.xz*.6-vec2(uTime*.5,uTime*.2))*.4;
  float a=uSteam*smoothstep(.42,.8,w)*smoothstep(-.05,.3,depth);
  vec3 steamColor=vec3(.92,.95,.97)*(uAmbient+.6*uSunIntensity);steamColor=mix(steamColor,vec3(.24,.34,.43),fog);
  vec3 se=steamColor*uExposure,sa=se*.6;vec3 sm=uToneMapping==1?clamp((sa*(2.51*sa+.03))/(sa*(2.43*sa+.59)+.14),0.,1.):se/(vec3(1.)+se);
  gl_FragColor=vec4(pow(max(sm,vec3(0.)),vec3(1./2.2)),a);return;
 }
 bool frozen=uIce>=1.;
 // Ripple coordinates: rivers scroll downstream (along = vFlow.y), lakes drift slowly; ice does not move.
 float flowTime=frozen?0.:uTime;
 vec2 p=lake?vFlow.xy*.35+vec2(flowTime*.05,flowTime*.03):vec2(vFlow.x*.45,vFlow.y*.22-flowTime*uFlow*(.9+steep*6.));
 float e=.15,h=waves(p),hx=waves(p+vec2(e,0.)),hy=waves(p+vec2(0.,e));
 vec3 n=normalize(vNormal+vec3(h-hx,0.,h-hy)*(lake?.9:1.4));
 // Rings around objects that fall in, move through or float on the water.
 float ring=0.;vec2 push=vec2(0.);
 for(int i=0;i<16;i++){
  vec4 r=uRipples[i];if(r.w<=0.||frozen)continue;
  float age=uTime-r.z;if(age<0.||age>3.)continue;
  vec2 d=vWorld.xz-r.xy;float dist=length(d),radius=.25+age*1.8,fade=r.w*(1.-age/3.);
  float wave=exp(-pow((dist-radius)*2.4,2.))*fade;
  push+=d/max(dist,.001)*wave*sin((dist-radius)*9.)*.9;ring=max(ring,wave*(1.-smoothstep(.6,1.4,age)));
 }
 n=normalize(n+vec3(push.x,0.,push.y));
 vec3 v=normalize(uEye-vWorld);if(dot(n,v)<0.)n=-n;
 vec3 l=normalize(uSunDir);
 float shallow=1.-smoothstep(0.,2.2*uDepthScale,depth);
 vec3 body=mix(uDeep,uShallow,shallow);
 vec3 lit=body*(uAmbient*1.4+.6*max(dot(n,l),0.)*uSunIntensity);
 float fresnel=.03+.97*pow(1.-max(dot(n,v),0.),5.);
 vec3 color=mix(lit,uSky,clamp(fresnel*.85,0.,1.));
 color+=uSunColor*uSunIntensity*pow(max(dot(reflect(-l,n),v),0.),180.)*2.2;
 // Foam: a broken line along the shores, white water in rapids and falls.
 float grain=noise(p*3.+vec2(0.,-uTime*uFlow*1.5));
 float shore=1.-smoothstep(.05,.45+.35*grain,depth);
 float rapids=smoothstep(.12,.45,steep)*smoothstep(.35,.75,grain+steep*.3);
 float fall=smoothstep(.55,.8,steep)*(.7+.3*noise(vec2(vFlow.x*2.,vFlow.y*.6-uTime*7.)));
 float foam=clamp(max(max(max(shore*step(.42,grain+shore*.4),rapids),fall),smoothstep(.3,.65,ring*(.6+.5*grain))),0.,1.);
 color=mix(color,uFoam*(uAmbient+.75*uSunIntensity),foam);
 float alpha=mix(mix(.92,.55,shallow),1.,foam)*smoothstep(-.05,.18,depth);
 // Ice: the whole surface when frozen, floes along the shores when the water is near 0 °C.
 float floes=uIce>0.&&!frozen?smoothstep(.56,.62,noise(vFlow.xy*.18+vec2(uTime*.01,0.)))*(1.-smoothstep(.4,2.6,depth))*min(1.,uIce*2.):0.;
 if(frozen||floes>0.){
  vec2 q=lake?vFlow.xy:vec2(vFlow.x,vFlow.y*.6);
  float crack=1.-smoothstep(.0,.035,abs(noise(q*.35)-.5))*smoothstep(.0,.03,abs(noise(q*.9+5.)-.5));
  vec3 iceColor=mix(vec3(.84,.92,.97),vec3(.58,.75,.86),noise(q*.15)*.6+crack*.5);
  vec3 iceN=normalize(vNormal+vec3(noise(q*2.)-.5,0.,noise(q*2.+3.)-.5)*.12);
  vec3 iceLit=iceColor*(uAmbient*1.5+.65*max(dot(iceN,l),0.)*uSunIntensity)+uSunColor*uSunIntensity*pow(max(dot(reflect(-l,iceN),v),0.),40.)*.5;
  float k=frozen?1.:floes;color=mix(color,iceLit,k);alpha=mix(alpha,frozen?.97:1.,k);
 }
 color=mix(color,vec3(.24,.34,.43),fog);
 vec3 exposed=color*uExposure,aces=exposed*.6;
 vec3 mapped=uToneMapping==1?clamp((aces*(2.51*aces+.03))/(aces*(2.43*aces+.59)+.14),0.,1.):exposed/(vec3(1.)+exposed);
 gl_FragColor=vec4(pow(max(mapped,vec3(0.)),vec3(1./2.2)),clamp(alpha,0.,1.));
}`;
export const WATER_SHADERS={VS,FS};
const UNIFORMS=['uRipples[0]','uLift','uIce','uSteam','uEye','uRight','uUp','uForward','uAspect','uProjectionFactor','uNearClip','uFarClip','uOrthoSize','uOrthographic','uSunDir','uSunColor','uSky','uShallow','uDeep','uFoam','uTime','uFlow','uSunIntensity','uAmbient','uExposure','uFogDensity','uDepthScale','uToneMapping'];
export function createWaterPass3d(gl){
 const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'water shader');return s};
 const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,VS));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,FS));
 gl.bindAttribLocation(p,0,'aPosition');gl.bindAttribLocation(p,1,'aNormal');gl.bindAttribLocation(p,2,'aFlow');gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'water link');
 const u={};for(const name of UNIFORMS)u[name]=gl.getUniformLocation(p,name);
 let disabled=false;
 const upload=data=>{const bound=gl.getParameter(gl.ARRAY_BUFFER_BINDING),buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,bound);return buffer};
 // mesh: {buffer,count}; look: {shallow,deep,foam,flow,depthScale}; frame: camera and light (see renderer).
 function draw(mesh,look,frame){
  if(disabled||!mesh?.count)return false;
  const attribs=[0,1,2].map(i=>({on:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_ENABLED),buffer:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),size:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_SIZE),type:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_TYPE),normalized:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),stride:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_STRIDE),offset:gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER)}));
  const saved={program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),blend:gl.isEnabled(gl.BLEND),depthMask:gl.getParameter(gl.DEPTH_WRITEMASK),src:gl.getParameter(gl.BLEND_SRC_RGB),dst:gl.getParameter(gl.BLEND_DST_RGB)};
  try{
   gl.useProgram(p);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
   gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
   for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,WATER_STRIDE*4,offset)}
   const c=frame.camera;
   gl.uniform3fv(u.uEye,c.eye);gl.uniform3fv(u.uRight,c.right);gl.uniform3fv(u.uUp,c.up);gl.uniform3fv(u.uForward,c.forward);
   gl.uniform1f(u.uAspect,c.aspect);gl.uniform1f(u.uProjectionFactor,c.projectionFactor);gl.uniform1f(u.uNearClip,c.near);gl.uniform1f(u.uFarClip,c.far);
   gl.uniform1f(u.uOrthoSize,c.orthoSize||5);gl.uniform1i(u.uOrthographic,c.orthographic?1:0);
   gl.uniform3fv(u.uSunDir,frame.sunDir);gl.uniform3fv(u.uSunColor,frame.sunColor);gl.uniform3fv(u.uSky,frame.sky);
   gl.uniform1f(u.uSunIntensity,frame.sunIntensity);gl.uniform1f(u.uAmbient,frame.ambient);gl.uniform1f(u.uExposure,frame.exposure);gl.uniform1f(u.uFogDensity,frame.fogDensity);gl.uniform1i(u.uToneMapping,frame.toneMapping);
   gl.uniform1f(u.uTime,frame.time);
   gl.uniform3fv(u.uShallow,look.shallow);gl.uniform3fv(u.uDeep,look.deep);gl.uniform3fv(u.uFoam,look.foam);gl.uniform1f(u.uFlow,look.flow);gl.uniform1f(u.uDepthScale,look.depthScale||1);
   {const ripples=new Float32Array(64);(frame.ripples||[]).slice(-16).forEach((r,i)=>ripples.set(r,i*4));gl.uniform4fv(u['uRipples[0]'],ripples)}
   gl.uniform1f(u.uIce,look.ice||0);gl.uniform1f(u.uSteam,0);gl.uniform1f(u.uLift,0);
   gl.drawArrays(gl.TRIANGLES,0,mesh.count);
   // Hot water: three thin steam layers above the surface.
   if(look.steam>0)for(const [lift,amount] of [[.35,.65],[1.1,.45],[2,.3]]){gl.uniform1f(u.uLift,lift);gl.uniform1f(u.uSteam,look.steam*amount);gl.drawArrays(gl.TRIANGLES,0,mesh.count)}
   return true;
  }catch(error){disabled=true;console.warn('Eau Gaia désactivée :',error.message);return false}
  finally{
   attribs.forEach((a,i)=>{if(a.buffer){gl.bindBuffer(gl.ARRAY_BUFFER,a.buffer);gl.vertexAttribPointer(i,a.size,a.type,a.normalized,a.stride,a.offset)}if(a.on)gl.enableVertexAttribArray(i);else gl.disableVertexAttribArray(i)});
   gl.bindBuffer(gl.ARRAY_BUFFER,saved.buffer);gl.useProgram(saved.program);
   saved.blend?gl.enable(gl.BLEND):gl.disable(gl.BLEND);gl.blendFunc(saved.src,saved.dst);gl.depthMask(saved.depthMask);
  }
 }
 // ---- Under the surface: a blue veil over the whole view, light ripples and a darker rim.
 const uvs=`attribute vec2 aQuad;varying vec2 vUv;void main(){vUv=aQuad*.5+.5;gl_Position=vec4(aQuad,0.,1.);}`;
 const ufs=`precision mediump float;varying vec2 vUv;uniform vec3 uTint;uniform float uTime,uDepth,uAspect,uIce;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){
  vec2 p=vec2(vUv.x*uAspect,vUv.y)*6.;
  float c=abs(noise(p+vec2(uTime*.4,uTime*.25))-noise(p*1.3-vec2(uTime*.3,-uTime*.2)));
  float caustic=pow(1.-clamp(c*3.,0.,1.),6.)*(1.-uIce)*.35*exp(-uDepth*.15);
  float rim=smoothstep(.35,.95,length(vUv-.5)*1.4);
  vec3 color=uTint*(1.-rim*.45)+vec3(.55,.8,.85)*caustic;
  gl_FragColor=vec4(color,clamp(.42+uDepth*.04+rim*.25,0.,.82));
 }`;
 const up=gl.createProgram();gl.attachShader(up,compile(gl.VERTEX_SHADER,uvs));gl.attachShader(up,compile(gl.FRAGMENT_SHADER,ufs));gl.bindAttribLocation(up,0,'aQuad');gl.linkProgram(up);
 if(!gl.getProgramParameter(up,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(up)||'underwater link');
 const uu={};for(const name of ['uTint','uTime','uDepth','uAspect','uIce'])uu[name]=gl.getUniformLocation(up,name);
 const quad=upload(new Float32Array([-1,-1,1,-1,-1,1,1,1]));
 function underwater({tint,time,depth,aspect,ice=0}){
  const a={on:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_ENABLED),buffer:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),size:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_SIZE),type:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_TYPE),normalized:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),stride:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE),offset:gl.getVertexAttribOffset(0,gl.VERTEX_ATTRIB_ARRAY_POINTER)};
  const saved={program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),blend:gl.isEnabled(gl.BLEND),depth:gl.isEnabled(gl.DEPTH_TEST),depthMask:gl.getParameter(gl.DEPTH_WRITEMASK),src:gl.getParameter(gl.BLEND_SRC_RGB),dst:gl.getParameter(gl.BLEND_DST_RGB)};
  try{
   gl.useProgram(up);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
   gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   gl.uniform3fv(uu.uTint,tint);gl.uniform1f(uu.uTime,time);gl.uniform1f(uu.uDepth,depth);gl.uniform1f(uu.uAspect,aspect);gl.uniform1f(uu.uIce,ice);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true;
  }catch(error){console.warn('Vue sous l’eau désactivée :',error.message);return false}
  finally{
   if(a.buffer){gl.bindBuffer(gl.ARRAY_BUFFER,a.buffer);gl.vertexAttribPointer(0,a.size,a.type,a.normalized,a.stride,a.offset)}if(a.on)gl.enableVertexAttribArray(0);else gl.disableVertexAttribArray(0);
   gl.bindBuffer(gl.ARRAY_BUFFER,saved.buffer);gl.useProgram(saved.program);
   saved.blend?gl.enable(gl.BLEND):gl.disable(gl.BLEND);saved.depth?gl.enable(gl.DEPTH_TEST):gl.disable(gl.DEPTH_TEST);gl.blendFunc(saved.src,saved.dst);gl.depthMask(saved.depthMask);
  }
 }
 return {draw,upload,underwater,release:buffer=>gl.deleteBuffer(buffer)};
}
