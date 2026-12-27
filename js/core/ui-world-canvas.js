// @ts-check
// Unity Canvas « World Space »: the canvas is a rectangle placed in the scene (position and rotation of its
// GameObject, worldScale metres per canvas pixel). Its four corners are projected with the view's camera and
// the UI is drawn with a CSS perspective transform, so it stays clickable in Play.
import {rotationQuaternion3d} from './collider-3d.js';

/** @typedef {{x:number,y:number}} P */
/** @typedef {{mode?:string,width:number,height:number,camera2d?:{x:number,y:number,zoom:number}|null,camera3d?:any}} WorldView */

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const sub=(/** @type {number[]} */a,/** @type {number[]} */b)=>a.map((x,i)=>x-b[i]);
const dot=(/** @type {number[]} */a,/** @type {number[]} */b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
/** Rotates v by the quaternion q. @param {{x:number,y:number,z:number,w:number}} q @param {number[]} v */
const rotate=(q,v)=>{const [x,y,z]=v,tx=2*(q.y*z-q.z*y),ty=2*(q.z*x-q.x*z),tz=2*(q.x*y-q.y*x);return [x+q.w*tx+q.y*tz-q.z*ty,y+q.w*ty+q.z*tx-q.x*tz,z+q.w*tz+q.x*ty-q.y*tx]};
/** Centre of a World Space canvas in 2D (scene pixels): the centre of its GameObject. @param {any} o */
export const worldCanvasCenter2d=o=>({x:n(o.x)+n(o.w)/2,y:n(o.y)+n(o.h)/2});
/** Centre in 3D (metres): the centre of the GameObject's bounds, where the 3D renderer draws it. @param {any} o */
export const worldCanvasCenter3d=o=>[(n(o.x)+n(o.w)/2)/64,Math.max(.2,n(o.h)/64)/2+n(o.elevation3d),(n(o.y)+n(o.depth3d,n(o.h))/2)/64];
/** The canvas's right and up axes in 3D, turned like the renderer turns the object. @param {any} o */
// The scene's cameras see +X on their left when they look along +Z: like Unity, a canvas reads the right way
// round when its forward (+Z) points away from the viewer, so its right axis is the object's -X.
export const worldCanvasAxes3d=o=>{const q=rotationQuaternion3d(o);return {right:rotate(q,[-1,0,0]),up:rotate(q,[0,1,0])}};

/** Same projection as the 3D viewport (perspective or orthographic camera pose). @param {number[]} p @param {any} cam @param {number} width @param {number} height @returns {P|null} */
export function projectPoint3d(p,cam,width,height){
 if(!cam?.eye||!cam.forward||!cam.right||!cam.up)return null;
 const rel=sub(p,cam.eye),d=dot(rel,cam.forward);
 if(cam.projection==='orthographic'){if(d<=Math.min(0,n(cam.nearClip,0)))return null;const k=height/(2*Math.max(.01,n(cam.orthographicSize,5)));return {x:width/2+dot(rel,cam.right)*k,y:height/2-dot(rel,cam.up)*k}}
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
  const c=worldCanvasCenter3d(canvas),{right,up}=worldCanvasAxes3d(canvas),R=right.map(v=>v*w*scale/2),U=up.map(v=>v*h*scale/2);
  const corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([sx,sy])=>[0,1,2].map(i=>c[i]+R[i]*sx+U[i]*sy));
  const out=corners.map(p=>projectPoint3d(p,view.camera3d,view.width,view.height));
  return out.every(Boolean)?/** @type {P[]} */(out):null;
 }
 const cam=view.camera2d;if(!cam)return null;
 const W=w*scale*64,H=h*scale*64,a=n(canvas.rotation)*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a),zoom=n(cam.zoom,1);
 const c=worldCanvasCenter2d(canvas);
 return [[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]].map(([x,y])=>({x:(c.x+x*cos-y*sin)*zoom+n(cam.x),y:(c.y+x*sin+y*cos)*zoom+n(cam.y)}));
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

/**
 * Projective map of the rectangle 0..w × 0..h onto a quad, with its inverse (Rect Tool on World Space canvases).
 * @param {number} w @param {number} h @param {P[]} quad top-left, top-right, bottom-right, bottom-left
 * @returns {{map:(x:number,y:number)=>P,invert:(x:number,y:number)=>P}|null}
 */
export function quadHomography(w,h,quad){
 const css=quadMatrix3d(w,h,quad);if(!css)return null;
 const m=css.slice(9,-1).split(',').map(Number);
 // 3 × 3 homography from the CSS matrix (column-major 4 × 4 without z).
 const H=[[m[0],m[4],m[12]],[m[1],m[5],m[13]],[m[3],m[7],m[15]]];
 const det=H[0][0]*(H[1][1]*H[2][2]-H[1][2]*H[2][1])-H[0][1]*(H[1][0]*H[2][2]-H[1][2]*H[2][0])+H[0][2]*(H[1][0]*H[2][1]-H[1][1]*H[2][0]);
 if(Math.abs(det)<1e-12)return null;
 const I=[[H[1][1]*H[2][2]-H[1][2]*H[2][1],H[0][2]*H[2][1]-H[0][1]*H[2][2],H[0][1]*H[1][2]-H[0][2]*H[1][1]],[H[1][2]*H[2][0]-H[1][0]*H[2][2],H[0][0]*H[2][2]-H[0][2]*H[2][0],H[0][2]*H[1][0]-H[0][0]*H[1][2]],[H[1][0]*H[2][1]-H[1][1]*H[2][0],H[0][1]*H[2][0]-H[0][0]*H[2][1],H[0][0]*H[1][1]-H[0][1]*H[1][0]]].map(r=>r.map(v=>v/det));
 const apply=(/** @type {number[][]} */M,/** @type {number} */x,/** @type {number} */y)=>{const z=M[2][0]*x+M[2][1]*y+M[2][2];return {x:(M[0][0]*x+M[0][1]*y+M[0][2])/z,y:(M[1][0]*x+M[1][1]*y+M[1][2])/z}};
 return {map:(x,y)=>apply(H,x,y),invert:(x,y)=>apply(I,x,y)};
}
