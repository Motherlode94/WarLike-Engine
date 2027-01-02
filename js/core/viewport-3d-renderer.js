// @ts-check
import {invalidateEditorView} from './frame-pacing.js';
import {animatorDrivesPose} from './animator-api.js';
import {beginVisibilityFrame,markRendered} from './render-visibility.js';
import {hasObjectMesh3d} from './object-visual.js';
// WarLike 3D viewport — WebGL renderer: shaders, meshes, GLB buffers, HDRI/IBL, shadows, post-processing
// and the drawing of one image (renderFrame3d). Used by the editor and by the game player.
import {editorViewActive,scenePlayView} from './play-view.js';
import {gameViewGizmos} from './game-view-detached.js';
import {V,clamp,objectBounds3d,playableActor,sceneCamera3d,view3d} from './viewport-3d-shared.js';
import {cameraOutput3d,activeSceneCamera,isFullViewport3d,renderingCameras3d,sceneCameraView,subtractRect,viewportPixels3d,cameraRenderTextureSettings3d,cameraRenderTextureSource3d,publishCameraRenderTexture3d,clearCameraRenderTexture3d} from './scene-camera-3d.js';
import {affineCorrection3d,boneSocketTransform3d,normalMatrix3d,updateAffineEditorPose3d,updateEditorEntityHierarchy3d,createHierarchySyncGuard3d} from './scene-graph-v2.js';
import {animationClipForState,deformGlbParts,sampleRigPose} from './gltf-animation.js';
import {animatorPoseOptions,restingAnimatorState} from './animator-graph.js';
import {atmosphereFrame,skyEffects,cloudDrift3d,environmentTemperature,sunShafts3d} from './atmosphere.js';
import {occlusionFades3d} from './occlusion-3d.js';
import {billboardRotation,lodCulled,receivesShadows,shadowCasting} from './unity-misc-components.js';
import {cacheAnimationGeometry,usesAdaptiveMotion,hasSkeletalPreview,guidesArms,heldAnchor,sampleEntityRigPose,setHeldObjects,skeletalClips,skeletalFrame} from './skeletal-animation.js';
import {cameraObstacleForEntity,cameraRigFor,resolveCameraBoom} from './play-camera.js';
import {cinematic} from './cinematics.js';
import {createDynamicResolution} from './dynamic-resolution.js';
import {createFrameGovernor3d,screenLodLevel3d,shadowCasterWorth3d,sortDrawEntries3d} from './render-server-3d.js';
import {createEffectRenderer3d} from './effect-renderers.js';
import {ghostObjects,ghostShade} from './ghost-preview.js';
import {editorServices} from './editor-services.js';
import {createEnvironmentIbl3d} from './environment-ibl-3d.js';
import {createFxRenderer3d} from './fx-renderer-3d.js';
import {createGpuProfiler,profileDraw as profileDrawRaw,profileStart,runtimeProfiler} from './runtime-profiler.js';
import {deferredSharedPose3d,palettePlan3d,planPosedDraws3d,packPose3d,posedSphere3d,catalogPoseGeometry3d,createInstanceBatches3d,instanceStride3d,indexedAnimatedCorners3d,indexedStaticCorners3d,compactAnimatedStream3d,chooseAnimatedLod3d,compatibleAnimatedLod3d,chooseCatalogLod3d,compatibleStaticLod3d,createExactPoseCache3d,drawMeshTriangles3d,identityAffineForInstancing3d,unusedModelBuffers3d,simpleSharedPoseSample3d,createHeldRestPoseCache3d} from './instancing-3d.js';
import {createPostStack3d} from './post-process-3d.js';
import {createSkyPass3d,editorBackdropSky} from './sky-pass-3d.js';
import {createSunShadowMap3d,sunShadowFrame3d,planLocalShadows3d,localShadowViews3d,shadowFaceContainsSphere3d,LOCAL_SHADOW_COLUMNS,LOCAL_SHADOW_ROWS} from './shadow-map-3d.js';
import {ambientColors3d,renderSettingsFog,sunSourceId} from './render-settings.js';
import {updateTileIndices3d,roadDrawTiles3d,terrainDrawRanges3d,sphereInFrustum3d,cullSphere3d,cullState3d,screenRadiusPixels3d,skinUpdateInterval3d,sphereInShadowFrame3d} from './frustum-culling-3d.js';
let skinFrame3d=0;
const hierarchySync3d=createHierarchySyncGuard3d();
import {decodeRadianceHdr} from './hdr-radiance-3d.js';
import {deleteProjectHdri,loadProjectHdri,storeProjectHdri} from './project-hdri-assets.js';
import {editorHiddenIds,editorHiddenInactiveIds,effectEntitiesForView} from './active-hierarchy.js';
import {environmentProbeUniforms3d} from './environment-probes-3d.js';
import {gameIsRunning} from './game-session.js';
import {gaiaJunctionSignalPositions,gaiaTrafficSignalSeconds} from './gaia-road-junctions.js';
import {gameProject,implicitPlayerBehaviors} from './game-project.js';
import {gameplayInputBlocked,gameplayKeys} from './gameplay-input.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {getAsset} from '../assets/catalog.js';
import {getModelGeometry,getTextureImage,onModelForgotten,model3dById} from '../assets/real-models-3d.js';
import {glbVisualPlacement3d} from './glb-visual-transform-3d.js';
import {graphicsProfile3d,isSoftwareRendererName,renderQuality,setSoftwareRenderer3d,viewportPixelSize,shadows3dEnabled,qualityRenderScale3d,levelPost3d,fogForView} from './render-quality.js';
import {toolsState} from './view-options.js';
import {inputActionHint} from './input-actions.js';
import {installContextRecovery} from './webgl-context-recovery.js';
import {lighting,sunAt,visibleLights} from './lighting.js';
import {materialColorOverride} from './model-material-colors.js';
import {prefilterHdriFace3d} from './ibl-prefilter-3d.js';
import {project3d} from './viewport-3d-picking.js';
import {quaternionEuler3d,rotationQuaternion3d} from './collider-3d.js';
import {rapierStatus} from './rapier-physics-3d.js';
import {rasterizeTextMesh,textMeshActive,textMeshKey,textMeshQuad,textMeshStyle} from './text-mesh.js';
import {textProRenderer,textMeshProActive,textProQuad,textProPivot,TEXT_PRO_UNITS_PER_WORLD} from './text-pro-render.js';
import {worldCanvasRasters,cameraCanvasRasters} from './ui-world-raster.js';
import {worldCanvasCenter3d} from './ui-world-canvas.js';
import {resolveVolumes} from './volume.js';
import {roadJunctionBuffers3d,validRoadJunction,roadJunctionPlateaus3d} from './gaia-road-junctions.js';
import {roadStreetscapeBuffers3d} from './gaia-road-streetscape.js';
import {roadSurfaceBuffers3d,validRoadSpline} from './gaia-road-spline.js';
import {sequenceRuntime} from './logic-sequences.js';
import {solidBody3d} from './collision-3d.js';
import {state} from './state.js';
import {terrainSurfaceMesh3d} from './gaia-terrain-sculpt.js';
import {createWaterPass3d} from './gaia-water-pass.js';
import {validRiver,validLake,riverMesh,lakeMesh,waterStyles,waterPhase,waterTemperature,createWaterQuery,waterSignature,setActiveWaterQuery,setGlobalWaterTemperature} from './gaia-water.js';
import {validTerrainScatter,scatterInstances,scatterObstacleSignature,scatterMesh,scatterKinds} from './gaia-scatter.js';
import {tickFxRuntime,emitFx} from './fx-runtime.js';
import {createWaterInteraction} from './gaia-water-interaction.js';
import {timelinePreview} from './timeline-preview.js';
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
import {waterColor,waterSettings,waterSurface3d} from './stylized-water.js';
import {workspace} from './workspaces.js';

