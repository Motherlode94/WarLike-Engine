// WarLike 3D post-processing stack (WebGL1), after Unity URP Volume overrides:
// Bloom (Threshold, Intensity, Scatter, Tint), Color Adjustments (Post Exposure,
// Contrast, Color Filter, Hue Shift, Saturation), White Balance (Temperature, Tint),
// Vignette (Color, Intensity, Smoothness), Chromatic Aberration, Film Grain and FXAA.
// The graphics level gives the base settings; Volume components of the scene
// (volume.js) override them for the camera.
// It runs once per frame on the finished 3D image: the frame is copied from the
// canvas, bright areas are extracted and blurred at reduced resolution, then the
// composite pass writes the graded image back. Tonemapping itself stays in the
// forward shader (ACES or legacy), so the scene is already display-referred here.
// Every GL state it touches is restored; disabled → zero cost.
const VS=`attribute vec2 aQuad;varying vec2 vUv;void main(){vUv=aQuad*.5+.5;gl_Position=vec4(aQuad,0.,1.);}`;
const BRIGHT=`precision mediump float;varying vec2 vUv;uniform sampler2D uSource;uniform vec2 uTexel;uniform float uThreshold,uKnee;
// 4-tap box downsample + soft-knee threshold (quadratic curve around the threshold).
void main(){vec3 c=(texture2D(uSource,vUv+uTexel*vec2(-1.,-1.)).rgb+texture2D(uSource,vUv+uTexel*vec2(1.,-1.)).rgb+texture2D(uSource,vUv+uTexel*vec2(-1.,1.)).rgb+texture2D(uSource,vUv+uTexel*vec2(1.,1.)).rgb)*.25;
float br=max(c.r,max(c.g,c.b));float soft=clamp(br-uThreshold+uKnee,0.,2.*uKnee);soft=soft*soft/(4.*uKnee+1e-4);float w=max(soft,br-uThreshold)/max(br,1e-4);gl_FragColor=vec4(c*w,1.);}`;
const BLUR=`precision mediump float;varying vec2 vUv;uniform sampler2D uSource;uniform vec2 uDirection;
// 9-tap Gaussian using linear sampling (5 fetches).
void main(){vec3 c=texture2D(uSource,vUv).rgb*.2270270270;
c+=texture2D(uSource,vUv+uDirection*1.3846153846).rgb*.3162162162;c+=texture2D(uSource,vUv-uDirection*1.3846153846).rgb*.3162162162;
c+=texture2D(uSource,vUv+uDirection*3.2307692308).rgb*.0702702703;c+=texture2D(uSource,vUv-uDirection*3.2307692308).rgb*.0702702703;gl_FragColor=vec4(c,1.);}`;
// Sun shafts (Sky › Rays): the bright sky around the sun, then a radial blur towards the sun on screen.
// Dark objects (trunks, leaves, walls) and cloud gaps cut the light into rays.
const SHAFT_MASK=`precision mediump float;varying vec2 vUv;uniform sampler2D uSource;uniform vec2 uSun;uniform float uAspect,uThreshold;
void main(){vec3 c=texture2D(uSource,vUv).rgb;float l=dot(c,vec3(.299,.587,.114));float near=1.-smoothstep(0.,1.1,length((vUv-uSun)*vec2(uAspect,1.)));gl_FragColor=vec4(c*smoothstep(uThreshold,uThreshold+.35,l)*near,1.);}`;
const SHAFT_BLUR=`precision mediump float;varying vec2 vUv;uniform sampler2D uSource;uniform vec2 uSun;uniform float uLength;
void main(){vec2 step=(uSun-vUv)*uLength/40.;vec2 uv=vUv;vec3 sum=vec3(0.);float weight=1.,total=0.;
for(int i=0;i<40;i++){sum+=texture2D(uSource,uv).rgb*weight;total+=weight;weight*=.965;uv+=step;}gl_FragColor=vec4(sum/total*1.6,1.);}`;
const COMPOSITE=`precision mediump float;varying vec2 vUv;uniform sampler2D uScene,uBloomA,uBloomB,uShafts;uniform vec2 uTexel;uniform bool uFxaa;uniform float uShaftIntensity;uniform vec3 uShaftColor;
uniform float uBloomIntensity,uScatter,uPostExposure,uContrast,uSaturation,uVignette,uVignetteSmooth,uChroma,uGrain,uGrainResponse,uSeed;uniform vec3 uTint,uVignetteColor;uniform bool uGrade;uniform mat3 uColorMatrix;
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
// FXAA 3.11 console-style (Lottes): edge detection on luma, blend along the edge.
vec3 fxaa(vec2 uv){vec3 rgbNW=texture2D(uScene,uv+vec2(-1.,-1.)*uTexel).rgb,rgbNE=texture2D(uScene,uv+vec2(1.,-1.)*uTexel).rgb,rgbSW=texture2D(uScene,uv+vec2(-1.,1.)*uTexel).rgb,rgbSE=texture2D(uScene,uv+vec2(1.,1.)*uTexel).rgb,rgbM=texture2D(uScene,uv).rgb;
float lNW=luma(rgbNW),lNE=luma(rgbNE),lSW=luma(rgbSW),lSE=luma(rgbSE),lM=luma(rgbM),lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))),lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),(lNW+lSW)-(lNE+lSE));float reduce=max((lNW+lNE+lSW+lSE)*.03125,1./128.);float rcp=1./(min(abs(dir.x),abs(dir.y))+reduce);dir=clamp(dir*rcp,-8.,8.)*uTexel;
vec3 a=.5*(texture2D(uScene,uv+dir*(1./3.-.5)).rgb+texture2D(uScene,uv+dir*(2./3.-.5)).rgb);vec3 b=a*.5+.25*(texture2D(uScene,uv-dir*.5).rgb+texture2D(uScene,uv+dir*.5).rgb);float lB=luma(b);return (lB<lMin||lB>lMax)?a:b;}
void main(){vec3 c=uFxaa?fxaa(vUv):texture2D(uScene,vUv).rgb;
// Chromatic Aberration: red and blue slide apart from the centre outwards.
if(uChroma>0.){vec2 shift=(vUv-.5)*uChroma*.03;c.r=texture2D(uScene,vUv+shift).r;c.b=texture2D(uScene,vUv-shift).b;}
// Display-referred stack: linearise, add bloom, grade, back to sRGB-ish gamma.
vec3 lin=pow(c,vec3(2.2));vec3 bloom=mix(texture2D(uBloomA,vUv).rgb,texture2D(uBloomB,vUv).rgb,uScatter);lin+=pow(bloom,vec3(2.2))*uTint*uBloomIntensity;
if(uShaftIntensity>0.)lin+=pow(texture2D(uShafts,vUv).rgb,vec3(2.2))*uShaftColor*uShaftIntensity;
lin*=exp2(uPostExposure);
// White Balance, Color Filter and Hue Shift, folded into one matrix on linear colour.
if(uGrade)lin=max(uColorMatrix*lin,0.);
vec3 graded=pow(max(lin,0.),vec3(1./2.2));graded=(graded-.5)*uContrast+.5;float l=luma(graded);graded=mix(vec3(l),graded,uSaturation);
vec2 d=vUv-.5;float v=smoothstep(.8,.8-max(uVignetteSmooth,.01)*.8,length(d)*1.414);graded*=mix(uVignetteColor,vec3(1.),mix(1.,v,uVignette));
// Film Grain: per-pixel noise that changes every frame, stronger in the dark with Response.
if(uGrain>0.){float noise=fract(sin(dot(gl_FragCoord.xy+uSeed,vec2(12.9898,78.233)))*43758.5453)-.5;graded+=noise*uGrain*.3*mix(1.,1.-luma(clamp(graded,0.,1.)),uGrainResponse);}
gl_FragColor=vec4(clamp(graded,0.,1.),1.);}`;

