// Sky pass of the 3D view (WebGL1): one full-screen quad drawn right after the clear,
// behind everything. Each pixel's view ray gives the gradient from horizon to zenith,
// the sun's disc and halo, the moon, the stars, and the share of fog on the sky.
// Colours are display-referred, like the flat clear colour it replaces.
// Every GL state it touches is restored.
const VS=`attribute vec2 aQuad;varying vec2 vNdc;void main(){vNdc=aQuad;gl_Position=vec4(aQuad,0.,1.);}`;
const FS=`precision mediump float;varying vec2 vNdc;
uniform vec3 uRight,uUp,uForward,uSunDir,uMoonDir,uZenith,uHorizon,uSunColor,uHaze;
uniform float uAspect,uProj,uSunCos,uSunOn,uMoonOn,uStars,uGlow,uHazeAmount,uHazeTop;
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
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
 // Fog on the sky: all of it near the horizon, less towards the zenith when the fog thins with height.
 sky=mix(sky,uHaze,uHazeAmount*(1.-smoothstep(0.,1.,h)*uHazeTop));
 gl_FragColor=vec4(clamp(sky,0.,1.),1.);
}`;
export const SKY_SHADER=FS;
export function createSkyPass3d(gl){
 const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'sky shader');return s;};
 const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,VS));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(p,0,'aQuad');gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'sky link');
 const u={};for(const name of ['uRight','uUp','uForward','uSunDir','uMoonDir','uZenith','uHorizon','uSunColor','uHaze','uAspect','uProj','uSunCos','uSunOn','uMoonOn','uStars','uGlow','uHazeAmount','uHazeTop'])u[name]=gl.getUniformLocation(p,name);
 const quad=gl.createBuffer();{const bound=gl.getParameter(gl.ARRAY_BUFFER_BINDING);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,bound);}
 let disabled=false;
 // sky: result of atmosphereFrame(); cam: {right, up, forward, fieldOfView}; haze: {color, amount, top}.
 function draw(sky,cam,aspect,haze={color:[0,0,0],amount:0,top:.25}){
  if(disabled||!sky||!cam)return false;
  const saved={program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),depth:gl.isEnabled(gl.DEPTH_TEST),blend:gl.isEnabled(gl.BLEND),cull:gl.isEnabled(gl.CULL_FACE),depthMask:gl.getParameter(gl.DEPTH_WRITEMASK),
   attrib:{on:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_ENABLED),buffer:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),size:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_SIZE),type:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_TYPE),normalized:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),stride:gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE),offset:gl.getVertexAttribOffset(0,gl.VERTEX_ATTRIB_ARRAY_POINTER)}};
  try{
   gl.useProgram(p);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(false);
   gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   gl.uniform3fv(u.uRight,cam.right);gl.uniform3fv(u.uUp,cam.up);gl.uniform3fv(u.uForward,cam.forward);gl.uniform1f(u.uAspect,aspect);gl.uniform1f(u.uProj,1/Math.tan((cam.fieldOfView||60)*Math.PI/360));
   gl.uniform3fv(u.uSunDir,sky.sunDirection);gl.uniform3fv(u.uMoonDir,sky.moonDirection);gl.uniform3fv(u.uZenith,sky.zenith);gl.uniform3fv(u.uHorizon,sky.horizon);gl.uniform3fv(u.uSunColor,sky.sunColor);
   gl.uniform1f(u.uSunCos,sky.sunCos);gl.uniform1f(u.uSunOn,sky.sunOn);gl.uniform1f(u.uMoonOn,sky.moonOn);gl.uniform1f(u.uStars,sky.stars);gl.uniform1f(u.uGlow,sky.glow);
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
