// Kit 2 · passerelle procédurale : chacun des 125 modèles reconstruits porte une régénération statique de sa propre
// géométrie. L'éditeur « Modèle procédural 3D » la rouvre, la modifie et la régénère ; le modèle livré, lui, garde ses
// nœuds, ses animations, ses sockets et ses états, que la recette ne produit pas.
import test,{before} from 'node:test';
import assert from 'node:assert/strict';
import {buildKit2Vehicle} from '../scripts/assets/warlike-vehicles/kit2.mjs';
import {buildProceduralMesh,validateRecipe,proceduralRecipeOfGlb,evaluateExpression,PROCEDURAL_SCHEMA} from '../js/core/procedural-mesh.js';
import {warlikeOriginals} from '../scripts/assets/warlike-originals-recipes.mjs';
const TOLERANCE=.01,KNOWN=new Set(['box','cylinder','sphere','revolve','extrude','repeat','loft']);
const made=new Map();
const nf=(v,values)=>typeof v==='number'?v:evaluateExpression(String(v),values);
const bytes=glb=>{const b=Buffer.from(glb);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const json=glb=>{const b=Buffer.from(glb);return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())};
before(()=>{for(const model of warlikeOriginals){const base=buildProceduralMesh(model.recipe);
 const built=buildKit2Vehicle(model.id,model.name,base.bounds);if(!built)continue;
 made.set(model.id,{model,built,doc:json(built.glb),read:proceduralRecipeOfGlb(bytes(built.glb))})}});

test('les 125 modèles reconstruits portent une recette que le moteur accepte',()=>{
 assert.equal(made.size,125);
 for(const [id,{built,doc,read}] of made){
  assert.ok(read?.recipe,id+' : recette absente du GLB');
  const extra=doc.asset.extras.warlikeProcedural;
  assert.equal(extra.schema,PROCEDURAL_SCHEMA);assert.equal(extra.kind,'regeneration-statique');
  assert.equal(extra.of,built.info.id);assert.match(extra.note,/statique/i);
  const recipe=validateRecipe(read.recipe);
  assert.ok(recipe.parts.length>0&&recipe.parts.length<=256,id+' : '+recipe.parts.length+' pièces');
  assert.deepEqual(recipe.params.map(p=>p.id),['largeur','hauteur','profondeur']);
  for(const p of recipe.params)assert.ok(Number.isFinite(p.value)&&p.min<p.value&&p.value<p.max,id+' '+p.id);
  for(const part of recipe.parts){assert.ok(KNOWN.has(part.type),id+' type '+part.type);assert.match(part.color,/^#[0-9a-f]{6}$/i,id)}}});

test('la recette régénère la géométrie du modèle livré, au centimètre',()=>{
 for(const [id,{built,read}] of made){const m=buildProceduralMesh(read.recipe);
  for(let a=0;a<3;a++)assert.ok(Math.abs(m.bounds.size[a]-built.size[a])<=TOLERANCE,
   id+' axe '+a+' : '+m.bounds.size[a].toFixed(3)+' régénéré pour '+built.size[a].toFixed(3)+' livré');}});

test('la recette est celle du nouveau modèle, jamais celle de l\'ancien',()=>{
 for(const [id,{model,read,built}] of made){
  assert.notDeepEqual(read.recipe.parts,model.recipe.parts,id);
  assert.ok(read.recipe.parts.length>model.recipe.parts.length/2,id+' : recette trop pauvre');
  const tri=buildProceduralMesh(read.recipe).batches.reduce((n,b)=>n+b.positions.length/9,0);
  assert.ok(tri>0&&tri<built.triangles*2,id+' triangles '+tri+' pour '+built.triangles);}});

test('les trois paramètres déforment vraiment le modèle',()=>{
 for(const [id,{read}] of made){
  const values=Object.fromEntries(read.recipe.params.map(p=>[p.id,p.value]));
  const ref=buildProceduralMesh(read.recipe,values).bounds.size;
  for(const [axis,param] of [[0,'largeur'],[1,'hauteur'],[2,'profondeur']]){
   const big=buildProceduralMesh(read.recipe,{...values,[param]:values[param]*2}).bounds.size;
   assert.ok(big[axis]>ref[axis]*1.9,id+' : doubler '+param+' donne '+big[axis].toFixed(2)+' pour '+ref[axis].toFixed(2));
   for(const other of [0,1,2])if(other!==axis)assert.ok(Math.abs(big[other]-ref[other])<=TOLERANCE,id+' : '+param+' deforme aussi l axe '+other);}}});

test('le modèle livré garde ses nœuds, ses animations et ses sockets ; la recette n\'en produit aucun',()=>{
 for(const [id,{built,doc,read}] of made){
  assert.equal(built.info.schema,'warlike.vehicle.v1');
  assert.ok(built.info.parts.length>=1,id+' pièces');
  assert.ok(doc.nodes.length>built.info.parts.length,id+' nœuds');
  assert.ok((doc.meshes||[]).length>=1,id+' maillages');
  if(built.info.clips.length)assert.ok((doc.animations||[]).length>=1,id+' animations');
  for(const socket of built.info.sockets)assert.ok(doc.nodes.some(n=>n.name===socket),id+' socket '+socket);
  for(const part of read.recipe.parts)assert.ok(!('node'in part)&&!('clip'in part),id+' : la recette ne porte pas de nœud');}});

test('les états de dégradation restent hors de la régénération',()=>{
 for(const id of ['delivery-van','cement-mixer','barrel']){const {model}=made.get(id);
  const base=buildProceduralMesh(model.recipe);
  for(const state of ['light','damaged']){const v=buildKit2Vehicle(model.id,model.name,base.bounds,state);
   assert.ok(v,id+' '+state);assert.equal(proceduralRecipeOfGlb(bytes(v.glb)),null,id+' '+state+' : un état ne porte pas de recette');}}});
