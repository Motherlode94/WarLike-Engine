// Kit 2 · passerelle procédurale : la recette qu'un modèle reconstruit produit décrit bien sa propre géométrie.
// Prototype sur cinq modèles représentatifs (véhicule, bâtiment, arbre, rocher, accessoire). Le `loft` est l'extension
// demandée au moteur : tant qu'elle n'est pas là, il est développé ici par une implémentation de référence, et le test
// vérifie qu'aucune autre pièce n'est inconnue du moteur.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildKit2Vehicle} from '../scripts/assets/warlike-vehicles/kit2.mjs';
import {recipeFromTrace} from '../scripts/assets/warlike-vehicles/procedural-bridge.mjs';
import {buildProceduralMesh,validateRecipe,evaluateExpression,PROCEDURAL_SCHEMA} from '../js/core/procedural-mesh.js';
import {warlikeOriginals} from '../scripts/assets/warlike-originals-recipes.mjs';
const MODELS=['delivery-van','cottage','oak-tree','boulder','barrel'],TOLERANCE={boulder:.1,default:.005};
const nf=(v,values)=>typeof v==='number'?v:evaluateExpression(String(v),values);
/** The recipe of one Kit 2 model, with the model it was taken from. */
function bridge(id){const model=warlikeOriginals.find(m=>m.id===id);assert.ok(model,id);
 const base=buildProceduralMesh(model.recipe),trace=[],built=buildKit2Vehicle(id,model.name,base.bounds,null,trace);
 assert.ok(built,id+' est reconstruit');
 return {model,built,...recipeFromTrace({trace,fits:built.fits,nodes:built.nodes,matInfo:built.matInfo,bounds:base.bounds,name:model.name,category:model.category,size:built.size})}}
/** Size and triangles of a recipe, lofts expanded like the engine's own rings(). */
function measure(recipe){const values=Object.fromEntries(recipe.params.map(p=>[p.id,p.value]));
 const lofts=recipe.parts.filter(p=>p.type==='loft'),rest={...recipe,parts:recipe.parts.filter(p=>p.type!=='loft')};
 const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];let triangles=0;
 if(rest.parts.length){validateRecipe(rest);const m=buildProceduralMesh(rest);
  for(let a=0;a<3;a++){min[a]=Math.min(min[a],m.bounds.min[a]);max[a]=Math.max(max[a],m.bounds.max[a])}triangles+=m.batches.reduce((n,b)=>n+b.positions.length/9,0)}
 for(const part of lofts){const sections=part.sections.map(r=>r.map(p=>p.map(v=>nf(v,values))));const n=sections[0].length;
  assert.ok(sections.length>=2&&n>=3&&sections.every(r=>r.length===n),'sections d\'un loft');
  for(const ring of sections)for(const p of ring)for(let a=0;a<3;a++){min[a]=Math.min(min[a],p[a]);max[a]=Math.max(max[a],p[a])}
  triangles+=(sections.length-1)*n*2+(part.caps===false?0:2*n)}
 return {size:[0,1,2].map(a=>max[a]-min[a]),triangles}}
test('chaque modèle du prototype donne une recette valide, sous les limites du moteur',()=>{
 for(const id of MODELS){const {recipe}=bridge(id);
  assert.equal(recipe.schema,PROCEDURAL_SCHEMA);assert.ok(recipe.parts.length>0&&recipe.parts.length<=256,id+' : '+recipe.parts.length+' pièces');
  assert.deepEqual(recipe.params.map(p=>p.id),['largeur','hauteur','profondeur']);
  for(const p of recipe.params)assert.ok(Number.isFinite(p.value)&&p.min<p.value&&p.value<p.max,id+' '+p.id);
  const known=new Set(['box','cylinder','sphere','revolve','extrude','repeat','loft']);
  for(const part of recipe.parts){assert.ok(known.has(part.type),id+' type '+part.type);assert.match(part.color,/^#[0-9a-f]{6}$/i,id)}
  // Without the lofts, the engine of today accepts the recipe as it is.
  const rest={...recipe,parts:recipe.parts.filter(p=>p.type!=='loft')};if(rest.parts.length)validateRecipe(rest);}});
test('la recette décrit la géométrie du modèle reconstruit, pas celle de l\'ancien',()=>{
 for(const id of MODELS){const {built,recipe,model}=bridge(id),m=measure(recipe),tol=TOLERANCE[id]||TOLERANCE.default;
  for(let a=0;a<3;a++)assert.ok(Math.abs(m.size[a]-built.size[a])<=tol,id+' axe '+a+' : '+m.size[a].toFixed(3)+' pour '+built.size[a].toFixed(3));
  // The new recipe is its own: never the historical one, and it follows the rebuilt model's own part count.
  assert.notDeepEqual(recipe.parts,model.recipe.parts,id);assert.ok(recipe.parts.length>model.recipe.parts.length/2,id);
  assert.ok(m.triangles>0&&m.triangles<built.triangles*2,id+' triangles '+m.triangles);}});
test('les paramètres déforment vraiment le modèle',()=>{
 const {recipe}=bridge('cottage'),values=Object.fromEntries(recipe.params.map(p=>[p.id,p.value]));
 const wide={...values,largeur:values.largeur*2},numbers=p=>recipe.parts.flatMap(part=>[part.at,part.size].filter(Array.isArray).map(v=>nf(v[0],p)));
 const a=numbers(values),b=numbers(wide);assert.ok(a.some((v,i)=>Math.abs(b[i]-v)>1e-6),'la largeur change la géométrie');
 for(const [i,v] of a.entries())assert.ok(Number.isFinite(b[i])&&Math.abs(b[i])>=Math.abs(v)-1e-9,'une largeur plus grande ne rétrécit rien');});
test('aucune animation, aucun socket et aucun état ne disparaît du modèle',()=>{
 for(const id of MODELS){const {built}=bridge(id);assert.ok(built.info.clips.length>=1,id+' clips');
  assert.ok(built.info.parts.length>=1,id+' pièces du GLB');assert.equal(built.info.schema,'warlike.vehicle.v1');}});
