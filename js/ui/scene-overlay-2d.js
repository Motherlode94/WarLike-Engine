import {editorViewActive} from '../core/play-view.js';
import {editedCollider} from '../core/collider-editor-2d.js';
import {state} from '../core/state.js';
import {toolsState} from '../core/view-options.js';
import {drawGizmo2d} from '../core/gizmos-2d.js';
import {selectionBox,rectFromPoints} from '../core/input.js';
import {drawLight2dGizmo,light2dCenter} from '../core/light-2d.js';
import {drawSpriteSockets2d,socketEdit,editedSprite2d} from '../core/sprite-socket-editor-2d.js';
// Light 2D icons (every light) and, for a selected light, its radii and cone, as Unity's Scene view shows them.
function drawLights2d(ctx,zoom){if(!editorViewActive()||toolsState.gizmos===false)return;for(const o of state.entities){if(!o.light2d||typeof o.light2d!=='object')continue;if(state.selected.includes(o.id)){drawLight2dGizmo(ctx,o,zoom);continue}const p=light2dCenter(o),r=7/zoom;ctx.save();ctx.globalAlpha=o.light2d.enabled===false?.45:1;ctx.fillStyle='#f4dc72';ctx.strokeStyle='#1b2430';ctx.lineWidth=1/zoom;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore()}}
// AN.2D.03: the sprite socket points of the selected objects, on the frame drawn (Scene view, gizmos on).
function drawSockets2d(ctx,zoom){if(!editorViewActive()||toolsState.gizmos===false)return;const edited=editedSprite2d(state.entities,state.selected);for(const id of state.selected){const o=state.entities.find(e=>e.id===id);if(o?.spriteAnimation2d?.sockets)drawSpriteSockets2d(ctx,o,zoom,{editing:o===edited,time:performance.now()/1000})}}
export function drawOverlay2d(ctx,c){drawLights2d(ctx,c.zoom);drawSockets2d(ctx,c.zoom);if(!!editorViewActive()&&!editedCollider(state.entities,state.selected))drawGizmo2d(ctx,state.selected.map(id=>state.entities.find(o=>o.id===id)).filter(Boolean),toolsState.tool,c.zoom);
if(!!editorViewActive()&&selectionBox.active&&selectionBox.start&&selectionBox.end){
 const r=rectFromPoints(selectionBox.start,selectionBox.end);
 ctx.save();ctx.fillStyle='#64dccc2c';ctx.strokeStyle='#67e0cf';ctx.lineWidth=1.7/c.zoom;ctx.setLineDash([7/c.zoom,4/c.zoom]);ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeRect(r.x,r.y,r.w,r.h);ctx.restore();
}}
