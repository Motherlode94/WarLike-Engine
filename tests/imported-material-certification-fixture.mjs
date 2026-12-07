// Known material inputs for import/render/export acceptance, not a game asset.
import {rewriteProbe} from './material-probe-fixture.mjs';

export const materialCases=[
 ['complete',()=>{}],
 ['no-normal',m=>{delete m.normalTexture;}],
 ['no-metal-rough',m=>{delete m.pbrMetallicRoughness.metallicRoughnessTexture;}],
 ['no-occlusion',m=>{delete m.occlusionTexture;}],
 ['no-emissive',m=>{m.emissiveFactor=[0,0,0];}],
 ['no-base-texture',m=>{delete m.pbrMetallicRoughness.baseColorTexture;}],
 ['unlit',m=>{m.extensions={KHR_materials_unlit:{}};}],
 ['alpha-mask',m=>{m.alphaMode='MASK';m.alphaCutoff=.75;m.pbrMetallicRoughness.baseColorFactor[3]=.25;}],
 ['alpha-blend',m=>{m.alphaMode='BLEND';m.pbrMetallicRoughness.baseColorFactor[3]=.35;}]
];

export function importedMaterialFixtures(){
 return materialCases.map(([name,edit])=>({name,buffer:rewriteProbe(json=>{
  const m=json.materials[0];m.name='Certification '+name;
  m.emissiveFactor=[.4,.25,.1];m.occlusionTexture.strength=1;
  json.extensionsUsed=['KHR_texture_transform','KHR_materials_unlit'];
  m.normalTexture.extensions={KHR_texture_transform:{texCoord:1,scale:[2,3],offset:[.25,.5],rotation:.2}};
  edit(m);
 })}));
}
