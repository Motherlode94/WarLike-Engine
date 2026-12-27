// Game camera for the 2D Web runtime. Shares scene data with WarLike Editor.
// Existing scenes without a Camera2D retain the legacy player-follow settings.
//
// Unity parity:
// - sizeMode 'orthographic': like Camera.orthographicSize, the visible world
//   height is 2 × orthographicSize whatever the window; width follows aspect.
// - sizeMode absent or 'legacyZoom': the old behaviour (zoom = screen pixels per
//   world unit, so a bigger window shows more world). Kept for saved projects.
// - pixelPerfectCamera2d: Unity's Pixel Perfect Camera (Assets PPU, Reference
//   Resolution, Crop Frame, Grid Snapping, integer pixel ratio).
import {underInactiveParent} from './active-hierarchy.js';
import {sceneIsIsometric2d} from './isometric-2d.js';
import {hasTag} from './object-tags.js';
import {strategyState2d,defaultStrategyCamera2d} from './strategy-camera.js';
const num=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const defaultSceneCamera2d=()=>({
 enabled:true,priority:0,mode:'follow',targetId:0,
 sizeMode:'orthographic',orthographicSize:360,zoom:1,
 followSharpness:9,offsetX:0,offsetY:0,pixelPerfect:false,
 // Follow framing (Cinemachine-like, all genres): 0 / off keeps the plain follow of older scenes.
 deadZoneWidth:0,deadZoneHeight:0,lookAheadX:0,lookAheadY:0,lookAheadSharpness:4,
 boundsEnabled:false,boundsMinX:0,boundsMinY:0,boundsMaxX:1920,boundsMaxY:1080,
 backgroundMode:'legacy',backgroundImage:'',backgroundFit:'cover',backgroundLayers:[],backgroundColor:'#87bce8',backgroundBottomColor:'#dcefff',
 sortMode:'default',
 // ISO.08: only read in mode 'strategy'.
 ...defaultStrategyCamera2d()
});
// Sprite draw order chosen on the active Camera 2D, like Unity's Transparency Sort Mode.
// 'default' (or absent, as in every scene saved before this setting): scene order. 'yAxis': Y-sort.
export const spriteSortModes2d=Object.freeze(['default','yAxis','sceneOrder']);
// 'default' sorts by Y as soon as the scene has an isometric tilemap (no older scene has one, so
// their order is unchanged); 'sceneOrder' keeps the scene order even then.
export const ySortActive2d=(entities=[])=>{const mode=activeSceneCamera2d(entities)?.camera2d?.sortMode;return mode==='yAxis'||mode!=='sceneOrder'&&sceneIsIsometric2d(entities)};
export const defaultPixelPerfectCamera2d=()=>({
 enabled:true,assetsPPU:1,refResolutionX:320,refResolutionY:180,
 cropFrame:'none',gridSnapping:'pixelSnapping'
});
export const cropFrameModes2d=Object.freeze(['none','pillarbox','letterbox','windowbox','stretchFill']);
export const gridSnappingModes2d=Object.freeze(['none','pixelSnapping','upscaleRenderTexture']);
export function activeSceneCamera2d(entities=[]){
 return entities.filter(o=>o&&o.camera2d&&o.camera2d.enabled!==false&&o.enabled!==false&&!underInactiveParent(o,entities))
  .sort((a,b)=>num(b.camera2d.priority)-num(a.camera2d.priority)||a.id-b.id)[0]||null;
}
export function targetForCamera2d(camera,entities=[]){
 const id=num(camera?.camera2d?.targetId,0);
 return entities.find(o=>o!==camera&&id>0&&o.id===id)||
  entities.find(o=>o!==camera&&hasTag(o,'Player'))||
  entities.find(o=>o!==camera&&(o.type==='player'||o.playable2d===true))||null;
}
// Size giving the same framing as a legacy zoom at the given viewport height.
export const orthographicSizeForLegacyZoom=(zoom,viewportHeight)=>Math.round(Math.max(1,num(viewportHeight,720))/(2*clamp(num(zoom,1),.04,5))*100)/100;
export const usesOrthographicSize2d=settings=>settings?.sizeMode==='orthographic';
const pixelPerfectSettings=camera=>{
 const p=camera?.pixelPerfectCamera2d;if(!p||p.enabled===false)return null;
 return {assetsPPU:clamp(num(p.assetsPPU,1),.01,1000),refW:Math.max(1,Math.round(num(p.refResolutionX,320))),refH:Math.max(1,Math.round(num(p.refResolutionY,180))),
  cropFrame:cropFrameModes2d.includes(p.cropFrame)?p.cropFrame:'none',gridSnapping:gridSnappingModes2d.includes(p.gridSnapping)?p.gridSnapping:'none'};
};
// Output geometry of the camera on screen, in CSS pixels: zoom (screen px per
// world unit), the visible rectangle (crop bars outside it) and the integer
// pixel ratio of a Pixel Perfect Camera (device pixels per art pixel).
export function cameraLayout2d(camera,viewport){
 const width=num(viewport?.width),height=num(viewport?.height);
 if(!camera?.camera2d||!(width>0)||!(height>0))return null;
 const settings=camera.camera2d,dpr=clamp(num(viewport.pixelRatio,1),.25,8);
 const full={x:0,y:0,width,height};
 const pp=pixelPerfectSettings(camera);
 if(pp){
  const deviceW=width*dpr,deviceH=height*dpr;
  const fit=Math.min(deviceW/pp.refW,deviceH/pp.refH);
  if(pp.cropFrame==='stretchFill'){
   // Stretch Fill: the reference frame scaled (non-integer) to fit, aspect kept.
   const w=pp.refW*fit/dpr,h=pp.refH*fit/dpr;
   return {zoom:fit*pp.assetsPPU/dpr,rect:{x:(width-w)/2,y:(height-h)/2,width:w,height:h},pixelRatio:fit,pixelPerfect:pp};
  }
  const ratio=Math.max(1,Math.floor(fit+1e-9));
  const cropX=pp.cropFrame==='pillarbox'||pp.cropFrame==='windowbox',cropY=pp.cropFrame==='letterbox'||pp.cropFrame==='windowbox';
  const w=cropX?Math.min(width,pp.refW*ratio/dpr):width,h=cropY?Math.min(height,pp.refH*ratio/dpr):height;
  return {zoom:ratio*pp.assetsPPU/dpr,rect:{x:(width-w)/2,y:(height-h)/2,width:w,height:h},pixelRatio:ratio,pixelPerfect:pp};
 }
 if(usesOrthographicSize2d(settings)){
  const size=clamp(num(settings.orthographicSize,360),.5,100000);
  return {zoom:height/(2*size),rect:full,pixelRatio:null,pixelPerfect:null};
 }
 return {zoom:clamp(num(settings.zoom,1),.04,5),rect:full,pixelRatio:null,pixelPerfect:null};
}
// Visible world size for the editor bounds and tests.
export function cameraWorldSize2d(camera,viewport){
 const layout=cameraLayout2d(camera,viewport);if(!layout)return null;
 return {width:layout.rect.width/layout.zoom,height:layout.rect.height/layout.zoom};
}
export function cameraView2d(camera,entities,viewport,dt,{snap=false,previous=null}={}){
 const layout=cameraLayout2d(camera,viewport);if(!layout)return null;
 const settings=camera.camera2d;let zoom=layout.zoom;
 let cx=num(camera.x)+num(camera.w)/2,cy=num(camera.y)+num(camera.h)/2;
 // ISO.08 « Stratégie (RTS) » : centre and zoom moved by the player (strategy-camera.js).
 if(settings.mode==='strategy'){const st=strategyState2d(camera);cx=st.x;cy=st.y;zoom*=st.zoom}
 if(settings.mode==='follow'){
  const player=targetForCamera2d(camera,entities);
  if(player){cx=num(player.x)+num(player.w)/2;cy=num(player.y)+num(player.h)/2;}
 }
 const centerX=layout.rect.x+layout.rect.width/2,centerY=layout.rect.y+layout.rect.height/2;
 // A zoom change (window resize, size edit) re-centres immediately.
 const sameZoom=previous&&Math.abs(num(previous.zoom)-zoom)<1e-9;
 // Follow framing: dead zone, look-ahead (world units, relative to the previous frame) and world
 // bounds. Every setting at 0 / off gives exactly the plain follow.
 let framing=null;
 if(settings.mode==='follow'){
  const targetX=cx,targetY=cy,prev=sameZoom&&!snap?previous?.framing:null;
  const dzw=Math.max(0,num(settings.deadZoneWidth)),dzh=Math.max(0,num(settings.deadZoneHeight));
  let fx=targetX,fy=targetY;
  if(prev){if(dzw>0)fx=clamp(num(prev.focusX,targetX),targetX-dzw/2,targetX+dzw/2);if(dzh>0)fy=clamp(num(prev.focusY,targetY),targetY-dzh/2,targetY+dzh/2);}
  const ax=num(settings.lookAheadX),ay=num(settings.lookAheadY);let lookX=0,lookY=0;
  if((ax||ay)&&prev&&dt>0){
   const vx=(targetX-num(prev.targetX,targetX))/dt,vy=(targetY-num(prev.targetY,targetY))/dt,moving=12;
   const wantX=Math.abs(vx)>moving?Math.sign(vx)*ax:num(prev.lookX),wantY=Math.abs(vy)>moving?Math.sign(vy)*ay:num(prev.lookY);
   const t=1-Math.exp(-clamp(num(settings.lookAheadSharpness,4),0,60)*dt);
   lookX=num(prev.lookX)+(wantX-num(prev.lookX))*t;lookY=num(prev.lookY)+(wantY-num(prev.lookY))*t;
  }
  // The state carried to the next frame exists only when a framing setting is on: views of older
  // scenes keep their {x,y,zoom} shape.
  if(dzw||dzh||ax||ay)framing={targetX,targetY,focusX:fx,focusY:fy,lookX,lookY};
  cx=fx+lookX;cy=fy+lookY;
 }
 cx+=num(settings.offsetX);cy+=num(settings.offsetY);
 // World bounds (Cinemachine Confiner): the visible rectangle stays inside; a smaller area is centred.
 const confine=(x,y)=>{
  if(settings.mode!=='follow'||!settings.boundsEnabled)return [x,y];
  const minX=num(settings.boundsMinX),minY=num(settings.boundsMinY),maxX=num(settings.boundsMaxX),maxY=num(settings.boundsMaxY);
  if(!(maxX>minX&&maxY>minY))return [x,y];
  const halfW=layout.rect.width/zoom/2,halfH=layout.rect.height/zoom/2;
  return [maxX-minX<=halfW*2?(minX+maxX)/2:clamp(x,minX+halfW,maxX-halfW),maxY-minY<=halfH*2?(minY+maxY)/2:clamp(y,minY+halfH,maxY-halfH)];
 };
 [cx,cy]=confine(cx,cy);
 const desiredX=centerX-cx*zoom,desiredY=centerY-cy*zoom;
 const sharpness=clamp(num(settings.followSharpness,9),0,60);
 const factor=snap||!previous||settings.mode!=='follow'?1:1-Math.exp(-sharpness*Math.max(0,dt));
 let x=previous&&sameZoom?num(previous.x)+(desiredX-num(previous.x))*factor:desiredX;
 let y=previous&&sameZoom?num(previous.y)+(desiredY-num(previous.y))*factor:desiredY;
 // The damping must not carry the view outside the bounds either.
 if(settings.mode==='follow'&&settings.boundsEnabled){const [bx,by]=confine((centerX-x)/zoom,(centerY-y)/zoom);x=centerX-bx*zoom;y=centerY-by*zoom;}
 const pp=layout.pixelPerfect,dpr=clamp(num(viewport.pixelRatio,1),.25,8);
 if(pp&&pp.gridSnapping!=='none'&&pp.cropFrame!=='stretchFill'){
  // Snap the camera to the art-pixel grid: whole art pixels on screen.
  const step=layout.pixelRatio/dpr;x=Math.round(x/step)*step;y=Math.round(y/step)*step;
 }else if(settings.pixelPerfect){x=Math.round(x);y=Math.round(y);}
 return framing?{x,y,zoom,framing}:{x,y,zoom};
}
// Last layout used by Play, read by the renderer for crop bars and upscaling.
export const cameraOutput2d={layout:null,cameraId:null};
export function setCameraOutput2d(camera,layout){cameraOutput2d.layout=layout||null;cameraOutput2d.cameraId=camera?.id??null}
export function clearCameraOutput2d(){cameraOutput2d.layout=null;cameraOutput2d.cameraId=null}
let lowRes=null;
// Applied after the world is drawn and before the HUD, like Unity's crop frame
// and Upscale Render Texture. ctx is in CSS pixels with a device-pixel scale.
export function applyCameraOutput2d(ctx,width,height,{canvas=ctx?.canvas,documentRef=globalThis.document}={}){
 const layout=cameraOutput2d.layout;if(!layout||!ctx)return false;
 const pp=layout.pixelPerfect,r=layout.rect;
 if(pp?.gridSnapping==='upscaleRenderTexture'&&pp.cropFrame!=='stretchFill'&&canvas&&documentRef?.createElement){
  const dpr=canvas.width/Math.max(1,width),ratio=Math.max(1,layout.pixelRatio);
  const sx=Math.round(r.x*dpr),sy=Math.round(r.y*dpr),sw=Math.max(1,Math.round(r.width*dpr)),sh=Math.max(1,Math.round(r.height*dpr));
  const lw=Math.max(1,Math.round(sw/ratio)),lh=Math.max(1,Math.round(sh/ratio));
  lowRes??=documentRef.createElement('canvas');
  if(lowRes.width!==lw||lowRes.height!==lh){lowRes.width=lw;lowRes.height=lh}
  const low=lowRes.getContext('2d');
  if(low){
   low.imageSmoothingEnabled=false;low.clearRect(0,0,lw,lh);low.drawImage(canvas,sx,sy,sw,sh,0,0,lw,lh);
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(lowRes,0,0,lw,lh,sx,sy,lw*ratio,lh*ratio);ctx.restore();
  }
 }
 if(r.x>0||r.y>0||r.width<width||r.height<height){
  ctx.save();ctx.fillStyle='#000';
  ctx.fillRect(0,0,width,r.y);ctx.fillRect(0,r.y+r.height,width,height-r.y-r.height);
  ctx.fillRect(0,r.y,r.x,r.height);ctx.fillRect(r.x+r.width,r.y,width-r.x-r.width,r.height);
  ctx.restore();
 }
 return true;
}

