// Post-processing of the 2D picture on the graphics card: one WebGL pass instead of canvas
// filters and blends. Same order and same arithmetic as the canvas path of atmosphere-2d.js
// (chromatic aberration, bloom, exposure, contrast, saturation, hue, colour, vignette, grain),
// so the picture is the same; only the cost changes — canvas filters make some browsers read
// the picture back from the graphics card for every effect.
// The 2D canvas is uploaded as a texture, processed, and the result is drawn back onto it:
// the picture stays in the 2D canvas (interface drawn over it, captures, camera output).
// Returns null wherever WebGL is missing or fails: the caller then keeps the canvas path.
const VS='attribute vec2 aQuad;varying vec2 vUv;void main(){vUv=aQuad*.5+.5;gl_Position=vec4(aQuad,0.,1.);}';
// Bright parts above the threshold, on a quarter-size target (four taps: a box, not a point).
const BRIGHT='precision highp float;uniform sampler2D uScene;uniform vec2 uTexel;uniform float uThreshold;uniform vec3 uTint;varying vec2 vUv;void main(){vec3 c=(texture2D(uScene,vUv+uTexel*vec2(-1.,-1.)).rgb+texture2D(uScene,vUv+uTexel*vec2(1.,-1.)).rgb+texture2D(uScene,vUv+uTexel*vec2(-1.,1.)).rgb+texture2D(uScene,vUv+uTexel).rgb)*.25;gl_FragColor=vec4(clamp((c-uThreshold)/(1.-uThreshold),0.,1.)*uTint,1.);}';
const BLUR='precision highp float;uniform sampler2D uScene;uniform vec2 uStep;uniform float uSigma;varying vec2 vUv;void main(){vec3 sum=vec3(0.);float total=0.;for(int i=-12;i<=12;i++){float x=float(i),w=exp(-x*x/(2.*uSigma*uSigma));sum+=texture2D(uScene,vUv+uStep*x).rgb*w;total+=w;}gl_FragColor=vec4(sum/total,1.);}';
// The filters of CSS (brightness, contrast, saturate, hue-rotate), with their clamp after each step.
const MAIN=`precision highp float;uniform sampler2D uScene;uniform sampler2D uGlow;varying vec2 vUv;
uniform float uChroma;uniform float uBloom;uniform vec4 uGrade;uniform vec3 uColor;uniform vec3 uVigColor;uniform vec3 uVig;uniform vec2 uGrain;
vec3 saturate(vec3 c,float s){return clamp(vec3(dot(c,vec3(.213+.787*s,.715-.715*s,.072-.072*s)),dot(c,vec3(.213-.213*s,.715+.285*s,.072-.072*s)),dot(c,vec3(.213-.213*s,.715-.715*s,.072+.928*s))),0.,1.);}
vec3 hueRotate(vec3 c,float a){float k=cos(a),s=sin(a);return clamp(vec3(dot(c,vec3(.213+k*.787-s*.213,.715-k*.715-s*.715,.072-k*.072+s*.928)),dot(c,vec3(.213-k*.213+s*.143,.715+k*.285+s*.140,.072-k*.072-s*.283)),dot(c,vec3(.213-k*.213-s*.787,.715-k*.715+s*.715,.072+k*.928+s*.072))),0.,1.);}
void main(){
 vec2 d=vUv-.5;vec3 c=texture2D(uScene,vUv).rgb;
 if(uChroma>0.)c=vec3(texture2D(uScene,.5+d/(1.+2.*uChroma)).r,texture2D(uScene,.5+d/(1.+uChroma)).g,c.b);
 if(uBloom>0.)c=min(c+texture2D(uGlow,vUv).rgb*uBloom,1.);
 c=clamp(c*uGrade.x,0.,1.);c=clamp((c-.5)*uGrade.y+.5,0.,1.);
 if(uGrade.z!=1.)c=saturate(c,uGrade.z);
 if(uGrade.w!=0.)c=hueRotate(c,uGrade.w);
 c*=uColor;
 if(uVig.x>0.){float v=clamp((length(d*2.)-uVig.y)/max(uVig.z-uVig.y,.0001),0.,1.);v=v*v*(3.-2.*v);c*=mix(vec3(1.),uVigColor,uVig.x*v);}
 if(uGrain.x>0.){float n=fract(sin(dot(gl_FragCoord.xy+uGrain.y,vec2(12.9898,78.233)))*43758.5453);vec3 over=mix(2.*c*n,1.-2.*(1.-c)*(1.-n),step(.5,c));c=mix(c,over,uGrain.x);}
 gl_FragColor=vec4(c,1.);
}`;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));

