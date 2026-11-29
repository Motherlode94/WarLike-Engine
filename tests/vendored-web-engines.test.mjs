// three.js (3D) and Phaser (2D) ship with the Engine: no CDN at run time.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {vendoredFiles} from '../scripts/vendor-web-engines.mjs';
const root=new URL('../',import.meta.url),read=file=>readFileSync(new URL(file,root),'utf8'),pkg=JSON.parse(read('package.json'));

test('vendored builds exist and are the versions pinned in package.json',()=>{
 for(const [,target] of vendoredFiles)assert.ok(existsSync(new URL(target,root)),target);
 const info=JSON.parse(read('vendor/web-engines.json'));
 assert.equal(info.versions.three,pkg.dependencies.three);assert.equal(info.versions.phaser,pkg.dependencies.phaser);
 assert.match(read('vendor/three/build/three.core.js'),new RegExp("REVISION = '"+pkg.dependencies.three.split('.')[1]+"'"));
 assert.ok(read('vendor/phaser/phaser.min.js').includes(pkg.dependencies.phaser),'Phaser build carries its version');
 assert.match(read('vendor/three/LICENSE'),/MIT License/);assert.match(read('vendor/phaser/LICENSE.md'),/MIT|Permission is hereby granted/);
 // When node_modules is installed, vendor/ must be byte-identical to it.
 if(existsSync(new URL('node_modules/three/build/three.module.js',root)))for(const [from,target] of vendoredFiles)assert.ok(readFileSync(new URL(from,root)).equals(readFileSync(new URL(target,root))),target+' is stale: run npm run vendor:engines');
});

test('addons resolve through the import map and to vendored files only',()=>{
 for(const file of ['controls/OrbitControls.js','loaders/GLTFLoader.js','utils/BufferGeometryUtils.js','utils/SkeletonUtils.js']){
  const source=read('vendor/three/examples/jsm/'+file);
  for(const [,spec] of source.matchAll(/^(?:import [^\n]*|\}) from '([^']+)'/gm)){
   if(spec==='three')continue;
   assert.ok(spec.startsWith('.'),file+' imports '+spec);
   assert.ok(existsSync(new URL(spec,new URL('vendor/three/examples/jsm/'+file,root))),file+' → '+spec+' is vendored');
  }
 }
 assert.match(read('vendor/three/build/three.module.js'),/from '\.\/three\.core\.js'/);
});

test('Engine pages load three.js, Phaser and Rapier locally, never from a CDN',()=>{
 const pages=['v2-three.html','v2-phaser.html','examples/iron-defiance/index.html','examples/operation-relay-3d/game.js'];
 for(const page of pages)assert.doesNotMatch(read(page),/(cdn\.jsdelivr\.net|unpkg\.com|esm\.sh)\/[^"']*(three|phaser|rapier)/i,page);
 assert.match(read('v2-three.html'),/"three":"\.\/vendor\/three\/build\/three\.module\.js","three\/addons\/":"\.\/vendor\/three\/examples\/jsm\/"/);
 assert.match(read('v2-three.html'),/import\('\.\/vendor\/rapier3d\/rapier\.mjs'\)/);
 assert.match(read('v2-phaser.html'),/<script src="\.\/vendor\/phaser\/phaser\.min\.js"><\/script>/);
 assert.match(read('examples/iron-defiance/index.html'),/"three":"\.\.\/\.\.\/vendor\/three\/build\/three\.module\.js"/);
});