// Camera clear is independent of the editor theme, and opt-in for older scenes.
export function drawCameraBackground2d(ctx,camera,width,height,{resolveImage,view,elapsed=0}={}){
 const settings=camera?.camera2d,mode=settings?.backgroundMode;
 if(!['solid','gradient','image','parallax'].includes(mode)||width<=0||height<=0)return false;
 const color=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
 ctx.save();const top=color(settings.backgroundColor,'#87bce8');
 if(mode==='gradient'){const gradient=ctx.createLinearGradient(0,0,0,height);gradient.addColorStop(0,top);gradient.addColorStop(1,color(settings.backgroundBottomColor,'#dcefff'));ctx.fillStyle=gradient}else ctx.fillStyle=top;
 ctx.fillRect(0,0,width,height);
 if(mode==='image'&&settings.backgroundImage){const img=resolveImage?.(settings.backgroundImage);if(img?.complete&&img.naturalWidth&&img.naturalHeight){const r=backgroundImageRect2d(img.naturalWidth,img.naturalHeight,width,height,settings.backgroundFit);ctx.drawImage(img,r.x,r.y,r.w,r.h)}}
 if(mode==='parallax')drawParallaxLayers2d(ctx,settings.backgroundLayers,width,height,{resolveImage,view,elapsed});
 ctx.restore();return true;
}

