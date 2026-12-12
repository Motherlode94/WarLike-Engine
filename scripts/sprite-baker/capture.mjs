// Editor/production tool only. Uses the exact Engine GLB parser, clip evaluator
// and WebGL material shader; never attaches to the scene or editor state.
import {program3d,setProjectionUniforms} from '../../js/core/viewport-3d-renderer.js';
import {parseGlb,getTextureImage} from '../../js/assets/real-models-3d.js';
import {deformGlbParts,sampleRigPose} from '../../js/core/gltf-animation.js';
import {materialColorOverride,normalizeMaterialColors} from '../../js/core/model-material-colors.js';
import {spriteCamera,straightSpritePixels,spriteCaptureTiles,copySpriteTile} from './capture-math.mjs';

export const SPRITE_CAPTURE_PROFILE='war.sprite-capture.v1';
function parseCaptureGeometry(glb){
 if(!(glb instanceof ArrayBuffer))throw Error('Supply a GLB ArrayBuffer');
 return parseGlb(glb);
}
const textureDescriptors=p=>[p.texture,...Object.values(p.materialMaps||{}).map(m=>m.texture)].filter(Boolean);
export function createSpriteBaker(glb){return createBaker(parseCaptureGeometry(glb),null)}
// All images are decoded before any frame can be captured: no streaming placeholders.
export async function createTexturedSpriteBaker(glb){
 const geometry=parseCaptureGeometry(glb);
 if(geometry.materialWarnings?.length)throw Error('Unsupported GLB materials: '+geometry.materialWarnings.join('; '));
 const images=new Map();
 for(const descriptor of new Set(geometry.parts.flatMap(textureDescriptors))){
  const image=await getTextureImage(descriptor);
  if(!image?.width||!image?.height)throw Error('GLB texture decode failed');
  images.set(descriptor,image);
 }
 return createBaker(geometry,images);
}
function createBaker(geometry,images){
 const rig=geometry.rig;
 if(geometry.materialWarnings?.length)throw Error('Unsupported GLB materials: '+geometry.materialWarnings.join('; '));
 const textured=geometry.parts.some(p=>textureDescriptors(p).length);
 if(textured&&!images)throw Error('Use await createTexturedSpriteBaker for textured GLBs');
 if(geometry.parts.some(p=>!['OPAQUE','MASK','BLEND'].includes(p.alphaMode)))throw Error('Unsupported alpha mode');
 // The shared shader retains fragment alpha for MASK; binary coverage requires the
 // separate stencil pass below. Preserve the legacy path for untextured models.
 const maskCoverage=!!images&&geometry.parts.some(p=>p.alphaMode==='MASK');
 if(!maskCoverage&&geometry.parts.some(p=>p.alphaMode==='MASK'&&p.vertexColors?.some((v,i)=>i%4===3&&v!==1)))throw Error('Use await createTexturedSpriteBaker for per-vertex MASK alpha');
 const canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true,depth:true,stencil:maskCoverage});
 if(!gl||!gl.getContextAttributes()?.alpha)throw Error('Alpha-capable WebGL is required');
 let program,coverageProgram,coverageBuffer,coverageAttribute,closed=false;
 const gpuBuffers=[],textures=[],parts=[],poseBuffers=[];
 function dispose(){if(closed)return;closed=true;for(const b of gpuBuffers)gl.deleteBuffer(b);for(const t of textures)gl.deleteTexture(t);if(program)gl.deleteProgram(program);if(coverageProgram)gl.deleteProgram(coverageProgram);gl.getExtension('WEBGL_lose_context')?.loseContext()}
 try{
  program=program3d(gl);gl.useProgram(program);
  if(maskCoverage&&!gl.getContextAttributes()?.stencil)throw Error('Stencil buffer required for binary MASK coverage');
  if(geometry.parts.some(p=>p.materialMaps?.normal)&&!gl.getExtension('OES_standard_derivatives'))throw Error('Normal maps require OES_standard_derivatives');
  const u=name=>gl.getUniformLocation(program,name),a=name=>gl.getAttribLocation(program,name);
  const f=(n,v)=>gl.uniform1f(u(n),v),i=(n,v)=>gl.uniform1i(u(n),v),v3=(n,v)=>gl.uniform3fv(u(n),v),v4=(n,v)=>gl.uniform4fv(u(n),v);
  const pos=a('aPosition'),normal=a('aNormal'),color=a('aVertexColor'),uv=a('aTexcoord'),uv0=a('aMaterialUV0'),uv1=a('aMaterialUV1');
  if(pos<0||normal<0||color<0)throw Error('Engine material shader attributes unavailable');
  if(gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)<8)throw Error('Engine shader requires eight texture units');
  // WebGL validates all active sampler types even if their branch is disabled.
  // Provide complete dummy resources for the disabled map, shadow and IBL slots.
  const white=new Uint8Array([255,255,255,255]);
  const dummy=gl.createTexture();textures.push(dummy);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,dummy);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,white);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  for(const name of ['uBaseColorTexture','uNormalMap','uMetallicRoughnessMap','uOcclusionMap','uEmissiveMap','uShadowMap','uLocalShadowAtlas'])i(name,0);
  const cube=gl.createTexture();textures.push(cube);
  for(const unit of [6,7]){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube)}
  for(let face=0;face<6;face++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+face,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,white);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  i('uEnvironmentSharp',6);i('uEnvironmentDiffuse',7);gl.activeTexture(gl.TEXTURE0);
  const buffer=(values,dynamic=false)=>{const b=gl.createBuffer();if(!b)throw Error('GPU buffer allocation failed');gpuBuffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,values,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return b};
  const mapSlots=[['metallicRoughness','uMetallicRoughnessMap','uHasMetallicRoughnessMap'],['normal','uNormalMap','uHasNormalMap'],['occlusion','uOcclusionMap','uHasOcclusionMap'],['emissive','uEmissiveMap','uHasEmissiveMap']];
  const uploaded=new Map();
  const textureFor=descriptor=>{
   if(!descriptor)return null;
   if(uploaded.has(descriptor))return uploaded.get(descriptor);
   const image=images?.get(descriptor),limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
   if(!image||image.width>limit||image.height>limit)throw Error('Missing texture or GPU texture size exceeded');
   const texture=gl.createTexture();if(!texture)throw Error('GPU texture allocation failed');
   textures.push(texture);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
   const pot=n=>n>0&&(n&(n-1))===0,repeat=pot(image.width)&&pot(image.height);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?descriptor.wrapS:gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeat?descriptor.wrapT:gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   if(gl.getError()!==gl.NO_ERROR)throw Error('GPU texture upload failed');
   uploaded.set(descriptor,texture);return texture;
  };
  for(const p of geometry.parts){
   const maps=p.materialMaps||{},count=p.vertices.length/6;
   const uvBuffer=(data,size)=>{if(data.length!==count*size||!data.every(Number.isFinite))throw Error('Invalid material UV data');return buffer(data)};
   const packed=keys=>{
    if(!keys.some(k=>maps[k]))return null;
    const values=new Float32Array(count*4);
    for(let j=0;j<2;j++){const coords=maps[keys[j]]?.texcoords;if(!coords)continue;
     if(coords.length!==count*2||!coords.every(Number.isFinite))throw Error('Invalid PBR map UV data');
     for(let v=0;v<count;v++){values[v*4+j*2]=coords[v*2];values[v*4+j*2+1]=coords[v*2+1]}
    }
    return uvBuffer(values,4);
   };
   parts.push({p,buffer:buffer(p.vertices,!!rig),colorBuffer:p.vertexColors?buffer(p.vertexColors):null,
    baseTexture:textureFor(p.texture),baseUV:p.texture?uvBuffer(p.texcoords,2):null,
    materialUV:[packed(['metallicRoughness','normal']),packed(['occlusion','emissive'])],
    gpuMaps:mapSlots.map(([key])=>textureFor(maps[key]?.texture))});
  }
  if(maskCoverage){
   // A surviving MASK fragment is opaque per glTF. The Engine shader outputs
   // its sampled alpha, so use depth-tested stencil coverage to force alpha=1
   // only for surviving opaque/MASK fragments before the translucent pass.
   const shaders=[];
   try{
    const compile=(type,source)=>{const sh=gl.createShader(type);if(!sh)throw Error('Coverage shader allocation failed');shaders.push(sh);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
    coverageProgram=gl.createProgram();if(!coverageProgram)throw Error('Coverage program allocation failed');
    gl.attachShader(coverageProgram,compile(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(coverageProgram,compile(gl.FRAGMENT_SHADER,'precision mediump float;void main(){gl_FragColor=vec4(0.,0.,0.,1.);}'));
    gl.linkProgram(coverageProgram);if(!gl.getProgramParameter(coverageProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(coverageProgram));
    coverageAttribute=gl.getAttribLocation(coverageProgram,'a');coverageBuffer=buffer(new Float32Array([-1,-1,3,-1,-1,3]));
   }finally{for(const sh of shaders)gl.deleteShader(sh)}
  }
  const bindUV=(attribute,b,size)=>{if(attribute<0)return;if(b){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,0,0)}else{gl.disableVertexAttribArray(attribute);if(size===2)gl.vertexAttrib2f(attribute,0,0);else gl.vertexAttrib4f(attribute,0,0,0,0)}};
  function bindMaterial(entry){
   i('uUseTexture',entry.baseTexture?1:0);i('uBaseColorTexture',0);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,entry.baseTexture||dummy);
   mapSlots.forEach(([,sampler,enabled],index)=>{const tex=entry.gpuMaps[index];i(enabled,tex?1:0);i(sampler,index+1);gl.activeTexture(gl.TEXTURE0+index+1);gl.bindTexture(gl.TEXTURE_2D,tex||dummy)});
   bindUV(uv,entry.baseUV,2);bindUV(uv0,entry.materialUV[0],4);bindUV(uv1,entry.materialUV[1],4);
   f('uNormalScale',entry.p.normalScale??1);f('uOcclusionStrength',entry.p.occlusionStrength??1);
   gl.activeTexture(gl.TEXTURE0);
  }
  const names=new Set(parts.map(({p})=>p.materialName));
  function capture({width,height,pixelsPerMeter=64,yaw=0,pitch=0,pivot=[0,0,0],anchor,clip=null,time=0,loop=false,materialColors={},supersample=1,tiled=false,tileSize=2048}={}){
   if(closed||gl.isContextLost())throw Error('Sprite Baker disposed or context lost');
   if(![1,2].includes(supersample)||!Number.isFinite(time)||time<0)throw Error('Invalid time or supersampling');
   const palette=normalizeMaterialColors(materialColors)||{};
   if(!materialColors||typeof materialColors!=='object'||Array.isArray(materialColors)||Object.keys(materialColors).length!==Object.keys(palette).length||Object.keys(palette).some(n=>!names.has(n)))throw Error('Invalid material colour override');
   const matches=clip===null?[]:(rig?.animations||[]).filter(c=>c.name===clip);
   if(clip!==null&&matches.length!==1)throw Error('Unknown or ambiguous clip: '+clip);
   const posed=rig?deformGlbParts(geometry,sampleRigPose(rig,matches[0]||null,time,{loop}),{buffers:poseBuffers}):geometry.parts.map(p=>p.vertices);
   // Fixed world-space framing and physical scale: never auto-fit per animation frame.
   const scale=geometry.normalizationScale,offset=geometry.normalizationCenter;
   if(!Array.isArray(pivot)||pivot.length!==3||!pivot.every(Number.isFinite))throw Error('Invalid pivot');
   const distance=Math.max(2,Math.hypot(...offset.map((v,k)=>v-pivot[k]))+scale*3);
   const cam=spriteCamera({width,height,pixelsPerMeter,yaw,pitch,pivot,anchor,distance,tiled});
   const sw=width*supersample,sh=height*supersample,limit=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
   if(!tiled&&(sw>limit||sh>limit||sw*sh>16777216))throw Error('Capture exceeds GPU/pixel budget');
   const tiles=tiled?spriteCaptureTiles(width,height,{tileSize,supersample,bufferLimit:limit,viewportLimit:gl.getParameter(gl.MAX_VIEWPORT_DIMS)}):[{x:0,y:0,width,height,viewport:[0,0,sw,sh]}];
   const rgba=tiled?new Uint8ClampedArray(width*height*4):null;
   const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
   const ordered=parts.map((entry,j)=>{
    const data=posed[j];let z=0;
    for(let k=0;k<data.length;k+=6){const rel=[data[k]*scale+offset[0]-cam.eye[0],data[k+1]*scale+offset[1]-cam.eye[1],data[k+2]*scale+offset[2]-cam.eye[2]],d=dot(rel,cam.forward);
     if(!Number.isFinite(d)||d<cam.nearClip||d>cam.farClip||Math.abs(dot(rel,cam.right))*pixelsPerMeter>width/2+1e-5||Math.abs(dot(rel,cam.up))*pixelsPerMeter>height/2+1e-5)throw Error('Model pose exceeds fixed capture frame; enlarge frame or adjust anchor');
     z+=d;
    }
    return {...entry,data,depth:z/(data.length/6)};
   });
   let single;
   for(const tile of tiles){
   const tw=tile.width*supersample,th=tile.height*supersample;
   canvas.width=tw;canvas.height=th;
   if(gl.drawingBufferWidth!==tw||gl.drawingBufferHeight!==th)throw Error('Capture drawing buffer allocation failed');
   gl.useProgram(program);gl.viewport(...tile.viewport);
   if(!tile.viewport.every((v,k)=>gl.getParameter(gl.VIEWPORT)[k]===v))throw Error('GPU clamped tiled viewport');gl.disable(gl.SCISSOR_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.DITHER);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.colorMask(true,true,true,true);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   if(maskCoverage){gl.enable(gl.STENCIL_TEST);gl.stencilMask(255);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);gl.stencilFunc(gl.ALWAYS,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE)}
   v3('uEye',cam.eye);v3('uRight',cam.right);v3('uUp',cam.up);v3('uForward',cam.forward);f('uAspect',width/height);setProjectionUniforms(gl,{projectionFactor:u('uProjectionFactor'),nearClip:u('uNearClip'),farClip:u('uFarClip'),orthographic:u('uOrthographic'),orthoSize:u('uOrthoSize')},cam);
   v3('uPosition',offset);v3('uScale',[scale,scale,scale]);v4('uRotation',[0,0,0,1]);
   // Fixed, versioned studio light; no scene weather, post effects, grid, world or shadow pass.
   v3('uSunDir',[.4,.8,.44]);v3('uSunColor',[1,1,1]);f('uSunIntensity',2);f('uAmbient',1);v3('uAmbientSky',[.8,.82,.85]);v3('uAmbientGround',[.23,.23,.23]);f('uAmbientBoost',1);f('uAmbientScale',1);f('uExposure',1);i('uToneMapping',1);
   const draw=entry=>{
    const {p,buffer,colorBuffer,data}=entry;
    const tint=materialColorOverride({materialColors:palette},p)||p.color;
    if(p.alphaMode==='MASK'&&!maskCoverage&&tint[3]<p.alphaCutoff)return;
    const rgba=[tint[0],tint[1],tint[2],p.alphaMode==='BLEND'||p.alphaMode==='MASK'&&maskCoverage?tint[3]:1];
    v4('uColor',rgba);f('uRoughness',p.roughness??1);f('uMetallic',p.metallic??0);v3('uEmissive',p.emissive||[0,0,0]);i('uUnlit',p.unlit?1:0);f('uAlphaCutoff',p.alphaMode==='BLEND'?0:p.alphaMode==='MASK'&&maskCoverage?p.alphaCutoff:-1);
    bindMaterial(entry);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);if(rig)gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
    gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(normal);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12);
    if(colorBuffer){gl.bindBuffer(gl.ARRAY_BUFFER,colorBuffer);gl.enableVertexAttribArray(color);gl.vertexAttribPointer(color,4,gl.FLOAT,false,16,0)}else{gl.disableVertexAttribArray(color);gl.vertexAttrib4f(color,1,1,1,1)}
    gl.drawArrays(gl.TRIANGLES,0,data.length/6);
   };
   for(const entry of ordered)if(entry.p.alphaMode!=='BLEND')draw(entry);
   if(maskCoverage){
    gl.stencilMask(0);gl.stencilFunc(gl.EQUAL,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
    gl.colorMask(false,false,false,true);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.viewport(0,0,tw,th);
    gl.useProgram(coverageProgram);gl.bindBuffer(gl.ARRAY_BUFFER,coverageBuffer);gl.enableVertexAttribArray(coverageAttribute);gl.vertexAttribPointer(coverageAttribute,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(coverageAttribute);
    gl.useProgram(program);gl.viewport(...tile.viewport);gl.colorMask(true,true,true,true);gl.disable(gl.STENCIL_TEST);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
   }
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
   for(const entry of ordered.filter(e=>e.p.alphaMode==='BLEND').sort((a,b)=>b.depth-a.depth))draw(entry);
   gl.depthMask(true);gl.disable(gl.BLEND);
   const bytes=new Uint8Array(tw*th*4);gl.readPixels(0,0,tw,th,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL capture failed: '+error);
   const pixels=straightSpritePixels(bytes,tile.width,tile.height,supersample);
   if(tiled)copySpriteTile(rgba,width,height,tile,pixels);else single=pixels;
   }
   return {profile:images?'war.sprite-capture.pbr.v2':SPRITE_CAPTURE_PROFILE,width,height,pixelsPerMeter,anchor:cam.anchor,pivot:cam.pivot,yaw,pitch,clip,time,rgba:tiled?rgba:single};
  }
  return {capture,captureTiled:(options={})=>capture({...options,tiled:true}),dispose,materials:[...names],clips:(rig?.animations||[]).map(c=>({name:c.name,duration:c.duration})),bounds:{center:[...geometry.normalizationCenter],size:geometry.normalizedSize.map(v=>v*geometry.normalizationScale)}};
 }catch(error){dispose();throw error}
}
export function spriteFramePng(frame){
 const c=document.createElement('canvas');c.width=frame.width;c.height=frame.height;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas 2D unavailable');
 ctx.putImageData(new ImageData(frame.rgba,frame.width,frame.height),0,0);
 return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed')),'image/png'));
}
