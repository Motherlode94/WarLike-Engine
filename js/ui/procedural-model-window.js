// Procedural model window (Project › Créer un asset › Modèle procédural 3D). A recipe and its parameters become a
// 3D model of the project: a GLB asset (saved with the project and exported like an imported model) and a prefab
// of the right size in metres, ready for the scene or the object brush.
// The recipes are data: the examples of assets/procedural/, a .json file, or the recipe kept inside a model made
// here (select an object that uses it and choose « Recette du modèle sélectionné »).
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {view3d} from '../core/viewport-3d.js';
import {buildProceduralMesh,proceduralMeshToGlb,proceduralRecipeOfGlb,validateRecipe,recipeValues} from '../core/procedural-mesh.js';
import {registerLocalModel,model3dById} from '../assets/real-models-3d.js';
import {prefab3d} from '../assets/catalog-3d.js';
import {persistLocalModel} from '../core/local-asset-library.js';
import {savePrefab} from '../core/prefab-library.js';
import {applyProceduralModel} from '../core/procedural-runtime.js';

const STYLE=`.procedural-window{position:fixed;right:24px;top:72px;z-index:2000;width:400px;max-height:calc(100vh - 100px);overflow:auto;background:var(--wl-panel,#1c232c);color:var(--wl-text,#dfe6ee);border:1px solid var(--wl-border,#3a4654);border-radius:8px;box-shadow:0 10px 30px #0008;font-size:12px}
.procedural-window[hidden]{display:none}
.procedural-window .procedural-head{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-bottom:1px solid var(--wl-border,#3a4654)}
.procedural-window .procedural-body{display:flex;flex-direction:column;gap:7px;padding:10px 12px}
.procedural-window .procedural-source{display:flex;flex-wrap:wrap;gap:6px}
.procedural-window .procedural-param{display:grid;grid-template-columns:1fr 110px 64px;gap:6px;align-items:center}
.procedural-window .procedural-preview{width:100%;height:auto;border-radius:6px;cursor:grab}
.procedural-window .procedural-info,.procedural-window .procedural-hint{margin:0;color:var(--wl-text-muted,#9fb0c0)}
.procedural-window .procedural-error{margin:0;color:#ff8080}`;
let dialog=null,recipe=null,values={},examples=[],view={yaw:-.7,pitch:.45},error='';
const el=(tag,cls='',text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
async function loadExamples(){
 if(examples.length)return examples;
 const index=await (await fetch('./assets/procedural/index.json')).json();
 examples=(await Promise.all(index.recipes.map(async file=>{try{return validateRecipe(await (await fetch('./assets/procedural/'+file)).json())}catch{return null}}))).filter(Boolean);
 return examples;
}
/** The selected object's procedural recipe, when its model was made by this window. */
async function selectedRecipe(){
 const owner=state.entities.find(e=>state.selected.includes(e.id)&&e.proceduralModel?.recipe);
 if(owner)return {recipe:owner.proceduralModel.recipe,values:owner.proceduralModel.values||{}};
 const o=state.entities.find(e=>state.selected.includes(e.id)&&e.model3dId);const asset=o&&model3dById(o.model3dId);
 if(!asset)return null;
 if(asset.file)return proceduralRecipeOfGlb(await asset.file.arrayBuffer());
 if(!asset.url)return null;
 const response=await fetch(asset.url);
 if(!response.ok)throw new Error(`Impossible de charger le modèle (${response.status})`);
 return proceduralRecipeOfGlb(await response.arrayBuffer());
}
function setRecipe(next,nextValues={}){recipe=validateRecipe(structuredClone(next));values=recipeValues(recipe,nextValues);render()}

// ---- Preview: flat-shaded triangles sorted back to front (no WebGL context, no scene change) -------------------
function drawPreview(canvas,mesh){
 const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;g.fillStyle='#1b222c';g.fillRect(0,0,w,h);if(!mesh)return;
 const c=[0,1,2].map(a=>(mesh.bounds.min[a]+mesh.bounds.max[a])/2),size=Math.max(...mesh.bounds.size)||1,scale=Math.min(w,h)*.72/size;
 const cy=Math.cos(view.yaw),sy=Math.sin(view.yaw),cp=Math.cos(view.pitch),sp=Math.sin(view.pitch);
 const project=p=>{const x=p[0]-c[0],y=p[1]-c[1],z=p[2]-c[2],rx=x*cy-z*sy,rz=x*sy+z*cy,ry=y*cp-rz*sp,depth=y*sp+rz*cp;return [w/2+rx*scale,h/2-ry*scale,depth]};
 const light=[.45,.8,.4],faces=[];
 for(const batch of mesh.batches){const rgb=[1,3,5].map(i=>parseInt(batch.color.slice(i,i+2),16));const P=batch.positions;
  for(let i=0;i<P.length;i+=9){const a=[P[i],P[i+1],P[i+2]],b=[P[i+3],P[i+4],P[i+5]],d=[P[i+6],P[i+7],P[i+8]];
   const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;
   const shade=.35+.65*Math.max(0,(n[0]*light[0]+n[1]*light[1]+n[2]*light[2])/l);const pa=project(a),pb=project(b),pd=project(d);
   if((pb[0]-pa[0])*(pd[1]-pa[1])-(pb[1]-pa[1])*(pd[0]-pa[0])>0)continue;// back face
   faces.push({z:(pa[2]+pb[2]+pd[2])/3,pts:[pa,pb,pd],color:`rgb(${rgb.map(x=>Math.round(x*shade)).join(',')})`})}}
 faces.sort((p,q)=>q.z-p.z);
 for(const f of faces){g.fillStyle=f.color;g.strokeStyle=f.color;g.beginPath();g.moveTo(f.pts[0][0],f.pts[0][1]);g.lineTo(f.pts[1][0],f.pts[1][1]);g.lineTo(f.pts[2][0],f.pts[2][1]);g.closePath();g.fill();g.stroke()}
}

// ---- Making the asset -------------------------------------------------------------------------------------------
/** Creates the GLB asset and its prefab; returns {asset, prefab, mesh}. Exported for tests and other tools. */
/** A GLB model of the project (kept in the local library, saved and exported with the project). */
async function persistentModel(currentRecipe,currentValues,name){
 const mesh=buildProceduralMesh(currentRecipe,currentValues);
 const glb=proceduralMeshToGlb(mesh,{recipe:currentRecipe,name});
 const asset=registerLocalModel(new File([glb],name.replace(/[^\p{L}\p{N} _.-]+/gu,'-')+'.glb',{type:'model/gltf-binary'}),{license:'Généré dans WarLike (recette procédurale)'});
 asset.name=name;asset.category=['Props','Buildings','Nature','Weapons','Vehicles','Characters'].includes(currentRecipe.category)?currentRecipe.category:'Props';
 await persistLocalModel(asset);return {asset,mesh};
}
export async function createProceduralAsset(currentRecipe,currentValues,{name=currentRecipe.name}={}){
 const {asset,mesh}=await persistentModel(currentRecipe,currentValues,name);
 const object=prefab3d(asset.id,1,0,0);
 // The prefab has the model's real size (64 scene units per metre); a flat model keeps a thin minimum.
 // It keeps its recipe, so scripts (Procedural.Set) and this window can rebuild it.
 Object.assign(object,{name,w:Math.max(4,mesh.bounds.size[0]*64),h:Math.max(4,mesh.bounds.size[1]*64),depth3d:Math.max(4,mesh.bounds.size[2]*64),proceduralModel:{recipe:structuredClone(currentRecipe),values:mesh.values}});
  // savePrefab announces « warlike:prefabs »: the Project window lists the new model and its prefab.
 const prefab=savePrefab(object,undefined,{mode:'3d'});
 return {asset,prefab,mesh,object};
}

function render(){
 if(!dialog)return;const body=dialog.querySelector('.procedural-body');body.replaceChildren();
 const source=el('div','procedural-source');
 const pick=el('select');pick.setAttribute('aria-label','Recette');pick.append(new Option('Exemples…',''),...examples.map((r,i)=>new Option(r.name,String(i))));
 pick.onchange=()=>{if(pick.value!=='')setRecipe(examples[Number(pick.value)])};
 const fromSelection=el('button','','Recette du modèle sélectionné');fromSelection.type='button';
 fromSelection.onclick=async()=>{const found=await selectedRecipe();if(!found){error='L’objet sélectionné n’utilise pas un modèle procédural.';render();return}setRecipe(found.recipe,found.values)};
 const open=el('input');open.type='file';open.accept='.json,application/json';open.setAttribute('aria-label','Ouvrir une recette .json');
 open.onchange=async()=>{try{setRecipe(JSON.parse(await open.files[0].text()))}catch(e){error=e.message;render()}};
 source.append(pick,fromSelection,open);body.append(source);
 if(!recipe){body.append(el('p','procedural-hint','Choisis un exemple, ouvre une recette .json, ou reprends la recette d’un modèle déjà généré.'));return}
 body.append(el('p','procedural-hint','La régénération crée une forme statique : elle ne reproduit pas les animations, sockets, LOD ni autres données du GLB original. Conserve le modèle original.'));
 const params=el('div','procedural-params');
 for(const p of recipe.params){const row=el('label','procedural-param'),title=el('span','',p.label||p.id),range=el('input'),number=el('input');
  for(const input of [range,number]){input.type=input===range?'range':'number';input.min=String(p.min??0);input.max=String(p.max??Math.max(10,p.value*4));input.step=String(p.step??'any');input.value=String(values[p.id]);input.setAttribute('aria-label',p.label||p.id)}
  const change=input=>{values={...values,[p.id]:Number(input.value)};values=recipeValues(recipe,values);(input===range?number:range).value=String(values[p.id]);refresh()};
  range.oninput=()=>change(range);number.onchange=()=>change(number);row.append(title,range,number);params.append(row)}
 const canvas=el('canvas','procedural-preview');canvas.width=360;canvas.height=260;canvas.setAttribute('aria-label','Aperçu du modèle (glisser pour tourner)');
 let drag=null;canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;view.yaw=drag.yaw+(e.clientX-drag.x)*.01;view.pitch=Math.max(-1.4,Math.min(1.4,drag.pitch+(e.clientY-drag.y)*.01));refresh(false)};canvas.onpointerup=()=>{drag=null};
 const info=el('p','procedural-info');info.setAttribute('role','status');
 const name=el('input','procedural-name');name.value=recipe.name;name.setAttribute('aria-label','Nom du modèle');
 const create=el('button','','Créer l’asset et son prefab');create.type='button';create.dataset.proceduralAction='create';
 const place=el('button','','Créer et placer dans la scène');place.type='button';place.dataset.proceduralAction='place';place.disabled=workspace.mode!=='3d';
 const save=el('button','','Enregistrer la recette (.json)');save.type='button';
 save.onclick=()=>{const blob=new Blob([JSON.stringify({...recipe,params:recipe.params.map(p=>({...p,value:values[p.id]}))},null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(name.value||recipe.name).replace(/[^\p{L}\p{N}_.-]+/gu,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 const run=async(andPlace)=>{
  if(state.playing){info.textContent='Arrête Play pour créer un asset.';return}
  create.disabled=place.disabled=true;
  try{const made=await createProceduralAsset(recipe,values,{name:name.value.trim()||recipe.name});
   info.textContent='Asset « '+made.asset.name+' » et prefab créés ('+made.mesh.vertexCount/3+' triangles).';
   if(andPlace&&workspace.mode==='3d'){const id=Math.max(state.nextId,...state.entities.map(o=>o.id+1));const o={...structuredClone(made.object),id,name:made.asset.name+' '+id};
    const target=view3dTarget();o.x=target[0]*64-o.w/2;o.y=target[2]*64-o.depth3d/2;o.elevation3d=0;state.entities.push(o);state.nextId=id+1;state.selected=[id];record('Placer '+o.name);notify()}
  }catch(e){info.textContent='Création impossible : '+e.message}
  finally{create.disabled=false;place.disabled=workspace.mode!=='3d'}
 };
 create.onclick=()=>run(false);place.onclick=()=>run(true);
 // The selected procedural objects take the current values (one new model shared by all of them).
 const apply=el('button','','Appliquer aux objets sélectionnés');apply.type='button';apply.dataset.proceduralAction='apply';
 const targets=()=>state.entities.filter(o=>state.selected.includes(o.id)&&o.proceduralModel);
 apply.disabled=!targets().length;
 apply.onclick=async()=>{
  const list=targets();if(state.playing||!list.length)return;apply.disabled=true;
  try{const made=await persistentModel(recipe,values,name.value.trim()||recipe.name);for(const o of list){o.proceduralModel={recipe:structuredClone(recipe),values:made.mesh.values};applyProceduralModel(o,made)}
   record('Modèle procédural : '+list.length+' objet(s)');notify();info.textContent=list.length+' objet(s) mis à jour.'}
  catch(e){info.textContent='Mise à jour impossible : '+e.message}finally{apply.disabled=!targets().length}
 };
 body.append(params,canvas,info,name,create,place,apply,save);
 if(error){const e=el('p','procedural-error',error);e.setAttribute('role','alert');body.append(e);error=''}
 function refresh(full=true){try{const mesh=buildProceduralMesh(recipe,values);drawPreview(canvas,mesh);if(full)info.textContent=(mesh.vertexCount/3)+' triangles · '+mesh.bounds.size.map(v=>v.toFixed(2)).join(' × ')+' m';create.disabled=place.disabled=false;place.disabled=workspace.mode!=='3d'}catch(e){drawPreview(canvas,null);info.textContent=e.message;create.disabled=place.disabled=true}}
 refresh();
}
// Where « Créer et placer » puts the object: the point the Scene camera looks at.
function view3dTarget(){return Array.isArray(view3d.target)?view3d.target:[0,0,0]}

export async function openProceduralModelWindow(){
 if(!dialog){
  // Its own styles: the window is opened on demand and touches no shared stylesheet.
  const style=el('style');style.textContent=STYLE;document.head.append(style);
  dialog=el('section','procedural-window');dialog.id='proceduralModelWindow';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-label','Modèle procédural 3D');
  const head=el('header','procedural-head'),title=el('strong','','Modèle procédural 3D'),close=el('button','','×');close.type='button';close.setAttribute('aria-label','Fermer');close.onclick=()=>{dialog.hidden=true};
  head.append(title,close);dialog.append(head,el('div','procedural-body'));document.body.append(dialog);
 }
 dialog.hidden=false;
 try{await loadExamples()}catch(e){error='Exemples indisponibles : '+e.message}
 render();return dialog;
}
