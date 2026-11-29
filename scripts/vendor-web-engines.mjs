// Copies the browser builds of three.js and Phaser from node_modules into
// vendor/, so the Engine never depends on a CDN (offline editor, self-hosted
// builds, stable versions). Versions come from package.json.
//   node scripts/vendor-web-engines.mjs          copy
//   node scripts/vendor-web-engines.mjs --check  fail if vendor/ is missing or stale
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),check=process.argv.includes('--check');
export const vendoredFiles=[
 // three.js (MIT): core module and the addons the Engine pages use.
 ['node_modules/three/build/three.module.js','vendor/three/build/three.module.js'],
 ['node_modules/three/build/three.core.js','vendor/three/build/three.core.js'],
 ['node_modules/three/examples/jsm/controls/OrbitControls.js','vendor/three/examples/jsm/controls/OrbitControls.js'],
 ['node_modules/three/examples/jsm/loaders/GLTFLoader.js','vendor/three/examples/jsm/loaders/GLTFLoader.js'],
 ['node_modules/three/examples/jsm/utils/BufferGeometryUtils.js','vendor/three/examples/jsm/utils/BufferGeometryUtils.js'],
 ['node_modules/three/examples/jsm/utils/SkeletonUtils.js','vendor/three/examples/jsm/utils/SkeletonUtils.js'],
 ['node_modules/three/LICENSE','vendor/three/LICENSE'],
 // Phaser (MIT): 2D engine, classic script build and ES module build.
 ['node_modules/phaser/dist/phaser.min.js','vendor/phaser/phaser.min.js'],
 ['node_modules/phaser/dist/phaser.esm.min.js','vendor/phaser/phaser.esm.min.js'],
 ['node_modules/phaser/LICENSE.md','vendor/phaser/LICENSE.md']
];
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const stale=[];
 for(const [from,to] of vendoredFiles){
  const source=readFileSync(path.join(root,from)),target=path.join(root,to);
  if(check){if(!existsSync(target)||!readFileSync(target).equals(source))stale.push(to);continue}
  mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,source);
 }
 const versions={three:JSON.parse(readFileSync(path.join(root,'node_modules/three/package.json'))).version,phaser:JSON.parse(readFileSync(path.join(root,'node_modules/phaser/package.json'))).version};
 if(check&&stale.length){console.error('vendor/ périmé ou incomplet :',stale.join(', '),'\nLancer : node scripts/vendor-web-engines.mjs');process.exit(1)}
 if(!check)writeFileSync(path.join(root,'vendor/web-engines.json'),JSON.stringify({note:'Copié depuis node_modules par scripts/vendor-web-engines.mjs',versions,files:vendoredFiles.map(f=>f[1])},null,1)+'\n');
 console.log((check?'vendor/ à jour · ':'vendor/ écrit · ')+'three '+versions.three+' · phaser '+versions.phaser);
}
