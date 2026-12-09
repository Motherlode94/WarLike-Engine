// Builds WarLike Originals · Kit 2 from its recipes (scripts/assets/warlike-originals-recipes.mjs):
//  - one GLB per model in assets/free/warlike/originals-kit2/ (the recipe stays inside, so the model can be
//    reopened and changed in Project › Modèle procédural 3D);
//  - the editable recipe in assets/procedural/warlike/<id>.json;
//  - the catalog entries in js/assets/warlike-original-models.js, between the KIT2 markers, with the real
//    size (placeSize, 64 px = 1 m) — the same models the 2D and 2.5D sprites are rendered from.
// Order: this script (GLB) → python3 scripts/assets/render-warlike-sprites.py (sprites, previews)
// → python3 scripts/assets/build-thumbnail-atlases.py → this script again (catalog entries).
//   node scripts/assets/build-warlike-originals.mjs          write everything
//   node scripts/assets/build-warlike-originals.mjs --check  fail when a file is missing or stale
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildProceduralMesh,proceduralMeshToGlb} from '../../js/core/procedural-mesh.js';
import {warlikeOriginals} from './warlike-originals-recipes.mjs';
import {createHash} from 'node:crypto';
import {buildKit2Vehicle} from './warlike-vehicles/kit2.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),check=process.argv.includes('--check');
const glbDir='assets/free/warlike/originals-kit2',recipeDir='assets/procedural/warlike',catalog='js/assets/warlike-original-models.js';
const START='// BEGIN KIT2 GENERATED (scripts/assets/build-warlike-originals.mjs)',END='// END KIT2 GENERATED';
const stale=[];const write=(file,data)=>{const full=path.join(root,file),same=existsSync(full)&&Buffer.compare(readFileSync(full),Buffer.from(data))===0;if(same)return;stale.push(file);if(!check){mkdirSync(path.dirname(full),{recursive:true});writeFileSync(full,data)}};
// Thumbnails: rendered by render-warlike-sprites.py, then packed by build-thumbnail-atlases.py (previews/atlas.json).
const atlasFile=path.join(root,glbDir,'previews/atlas.json'),atlas=existsSync(atlasFile)?JSON.parse(readFileSync(atlasFile,'utf8')).items||{}:{};
const hasPreview=id=>Object.hasOwn(atlas,id+'.webp')||existsSync(path.join(root,glbDir,'previews',id+'.webp'));
const entries=[];
for(const model of warlikeOriginals){
 const mesh=buildProceduralMesh(model.recipe);
 // Vehicles rebuilt with the vehicle kit replace the recipe's GLB in place (same id, path, origin, footprint); the
 // recipe itself stays in assets/procedural/warlike/. sha256 lets a loader tell the new file from a cached old one.
 const rebuilt=buildKit2Vehicle(model.id,model.name,mesh.bounds),glb=rebuilt?new Uint8Array(rebuilt.glb):new Uint8Array(proceduralMeshToGlb(mesh,{recipe:model.recipe,name:model.name}));
 write(glbDir+'/'+model.id+'.glb',glb);
 // The historical model is not deleted: its file, byte for byte what it was before the replacement, stays in legacy/.
 const legacy=rebuilt?new Uint8Array(proceduralMeshToGlb(mesh,{recipe:model.recipe,name:model.name})):null;if(legacy)write(glbDir+'/legacy/'+model.id+'.glb',legacy);
 write(recipeDir+'/'+model.id+'.json',JSON.stringify(model.recipe,null,1)+'\n');
 // The rebuilt models carry a static regeneration of their own geometry: the editor opens it, the original keeps its animations.
 if(rebuilt&&rebuilt.recipe)write(recipeDir+'/kit2/'+model.id+'.json',JSON.stringify(rebuilt.recipe)+'\n');
 const size=rebuilt?rebuilt.size:mesh.bounds.size,max=Math.max(...size),triangles=rebuilt?rebuilt.triangles:mesh.batches.reduce((n,b)=>n+b.positions.length/9,0);
 // The three visual states of one model, under its single catalogue reference: intact (the file above), damaged-light, damaged.
 const states={};if(rebuilt){const h=b=>createHash('sha256').update(b).digest('hex');states.master={url:'./'+glbDir+'/'+model.id+'.glb',sha256:h(glb),triangles};
  for(const [key,dir,st] of [['damagedLight','damaged-light','light'],['damaged','damaged','damaged']]){const made=buildKit2Vehicle(model.id,model.name,mesh.bounds,st),bytes=new Uint8Array(made.glb);write(glbDir+'/'+dir+'/'+model.id+'.glb',bytes);states[key]={url:'./'+glbDir+'/'+dir+'/'+model.id+'.glb',sha256:h(bytes),bytes:bytes.length,triangles:made.triangles}}}
 if(rebuilt){entries.push({id:'warlike-kit2-'+model.id,name:model.name,category:model.category,shape:'glb',url:'./'+glbDir+'/'+model.id+'.glb',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',
  pack:'originals-kit2',packName:'WarLike Originals · Kit 2',theme:model.theme,sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-vehicles',
  normalizedSize:size.map(v=>+(v/max).toFixed(4)),placeSize:size.map(v=>Math.max(4,Math.round(v*64))),triangles,
  ...(hasPreview(model.id)?{thumbnailUrl:'./'+glbDir+'/previews/'+model.id+'.webp'}:{}),animationClips:rebuilt.info.clips,textureFiles:[],
  parts:rebuilt.info.parts,sockets:rebuilt.info.sockets,...(rebuilt.recipe?{proceduralRecipe:'./'+recipeDir+'/kit2/'+model.id+'.json',proceduralRegeneration:true}:{}),damaged:{id:'warlike-kit2-'+model.id+'-damaged',url:states.damaged.url,triangles:states.damaged.triangles},damagedLight:{url:states.damagedLight.url,triangles:states.damagedLight.triangles,bytes:states.damagedLight.bytes,sha256:states.damagedLight.sha256},states,rebuiltFrom:rebuilt.info.rebuiltFrom,formerRecipe:'./'+recipeDir+'/'+model.id+'.json',legacy:{url:'./'+glbDir+'/legacy/'+model.id+'.glb',bytes:legacy.length,sha256:createHash('sha256').update(legacy).digest('hex')},bytes:glb.length,sha256:createHash('sha256').update(glb).digest('hex')});continue}
 entries.push({id:'warlike-kit2-'+model.id,name:model.name,category:model.category,shape:'glb',url:'./'+glbDir+'/'+model.id+'.glb',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',
  pack:'originals-kit2',packName:'WarLike Originals · Kit 2',theme:model.theme,sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/'+recipeDir,
  normalizedSize:size.map(v=>+(v/max).toFixed(4)),placeSize:size.map(v=>Math.max(4,Math.round(v*64))),triangles,
  ...(hasPreview(model.id)?{thumbnailUrl:'./'+glbDir+'/previews/'+model.id+'.webp'}:{}),proceduralRecipe:'./'+recipeDir+'/'+model.id+'.json',animationClips:[],textureFiles:[]});
}
const block=START+'\nwarlikeOriginalModels3d.push(...'+JSON.stringify(entries,null,1)+');\n'+END+'\n';
const source=readFileSync(path.join(root,catalog),'utf8'),start=source.indexOf(START),end=source.indexOf(END);
const next=start>=0&&end>start?source.slice(0,start)+block+source.slice(end+END.length+1):source.replace(/\n*$/,'\n\n')+block;
write(catalog,next);
// 2D (side view) and 2.5D (isometric) sprites rendered from the same models by render-warlike-sprites.py,
// at their real size (64 px = 1 m).
const spriteMeta=existsSync(path.join(root,glbDir,'sprites.json'))?JSON.parse(readFileSync(path.join(root,glbDir,'sprites.json'),'utf8')):{};
const sprites=[];
for(const model of warlikeOriginals){const meta=spriteMeta[model.id];if(!meta)continue;
 for(const [view,label] of [['iso','2.5D isométrique'],['side','2D']]){const m=meta[view];if(!m)continue;
  sprites.push({id:'warlike-kit2-'+view+'-'+model.id,name:model.name+' · '+label,category:model.category==='Vehicles'?'Vehicles':model.category,kind:'prop',view,theme:model.theme,
   width:Math.max(8,Math.round(m.width/m.pixelsPerMetre*64)),height:Math.max(8,Math.round(m.height/m.pixelsPerMetre*64)),sourceType:'png',spriteUrl:'./'+glbDir+'/'+view+'/'+model.id+'.png',
   license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'originals-kit2-'+view,packName:'WarLike Originals · Kit 2 · '+label,model3dId:'warlike-kit2-'+model.id})}}
write('js/assets/warlike-originals-2d.js','// WarLike Originals · Kit 2 as 2D sprites: side view (2D) and isometric (2.5D), rendered from the Kit 2 models.\n// Generated by scripts/assets/build-warlike-originals.mjs — do not edit.\nexport const warlikeOriginalSprites2d='+JSON.stringify(sprites,null,1)+';\n');
write(glbDir+'/LICENSE.txt','WarLike Originals · Kit 2 — original models made for WarLike Engine from the procedural recipes in\nassets/procedural/warlike/. Released under CC0 1.0 Universal (public domain): https://creativecommons.org/publicdomain/zero/1.0/\n');
if(check&&stale.length){console.error('Kit 2 périmé : '+stale.join(', ')+' — lancer node scripts/assets/build-warlike-originals.mjs');process.exit(1)}
console.log(entries.length+' modèles WarLike Originals · Kit 2'+(check?' à jour':' écrits')+(stale.length&&!check?' ('+stale.length+' fichiers)':''));
