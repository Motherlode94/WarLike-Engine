import clamp from '../../src/math/clamp.js';
import {state} from './state.js';
// 2D zoom range: down to 4 % so a 500 m (32 000 unit) level fits on screen.
export const MIN_ZOOM_2D=.04,MAX_ZOOM_2D=5;
export const toWorld=p=>({x:(p.x-state.camera.x)/state.camera.zoom,y:(p.y-state.camera.y)/state.camera.zoom});
export const toScreen=p=>({x:p.x*state.camera.zoom+state.camera.x,y:p.y*state.camera.zoom+state.camera.y});
export function zoomAt(f,p){const before=toWorld(p),c=state.camera;c.zoom=clamp(c.zoom*f,MIN_ZOOM_2D,MAX_ZOOM_2D);c.x=p.x-before.x*c.zoom;c.y=p.y-before.y*c.zoom;document.querySelector('#zoomLabel').textContent=Math.round(c.zoom*100)+'%'}
export function resetCamera(){state.camera={x:0,y:0,zoom:1};document.querySelector('#zoomLabel').textContent='100%'}
export function setCamera(data){if(data&&Number.isFinite(data.zoom)&&data.zoom>=MIN_ZOOM_2D&&data.zoom<=MAX_ZOOM_2D){state.camera={x:Number(data.x)||0,y:Number(data.y)||0,zoom:data.zoom};document.querySelector('#zoomLabel').textContent=Math.round(data.zoom*100)+'%'}}
