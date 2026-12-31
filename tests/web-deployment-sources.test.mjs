import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';

// Cloudflare Pages rejects any single deployed file over 25 MiB. Production
// 3D sources (Meshy FBX exports and their full-size textures, source-imports
// archives) stay in the repository but are excluded from the deployed
// output (dist/) and from the runtime/export manifest; only optimized
// GLB/textures from the catalog are served.
const root=path.resolve(import.meta.dirname,'..');
test('production sources are excluded from the web deployment and runtime manifest',async()=>{
 const {isWebFile}=await import('../scripts/build-web-output.mjs');
 assert.equal(isWebFile('assets/free/warlike/Meshy_AI_horror_monster_creature_20261116_image-to-3d-texture_f28ab858/Meshy_AI_horror_monster_creature_20261116_image-to-3d-texture.fbx'),false);
 assert.equal(isWebFile('assets/free/warlike/Meshy_AI_horror_monster_creature_20261116_image-to-3d-texture_f28ab858/Meshy_AI_horror_monster_creature_20261116_image-to-3d-texture.png'),false);
 assert.equal(isWebFile('assets/free/warlike/source-imports/iron-defiance/creatures/horror/horror-monster/texture.png'),false);
 assert.equal(isWebFile('assets/free/warlike/realistic-assets/characters/nations/drc-soldier/drc-soldier.glb'),true);
 assert.equal(isWebFile('index.html'),true);
 const manifestScript=readFileSync(path.join(root,'scripts/build-runtime-manifest.mjs'),'utf8');
 assert.ok(manifestScript.includes("'source-imports'"),'runtime manifest walk skips source imports');
 assert.ok(manifestScript.includes('Meshy_AI_'),'runtime manifest walk skips Meshy source exports');
 const runtime=JSON.parse(readFileSync(path.join(root,'runtime-files.json'),'utf8')).files;
 assert.ok(!runtime.some(f=>f.includes('source-imports/')),'runtime manifest has no source imports');
 assert.ok(!runtime.some(f=>f.includes('/Meshy_AI_')),'runtime manifest has no Meshy source exports');
 assert.ok(!runtime.some(f=>/\.fbx$/i.test(f)),'runtime manifest has no FBX');
});
test('Pages deploys the assembled dist output, built by npm run build',()=>{
 const wrangler=readFileSync(path.join(root,'wrangler.toml'),'utf8');
 assert.match(wrangler,/pages_build_output_dir\s*=\s*"dist"/);
 const pkg=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
 assert.equal(pkg.scripts.build,'node scripts/build-web-output.mjs');
});