// The pose a character shows in the Scene view outside Play: time 0 of the clip the game starts with.
function editorRestPoseOptions(o,rig){
 const graph=o.animatorGraph;
 if(graph&&graph.enabled!==false&&Array.isArray(graph.states)){
  const entry=restingAnimatorState(graph);if(!entry)return null;
  const clip=Array.isArray(entry.blend)&&entry.blend.length?[...entry.blend].sort((a,b)=>(Number(a.threshold)||0)-(Number(b.threshold)||0))[0].clip:entry.clip;
  if(!clip)return null;
  const options=animatorPoseOptions({samples:[{clip,weight:1}],time:0,loop:true,layers:[]},skeletalClips(o,rig),o.animationMap||{});
  return options?.samples?.some(x=>x.clip)?options:null;
 }
 const desired=o.animationAuto===false?o.animation3dClip||'idle':(o.animation==='dead'?'death':o.animation||'idle');
 const clip=animationClipForState(rig.animations,desired,o.animationMap||{},null,{automatic:o.animationAuto!==false});
 return clip?{samples:[{clip,time:0,weight:1,loop:true}]}:null;
}
import {clothActive,clothVertices} from './cloth-3d.js';
import {buildNativeModel,packRotor} from './native-models-3d.js';
// Lens uniforms shared by every pass: perspective FOV or orthographic Size.
export function setProjectionUniforms(gl,u,cam){
 const projectionFactor=1/Math.tan((cam.fieldOfView||60)*Math.PI/360);
 const near=cam.nearClip||.1,far=cam.farClip||300;
 const orthographic=cam.projection==='orthographic',orthoSize=Math.max(.01,Number(cam.orthographicSize)||5);
 gl.uniform1f(u.projectionFactor,projectionFactor);
 gl.uniform1f(u.nearClip,near);gl.uniform1f(u.farClip,far);
 if(u.orthographic)gl.uniform1i(u.orthographic,orthographic?1:0);
 if(u.orthoSize)gl.uniform1f(u.orthoSize,orthoSize);
 return {projectionFactor,near,far,orthographic,orthoSize};
}
// Viewport + scissor + Clear Flags of one camera. 'bottom' = first camera drawn:
// Depth Only / Don't Clear have nothing beneath it, so it starts from black.
export function clearCameraAreaWith(gl,output,rect,band,solar,bottom){
 gl.viewport(rect.x,rect.y,rect.width,rect.height);
 gl.enable(gl.SCISSOR_TEST);gl.scissor(band.x,band.y,band.width,band.height);
 const flags=output?.clearFlags||'skybox';gl.depthMask(true);
 if(flags==='skybox'){gl.clearColor(...solar.sky,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
 else if(flags==='solidColor'){gl.clearColor(...output.background,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
 else if(flags==='depthOnly'||bottom){if(bottom){gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}else gl.clear(gl.DEPTH_BUFFER_BIT)}
}
export const shader=(gl,type,text)=>{
 const sh=gl.createShader(type);gl.shaderSource(sh,text);gl.compileShader(sh);
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh)||'Erreur shader');return sh;
};
export const program3d=gl=>{
 const derivatives=!!gl.getExtension("OES_standard_derivatives"),explicitLod=!!gl.getExtension("EXT_shader_texture_lod");
 const vs=`precision highp float;
 attribute vec3 aPosition;attribute vec3 aNormal;attribute vec2 aTexcoord;varying vec2 vTexcoord;attribute vec4 aVertexColor;varying vec4 vVertexColor;
 attribute vec4 aMaterialUV0,aMaterialUV1;varying vec4 vMaterialUV0,vMaterialUV1;
 // GPU instancing: per-instance transform and colour replace the uniforms.
 attribute vec3 aInstPosition,aInstScale;attribute vec4 aInstRotation,aInstColor;uniform bool uInstanced;vec3 iPosition,iScale;vec4 iRotation;
 uniform vec3 uEye,uRight,uUp,uForward,uPosition,uScale;
 // Gaia vegetation wind: x = time, y = strength, z = sway of this kind (0 = none).
 uniform vec3 uWind;
 uniform vec4 uRotation;uniform float uAspect,uProjectionFactor,uNearClip,uFarClip,uOrthoSize;uniform bool uOrthographic;uniform bool uViewModel,uUseAffine;uniform mat3 uViewBasis,uAffineNormal;uniform mat4 uAffineMatrix;
 uniform bool uShadowPass;uniform vec3 uShadowEye,uShadowRight,uShadowUp,uShadowForward;uniform float uShadowExtent,uShadowNear,uShadowFar;
 // Point / Spot light shadows: a perspective view from the light (uShadowFactor = 1/tan(half angle)).
 uniform bool uShadowPerspective;uniform float uShadowFactor;varying float vShadowDepth;
 vec3 rotateQ(vec3 v){return v+2.0*cross(iRotation.xyz,cross(iRotation.xyz,v)+iRotation.w*v);}
 varying vec3 vNormal,vWorld;
 void main(){
 vMaterialUV0=aMaterialUV0;vMaterialUV1=aMaterialUV1;vTexcoord=aTexcoord;if(uInstanced){iPosition=aInstPosition;iScale=aInstScale;iRotation=aInstRotation;vVertexColor=aVertexColor*aInstColor;}else{iPosition=uPosition;iScale=uScale;iRotation=uRotation;vVertexColor=aVertexColor;}vec3 q=aPosition*iScale;
 q=uViewModel?uViewBasis*q:rotateQ(q);
 vec3 worldPosition=q+iPosition;
 if(uInstanced&&uWind.z>0.){float h=max(aPosition.y,0.)*iScale.y;float w=sin(uWind.x*1.7+iPosition.x*.37+iPosition.z*.23)+.45*sin(uWind.x*3.1+iPosition.z*.61);worldPosition.xz+=vec2(w,w*.55)*uWind.y*uWind.z*h*.12;}
 if(uUseAffine)worldPosition=(uAffineMatrix*vec4(worldPosition,1.0)).xyz;
 vec3 rel=worldPosition-uEye;
 vWorld=worldPosition;if(uShadowPass){vec3 ray=worldPosition-uShadowEye;float d=dot(ray,uShadowForward);vShadowDepth=(d-uShadowNear)/(uShadowFar-uShadowNear);if(uShadowPerspective){gl_Position=vec4(dot(ray,uShadowRight)*uShadowFactor,dot(ray,uShadowUp)*uShadowFactor,d*(uShadowFar+uShadowNear)/(uShadowFar-uShadowNear)-2.*uShadowFar*uShadowNear/(uShadowFar-uShadowNear),d);return;}gl_Position=vec4(dot(ray,uShadowRight)/uShadowExtent,dot(ray,uShadowUp)/uShadowExtent,2.*(d-uShadowNear)/(uShadowFar-uShadowNear)-1.,1.);return;}vec3 scaledNormal=aNormal/max(abs(iScale),vec3(.0001));vec3 worldNormal=uViewModel?uViewBasis*scaledNormal:rotateQ(scaledNormal);vNormal=normalize(uUseAffine?uAffineNormal*worldNormal:worldNormal);
 if(uOrthographic){
  // Orthographic Camera (Unity): half height = Size, linear depth near to far.
  float od=dot(rel,uForward);
  gl_Position=vec4(dot(rel,uRight)/(uOrthoSize*uAspect),dot(rel,uUp)/uOrthoSize,2.0*(od-uNearClip)/(uFarClip-uNearClip)-1.0,1.0);
 }else{
 // Preserve signed camera depth for homogeneous near-plane clipping.
 float d=dot(rel,uForward);
 float f=uProjectionFactor;
 float clipZ=d*(uFarClip+uNearClip)/(uFarClip-uNearClip)-2.0*uFarClip*uNearClip/(uFarClip-uNearClip);
 gl_Position=vec4(dot(rel,uRight)*f/uAspect,dot(rel,uUp)*f,clipZ,d);
 }

 }`;
 const fs=`${explicitLod?"#extension GL_EXT_shader_texture_lod : enable\n":""}${derivatives?"#extension GL_OES_standard_derivatives : enable\n":""}precision highp float;
 varying vec4 vMaterialUV0,vMaterialUV1;
 uniform sampler2D uNormalMap,uMetallicRoughnessMap,uOcclusionMap,uEmissiveMap;
 uniform bool uHasNormalMap,uHasMetallicRoughnessMap,uHasOcclusionMap,uHasEmissiveMap;
 uniform float uNormalScale,uOcclusionStrength;
 uniform bool uFoliage;
 varying vec4 vVertexColor;uniform bool uUnlit;uniform bool uRawColor;uniform vec3 uEmissive;
 uniform vec4 uColor;uniform sampler2D uBaseColorTexture;uniform bool uUseTexture;uniform float uAlphaCutoff;varying vec2 vTexcoord;
 uniform vec3 uEye;
 uniform float uRoughness,uMetallic,uExposure,uFogDensity,uFogBlend,uFogVolumeDensity,uFogStart,uFogEnd,uFogBase,uFogFalloff,uFogSun;uniform vec3 uFogColor;uniform int uToneMapping,uFogMode;uniform bool uSoftShadows;
 uniform vec3 uFlashPos,uFlashDir;
 uniform float uFlashPower;
 uniform vec3 uSunDir,uSunColor;
 // Sky › haze (legacy values without a Sky), clouds (cover, scale, shadows 0/1, unused) and their drift.
 uniform vec3 uHazeColor;uniform float uHazeDensity,uHazeStart,uHazeHeight;uniform vec4 uClouds;uniform vec2 uCloudDrift;
 uniform float uSunIntensity,uAmbient;
 uniform float uEnvironmentMaxLod;uniform bool uEnvironmentEnabled;uniform samplerCube uEnvironmentSharp,uEnvironmentDiffuse;uniform int uProbeCount;uniform vec3 uProbePositions[4],uProbeTints[4];uniform float uProbeRadius[4],uProbeStrength[4];
 uniform bool uShadowPass,uShadowsEnabled,uViewModel;uniform sampler2D uShadowMap;uniform float uShadowTexelSize,uShadowBias;uniform vec3 uShadowEye,uShadowRight,uShadowUp,uShadowForward;uniform float uShadowExtent,uShadowNear,uShadowFar;
 uniform int uLightCount;
 uniform vec3 uLightPos[8],uLightColor[8],uLightDir[8];
 uniform float uLightPower[8],uLightRange[8],uLightCone[8],uLightSpot[8],uLightInner[8];
 // Shadow of each light: x = first atlas tile (−1: none), y = Strength, z = 1 soft / 0 hard, w = 1/tan(half angle) of a spot.
 uniform vec4 uLightShadow[8];uniform sampler2D uLocalShadowAtlas;uniform float uLocalShadowTexel;uniform bool uLocalShadows;
 // Ambient of the Lighting window (sky / ground blended by the normal); historical values by default.
 uniform vec3 uAmbientSky,uAmbientGround;uniform bool uAmbientCustom;uniform float uAmbientScale;uniform float uAmbientNeutral,uAmbientBoost;uniform float uSunShadowStrength;
 varying float vShadowDepth;
 varying vec3 vNormal,vWorld;
 // glTF metallic-roughness: GGX specular distribution, correlated Smith visibility,
 // Schlick Fresnel. All direct sources use this same energy-conserving BRDF.
 vec3 directBRDF(vec3 base, float metal, float rough, vec3 N, vec3 V, vec3 L){
  float NoL=max(dot(N,L),0.),NoV=max(dot(N,V),0.);
  if(NoL<=0.||NoV<=0.)return vec3(0.);
  vec3 H=(L+V)/max(length(L+V),.00001);
  float NoH=max(dot(N,H),0.),VoH=max(dot(V,H),0.);
  float alpha=rough*rough,a2=alpha*alpha;
  // The cross product avoids cancellation at very small roughness.
  vec3 NxH=cross(N,H);float d=dot(NxH,NxH)+NoH*NoH*a2;
  float D=a2/(3.14159265*max(d*d,1e-14));
  float visibility=.5/max(NoL*sqrt(NoV*NoV*(1.-a2)+a2)+NoV*sqrt(NoL*NoL*(1.-a2)+a2),.000001);
  vec3 F0=mix(vec3(.04),base,metal);
  // Clamped: a dot product a hair above 1 would hand pow() a negative base (undefined → NaN → black pixel).
  vec3 F=F0+(vec3(1.)-F0)*pow(clamp(1.-VoH,0.,1.),5.);
  vec3 diffuse=(vec3(1.)-F)*(1.-metal)*base/3.14159265;
  return (diffuse+F*D*visibility)*NoL;
 }
 // 24-bit depth packed into RGB for WebGL1; no depth texture extension needed.
 vec3 packShadowDepth(float depth){vec3 e=fract(depth*vec3(1.,255.,65025.));e.xy-=e.yz/255.;return e;}
 float unpackShadowDepth(vec4 p){return dot(p.rgb,vec3(1.,1./255.,1./65025.));}
 vec3 rgbmEnvironment(vec4 texel){return texel.rgb*texel.a*8.;}
 // Clouds (shared with the sky pass): value noise on a layer 600 m up, seen along the sun's direction.
 float cloudHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float cloudNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cloudHash(i),cloudHash(i+vec2(1.,0.)),f.x),mix(cloudHash(i+vec2(0.,1.)),cloudHash(i+vec2(1.,1.)),f.x),f.y);}
 float cloudDensity(vec2 uv,float cover){float v=0.,a=.5;for(int i=0;i<4;i++){v+=cloudNoise(uv)*a;uv=uv*2.03+vec2(17.1,9.2);a*=.5;}return smoothstep(1.-cover,1.-cover+.28,v*1.07);}
 float cloudShadowAt(vec3 p){
  if(uClouds.x<=0.||uClouds.z<.5)return 1.;
  vec3 L=normalize(uSunDir);if(L.y<=.02)return 1.;
  vec2 onLayer=p.xz+L.xz*(600.-p.y)/L.y;
  return 1.-.7*cloudDensity(onLayer/(320.*uClouds.y)+uCloudDrift,uClouds.x);
 }
 float sunShadowVisibility(vec3 position,vec3 normal,vec3 sunDirection){
  if(!uShadowsEnabled||uViewModel)return 1.;
  vec3 toLight=position-uShadowEye;
  vec2 uv=vec2(dot(toLight,uShadowRight),dot(toLight,uShadowUp))*.5/uShadowExtent+.5;
  float depth=(dot(toLight,uShadowForward)-uShadowNear)/(uShadowFar-uShadowNear);
  if(uv.x<=0.||uv.y<=0.||uv.x>=1.||uv.y>=1.||depth<=0.||depth>=1.)return 1.;
  float slope=1.-max(dot(normal,normalize(sunDirection)),0.);
  float bias=uShadowBias*(1.+slope*2.);
  float visible=0.;
  if(uSoftShadows){
   // Normal-offset receiver (one-and-a-half shadow texels along the normal) so the wider
   // kernel does not sample the receiver's own slope (shadow acne).
   vec3 offsetPosition=position+normal*(2.*uShadowExtent*uShadowTexelSize*1.5);
   vec3 offsetToLight=offsetPosition-uShadowEye;
   uv=vec2(dot(offsetToLight,uShadowRight),dot(offsetToLight,uShadowUp))*.5/uShadowExtent+.5;
   depth=(dot(offsetToLight,uShadowForward)-uShadowNear)/(uShadowFar-uShadowNear);
   // 12-tap Poisson disc PCF, rotated per pixel (interleaved gradient noise) to trade banding for fine noise.
   float angle=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   float c=cos(angle),s=sin(angle);mat2 rot=mat2(c,-s,s,c);float radius=1.8*uShadowTexelSize;
   vec2 disc[12];disc[0]=vec2(-.326,-.406);disc[1]=vec2(-.840,-.074);disc[2]=vec2(-.696,.457);disc[3]=vec2(-.203,.621);disc[4]=vec2(.962,-.195);disc[5]=vec2(.473,-.480);disc[6]=vec2(.519,.767);disc[7]=vec2(.185,-.893);disc[8]=vec2(.507,.064);disc[9]=vec2(.896,.412);disc[10]=vec2(-.322,-.933);disc[11]=vec2(-.792,-.598);
   for(int i=0;i<12;i++){float stored=unpackShadowDepth(texture2D(uShadowMap,uv+rot*disc[i]*radius));visible+=depth-bias<=stored?1.:0.;}
   return visible/12.;
  }
  for(int x=0;x<2;x++)for(int y=0;y<2;y++){
   vec2 offset=(vec2(float(x),float(y))-.5)*uShadowTexelSize;
   float stored=unpackShadowDepth(texture2D(uShadowMap,uv+offset));
   visible+=depth-bias<=stored?1.:0.;
  }
  return visible*.25;
 }
 // Point / Spot shadows from the 4 × 2 atlas. A point light picks the cube face of the fragment's direction.
 float localShadow(vec3 position,vec3 normal,vec3 lightPos,vec3 lightDir,float range,vec4 info,bool spot){
  if(!uLocalShadows||info.x<0.||uViewModel)return 1.;
  vec3 r=position-lightPos;float tile=info.x,f=info.w;vec3 F;
  if(spot)F=normalize(lightDir);
  else{vec3 a=abs(r);if(a.x>=a.y&&a.x>=a.z){F=vec3(sign(r.x),0.,0.);tile+=r.x>0.?0.:1.;}else if(a.y>=a.z){F=vec3(0.,sign(r.y),0.);tile+=r.y>0.?2.:3.;}else{F=vec3(0.,0.,sign(r.z));tile+=r.z>0.?4.:5.;}f=1.;}
  vec3 g=abs(F.y)>.97?vec3(0.,0.,1.):vec3(0.,1.,0.);vec3 R=normalize(cross(F,g));vec3 U=cross(R,F);
  // Against acne: the receiver is pushed along its normal by about one shadow texel, and the depth bias grows
  // with the slope (a ground seen at a grazing angle from a cube face covers many depths in one texel).
  float d0=max(dot(r,F),.05),texel=2.*d0*uLocalShadowTexel/max(f,.05);
  float cosT=clamp(dot(normal,-normalize(r)),.08,1.),tanT=min(sqrt(1.-cosT*cosT)/cosT,12.);
  vec3 q=position+normal*(.004+texel*1.5)-lightPos;float d=dot(q,F);
  if(d<=.05)return 1.;
  vec2 uv=vec2(dot(q,R),dot(q,U))*f/d*.5+.5;
  float depth=(d-.05)/max(range-.05,.01);
  if(depth>=1.||uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return 1.;
  vec2 cell=vec2(mod(tile,4.),floor(tile/4.));
  float margin=uLocalShadowTexel*4.;vec2 inner=clamp(uv,vec2(margin*1.5),vec2(1.-margin*1.5));
  float bias=(.01+texel*(1.+(info.z>.5?2.5:1.)*tanT))/max(range-.05,.01);float visible=0.;
  if(info.z>.5){for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 at=(cell+clamp(inner+vec2(float(x),float(y))*uLocalShadowTexel*1.5,vec2(margin),vec2(1.-margin)))/vec2(4.,2.);visible+=depth-bias<=unpackShadowDepth(texture2D(uLocalShadowAtlas,at))?1.:0.;}visible/=9.;}
  else visible=depth-bias<=unpackShadowDepth(texture2D(uLocalShadowAtlas,(cell+inner)/vec2(4.,2.)))?1.:0.;
  return mix(1.,visible,info.y);
 }
 // Graphics level « Élevé » / « Ultra »: the sky's light on shaded faces is less saturated and a little
 // stronger (like Unity's neutral skybox ambient), so a blue sky no longer turns every shadow blue-green.
 // « Classique » and « Bas » pass 0 and 1: the historical light, unchanged.
 vec3 neutralAmbient(vec3 light){return mix(light,vec3(dot(light,vec3(.2126,.7152,.0722))),uAmbientNeutral)*uAmbientBoost;}
 void main(){
 // The shadow map stores depth, not colour. Opaque casters do not need
 // texture reads; alpha-tested casters need only the original alpha product.
 if(uShadowPass){
  if(uAlphaCutoff>=0.){
   float alpha=uColor.a*vVertexColor.a;
   if(uUseTexture)alpha*=texture2D(uBaseColorTexture,vTexcoord).a;
   if(alpha<uAlphaCutoff)discard;
  }
  gl_FragColor=vec4(packShadowDepth(clamp(vShadowDepth,0.,1.)),1.);return;
 }
 vec4 baseColor=uColor*vVertexColor;if(uUseTexture){vec4 texel=texture2D(uBaseColorTexture,vTexcoord);baseColor*=vec4(pow(texel.rgb,vec3(2.2)),texel.a);}if(uAlphaCutoff<0.)baseColor.a=1.;else if(baseColor.a<uAlphaCutoff)discard;
 // Game UI drawn in the scene (World Space canvas): its own colours, depth-tested but not lit, fogged nor tone mapped.
 if(uRawColor){gl_FragColor=vec4(pow(max(baseColor.rgb,vec3(0.)),vec3(1./2.2)),baseColor.a);return;}
 float roughness=uRoughness,metallic=uMetallic;
 if(uHasMetallicRoughnessMap){vec4 mr=texture2D(uMetallicRoughnessMap,vMaterialUV0.xy);roughness*=mr.g;metallic*=mr.b;}
 roughness=clamp(roughness,.04,1.);metallic=clamp(metallic,0.,1.);
 vec3 normal=normalize(vNormal);
 // Gaia foliage keeps its authored normals on both sides (grass blades, soft crowns).
 if(!gl_FrontFacing&&!uFoliage)normal=-normal;
 ${derivatives?`if(uHasNormalMap){
  vec3 dp1=dFdx(vWorld),dp2=dFdy(vWorld);vec2 duv1=dFdx(vMaterialUV0.zw),duv2=dFdy(vMaterialUV0.zw);
  vec3 dp2perp=cross(dp2,normal),dp1perp=cross(normal,dp1);
  vec3 T=dp2perp*duv1.x+dp1perp*duv2.x,B=dp2perp*duv1.y+dp1perp*duv2.y;
  float determinant=max(dot(T,T),dot(B,B));
  if(determinant>1e-12){float inv=inversesqrt(determinant);vec3 sampled=texture2D(uNormalMap,vMaterialUV0.zw).xyz*2.-1.;sampled.xy*=uNormalScale;normal=normalize(mat3(T*inv,B*inv,normal)*sampled);}
 }`:''}
 vec3 skyLight=uAmbientSky,groundLight=uAmbientGround;
 float ao=uHasOcclusionMap?mix(1.,texture2D(uOcclusionMap,vMaterialUV1.xy).r,uOcclusionStrength):1.;
 vec3 ambientLight=neutralAmbient(mix(groundLight,skyLight,clamp(normal.y*.5+.5,0.,1.)))*uAmbient*ao;
 vec3 viewDir=(uEye-vWorld)/max(length(uEye-vWorld),.00001);
 vec3 F0=mix(vec3(.04),baseColor.rgb,metallic);
 // Cheap hemispherical reflection for glTF metals. This is *not* prefiltered
 // environment-map IBL: sky/ground are sampled from the reflected eye ray.
 // Grazing Fresnel and roughness determine response; ambient AO applies to both.
 float NoV=max(dot(normal,viewDir),0.);
 vec3 indirectFresnel=F0+(vec3(1.)-F0)*pow(clamp(1.-NoV,0.,1.),5.);
 vec3 reflected=reflect(-viewDir,normal);
 vec3 reflectedSky=mix(groundLight,skyLight,clamp(reflected.y*.5+.5,0.,1.));
 float specularStrength=mix(.12,.45,1.-roughness);
 vec3 indirectDiffuse=ambientLight*baseColor.rgb*(1.-metallic)*(vec3(1.)-indirectFresnel);
 vec3 indirectSpecular=reflectedSky*uAmbient*ao*indirectFresnel*specularStrength;
 // Source-convolved GGX levels; optional explicit LOD on WebGL1.
 // BRDF coefficients follow the analytic split-sum fit documented by Epic:
 // https://www.unrealengine.com/blog/physically-based-shading-on-mobile
 vec4 fit=roughness*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
 float grazing=min(fit.x*fit.x,exp2(-9.28*NoV))*fit.x+fit.y;
 vec2 integrated=vec2(-1.04,1.04)*grazing+fit.zw;
 vec3 environmentReflectance=clamp(F0*integrated.x+integrated.y,0.,1.);
 if(uEnvironmentEnabled){
  vec3 probeTint=vec3(1.);
  for(int probeIndex=0;probeIndex<4;probeIndex++){
   if(probeIndex>=uProbeCount)break;
   float distanceToProbe=length(vWorld-uProbePositions[probeIndex]);
   float influence=clamp(1.-distanceToProbe/max(uProbeRadius[probeIndex],.01),0.,1.);
   probeTint=mix(probeTint,uProbeTints[probeIndex],clamp(influence*uProbeStrength[probeIndex],0.,1.));
  }
  vec3 environmentDiffuse=neutralAmbient(rgbmEnvironment(textureCube(uEnvironmentDiffuse,normal)))*probeTint;
  float environmentLod=roughness*uEnvironmentMaxLod;
  vec3 environmentSpecular=rgbmEnvironment(${explicitLod?'textureCubeLodEXT(uEnvironmentSharp,reflected,environmentLod)':'textureCube(uEnvironmentSharp,reflected,environmentLod)'})*probeTint;
  // Lighting window: Ambient Source Gradient / Color replaces the sky's diffuse light; Skybox keeps it, × Intensity Multiplier.
  indirectDiffuse=uAmbientCustom?ambientLight*baseColor.rgb*(1.-metallic)*(vec3(1.)-environmentReflectance):environmentDiffuse*uAmbient*uAmbientScale*ao*baseColor.rgb*(1.-metallic)*(vec3(1.)-environmentReflectance);
  indirectSpecular=environmentSpecular*uAmbient*ao*environmentReflectance;
 }
 vec3 indirect=indirectDiffuse+indirectSpecular;
 vec3 direct=directBRDF(baseColor.rgb,metallic,roughness,normal,viewDir,normalize(uSunDir))*uSunColor*uSunIntensity*mix(1.,sunShadowVisibility(vWorld,normal,uSunDir),uSunShadowStrength)*cloudShadowAt(vWorld);
 for(int i=0;i<8;i++){
  if(i>=uLightCount)break;
  vec3 displacement=uLightPos[i]-vWorld;
  float dist=length(displacement);
  vec3 L=displacement/max(dist,.001);
  float decay=pow(max(0.,1.-dist/max(uLightRange[i],.01)),2.);
  float cone=1.;
  if(uLightSpot[i]>.5){
   float alignment=dot(-L,normalize(uLightDir[i]));
   // Inner Spot Angle: full light inside, fading to the outer angle; historical soft edge without it.
   cone=uLightInner[i]>-1.5?smoothstep(uLightCone[i],max(uLightInner[i],uLightCone[i]+.0001),alignment):smoothstep(uLightCone[i]-.12,uLightCone[i],alignment);
  }
  float shade=decay*cone>0.?localShadow(vWorld,normal,uLightPos[i],uLightDir[i],uLightRange[i],uLightShadow[i],uLightSpot[i]>.5):1.;
  direct+=directBRDF(baseColor.rgb,metallic,roughness,normal,viewDir,L)*uLightColor[i]*uLightPower[i]*decay*cone*shade;
 }
 // Flashlight (held at the eye): computed only when it is on.
 if(uFlashPower>0.){
  vec3 flashRay=vWorld-uFlashPos;
  float flashDist=length(flashRay);
  vec3 flashDirection=flashRay/max(flashDist,.001);
  float flashCone=smoothstep(.78,.94,dot(flashDirection,normalize(uFlashDir)));
  float flashFalloff=pow(max(0.,1.-flashDist/16.),2.);
  direct+=directBRDF(baseColor.rgb,metallic,roughness,normal,viewDir,-flashDirection)*vec3(1.,.92,.72)*uFlashPower*flashCone*flashFalloff;
 }
 vec3 emissive=uEmissive;if(uHasEmissiveMap)emissive*=pow(texture2D(uEmissiveMap,vMaterialUV1.zw).rgb,vec3(2.2));
 vec3 lit=(uUnlit?baseColor.rgb:indirect+direct)+emissive;
 float eyeDistance=length(uEye-vWorld);
 // Haze: the historical one by default; the Sky can set its density, colour, start and height.
 float hazeThin=uHazeHeight>0.?exp(-max((uEye.y+vWorld.y)*.5,0.)/uHazeHeight):1.;
 float fog=1.-exp(-pow(max(0.,eyeDistance-uHazeStart)*uFogDensity*uHazeDensity,2.));
 float fogAmount=clamp(fog*hazeThin,0.,.87);vec3 fogTint=uHazeColor;
 // Fog of a Volume or of the weather (Unity's modes), laid over the haze above.
 if(uFogBlend>0.){
  float amount=uFogMode==1?clamp((eyeDistance-uFogStart)/max(uFogEnd-uFogStart,.001),0.,1.):uFogMode==2?1.-exp(-eyeDistance*uFogVolumeDensity):1.-exp(-pow(eyeDistance*uFogVolumeDensity,2.));
  // Height falloff: the fog thins above its base; the ray's average density between the eye and the surface.
  if(uFogFalloff>0.){float h0=max(uEye.y-uFogBase,0.),h1=max(vWorld.y-uFogBase,0.),span=(h1-h0)*uFogFalloff;amount*=abs(span)<.001?exp(-h0*uFogFalloff):(exp(-h0*uFogFalloff)-exp(-h1*uFogFalloff))/span;}
  vec3 tint=uFogColor;
  if(uFogSun>0.)tint=mix(tint,min(uSunColor,vec3(1.)),uFogSun*pow(max(dot((vWorld-uEye)/max(eyeDistance,.0001),normalize(uSunDir)),0.),8.));
  fogAmount=mix(fogAmount,amount,uFogBlend);fogTint=mix(fogTint,tint,uFogBlend);
 }
 vec3 fogged=mix(lit,fogTint,fogAmount);
 vec3 exposed=fogged*uExposure;
 // ACES filmic (Narkowicz fit, the curve Unity/Unreal default to) or the legacy Reinhard curve.
 vec3 aces=exposed*.6;vec3 mapped=uToneMapping==1?clamp((aces*(2.51*aces+.03))/(aces*(2.43*aces+.59)+.14),0.,1.):exposed/(vec3(1.)+exposed);
 gl_FragColor=vec4(pow(max(mapped,vec3(0.)),vec3(1./2.2)),baseColor.a);
 }`;
 const p=gl.createProgram();gl.attachShader(p,shader(gl,gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl,gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'aPosition');gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'Erreur programme');
 return p;
};
export const face=(corners,n)=>{const out=[];for(const i of [0,1,2,0,2,3])out.push(...corners[i],...n);return out};
export const cubeVerts=()=>{
 const a=-.5,b=.5;
 return new Float32Array([
 ...face([[a,a,b],[b,a,b],[b,b,b],[a,b,b]],[0,0,1]),
 ...face([[b,a,a],[a,a,a],[a,b,a],[b,b,a]],[0,0,-1]),
 ...face([[b,a,b],[b,a,a],[b,b,a],[b,b,b]],[1,0,0]),
 ...face([[a,a,a],[a,a,b],[a,b,b],[a,b,a]],[-1,0,0]),
 ...face([[a,b,b],[b,b,b],[b,b,a],[a,b,a]],[0,1,0]),
 ...face([[a,a,a],[b,a,a],[b,a,b],[a,a,b]],[0,-1,0])
 ]);
};
// Unity Capsule in a unit box for a 1 × 2 × 1 m object: radius .5, hemispherical
// caps a quarter of the height each. Quad: one flat face in the local XY plane.
export const capsuleVerts=(segments=16,rings=5)=>{
 const values=[],cap=.25,turn=2*Math.PI/segments;
 const tri=(...points)=>{for(const [p,n] of points)values.push(...p,...n)};
 const ring=(u,v,side)=>{const c=Math.cos(v),s=Math.sin(v)*side,normal=[Math.cos(u)*c,s,Math.sin(u)*c];return [[normal[0]*.5,side*(.5-cap)+s*cap,normal[2]*.5],normal]};
 for(let i=0;i<segments;i++){
  const u0=i*turn,u1=(i+1)*turn,side=u=>[[Math.cos(u),0,Math.sin(u)]];
  const wall=(u,y)=>[[Math.cos(u)*.5,y,Math.sin(u)*.5],side(u)[0]];
  tri(wall(u0,-.25),wall(u1,-.25),wall(u1,.25));tri(wall(u0,-.25),wall(u1,.25),wall(u0,.25));
  for(const s of [1,-1])for(let r=0;r<rings;r++){
   const v0=r*Math.PI/2/rings,v1=(r+1)*Math.PI/2/rings;
   tri(ring(u0,v0,s),ring(u1,v0,s),ring(u1,v1,s));tri(ring(u0,v0,s),ring(u1,v1,s),ring(u0,v1,s));
  }
 }
 return new Float32Array(values);
};
export const quadVerts=()=>{const a=-.5,b=.5,n=[0,0,-1];return new Float32Array([[a,a,0],[b,a,0],[b,b,0],[a,a,0],[b,b,0],[a,b,0]].flatMap(p=>[...p,...n]))};
export const curvedVerts=(kind,segments=16,rings=10)=>{
 const values=[],push=(p,n)=>values.push(...p,...n);
 const surface=(a,b,c)=>{push(a,a.map(v=>v*2));push(b,b.map(v=>v*2));push(c,c.map(v=>v*2))};
 if(kind==='sphere'){
  for(let y=0;y<rings;y++){const v0=-Math.PI/2+y*Math.PI/rings,v1=-Math.PI/2+(y+1)*Math.PI/rings;
   for(let i=0;i<segments;i++){const u0=i*2*Math.PI/segments,u1=(i+1)*2*Math.PI/segments;
    const point=(u,v)=>[Math.cos(u)*Math.cos(v)*.5,Math.sin(v)*.5,Math.sin(u)*Math.cos(v)*.5];
    const a=point(u0,v0),b=point(u1,v0),c=point(u1,v1),d=point(u0,v1);
    surface(a,b,c);surface(a,c,d);
   }}
 }else {
  for(let i=0;i<segments;i++){const u0=i*2*Math.PI/segments,u1=(i+1)*2*Math.PI/segments;
   const x0=Math.cos(u0)*.5,z0=Math.sin(u0)*.5,x1=Math.cos(u1)*.5,z1=Math.sin(u1)*.5;
   const a=[x0,-.5,z0],b=[x1,-.5,z1],c=[kind==='cone'?0:x1,.5,kind==='cone'?0:z1],d=[kind==='cone'?0:x0,.5,kind==='cone'?0:z0];
   const n=[Math.cos((u0+u1)/2),kind==='cone'?.5:0,Math.sin((u0+u1)/2)];
   for(const p of [a,b,c,a,c,d])push(p,n);
   if(kind!=='cone'){for(const p of [[0,.5,0],d,c])push(p,[0,1,0]);}
   for(const p of [[0,-.5,0],b,a])push(p,[0,-1,0]);
  }
 }
 return new Float32Array(values);
};
export const lines=(vertices)=>new Float32Array(vertices.flatMap(([a,b])=>[...a,0,1,0,...b,0,1,0]));
export const gridVerts=()=>{
 const out=[];for(let n=-50;n<=50;n+=2){
 out.push([[-50,0,n],[50,0,n]],[[n,0,-50],[n,0,50]]);
 }return lines(out);
};
export const boundsLines=()=>{
 const p=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,.5,.5],[-.5,.5,.5]];
 return lines([[p[0],p[1]],[p[1],p[2]],[p[2],p[3]],[p[3],p[0]],[p[4],p[5]],[p[5],p[6]],[p[6],p[7]],[p[7],p[4]],[p[0],p[4]],[p[1],p[5]],[p[2],p[6]],[p[3],p[7]]]);
};
export const rgba=hex=>{
 const m=/^#([a-f\d]{6})$/i.exec(hex||'');
 return m?[1,3,5].map(i=>parseInt(m[1].slice(i-1,i+1),16)/255).concat(1):[.46,.65,.72,1];
};
export const assetColor=o=>{
 const a=getAsset(o.assetId),c=a?.category;
 if(o.colorCustomized===true&&/^#[0-9a-f]{6}$/i.test(o.color||''))return rgba(o.color);
 return c==='Buildings'?[.57,.58,.68,1]:c==='Vehicles'?[.45,.67,.77,1]:
 c==='Characters'?[.23,.82,.66,1]:c==='Monsters'?[.78,.42,.46,1]:
 c==='Weapons'?[.9,.72,.42,1]:c==='VFX'?[.58,.43,.95,1]:rgba(o.color);
};

// PERF P0b — one GPU texture per external image URL (and wrap mode), shared
// by every model that references it. The catalogue reuses a few hundred
// texture files across thousands of references (one atlas alone serves
// hundreds of models), so the old per-model upload duplicated the same image
// once per model. A lease is taken synchronously in acquire(), before any
// await, so models loading at the same time share a single upload. The
// texture is deleted when the last lease is released — including a release
// that lands while the upload is still in flight: the entry leaves the cache
// at once and the late texture is deleted on arrival, never leaked and never
// handed to a model that is already gone. Embedded images (no URL) never
// enter this cache; they keep the per-model path.
/**
 * @param {{remove:(texture:any)=>void}} hooks remove deletes one GPU texture.
 */
export function createSharedTextureCache3d({remove}){
 const entries=new Map();let uploads=0;
 const keyFor=descriptor=>descriptor.url+'|'+(descriptor.wrapS||10497)+'|'+(descriptor.wrapT||10497);
 const forget=entry=>{if(entries.get(entry.key)===entry)entries.delete(entry.key)};
 const acquire=(descriptor,load)=>{
  const key=keyFor(descriptor);let entry=entries.get(key);
  if(!entry){
   entry={key,texture:null,refs:0,bytes:0,promise:null};
   entries.set(key,entry);
   entry.promise=Promise.resolve().then(load).then((/** @type {any} */ result)=>{
    if(!result?.texture){forget(entry);return null}
    uploads++;entry.texture=result.texture;entry.bytes=result.bytes||0;
    if(entry.refs<=0){forget(entry);remove(entry.texture);entry.texture=null;entry.bytes=0;return null}
    return entry.texture;
   },error=>{forget(entry);throw error});
  }
  entry.refs++;
  return {entry,promise:entry.promise,released:false};
 };
 const release=lease=>{
  const entry=lease?.entry;if(!entry||lease.released)return;lease.released=true;
  if(--entry.refs>0)return;
  forget(entry);
  if(entry.texture){remove(entry.texture);entry.texture=null;entry.bytes=0}
 };
 const stats=()=>{let bytes=0,shared=0;for(const entry of entries.values()){bytes+=entry.bytes;if(entry.refs>1)shared++}return {uploads,shared,bytes,entries:entries.size}};
 return {keyFor,acquire,release,stats};
}

/** Creates the WebGL renderer on vp.canvas. Returns false (with vp.failureApi) when WebGL or the shaders fail.
 * @param {import('./viewport-3d-shared.js').Viewport3dContext} vp
 */
export function createRenderer3d(vp){
 const {canvas,host,buttons}=vp;
 vp.renderFrame3d=renderFrame3d;

 let context=null;try{context=canvas.getContext('webgl',{antialias:true,alpha:false})}catch(/** @type {any} */err){view3d.error=String(err.message||err)}
 const renderFailure=message=>{
  view3d.error=message;
  const show=workspace.mode==='3d';
  view3d.enabled=show;canvas.hidden=!show;
  document.getElementById('canvas').hidden=show;
  buttons.toggle.classList.toggle('active',show);
  buttons.status.hidden=!show;
  buttons.status.textContent='ERREUR MOTEUR 3D : '+message;
  document.querySelector('#viewport')?.classList.toggle('view-3d-active',show);
  canvas.style.background='#182534';
  const host=document.getElementById('viewport');
  let warning=/** @type {HTMLElement|null} */(host.querySelector('#webglFailure'));
  if(!warning){warning=document.createElement('div');warning.id='webglFailure';warning.setAttribute('role','alert');warning.style.cssText='position:absolute;inset:15% 12%;z-index:8;padding:22px;background:#2d1e2a;color:#ffe5e5;border:2px solid #ff7a7a;border-radius:10px;overflow:auto;font:14px system-ui';host.append(warning)}
  warning.hidden=!show;
  warning.textContent='Le rendu 3D WebGL ne peut pas démarrer : '+message+'. Ouvre la console F12 et vérifie l’accélération graphique / WebGL.';
 };
 if(!context){renderFailure(view3d.error||'WebGL indisponible');{vp.failureApi={setEnabled:()=>false,focus:()=>{},syncToWorkspace:()=>renderFailure(view3d.error)};return false}}
 const gl=context;view3d.gl=gl;
 /** @type {WebGLProgram} */
 let program;
 try{program=program3d(gl)}catch(/** @type {any} */err){renderFailure('Compilation shader : '+String(err.message||err));{vp.failureApi={setEnabled:()=>false,focus:()=>{},syncToWorkspace:()=>renderFailure(view3d.error)};return false}}
 const loc=n=>gl.getUniformLocation(program,n);
 const u={hazeColor:loc('uHazeColor'),hazeDensity:loc('uHazeDensity'),hazeStart:loc('uHazeStart'),hazeHeight:loc('uHazeHeight'),clouds:loc('uClouds'),cloudDrift:loc('uCloudDrift'),fogColor:loc('uFogColor'),fogStart:loc('uFogStart'),fogEnd:loc('uFogEnd'),fogBlend:loc('uFogBlend'),fogVolumeDensity:loc('uFogVolumeDensity'),fogMode:loc('uFogMode'),fogBase:loc('uFogBase'),fogFalloff:loc('uFogFalloff'),fogSun:loc('uFogSun'),toneMapping:loc('uToneMapping'),ambientNeutral:loc('uAmbientNeutral'),ambientBoost:loc('uAmbientBoost'),softShadows:loc('uSoftShadows'),eye:loc('uEye'),right:loc('uRight'),up:loc('uUp'),forward:loc('uForward'),pos:loc('uPosition'),scale:loc('uScale'),rotation:loc('uRotation'),aspect:loc('uAspect'),projectionFactor:loc('uProjectionFactor'),nearClip:loc('uNearClip'),farClip:loc('uFarClip'),orthographic:loc('uOrthographic'),orthoSize:loc('uOrthoSize'),color:loc('uColor'),roughness:loc('uRoughness'),metallic:loc('uMetallic'),exposure:loc('uExposure'),fogDensity:loc('uFogDensity'),flashPos:loc('uFlashPos'),flashDir:loc('uFlashDir'),flashPower:loc('uFlashPower'),sunDir:loc('uSunDir'),sunColor:loc('uSunColor'),sunIntensity:loc('uSunIntensity'),ambient:loc('uAmbient'),lightCount:loc('uLightCount'),lightPos:loc('uLightPos[0]'),lightColor:loc('uLightColor[0]'),lightDir:loc('uLightDir[0]'),lightPower:loc('uLightPower[0]'),lightRange:loc('uLightRange[0]'),lightCone:loc('uLightCone[0]'),lightSpot:loc('uLightSpot[0]'),lightInner:loc('uLightInner[0]'),lightShadow:loc('uLightShadow[0]'),localShadowAtlas:loc('uLocalShadowAtlas'),localShadowTexel:loc('uLocalShadowTexel'),localShadows:loc('uLocalShadows'),ambientSky:loc('uAmbientSky'),ambientCustom:loc('uAmbientCustom'),ambientScale:loc('uAmbientScale'),ambientGround:loc('uAmbientGround'),sunShadowStrength:loc('uSunShadowStrength'),shadowPerspective:loc('uShadowPerspective'),shadowFactor:loc('uShadowFactor'),shadowPass:loc('uShadowPass'),shadowEnabled:loc('uShadowsEnabled'),shadowMap:loc('uShadowMap'),shadowTexel:loc('uShadowTexelSize'),shadowBias:loc('uShadowBias'),shadowEye:loc('uShadowEye'),shadowRight:loc('uShadowRight'),shadowUp:loc('uShadowUp'),shadowForward:loc('uShadowForward'),shadowExtent:loc('uShadowExtent'),shadowNear:loc('uShadowNear'),shadowFar:loc('uShadowFar'),environmentMaxLod:loc('uEnvironmentMaxLod'),environmentEnabled:loc('uEnvironmentEnabled'),environmentSharp:loc('uEnvironmentSharp'),environmentDiffuse:loc('uEnvironmentDiffuse'),probeCount:loc('uProbeCount'),probePositions:loc('uProbePositions[0]'),probeTints:loc('uProbeTints[0]'),probeRadius:loc('uProbeRadius[0]'),probeStrength:loc('uProbeStrength[0]'),wind:loc('uWind'),foliage:loc('uFoliage')};
 let environmentIbl=null,lastIblSignature='',importedHdr=null;
 let hdrOperation=0;
 const announceHdri=(event,detail)=>globalThis.window?.dispatchEvent(new CustomEvent(event,{detail}));
 const applyHdrBytes=async(bytes,{name='environment.hdr',persist=false,projectId=gameProject.id}={})=>{
  if(!globalThis.__WARLIKE_BUILD__&&projectId!==gameProject.id)return null;
  const hdr=decodeRadianceHdr(bytes);
  if(!environmentIbl)throw Error('IBL unavailable on this GPU');
  // A stale file read must never overwrite the active project's GPU environment.
  if(!globalThis.__WARLIKE_BUILD__&&projectId!==gameProject.id)return null;
  environmentIbl.updateHdri(hdr,prefilterHdriFace3d);
  importedHdr=hdr;
  if(persist)await storeProjectHdri(projectId,name,bytes);
  return {width:hdr.width,height:hdr.height,name,projectId,persisted:persist};
 };
 const restoreHdr=async(projectId=gameProject.id)=>{
  const operation=++hdrOperation;
  importedHdr=null;lastIblSignature='';
  const entry=await loadProjectHdri(projectId);
  if(operation!==hdrOperation||projectId!==gameProject.id)return;
  if(!entry){announceHdri('warlike:hdri-cleared',{});return}
  const result=await applyHdrBytes(entry.bytes,{name:entry.name,projectId});
  if(operation===hdrOperation&&result)announceHdri('warlike:hdri-ready',{...result,persisted:true});
 };
 const loadBundledHdr=async()=>{
  // The exported game carries the actual HDRI in its archive, no cloud needed.
  if(!globalThis.__WARLIKE_BUILD__||!globalThis.__WARLIKE_HDRI_INCLUDED__)return false;
  const response=await fetch('./assets/environment.hdr');
  if(!response.ok)return false;
  await applyHdrBytes(new Uint8Array(await response.arrayBuffer()));
  return true;
 };
 globalThis.window?.addEventListener('warlike:hdri-import',event=>{
  const operation=++hdrOperation,projectId=gameProject.id,file=/** @type {CustomEvent} */(event).detail;
  Promise.resolve(file?.arrayBuffer()).then(data=>applyHdrBytes(new Uint8Array(data),{name:file.name,persist:true,projectId}))
   .then(detail=>{if(operation===hdrOperation&&detail)announceHdri('warlike:hdri-ready',detail)})
   .catch(error=>announceHdri('warlike:hdri-error',{message:error.message}));
 });
 globalThis.window?.addEventListener('warlike:hdri-clear',()=>{
  ++hdrOperation;const projectId=gameProject.id;importedHdr=null;lastIblSignature='';
  deleteProjectHdri(projectId).then(()=>announceHdri('warlike:hdri-cleared',{}))
   .catch(error=>announceHdri('warlike:hdri-error',{message:error.message}));
 });
 globalThis.window?.addEventListener('warlike:hdri-project',event=>{
  restoreHdr(/** @type {CustomEvent} */(event).detail?.projectId||gameProject.id).catch(error=>announceHdri('warlike:hdri-error',{message:error.message}));
 });
 Promise.resolve().then(async()=>{if(!await loadBundledHdr())await restoreHdr()})
  .catch(error=>announceHdri('warlike:hdri-error',{message:error.message}));
 if((gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)||0)>=8)try{environmentIbl=createEnvironmentIbl3d(gl,{initial:false})}
 catch(/** @type {any} */error){console.warn('[WarLike IBL]',error)}
 let shadowMap=null,requestedShadowSize=graphicsProfile3d().shadowSize;
 // Shadow resolution follows the 3D graphics level (fallback to 1024 if the GPU refuses).
 try{const info=gl.getExtension('WEBGL_debug_renderer_info');setSoftwareRenderer3d(isSoftwareRendererName(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)));}catch{}
 try{shadowMap=createSunShadowMap3d(gl,{size:graphicsProfile3d().shadowSize});}catch{try{shadowMap=createSunShadowMap3d(gl,{size:1024});}catch{}}
 // Point / Spot shadows: one 4 × 2 atlas, on texture unit 8 (needs 9 units; else these lights cast no shadow).
 let localShadowAtlas=null;
 try{if(gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)>=9){const tile=graphicsProfile3d().shadowSize>=2048?512:256;localShadowAtlas=createSunShadowMap3d(gl,{width:tile*LOCAL_SHADOW_COLUMNS,height:tile*LOCAL_SHADOW_ROWS});localShadowAtlas.tile=tile}}catch{localShadowAtlas=null}
 let postStack=null;try{postStack=createPostStack3d(gl);}catch(/** @type {any} */error){console.warn('Post-processing 3D indisponible :',error.message);}
 let skyPass=null;try{skyPass=createSkyPass3d(gl);}catch(/** @type {any} */error){console.warn('Ciel 3D indisponible :',error.message);}
 let waterPass=null;try{waterPass=createWaterPass3d(gl);}catch(/** @type {any} */error){console.warn('Eau Gaia indisponible :',error.message);}
 const waterMeshes=new Map();
 // Where the Gaia water is, rebuilt when a river, a lake or a terrain changes.
 let waterQueryCache={signature:null,query:null};
 const gaiaWaterQuery=()=>{
  const signature=waterSignature(state.entities);if(!signature){waterQueryCache={signature:null,query:null};return null}
  // Every terrain property the query reads: revision, activation and height of the tile.
  const full=signature+'|'+state.entities.filter(t=>t.terrainHeightfield).map(t=>t.id+':'+(t.terrainRevision3d||0)+':'+(t.enabled!==false)+':'+(Number(t.elevation3d)||0)).join(',');
  if(waterQueryCache.signature!==full)waterQueryCache={signature:full,query:createWaterQuery(state.entities)};
  return waterQueryCache.query;
 };
 // Rings and splashes where objects meet the water; splashes are particles, in Play only.
 const waterInteraction=createWaterInteraction();
 const updateWaterRipples=time=>waterInteraction.update(state.entities,gaiaWaterQuery(),time,{onSplash:state.playing?(o,contact,strength)=>emitFx('splash',{x:contact.x*64,y:contact.z*64,z:contact.level*64},{mode:'3d',color:'#e8f8ff',endColor:'#ffffff',count:Math.round(10+strength*16),lifetime:.75,speed:150+strength*90,gravity:620,ring:true,ownerId:o.id}):null});
 // Camera under a river or lake surface: the scene fog becomes the water's colour (Unity-style underwater fog).
 const underwaterFog=(fog,camera)=>{
  view3d.underwater=null;
  const query=gaiaWaterQuery();setActiveWaterQuery(query);
  const eye=camera?.eye;if(!eye)return fog;
  const wet=query?.at(eye[0],eye[2]);
  if(!wet||eye[1]>=wet.level-.02)return fog;
  const style=waterStyles[wet.data.style]||waterStyles.clear,frozen=wet.phase.frozen,depth=wet.level-eye[1];
  const tint=style.deep.map((v,i)=>v*.8+style.shallow[i]*.2);
  view3d.underwater={level:wet.level,depth,tint,ice:frozen?1:0,bodyId:wet.body.id};
  return {blend:1,mode:3,color:tint,density:frozen?.11:.075,start:0,end:1,base:0,falloff:0,sky:1,sun:0};
 };
 const viewModelUniform=loc('uViewModel'),viewBasisUniform=loc('uViewBasis');
 const useAffineUniform=loc('uUseAffine'),affineMatrixUniform=loc('uAffineMatrix'),affineNormalUniform=loc('uAffineNormal');
 const aPos=gl.getAttribLocation(program,'aPosition'),aNormal=gl.getAttribLocation(program,'aNormal'),aTexcoord=gl.getAttribLocation(program,'aTexcoord');
 // GPU instancing (ANGLE_instanced_arrays): identical static meshes are drawn in one call.
 const uint32Indices=!!gl.getExtension('OES_element_index_uint');
 const instancedArrays=gl.getExtension('ANGLE_instanced_arrays'),instancedUniform=loc('uInstanced'),instanceBuffer=gl.createBuffer();
 const instanceAttributes=/** @type {[string,number,number][]} */([['aInstPosition',3,0],['aInstScale',3,12],['aInstRotation',4,24],['aInstColor',4,40]]).map(([name,size,offset])=>({location:gl.getAttribLocation(program,name),size,offset}));
 const instancingReady=!!instancedArrays&&!!instancedUniform&&instanceAttributes.every(a=>a.location>=0);
 let shadowDrawing=false;
 // Draw-call breakdown by pass: draw closures read the executing pass, not
 // the submitting one, so replayed lists are attributed where they draw.
 let currentPass='main-opaque';const profileDraw=(vertices,kind)=>profileDrawRaw(vertices,kind,currentPass);
 const drawInstances=(mesh,data,count,roughness,metallic,vertexBuffer=mesh.buffer)=>{
  if(!shadowDrawing){gl.uniform1f(u.roughness,roughness);gl.uniform1f(u.metallic,metallic)}bind(mesh,vertexBuffer,shadowDrawing);
  gl.uniform1i(viewModelUniform,0);gl.uniform1i(useAffineUniform,0);gl.uniform4fv(u.color,[1,1,1,1]);gl.uniform1i(instancedUniform,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
  for(const a of instanceAttributes){gl.enableVertexAttribArray(a.location);gl.vertexAttribPointer(a.location,a.size,gl.FLOAT,false,instanceStride3d*4,a.offset);instancedArrays.vertexAttribDivisorANGLE(a.location,1)}
  profileDraw((mesh.indexCount??mesh.count)*count,'triangles');drawMeshTriangles3d(gl,mesh,instancedArrays,count);
  for(const a of instanceAttributes){instancedArrays.vertexAttribDivisorANGLE(a.location,0);gl.disableVertexAttribArray(a.location)}
  gl.uniform1i(instancedUniform,0);
 };
 // Gaia scatter: the instance data of a chunk stays on the GPU between frames.
 const drawInstanceBuffer=(mesh,buffer,count,roughness,sway,time,foliage=false)=>{
  if(!shadowDrawing){gl.uniform1f(u.roughness,roughness);gl.uniform1f(u.metallic,0)}bind(mesh,mesh.buffer,shadowDrawing);
  gl.uniform1i(viewModelUniform,0);gl.uniform1i(useAffineUniform,0);gl.uniform4fv(u.color,[1,1,1,1]);gl.uniform1i(instancedUniform,1);
  if(u.wind)gl.uniform3fv(u.wind,[time,view3d.windStrength??1,sway]);if(u.foliage)gl.uniform1i(u.foliage,foliage?1:0);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const a of instanceAttributes){gl.enableVertexAttribArray(a.location);gl.vertexAttribPointer(a.location,a.size,gl.FLOAT,false,instanceStride3d*4,a.offset);instancedArrays.vertexAttribDivisorANGLE(a.location,1)}
  profileDraw((mesh.indexCount??mesh.count)*count,'triangles');drawMeshTriangles3d(gl,mesh,instancedArrays,count);
  for(const a of instanceAttributes){instancedArrays.vertexAttribDivisorANGLE(a.location,0);gl.disableVertexAttribArray(a.location)}
  gl.uniform1i(instancedUniform,0);if(u.wind)gl.uniform3fv(u.wind,[0,0,0]);if(u.foliage)gl.uniform1i(u.foliage,0);
 };
 const scatterCache=new Map(),scatterMeshes=new Map();
 const scatterMeshBuffer=kind=>{
  let mesh=scatterMeshes.get(kind);
  if(!mesh){const data=scatterMesh(kind);mesh=makeBuffer(data.vertices);mesh.colorBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);gl.bufferData(gl.ARRAY_BUFFER,data.colors,gl.STATIC_DRAW);scatterMeshes.set(kind,mesh)}
  return mesh;
 };
 const aVertexColor=gl.getAttribLocation(program,'aVertexColor'),unlitUniform=loc('uUnlit'),rawColorUniform=loc('uRawColor'),emissiveUniform=loc('uEmissive');
 const textureUniform=loc('uBaseColorTexture'),useTexture=loc('uUseTexture'),alphaCutoff=loc('uAlphaCutoff');
 const normalScaleUniform=loc('uNormalScale'),occlusionStrengthUniform=loc('uOcclusionStrength');
 const mapSlots=[['metallicRoughness','uMetallicRoughnessMap','uHasMetallicRoughnessMap'],['normal','uNormalMap','uHasNormalMap'],['occlusion','uOcclusionMap','uHasOcclusionMap'],['emissive','uEmissiveMap','uHasEmissiveMap']].map(([key,sampler,enabled],index)=>({key,unit:index+1,sampler:loc(sampler),enabled:loc(enabled)}));
 const materialUVAttributes=[gl.getAttribLocation(program,'aMaterialUV0'),gl.getAttribLocation(program,'aMaterialUV1')];
 // A renderer-local queue limits both decode pressure and GPU uploads. One
 // upload per scheduled turn, base colour before secondary material maps.
 const textureJobs=[];let activeTextures=0,texturePumpScheduled=false;
 const pumpTextures=()=>{
  if(texturePumpScheduled||activeTextures>=2||!textureJobs.length)return;
  texturePumpScheduled=true;
  setTimeout(()=>{
   texturePumpScheduled=false;
   textureJobs.sort((a,b)=>a.priority-b.priority);
   const job=textureJobs.shift();if(!job)return;
   activeTextures++;
   Promise.resolve().then(job.run).then(job.resolve,job.reject).finally(()=>{activeTextures--;pumpTextures()});
   pumpTextures();
  },0);
 };
 const queueTexture=(priority,run)=>new Promise((resolve,reject)=>{textureJobs.push({priority,run,resolve,reject});pumpTextures()});
 // PERF P0b: external (URL) model textures are shared renderer-wide by URL
 // and wrap mode; view3d.sharedTextures=false restores per-model uploads.
 const sharedTextureCache=createSharedTextureCache3d({remove:texture=>gl.deleteTexture(texture)});
 let textureUploads=0;
 const uploadTexture=(descriptor,image)=>{
  const texture=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  const pot=value=>(value&(value-1))===0,repeat=pot(image.width)&&pot(image.height);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?descriptor.wrapS:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeat?descriptor.wrapT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  textureUploads++;return texture;
 };
 const makeBuffer=(data,dynamic=false)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return {buffer:b,count:data.length/6}};
 // Native polygon models (native-models-3d.js), built once per shape, variant and body colour.
 const nativeMeshes=new Map(),NATIVE_MESH_LIMIT=256;let nativeFrame=0;
 const uploadNative=data=>{const mesh=makeBuffer(data.vertices);mesh.colorBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);gl.bufferData(gl.ARRAY_BUFFER,data.colors,gl.STATIC_DRAW);return mesh};
 const nativeMesh=(shape,assetId,color)=>{
  const key=shape+'|'+assetId+'|'+color.slice(0,3).map(v=>Math.round(v*255)).join(',');let mesh=nativeMeshes.get(key);
  if(mesh===undefined){const data=buildNativeModel(shape,assetId,[color[0],color[1],color[2],1]);mesh=data?uploadNative(data):null;
   // Evict the oldest mesh that the current frame does not use: draws are queued and run after the entity
   // loop, so a mesh used this frame must live until the frame ends (the cache may exceed its limit meanwhile).
   if(nativeMeshes.size>=NATIVE_MESH_LIMIT)for(const [oldKey,old] of nativeMeshes){if(old&&old.frame===nativeFrame)continue;if(old){gl.deleteBuffer(old.buffer);gl.deleteBuffer(old.colorBuffer)}nativeMeshes.delete(oldKey);break}
   nativeMeshes.set(key,mesh)}
  else if(mesh){nativeMeshes.delete(key);nativeMeshes.set(key,mesh)}
  if(mesh)mesh.frame=nativeFrame;
  return mesh;
 };
 const rotors=new Map(),nativeRotor=(blades,phase)=>{const key=blades+'|'+phase;if(!rotors.has(key))rotors.set(key,uploadNative(packRotor(blades,phase*Math.PI/4/(blades/2))));return rotors.get(key)};
 // Text Mesh: one textured quad per distinct text, freed when no object uses it any more.
 const textMeshes=new Map();let textMeshFrame=0;
 const textMeshFor=style=>{
  const key=textMeshKey(style);let entry=textMeshes.get(key);
  if(!entry){
   try{
    const raster=rasterizeTextMesh(style),quad=textMeshQuad(style.anchor),mesh=makeBuffer(quad.vertices),texture=gl.createTexture(),uvBuffer=gl.createBuffer();
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,raster.canvas);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.bindBuffer(gl.ARRAY_BUFFER,uvBuffer);gl.bufferData(gl.ARRAY_BUFFER,quad.uvs,gl.STATIC_DRAW);
    entry={mesh:{...mesh,texture,uvBuffer,alphaMode:'BLEND',unlit:true},widthEm:raster.widthEm,heightEm:raster.heightEm};
   }catch(/** @type {any} */error){console.warn('[WarLike Text Mesh]',error);entry={mesh:null}}
   textMeshes.set(key,entry);
  }
  entry.frame=textMeshFrame;return entry;
 };
 // Game UI in the scene: one texture per canvas (World Space, and Screen Space - Camera), on a shared quad.
 const uiTextures=new Map();let uiQuad=null;
 const uiQuadMesh=()=>{if(!uiQuad){const q=textMeshQuad('middleCenter'),m=makeBuffer(q.vertices),uvBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,uvBuffer);gl.bufferData(gl.ARRAY_BUFFER,q.uvs,gl.STATIC_DRAW);uiQuad={...m,uvBuffer}}return uiQuad};
 // Text Pro: the shaded canvas of the renderer as a texture, one quad per look and pivot, freed after 120 idle frames.
 const textProGl=new Map();
 const textProFor=(o,entry)=>{
  const w=Number.isFinite(Number(o.w))?Number(o.w):32,h=Number.isFinite(Number(o.h))?Number(o.h):32;
  let held=textProGl.get(entry);
  if(!held){
   const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,entry.canvas);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   held={texture,quads:new Map(),frame:0};textProGl.set(entry,held);
  }
  const [px,py]=textProPivot(entry,w,h),key=px.toFixed(4)+'|'+py.toFixed(4);let mesh=held.quads.get(key);
  if(!mesh){const quad=textProQuad(px,py),base=makeBuffer(quad.vertices),uvBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,uvBuffer);gl.bufferData(gl.ARRAY_BUFFER,quad.uvs,gl.STATIC_DRAW);mesh={...base,texture:held.texture,uvBuffer,alphaMode:'BLEND',unlit:true};held.quads.set(key,mesh);while(held.quads.size>8){const [first,old]=held.quads.entries().next().value;gl.deleteBuffer(old.uvBuffer);gl.deleteBuffer(old.buffer);held.quads.delete(first)}}
  held.frame=textMeshFrame;return mesh;
 };
 const sweepTextPro=()=>{for(const [entry,held] of textProGl)if(textMeshFrame-held.frame>120){gl.deleteTexture(held.texture);for(const m of held.quads.values()){gl.deleteBuffer(m.uvBuffer);gl.deleteBuffer(m.buffer)}textProGl.delete(entry)}};
 const sweepTextMeshes=()=>{textMeshFrame++;for(const [key,entry] of textMeshes)if(textMeshFrame-entry.frame>120){if(entry.mesh){gl.deleteTexture(entry.mesh.texture);gl.deleteBuffer(entry.mesh.uvBuffer);gl.deleteBuffer(entry.mesh.buffer)}textMeshes.delete(key)}};
 const cubes=makeBuffer(cubeVerts()),sphere=makeBuffer(curvedVerts('sphere')),cylinder=makeBuffer(curvedVerts('cylinder')),cone=makeBuffer(curvedVerts('cone')),capsule=makeBuffer(capsuleVerts()),quad=makeBuffer(quadVerts()),grid=makeBuffer(gridVerts()),outline=makeBuffer(boundsLines());
 const waterMesh=makeBuffer(new Float32Array(0),true);
 // One indexed submission per material and pass, including disjoint visible tiles.
 const drawTiles=(entry,offset,visible)=>{
  const ranges=[];
  terrainDrawRanges3d(entry.tiles,offset,visible,(first,count)=>ranges.push(first,count));
  if(!ranges.length)return;
  const large=entry.mesh.count>65535;
  if(ranges.length===2||(large&&!uint32Indices)){
   for(let i=0;i<ranges.length;i+=2){
    profileDraw(ranges[i+1],'triangles');gl.drawArrays(gl.TRIANGLES,ranges[i],ranges[i+1]);
   }
   return;
  }
  const streams=entry.streams??=new Map();
  let stream=streams.get(currentPass);
  if(!stream){
   const indices=large?new Uint32Array(entry.mesh.count):new Uint16Array(entry.mesh.count);
   stream={buffer:gl.createBuffer(),indices};streams.set(currentPass,stream);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,stream.buffer);
  if(updateTileIndices3d(stream,ranges))gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,stream.indices.subarray(0,stream.count),gl.DYNAMIC_DRAW);
  profileDraw(stream.count,'triangles');gl.drawElements(gl.TRIANGLES,stream.count,large?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0);
 };
 const releaseTileStreams=entry=>{for(const stream of entry?.streams?.values()||[])gl.deleteBuffer(stream.buffer)};
 const staticLodChoices=new WeakMap();
 const terrainMeshes=new Map(),roadBatches=new Map(),lodPairs=new WeakMap();
 // Bounded renderer-local pose buffers: one upload per distinct vertex array per
 // render frame, shared by shadow, colour and camera preview passes. The old
 // shared GLB upload path remains available when the pool is full.
 const posePlans=new WeakMap(),packedPoses=new WeakMap(),catalogPoses=new WeakMap(),packedMeshTemplates=new WeakMap();
 // One streaming fallback for packed geometry when the pose pool is full.
 let packedOverflow=null;
 const POSE_UPLOAD_BUDGET=32*1024*1024;
 const poseUploadPool=new Map();let poseUploadBytes=0,poseUploadFrame=0;
 // Resting poses of the Scene view, kept between images (one per model and clip); dropped with the model.
 const restPoses=new WeakMap(),restCompactPoses=new WeakMap(),immutableRestParts=new WeakSet(),heldRestPoses=createHeldRestPoseCache3d();
 const restingPose=(geometry,sample,build)=>{
  let clips=restPoses.get(geometry);if(!clips)restPoses.set(geometry,clips=new Map());
  const kept=clips.get(sample.clip);if(kept&&kept.time===sample.time&&kept.loop===sample.loop)return kept.shared;
  const shared=build();if(clips.size>=16)clips.clear();clips.set(sample.clip,{time:sample.time,loop:sample.loop,shared});return shared;
 };
 const beginPoseUploads=()=>{
  poseUploadFrame++;
  for(const [size,slots] of poseUploadPool){
   for(let i=slots.length-1;i>=0;i--)if(poseUploadFrame-slots[i].frame>120){
    gl.deleteBuffer(slots[i].buffer);slots.splice(i,1);poseUploadBytes-=size;
   }
   if(!slots.length)poseUploadPool.delete(size);
  }
  const uploaded=new WeakMap();
  return (mesh,vertices)=>{
   if(!vertices)return mesh.buffer;
   let buffer=uploaded.get(vertices);
   if(buffer)return buffer;
   const size=vertices.byteLength;
   const immutable=immutableRestParts.has(vertices);
   let slots=poseUploadPool.get(size),slot=(immutable?slots?.find(s=>s.frame!==poseUploadFrame&&s.restVertices===vertices):null)||slots?.find(s=>s.frame!==poseUploadFrame);
   if(!slot&&size>0&&poseUploadBytes+size<=POSE_UPLOAD_BUDGET){
    buffer=gl.createBuffer();
    if(buffer){
     gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,size,gl.DYNAMIC_DRAW);
     slot={buffer,frame:0,restVertices:null};if(!slots){slots=[];poseUploadPool.set(size,slots)}slots.push(slot);poseUploadBytes+=size;
    }
   }
   if(slot){
    slot.frame=poseUploadFrame;buffer=slot.buffer;
    if(!immutable||slot.restVertices!==vertices){
     gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);
    }
    slot.restVertices=immutable?vertices:null;
    uploaded.set(vertices,buffer);return buffer;
   }
   // Overflow: the shared buffer can contain another object's pose, so always
   // restore the captured vertices immediately before drawing.
   if(mesh.packed){
    packedOverflow??=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,packedOverflow);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
    return packedOverflow;
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);
   return mesh.buffer;
  };
 };
 const realGlbBuffers=vp.realGlbBuffers=new Map();let modelBuffersReclaimed=0;const animationStates=new WeakMap(),sharedPoseParts=new WeakSet();/** Posed parts of each object this frame, borrowed by its FP.02 ghosts. */const ghostPoses=new WeakMap();const animatedHitVertices=vp.animatedHitVertices=new WeakMap();const animationModels=new WeakMap();const animatedLodChoices=new WeakMap();const animatedLodBuffers=new WeakMap();const catalogLodChoices=new WeakMap();
 view3d.modelDiagnostics=()=>[...realGlbBuffers].map(([id,value])=>({id,status:value.textureStatus==='streaming'?'loading':value.status,geometryReady:value.status==='ready',textureStatus:value.textureStatus||null,texturesLoaded:value.texturesLoaded||0,texturesTotal:value.texturesTotal||0,triangles:value.triangles||0,warnings:value.materialWarnings||[],message:value.message||null,maps:value.parts?.map(p=>Object.keys(p.mesh.materialMaps||{}))||[]}));
 // Model allocations are driver-independent requested bytes, not a VRAM reading.
 // textureBytes counts unique GPU bytes: per-model embedded/unshared
 // textures plus each shared URL texture once, however many models use it.
 // textureUploads is the cumulative model-texture upload count and
 // sharedTextures the URL textures currently held by more than one model.
 view3d.modelGpuStats=()=>{let geometryBytes=0,textureBytes=0,staticBytesSaved=0,indexedParts=0,ready=0;
  for(const value of realGlbBuffers.values()){geometryBytes+=value.geometryBytes||0;textureBytes+=value.textureBytes||0;staticBytesSaved+=value.staticBytesSaved||0;indexedParts+=value.indexedParts||0;if(value.status==='ready')ready++}
  const shared=sharedTextureCache.stats();textureBytes+=shared.bytes;
  return {models:realGlbBuffers.size,ready,geometryBytes,textureBytes,textureUploads,sharedTextures:shared.shared,staticBytesSaved,indexedParts,reclaimed:modelBuffersReclaimed,poseUploadBytes};
 };
 // Free each owned texture exactly once, including assets removed
 // mid-stream. Shared URL textures are only released: the cache deletes
 // them when the last model holding a lease goes away.
 const disposeModel=entry=>{
  if(!entry||entry.disposed)return;entry.disposed=true;
  if(entry.palette?.mesh)gl.deleteBuffer(entry.palette.mesh.colorBuffer);
  for(const {mesh} of entry.parts||[])
   for(const b of [mesh.buffer,mesh.indexBuffer,mesh.colorBuffer,mesh.uvBuffer,...(mesh.materialUVBuffers||[])])if(b)gl.deleteBuffer(b);
  for(const texture of entry.uploadedTextures||[])gl.deleteTexture(texture);
  entry.uploadedTextures?.clear();
  for(const lease of entry.textureLeases||[])sharedTextureCache.release(lease);
  if(entry.textureLeases)entry.textureLeases.length=0;
 };
 onModelForgotten(id=>{const entry=realGlbBuffers.get(id);realGlbBuffers.delete(id);disposeModel(entry)});
 const ensureModel=vp.ensureModel=id=>{
  const existing=realGlbBuffers.get(id);if(existing){existing.lastUsedFrame=nativeFrame;return}
  const entry={lastUsedFrame:nativeFrame,geometryBytes:0,textureBytes:0,staticBytesSaved:0,indexedParts:0,status:'loading',textureStatus:'waiting',parts:[],geometry:null,normalizedSize:null,triangles:0,materialWarnings:[],texturesLoaded:0,texturesTotal:0,uploadedTextures:new Set(),textureLeases:[]};
  realGlbBuffers.set(id,entry);
  const alive=()=>realGlbBuffers.get(id)===entry&&!gl.isContextLost();
  getModelGeometry(id).then(async data=>{
   if(!alive())return;
   const textureWarnings=entry.materialWarnings;textureWarnings.push(...(data.materialWarnings||[]));
   if(!gl.getExtension('OES_standard_derivatives')&&data.parts.some(part=>part.materialMaps?.normal))textureWarnings.push('Normal maps indisponibles : extension WebGL OES_standard_derivatives absente.');
   const jobs=[];
   for(const part of data.parts){
    const indexed=data.rig?indexedAnimatedCorners3d(part):view3d.staticIndexing!==false?indexedStaticCorners3d(part,{uint32:uint32Indices}):null;
    const compact=(values,stride)=>{const stream=indexed?compactAnimatedStream3d(values,indexed.corners,stride):values;entry.geometryBytes+=stream.byteLength;return stream};
    const mesh=makeBuffer(compact(part.vertices,6),!!data.rig);
    if(indexed&&!data.rig)entry.staticBytesSaved+=indexed.expandedBytes-indexed.indexedBytes;
    if(indexed){
     mesh.indexBuffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indexed.indices,gl.STATIC_DRAW);
     mesh.indexCount=indexed.indices.length;mesh.indexType=indexed.indices instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;if(data.rig)mesh.indexCorners=indexed.corners;entry.geometryBytes+=indexed.indices.byteLength;entry.indexedParts++;
    }
    mesh.materialMaps={};
    entry.parts.push({mesh,color:part.color,roughness:part.roughness,metallic:part.metallic,exportDefaultMetal:part.exportDefaultMetal===true});
    const maps={base:part.texture?{texture:part.texture,texcoords:part.texcoords}:null,...part.materialMaps};
    if(maps.base){const uvBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,uvBuffer);gl.bufferData(gl.ARRAY_BUFFER,compact(maps.base.texcoords,2),gl.STATIC_DRAW);mesh.uvBuffer=uvBuffer}
    mesh.materialUVBuffers=[['metallicRoughness','normal'],['occlusion','emissive']].map(keys=>{
     if(!keys.some(key=>maps[key]))return null;
     const values=new Float32Array(part.vertices.length/6*4);
     for(let i=0;i<part.vertices.length/6;i++)for(let j=0;j<2;j++){
      const uv=part.materialMaps?.[keys[j]]?.texcoords;values[i*4+j*2]=uv?.[i*2]||0;values[i*4+j*2+1]=uv?.[i*2+1]||0;
     }
     const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,compact(values,4),gl.STATIC_DRAW);return buffer;
    });
    mesh.normalScale=part.normalScale??1;mesh.occlusionStrength=part.occlusionStrength??1;
    if(part.vertexColors){mesh.colorBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);gl.bufferData(gl.ARRAY_BUFFER,compact(part.vertexColors,4),gl.STATIC_DRAW);}
    Object.assign(mesh,{alphaMode:part.alphaMode,alphaCutoff:part.alphaCutoff,unlit:part.unlit,emissive:part.emissive,doubleSided:part.doubleSided===true,windingFlipped:part.windingFlipped===true});
    for(const [key,map] of Object.entries(maps))if(map)jobs.push({mesh,key,descriptor:map.texture});
   }
   Object.assign(entry,{status:'ready',geometry:data,normalizedSize:data.normalizedSize,triangles:data.triangleCount,textureStatus:'streaming',texturesTotal:jobs.length});
   invalidateEditorView();
   // The mesh is already drawable with its material factors. UV buffers are
   // ready before any texture becomes visible. Uploads are shared within
   // this model, and external (URL) textures across every model through the
   // renderer cache (PERF P0b) unless view3d.sharedTextures=false. One lease
   // per distinct URL per model, taken before any await; disposeModel
   // releases it. The shared load deliberately ignores this model's
   // liveness: another model may be waiting on the same texture, and the
   // cache deletes it on arrival if every lease was released meanwhile.
   const shared=new Map();
   const textureFor=(descriptor,priority)=>{
    const share=!!descriptor.url&&view3d.sharedTextures!==false;
    const localKey=share?sharedTextureCache.keyFor(descriptor):descriptor;
    if(!shared.has(localKey)){
     if(share){
      const lease=sharedTextureCache.acquire(descriptor,()=>queueTexture(priority,async()=>{
       const image=await getTextureImage(descriptor);
       // Yield to the renderer before expensive texImage2D work.
       await new Promise(resolve=>setTimeout(resolve,0));
       return {texture:uploadTexture(descriptor,image),bytes:image.width*image.height*4};
      }));
      entry.textureLeases.push(lease);
      shared.set(localKey,lease.promise);
     }else shared.set(localKey,queueTexture(priority,async()=>{
      if(!alive())return null;
      const image=await getTextureImage(descriptor);
      if(!alive())return null;
      // Yield to the renderer before expensive texImage2D work.
      await new Promise(resolve=>setTimeout(resolve,0));
      if(!alive())return null;
      const texture=uploadTexture(descriptor,image);entry.uploadedTextures.add(texture);entry.textureBytes+=image.width*image.height*4;return texture;
     }));
    }
    return shared.get(localKey);
   };
   jobs.sort((a,b)=>Number(a.key!=='base')-Number(b.key!=='base'));
   await Promise.all(jobs.map(async({mesh,key,descriptor})=>{
    try{
     const texture=await textureFor(descriptor,key==='base'?0:1);
     if(!alive()||!texture)return;
     if(key==='base')mesh.texture=texture;else mesh.materialMaps[key]=texture;
     entry.texturesLoaded++;invalidateEditorView();
    }catch(/** @type {any} */error){if(alive())textureWarnings.push('Texture '+key+' : '+String(error?.message||error))}
   }));
   if(!alive())return;
   entry.textureStatus=entry.texturesLoaded===entry.texturesTotal?'complete':'partial';
   if(textureWarnings.length){
    console.warn('[WarLike GLB] Matériaux incomplets :',id,textureWarnings.join(' ; '));
    const status=/** @type {HTMLElement|null} */(document.querySelector('#view3dStatus'));
    if(status&&workspace.mode==='3d'){status.textContent='GLB : textures manquantes — '+id;status.title=textureWarnings.join('\n')}
   }
  }).catch(error=>{
   if(!alive())return;
   disposeModel(entry);invalidateEditorView();
   const message=String(error.message||error);
   realGlbBuffers.set(id,{status:'error',message,lastUsedFrame:nativeFrame});
   console.warn('[WarLike GLB]',id,error);
   const status=/** @type {HTMLElement|null} */(document.querySelector('#view3dStatus'));
   if(status&&workspace.mode==='3d'){status.textContent='GLB indisponible : '+id+' — '+message;status.title=message}
  });
 };

 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 // glTF models may include material surfaces wound in either orientation. Keep them visible in the editor.
 gl.disable(gl.CULL_FACE);
 const bind=(mesh,vertexBuffer=mesh.buffer,depthOnly=false)=>{
  if(depthOnly){
   gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);gl.vertexAttribPointer(aPos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(aPos);
   // Disabled attributes prevent stale, shorter buffers from invalidating
   // indexed or instanced draws. The normal/PBR UVs are unused in depth.
   gl.disableVertexAttribArray(aNormal);
   for(const attribute of materialUVAttributes)if(attribute>=0)gl.disableVertexAttribArray(attribute);
   const cutoff=mesh.alphaMode==='OPAQUE'?-1:mesh.alphaMode==='MASK'?mesh.alphaCutoff:.01;
   const alphaTest=cutoff>=0;
   gl.uniform1f(alphaCutoff,cutoff);
   if(alphaTest&&mesh.colorBuffer){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);gl.vertexAttribPointer(aVertexColor,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(aVertexColor)}
   else{gl.disableVertexAttribArray(aVertexColor);gl.vertexAttrib4f(aVertexColor,1,1,1,1)}
   gl.uniform1i(useTexture,alphaTest&&mesh.texture?1:0);
   if(alphaTest&&mesh.texture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mesh.texture);gl.uniform1i(textureUniform,0);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.uvBuffer);gl.vertexAttribPointer(aTexcoord,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(aTexcoord)}
   else{gl.disableVertexAttribArray(aTexcoord);gl.vertexAttrib2f(aTexcoord,0,0)}
   // Preserve the established depth/blend behaviour for all alpha modes.
   gl.depthMask(mesh.alphaMode!=='BLEND');
   if(mesh.alphaMode==='BLEND'){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}else gl.disable(gl.BLEND);
   return;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);gl.vertexAttribPointer(aPos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(aNormal,3,gl.FLOAT,false,24,12);gl.enableVertexAttribArray(aPos);gl.enableVertexAttribArray(aNormal);
  gl.uniform1i(unlitUniform,mesh.unlit?1:0);gl.uniform1i(rawColorUniform,mesh.rawColor?1:0);gl.uniform3fv(emissiveUniform,mesh.emissive||[0,0,0]);
  if(mesh.colorBuffer){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);gl.vertexAttribPointer(aVertexColor,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(aVertexColor)}else{gl.disableVertexAttribArray(aVertexColor);gl.vertexAttrib4f(aVertexColor,1,1,1,1)}
  gl.uniform1f(normalScaleUniform,mesh.normalScale??1);gl.uniform1f(occlusionStrengthUniform,mesh.occlusionStrength??1);
  for(const slot of mapSlots){
   const texture=mesh.materialMaps?.[slot.key];gl.uniform1i(slot.enabled,texture?1:0);gl.uniform1i(slot.sampler,slot.unit);
   gl.activeTexture(gl.TEXTURE0+slot.unit);gl.bindTexture(gl.TEXTURE_2D,texture||null);
  }
  for(let i=0;i<materialUVAttributes.length;i++){
   const attribute=materialUVAttributes[i];if(attribute<0)continue;
   if(mesh.materialUVBuffers?.[i]){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.materialUVBuffers[i]);gl.vertexAttribPointer(attribute,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attribute)}
   else{gl.disableVertexAttribArray(attribute);gl.vertexAttrib4f(attribute,0,0,0,0)}
  }
  gl.uniform1i(useTexture,mesh.texture?1:0);gl.uniform1f(alphaCutoff,mesh.alphaMode==='OPAQUE'?-1:mesh.alphaMode==='MASK'?mesh.alphaCutoff:.01);
  if(mesh.texture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mesh.texture);gl.uniform1i(textureUniform,0);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.uvBuffer);gl.vertexAttribPointer(aTexcoord,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(aTexcoord)}
  else{gl.disableVertexAttribArray(aTexcoord);gl.vertexAttrib2f(aTexcoord,0,0)}
  gl.depthMask(mesh.alphaMode!=='BLEND');
  if(mesh.alphaMode==='BLEND'){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}else gl.disable(gl.BLEND);
 };
 const model=(pos,scale,color,angle=0,object=null)=>{gl.uniform1i(viewModelUniform,0);let correction=null;try{if(object)correction=affineCorrection3d(object)}catch(/** @type {any} */error){if(!object._affineWarning){console.warn('[WarLike] Affine 3D '+object.name,error);object._affineWarning=true}}gl.uniform1i(useAffineUniform,correction?1:0);if(correction){gl.uniformMatrix4fv(affineMatrixUniform,false,new Float32Array(correction));gl.uniformMatrix3fv(affineNormalUniform,false,new Float32Array(normalMatrix3d(correction)))}const q=object?rotationQuaternion3d(object):{x:0,y:-Math.sin(angle/2),z:0,w:Math.cos(angle/2)};gl.uniform3fv(u.pos,pos);gl.uniform3fv(u.scale,scale);gl.uniform4fv(u.rotation,[q.x,q.y,q.z,q.w]);gl.uniform4fv(u.color,color)};
 view3d.enabled=workspace.mode==='3d';
 installContextRecovery(canvas,{build:!!globalThis.__WARLIKE_BUILD__,onLost(){view3d.contextLost=true;document.dispatchEvent(new Event('warlike:webgl-context-lost'))}});
 const dynamicResolution=vp.dynamicResolution=createDynamicResolution();
 const frameGovernor=vp.frameGovernor=createFrameGovernor3d();let lastRenderNow=null,governorPolicy=frameGovernor.policy;
 const meshSortIds=new WeakMap();let nextMeshSortId=1;const meshSortKey=mesh=>{let id=meshSortIds.get(mesh);if(!id){id=nextMeshSortId++;meshSortIds.set(mesh,id)}return String(id).padStart(8,'0')};view3d.renderScale=1;view3d.dynamicResolutionStats=()=>dynamicResolution.stats();
 const resize=vp.resize=()=>{const {width:w,height:h}=viewportPixelSize(host.clientWidth,host.clientHeight,(window.devicePixelRatio||1)*(view3d.renderScale||1)*qualityRenderScale3d());if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h)};
 const fxRenderer=createFxRenderer3d(gl);view3d.fxStats=fxRenderer.stats;
 // Line / Trail Renderer ribbons and Lens Flares (Unity Effects).
 const effectRenderer=createEffectRenderer3d(gl);
 /** @type {any} */ let secondaryTarget=null;
 const releaseSecondaryTarget=()=>{if(secondaryTarget){gl.deleteFramebuffer(secondaryTarget.framebuffer);gl.deleteTexture(secondaryTarget.color);gl.deleteRenderbuffer(secondaryTarget.depth);secondaryTarget=null}clearCameraRenderTexture3d()};
 let captureFrame=null;document.addEventListener('warlike:capture-frame',event=>{captureFrame=/** @type {CustomEvent} */(event).detail?.resolve});
 const gpuProfiler=createGpuProfiler(gl);vp.previousTime=performance.now();
 // Frame render: HUD and WebGL drawing of one image.
 function renderFrame3d({now,dt,finishProfile}){
  if(view3d.frameGovernor===false){if(frameGovernor.step!==0){frameGovernor.reset();governorPolicy=frameGovernor.policy}}
  else if(lastRenderNow!==null)governorPolicy=frameGovernor.update(now-lastRenderNow,now);lastRenderNow=now;
  beginVisibilityFrame(now);
  nativeFrame++;
  // Reclaim stale resources after project changes/removals; keep everything
  // referenced by the active scene (even off-screen or disabled) and previews.
  if(nativeFrame%120===0)for(const id of unusedModelBuffers3d(realGlbBuffers,state.entities,nativeFrame)){
   const entry=realGlbBuffers.get(id);realGlbBuffers.delete(id);disposeModel(entry);modelBuffersReclaimed++;
  }
  const endRenderProfile=profileStart('render3d'),endGpuProfile=gpuProfiler.begin();vp.updateGizmos();vp.renderSceneCameraMarkers();
  // Keep the text node intact on steady frames. Replacing it invalidates layout
  // immediately before resize() reads the viewport dimensions.
  let statusText;
  if(state.playing&&sequenceRuntime.messages.length){const latest=sequenceRuntime.messages.at(-1);statusText='3D PLAY • '+latest.text}else if(state.playing){statusText='3D PLAY'+(implicitPlayerBehaviors()&&playableActor(state.entities)&&!activeSceneCamera(state.entities)?' • Souris : regarder':'')}else{statusText='SCÈNE 3D • Alt+gauche : orbite • Molette centrale : déplacer • Clic droit + ZQSD : naviguer • F : cadrer'}
  if(state.playing)statusText+=' · Physique : '+(vp.physicsSession?'Rapier'+(vp.physicsSession.skipped?.size?' · '+vp.physicsSession.skipped.size+' collider(s) incompatible(s)':''):gameProject.physics3d==='builtin'?'interne':rapierStatus().error?(typeof WebAssembly==='undefined'?'interne (WebAssembly désactivé par le navigateur · Edge : mode Sécurité renforcée)':'interne (Rapier indisponible)'):'chargement Rapier');
  // EXPORT.STATUS.01 — in an exported game this line is for players, not for the author: only a message the game itself
  // shows (« 3D PLAY • texte ») is kept, without the editor's prefix; the mode and physics-engine label is not shown.
  if(/** @type {any} */(globalThis).__WARLIKE_BUILD__===true){const latest=state.playing&&sequenceRuntime.messages.length?sequenceRuntime.messages.at(-1).text:'';statusText=latest;if(buttons.status.hidden!==!latest)buttons.status.hidden=!latest}
  if(buttons.status.textContent!==statusText)buttons.status.textContent=statusText;
  view3d.animatedWater=false;
  resize();const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  // Scene visibility and active hierarchy affect global render contributions too,
  // not just meshes. A Game view (including export) ignores the editor eye.
  const sceneVisibility=globalThis.__WARLIKE_BUILD__!==true&&editorViewActive();
  const hiddenInView=sceneVisibility?editorHiddenIds(state.entities):editorHiddenInactiveIds(state.entities);
  const effectEntities=effectEntitiesForView(state.entities,hiddenInView);
  // A terrain may cap the directional shadow atlas for large outdoor scenes.
  let sunSize=Math.max(512,Math.round(graphicsProfile3d().shadowSize*governorPolicy.shadowScale));
  for(const o of effectEntities)if(o.enabled!==false&&o.terrainHeightfield&&o.meshShadows?.enabled!==false&&[512,1024,2048].includes(o.meshShadows?.sunMapSize))
   sunSize=Math.min(sunSize,o.meshShadows.sunMapSize);
  if(sunSize!==requestedShadowSize){
   requestedShadowSize=sunSize;
   try{
    const next=createSunShadowMap3d(gl,{size:sunSize});
    shadowMap?.destroy();shadowMap=next;
   }catch{ /* Keep the last working framebuffer. */ }
  }
  // Sky and Weather components adjust the sun the scene already has (clouds dim it, lightning
  // lights everything up); Volume components and the weather decide the fog and the post-processing.
  // Without any of them, everything below is exactly what it was.
  // Weather › global temperature: the water of the scene freezes, thaws or steams with it (every frame, editor and game).
  // Shared with ice colliders. Only visual passes may use the editor visibility mask.
  view3d.globalTemperature=setGlobalWaterTemperature(environmentTemperature(state.entities,lighting.hour,{playing:state.playing}));
  const atmosphere=atmosphereFrame(effectEntities,sunAt(undefined,effectEntities,{sunSource:sunSourceId(gameProject.lighting)}),lighting.hour,{playing:state.playing,manualSun:effectEntities.some(o=>o?.lightType==='directional'&&o.lightDirectionMode==='transform'&&o.enabled!==false&&o.lightEnabled!==false)}),solar=atmosphere.solar;
  const viewCamera=vp.camera();view3d.lastCamera=viewCamera;const volumeFrame=resolveVolumes(effectEntities,viewCamera.eye,{sceneFog:renderSettingsFog(gameProject.lighting),post:graphicsProfile3d().post,weatherFog:atmosphere.fog});volumeFrame.post=levelPost3d(volumeFrame.post);if(!governorPolicy.bloom&&volumeFrame.post)volumeFrame.post={...volumeFrame.post,bloom:false,bloomIntensity:0};const fogFrame=fogForView(underwaterFog(volumeFrame.fog,viewCamera),sceneVisibility,toolsState.sceneFog3d),sceneFog=fogFrame.fog;const waterRipples=updateWaterRipples(now/1000);view3d.waterRipples=waterRipples.length;view3d.volumes=volumeFrame.count;
  // The share of the sky taken by the fog; with a Sky component the sky pass does it per pixel.
  const skyHaze=sceneFog.blend*sceneFog.sky,clearSolar=skyHaze>0&&!atmosphere.sky?{...solar,sky:solar.sky.map((v,i)=>v+(sceneFog.color[i]-v)*skyHaze)}:solar;
  // Unity camera output: Viewport Rect, Clear Flags, Background, Depth order.
  // The Scene view during Play draws from the editor camera only (no game camera stack, viewport rects).
  const cameraStack=state.playing&&!scenePlayView()?renderingCameras3d(state.entities):[];
  const secondaryCamera=state.playing&&!scenePlayView()?cameraRenderTextureSource3d(state.entities):null;
  if(!secondaryCamera||secondaryTarget&&secondaryTarget.camera!==secondaryCamera)releaseSecondaryTarget();
  const secondarySettings=cameraRenderTextureSettings3d(secondaryCamera);
  const secondaryDue=!!secondarySettings&&(!secondaryTarget||secondaryTarget.width!==secondarySettings.width||secondaryTarget.height!==secondarySettings.height||now-secondaryTarget.at>=1000/secondarySettings.fps);
  const liveOutput=cameraStack.find(c=>c.live)||null;
  const mainRect=liveOutput?viewportPixels3d(liveOutput.rect,canvas.width,canvas.height):{x:0,y:0,width:canvas.width,height:canvas.height};
  gl.disable(gl.SCISSOR_TEST);gl.depthMask(true);
  if(liveOutput&&!isFullViewport3d(liveOutput.rect)){gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
  clearCameraAreaWith(gl,liveOutput,mainRect,mainRect,clearSolar,true);
  // « Classique » (and software rendering, which resolves to it) keeps the historical flat Scene background.
  if(!atmosphere.sky&&!liveOutput&&(!state.playing||scenePlayView())&&viewCamera.projection!=='orthographic'&&graphicsProfile3d().sceneBackdrop)skyPass?.draw(editorBackdropSky(clearSolar.sky),viewCamera,mainRect.width/Math.max(1,mainRect.height));
  if(atmosphere.sky&&(liveOutput?.clearFlags||'skybox')==='skybox'&&viewCamera.projection!=='orthographic')skyPass?.draw(atmosphere.sky,viewCamera,mainRect.width/Math.max(1,mainRect.height),{color:sceneFog.color,amount:skyHaze,top:sceneFog.falloff>0?.9:.25},atmosphere.effects?.clouds||null,cloudDrift3d(atmosphere.effects?.clouds,now/1000));
  if(!liveOutput||isFullViewport3d(liveOutput.rect))gl.disable(gl.SCISSOR_TEST);
  if(implicitPlayerBehaviors()&&state.playing&&!scenePlayView()&&!activeSceneCamera(state.entities)&&!vp.isFps()&&playableActor(state.entities)){const actor=playableActor(state.entities),rig=cameraRigFor(actor),desired=sceneCamera3d(view3d.target,view3d.yaw,view3d.pitch,view3d.radius);vp.boomDistance=rig.collision?resolveCameraBoom(view3d.target,desired.eye,state.entities.filter(o=>o!==actor&&solidBody3d(o)).map(cameraObstacleForEntity),{previousDistance:vp.boomDistance,dt:vp.cameraFrame}).distance:view3d.radius}
  shadowDrawing=false;gl.useProgram(program);gl.uniform1i(u.shadowPass,0);gl.uniform1i(u.shadowEnabled,0);let cam=vp.camera();view3d.lastCamera=cam;vp.drawnPose=state.playing?(scenePlayView()?vp.drawnPose:cam):null;
  // The last game camera and the last editor camera are kept apart, with their viewports (CSS pixels): gameplay
  // rays (Camera.ScreenPointToRay, pointer events) use the game one only, never the editor camera.
  view3d.lastViewport={width:canvas.clientWidth||mainRect.width,height:canvas.clientHeight||mainRect.height};
  if(state.playing&&!scenePlayView()){view3d.lastGameCamera=cam;view3d.lastGameViewport=view3d.lastViewport}else{view3d.lastSceneCamera=cam;view3d.lastSceneViewport=view3d.lastViewport}
view3d.lastViewport={width:w,height:h};
  gl.uniform3fv(u.flashPos,cam.eye);gl.uniform3fv(u.flashDir,cam.forward);
  gl.uniform1f(u.flashPower,0);
  // The water and material shaders use the same camera for each viewport.
  const bindCamera=(pose,aspect)=>{
   const {eye,forward,right,up}=pose;
   gl.uniform3fv(u.eye,eye);gl.uniform3fv(u.forward,forward);gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);
   gl.uniform1f(u.aspect,aspect);
   return {eye,forward,right,up,aspect,...setProjectionUniforms(gl,u,pose)};
  };
  let passCamera=bindCamera(cam,mainRect.width/Math.max(1,mainRect.height));
  gl.uniform3fv(u.sunDir,solar.direction);gl.uniform3fv(u.sunColor,solar.color);
  gl.uniform1f(u.exposure,renderQuality.exposure3d);gl.uniform1f(u.fogDensity,fogFrame.legacyDensity);
  // Sky › haze, rays and clouds (legacy haze and none of the others without a Sky that asks for them).
  {const fx=atmosphere.effects||skyEffects([]),hz=fx.haze,cl=fx.clouds,drift=cloudDrift3d(cl,now/1000);view3d.lastSkyEffects={rays:fx.rays,haze:hz,clouds:cl,drift};
   gl.uniform3fv(u.hazeColor,hz.color);gl.uniform1f(u.hazeDensity,fogFrame.hazeEnabled?hz.density:0);gl.uniform1f(u.hazeStart,hz.start);gl.uniform1f(u.hazeHeight,hz.height);
   gl.uniform4f(u.clouds,cl?cl.cover:0,cl?cl.scale:1,cl&&cl.shadows?1:0,0);gl.uniform2f(u.cloudDrift,drift[0],drift[1]);}
  gl.uniform1f(u.fogBlend,sceneFog.blend);if(sceneFog.blend>0){gl.uniform1i(u.fogMode,sceneFog.mode);gl.uniform3fv(u.fogColor,sceneFog.color);gl.uniform1f(u.fogVolumeDensity,sceneFog.density);gl.uniform1f(u.fogStart,sceneFog.start);gl.uniform1f(u.fogEnd,sceneFog.end);gl.uniform1f(u.fogBase,sceneFog.base);gl.uniform1f(u.fogFalloff,sceneFog.falloff);gl.uniform1f(u.fogSun,sceneFog.sun)}
  {const level=graphicsProfile3d();gl.uniform1i(u.toneMapping,level.toneMapping);gl.uniform1f(u.ambientNeutral,level.ambientNeutral||0);gl.uniform1f(u.ambientBoost,level.ambientBoost||1);gl.uniform1i(u.softShadows,level.softShadows&&governorPolicy.softShadows&&solar.shadows!=='hard'?1:0);}
  gl.uniform1f(u.sunIntensity,solar.intensity);gl.uniform1f(u.ambient,solar.ambient);
  if(environmentIbl){
   const signature=[...solar.direction,...solar.color,solar.intensity].map(v=>Math.round(v*12)/12).join(',');
   if(!importedHdr&&signature!==lastIblSignature){
    environmentIbl.update({sunDirection:solar.direction,sunColor:solar.color,sunIntensity:solar.intensity});
    lastIblSignature=signature;
   }
   gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_CUBE_MAP,environmentIbl.sharp);
   gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_CUBE_MAP,environmentIbl.diffuse);
   gl.uniform1i(u.environmentSharp,6);gl.uniform1i(u.environmentDiffuse,7);gl.uniform1f(u.environmentMaxLod,environmentIbl.maxLod);
   gl.uniform1i(u.environmentEnabled,1);
   gl.activeTexture(gl.TEXTURE0);
  }else gl.uniform1i(u.environmentEnabled,0);

  const probes=environmentProbeUniforms3d(effectEntities,{observer:cam.eye});
  gl.uniform1i(u.probeCount,probes.count);
  if(probes.count){gl.uniform3fv(u.probePositions,probes.positions);gl.uniform3fv(u.probeTints,probes.tints);gl.uniform1fv(u.probeRadius,probes.radius);gl.uniform1fv(u.probeStrength,probes.strength);}
  // Lighting window « Shadow Distance »: the sun's shadow volume follows it (65 m historically).
  const shadowDistance=Number(gameProject.lighting?.shadowDistance)||65,sunShadowOptions={focusDistance:16*shadowDistance/65,extent:38*shadowDistance/65,distance:Math.max(65,shadowDistance),far:Math.max(145,shadowDistance*2.3)};
  const lamps=visibleLights(effectEntities,cam.eye,8);
  const padded=(key,def)=>Array.from({length:8},(_,i)=>lamps[i]?.[key]??def).flat();
  gl.uniform1i(u.lightCount,lamps.length);
  gl.uniform3fv(u.lightPos,new Float32Array(padded('position',[0,0,0])));
  gl.uniform3fv(u.lightColor,new Float32Array(padded('color',[0,0,0])));
  gl.uniform3fv(u.lightDir,new Float32Array(padded('direction',[0,-1,0])));
  gl.uniform1fv(u.lightPower,new Float32Array(padded('intensity',0)));
  gl.uniform1fv(u.lightRange,new Float32Array(padded('range',1)));
  gl.uniform1fv(u.lightCone,new Float32Array(padded('cone',.7)));
  gl.uniform1fv(u.lightSpot,new Float32Array(lamps.map(l=>l.spot?1:0).concat(Array(8-lamps.length).fill(0))));
  gl.uniform1fv(u.lightInner,new Float32Array(padded('inner',-2)));
  // Shadowed Point / Spot lights of this frame (only with the 3D shadows quality option).
  const localTiles=localShadowAtlas&&shadows3dEnabled()&&governorPolicy.localShadows?planLocalShadows3d(lamps):lamps.map(()=>-1);
  gl.uniform4fv(u.lightShadow,new Float32Array(Array.from({length:8},(_,i)=>{const l=lamps[i],t=localTiles[i]??-1;return t<0?[-1,0,0,1]:[t,l.shadowStrength,l.shadows==='soft'?1:0,l.spot?localShadowViews3d(l,t)[0].factor:1]}).flat()));
  gl.uniform1i(u.localShadows,0);
  {const ambient=ambientColors3d(gameProject.lighting);gl.uniform3fv(u.ambientSky,ambient.sky.map(v=>v*ambient.intensity));gl.uniform3fv(u.ambientGround,ambient.ground.map(v=>v*ambient.intensity));gl.uniform1i(u.ambientCustom,ambient.custom?1:0);gl.uniform1f(u.ambientScale,ambient.intensity)}
  gl.uniform1f(u.sunShadowStrength,solar.shadows==='none'?0:solar.shadowStrength);
  gl.uniform1i(u.shadowPerspective,0);
  gl.disable(gl.CULL_FACE);
  if(editorViewActive()&&!globalThis.__WARLIKE_BUILD__&&view3d.showGrid!==false){bind(grid);model([0,-.02,0],[1,1,1],[.22,.34,.42,1]);profileDraw(grid.count,'lines');gl.drawArrays(gl.LINES,0,grid.count)}
  // Update attached child world matrices after gizmos, scripts and physics.
  if(state.entities.some(o=>o.parentId!==null&&o.parentId!==undefined||Array.isArray(o.worldMatrix3d)))try{hierarchySync3d.run(state.entities,{physicsOwnsDynamics:state.playing})}catch(/** @type {any} */error){if(!view3d._hierarchyWarned){console.warn('[WarLike] Hiérarchie 3D',error);view3d._hierarchyWarned=true}}
  // Scene view: inactive GameObjects, those hidden with the eye and all their children stay hidden even when selected.
  // Camera mode and actor are invariant for this synchronous visibility pass.
  const hiddenActor=vp.isFps()?playableActor(state.entities):null;
  const objects=state.entities.filter(o=>o!==hiddenActor&&!hiddenInView.has(o.id)&&(!state.playing||!((o.audioEnabled||o.lightType)&&!o.assetId)&&o.enabled!==false&&o.visible!==false&&o.sequenceEnabled!==false&&!o._hiddenInVehicle&&!o._hiddenInHouse&&!o._modeEliminated&&!o._fogHidden));
  if(objects.some(o=>o.socket3d?.targetId!==undefined)){
   const order=new Map(objects.map((o,i)=>[o.id,i]));
   const depth=o=>{let count=0,p=o.socket3d?.targetId,seen=new Set([o.id]);while(order.has(p)&&!seen.has(p)&&count<64){seen.add(p);count++;p=objects[order.get(p)].socket3d?.targetId}return count};
   objects.sort((a,b)=>depth(a)-depth(b)||order.get(a.id)-order.get(b.id));
  }
  if(!state.playing&&view3d.assetPlacementPreview)objects.push(view3d.assetPlacementPreview);
  // FP.02 ghosts: translucent stand-ins of real objects (not entities), drawn after their sources.
  objects.push(...ghostObjects(effectEntities,'3d'));
  editorServices.syncFootprintGizmos(state.entities,state.selected,'3d',editorViewActive());
  // Draw opaque surfaces first, then alpha surfaces across ALL entities.
  // Camera-space depth (not radial distance) keeps side-on surfaces ordered.
  /** @type {{draw:()=>void,object?:any,shadowOnly?:any,inShadow?:boolean,castShadow?:boolean,boundsSphere?:any,ghostShadow?:boolean,[key:string]:any}[]} */
  const opaqueDraws=[];
  const uploadPose=beginPoseUploads(),compactPoses=new WeakMap(),exactPoses=createExactPoseCache3d();
  const markSharedPose=vertices=>{if(typeof vertices==="function")return;for(const part of vertices||[])if(part)sharedPoseParts.add(part)};
  const sharedSimplePose=(owner,geometry,options)=>{
   if(hasSkeletalPreview(owner)||skeletalFrame(owner)?.clip||usesAdaptiveMotion(owner,options))return null;
   const sample=simpleSharedPoseSample3d(owner,options);if(!sample)return null;
   const build=()=>{const pose=sampleRigPose(geometry.rig,null,0,options);return {pose,vertices:state.playing&&owner.lodGroup?.animatedLevels?.length?deferredSharedPose3d(geometry,pose,deformGlbParts,sharedPoseParts):deformGlbParts(geometry,pose)}};
   // Outside Play a character stands still: its pose is computed once, not for every image of the Scene view.
   const shared=state.playing?exactPoses.get(geometry,sample.clip,sample.time,sample.loop,null,1,build):restingPose(geometry,sample,build);
   markSharedPose(shared.vertices);if(!state.playing)for(const part of shared.vertices||[])if(part)immutableRestParts.add(part);return shared;
  };
  const poseBufferFor=(mesh,vertices)=>{
   if(!vertices||!mesh.indexCorners)return uploadPose(mesh,vertices);
   const immutable=immutableRestParts.has(vertices),cache=immutable?restCompactPoses:compactPoses;
   let compact=cache.get(vertices);
   if(!compact){compact=compactAnimatedStream3d(vertices,mesh.indexCorners,6);cache.set(vertices,compact);if(immutable)immutableRestParts.add(compact)}
   return uploadPose(mesh,compact);
  };
  /** @type {any[]} */
  const transparentDraws=[];
  // Gaia scatter (vegetation and rocks): instances rebuilt only when the terrain, the
  // painted density or the roads and objects they avoid change; frozen while playing.
  // Gaia water: the mesh follows the river or lake data and the terrain revisions.
  // A render pass shares the same terrain dependencies across all water surfaces.
  // Lazy initialization avoids scanning the scene when no water is rendered.
  const waterTerrain=()=>waterTerrainSnapshot??=( ()=>{
   const tiles=state.entities.filter(t=>validTerrainHeightfield(t.terrainHeightfield)&&t.enabled!==false);
   return {tiles,signature:tiles.map(t=>t.id+':'+(t.terrainRevision3d||0)+':'+(Number(t.elevation3d)||0)).join(',')};
  })();
  /** @type {{tiles:any[],signature:string}|null} */
  let waterTerrainSnapshot=null;
  /** @type {string|null} */
  let scatterObstacles=null;
  const drawGaiaWater=o=>{
   const {tiles,signature:terrainKey}=waterTerrain();
   const data=o.gaiaRiver3d||o.gaiaLake3d,signature=JSON.stringify(data)+'|'+terrainKey;
   let cached=waterMeshes.get(o.id);
   if(!cached||cached.signature!==signature){
    if(cached?.mesh.buffer)waterPass.release(cached.mesh.buffer);
    let built={data:new Float32Array(0),count:0};
    try{built=validRiver(o.gaiaRiver3d)?riverMesh(o.gaiaRiver3d,tiles):lakeMesh(o.gaiaLake3d,tiles)}catch(/** @type {any} */error){if(!o._waterWarning){console.warn('[WarLike] Eau '+o.name+' :',error.message);o._waterWarning=true}}
    cached={signature,mesh:{buffer:built.count?waterPass.upload(built.data):null,count:built.count},info:built,center:[(Number(o.x)+(Number(o.w)||0)/2)/64,Number(o.elevation3d)||0,(Number(o.y)+(Number(o.depth3d??o.h)||0)/2)/64]};
    waterMeshes.set(o.id,cached);
   }
   if(!cached.mesh.count)return;
   const style=waterStyles[data.style]||waterStyles.clear,phase=waterPhase(waterTemperature(data));
   const look={shallow:style.shallow,deep:style.deep,foam:style.foam,flow:o.gaiaRiver3d?o.gaiaRiver3d.flow:0,depthScale:o.gaiaRiver3d?Math.max(.5,o.gaiaRiver3d.depth/1.4):1,ice:phase.frozen?1:phase.ice,steam:phase.steam};
   view3d.lastWaterStats={...(view3d.lastWaterStats||{}),[o.id]:{triangles:cached.mesh.count/3,falls:cached.info.falls||0,flooded:cached.info.flooded||0,frozen:phase.frozen,steam:phase.steam}};
   submit(cached.center,()=>{
    // Reading uniforms here forces the CPU to wait for the opaque pass.
    const camera=passCamera;
    // Liquid surfaces use the clock for flow, ripples and steam. Only submitted surfaces keep the view awake.
    if(!phase.frozen)view3d.animatedWater=true;
    waterPass.draw(cached.mesh,look,{camera,sunDir:solar.direction,sunColor:solar.color,sunIntensity:solar.intensity,ambient:solar.ambient,sky:solar.sky.map(v=>Math.pow(v,2.2)),exposure:renderQuality.exposure3d,fogDensity:fogFrame.legacyDensity,toneMapping:graphicsProfile3d().toneMapping,time:now/1000,ripples:waterRipples});
   },true,null);
  };
  const drawTerrainScatter=(o,terrainSignature)=>{
   let cached=scatterCache.get(o.id);
   const signature=state.playing&&cached?cached.signature:terrainSignature+'|'+(o.terrainScatter3d.revision||0)+'|'+(Number(o.elevation3d)||0)+'|'+(scatterObstacles??=scatterObstacleSignature(state.entities));
   if(!cached||cached.signature!==signature){
    for(const chunk of cached?.chunks||[])gl.deleteBuffer(chunk.buffer);
    const instances=scatterInstances(o,state.entities),chunks=[];
    for(const [kind,list] of Object.entries(instances.kinds))for(const chunk of list){
     const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,chunk.data,gl.STATIC_DRAW);
     // Scatter data contains world-space instance origins and scale.
     let low=Infinity,high=-Infinity,margin=0;
     for(let i=0;i<chunk.data.length;i+=instanceStride3d){
      low=Math.min(low,chunk.data[i+1]);high=Math.max(high,chunk.data[i+1]);
      margin=Math.max(margin,chunk.data[i+3],chunk.data[i+4],chunk.data[i+5]);
     }
     const sphere={center:[chunk.center[0],(low+high)/2,chunk.center[1]],radius:chunk.radius+(high-low)/2+margin*10};
     chunks.push({sphere,kind,center:chunk.center,radius:chunk.radius,count:chunk.count,buffer});
    }
    cached={signature,chunks,total:instances.total,limited:instances.limited};scatterCache.set(o.id,cached);
   }
   const reach=Math.max(.1,Number(view3d.vegetationDistance)||1),time=now/1000;let drawn=0;
   for(const chunk of cached.chunks){
    const kind=scatterKinds[chunk.kind],distance=Math.hypot(chunk.center[0]-cam.eye[0],chunk.center[1]-cam.eye[2])-chunk.radius;
    if(distance>kind.draw*reach)continue;
    if(cullActive&&o.meshShadows?.enabled!==false&&o.meshShadows?.offscreenCasters===false&&
       !sphereInFrustum3d(cam,cullAspect,chunk.sphere))continue;
    const mesh=scatterMeshBuffer(chunk.kind);drawn+=chunk.count;
    opaqueDraws.push({draw:()=>drawInstanceBuffer(mesh,chunk.buffer,chunk.count,chunk.kind==='rock'?.85:.75,kind.sway,time,chunk.kind!=='rock'),object:kind.shadows?null:{castShadows:false},shadowOnly:false,inShadow:kind.shadows,castShadow:!!kind.shadows,boundsSphere:{c:[chunk.center[0],0,chunk.center[1]],r:chunk.radius}});
   }
   view3d.lastScatterStats={total:cached.total,drawn,limited:cached.limited};
  };
  const posedBounds=new WeakMap();
  let catalogSwaps=0,packedSavings=0,animatedSwaps=0;
  const staticRoads=[];
  const submit=(position,draw,transparent=false,object=null,sortKey='')=>{
   if(transparent){
    if(shadowOnly)return;
    // Use the same affine correction as the vertex shader for parented meshes.
    let world=position;
    try{const m=object&&affineCorrection3d(object);if(m)world=[0,1,2].map(i=>m[i]*position[0]+m[i+4]*position[1]+m[i+8]*position[2]+m[i+12])}catch{}
    transparentDraws.push({depth:V.dot(V.sub(world,cam.eye),cam.forward),world,draw,object});
   }else{
    // One shadow predicate for both shadow passes: Mesh Renderer Cast
    // Shadows Off and helpers never cast, whatever the sun volume says.
    const castShadow=object?shadowCasting(object)!=='off'&&!((object.lightType||object.audioEnabled)&&!object.assetId&&!object.model3dId)&&!(object._ghost&&!object._ghost.castShadows):true;
    let boundsSphere=null;
    if(object&&object.id!==undefined&&!object.socket3d&&object.parentId==null&&!Array.isArray(object.worldMatrix3d)){
     try{const b=objectBounds3d(object);boundsSphere={c:[b.x,b.y,b.z],r:Math.hypot(b.w,b.h,b.d)/2*1.5+.5}}catch{}
    }
    opaqueDraws.push({draw,object,shadowOnly,inShadow,castShadow,boundsSphere,sortKey});
   }
  };
  // Frustum culling (Unity): objects outside the camera are not posed nor drawn.
  // Objects that can still cast a shadow into view are kept for the shadow pass only.
  // Off when several cameras reuse this draw list (camera stack, camera preview).
  const cullAspect=mainRect.width/Math.max(1,mainRect.height);
  const cullActive=view3d.frustumCulling!==false&&cameraStack.length<=1&&!secondaryDue&&(state.playing||!timelinePreview.cameraId&&!state.entities.some(e=>e.sceneCamera3d&&state.selected.includes(e.id)));
  // The sun's shadow volume is the same for every camera: an object outside it
  // is left out of the shadow pass even when frustum culling itself is off.
  const cullShadowFrame=view3d.frustumCulling!==false&&shadowMap&&shadows3dEnabled()&&solar.intensity>.035&&solar.shadows!=='none'?sunShadowFrame3d(cam,solar.direction,sunShadowOptions):null;
  // Shadowed Point / Spot lights: an object outside the camera but in their reach still casts into view.
  const localShadowSpheres=lamps.filter((l,i)=>localTiles[i]>=0).map(l=>({c:l.position,r:l.range}));
  const socketParents=cullActive?new Set(state.entities.map(e=>e.socket3d?.targetId).filter(id=>id!==undefined&&id!==null)):null;
  skinFrame3d++;
  const cullStats={active:cullActive,objects:objects.length,culled:0,shadowOnly:0,outsideShadow:0};
  let shadowOnly=false,inShadow=true,shadowsLive=false;
  const instanceBatches=createInstanceBatches3d(),instancingActive=instancingReady&&view3d.instancing!==false;
  // Unity Canvas « World Space » and « Screen Space - Camera »: the UI is a textured plane depth-tested against
  // the scene (objects in front of it hide it). The DOM overlay above stays transparent and takes the clicks.
  if(!shadowOnly){
   const live=new Set();
   const plane=(id,raster,center,scale,object)=>{
    live.add(id);let tex=uiTextures.get(id);if(!tex){tex={texture:gl.createTexture(),version:-1};uiTextures.set(id,tex)}
    submit(center,()=>{
     if(tex.version!==raster.version){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,raster.canvas);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);tex.version=raster.version}
     const quad=uiQuadMesh();bind({...quad,texture:tex.texture,alphaMode:'BLEND',unlit:true,rawColor:true});gl.uniform1f(alphaCutoff,.001);
     model(center,scale,[1,1,1,1],0,object);profileDraw(quad.count,'triangles');gl.drawArrays(gl.TRIANGLES,0,quad.count);gl.uniform1i(rawColorUniform,0);
    },true,null);
    transparentDraws[transparentDraws.length-1].uiPlane=true;
   };
   for(const {canvas,raster,size} of worldCanvasRasters(state.entities,{editor:sceneVisibility})){const k=Number(canvas.uiCanvas.worldScale)||.01;plane(canvas.id,raster,worldCanvasCenter3d(canvas),[-size[0]*k,size[1]*k,1],canvas)}
   if(cam.eye&&cam.forward&&cam.right&&cam.up){
    for(const {canvas,raster} of cameraCanvasRasters(state.entities,mainRect.width,mainRect.height,{editor:sceneVisibility})){
     const far=Number(cam.farClip)||300,d=Math.min(Math.max(.05,Number(canvas.uiCanvas.planeDistance)||100),far*.9),aspect=mainRect.width/Math.max(1,mainRect.height);
     const height=cam.projection==='orthographic'?2*Math.max(.01,Number(cam.orthographicSize)||5):2*d*Math.tan((cam.fieldOfView||60)*Math.PI/360);
     // The plane's rotation from the camera's axes (right, up, forward), in the renderer's Euler convention.
     const [r,up,f]=[cam.right,cam.up,cam.forward],tr=r[0]+up[1]+f[2];let q;
     if(tr>0){const t=Math.sqrt(tr+1)*2;q={w:t/4,x:(up[2]-f[1])/t,y:(f[0]-r[2])/t,z:(r[1]-up[0])/t}}
     else if(r[0]>up[1]&&r[0]>f[2]){const t=Math.sqrt(1+r[0]-up[1]-f[2])*2;q={w:(up[2]-f[1])/t,x:t/4,y:(up[0]+r[1])/t,z:(f[0]+r[2])/t}}
     else if(up[1]>f[2]){const t=Math.sqrt(1+up[1]-r[0]-f[2])*2;q={w:(f[0]-r[2])/t,x:(up[0]+r[1])/t,y:t/4,z:(f[1]+up[2])/t}}
     else{const t=Math.sqrt(1+f[2]-r[0]-up[1])*2;q={w:(r[1]-up[0])/t,x:(f[0]+r[2])/t,y:(f[1]+up[2])/t,z:t/4}}
     plane(canvas.id,raster,V.add(cam.eye,V.mul(cam.forward,d)),[height*aspect,height,1],quaternionEuler3d(q));
    }
   }
   for(const [id,tex] of uiTextures)if(!live.has(id)){gl.deleteTexture(tex.texture);uiTextures.delete(id)}
  }
  bind(cubes);
  // ISO.10 (3D): objects between the followed object and an isometric / strategy camera, see-through in Play.
  const occlusionFade=state.playing&&!scenePlayView()?occlusionFades3d(state.entities,cam,objectBounds3d):null;view3d.lastOcclusionFades=occlusionFade?[...occlusionFade.keys()]:[];
  // Socket ownership is stable during this synchronous render traversal. Build once,
  // instead of scanning the entire scene for every rigged GLB.
  /** @type {Map<any,any[]>} */const socketChildren=new Map();
  for(const child of state.entities){
   const socket=child.socket3d;if(!socket||socket.enabled===false||socket.targetId==null)continue;
   let children=socketChildren.get(socket.targetId);if(!children){children=[];socketChildren.set(socket.targetId,children)}children.push(child);
  }
  setHeldObjects(socketChildren);
  const holds=o=>!!socketChildren.get(o.id)?.some(guidesArms); // its arm depends on what it carries: no shared pose
  for(const o of objects){
   // Keep transform-only objects in the hierarchy without submitting fallback geometry.
   if(o.visible===false&&!o.terrainHeightfield)continue;
   // Unity Cloth replaces the object's own mesh while it is simulated (drawn by the effect renderer).
   if(state.playing&&o.cloth&&clothActive(o)&&clothVertices(o))continue;
   shadowOnly=false;inShadow=true;
   // Mesh Renderer › Cast Shadows: Off leaves the shadow pass, Shadows Only leaves the visible pass.
   const casting=shadowCasting(o);if(casting==='off')inShadow=false;else if(casting==='shadowsOnly')shadowOnly=true;
   // The editor's stand-in box of a Light or Audio Source (no model) casts no shadow: it is not in the game.
   const helper=!!(o.lightType||o.audioEnabled)&&!o.assetId&&!o.model3dId;if(helper||o._ghost&&!o._ghost.castShadows)inShadow=false;
   // Unity LOD Group (culled below its screen height) and Billboard (faces the camera) in Play.
   if(state.playing&&o.lodGroup&&lodCulled(o,cam,h))continue;
   if(state.playing&&o.billboard&&o.billboard.enabled!==false)o.rotation=billboardRotation(o,cam);
   const b=o.roadSpline?{x:0,y:0,z:0,w:1,h:1,d:1}:objectBounds3d(o),color=assetColor(o),asset=getAsset(o.assetId),category=asset?.category;
   const angle=(o.rotation||0)*Math.PI/180;
   if(o.roadJunction3d&&validRoadJunction(o.roadJunction3d)){
    const roads=state.entities.filter(r=>r.roadSpline),tiles=state.entities.filter(t=>validTerrainHeightfield(t.terrainHeightfield)&&t.enabled!==false);
    const signature=JSON.stringify([o.roadJunction3d,roads.filter(r=>o.roadJunction3d.roadIds.includes(r.id)).map(r=>r.roadSpline),tiles.map(t=>[t.id,t.terrainRevision3d||0,Number(t.elevation3d)||0])]);
    let cached=terrainMeshes.get(o.id);
    if(!cached||cached.signature!==signature){
     releaseTileStreams(cached);
     if(cached?.mesh){gl.deleteBuffer(cached.mesh.buffer);if(cached.mesh.colorBuffer)gl.deleteBuffer(cached.mesh.colorBuffer)}
     try{const patch=roadJunctionBuffers3d(o.roadJunction3d,roads,tiles);cached={mesh:makeBuffer(patch.renderVertices),surfaceY:patch.positions[1],signature};terrainMeshes.set(o.id,cached)}
     catch(/** @type {any} */error){console.warn('[WarLike Junction]',o.name,error.message);continue}
    }
    submit([0,0,0],()=>{
     gl.uniform1f(u.roughness,.92);gl.uniform1f(u.metallic,0);
     bind(cached.mesh);model([0,0,0],[1,1,1],[.20,.22,.26,1]);
     profileDraw(cached.mesh.count,'triangles');gl.drawArrays(gl.TRIANGLES,0,cached.mesh.count);
    },false,o);
    // Traffic lights share the exact WB 2.5 signal function and simulation clock.
    // Housing and illuminated lenses are ordinary 3D geometry, not UI overlays.
    const signals=gaiaJunctionSignalPositions(o.roadJunction3d,roads,gaiaTrafficSignalSeconds());
    for(const signal of signals){
     const y=cached.surfaceY;
     const drawBox=(x,cy,z,w,h,d,color)=>submit([x,cy,z],()=>{
      gl.uniform1f(u.roughness,.55);gl.uniform1f(u.metallic,0);
      bind(cubes);model([x,cy,z],[w,h,d],color);
      profileDraw(cubes.count,'triangles');gl.drawArrays(gl.TRIANGLES,0,cubes.count);
     },false,o);
     drawBox(signal.x,y+1.55,signal.z,.13,3.1,.13,[.28,.31,.32,1]);
     drawBox(signal.x,y+3.22,signal.z,.57,1.18,.38,[.10,.12,.14,1]);
     for(const [index,name] of ['red','amber','green'].entries()){
      const on=signal.color===name;
      const color=name==='red'?[on?1:.20,.035,.025,1]:name==='amber'?[.18,.14,.025,1]:[.025,on?.95:.18,.045,1];
      drawBox(signal.x,y+3.58-index*.36,signal.z+.205,.34,.24,.045,color);
     }
    }
    continue;
   }
   if(o.roadSpline&&validRoadSpline(o.roadSpline)){
    const tiles=state.entities.filter(t=>validTerrainHeightfield(t.terrainHeightfield)&&t.enabled!==false);
    const junctions=state.entities.filter(e=>e.enabled!==false&&e.roadJunction3d?.roadIds?.includes(o.id)).map(e=>e.roadJunction3d);
    // The road ramps into its junction plateaus: the plateau height depends on both roads, so both are in the key.
    const plateaus=roadJunctionPlateaus3d(o,state.entities);
    const batchRoad=o.isStatic===true&&casting==='off'&&!o._ghost&&cullActive;
    const compact=batchRoad&&o.compactGeometry3d===true;
    const signature=JSON.stringify([batchRoad,compact,o.roadSpline,o.roadStreetscape3d,tiles.map(t=>[t.id,t.terrainRevision3d||0,Number(t.elevation3d)||0]),junctions,plateaus]);
    let cached=terrainMeshes.get(o.id);
    if(!cached||cached.signature!==signature){
     if(cached){
      releaseTileStreams(cached);
      for(const item of [cached.mesh,...(cached.streetMeshes||[])])if(item?.buffer)gl.deleteBuffer(item.buffer);
      if(cached.mesh?.colorBuffer)gl.deleteBuffer(cached.mesh.colorBuffer);
     }
     try{
      const road=roadSurfaceBuffers3d(o.roadSpline,tiles,{plateaus,compact}),mesh=batchRoad?null:makeBuffer(road.renderVertices),
       street=roadStreetscapeBuffers3d(o.roadSpline,tiles,junctions,{...o.roadStreetscape3d,plateaus,compact});
      cached={mesh,signature,compact,surfaces:batchRoad?[road.renderVertices,street.sidewalks.renderVertices,street.curbs.renderVertices,street.crosswalks.renderVertices]:null,streetMeshes:batchRoad?[]:[
       makeBuffer(street.sidewalks.renderVertices),makeBuffer(street.curbs.renderVertices),
       makeBuffer(street.crosswalks.renderVertices)]};
      terrainMeshes.set(o.id,cached);
     }catch(/** @type {any} */error){console.warn('[WarLike Road Editor]',o.name,error.message);continue}
    }
    if(batchRoad){staticRoads.push(cached);continue}
    submit([0,0,0],()=>{
     gl.uniform1f(u.roughness,.92);gl.uniform1f(u.metallic,0);
     bind(cached.mesh);model([0,0,0],[1,1,1],[.21,.24,.28,1]);
     profileDraw(cached.mesh.count,'triangles');gl.drawArrays(gl.TRIANGLES,0,cached.mesh.count);
    },false,o);
    for(const [index,color] of /** @type {[number,number[]][]} */([[0,[.44,.46,.47,1]],[1,[.35,.36,.38,1]],[2,[.9,.86,.68,1]]])){
     const mesh=cached.streetMeshes[index];if(!mesh?.count)continue;
     submit([0,0,0],()=>{
      gl.uniform1f(u.roughness,.86);gl.uniform1f(u.metallic,0);
      bind(mesh);model([0,0,0],[1,1,1],color);
      profileDraw(mesh.count,'triangles');gl.drawArrays(gl.TRIANGLES,0,mesh.count);
     },false,o);
    }
    continue;
   }
   if(o.terrainHeightfield&&validTerrainHeightfield(o.terrainHeightfield)){
    const terrain=o.terrainHeightfield,compact=o.compactGeometry3d===true,signature=compact+'|'+(o.terrainRevision3d||0)+'|'+terrain.resolution+'|'+terrain.size+'|'+JSON.stringify(o.terrainNature3d||null);
    let cached=terrainMeshes.get(o.id);
    if(!cached||cached.signature!==signature){
     releaseTileStreams(cached);
     if(cached?.mesh){gl.deleteBuffer(cached.mesh.buffer);gl.deleteBuffer(cached.mesh.colorBuffer)}
     const surface=terrainSurfaceMesh3d(terrain,o.terrainNature3d||null,true,compact);
     const mesh=makeBuffer(surface.vertices);
     mesh.colorBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);
     gl.bufferData(gl.ARRAY_BUFFER,surface.colors,gl.STATIC_DRAW);
     cached={mesh,signature,tiles:surface.tiles};terrainMeshes.set(o.id,cached);
    }
    const origin=[terrain.offsetX,Number(o.elevation3d)||0,terrain.offsetZ];
    submit(origin,()=>{
     gl.uniform1f(u.roughness,Math.max(.04,Math.min(1,o.materialRoughness??.88)));
     gl.uniform1f(u.metallic,0);
     bind(cached.mesh);
     model(origin,[1,1,1],[1,1,1,1],0);
     const drawRange=(first,count)=>{profileDraw(count,'triangles');gl.drawArrays(gl.TRIANGLES,first,count)};
     if(cached.tiles.length&&currentPass==='main-opaque'&&cullActive)
      drawTiles(cached,origin,s=>sphereInFrustum3d(cam,cullAspect,s));
     else if(cached.tiles.length&&currentPass==='shadow-sun'&&cullShadowFrame)
      drawTiles(cached,origin,s=>sphereInShadowFrame3d(cullShadowFrame,s)&&(!cullActive||o.meshShadows?.offscreenCasters!==false||sphereInFrustum3d(cam,cullAspect,s)));
     else drawRange(0,cached.mesh.count);
    },false,o);
    if(instancingReady&&validTerrainScatter(o.terrainScatter3d))drawTerrainScatter(o,signature);
    continue;
   }
   // Gaia rivers and lakes: their own water shader, in the transparent pass.
   // Unreadable water data (a later version, a damaged file) is kept and simply not drawn.
   if(o.gaiaRiver3d||o.gaiaLake3d){
    if(waterPass&&!shadowOnly&&(validRiver(o.gaiaRiver3d)||validLake(o.gaiaLake3d)))drawGaiaWater(o);
    else if(!o._waterWarning&&!validRiver(o.gaiaRiver3d)&&!validLake(o.gaiaLake3d)){console.warn('[WarLike] Eau '+o.name+' : données illisibles, conservées sans affichage');o._waterWarning=true}
    continue;
   }
   if(o.water3d?.enabled){
    submit([b.x,Number(o.elevation3d)||0,b.z],()=>{
     const water=waterSettings(o.water3d),surface=waterSurface3d(b.w,b.d,now/1000,water);
     gl.bindBuffer(gl.ARRAY_BUFFER,waterMesh.buffer);gl.bufferData(gl.ARRAY_BUFFER,surface,gl.DYNAMIC_DRAW);waterMesh.count=surface.length/6;
     bind(waterMesh);gl.uniform1i(useTexture,0);gl.uniform1f(alphaCutoff,.01);gl.uniform1i(unlitUniform,0);gl.uniform3fv(emissiveUniform,water.style==='magic'?[.09,.18,.22]:[.015,.045,.08]);
     gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
     gl.uniform1f(u.roughness,.2);gl.uniform1f(u.metallic,.08);
     model([b.x,Number(o.elevation3d)||0,b.z],[1,1,1],waterColor(water.color,water.opacity),(o.rotation||0)*Math.PI/180,o);
     profileDraw(waterMesh.count,'triangles');gl.drawArrays(gl.TRIANGLES,0,waterMesh.count);
     if(water.foam>0){
      // Pale translucent crest layer with lower wave amplitude; visible
      // on the entire surface without adding a second material/shader.
      gl.uniform3fv(emissiveUniform,[.075,.11,.13]);
      model([b.x,(Number(o.elevation3d)||0)+.015,b.z],[1,1,1],waterColor(water.foamColor,water.opacity*water.foam*.17),(o.rotation||0)*Math.PI/180,o);
      profileDraw(waterMesh.count,'triangles');gl.drawArrays(gl.TRIANGLES,0,waterMesh.count);
     }
     gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform3fv(emissiveUniform,[0,0,0]);
    },true,o);
    continue;
   }
   let skinPixels=Infinity;
   // A Text Mesh can be far larger than the bounds of the object that carries it.
   if((cullActive||cullShadowFrame)&&o!==view3d.assetPlacementPreview&&!textMeshProActive(o)&&!textMeshActive(o)){
    let correction=null;try{correction=affineCorrection3d(o)}catch{}
    const sphere=cullSphere3d(b,correction);
    skinPixels=screenRadiusPixels3d(cam,sphere,mainRect.height);
    if(cullActive&&!socketParents.has(o.id)){
     const offscreen=o.meshShadows?.enabled===false||o.meshShadows?.offscreenCasters!==false;
     const visibility=cullState3d(cam,cullAspect,sphere,offscreen?cullShadowFrame:null,casting!=='off',mainRect.height);
     if(visibility==='culled'&&offscreen&&sphere&&localShadowSpheres.some(l=>Math.hypot(sphere.center[0]-l.c[0],sphere.center[1]-l.c[1],sphere.center[2]-l.c[2])<l.r+sphere.radius)){cullStats.shadowOnly++;shadowOnly=true}
     else if(visibility==='culled'){cullStats.culled++;continue}
     if(visibility==='shadow'){cullStats.shadowOnly++;shadowOnly=true}
    }
    if(cullShadowFrame&&sphere&&!shadowOnly&&inShadow&&!sphereInShadowFrame3d(cullShadowFrame,sphere)){inShadow=false;cullStats.outsideShadow++}
    if(inShadow&&!shadowCasterWorth3d(skinPixels))inShadow=false;
   }
   // Past culling: drawn (or casting a shadow into the view) — what Animator.cullingMode reads.
   if(!o._ghost)markRendered(o);
   const shape=o.model3dId?'glb':get3dAsset(o.assetId)?.shape;
   const drawShape=(mesh,p,scale,shade,{roughness=o.materialRoughness??.7,metallic=o.materialMetallic??0,vertices=null}={})=>{
    // Shared GLB buffers may belong to differently posed instances. Upload the
    // captured pose at draw time, including in the delayed transparency pass.
    // Static, opaque meshes with an ordinary world pose are grouped, including grouping parents.
    const unshadowed=!receivesShadows(o),fade=o._ghost?Math.max(.001,o._ghost.opacity):o._survivalPreview?.5:occlusionFade?.get(o.id)||0;if(o._ghost)shade=ghostShade(o,shade);
    if(instancingActive&&(!vertices||sharedPoseParts.has(vertices))&&mesh.alphaMode!=='BLEND'&&!fade){
     let free=false;try{const correction=affineCorrection3d(o);free=!helper&&(!Array.isArray(o.worldMatrix3d)||correction!=null)&&identityAffineForInstancing3d(correction)}catch{}
     if(free){const q=rotationQuaternion3d(o);instanceBatches.add(mesh,clamp(Number(roughness),.04,1),clamp(Number(metallic),0,1),o.castShadows!==false&&inShadow,shadowOnly,p,scale,[q.x,q.y,q.z,q.w],shade,()=>drawSingle(),unshadowed,vertices);return}
    }
    drawSingle();
    function drawSingle(){submit(p,()=>{
     const vertexBuffer=poseBufferFor(mesh,vertices);
     if(!shadowDrawing){gl.uniform1f(u.roughness,clamp(Number(roughness),.04,1));gl.uniform1f(u.metallic,clamp(Number(metallic),0,1))}
     bind(mesh,vertexBuffer,shadowDrawing&&!fade);if(fade){gl.uniform1f(alphaCutoff,.01);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}
     // Receive Shadows off: this mesh is lit as if nothing stood between it and the sun.
     const lit=unshadowed&&shadowsLive;if(lit)gl.uniform1i(u.shadowEnabled,0);
     model(p,scale,fade?[...shade.slice(0,3),(shade[3]??1)*fade]:shade,angle,o);profileDraw(mesh.indexCount??mesh.count,'triangles');const cullBack=mesh.doubleSided===false&&mesh.alphaMode==='OPAQUE'&&view3d.backfaceCulling!==false;if(cullBack){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace((scale[0]*scale[1]*scale[2]<0)!==!!mesh.windingFlipped?gl.CW:gl.CCW)}drawMeshTriangles3d(gl,mesh);if(cullBack){gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW)}
     if(lit)gl.uniform1i(u.shadowEnabled,1);
    },mesh.alphaMode==='BLEND'||!!fade,o,meshSortKey(mesh))}
    // A ghost drawn translucent still casts a solid shadow when asked: an entry for the shadow passes only.
    if(o._ghost?.castShadows&&inShadow)opaqueDraws.push({object:o,shadowOnly:true,inShadow:true,ghostShadow:true,castShadow:true,draw:()=>{
     const vertexBuffer=poseBufferFor(mesh,vertices);
     bind(mesh,vertexBuffer,shadowDrawing);model(p,scale,shade,angle,o);profileDraw(mesh.indexCount??mesh.count,'triangles');drawMeshTriangles3d(gl,mesh);
    }});
   };
   // Unity Text Mesh: a textured quad at the object's position, turned with it.
   if(textMeshActive(o)){
    const style=textMeshStyle(o.textMesh),text=textMeshFor(style);
    if(text.mesh){const unit=style.characterSize/64,rgb=[1,3,5].map(i=>parseInt(style.color.slice(i,i+2),16)/255);drawShape(text.mesh,[b.x,b.y,b.z],[text.widthEm*unit,text.heightEm*unit,1],[...rgb,style.opacity])}
   }
   // TextMesh Pro by WarLike: SDF text, shaded once per look (text-pro-render.js), drawn on a quad that turns with the object.
   if(textMeshProActive(o)){
    const entry=textProRenderer().render(o,2);
    if(entry){const mesh=textProFor(o,entry),unit=1/TEXT_PRO_UNITS_PER_WORLD;drawShape(mesh,[b.x,b.y,b.z],[entry.unitsWidth*unit,entry.unitsHeight*unit,1],[1,1,1,1])}
   }
   // Text/effects draw their own output. A helper never receives a stand-in cube.
   if(!hasObjectMesh3d(o))continue;
   const cube=(p,scale,shade)=>drawShape(cubes,p,scale,shade);
   const round=(p,scale,shade)=>drawShape(sphere,p,scale,shade);
   const cyl=(p,scale,shade)=>drawShape(cylinder,p,scale,shade);
   if(shape==='glb'){
    // A GameObject whose model changes (Character Select, scripts) restarts its
    // animation track: pose buffers are sized for the previous skeleton.
    {const modelId=o.model3dId||o.assetId;if(animationModels.get(o)!==modelId){animationStates.delete(o);animatedHitVertices.delete(o);animationModels.set(o,modelId)}}
    const id=o.model3dId||o.assetId;ensureModel(id);
    const cached=realGlbBuffers.get(id);
    if(cached?.status==='ready'){
     let posed=null,socketPose=null;const rig=cached.geometry.rig;if(rig)cacheAnimationGeometry(id,cached.geometry);
     const sampleForSockets=(...args)=>{socketPose=sampleEntityRigPose(...args);return socketPose};
     // Far or tiny characters re-pose 1 image in N (pose and socket pose are reused in between).
     const skinStale=track=>{const n=skinUpdateInterval3d(skinPixels)*governorPolicy.skinDivisor;if(n<=1||!track?.lastPosed||(skinFrame3d+(Number(o.id)||0))%n===0)return false;posed=track.lastPosed;socketPose=track.lastSocket;return true};
     const skinKeep=track=>{if(track){track.lastPosed=posed;track.lastSocket=socketPose}};
     const ghost=o._ghost;
     if(!ghost&&rig&&(rig.animations.length||o.animationRig?.clips?.length)&&(state.playing||o.animationPreview||o.animatorPreview||o.animationRig?.playOnStart||hasSkeletalPreview(o))){
      const animatorFrame=state.playing?o._animatorFrame:o._animatorPreviewFrame;if(animatorDrivesPose(o,animatorFrame)){let track=animationStates.get(o);if(!track){track={buffers:[]};animationStates.set(o,track)}track.graph=true;if(!skinStale(track)){const options=animatorPoseOptions(animatorFrame,skeletalClips(o,rig),o.animationMap||{});const shared=holds(o)?null:sharedSimplePose(o,cached.geometry,options);if(shared){posed=shared.vertices;socketPose=shared.pose}else posed=deformGlbParts(cached.geometry,sampleForSockets(o,cached.geometry,options,state.entities),{buffers:track.buffers});skinKeep(track)}}else{
      if(animationStates.get(o)?.graph)animationStates.delete(o);
      const desired=o.animationAuto===false?o.animation3dClip||'idle':(o.animation==='dead'?'death':o.animation||'idle');
      const clip=animationClipForState(rig.animations,desired,o.animationMap||{},animationStates.get(o),{automatic:o.animationAuto!==false});
      if(clip){
       let track=animationStates.get(o);if(!track){track={clip,time:0,previous:null,transition:1,buffers:[],oneShot:o.animationAuto!==false&&['attack','hurt'].includes(desired)};animationStates.set(o,track)}
       if(track.clip!==clip){track.previous={clip:track.clip,time:track.time};track.clip=clip;track.time=0;track.transition=0;track.oneShot=o.animationAuto!==false&&['attack','hurt'].includes(desired)}else if(track.oneShot&&track.time>=clip.duration&&desired==='attack'){track.time=0}
       const step=state.playing&&!gameIsRunning()?0:dt*Math.max(.05,Math.min(4,Number(o.animationSpeed)||1));track.time+=step;track.transition=Math.min(1,track.transition+step/.18);
       const loop=!track.oneShot&&o.animationLoop!==false&&!/death|die|jump_start|jump_land/i.test(clip.name);
       if(!skinStale(track)){
        const options={samples:[{clip,time:track.time,weight:1,loop}],previous:track.previous,blend:track.transition};
        // Only plain built-in clips: no rig config, previews, script frame or
        // graph-driven pose. The sampled result is independent of the owner.
        if(state.playing&&!holds(o)&&!o.animationRig&&!o.animationPreview&&!o.animatorPreview&&!hasSkeletalPreview(o)&&!skeletalFrame(o)?.clip){
         const shared=exactPoses.get(cached.geometry,clip,track.time,loop,track.previous,track.transition,()=>{
          const pose=sampleRigPose(rig,null,0,options);
          return {pose,vertices:o.lodGroup?.animatedLevels?.length
           ?deferredSharedPose3d(cached.geometry,pose,deformGlbParts,sharedPoseParts):deformGlbParts(cached.geometry,pose)};
         });
         posed=shared.vertices;socketPose=shared.pose;markSharedPose(posed);
        }else posed=deformGlbParts(cached.geometry,sampleForSockets(o,cached.geometry,options,state.entities),{buffers:track.buffers});
        skinKeep(track)
       }
      }
      }
     }
     // Scene view at rest (outside Play, no preview): the first image of the animation the game starts with
     // (the Animator's entry state, else the object's own state), still. The character stands in the Scene
     // as it does on the first frame of the game, so a weapon on a hand socket sits where it will in Play.
     if(!ghost&&!posed&&rig&&!state.playing&&view3d.editorRestPose!==false&&(rig.animations.length||o.animationRig?.clips?.length)&&!o.animationPreview&&!o.animatorPreview&&!hasSkeletalPreview(o)){
      const rest=editorRestPoseOptions(o,rig);
      if(rest){
       let track=animationStates.get(o);if(!track||!track.rest){track={rest:true,buffers:[]};animationStates.set(o,track)}
       let shared=holds(o)?null:sharedSimplePose(o,cached.geometry,rest);
       // The held object's grip is local to the skeleton. Still copies with
       // the same clip and grip can share immutable deformed vertices and bones.
       if(!shared&&holds(o)&&!skeletalFrame(o)?.clip&&!usesAdaptiveMotion(o,rest)){
        shared=heldRestPoses.get(cached.geometry,o,rest,(socketChildren.get(o.id)||[]).filter(guidesArms),()=>{
         const pose=sampleForSockets(o,cached.geometry,rest,state.entities);
         return {pose,vertices:deformGlbParts(cached.geometry,pose)};
        });
        if(shared){markSharedPose(shared.vertices);for(const part of shared.vertices||[])if(part)immutableRestParts.add(part)}
       }
       if(shared){posed=shared.vertices;socketPose=shared.pose}else posed=deformGlbParts(cached.geometry,sampleForSockets(o,cached.geometry,rest,state.entities),{buffers:track.buffers})
      }
     }else if(animationStates.get(o)?.rest)animationStates.delete(o);
     if(!ghost&&rig&&(hasSkeletalPreview(o)||skeletalFrame(o)?.clip&&!animatorDrivesPose(o))){let track=animationStates.get(o);if(!track){track={buffers:[]};animationStates.set(o,track)}posed=deformGlbParts(cached.geometry,sampleForSockets(o,cached.geometry,{},state.entities),{buffers:track.buffers})}
     // A ghost shows its source's pose of this frame ('current') or the model's bind pose ('rest').
     // A ghost's still pose is deformed into its own buffers once (per model and pose): the model's shared buffers
     // hold whatever pose was uploaded last (its source's, for one), so a ghost never draws them unposed.
     // 'rest': the first image of the animation the object starts with (as the Scene view), else the bind pose;
     // 'clip': one image of a named clip; 'bind': the bind (T) pose; 'current' falls back to 'rest' when its
     // source was not posed this frame (outside the view).
     if(ghost){
      if(ghost.pose==='current')posed=ghostPoses.get(o._ghostSource)||null;
      if(!posed&&rig){
       const key=ghost.pose==='current'?'rest':ghost.pose+'|'+ghost.clip+'|'+ghost.time;let track=animationStates.get(o);
       if(!track||track.ghostGeometry!==cached.geometry||track.ghostKey!==key){
        track={ghostGeometry:cached.geometry,ghostKey:key,buffers:[],posed:null};animationStates.set(o,track);
        let options=null;
        if(ghost.pose==='clip'){const clip=skeletalClips(o,rig).find(c=>c.name===ghost.clip);if(clip)options={samples:[{clip,time:ghost.time,weight:1,loop:true}]}}
        else if(ghost.pose!=='bind')options=editorRestPoseOptions(o,rig);
        track.posed=deformGlbParts(cached.geometry,options?sampleEntityRigPose(o,cached.geometry,options,state.entities):sampleRigPose(rig,null,0),{buffers:track.buffers});
       }
       posed=track.posed;
      }
     }else if(posed)ghostPoses.set(o,posed);
     const attachedSockets=socketChildren.get(o.id);
     if(rig&&attachedSockets?.length){
      socketPose??=sampleRigPose(rig,null,0);
      const normalization=cached.geometry,bounds=objectBounds3d(o),q=rotationQuaternion3d(o);
      // Socket pose uses the same authored per-axis box and centre as the drawn mesh.
      for(const child of attachedSockets){
       const socket=child.socket3d;
       if(!socket||socket.enabled===false||socket.targetId!==o.id||child.id===o.id)continue;
       const anchor=heldAnchor(o,rig,socketPose,child);if(!anchor)continue;
       try{
        const pose=boneSocketTransform3d(o,Array.from(anchor.matrix),normalization,bounds,q,anchor.offset);
        const previous=Array.isArray(child.worldMatrix3d)?[...child.worldMatrix3d]:null,reference=Array.isArray(child.matrixReference3d)?[...child.matrixReference3d]:null;
        const pos=pose.point;
        child.x=Math.round(pos[0]*64-(Number(child.w)||64)/2);
        child.y=Math.round(pos[2]*64-(Number(child.depth3d??child.h)||64)/2);
        child.elevation3d=pos[1]-(Number(child.h)||64)/128;
        if(socket.followRotation!==false){
         // Convert sampled bone WORLD orientation into the renderer's yaw/pitch/roll convention.
         const offsetEuler=Array.isArray(socket.rotationOffset)?socket.rotationOffset:[0,0,0];
         const b=rotationQuaternion3d({rotationX3d:Number(offsetEuler[0])||0,rotation:Number(offsetEuler[1])||0,rotationZ3d:Number(offsetEuler[2])||0});
         const a=pose.quaternion;
         const worldRotation={
          x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,
          y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,
          z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,
          w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z
         };
         const euler=quaternionEuler3d(worldRotation);
         child.rotation=euler.rotation;
         child.rotationX3d=euler.rotationX3d;
         child.rotationZ3d=euler.rotationZ3d;
        }
        if(previous&&reference)updateAffineEditorPose3d(child,previous,reference);
       }catch(/** @type {any} */error){if(!child._socketWarning){console.warn('[WarLike Socket]',child.name,error);child._socketWarning=true}}
      }
     }
     if(ghost){}else if(posed){animatedHitVertices.set(o,posed);vp.meshSnapCache.delete(o)}else animatedHitVertices.delete(o);
     const {position,scale}=glbVisualPlacement3d(b,Number(o.elevation3d)||0,cached.normalizedSize||[1,1,1]);
     const exportMetalAsPlastic=graphicsProfile3d().exportMetalAsPlastic;
     // Explicit artist-authored lower meshes only. Master pose, hit geometry,
     // sockets and animation state stay authoritative. Missing/incompatible LODs
     // fall back to the full mesh, never to an unrelated proxy.
     let renderModel=cached,renderPose=posed;
     const useLods=state.playing||o.lodGroup?.editorLods===true;
     // Static distance meshes keep master placement, selection and collision geometry.
     if(useLods&&!rig&&!ghost&&cullActive&&o.lodGroup?.enabled!==false&&Array.isArray(o.lodGroup?.staticLevels)){
      const choice=chooseAnimatedLod3d(o.lodGroup.staticLevels,skinPixels,staticLodChoices.get(o));
      staticLodChoices.set(o,choice);
      if(choice&&choice!==id){
       ensureModel(choice);
       const lower=realGlbBuffers.get(choice);
       if(lower?.status==='ready'&&lower.textureStatus==='complete'&&!lower.geometry.rig&&compatibleStaticLod3d(cached.geometry,lower.geometry))renderModel=lower;
      }
     }else staticLodChoices.delete(o);
     if(useLods&&rig&&(!posed||socketPose)&&!ghost&&cullActive&&Array.isArray(o.lodGroup?.animatedLevels)&&o.lodGroup.enabled!==false){
      const choice=chooseAnimatedLod3d(o.lodGroup.animatedLevels,skinPixels,animatedLodChoices.get(o));
      animatedLodChoices.set(o,choice);
      if(choice&&choice!==id){
       ensureModel(choice);const lower=realGlbBuffers.get(choice);
       if(lower?.status==='ready'&&lower.textureStatus==='complete'){
        const align=o.lodGroup.alignToMaster===true;
        let pair=lodPairs.get(lower.geometry);
        if(!pair||pair.master!==cached.geometry||pair.align!==align){
         const geometry=align?catalogPoseGeometry3d(cached.geometry,lower.geometry):
          compatibleAnimatedLod3d(cached.geometry,lower.geometry)?lower.geometry:null;
         pair={master:cached.geometry,align,geometry};lodPairs.set(lower.geometry,pair);
        }
        if(pair.geometry){
        let track=animatedLodBuffers.get(o);
        if(!track||track.geometry!==lower.geometry){track={geometry:lower.geometry,buffers:[]};animatedLodBuffers.set(o,track)}
        renderModel=lower;animatedSwaps++;
        // An unchanged socket pose (rest or a skipped animation frame) also
        // has unchanged low-detail vertices. Never share mutable GPU streams.
        if(!socketPose||track.pose!==socketPose||track.source!==pair.geometry){
         track.parts=deformGlbParts(pair.geometry,socketPose||sampleRigPose(rig,null,0),{buffers:track.buffers});
         track.pose=socketPose;track.source=pair.geometry;
        }
        renderPose=track.parts;
        }
       }
      }
     }else animatedLodChoices.delete(o);
     // Catalog LODs: swap to the authored lower mesh past its entry distance
     // (editor preview is opt-in). Pose, sockets and hit geometry stay
     // on the master; an incompatible or unloaded LOD falls back silently.
     if(useLods&&!ghost&&renderModel===cached&&o.lodGroup?.catalogLods!==false){
      const asset=/** @type {any} */(model3dById(id));
      if(Array.isArray(asset?.lods)&&asset.lods.length){
       const scale=Math.max(.1,Number(o.lodGroup?.lodDistanceScale)||1);
       const distance=Math.hypot(position[0]-cam.eye[0],position[1]-cam.eye[1],position[2]-cam.eye[2])/scale;
       const maxLevel=Math.max(...asset.lods.map(l=>l.level||0));
       const level=Math.min(maxLevel,Math.max(chooseCatalogLod3d(asset.lods,distance,catalogLodChoices.get(o)||0),screenLodLevel3d(skinPixels,catalogLodChoices.get(o)||0)+governorPolicy.lodBias));
       catalogLodChoices.set(o,level);
       if(level>0){
        const lodId=id+'-lod'+level;ensureModel(lodId);const lower=realGlbBuffers.get(lodId);
        if(lower?.status==='ready'&&lower.textureStatus==='complete'){
         if(rig&&posed&&socketPose){
          // Rig comparisons are expensive. Invalidate on either asset reload.
          let pair=catalogPoses.get(lower.geometry);
          if(!pair||pair.master!==cached.geometry){
           pair={master:cached.geometry,geometry:catalogPoseGeometry3d(cached.geometry,lower.geometry)};
           catalogPoses.set(lower.geometry,pair);
          }
          if(pair.geometry){
           let track=animatedLodBuffers.get(o);
           if(!track||track.geometry!==lower.geometry){track={geometry:lower.geometry,buffers:[]};animatedLodBuffers.set(o,track)}
           track.pose=null;renderModel=lower;renderPose=deformGlbParts(pair.geometry,socketPose,{buffers:track.buffers});
           catalogSwaps++;
          }
         }else if(!posed&&compatibleStaticLod3d(cached.geometry,lower.geometry)){renderModel=lower;renderPose=null}
        }
       }
      }
     }
     if(typeof renderPose==="function")renderPose=renderPose();
     if(renderPose&&localShadowSpheres.length&&!ghost&&!o.socket3d&&!o.cloth&&!o.textMesh&&!o.textMeshPro&&!helper){
      try{
       const correction=affineCorrection3d(o);
       if((!Array.isArray(o.worldMatrix3d)||correction!=null)&&identityAffineForInstancing3d(correction))
        posedBounds.set(o,posedSphere3d(renderPose,position,scale));
      }catch{ /* Keep the conservative path for unresolved transforms. */ }
     }
     if(renderModel!==cached&&renderPose&&o.lodGroup?.singleMaterial&&!o.materialColors&&!o.colorCustomized&&!o._survivalPreview&&!occlusionFade?.get(o.id)){
      const geometry=renderModel.geometry;
      if(renderModel.palette===undefined){
       const group=palettePlan3d(geometry.parts);
       renderModel.palette=null;
       if(group){
        const mesh={...renderModel.parts[0].mesh,packed:true,indexBuffer:null,indexCount:null,indexCorners:null,count:group.length/6,colorBuffer:gl.createBuffer()};
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);gl.bufferData(gl.ARRAY_BUFFER,group.colors,gl.STATIC_DRAW);
        renderModel.palette={mesh,group};
       }
      }
      if(renderModel.palette){
       const {mesh,group}=renderModel.palette;
       let target=packedPoses.get(o);
       if(target?.plan!==group){target={plan:group,buffers:[]};packedPoses.set(o,target)}
       drawShape(mesh,position,scale,[1,1,1,1],{vertices:packPose3d(group,renderPose,target.buffers)});
       packedSavings+=group.indices.length-1;continue;
      }
     }
     // Do not reorder transparency or displace existing GPU instance batches.
     if(renderPose&&!ghost&&!o._survivalPreview&&!occlusionFade?.get(o.id)&&!o.materialColors&&
        !(instancingActive&&sharedPoseParts.has(renderPose[0]))){
      const geometry=renderModel.geometry;
      if(!posePlans.has(geometry))posePlans.set(geometry,planPosedDraws3d(geometry.parts));
      const plan=posePlans.get(geometry);
      if(plan){
       let target=packedPoses.get(o);
       if(!target||target.geometry!==geometry){
        target={geometry,buffers:[]};packedPoses.set(o,target);
       }
       for(const group of plan){
        const i=group.index,part=renderModel.parts[i],combined=group.indices.length>1;
        const vertices=combined?packPose3d(group,renderPose,target.buffers):renderPose[i];
        let mesh=part.mesh;
        if(combined){
         let templates=packedMeshTemplates.get(geometry);
         if(!templates){templates=new Map();packedMeshTemplates.set(geometry,templates)}
         let template=templates.get(group.index);
         if(!template){
          const concat=(pick,stride)=>{
           if(!group.indices.some(i=>pick(geometry.parts[i])))return null;
           const out=new Float32Array(group.length/6*stride);let at=0;
           for(const i of group.indices){const src=pick(geometry.parts[i]),count=geometry.parts[i].vertices.length/6;
            if(src)out.set(src.subarray(0,count*stride),at);at+=count*stride}
           const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW);return buffer;
          };
          const materialUVBuffers=[['metallicRoughness','normal'],['occlusion','emissive']].map(keys=>concat(part=>{
           if(!keys.some(k=>part.materialMaps?.[k]?.texcoords))return null;
           const values=new Float32Array(part.vertices.length/6*4);
           for(let i=0;i<part.vertices.length/6;i++)for(let j=0;j<2;j++){
            const uv=part.materialMaps?.[keys[j]]?.texcoords;values[i*4+j*2]=uv?.[i*2]||0;values[i*4+j*2+1]=uv?.[i*2+1]||0;
           }return values;
          },4));
          template={packed:true,indexBuffer:null,indexCount:null,indexCorners:null,count:group.length/6,
           uvBuffer:concat(part=>part.texcoords,2),colorBuffer:concat(part=>part.vertexColors,4),materialUVBuffers};
          templates.set(group.index,template);
         }
         // Texture objects finish loading after the template exists: always
         // take the live bindings from the group's first part.
         mesh={...part.mesh,...template,texture:part.mesh.texture,materialMaps:part.mesh.materialMaps};
        }
        const material=materialColorOverride(o,geometry.parts[i])||(o.colorCustomized?color:part.color);
        drawShape(mesh,position,scale,material,{
         roughness:o.materialRoughness??part.roughness??1,metallic:o.materialMetallic??(part.exportDefaultMetal&&exportMetalAsPlastic?0:part.metallic)??0,vertices
        });
       }
       packedSavings+=renderModel.parts.length-plan.length;
       continue;
      }
     }
     for(const [partIndex,part] of renderModel.parts.entries()){
      const vertices=renderPose?.[partIndex]||(rig?renderModel.geometry.parts[partIndex].vertices:null);if(vertices&&!renderPose?.[partIndex])sharedPoseParts.add(vertices);
      // A colour set for this material name wins; otherwise the whole-model tint, otherwise the model's own colour.
      const material=materialColorOverride(o,renderModel.geometry.parts[partIndex])||(o.colorCustomized?color:part.color);
      drawShape(part.mesh,position,scale,material,{
       roughness:o.materialRoughness??part.roughness??1,metallic:o.materialMetallic??(part.exportDefaultMetal&&exportMetalAsPlastic?0:part.metallic)??0,vertices
      });
     }
    }else{
     // Never substitute an unrelated cube for an actual GLB asset.
     // The model loading/error state is reported in #view3dStatus.
    }
    continue;
   }
   if(shape){
    // Native models: one polygon mesh with its own materials, turned as a whole with the object.
    const native=nativeMesh(shape,o.assetId,color);
    if(native){
     drawShape(native,[b.x,b.y,b.z],[b.w,b.h,b.d],[1,1,1,color[3]??1]);
     if(shape==='helicopter'){const blades=o.assetId==='aircraft-gunship'?4:2,phase=state.playing&&o.enabled!==false?Math.floor(now*.03)%4:0;drawShape(nativeRotor(blades,phase),[b.x,b.y,b.z],[b.w,b.h,b.d],[1,1,1,color[3]??1])}
     continue;
    }
    if(['sphere','rock','bush'].includes(shape))round([b.x,b.y,b.z],[b.w,b.h,b.d],color);
    else if(['cylinder','barrel','log'].includes(shape))cyl([b.x,b.y,b.z],[b.w,b.h,b.d],color);
    else if(['cone','cactus'].includes(shape))drawShape(cone,[b.x,b.y,b.z],[b.w,b.h,b.d],color);
    else if(shape==='capsule')drawShape(capsule,[b.x,b.y,b.z],[b.w,b.h,b.d],color);
    else if(shape==='quad')drawShape(quad,[b.x,b.y,b.z],[b.w,b.h,b.d],color);
    else if(['tree','pine'].includes(shape)){
     cyl([b.x,b.y-b.h*.22,b.z],[b.w*.22,b.h*.55,b.d*.22],[.48,.34,.22,1]);
     if(shape==='tree'){
      for(const [dx,dy,dz,scale] of [[0,.18,0,.74],[-.26,.14,.04,.54],[.24,.19,-.08,.53],[0,.40,.12,.49]]){
       round([b.x+b.w*dx,b.y+b.h*dy,b.z+b.d*dz],[b.w*scale,b.h*scale*.63,b.d*scale],color);
      }
     }else{
      for(let level=0;level<3;level++)drawShape(cone,[b.x,b.y+b.h*(.04+level*.23),b.z],[b.w*(1-level*.22),b.h*.51,b.d*(1-level*.22)],color);
     }
    }else if(shape==='humanoid'){
     // Default TPS character: procedural walking/running pose for unrigged primitives.
     // A rendered idle mannequin must not appear frozen while the controller moves it.
     const locomoting=state.playing&&(o.animation==='walk'||o.animation==='run');
     const cadence=o.animation==='run'?13:8;
     const stride=locomoting?Math.sin(now*.001*cadence):0;
     const bounce=locomoting?Math.abs(Math.sin(now*.001*cadence))*.025*b.h:0;
     cube([b.x,b.y+b.h*.08+bounce,b.z],[b.w*.58,b.h*.43,b.d*.55],color);
     cube([b.x,b.y+b.h*.34+bounce,b.z],[b.w*.5,b.h*.10,b.d*.48],[.31,.41,.49,1]);
     round([b.x,b.y+b.h*.49+bounce,b.z],[b.w*.43,b.h*.24,b.d*.42],[.82,.68,.57,1]);
     cube([b.x,b.y+b.h*.58+bounce,b.z-b.d*.035],[b.w*.49,b.h*.12,b.d*.45],[.27,.32,.38,1]);
     for(const side of [-1,1]){
      const swing=stride*side;
      cube([b.x+b.w*side*.39,b.y+b.h*.03+bounce,b.z-b.d*swing*.20],[b.w*.20,b.h*.41,b.d*.30],color);
      round([b.x+b.w*side*.39,b.y-b.h*.20+bounce,b.z-b.d*swing*.25],[b.w*.19,b.h*.16,b.d*.31],[.76,.60,.49,1]);
      cube([b.x+b.w*side*.17,b.y-b.h*.31,b.z+b.d*swing*.16],[b.w*.21,b.h*.43,b.d*.31],[.27,.36,.42,1]);
      cube([b.x+b.w*side*.17,b.y-b.h*.54+Math.max(0,swing)*b.h*.075,b.z+b.d*(.11+swing*.28)],[b.w*.26,b.h*.11,b.d*.45],[.18,.24,.28,1]);
     }
    }else if(['car','truck','tank','bike'].includes(shape)){
     cube([b.x,b.y,b.z],[b.w,b.h*.58,b.d],color);
     cube([b.x,b.y+b.h*.36,b.z+b.d*.09],[b.w*.58,b.h*.40,b.d*.75],[.26,.40,.50,1]);
     cube([b.x,b.y+b.h*.36,b.z-b.d*.29],[b.w*.48,b.h*.25,b.d*.035],[.55,.74,.79,1]);
     for(const x of [-.37,.37])for(const z of [-.46,.46]){
      cyl([b.x+b.w*x,b.y-b.h*.37,b.z+b.d*z],[b.w*.20,b.h*.30,b.d*.22],[.13,.16,.19,1]);
      cyl([b.x+b.w*x,b.y-b.h*.37,b.z+b.d*z],[b.w*.11,b.h*.31,b.d*.115],[.46,.49,.51,1]);
     }
     // Vehicles drive towards -Z at rotation 0 (arcade and Rapier drivers):
     // headlights and windscreen face -Z, tail lights +Z.
     for(const side of [-.33,.33]){
      cube([b.x+b.w*side,b.y-b.h*.06,b.z-b.d*.506],[b.w*.18,b.h*.12,.035],[.85,.83,.69,1]);
      cube([b.x+b.w*side,b.y-b.h*.10,b.z+b.d*.506],[b.w*.2,b.h*.09,.035],[.78,.14,.11,1]);
     }
     if(shape==='tank'){
      cube([b.x,b.y+b.h*.62,b.z],[b.w*.58,b.h*.19,b.d*.55],[.27,.35,.30,1]);
      cyl([b.x,b.y+b.h*.67,b.z-b.d*.54],[b.w*.15,b.h*.14,b.d*.90],[.25,.31,.29,1]);
     }
    }else if(shape==='airplane'){
     // Procedural aircraft, nose towards -Z like the vehicles (rotation 0).
     round([b.x,b.y,b.z],[b.w*.15,b.h*.42,b.d],color);
     round([b.x,b.y+b.h*.14,b.z-b.d*.27],[b.w*.10,b.h*.24,b.d*.22],[.32,.52,.66,1]);
     cube([b.x,b.y-b.h*.02,b.z+b.d*.02],[b.w,b.h*.06,b.d*.17],color);
     cube([b.x,b.y+b.h*.05,b.z+b.d*.43],[b.w*.38,b.h*.05,b.d*.10],color);
     cube([b.x,b.y+b.h*.27,b.z+b.d*.43],[b.w*.03,b.h*.46,b.d*.13],color);
     for(const side of [-.27,.27]){round([b.x+b.w*side,b.y-b.h*.14,b.z-b.d*.03],[b.w*.07,b.h*.18,b.d*.20],[.28,.31,.34,1]);cube([b.x+b.w*side*1.75,b.y,b.z+b.d*.06],[b.w*.025,b.h*.035,b.d*.05],[.86,.14,.12,1])}
     cube([b.x,b.y+b.h*.06,b.z-b.d*.505],[b.w*.18,b.h*.03,.04],[.16,.17,.18,1]);
    }else if(shape==='helicopter'){
     // Main rotor spins in Play (blades alternate quarter turns, plus a blur disc).
     const spin=state.playing&&o.enabled!==false?Math.floor(now*.024)%2:0;
     round([b.x,b.y-b.h*.08,b.z-b.d*.08],[b.w*.42,b.h*.55,b.d*.46],color);
     round([b.x,b.y-b.h*.02,b.z-b.d*.27],[b.w*.34,b.h*.36,b.d*.20],[.33,.53,.66,1]);
     cube([b.x,b.y,b.z+b.d*.30],[b.w*.08,b.h*.10,b.d*.50],color);
     cube([b.x,b.y+b.h*.12,b.z+b.d*.53],[b.w*.025,b.h*.32,b.d*.10],color);
     cube([b.x+b.w*.05,b.y+b.h*.12,b.z+b.d*.54],[b.w*.02,b.h*.30,b.d*.03],[.16,.17,.18,1]);
     cube([b.x,b.y+b.h*.27,b.z-b.d*.08],[b.w*.06,b.h*.14,b.d*.06],[.22,.24,.26,1]);
     cube([b.x,b.y+b.h*.36,b.z-b.d*.08],spin?[b.w*1.45,b.h*.02,b.d*.05]:[b.w*.05,b.h*.02,b.d*1.25],[.13,.14,.15,1]);
     cube([b.x,b.y+b.h*.36,b.z-b.d*.08],spin?[b.w*.05,b.h*.02,b.d*1.25]:[b.w*1.45,b.h*.02,b.d*.05],[.13,.14,.15,1]);
     for(const side of [-.23,.23]){cube([b.x+b.w*side,b.y-b.h*.46,b.z-b.d*.08],[b.w*.035,b.h*.04,b.d*.62],[.18,.19,.2,1]);cube([b.x+b.w*side,b.y-b.h*.38,b.z-b.d*.08],[b.w*.025,b.h*.14,b.d*.03],[.18,.19,.2,1])}
    }else if(['house','hangar','tower','garage'].includes(shape)){
     cube([b.x,b.y,b.z],[b.w,b.h,b.d],color);
     cube([b.x,b.y+b.h*.52,b.z],[b.w*1.13,b.h*.14,b.d*1.13],[.30,.35,.40,1]);
     cube([b.x,b.y-b.h*.25,b.z+b.d*.513],[b.w*.24,b.h*.5,.05],[.25,.20,.17,1]);
     cube([b.x,b.y-b.h*.18,b.z+b.d*.548],[b.w*.04,b.h*.06,.018],[.78,.67,.42,1]);
     for(const side of [-.31,.31])for(const level of [-.16,.22]){
      cube([b.x+b.w*side,b.y+b.h*level,b.z+b.d*.514],[b.w*.20,b.h*.18,.055],[.21,.32,.39,1]);
      cube([b.x+b.w*side,b.y+b.h*level,b.z+b.d*.552],[b.w*.025,b.h*.18,.012],[.76,.74,.66,1]);
      cube([b.x+b.w*side,b.y+b.h*level,b.z+b.d*.552],[b.w*.20,b.h*.025,.012],[.76,.74,.66,1]);
     }
     cube([b.x,b.y-b.h*.49,b.z+b.d*.53],[b.w*1.12,b.h*.045,b.d*.13],[.44,.44,.41,1]);
    }else if(['lamp','cactus'].includes(shape)){
     cyl([b.x,b.y,b.z],[b.w*.22,b.h,b.d*.22],color);
     round([b.x,b.y+b.h*.48,b.z],[b.w*.55,b.w*.55,b.d*.55],[1,.8,.4,1]);
    }else if(shape==='table'||shape==='bench'){
     cube([b.x,b.y+b.h*.29,b.z],[b.w,b.h*.17,b.d],color);
     for(const x of [-.35,.35])for(const z of [-.33,.33])cube([b.x+b.w*x,b.y-b.h*.16,b.z+b.d*z],[b.w*.13,b.h*.74,b.d*.13],[.43,.33,.27,1]);
    }else cube([b.x,b.y,b.z],[b.w,b.h,b.d],color);
    continue;
   }
   cube([b.x,b.y,b.z],[b.w,b.h,b.d],color);
   if(category==='Buildings'){
    cube([b.x,b.y+b.h*.51,b.z],[b.w*1.12,b.h*.12,b.d*1.14],[.24,.34,.43,1]);
    cube([b.x,b.y-b.h*.25,b.z+b.d*.509],[b.w*.2,b.h*.49,.04],[.24,.20,.18,1]);
    for(const side of [-.28,.28])cube([b.x+b.w*side,b.y+b.h*.13,b.z+b.d*.515],[b.w*.20,b.h*.19,.05],[.52,.81,.90,1]);
   }else if(category==='Vehicles'){
    cube([b.x,b.y+b.h*.46,b.z],[b.w*.54,b.h*.52,b.d*.84],[.37,.59,.68,1]);
    for(const x of [-.37,.37])for(const z of [-.42,.42])cube([b.x+b.w*x,b.y-b.h*.43,b.z+b.d*z],[b.w*.14,b.h*.3,b.d*.26],[.14,.19,.22,1]);
   }else if(category==='Characters'||category==='Monsters'||o.type==='character'||o.type==='player'){
    cube([b.x,b.y+b.h*.59,b.z],[b.w*.48,b.h*.36,b.d*.5],category==='Monsters'?[.61,.73,.57,1]:[.89,.72,.58,1]);
    for(const x of [-.2,.2])cube([b.x+b.w*x,b.y-b.h*.53,b.z],[b.w*.27,b.h*.38,b.d*.28],[.24,.32,.38,1]);
   }
  }
  // Static road surfaces are already in world space. Rebuild only on membership or geometry changes.
  const roadColors=[[.21,.24,.28,1],[.44,.46,.47,1],[.35,.36,.38,1],[.9,.86,.68,1]];
  for(const [i,tint] of roadColors.entries()){
   let batch=roadBatches.get(i);
   if(batch&&(batch.roads.length!==staticRoads.length||staticRoads.some((road,j)=>batch.roads[j]!==road))){
    releaseTileStreams(batch);gl.deleteBuffer(batch.mesh.buffer);roadBatches.delete(i);batch=null;
   }
   if(!batch){
    const length=staticRoads.reduce((sum,r)=>sum+r.surfaces[i].length,0);
    if(!length)continue;
    const data=new Float32Array(length);let offset=0;
    for(const road of staticRoads){const a=road.surfaces[i];data.set(a,offset);offset+=a.length}
    batch={mesh:makeBuffer(data),tiles:roadDrawTiles3d(data,staticRoads.some(r=>r.compact)),roads:staticRoads};roadBatches.set(i,batch);
   }
   const mesh=batch.mesh;
   opaqueDraws.push({shadowOnly:false,inShadow:false,castShadow:false,object:null,draw:()=>{
    gl.uniform1f(u.roughness,i ? .86 : .92);gl.uniform1f(u.metallic,0);
    bind(mesh);model([0,0,0],[1,1,1],tint);
    const draw=(first,count)=>{profileDraw(count,'triangles');gl.drawArrays(gl.TRIANGLES,first,count)};
    if(currentPass==='main-opaque')drawTiles(batch,[0,0,0],s=>sphereInFrustum3d(cam,cullAspect,s));
    else draw(0,mesh.count);
   }});
  }
  // A mesh used once keeps the ordinary path; repeated meshes become one instanced draw.
  {const stats={batches:0,instances:0,posedInstances:0,singles:0};
   for(const batch of instanceBatches.list()){
    if(batch.count<2){stats.singles+=batch.count;const wasShadowOnly=shadowOnly,wasInShadow=inShadow;shadowOnly=batch.shadowOnly;inShadow=batch.castShadows;for(const single of batch.singles)single();shadowOnly=wasShadowOnly;inShadow=wasInShadow;continue}
    stats.batches++;stats.instances+=batch.count;if(batch.vertices)stats.posedInstances+=batch.count;const data=batch.data();
    opaqueDraws.push({draw:()=>{const lit=batch.unshadowed&&shadowsLive;if(lit)gl.uniform1i(u.shadowEnabled,0);drawInstances(batch.mesh,data,batch.count,batch.roughness,batch.metallic,poseBufferFor(batch.mesh,batch.vertices));if(lit)gl.uniform1i(u.shadowEnabled,1)},object:batch.castShadows?null:{castShadows:false},shadowOnly:batch.shadowOnly,castShadow:batch.castShadows});
   }
   view3d.lastInstanceStats={active:instancingActive,...stats};view3d.lastExactPoseStats=exactPoses.stats()}
  // Render all opaque geometry from the sun before drawing its lit version.
  // Reusing the exact draw commands ensures GLB animation, scale and affine
  // transforms cast in the same places that their meshes appear.
  const sortedOpaque=sortDrawEntries3d(opaqueDraws);opaqueDraws.length=0;opaqueDraws.push(...sortedOpaque);
  const lightFrame=shadowMap&&shadows3dEnabled()&&solar.intensity>.035&&solar.shadows!=='none'&&opaqueDraws.length
   ?sunShadowFrame3d(cam,solar.direction,sunShadowOptions):null;
  if(lightFrame){
   // Detach the previous frame's sampling binding before writing to this texture.
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
   gl.bindFramebuffer(gl.FRAMEBUFFER,shadowMap.framebuffer);
   gl.disable(gl.SCISSOR_TEST);
   gl.viewport(0,0,shadowMap.size,shadowMap.size);
   gl.depthMask(true);gl.disable(gl.BLEND);
   gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   shadowDrawing=true;gl.uniform1i(u.shadowPass,1);gl.uniform1i(u.shadowEnabled,0);
   gl.uniform3fv(u.shadowEye,lightFrame.eye);
   gl.uniform3fv(u.shadowRight,lightFrame.right);
   gl.uniform3fv(u.shadowUp,lightFrame.up);
   gl.uniform3fv(u.shadowForward,lightFrame.forward);
   gl.uniform1f(u.shadowExtent,lightFrame.extent);
   gl.uniform1f(u.shadowNear,lightFrame.near);
   gl.uniform1f(u.shadowFar,lightFrame.far);u.sunFrame=lightFrame;
   currentPass='shadow-sun';for(const entry of opaqueDraws)if(entry.castShadow!==false&&entry.inShadow!==false)entry.draw();
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   // Back to the live camera's Viewport Rect.
   gl.viewport(mainRect.x,mainRect.y,mainRect.width,mainRect.height);
   if(liveOutput&&!isFullViewport3d(liveOutput.rect)){gl.enable(gl.SCISSOR_TEST);gl.scissor(mainRect.x,mainRect.y,mainRect.width,mainRect.height)}
   gl.depthMask(true);gl.disable(gl.BLEND);
   shadowDrawing=false;gl.uniform1i(u.shadowPass,0);
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,shadowMap.texture);
   gl.uniform1i(u.shadowMap,5);
   gl.uniform1f(u.shadowTexel,1/shadowMap.size);
   gl.uniform1f(u.shadowBias,.0018);
   gl.uniform1i(u.shadowEnabled,1);shadowsLive=true;
   gl.activeTexture(gl.TEXTURE0);
  }
  // Point / Spot light shadows: each shadow view renders the casters in its reach into its atlas tile.
  if(localShadowAtlas&&localTiles.some(t=>t>=0)&&opaqueDraws.length){
   const views=lamps.flatMap((l,i)=>localShadowViews3d(l,localTiles[i]??-1));
   // All material primitives of an object share the same bounds in this pass.
   // Preserve the original per-object visibility test, including unbounded entries.
   const shadowBounds=new Map();
   const casters=opaqueDraws.filter(entry=>entry.castShadow!==false&&!entry.object?.lightType).map(entry=>{
    const object=entry.object;let sphere=null;
    if(object&&object.id!==undefined){
     if(!shadowBounds.has(object)){
      try{const b=objectBounds3d(object);sphere={c:[b.x,b.y,b.z],r:Math.hypot(b.w,b.h,b.d)/2}}catch{}
      shadowBounds.set(object,sphere);
     }
     sphere=shadowBounds.get(object);
    }
    if(object&&posedBounds.has(object)){
     const bound=posedBounds.get(object);
     return {entry,sphere:bound,faceSphere:bound};
    }
    // Only rigid, root-level primitives have a guaranteed authored-box bound.
    // Animated, parented, custom and batched geometry keeps the existing path.
    const simple=object&&!object.assetId&&!object.model3dId&&!object.terrainHeightfield&&!object.terrainScatter3d&&!object.cloth&&!object.textMesh&&!object.textMeshPro&&object.parentId==null&&!Array.isArray(object.worldMatrix3d)&&['cube','sphere','cylinder','capsule','cone'].includes(object.meshShape);
    // GLB vehicles/buildings get the same per-face culling as primitives,
    // from the authored bounds sphere (with margin). Socket/parented/
    // animated-character entries keep the conservative distance test only.
    const category=object?getAsset(object.assetId)?.category:null;
    const rigidGlb=object&&(object.model3dId||object.assetId)&&!object.socket3d&&object.parentId==null&&!Array.isArray(object.worldMatrix3d)&&!object.terrainHeightfield&&!object.cloth&&category!=='Characters'&&category!=='Monsters';
    return {entry,sphere:sphere||entry.boundsSphere||null,faceSphere:simple?sphere:rigidGlb?entry.boundsSphere||sphere:null};
   });
   gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
   gl.bindFramebuffer(gl.FRAMEBUFFER,localShadowAtlas.framebuffer);
   gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,localShadowAtlas.width,localShadowAtlas.height);
   gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   shadowDrawing=true;gl.uniform1i(u.shadowPass,1);gl.uniform1i(u.shadowEnabled,0);gl.uniform1i(u.shadowPerspective,1);gl.enable(gl.SCISSOR_TEST);
   const tile=localShadowAtlas.tile;
   currentPass='shadow-local';for(const view of views){
    const x=(view.tile%LOCAL_SHADOW_COLUMNS)*tile,y=Math.floor(view.tile/LOCAL_SHADOW_COLUMNS)*tile;
    gl.viewport(x,y,tile,tile);gl.scissor(x,y,tile,tile);
    gl.uniform3fv(u.shadowEye,view.eye);gl.uniform3fv(u.shadowRight,view.right);gl.uniform3fv(u.shadowUp,view.up);gl.uniform3fv(u.shadowForward,view.forward);
    gl.uniform1f(u.shadowFactor,view.factor);gl.uniform1f(u.shadowNear,view.near);gl.uniform1f(u.shadowFar,view.far);
    for(const {entry,sphere,faceSphere} of casters){if(sphere&&Math.hypot(sphere.c[0]-view.eye[0],sphere.c[1]-view.eye[1],sphere.c[2]-view.eye[2])>view.far+sphere.r)continue;if(faceSphere&&!shadowFaceContainsSphere3d(view,faceSphere))continue;entry.draw()}
   }
   gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.viewport(mainRect.x,mainRect.y,mainRect.width,mainRect.height);
   if(liveOutput&&!isFullViewport3d(liveOutput.rect)){gl.enable(gl.SCISSOR_TEST);gl.scissor(mainRect.x,mainRect.y,mainRect.width,mainRect.height)}
   shadowDrawing=false;gl.uniform1i(u.shadowPass,0);gl.uniform1i(u.shadowPerspective,0);if(shadowsLive)gl.uniform1i(u.shadowEnabled,1);
   // The sun's shadow lookup reads the same uniforms: give them back the sun's view, not the last cube face.
   {const f=u.sunFrame;if(f){gl.uniform3fv(u.shadowEye,f.eye);gl.uniform3fv(u.shadowRight,f.right);gl.uniform3fv(u.shadowUp,f.up);gl.uniform3fv(u.shadowForward,f.forward);gl.uniform1f(u.shadowExtent,f.extent);gl.uniform1f(u.shadowNear,f.near);gl.uniform1f(u.shadowFar,f.far)}}
   gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,localShadowAtlas.texture);gl.uniform1i(u.localShadowAtlas,8);
   gl.uniform1f(u.localShadowTexel,1/tile);gl.uniform1i(u.localShadows,1);gl.activeTexture(gl.TEXTURE0);
  }
  currentPass='main-opaque';for(const entry of opaqueDraws)if(!entry.shadowOnly)entry.draw();
  view3d.lastCullStats=cullStats;sweepTextMeshes();sweepTextPro();textProRenderer().beginFrame();
  transparentDraws.sort((a,b)=>b.depth-a.depth);
  currentPass='main-transparent';for(const entry of transparentDraws)entry.draw();currentPass='main-opaque';
  // Under a river or lake: the veil with light ripples over the whole view.
  if(view3d.underwater&&waterPass)waterPass.underwater({tint:view3d.underwater.tint,time:now/1000,depth:view3d.underwater.depth,aspect:mainRect.width/Math.max(1,mainRect.height),ice:view3d.underwater.ice});
  gl.depthMask(true);gl.disable(gl.BLEND);
  if(!state.playing)tickFxRuntime(state.entities.filter(o=>!hiddenInView.has(o.id)&&(o.fxEmitter?.preview||o.particleSystem?.preview)),dt,'3d');
  fxRenderer.draw(cam,w,h,state.playing?effectEntities:[],[mainRect.width,mainRect.height],hiddenInView);
  effectRenderer.draw(cam,effectEntities,[mainRect.width,mainRect.height],{dt,project:project3d});
  if((editorViewActive()||gameViewGizmos())&&!globalThis.__WARLIKE_BUILD__){gl.useProgram(program);bind(outline);for(const o of objects.filter(o=>state.selected.includes(o.id)&&hasObjectMesh3d(o))){const b=objectBounds3d(o);model([b.x,b.y,b.z],[b.w*1.03,b.h*1.03,b.d*1.03],[.32,1,.8,1],(o.rotation||0)*Math.PI/180,o);profileDraw(outline.count,'lines');gl.drawArrays(gl.LINES,0,outline.count)}}
  // Additional Unity cameras (independent), drawn in Depth order over the live
  // camera. Lower-Depth cameras only show where the live camera does not draw.
  if(cameraStack.length>1){
   const liveIndex=cameraStack.findIndex(c=>c.live),mainCam=cam;
   cameraStack.forEach((output,index)=>{
    if(output.live)return;
    const pose=sceneCameraView(output.entity,state.entities,{yaw:view3d.yaw,pitch:view3d.pitch});if(!pose)return;
    const rect=viewportPixels3d(output.rect,canvas.width,canvas.height);if(!rect.width||!rect.height)return;
    const below=liveIndex>=0&&index<liveIndex&&['skybox','solidColor'].includes(liveOutput.clearFlags);
    const bands=below?subtractRect(rect,mainRect):[rect];
    for(const band of bands){
     clearCameraAreaWith(gl,output,rect,band,solar,false);
     gl.useProgram(program);gl.uniform1i(u.shadowPass,0);
     passCamera=bindCamera(pose,rect.width/rect.height);
     gl.uniform3fv(u.flashPos,pose.eye);gl.uniform3fv(u.flashDir,pose.forward);
     currentPass='camera-stack';for(const entry of opaqueDraws)if(!entry.ghostShadow)entry.draw();
     const sorted=transparentDraws.map(entry=>({entry,d:V.dot(V.sub(entry.world,pose.eye),pose.forward)})).sort((a,b)=>b.d-a.d);
     for(const {entry} of sorted)entry.draw();
     gl.depthMask(true);gl.disable(gl.BLEND);
     fxRenderer.draw(pose,w,h,effectEntities,[rect.width,rect.height],hiddenInView);
     gl.depthMask(true);gl.disable(gl.BLEND);
    }
   });
   gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,canvas.width,canvas.height);
   gl.useProgram(program);cam=mainCam;
   passCamera=bindCamera(cam,w/h);gl.uniform3fv(u.flashPos,cam.eye);gl.uniform3fv(u.flashDir,cam.forward);
  }else if(liveOutput&&!isFullViewport3d(liveOutput.rect)){gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,canvas.width,canvas.height)}
  // Post-processing (Unity URP-style Volume stack) on the finished frame of every camera.
  {// The sun of the sky (below the horizon at night), not the lighting's direction, which never goes under it.
  const shafts=sunShafts3d(atmosphere.effects?.rays,atmosphere.sky?.sunDirection||atmosphere.solar.direction,view3d.lastCamera,canvas.width/Math.max(1,canvas.height),atmosphere.solar.color);view3d.lastShafts=shafts;view3d.lastSunDirection=atmosphere.sky?.sunDirection||atmosphere.solar.direction;view3d.lastPostApplied=postStack?.apply(volumeFrame.post,canvas.width,canvas.height,shafts)??false}
  // Target-only camera: reuse the existing material draw lists without ticking gameplay.
  // Read back at a bounded cadence; no UI planes are drawn into their own texture.
  if(secondaryDue&&secondaryCamera&&secondarySettings){
   const pose=sceneCameraView(secondaryCamera,state.entities,{yaw:view3d.yaw,pitch:view3d.pitch});
   if(pose){
    const previousCam=cam,{width:pw,height:ph}=secondarySettings;
    try{
     if(!secondaryTarget||secondaryTarget.width!==pw||secondaryTarget.height!==ph){
      releaseSecondaryTarget();
      const framebuffer=gl.createFramebuffer(),color=gl.createTexture(),depth=gl.createRenderbuffer();
      secondaryTarget={camera:secondaryCamera,framebuffer,color,depth,width:pw,height:ph,at:-Infinity,canvas:document.createElement('canvas'),bytes:new Uint8Array(pw*ph*4)};
      secondaryTarget.canvas.width=pw;secondaryTarget.canvas.height=ph;
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,color);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,pw,ph,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,pw,ph);
      gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Secondary camera framebuffer incomplete');
     }
     gl.bindFramebuffer(gl.FRAMEBUFFER,secondaryTarget.framebuffer);gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,pw,ph);
     gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(solar.sky[0],solar.sky[1],solar.sky[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     gl.useProgram(program);gl.uniform1i(u.shadowPass,0);cam=pose;
     passCamera=bindCamera(cam,pw/ph);gl.uniform3fv(u.flashPos,cam.eye);gl.uniform3fv(u.flashDir,cam.forward);
     currentPass='secondary';for(const entry of opaqueDraws)if(!entry.shadowOnly&&!entry.ghostShadow)entry.draw();
     const sorted=transparentDraws.filter(entry=>!entry.uiPlane).map(entry=>({entry,d:V.dot(V.sub(entry.world,cam.eye),cam.forward)})).sort((a,b)=>b.d-a.d);
     for(const {entry} of sorted)entry.draw();
     gl.readPixels(0,0,pw,ph,gl.RGBA,gl.UNSIGNED_BYTE,secondaryTarget.bytes);
     const ctx=secondaryTarget.canvas.getContext('2d'),image=ctx.createImageData(pw,ph);
     for(let y=0;y<ph;y++)image.data.set(secondaryTarget.bytes.subarray((ph-y-1)*pw*4,(ph-y)*pw*4),y*pw*4);
     ctx.putImageData(image,0,0);secondaryTarget.at=now;publishCameraRenderTexture3d(secondaryCamera,secondaryTarget.canvas);
    }catch(error){releaseSecondaryTarget();if(!view3d._secondaryErrorLogged){console.warn('[WarLike] Secondary camera render target',error);view3d._secondaryErrorLogged=true}}
    finally{
     cam=previousCam;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,canvas.width,canvas.height);gl.depthMask(true);gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
     passCamera=bindCamera(cam,w/h);gl.uniform3fv(u.flashPos,cam.eye);gl.uniform3fv(u.flashDir,cam.forward);
    }
   }else clearCameraRenderTexture3d();
  }
  // Render the selected Main Camera through the SAME WebGL material pipeline.
  // This is a 320x180 offscreen pass: no duplicate renderer, no editor layout change.
  // Throttled so large authored scenes remain responsive.
  if(!state.playing&&now-(view3d._cameraPreviewAt||0)>300){
   const selectedCamera=(timelinePreview.cameraId&&state.entities.find(o=>o.id===timelinePreview.cameraId&&o.sceneCamera3d))||state.entities.find(o=>state.selected.includes(o.id)&&o.sceneCamera3d);
   const preview=/** @type {HTMLCanvasElement|null} */(document.querySelector('.warlike-camera-frame-preview'));
   if(preview&&!preview.hidden&&selectedCamera?.sceneCamera3d?.showPreview!==false){
    const previewCam=sceneCameraView(selectedCamera,state.entities,{yaw:view3d.yaw,pitch:view3d.pitch});
    if(previewCam){
     try{
      const pw=preview.width,ph=preview.height;
      const previousCam=cam;
      let target=view3d._previewTarget;
      if(!target||target.width!==pw||target.height!==ph){
       if(target){gl.deleteFramebuffer(target.framebuffer);gl.deleteTexture(target.color);gl.deleteRenderbuffer(target.depth)}
       const framebuffer=gl.createFramebuffer(),color=gl.createTexture(),depth=gl.createRenderbuffer();
       gl.bindTexture(gl.TEXTURE_2D,color);
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,pw,ph,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
       gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
       gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,pw,ph);
       gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
       gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
       gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
       if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        throw Error('Camera Preview framebuffer incomplete');
       target=view3d._previewTarget={framebuffer,color,depth,width:pw,height:ph};
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,target.framebuffer);
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0,0,pw,ph);
      gl.depthMask(true);gl.disable(gl.BLEND);
      const output=cameraOutput3d(selectedCamera),rect={x:0,y:0,width:pw,height:ph};
       clearCameraAreaWith(gl,output,rect,rect,clearSolar,true);
       if(atmosphere.sky&&output.clearFlags==='skybox'&&previewCam.projection!=='orthographic')skyPass?.draw(atmosphere.sky,previewCam,pw/ph,{color:sceneFog.color,amount:skyHaze,top:sceneFog.falloff>0?.9:.25},atmosphere.effects?.clouds||null,cloudDrift3d(atmosphere.effects?.clouds,now/1000));
       gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(program);
      gl.uniform1i(u.shadowPass,0);
      cam=previewCam;
      passCamera=bindCamera(cam,pw/ph);
      gl.uniform3fv(u.flashPos,cam.eye);gl.uniform3fv(u.flashDir,cam.forward);
      // The draw closures contain GLB geometry, texture bindings, PBR settings
      // and the active material shaders. Keep the existing shadow/IBL uniforms.
      const hidden=editorHiddenInactiveIds(state.entities);
       const gameGeometry=entry=>!entry.shadowOnly&&!entry.ghostShadow&&(!entry.object||!hidden.has(entry.object.id)&&!entry.object._ghost&&entry.object!==view3d.assetPlacementPreview&&!((entry.object.lightType||entry.object.audioEnabled)&&!entry.object.assetId&&!entry.object.model3dId));
       currentPass='preview';for(const entry of opaqueDraws)if(gameGeometry(entry))entry.draw();
       gl.depthMask(true);gl.disable(gl.BLEND);
       const sorted=transparentDraws.filter(entry=>!entry.uiPlane&&gameGeometry(entry)).map(entry=>({entry,d:V.dot(V.sub(entry.world,cam.eye),cam.forward)})).sort((a,b)=>b.d-a.d);
       for(const {entry} of sorted)entry.draw();
      const bytes=new Uint8Array(pw*ph*4);
      gl.readPixels(0,0,pw,ph,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      const context=preview.getContext('2d');
      const image=context.createImageData(pw,ph);
      for(let y=0;y<ph;y++)image.data.set(bytes.subarray((ph-y-1)*pw*4,(ph-y)*pw*4),y*pw*4);
      context.putImageData(image,0,0);
      context.fillStyle='rgba(12,24,31,.85)';
      context.fillRect(0,0,pw,21);
      context.fillStyle='#e1eff4';context.font='11px system-ui';
      context.fillText('CAMERA · RENDU 3D',9,15);
      preview.dataset.liveRenderer='webgl';
      view3d._cameraPreviewAt=now;
      cam=previousCam;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.depthMask(true);gl.disable(gl.BLEND);
      gl.useProgram(program);
      passCamera=bindCamera(cam,w/h);
      gl.uniform3fv(u.flashPos,cam.eye);gl.uniform3fv(u.flashDir,cam.forward);
     }catch(/** @type {any} */error){
      cam=vp.camera();
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,canvas.width,canvas.height);
      delete preview.dataset.liveRenderer;
      if(!view3d._previewErrorLogged){console.warn('[WarLike] Camera Preview WebGL',error);view3d._previewErrorLogged=true}
     }
    }
   }
  }
  currentPass='main-opaque';
  view3d.lastRenderServerStats={governor:frameGovernor.stats(),policy:governorPolicy};
  view3d.lastPassStats={catalogSwaps,animatedSwaps,packedSavings,passes:runtimeProfiler.currentFrame?structuredClone(runtimeProfiler.currentFrame.passes||{}):{},opaqueEntries:opaqueDraws.length,transparentEntries:transparentDraws.length,secondaryDue,cameraStack:cameraStack.length,localShadowViews:localTiles.filter(t=>t>=0).length};
  endGpuProfile();endRenderProfile();finishProfile();
  if(captureFrame){const resolve=captureFrame;captureFrame=null;try{resolve(canvas.toDataURL('image/png'))}catch{resolve(null)}}
 }
 return true;
}

