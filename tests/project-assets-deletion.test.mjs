import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../js/ui/visual-asset-packs.js',import.meta.url),'utf8');
test('project deletion whitelist excludes prefabs, GLB imports and shared assets',()=>{const match=src.match(/const deletable=\[([^\]]+)\]\.includes\((?:cardPack|pack)\.id\)/);assert.ok(match);const keys=match[1].match(/'[^']+'/g).map(s=>s.slice(1,-1));assert.deepEqual(keys.sort(),['project-blueprints','project-documents','project-scenes','project-scripts']);});
test('asset keyboard deletion stops propagation to hierarchy',()=>{assert.match(src,/event\.stopPropagation\(\);if\(deletable\)deleteAsset\(\)/)});
test('active and startup scenes are protected',()=>{assert.match(src,/\[gameProject.activeSceneId,gameProject.startupSceneId\]\.includes\(asset.sceneId\)/)});
