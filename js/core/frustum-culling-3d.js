// Frustum culling for the 3D renderer (Unity: Camera frustum culling).
// Pure maths over the renderer's camera convention: eye + right/up/forward basis,
// vertical field of view, near/far clip, optional orthographic Size.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const MIN_PIXEL_RADIUS=.75;
const finite3=v=>Array.isArray(v)&&v.length>=3&&Number.isFinite(v[0])&&Number.isFinite(v[1])&&Number.isFinite(v[2]);

// Bounding sphere of a rendered object. `bounds` is its centre and size in world
// units; `affine` is the optional parent correction matrix (column-major 4×4)
// the vertex shader applies on top. The margin covers animated poses and
// decorations that reach slightly outside the authored box.
export function cullSphere3d(bounds,affine=null,margin=1.5){
 let center=[Number(bounds?.x),Number(bounds?.y),Number(bounds?.z)];
 let radius=Math.hypot(Number(bounds?.w),Number(bounds?.h),Number(bounds?.d))/2;
 if(!finite3(center)||!Number.isFinite(radius))return null;
 if(affine){
  if(!Array.isArray(affine)&&!ArrayBuffer.isView(affine)||affine.length<16)return null;
  const [x,y,z]=center;
  center=[0,1,2].map(i=>affine[i]*x+affine[i+4]*y+affine[i+8]*z+affine[i+12]);
  const scale=Math.max(Math.hypot(affine[0],affine[1],affine[2]),Math.hypot(affine[4],affine[5],affine[6]),Math.hypot(affine[8],affine[9],affine[10]));
  radius*=scale;
  if(!finite3(center)||!Number.isFinite(radius))return null;
 }
 return {center,radius:radius*margin+.5};
}

// True when the sphere may be visible. An unusable camera or sphere is never
// culled: drawing too much is harmless, hiding an object is a bug.
export function sphereInFrustum3d(camera,aspect,sphere,pixelHeight=0){
 if(!sphere||!finite3(camera?.eye)||!finite3(camera.forward)||!finite3(camera.right)||!finite3(camera.up)||!(aspect>0))return true;
 const rel=[sphere.center[0]-camera.eye[0],sphere.center[1]-camera.eye[1],sphere.center[2]-camera.eye[2]],r=sphere.radius;
 const depth=dot(rel,camera.forward),near=camera.nearClip||.1,far=camera.farClip||300;
 if(depth<near-r||depth>far+r)return false;
 const x=Math.abs(dot(rel,camera.right)),y=Math.abs(dot(rel,camera.up));
 if(camera.projection==='orthographic'){
  const size=Math.max(.01,Number(camera.orthographicSize)||5);
  if(pixelHeight>0&&r/size*pixelHeight/2<MIN_PIXEL_RADIUS)return false;
  return y<=size+r&&x<=size*aspect+r;
 }
 const tanY=Math.tan((camera.fieldOfView||60)*Math.PI/360),tanX=tanY*aspect;
 if(!(tanY>0)||!Number.isFinite(tanX))return true;
 // Smaller than about a pixel on screen: it can no longer be seen (the sphere already carries a safety margin).
 if(pixelHeight>0&&depth>0&&r/(depth*tanY)*pixelHeight/2<MIN_PIXEL_RADIUS)return false;
 return y<=depth*tanY+r*Math.hypot(1,tanY)&&x<=depth*tanX+r*Math.hypot(1,tanX);
}

// True when the sphere lies inside the sun's orthographic shadow volume: such an
// object can cast a shadow into view even when it is itself off screen.
export function sphereInShadowFrame3d(frame,sphere){
 if(!frame||!sphere)return false;
 if(!finite3(frame.eye)||!finite3(frame.forward)||!finite3(frame.right)||!finite3(frame.up)||!(frame.extent>0))return true;
 const rel=[sphere.center[0]-frame.eye[0],sphere.center[1]-frame.eye[1],sphere.center[2]-frame.eye[2]],r=sphere.radius;
 const depth=dot(rel,frame.forward);
 return Math.abs(dot(rel,frame.right))<=frame.extent+r&&Math.abs(dot(rel,frame.up))<=frame.extent+r&&depth>=(frame.near??0)-r&&depth<=(frame.far??Infinity)+r;
}

// 'visible' · 'shadow' (off screen but may cast a visible shadow) · 'culled'.
export function cullState3d(camera,aspect,sphere,shadowFrame=null,castsShadows=true,pixelHeight=0){
 if(sphereInFrustum3d(camera,aspect,sphere,pixelHeight))return 'visible';
 return shadowFrame&&castsShadows&&sphereInShadowFrame3d(shadowFrame,sphere)?'shadow':'culled';
}

// Radius of the sphere on screen, in pixels (Infinity when the camera or sphere is unusable, so nothing is ever reduced by mistake).
export function screenRadiusPixels3d(camera,sphere,pixelHeight){
 if(!sphere||!(pixelHeight>0)||!finite3(camera?.eye)||!finite3(camera.forward)||!finite3(sphere.center))return Infinity;
 const r=sphere.radius,ortho=Number(camera.orthographicSize);
 if(camera.projection==='orthographic'&&ortho>0)return r/ortho*pixelHeight/2;
 const depth=dot([sphere.center[0]-camera.eye[0],sphere.center[1]-camera.eye[1],sphere.center[2]-camera.eye[2]],camera.forward);
 const tanY=Math.tan((Number(camera.fieldOfView)||60)*Math.PI/360);
 if(!(depth>0)||!(tanY>0))return Infinity;
 return r/(depth*tanY)*pixelHeight/2;
}
// A character that covers few pixels does not need a new skeleton pose every image: 1 image in N is enough.
export function skinUpdateInterval3d(radiusPixels){return radiusPixels<24?4:radiusPixels<60?2:1}

// Coalesce neighbouring visible tiles. Other camera and light passes keep the full buffer.
export function terrainDrawRanges3d(tiles,offset,visible,draw){
 let first=0,count=0;
 for(const t of tiles){
  if(!visible({center:[t.x+offset[0],t.y+offset[1],t.z+offset[2]],radius:t.radius}))continue;
  if(count&&t.first!==first+count){draw(first,count);count=0}
  if(!count)first=t.first;
  count+=t.count;
 }
 if(count)draw(first,count);
}

// Road vertices are ordered along the spline. Keep complete triangles together.
export function roadDrawTiles3d(data,compact=false){
 const size=compact?24:768;
 const tiles=[];
 for(let first=0;first<data.length/6;first+=size){
  const count=Math.min(size,data.length/6-first);
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=first*6;i<(first+count)*6;i+=6){
   x0=Math.min(x0,data[i]);x1=Math.max(x1,data[i]);
   y0=Math.min(y0,data[i+1]);y1=Math.max(y1,data[i+1]);
   z0=Math.min(z0,data[i+2]);z1=Math.max(z1,data[i+2]);
  }
  tiles.push({first,count,x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,radius:Math.hypot(x1-x0,y1-y0,z1-z0)/2+.01});
 }
 return tiles;
}

// Reuse the index stream until a tile enters or leaves the view.
export function updateTileIndices3d(stream,ranges){
 if(stream.ranges?.length===ranges.length&&ranges.every((n,i)=>n===stream.ranges[i]))return false;
 stream.ranges=ranges;
 let count=0;
 for(let i=0;i<ranges.length;i+=2){
  const first=ranges[i],end=first+ranges[i+1];
  for(let n=first;n<end;n++)stream.indices[count++]=n;
 }
 stream.count=count;
 return true;
}