export const POST_DEFAULTS=Object.freeze({enabled:true,fxaa:true,bloom:true,bloomThreshold:.82,bloomIntensity:.55,bloomScatter:.6,bloomTint:[1,1,1],postExposure:0,contrast:1.04,saturation:1.06,vignette:.22,vignetteSmoothness:.45,
 // Added with the Volume component; neutral here, so the graphics levels look exactly as before.
 colorFilter:[1,1,1],hueShift:0,temperature:0,tint:0,vignetteColor:[0,0,0],chromaticAberration:0,grain:0,grainResponse:.8});
export function postSettings(value={}){
 const n=(v,d,lo,hi)=>Number.isFinite(Number(v))?Math.min(hi,Math.max(lo,Number(v))):d,d=POST_DEFAULTS;
 const tint=Array.isArray(value.bloomTint)&&value.bloomTint.length===3?value.bloomTint.map(x=>n(x,1,0,4)):[...d.bloomTint];
 const triple=(v,fallback,hi)=>Array.isArray(v)&&v.length===3?v.map((x,i)=>n(x,fallback[i],0,hi)):[...fallback];
 return {enabled:value.enabled!==false,fxaa:value.fxaa!==false,bloom:value.bloom!==false,bloomThreshold:n(value.bloomThreshold,d.bloomThreshold,0,1),bloomIntensity:n(value.bloomIntensity,d.bloomIntensity,0,4),bloomScatter:n(value.bloomScatter,d.bloomScatter,0,1),bloomTint:tint,postExposure:n(value.postExposure,d.postExposure,-5,5),contrast:n(value.contrast,d.contrast,0,2),saturation:n(value.saturation,d.saturation,0,2),vignette:n(value.vignette,d.vignette,0,1),vignetteSmoothness:n(value.vignetteSmoothness,d.vignetteSmoothness,.01,1),
  colorFilter:triple(value.colorFilter,d.colorFilter,4),hueShift:n(value.hueShift,0,-180,180),temperature:n(value.temperature,0,-100,100),tint:n(value.tint,0,-100,100),vignetteColor:triple(value.vignetteColor,d.vignetteColor,1),chromaticAberration:n(value.chromaticAberration,0,0,1),grain:n(value.grain,0,0,1),grainResponse:n(value.grainResponse,d.grainResponse,0,1)};
}
// White Balance the way Unity does it: the white point moves along the daylight locus
// (Temperature) and across it (Tint), and colours are rescaled in LMS cone space.
const mul3=(a,b)=>a.map((row,i)=>b[0].map((_,j)=>row[0]*b[0][j]+row[1]*b[1][j]+row[2]*b[2][j]));
const inverse3=m=>{const [a,b,c]=m[0],[d,e,f]=m[1],[g,h,i]=m[2],det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);return [[(e*i-f*h)/det,(c*h-b*i)/det,(b*f-c*e)/det],[(f*g-d*i)/det,(a*i-c*g)/det,(c*d-a*f)/det],[(d*h-e*g)/det,(b*g-a*h)/det,(a*e-b*d)/det]]};
const CAT02=[[.7328,.4296,-.1624],[-.7036,1.6975,.0061],[.003,.0136,.9834]],RGB_TO_XYZ=[[.4124564,.3575761,.1804375],[.2126729,.7151522,.072175],[.0193339,.119192,.9503041]];
const LIN_TO_LMS=mul3(CAT02,RGB_TO_XYZ),LMS_TO_LIN=inverse3(LIN_TO_LMS);
const xyToLms=(x,y)=>{const X=x/y,Z=(1-x-y)/y;return CAT02.map(row=>row[0]*X+row[1]+row[2]*Z)};
export function whiteBalanceGains(temperature=0,tint=0){
 const t1=temperature/65,t2=tint/65,x=.31271-t1*(t1<0?.1:.05),y=2.87*x-3*x*x-.27509507+t2*.05,white=xyToLms(.31271,2.87*.31271-3*.31271*.31271-.27509507),target=xyToLms(x,y);
 return white.map((v,i)=>v/target[i]);
}
// One matrix for linear RGB: White Balance, then Color Filter, then Hue Shift (a turn
// around the grey axis). Returns null when nothing is asked, so the pass is skipped.
export function postColorMatrix(settings){
 const s=settings,filter=s.colorFilter||[1,1,1];
 if(!s.temperature&&!s.tint&&!s.hueShift&&filter.every(v=>v===1))return null;
 let m=[[1,0,0],[0,1,0],[0,0,1]];
 if(s.temperature||s.tint){const gains=whiteBalanceGains(s.temperature,s.tint);m=mul3(LMS_TO_LIN,mul3([[gains[0],0,0],[0,gains[1],0],[0,0,gains[2]]],LIN_TO_LMS))}
 m=mul3([[filter[0],0,0],[0,filter[1],0],[0,0,filter[2]]],m);
 if(s.hueShift){const a=s.hueShift*Math.PI/180,c=Math.cos(a),k=(1-c)/3,q=Math.sin(a)/Math.sqrt(3);m=mul3([[c+k,k-q,k+q],[k+q,c+k,k-q],[k-q,k+q,c+k]],m)}
 return m;
}

