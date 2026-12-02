import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {playerModules} from '../js/core/player-modules.js';

// Regression: a new runtime module not listed here is missing from exported
// games (404 → the exported game never shows "Jouer"). Same closure as
// scripts/build-player-manifest.mjs: run `npm run build:runtime` to fix.
test('exported-game module list covers every module the player imports',()=>{
 const root=path.resolve(import.meta.dirname,'..'),seen=new Set(),queue=['js/game-build-player.js','vendor/rapier3d/rapier.mjs','vendor/rapier2d/rapier.mjs'];
 const patterns=[/\b(?:import|export)\s+(?:[^;'"\n]*?\s+from\s*)?["'](\.{1,2}\/[^"']+)["']/g,/\bimport\s*\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g,/new URL\(\s*["'](\.{1,2}\/[^"']+)["']\s*,\s*import\.meta\.url/g];
 while(queue.length){
  const file=queue.shift();if(seen.has(file))continue;seen.add(file);
  const full=path.join(root,file);if(!existsSync(full)){if(file.startsWith('native/dist/'))continue;assert.fail('missing module '+file)}
  const source=readFileSync(full,'utf8');
  for(const regex of patterns)for(const m of source.matchAll(regex)){const rel=m[1].split(/[?#]/)[0];if(/\.m?js$/.test(rel))queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(file),rel)))}
 }
 const listed=new Set(playerModules),missing=[...seen].filter(f=>!listed.has(f)&&!f.startsWith('native/dist/'));
 assert.deepEqual(missing,[],'run npm run build:runtime');
});
