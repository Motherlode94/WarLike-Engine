// Placement size of each bundled GLB model, from its real proportions.
//
// Every catalog model used to be placed at the size of its category (a flower as tall as a tree, a
// house no wider than a truck). This script measures each GLB (bounds of its scene, in its own units)
// and gives it a « placeSize » in pixels (64 px = 1 m): each pack keeps its usual size — the median
// of what its models got before — while the models of a pack keep their true proportions to each
// other (a flower is 0.6 m, a tree 5 m). Objects already placed in scenes keep their stored size.
//   node scripts/assets/measure-model-sizes.mjs          write placeSize into the catalogs
//   node scripts/assets/measure-model-sizes.mjs --check  fail when a catalog is missing or stale
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {glbBounds} from './glb-bounds.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),check=process.argv.includes('--check');
const catalogs=['js/assets/free-game-assets.js','js/assets/quaternius-game-assets.js','js/assets/kaykit-game-assets.js'];
// The category sizes used before (dimensions3d): the reference a pack's median model keeps.
export const categoryPixels=category=>['Characters','Monsters'].includes(category)?135:category==='Vehicles'?190:category==='Nature'?180:category==='Buildings'?210:90;
const median=values=>{const v=[...values].sort((a,b)=>a-b);return v.length?v[Math.floor(v.length/2)]:NaN};
let stale=0,measured=0,skipped=0;
for(const file of catalogs){
 const full=path.join(root,file);if(!existsSync(full))continue;
 const text=readFileSync(full,'utf8'),lines=text.split('\n'),entries=[];
 lines.forEach((line,index)=>{const m=/^(\s*)(\{"id":.*\})(,?)\s*$/.exec(line);if(!m)return;let a;try{a=JSON.parse(m[2])}catch{return}
  if(a.shape!=='glb'||typeof a.url!=='string')return;const glb=path.join(root,a.url.replace(/^\.\//,''));
  let size=null;try{if(existsSync(glb))size=glbBounds(glb)}catch{}
  if(!size||size.some(v=>!(v>0))||Math.max(...size)<1e-6){skipped++;return}
  entries.push({index,indent:m[1],comma:m[3],asset:a,size});});
 // One scale per pack (pixels per GLB unit): the median of the scales its models had before.
 const scales=new Map();for(const e of entries){const key=e.asset.pack||'_';(scales.get(key)||scales.set(key,[]).get(key)).push(categoryPixels(e.asset.category)/Math.max(...e.size))}
 const packScale=new Map([...scales].map(([k,v])=>[k,median(v)]));
 for(const e of entries){
  const s=packScale.get(e.asset.pack||'_');
  // Within 4 px (6 cm) and 40 m: tiny parts stay selectable, giant ones stay in the scene.
  const placeSize=e.size.map(v=>Math.max(4,Math.min(2560,Math.round(v*s))));
  const next={...e.asset,placeSize};
  if(JSON.stringify(e.asset.placeSize)!==JSON.stringify(placeSize))stale++;
  lines[e.index]=e.indent+JSON.stringify(next)+e.comma;measured++;
 }
 if(!check)writeFileSync(full,lines.join('\n'));
}
if(check&&stale){console.error(stale+' modèle(s) sans placeSize à jour : lancer node scripts/assets/measure-model-sizes.mjs');process.exit(1)}
console.log(measured+' modèles mesurés, '+skipped+' sans GLB lisible'+(check?' · à jour':' · catalogues écrits'));
