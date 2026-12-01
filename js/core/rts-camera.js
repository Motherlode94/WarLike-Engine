// RTS extension · command camera. Pure maths, shared by the 2D and 3D views, the
// minimap and the tests. The camera scrolls with the arrow keys / WASD / ZQSD, at
// the edges of the screen and by dragging the middle button; the wheel zooms.
// It drives the view only when nothing else does: no playable character to follow
// and no Camera object in the scene.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));

export const defaultRtsCamera=()=>({enabled:true,speed:900,edgeScroll:true,startOnBase:true,zoom:0,distance:0});
export const rtsCameraLabels=Object.freeze({rtsCamera:{enabled:'Actif',speed:'Vitesse de défilement (pixels d’écran par seconde)',edgeScroll:'Défiler quand le pointeur touche un bord',startOnBase:'Commencer sur le quartier général du joueur',zoom:'Zoom de départ en 2D (0 = celui de la scène)',distance:'Distance de départ en 3D (m, 0 = celle de la vue)'}});
export const rtsZoomRange2d=Object.freeze([.04,2]);
export const rtsDistanceRange3d=Object.freeze([6,450]);
const usesExtension=o=>!!(o.rtsHeadquarters||o.rtsProduction||o.rtsHarvester||o.rtsMinimap);
// Settings of the command camera for a scene, or null when the scene has none.
// A scene that uses the RTS extension without a Camera component gets the defaults
// (start view unchanged); a component switched off means « no command camera ».
export function rtsCameraSettings(entities=[]){
 const owner=entities.find(o=>o&&o.enabled!==false&&o.rtsCamera&&typeof o.rtsCamera==='object');
 if(owner){const c=owner.rtsCamera;if(c.enabled===false)return null;return {speed:clamp(c.speed??900,50,6000),edgeScroll:c.edgeScroll!==false,startOnBase:c.startOnBase!==false,zoom:clamp(c.zoom??0,0,rtsZoomRange2d[1]),distance:clamp(c.distance??0,0,rtsDistanceRange3d[1])}}
 return entities.some(o=>o&&usesExtension(o))?{speed:900,edgeScroll:true,startOnBase:false,zoom:0,distance:0}:null;
}
// Direction asked by the player: x to the right, y towards the bottom of the screen, each -1, 0 or 1.
export function rtsPanDirection(keys,pointer=null,viewport=null,{edgeScroll=true,edge=14}={}){
 const has=key=>!!keys?.has?.(key);
 let x=Number(has('arrowright')||has('d'))-Number(has('arrowleft')||has('a')||has('q')),y=Number(has('arrowdown')||has('s'))-Number(has('arrowup')||has('w')||has('z'));
 if(edgeScroll&&pointer?.inside&&viewport&&viewport.width>edge*4&&viewport.height>edge*4){
  if(pointer.x<=edge)x-=1;else if(pointer.x>=viewport.width-edge)x+=1;
  if(pointer.y<=edge)y-=1;else if(pointer.y>=viewport.height-edge)y+=1;
 }
 return {x:Math.sign(x),y:Math.sign(y)};
}
const insideBounds=(point,bounds)=>bounds?{x:clamp(point.x,bounds.x,bounds.x+bounds.width),y:clamp(point.y,bounds.y,bounds.y+bounds.height)}:point;
// 2D: the camera is {x, y, zoom} with screen = world × zoom + (x, y).
export const rtsCenter2d=(camera,viewport)=>({x:(viewport.width/2-n(camera.x))/(n(camera.zoom,1)||1),y:(viewport.height/2-n(camera.y))/(n(camera.zoom,1)||1)});
export function centerRtsCamera2d(camera,point,viewport,bounds=null,zoom=null){
 const z=clamp(zoom||camera.zoom||1,rtsZoomRange2d[0],rtsZoomRange2d[1]),at=insideBounds(point,bounds);
 return {...camera,x:Math.round((viewport.width/2-at.x*z)*100)/100,y:Math.round((viewport.height/2-at.y*z)*100)/100,zoom:z};
}
export function stepRtsCamera2d(camera,direction,dt,viewport,bounds=null,{speed=900}={}){
 if(!direction?.x&&!direction?.y)return camera;
 const zoom=n(camera.zoom,1)||1,length=Math.hypot(direction.x,direction.y)||1,step=clamp(speed,50,6000)*clamp(dt,0,.1)/zoom/length,centre=rtsCenter2d(camera,viewport);
 return centerRtsCamera2d(camera,{x:centre.x+direction.x*step,y:centre.y+direction.y*step},viewport,bounds);
}
// Zoom around a screen point (the pointer), so what is under it stays under it.
export function zoomRtsCamera2d(camera,factor,anchor,viewport,bounds=null){
 const before=n(camera.zoom,1)||1,zoom=clamp(before*n(factor,1),rtsZoomRange2d[0],rtsZoomRange2d[1]);if(zoom===before)return camera;
 const world={x:(anchor.x-n(camera.x))/before,y:(anchor.y-n(camera.y))/before},next={...camera,zoom,x:anchor.x-world.x*zoom,y:anchor.y-world.y*zoom};
 return centerRtsCamera2d(next,rtsCenter2d(next,viewport),viewport,bounds,zoom);
}
// World rectangle seen by the 2D camera (drawn on the minimap).
export const rtsView2d=(camera,viewport)=>{const zoom=n(camera.zoom,1)||1;return {x:-n(camera.x)/zoom,y:-n(camera.y)/zoom,width:viewport.width/zoom,height:viewport.height/zoom}};
// 3D: the camera looks at a point of the ground (metres), from a distance, with a yaw.
export function stepRtsCamera3d(target,yaw,direction,dt,bounds=null,{speed=900,distance=25}={}){
 if(!direction?.x&&!direction?.y)return target;
 const length=Math.hypot(direction.x,direction.y)||1,step=clamp(speed,50,6000)/64*clamp(distance/22,.5,3.5)*clamp(dt,0,.1)/length,right=direction.x,forward=-direction.y;
 return centerRtsCamera3d(target,{x:(target[0]+(right*Math.cos(yaw)-forward*Math.sin(yaw))*step)*64,y:(target[2]+(-right*Math.sin(yaw)-forward*Math.cos(yaw))*step)*64},bounds);
}
// Looks at a scene point (scene units, as on the minimap).
export function centerRtsCamera3d(target,point,bounds=null){const at=insideBounds(point,bounds);return [at.x/64,n(target?.[1]),at.y/64]}
export const zoomRtsCamera3d=(distance,factor)=>clamp(n(distance,25)*n(factor,1),rtsDistanceRange3d[0],rtsDistanceRange3d[1]);
// Where the game starts when « Commencer sur le quartier général » is on: the first
// finished headquarters of the player's team, else null (view unchanged).
export function rtsStartPoint(entities,team='player',teamOf=o=>String(o?.aiFaction||(o?.team??(o?.ai?.enabled?'enemy':'player')))){
 const base=entities.find(o=>o&&o.enabled!==false&&o.rtsHeadquarters&&o.rtsHeadquarters.enabled!==false&&teamOf(o)===team&&!(o.rtsConstruction&&n(o.rtsConstruction.progress)<1));
 return base?{x:n(base.x)+n(base.w,32)/2,y:n(base.y)+n(base.depth3d??base.h,32)/2}:null;
}