export function createPostStack3d(gl){
 const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'post shader');return s;};
 const vs=compile(gl.VERTEX_SHADER,VS);
 const program=src=>{const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,compile(gl.FRAGMENT_SHADER,src));gl.bindAttribLocation(p,0,'aQuad');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'post link');const u={};const count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<count;i++){const info=gl.getActiveUniform(p,i);u[info.name]=gl.getUniformLocation(p,info.name);}return {p,u};};
 const bright=program(BRIGHT),blur=program(BLUR),composite=program(COMPOSITE),shaftMask=program(SHAFT_MASK),shaftBlur=program(SHAFT_BLUR);
 const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const targets=new Map();
 // The canvas has no alpha channel (alpha:false), so copies must use RGB or WebGL raises INVALID_OPERATION.
 // Bloom targets stay RGBA (the only colour format WebGL1 guarantees as renderable).
 const texture=(w,h,format)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,format,gl.UNSIGNED_BYTE,null);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t;};
 const target=(name,w,h)=>{let t=targets.get(name);if(t&&t.w===w&&t.h===h)return t;if(t){gl.deleteTexture(t.tex);if(t.fb)gl.deleteFramebuffer(t.fb);}const tex=texture(w,h,name==='scene'?gl.RGB:gl.RGBA),fb=name==='scene'?null:gl.createFramebuffer();if(fb){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);}t={tex,fb,w,h};targets.set(name,t);return t;};
 let disabled=false,frame=0;
 // shafts: null or {sun:[u,v] on screen, visible 0–1, intensity, length 0–1, color}. Without the post stack
 // (graphics level), they still run over an ungraded image.
 function apply(settings,width,height,shafts=null){
  const wanted=shafts&&shafts.visible>0&&shafts.intensity>0;
  let s=postSettings(settings);if(disabled||width<8||height<8||!s.enabled&&!wanted)return false;
  if(!s.enabled)s={...postSettings({}),fxaa:false,bloom:false,postExposure:0,contrast:1,saturation:1,vignette:0,chromaticAberration:0,grain:0,temperature:0,tint:0,colorFilter:[1,1,1],hueShift:0};
  // Save the GL state the main renderer relies on.
  const saved={program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),fb:gl.getParameter(gl.FRAMEBUFFER_BINDING),active:gl.getParameter(gl.ACTIVE_TEXTURE),viewport:gl.getParameter(gl.VIEWPORT),depth:gl.isEnabled(gl.DEPTH_TEST),blend:gl.isEnabled(gl.BLEND),scissor:gl.isEnabled(gl.SCISSOR_TEST),cull:gl.isEnabled(gl.CULL_FACE),depthMask:gl.getParameter(gl.DEPTH_WRITEMASK),tex:[],attribs:[]};
  for(let unit=0;unit<4;unit++){gl.activeTexture(gl.TEXTURE0+unit);saved.tex.push(gl.getParameter(gl.TEXTURE_BINDING_2D));}
  const maxAttribs=gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
  for(let i=0;i<maxAttribs;i++)if(gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_ENABLED)){saved.attribs.push({i,buffer:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),size:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_SIZE),type:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_TYPE),normalized:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),stride:gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_STRIDE),offset:gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER)});gl.disableVertexAttribArray(i);}
  try{
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);
   gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   // 1. Copy the finished frame (resolves MSAA on the default framebuffer).
   const scene=target('scene',width,height);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGB,0,0,width,height,0);
   const draw=(fb,w,h)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);};
   const half=[Math.max(1,width>>1),Math.max(1,height>>1)],quarter=[Math.max(1,width>>2),Math.max(1,height>>2)],eighth=[Math.max(1,width>>3),Math.max(1,height>>3)];
   let bloomA=null,bloomB=null;
   if(s.bloom&&s.bloomIntensity>0){
    const b0=target('half',...half),q0=target('quarterA',...quarter),q1=target('quarterB',...quarter),e0=target('eighthA',...eighth),e1=target('eighthB',...eighth);
    gl.useProgram(bright.p);gl.uniform1i(bright.u.uSource,0);gl.uniform2f(bright.u.uTexel,.5/width,.5/height);gl.uniform1f(bright.u.uThreshold,s.bloomThreshold);gl.uniform1f(bright.u.uKnee,Math.max(.05,s.bloomThreshold*.5));
    gl.bindTexture(gl.TEXTURE_2D,scene.tex);draw(b0.fb,...half);
    gl.useProgram(blur.p);gl.uniform1i(blur.u.uSource,0);
    const pass=(src,dst,w,h,dx,dy)=>{gl.bindTexture(gl.TEXTURE_2D,src.tex);gl.uniform2f(blur.u.uDirection,dx/w,dy/h);draw(dst.fb,w,h);};
    pass(b0,q0,...quarter,1,0);pass(q0,q1,...quarter,0,1);pass(q1,q0,...quarter,1,0);pass(q0,q1,...quarter,0,1);
    pass(q1,e0,...eighth,1,0);pass(e0,e1,...eighth,0,1);pass(e1,e0,...eighth,1,0);pass(e0,e1,...eighth,0,1);
    bloomA=q1;bloomB=e1;
   }
   let shaftTex=null;
   if(wanted){
    const m=target('shaftMask',...quarter),r=target('shaftRays',...quarter);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(shaftMask.p);gl.uniform1i(shaftMask.u.uSource,0);gl.uniform2f(shaftMask.u.uSun,shafts.sun[0],shafts.sun[1]);gl.uniform1f(shaftMask.u.uAspect,width/height);gl.uniform1f(shaftMask.u.uThreshold,.3);
    gl.bindTexture(gl.TEXTURE_2D,scene.tex);draw(m.fb,...quarter);
    gl.useProgram(shaftBlur.p);gl.uniform1i(shaftBlur.u.uSource,0);gl.uniform2f(shaftBlur.u.uSun,shafts.sun[0],shafts.sun[1]);gl.uniform1f(shaftBlur.u.uLength,Math.min(1,Math.max(.05,shafts.length)));
    gl.bindTexture(gl.TEXTURE_2D,m.tex);draw(r.fb,...quarter);shaftTex=r.tex;
   }
   gl.useProgram(composite.p);const u=composite.u;
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,shaftTex||scene.tex);gl.uniform1i(u.uShafts,3);gl.uniform1f(u.uShaftIntensity,shaftTex?shafts.intensity*shafts.visible:0);gl.uniform3fv(u.uShaftColor,shafts?.color||[1,1,1]);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.tex);gl.uniform1i(u.uScene,0);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bloomA?.tex||scene.tex);gl.uniform1i(u.uBloomA,1);
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,bloomB?.tex||scene.tex);gl.uniform1i(u.uBloomB,2);
   gl.uniform2f(u.uTexel,1/width,1/height);gl.uniform1i(u.uFxaa,s.fxaa?1:0);
   gl.uniform1f(u.uBloomIntensity,bloomA?s.bloomIntensity:0);gl.uniform1f(u.uScatter,s.bloomScatter);gl.uniform3fv(u.uTint,s.bloomTint);
   gl.uniform1f(u.uPostExposure,s.postExposure);gl.uniform1f(u.uContrast,s.contrast);gl.uniform1f(u.uSaturation,s.saturation);gl.uniform1f(u.uVignette,s.vignette);gl.uniform1f(u.uVignetteSmooth,s.vignetteSmoothness);
   const matrix=postColorMatrix(s);gl.uniform1i(u.uGrade,matrix?1:0);if(matrix)gl.uniformMatrix3fv(u.uColorMatrix,false,new Float32Array([matrix[0][0],matrix[1][0],matrix[2][0],matrix[0][1],matrix[1][1],matrix[2][1],matrix[0][2],matrix[1][2],matrix[2][2]]));
   gl.uniform3fv(u.uVignetteColor,s.vignetteColor);gl.uniform1f(u.uChroma,s.chromaticAberration);gl.uniform1f(u.uGrain,s.grain);gl.uniform1f(u.uGrainResponse,s.grainResponse);gl.uniform1f(u.uSeed,(frame=(frame+1)%977)*7.13);
   draw(null,width,height);
   return true;
  }catch(error){disabled=true;console.warn('Post-processing 3D désactivé :',error.message);return false;}
  finally{
   gl.disableVertexAttribArray(0);
   for(const a of saved.attribs){gl.bindBuffer(gl.ARRAY_BUFFER,a.buffer);gl.enableVertexAttribArray(a.i);gl.vertexAttribPointer(a.i,a.size,a.type,a.normalized,a.stride,a.offset);}
   gl.bindBuffer(gl.ARRAY_BUFFER,saved.buffer);gl.bindFramebuffer(gl.FRAMEBUFFER,saved.fb);
   for(let unit=0;unit<4;unit++){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,saved.tex[unit]);}
   gl.activeTexture(saved.active);gl.useProgram(saved.program);gl.viewport(...saved.viewport);
   saved.depth?gl.enable(gl.DEPTH_TEST):gl.disable(gl.DEPTH_TEST);saved.blend?gl.enable(gl.BLEND):gl.disable(gl.BLEND);saved.scissor?gl.enable(gl.SCISSOR_TEST):gl.disable(gl.SCISSOR_TEST);saved.cull?gl.enable(gl.CULL_FACE):gl.disable(gl.CULL_FACE);gl.depthMask(saved.depthMask);
  }
 }
 return {apply,dispose(){for(const t of targets.values()){gl.deleteTexture(t.tex);if(t.fb)gl.deleteFramebuffer(t.fb);}targets.clear();gl.deleteBuffer(quad);}};
}