export function backgroundImageRect2d(iw,ih,w,h,fit='cover'){
 if(fit==='stretch')return {x:0,y:0,w,h};
 const scale=(fit==='contain'?Math.min:Math.max)(w/iw,h/ih),dw=iw*scale,dh=ih*scale;return {x:(w-dw)/2,y:(h-dh)/2,w:dw,h:dh};
}

export function drawParallaxLayers2d(ctx,layers,width,height,{resolveImage,view,elapsed=0}={}){
 if(!Array.isArray(layers))return;
 for(const layer of layers.slice(0,8)){
  if(!layer||layer.enabled===false)continue;const img=resolveImage?.(layer.image);if(!img?.complete||!img.naturalWidth||!img.naturalHeight)continue;
  const r=backgroundImageRect2d(img.naturalWidth,img.naturalHeight,width,height,layer.fit),fx=clamp(num(layer.factorX,.2),-2,2),fy=clamp(num(layer.factorY,0),-2,2);
  const dx=num(view?.x)*fx+num(layer.offsetX)+num(layer.scrollX)*elapsed,dy=num(view?.y)*fy+num(layer.offsetY)+num(layer.scrollY)*elapsed;
  ctx.save();ctx.globalAlpha*=clamp(num(layer.opacity,1),0,1);for(const tile of backgroundTiles2d({x:r.x+dx,y:r.y+dy,w:r.w,h:r.h},width,height,layer.repeatX,layer.repeatY))ctx.drawImage(img,tile.x,tile.y,tile.w,tile.h);ctx.restore();
 }
}

export function backgroundTiles2d(rect,width,height,repeatX=false,repeatY=false){
 if(!Number.isFinite(rect.w)||!Number.isFinite(rect.h)||rect.w<=0||rect.h<=0)return [];
 const start=(v,size,repeat)=>repeat?((v%size)+size)%size-size:v;
 const x=start(rect.x,rect.w,repeatX),y=start(rect.y,rect.h,repeatY),tiles=[];
 for(let j=0;j<(repeatY?Math.min(128,Math.ceil((height-y)/rect.h)):1);j++)for(let i=0;i<(repeatX?Math.min(128,Math.ceil((width-x)/rect.w)):1);i++){if(tiles.length>=4096)return tiles;tiles.push({x:x+i*rect.w,y:y+j*rect.h,w:rect.w,h:rect.h})}return tiles;
}
