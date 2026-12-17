// Maps up to 500 × 500 m (32 000 scene units): Gaia terrains keep 2 m sculpt detail,
// the Scene View and the RTS camera can see the whole map, the fog of war covers it,
// the 2D editor zooms out to 4 % and a TileMap can span the level.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeEditableTerrain,terrainResolutionFor,MAX_TERRAIN_RESOLUTION} from '../js/core/gaia-terrain-sculpt.js';
import {validTerrainHeightfield} from '../js/core/gaia-terrain-physics.js';
import {MAX_TILEMAP_CELLS_2D,defaultTilemap2d} from '../js/core/tilemap-2d.js';
import {viewport3dSource} from './viewport-3d-source.mjs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('a 500 m Gaia terrain keeps about 2 m of sculpt detail; older terrains keep their grid',()=>{
 assert.equal(terrainResolutionFor(20),33,'the 20 m starter terrain is unchanged');
 const big={x:-16000,y:-16000,w:32000,depth3d:32000};const t=initializeEditableTerrain(big);
 assert.equal(t.size,500);assert.ok(t.resolution>=250&&t.resolution<=MAX_TERRAIN_RESOLUTION);assert.ok(validTerrainHeightfield(t));
 assert.ok(t.size/(t.resolution-1)<=2.01,'about one sample every 2 m');
 const old={x:0,y:0,w:1280,depth3d:1280,terrainHeightfield:{...initializeEditableTerrain({x:0,y:0,w:1280,depth3d:1280},{resolution:17})}};
 assert.equal(initializeEditableTerrain(old).resolution,17,'a saved terrain is never resampled');
});

test('Scene View sees a whole 500 m map',()=>{
 const view=viewport3dSource();
 assert.match(view,/export const EDITOR_MAX_RADIUS_3D=750;/);
 // Wheel (game-flow), dolly (editor-camera, passed to editor-navigation-3d) and focus (shared) all use the one constant.
 assert.ok((view.match(/EDITOR_MAX_RADIUS_3D[)}]/g)||[]).length>=3,'wheel, dolly and focus share the limit');
 assert.match(read('js/core/viewport-3d-game-flow.js'),/EDITOR_MAX_RADIUS_3D\)/);
 assert.match(read('js/core/viewport-3d-editor-camera.js'),/max:EDITOR_MAX_RADIUS_3D\}/);
 assert.match(view,/return \{\.\.\.desired,farClip:Math\.max\(300,view3d\.radius\*4\)\};/,'the draw distance follows the zoom');
});

test('2D: zoom out to 4 %, TileMaps up to 1024 × 1024 cells',()=>{
 assert.match(read('js/core/camera.js'),/MIN_ZOOM_2D=\.04/);
 assert.equal(MAX_TILEMAP_CELLS_2D,1024*1024);assert.equal(defaultTilemap2d().columns,20,'a new TileMap starts at the same size');
});


test('precision Scene zoom shares its limit across wheel, dolly and framing, with a matching near plane',()=>{
 const view=viewport3dSource();
 assert.match(view,/export const EDITOR_MIN_RADIUS_3D=\.05;/);
 // The dolly maths moved to editor-navigation-3d.js (ED.SC.01); the limits are still the shared Scene zoom ones.
 assert.match(read('js/core/editor-navigation-3d.js'),/DOLLY_RATE=\.01/);
 assert.match(read('js/core/editor-navigation-3d.js'),/startRadius\*Math\.exp\(dy\*DOLLY_RATE\),min,max/);
 assert.match(view,/applyNavigationMove3d\(drag,e\.clientX,e\.clientY,view3d,\{min:EDITOR_MIN_RADIUS_3D,max:EDITOR_MAX_RADIUS_3D\}\)/);
 assert.match(view,/editorViewActive\(\)\?EDITOR_MIN_RADIUS_3D:3/);
 assert.match(view,/\*1\.8,EDITOR_MIN_RADIUS_3D,EDITOR_MAX_RADIUS_3D/);
 assert.match(view,/nearClip:editorNearClip3d\(view3d\.radius\)/);
 assert.match(read('js/core/viewport-3d-picking.js'),/Number\.isFinite\(cam\.nearClip\)/);
});
