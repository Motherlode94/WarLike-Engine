// Scene view backdrop (Unity 6 style): a quiet sky gradient when the scene has no Sky object,
// in the editor's Scene view only — the game keeps its clear colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {editorBackdropSky} from '../js/core/sky-pass-3d.js';

test('the backdrop is made from the scene clear colour, without sun, moon, stars or clouds',()=>{
 const sky=editorBackdropSky([.29,.45,.66]);
 assert.equal(sky.sunOn,0);assert.equal(sky.moonOn,0);assert.equal(sky.stars,0);assert.equal(sky.glow,0);
 const lum=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
 assert.ok(lum(sky.horizon)>lum(sky.zenith),'pale horizon, deeper zenith');
 assert.ok(Math.max(...sky.horizon)-Math.min(...sky.horizon)<Math.max(.29,.45,.66)-Math.min(.29,.45,.66),'horizon is more neutral than the clear colour');
 for(const c of [sky.zenith,sky.horizon])for(const v of c)assert.ok(v>=0&&v<=1);
 assert.deepEqual(editorBackdropSky([2,-1,'x']).zenith.map(v=>v>=0&&v<=1),[true,true,true]);
});

test('drawn only in the editor Scene view, never in the game or over a Sky object, and not at « Classique »',async()=>{
 const {GRAPHICS_LEVELS_3D}=await import('../js/core/render-quality.js');
 assert.equal(GRAPHICS_LEVELS_3D.legacy.sceneBackdrop,undefined);for(const l of ['low','high','ultra'])assert.equal(GRAPHICS_LEVELS_3D[l].sceneBackdrop,true);
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(src,/if\(!atmosphere\.sky&&!liveOutput&&\(!state\.playing\|\|scenePlayView\(\)\)&&viewCamera\.projection!=='orthographic'&&graphicsProfile3d\(\)\.sceneBackdrop\)skyPass\?\.draw\(editorBackdropSky\(clearSolar\.sky\)/);
});

test('the Hub follows the editor theme: its variables and accent are the editor tokens',()=>{
 const contrast=readFileSync(new URL('../css/hub-contrast.css',import.meta.url),'utf8'),hub=readFileSync(new URL('../js/core/project-hub.js',import.meta.url),'utf8'),ui=readFileSync(new URL('../js/ui/simple-hub.js',import.meta.url),'utf8');
 for(const v of ['bg','surface','fg','border'])assert.match(contrast,new RegExp('--hub-ui-'+v+':var\\(--wl-'));
 assert.match(contrast,/--hub-accent:var\(--wl-accent/);
 assert.doesNotMatch(hub,/setProperty\('--hub-accent'/,'no inline Hub accent over the theme');
 assert.match(ui,/warlike:editor-accent-change/);
});
