// @ts-check
// Unity Canvas « World Space »: the canvas is a rectangle placed in the scene (position and rotation of its
// GameObject, worldScale metres per canvas pixel). Its four corners are projected with the view's camera and
// the UI is drawn with a CSS perspective transform, so it stays clickable in Play.
import {euler,rotateVec} from './script-api-unity.js';

/** @typedef {{x:number,y:number}} P */
/** @typedef {{mode?:string,width:number,height:number,camera2d?:{x:number,y:number,zoom:number}|null,camera3d?:any}} WorldView */

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const sub=(/** @type {number[]} */a,/** @type {number[]} */b)=>a.map((x,i)=>x-b[i]);
const dot=(/** @type {number[]} */a,/** @type {number[]} */b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

/** Same projection as the 3D viewport (perspective or orthographic camera pose). @param {number[]} p @param {any} cam @param {number} width @param {number} height @returns {P|null} */
export function projectPoint3d(p,cam,width,height){
 if(!cam?.eye||!cam.forward||!cam.right||!cam.up)return null;
 const rel=sub(p,cam.eye),d=dot(rel,cam.forward);
 if(cam.projection==='orthographic'){if(d<=0)return null;const k=height/(2*Math.max(.01,n(cam.orthographicSize,5)));return {x:width/2+dot(rel,cam.right)*k,y:height/2-dot(rel,cam.up)*k}}
 if(d<=.1)return null;const f=1/Math.tan(n(cam.fieldOfView,60)*Math.PI/360);
 return {x:width/2+dot(rel,cam.right)*f*height/(2*d),y:height/2-dot(rel,cam.up)*f*height/(2*d)};
}

/**
 * Screen corners of a World Space canvas: top-left, top-right, bottom-right, bottom-left; null when it is
 * behind the camera or no camera is known.
 * @param {any} canvas the Canvas GameObject @param {number[]} size canvas size in canvas pixels @param {WorldView} view
 * @returns {P[]|null}
 */
export function worldCanvasQuad(canvas,size,view){
 const scale=n(canvas.uiCanvas?.worldScale,.01),[w,h]=size;
 if(view.mode==='3d'){
  const c=[n(canvas.x)/64,n(canvas.elevation3d),n(canvas.y)/64],q=euler(n(canvas.rotationX3d),n(canvas.rotation),n(canvas.rotationZ3d));
  const r=rotateVec(q,{x:1,y:0,z:0}),u=rotateVec(q,{x:0,y:1,z:0}),R=[r.x,r.y,r.z].map(v=>v*w*scale/2),U=[u.x,u.y,u.z].map(v=>v*h*scale/2);
  const corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([sx,sy])=>[0,1,2].map(i=>c[i]+R[i]*sx+U[i]*sy));
  const out=corners.map(p=>projectPoint3d(p,view.camera3d,view.width,view.height));
  return out.every(Boolean)?/** @type {P[]} */(out):null;
 }
 const cam=view.camera2d;if(!cam)return null;
 const W=w*scale*64,H=h*scale*64,a=n(canvas.rotation)*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a),zoom=n(cam.zoom,1);
 return [[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]].map(([x,y])=>({x:(n(canvas.x)+x*cos-y*sin)*zoom+n(cam.x),y:(n(canvas.y)+x*sin+y*cos)*zoom+n(cam.y)}));
}

/**
 * CSS matrix3d that maps the rectangle 0..w × 0..h onto a screen quad (projective transform).
 * @param {number} w @param {number} h @param {P[]} quad top-left, top-right, bottom-right, bottom-left
 */
export function quadMatrix3d(w,h,quad){
 const [p0,p1,p2,p3]=quad;
 const dx1=p1.x-p2.x,dx2=p3.x-p2.x,dx3=p0.x-p1.x+p2.x-p3.x,dy1=p1.y-p2.y,dy2=p3.y-p2.y,dy3=p0.y-p1.y+p2.y-p3.y;
 let g=0,hh=0;const den=dx1*dy2-dx2*dy1;
 if(Math.abs(dx3)>1e-9||Math.abs(dy3)>1e-9){if(Math.abs(den)<1e-12)return null;g=(dx3*dy2-dx2*dy3)/den;hh=(dx1*dy3-dx3*dy1)/den}
 const a=p1.x-p0.x+g*p1.x,b=p3.x-p0.x+hh*p3.x,c=p0.x,d=p1.y-p0.y+g*p1.y,e=p3.y-p0.y+hh*p3.y,f=p0.y;
 const m=[a/w,d/w,0,g/w,b/h,e/h,0,hh/h,0,0,1,0,c,f,0,1];
 return m.every(Number.isFinite)?'matrix3d('+m.map(v=>+v.toFixed(8)).join(',')+')':null;
}
