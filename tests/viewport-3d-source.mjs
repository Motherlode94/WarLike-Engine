// The editor 3D viewport is split into several modules (see js/core/viewport-3d.js).
// Tests that check its wiring read all of them as one text, in the same order as before
// the split: orchestrator, shared state, renderer, game flow, picking, editor camera, runtime.
import {readFileSync} from 'node:fs';
export const viewport3dFiles=['viewport-3d.js','viewport-3d-shared.js','viewport-3d-renderer.js','viewport-3d-game-flow.js','viewport-3d-picking.js','viewport-3d-editor-camera.js','viewport-3d-runtime.js'];
export function viewport3dSource(){
 return viewport3dFiles.map(name=>readFileSync(new URL('../js/core/'+name,import.meta.url),'utf8')).join('\n');
}
