// Sky pass of the 3D view (WebGL1): one full-screen quad drawn right after the clear,
// behind everything. Each pixel's view ray gives the gradient from horizon to zenith,
// the sun's disc and halo, the moon, the stars, and the share of fog on the sky.
// Colours are display-referred, like the flat clear colour it replaces.
// Every GL state it touches is restored.
const VS=`attribute vec2 aQuad;varying vec2 vNdc;void main(){vNdc=aQuad;gl_Position=vec4(aQuad,0.,1.);}`;
const FS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vNdc;
uniform vec3 uRight,uUp,uForward,uSunDir,uMoonDir,uZenith,uHorizon,uSunColor,uHaze;
uniform float uAspect,uProj,uSunCos,uSunOn,uMoonOn,uStars,uGlow,uHazeAmount,uHazeTop;
// Clouds: x cover (0 = none), y scale, z storm; drift and the eye's ground position (the same layer as the ground shadows).
uniform vec4 uClouds;uniform vec2 uCloudDrift,uEyeXZ;
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float cloudHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cloudNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cloudHash(i),cloudHash(i+vec2(1.,0.)),f.x),mix(cloudHash(i+vec2(0.,1.)),cloudHash(i+vec2(1.,1.)),f.x),f.y);}
float cloudDensity(vec2 uv,float cover){float v=0.,a=.5;for(int i=0;i<4;i++){v+=cloudNoise(uv)*a;uv=uv*2.03+vec2(17.1,9.2);a*=.5;}return smoothstep(1.-cover,1.-cover+.28,v*1.07);}
void main(){
 vec3 ray=normalize(uForward+uRight*(vNdc.x*uAspect/uProj)+uUp*(vNdc.y/uProj));
 float h=clamp(ray.y,0.,1.);
 vec3 sky=mix(uHorizon,uZenith,pow(h,.55));
 // Below the horizon: the ground haze, a little darker.
 if(ray.y<0.)sky=mix(uHorizon,uHorizon*.6,clamp(-ray.y*4.,0.,1.));
 float toSun=max(dot(ray,uSunDir),0.);
 sky+=uSunColor*uSunOn*uGlow*(pow(toSun,8.)*.22+pow(toSun,64.)*.4);
 sky=mix(sky,uSunColor*1.25,uSunOn*smoothstep(uSunCos-.0006,uSunCos+.0002,toSun));
 float toMoon=max(dot(ray,uMoonDir),0.);
 sky+=vec3(.86,.9,1.)*uMoonOn*(smoothstep(.99955,.9997,toMoon)+pow(toMoon,220.)*.12);
 if(uStars>0.&&ray.y>0.){float s=hash(floor(ray*190.));sky+=vec3(step(.9972,s))*uStars*clamp(ray.y*4.,0.,1.)*(.5+.5*fract(s*91.7));}
 // Clouds on a layer 600 m up: lit by the sun (warm at dawn and dusk), grey and dark in a storm, thinning to the horizon.
 if(uClouds.x>0.&&ray.y>.01){
  vec2 onLayer=uEyeXZ+ray.xz*(600./ray.y);
  float d=cloudDensity(onLayer/(320.*uClouds.y)+uCloudDrift,uClouds.x)*smoothstep(.01,.18,ray.y);
  vec3 lightSide=mix(uHorizon*1.05,vec3(1.),.55)*(.55+.45*clamp(uSunDir.y*3.+.3,0.,1.))+uSunColor*uSunOn*pow(toSun,6.)*.35;
  vec3 cloud=mix(lightSide,lightSide*.42,uClouds.z*.85+d*.25);
  sky=mix(sky,cloud,d*.92);
 }
 // Fog on the sky: all of it near the horizon, less towards the zenith when the fog thins with height.
 sky=mix(sky,uHaze,uHazeAmount*(1.-smoothstep(0.,1.,h)*uHazeTop));
 gl_FragColor=vec4(clamp(sky,0.,1.),1.);
}`;
export const SKY_SHADER=FS;
// Scene view backdrop when the scene has no Sky object (Unity's Scene view always shows a sky): a quiet
// gradient made from the scene's own clear colour — slightly deeper at the zenith, a pale neutral horizon,
// darker ground — with no sun disc, moon, stars or clouds. Editor only: the game keeps its flat clear colour.
export function editorBackdropSky(clear=[.29,.45,.66]){
 const c=[0,1,2].map(i=>Math.max(0,Math.min(1,Number(clear[i])||0)));
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 return {zenith:mix(c,[.16,.2,.26],.25),horizon:mix(c,[.7,.72,.74],.62),sunDirection:[0,1,0],moonDirection:[0,-1,0],sunColor:[0,0,0],sunCos:1,sunOn:0,moonOn:0,stars:0,glow:0};
}
export function createSkyPass3d(gl){
 const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'sky shader');return s;};
 const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,VS));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(p,0,'aQuad');gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'sky link');
 const u={};for(const name of ['uRight','uUp','uForward','uSunDir','uMoonDir','uZenith','uHorizon','uSunColor','uHaze','uAspect','uProj','uSunCos','uSunOn','uMoonOn','uStars','uGlow','uHazeAmount','uHazeTop','uClouds','uCloudDrift','uEyeXZ'])u[name]=gl.getUniformLocation(p,name);
 const quad=gl.createBuffer();{const bound=gl.getParameter(gl.ARRAY_BUFFER_BINDING);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,bound);}
 let disabled=false;
 // sky: result of atmosphereFrame(); cam: {right, up, forward, fieldOfView}; haze: {color, amount, top}.
 // clouds: skyEffects().clouds or null; drift: cloudDrift3d().
 function draw(sky,cam,aspect,haze={color:[0,0,0],amount:0,top:.25},clouds=null,drift=[0,0]){
  if(disabled||!sky||!cam)return false;
  const saved={program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),depth:gl.isEnabled(gl.DEPTH_TEST),blend:gl.isEnabled(gl.BLEND),cull:gl.isEnabled(gl.CULL_FACE),depthMask:gl.getParameter(gl.DEPTH_WRITEMASK),
   attrib:{on:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_ENABLED),buffer:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),size:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_SIZE),type:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_TYPE),normalized:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),stride:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE),offset:gl.getVertexAttribOffset(0,gl.VERTEX_ATTRIB_ARRAY_POINTER)}};
  try{
   gl.useProgram(p);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(false);
   gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   gl.uniform3fv(u.uRight,cam.right);gl.uniform3fv(u.uUp,cam.up);gl.uniform3fv(u.uForward,cam.forward);gl.uniform1f(u.uAspect,aspect);gl.uniform1f(u.uProj,1/Math.tan((cam.fieldOfView||60)*Math.PI/360));
   gl.uniform3fv(u.uSunDir,sky.sunDirection);gl.uniform3fv(u.uMoonDir,sky.moonDirection);gl.uniform3fv(u.uZenith,sky.zenith);gl.uniform3fv(u.uHorizon,sky.horizon);gl.uniform3fv(u.uSunColor,sky.sunColor);
   gl.uniform1f(u.uSunCos,sky.sunCos);gl.uniform1f(u.uSunOn,sky.sunOn);gl.uniform1f(u.uMoonOn,sky.moonOn);gl.uniform1f(u.uStars,sky.stars);gl.uniform1f(u.uGlow,sky.glow);
   gl.uniform4f(u.uClouds,clouds?clouds.cover:0,clouds?clouds.scale:1,clouds?clouds.storm:0,0);gl.uniform2f(u.uCloudDrift,drift[0],drift[1]);gl.uniform2f(u.uEyeXZ,cam.eye?.[0]||0,cam.eye?.[2]||0);
   gl.uniform3fv(u.uHaze,haze.color);gl.uniform1f(u.uHazeAmount,haze.amount);gl.uniform1f(u.uHazeTop,haze.top);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true;
  }catch(error){disabled=true;console.warn('Ciel 3D désactivé :',error.message);return false;}
  finally{
   if(saved.attrib.buffer){gl.bindBuffer(gl.ARRAY_BUFFER,saved.attrib.buffer);gl.vertexAttribPointer(0,saved.attrib.size,saved.attrib.type,saved.attrib.normalized,saved.attrib.stride,saved.attrib.offset);}
   if(!saved.attrib.on)gl.disableVertexAttribArray(0);
   gl.bindBuffer(gl.ARRAY_BUFFER,saved.buffer);gl.useProgram(saved.program);
   saved.depth?gl.enable(gl.DEPTH_TEST):gl.disable(gl.DEPTH_TEST);saved.blend?gl.enable(gl.BLEND):gl.disable(gl.BLEND);saved.cull?gl.enable(gl.CULL_FACE):gl.disable(gl.CULL_FACE);gl.depthMask(saved.depthMask);
  }
 }
 return {draw};
}
