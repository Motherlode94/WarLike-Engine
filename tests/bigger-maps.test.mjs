// Maps up to 500 × 500 m (32 000 scene units): Gaia terrains keep 2 m sculpt detail,
// the Scene View and the RTS camera can see the whole map, the fog of war covers it,
// the 2D editor zooms out to 4 % and a TileMap can span the level.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeEditableTerrain,terrainResolutionFor,MAX_TERRAIN_RESOLUTION} from '../js/core/gaia-terrain-sculpt.js';
import {validTerrainHeightfield} from '../js/core/gaia-terrain-physics.js';
import {rtsDistanceRange3d,rtsZoomRange2d} from '../js/core/rts-camera.js';
import {createFog} from '../js/core/rts-command.js';
import {defaultRtsMinimap} from '../js/core/rts-economy.js';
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

test('Scene View and RTS camera see a whole 500 m map; the fog of war covers it',()=>{
 const view=viewport3dSource();
 assert.match(view,/export const EDITOR_MAX_RADIUS_3D=750;/);
 assert.equal((view.match(/EDITOR_MAX_RADIUS_3D\)/g)||[]).length,3,'wheel, dolly and focus share the limit');
 assert.match(view,/return \{\.\.\.desired,farClip:Math\.max\(300,view3d\.radius\*4\)\};/,'the draw distance follows the zoom');
 assert.deepEqual([...rtsDistanceRange3d],[6,450]);
 const fog=createFog(32000,32000,64);assert.deepEqual([fog.cols,fog.rows],[500,500]);assert.match(view,/createFog\(32000,32000,64\)/);
});

test('2D: zoom out to 4 %, TileMaps up to 1024 × 1024 cells, larger minimap',()=>{
 assert.match(read('js/core/camera.js'),/MIN_ZOOM_2D=\.04/);assert.equal(rtsZoomRange2d[0],.04);
 assert.equal(MAX_TILEMAP_CELLS_2D,1024*1024);assert.equal(defaultTilemap2d().columns,20,'a new TileMap starts at the same size');
 assert.equal(defaultRtsMinimap().size,240);assert.match(read('js/runtime/ui/rts-hud-ui.js'),/Math\.min\(720,Number\(c\.size\)\|\|240\)/);
});
