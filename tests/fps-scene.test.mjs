import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {viewport3dSource} from './viewport-3d-source.mjs';
const fps=readFileSync(new URL('../js/core/fps-scene.js',import.meta.url),'utf8');
const viewport=viewport3dSource();
test('FPS scene generates targets, cover, and a first-person player',()=>{
 for(const word of ['character-hero','character-robot','prop-crate','fpsController:true','playable3d:false'])assert.ok(fps.includes(word),word);
});
test('first-person scene has a camera, mouse look, and aimed fire in WebGL',()=>{
 for(const word of ['const isFps=','const shootFps=','const shouldMouseLook=','movementX','25*progressionDamageScale(player)','damage(best,amount)'])assert.ok(viewport.includes(word),word);
});