export function createPost2dGl(){
 if(typeof document==='undefined'||typeof WebGLRenderingContext==='undefined')return null;
 let canvas,gl;
 try{canvas=document.createElement('canvas');gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})}catch{return null}
 if(!gl||typeof gl.createShader!=='function')return null;
 let dead=false;canvas.addEventListener?.('webglcontextlost',event=>{event.preventDefault?.();dead=true});
 try{
  const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'shader');return s};
  const vs=compile(gl.VERTEX_SHADER,VS);
  const program=source=>{const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,compile(gl.FRAGMENT_SHADER,source));gl.bindAttribLocation(p,0,'aQuad');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'link');const u={};for(let i=0,count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<count;i++){const name=gl.getActiveUniform(p,i).name;u[name]=gl.getUniformLocation(p,name)}return {p,u}};
  const main=program(MAIN),bright=program(BRIGHT),blur=program(BLUR);
  const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const texture=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t};
  const scene=texture(),targets=[0,1].map(()=>({tex:texture(),fb:gl.createFramebuffer(),w:0,h:0}));
  const size=(target,w,h)=>{if(target.w===w&&target.h===h)return;target.w=w;target.h=h;gl.bindTexture(gl.TEXTURE_2D,target.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,target.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target.tex,0)};
  const pass=(prog,target,w,h,texture0)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.fb:null);gl.viewport(0,0,w,h);gl.useProgram(prog.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture0);gl.uniform1i(prog.u.uScene,0);return prog.u};
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  // post: the settings resolved by the volumes; colour: Color Filter × White Balance (0–1); dpr: device pixels per CSS pixel.
  function apply(source,post,{colour=[1,1,1],dpr=1,seed=Math.random()*997}={}){
   if(dead||gl.isContextLost?.())return null;
   const W=source.width,H=source.height;if(!(W>0&&H>0))return null;
   try{
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    gl.bindTexture(gl.TEXTURE_2D,scene);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    const glow=post.bloom&&post.bloomIntensity>0;
    if(glow){
     const gw=Math.max(8,Math.ceil(W/4)),gh=Math.max(8,Math.ceil(H/4)),t=clamp(post.bloomThreshold,0,.97),sigma=Math.max(.5,(3+18*clamp(post.bloomScatter,0,1))*dpr/4);
     size(targets[0],gw,gh);size(targets[1],gw,gh);
     let u=pass(bright,targets[0],gw,gh,scene);gl.uniform2f(u.uTexel,1/W,1/H);gl.uniform1f(u.uThreshold,t);gl.uniform3fv(u.uTint,post.bloomTint.map(v=>clamp(v,0,1)));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
     u=pass(blur,targets[1],gw,gh,targets[0].tex);gl.uniform2f(u.uStep,1/gw,0);gl.uniform1f(u.uSigma,sigma);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
     u=pass(blur,targets[0],gw,gh,targets[1].tex);gl.uniform2f(u.uStep,0,1/gh);gl.uniform1f(u.uSigma,sigma);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    const u=pass(main,null,W,H,scene);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,glow?targets[0].tex:scene);gl.uniform1i(u.uGlow,1);
    gl.uniform1f(u.uChroma,Math.max(0,post.chromaticAberration)*.03);gl.uniform1f(u.uBloom,glow?Math.min(1,post.bloomIntensity*.5):0);
    gl.uniform4f(u.uGrade,2**post.postExposure,post.contrast,post.saturation,post.hueShift*Math.PI/180);gl.uniform3fv(u.uColor,colour);
    const outer=.8*Math.SQRT2,inner=Math.max(0,.8-Math.max(post.vignetteSmoothness,.01)*.8)*Math.SQRT2;
    gl.uniform3fv(u.uVigColor,post.vignetteColor.map(v=>clamp(v,0,1)));gl.uniform3f(u.uVig,Math.max(0,post.vignette),inner,outer);gl.uniform2f(u.uGrain,Math.min(1,Math.max(0,post.grain)*.4),seed);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    return gl.getError()===gl.NO_ERROR?canvas:null;
   }catch{dead=true;return null}
  }
  // Bloom alone, for the path that leaves the rest to the page (post-2d-layers.js). source: a quarter-size copy
  // of the picture; the canvas returned has that size and holds the glow (bright parts, tinted, blurred), to be
  // added to the picture. A small picture goes to the graphics card and a small one comes back.
  function glow(source,post,{dpr=1}={}){
   if(dead||gl.isContextLost?.())return null;
   const gw=source.width,gh=source.height;if(!(gw>0&&gh>0))return null;
   try{
    if(canvas.width!==gw||canvas.height!==gh){canvas.width=gw;canvas.height=gh}
    gl.bindTexture(gl.TEXTURE_2D,scene);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    const t=clamp(post.bloomThreshold,0,.97),sigma=Math.max(.5,(3+18*clamp(post.bloomScatter,0,1))*dpr/4);
    size(targets[0],gw,gh);size(targets[1],gw,gh);
    let u=pass(bright,targets[0],gw,gh,scene);gl.uniform2f(u.uTexel,0,0);gl.uniform1f(u.uThreshold,t);gl.uniform3fv(u.uTint,post.bloomTint.map(v=>clamp(v,0,1)));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    u=pass(blur,targets[1],gw,gh,targets[0].tex);gl.uniform2f(u.uStep,1/gw,0);gl.uniform1f(u.uSigma,sigma);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    u=pass(blur,null,gw,gh,targets[1].tex);gl.uniform2f(u.uStep,0,1/gh);gl.uniform1f(u.uSigma,sigma);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    return canvas;
   }catch{dead=true;return null}
  }
  return {apply,glow,canvas,get alive(){return !dead}};
 }catch{return null}
}
