// Lighter copies of the models a browser cannot hold (hundreds of thousands of triangles, 4096 px textures): fewer
// triangles with the outline, UVs, skin and animations kept, textures at 2048 px (colour) and 1024 px (the others).
// The originals are not touched. Needs, outside the repository's dependencies:
//   npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp
// node scripts/optimize-heavy-models.mjs <input.glb> <output.glb> [triangles]
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,prune,dedup,textureCompress,listTextureSlots} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
const [input,output,wanted='30000']=process.argv.slice(2);await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),document=await io.read(input),count=()=>document.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((n,p)=>n+(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3,0),before=count();
await document.transform(dedup(),weld());
for(const error of [.002,.006,.02,.06]){if(count()<=wanted*1.15)break;await document.transform(simplify({simplifier:MeshoptSimplifier,ratio:wanted/count(),error}))}
await document.transform(prune());
for(const texture of document.getRoot().listTextures()){const colour=listTextureSlots(texture).some(s=>/baseColor|emissive/i.test(s)),side=colour?2048:1024,image=sharp(Buffer.from(texture.getImage())),meta=await image.metadata(),alpha=meta.hasAlpha&&!(await image.stats()).isOpaque,small=image.resize({width:side,height:side,fit:'inside',withoutEnlargement:true});
 texture.setImage(new Uint8Array(await (alpha?small.png({compressionLevel:9}):small.flatten().jpeg({quality:colour?88:90,chromaSubsampling:'4:4:4'})).toBuffer())).setMimeType(alpha?'image/png':'image/jpeg');if(texture.getURI())texture.setURI('')}
await io.write(output,document);console.log(input.split('/').pop(),Math.round(before),'→',Math.round(count()),'triangles');
