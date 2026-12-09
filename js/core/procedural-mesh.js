// @ts-check
// Procedural models: a recipe of parameters and parts (boxes, cylinders, spheres, lathe profiles, shapes swept
// along a path, parts repeated along a path) becomes a low-poly mesh, written as a GLB. The GLB then goes
// through the engine's ordinary model pipeline (Project, placement, colliders, save, Web export), and carries
// its recipe in `asset.extras.warlikeProcedural` so it can be opened again and regenerated.
// A tool, not gameplay: the engine knows shapes and parameters, never what a fence or a sword is for; the
// example generators are data files (assets/procedural/*.json) that the user can copy and change.
// Pure module (no DOM); units are metres, Y up.

export const PROCEDURAL_SCHEMA='warlike.procedural.v1';
const MAX_PARTS=256,MAX_VERTICES=200000,MAX_SEGMENTS=128,MAX_REPEAT=512,MAX_POINTS=256;
const clamp=(/** @type {number} */v,/** @type {number} */a,/** @type {number} */b)=>Math.min(b,Math.max(a,v));

// ---- Values: numbers, or small expressions on the parameters (« height * 0.5 + 1 ») --------------------------
const FUNCTIONS={min:Math.min,max:Math.max,abs:Math.abs,floor:Math.floor,round:Math.round,sqrt:Math.sqrt,
 sin:(/** @type {number} */d)=>Math.sin(d*Math.PI/180),cos:(/** @type {number} */d)=>Math.cos(d*Math.PI/180)};
/**
 * Evaluates an expression with + - * / ( ), numbers, parameter names and min/max/abs/floor/round/sqrt/sin/cos
 * (degrees). No other code can run. @param {string} text @param {Record<string,number>} values @returns {number}
 */
export function evaluateExpression(text,values={}){
 const source=String(text);if(source.length>200)throw Error('Expression trop longue');
 const tokens=source.match(/\d+(?:\.\d+)?|\.\d+|[A-Za-z_][A-Za-z0-9_]*|[-+*/(),]|\S/g)||[];let i=0;
 const peek=()=>tokens[i],next=()=>tokens[i++];
 /** @returns {number} */
 const primary=()=>{
  const t=next();if(t===undefined)throw Error('Expression incomplète : '+source);
  if(t==='('){const v=sum();if(next()!==')')throw Error('Parenthèse manquante : '+source);return v}
  if(t==='-')return -primary();if(t==='+')return primary();
  if(/^[\d.]/.test(t))return Number(t);
  if(/^[A-Za-z_]/.test(t)){
   if(peek()==='('){const fn=Object.hasOwn(FUNCTIONS,t)?FUNCTIONS[/** @type {keyof typeof FUNCTIONS} */(t)]:null;if(!fn)throw Error('Fonction inconnue : '+t);next();const args=[sum()];while(peek()===','){next();args.push(sum())}if(next()!==')')throw Error('Parenthèse manquante : '+source);return /** @type {(...a:number[])=>number} */(fn)(...args)}
   if(!Object.hasOwn(values,t))throw Error('Paramètre inconnu : '+t);return Number(values[t]);
  }
  throw Error('Symbole inattendu « '+t+' » dans : '+source);
 };
 const product=()=>{let v=primary();while(peek()==='*'||peek()==='/'){const op=next(),r=primary();v=op==='*'?v*r:v/r}return v};
 const sum=()=>{let v=product();while(peek()==='+'||peek()==='-'){const op=next(),r=product();v=op==='+'?v+r:v-r}return v};
 const value=sum();if(i<tokens.length)throw Error('Expression invalide : '+source);
 if(!Number.isFinite(value))throw Error('Résultat non fini : '+source);return value;
}
/** A number from a recipe value (number or expression). @param {any} v @param {Record<string,number>} p @param {number} [fallback] */
export function num(v,p,fallback=0){if(v===undefined||v===null||v==='')return fallback;if(typeof v==='number')return Number.isFinite(v)?v:fallback;return evaluateExpression(String(v),p)}
const vec3=(/** @type {any} */v,/** @type {Record<string,number>} */p,/** @type {number[]} */d=[0,0,0])=>Array.isArray(v)?[0,1,2].map(i=>num(v[i],p,d[i])):[...d];

// ---- Recipes --------------------------------------------------------------------------------------------------
/** @typedef {{id:string,label?:string,value:number,min?:number,max?:number,step?:number}} ProceduralParam */
/** @typedef {{schema:string,name:string,category?:string,seed?:number,params:ProceduralParam[],parts:any[]}} ProceduralRecipe */
const PART_TYPES=new Set(['box','cylinder','sphere','revolve','extrude','loft','repeat']);
/** Validate loft topology before allocating geometry. @param {any} part */
function validateLoft(part){
 const sections=part.sections;
 if(!Array.isArray(sections)||sections.length<2||sections.length>MAX_POINTS)throw Error('Loft : 2 à '+MAX_POINTS+' sections requises.');
 const n=sections[0]?.length;
 if(!Array.isArray(sections[0])||n<3||n>MAX_POINTS)throw Error('Loft : 3 à '+MAX_POINTS+' points par section.');
 for(const section of sections){
  if(!Array.isArray(section)||section.length!==n)throw Error('Loft : les sections doivent avoir le même nombre de points.');
  for(const point of section){
   if(!Array.isArray(point)||point.length!==3)throw Error('Loft : chaque point doit avoir trois coordonnées.');
   for(const coordinate of point)if(!(typeof coordinate==='number'&&Number.isFinite(coordinate))&&!(typeof coordinate==='string'&&coordinate.trim()&&coordinate.length<=200))throw Error('Loft : coordonnée invalide.');
  }
 }
 for(const key of ['closed','caps'])if(part[key]!==undefined&&typeof part[key]!=='boolean')throw Error('Loft : '+key+' doit être booléen.');
}
/** Checks a recipe (structure and limits). Throws a readable error. @param {any} recipe @returns {ProceduralRecipe} */
export function validateRecipe(recipe){
 if(!recipe||typeof recipe!=='object'||recipe.schema!==PROCEDURAL_SCHEMA)throw Error('Recette procédurale invalide (schema '+PROCEDURAL_SCHEMA+' attendu).');
 if(typeof recipe.name!=='string'||!recipe.name.trim())throw Error('La recette doit avoir un nom.');
 if(!Array.isArray(recipe.params)||recipe.params.length>32)throw Error('Paramètres invalides (32 au plus).');
 const ids=new Set();
 for(const p of recipe.params){if(!p||typeof p.id!=='string'||!/^[A-Za-z_][A-Za-z0-9_]{0,31}$/.test(p.id)||ids.has(p.id)||Object.hasOwn(FUNCTIONS,p.id)||!Number.isFinite(p.value))throw Error('Paramètre invalide : '+JSON.stringify(p));ids.add(p.id)}
 let count=0;const visit=(/** @type {any[]} */parts)=>{if(!Array.isArray(parts))throw Error('Pièces invalides.');for(const part of parts){if(!part||!PART_TYPES.has(part.type))throw Error('Type de pièce inconnu : '+part?.type);if(++count>MAX_PARTS)throw Error('Trop de pièces ('+MAX_PARTS+' au plus).');if(part.type==='loft')validateLoft(part);if(part.type==='repeat')visit([part.part])}};
 visit(recipe.parts);return recipe;
}
/** Parameter values: the recipe's, replaced by the overrides that are valid numbers, clamped to min / max. @param {ProceduralRecipe} recipe @param {Record<string,any>} [overrides] */
export function recipeValues(recipe,overrides={}){
 /** @type {Record<string,number>} */const values={};
 for(const p of recipe.params){const raw=Object.hasOwn(overrides,p.id)?Number(overrides[p.id]):p.value;values[p.id]=clamp(Number.isFinite(raw)?raw:p.value,Number.isFinite(p.min)?Number(p.min):-1e6,Number.isFinite(p.max)?Number(p.max):1e6)}
 return values;
}

// ---- Geometry -------------------------------------------------------------------------------------------------
/** @typedef {{color:string,positions:number[]}} Batch  flat-shaded triangles, 9 numbers each */
/** @typedef {{batches:Map<string,Batch>,count:number}} MeshBuilder */
const newBuilder=()=>(/** @type {MeshBuilder} */({batches:new Map(),count:0}));
const colorOf=(/** @type {any} */c)=>/^#[0-9a-f]{6}$/i.test(String(c||''))?String(c).toLowerCase():'#b0b4ba';
/** A 4×4 column-major matrix from translation, Euler degrees (Y, X, Z order) and scale. */
function matrix(/** @type {number[]} */t,/** @type {number[]} */r=[0,0,0],/** @type {number[]} */s=[1,1,1]){
 const [x,y,z]=r.map(d=>d*Math.PI/180),cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
 // R = Ry * Rx * Rz
 const m=[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz, -cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz, sy*cx,-sx,cy*cx];
 return [m[0]*s[0],m[1]*s[0],m[2]*s[0],0, m[3]*s[1],m[4]*s[1],m[5]*s[1],0, m[6]*s[2],m[7]*s[2],m[8]*s[2],0, t[0],t[1],t[2],1];
}
const multiply=(/** @type {number[]} */a,/** @type {number[]} */b)=>{const o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const apply=(/** @type {number[]} */m,/** @type {number[]} */v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];
function triangle(/** @type {MeshBuilder} */b,/** @type {string} */color,/** @type {number[]} */m,/** @type {number[]} */p,/** @type {number[]} */q,/** @type {number[]} */r){
 if((b.count+=3)>MAX_VERTICES)throw Error('Modèle trop détaillé ('+MAX_VERTICES+' sommets au plus) : réduis les segments ou les répétitions.');
 let batch=b.batches.get(color);if(!batch){batch={color,positions:[]};b.batches.set(color,batch)}
 batch.positions.push(...apply(m,p),...apply(m,q),...apply(m,r));
}
const quad=(/** @type {MeshBuilder} */b,/** @type {string} */c,/** @type {number[]} */m,/** @type {number[]} */p,/** @type {number[]} */q,/** @type {number[]} */r,/** @type {number[]} */s)=>{triangle(b,c,m,p,q,r);triangle(b,c,m,p,r,s)};
// A ring of points: a lathe / sweep cross-section.
function rings(/** @type {MeshBuilder} */b,/** @type {string} */color,/** @type {number[]} */m,/** @type {number[][][]} */list,/** @type {boolean} */closed,/** @type {boolean} */caps){
 for(let k=0;k+1<list.length;k++){const a=list[k],c=list[k+1],n=a.length;for(let i=0;i<(closed?n:n-1);i++){const j=(i+1)%n;quad(b,color,m,a[i],a[j],c[j],c[i])}}
 if(caps&&closed){const fan=(/** @type {number[][]} */ring,/** @type {boolean} */flip)=>{const c=ring.reduce((s,p)=>[s[0]+p[0]/ring.length,s[1]+p[1]/ring.length,s[2]+p[2]/ring.length],[0,0,0]);for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;if(flip)triangle(b,color,m,c,ring[j],ring[i]);else triangle(b,color,m,c,ring[i],ring[j])}};fan(list[0],true);fan(list[list.length-1],false)}
}
// Paths: a list of points, or a line / arc / circle described by numbers.
function pathPoints(/** @type {any} */path,/** @type {Record<string,number>} */p){
 if(Array.isArray(path)){const pts=path.slice(0,MAX_POINTS).map(v=>vec3(v,p));if(pts.length<2)throw Error('Un chemin a au moins deux points.');return pts}
 if(path?.line!==undefined){const l=num(path.line,p,1),axis=path.axis==='x'?0:path.axis==='z'?2:1;const a=[0,0,0],e=[0,0,0];e[axis]=l;return [a,e]}
 if(path?.arc!==undefined||path?.circle!==undefined){
  const radius=num(path.radius??path.circle,p,1),angle=path.circle!==undefined?360:num(path.arc,p,90),n=clamp(Math.round(num(path.segments,p,16)),2,MAX_SEGMENTS);
  return Array.from({length:n+1},(_,i)=>{const t=(angle*i/n)*Math.PI/180;return [radius*Math.cos(t),0,radius*Math.sin(t)]});
 }
 throw Error('Chemin invalide : '+JSON.stringify(path));
}
function shapePoints(/** @type {any} */shape,/** @type {Record<string,number>} */p){
 if(shape?.rect){const [w,h]=[num(shape.rect[0],p,.1),num(shape.rect[1],p,.1)];return [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]}
 if(shape?.circle!==undefined){const r=num(shape.circle,p,.1),n=clamp(Math.round(num(shape.segments,p,8)),3,MAX_SEGMENTS);return Array.from({length:n},(_,i)=>{const t=i/n*Math.PI*2;return [r*Math.cos(t),r*Math.sin(t)]})}
 if(Array.isArray(shape?.points)){const pts=shape.points.slice(0,MAX_POINTS).map((/** @type {any} */v)=>[num(v[0],p),num(v[1],p)]);if(pts.length<3)throw Error('Une forme a au moins trois points.');return pts}
 throw Error('Forme invalide : '+JSON.stringify(shape));
}
// Seeded random, so a recipe always gives the same model.
function random(/** @type {number} */seed){let t=(Math.floor(seed)>>>0)+0x6d2b79f5;return ()=>{t=(t+0x6d2b79f5)>>>0;let r=Math.imul(t^(t>>>15),1|t);r^=r+Math.imul(r^(r>>>7),61|r);return ((r^(r>>>14))>>>0)/4294967296}}
const sub=(/** @type {number[]} */a,/** @type {number[]} */b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=(/** @type {number[]} */a)=>Math.hypot(a[0],a[1],a[2]),norm=(/** @type {number[]} */a)=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},cross=(/** @type {number[]} */a,/** @type {number[]} */b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// A frame (side, up) perpendicular to a tangent, kept stable along the path.
function frame(/** @type {number[]} */t,/** @type {number[]|null} */previousUp){let up=previousUp||[0,1,0];if(Math.abs(t[0]*up[0]+t[1]*up[1]+t[2]*up[2])>.98)up=Math.abs(t[1])<.9?[0,1,0]:[1,0,0];const side=norm(cross(t,up));return {side,up:norm(cross(side,t))}}

function addPart(/** @type {MeshBuilder} */b,/** @type {any} */part,/** @type {Record<string,number>} */p,/** @type {number[]} */parent,/** @type {()=>number} */rnd){
 const m=multiply(parent,matrix(vec3(part.at,p),vec3(part.rotate,p),vec3(part.scale,p,[1,1,1]))),color=colorOf(part.color);
 switch(part.type){
  case 'box':{const [x,y,z]=vec3(part.size,p,[1,1,1]).map(v=>Math.abs(v)/2);
   const bevel=clamp(num(part.bevel,p,0),0,.5),edge=Math.min(x,y,z)*2*bevel;
   if(edge>0){
    // Kit bevelBox convention: ratio of the shortest full dimension.
    // Inset end rings cannot have crossing edges at large bevel values.
    const oct=(/** @type {number} */zz,/** @type {number} */inset)=>{
     const a=x-inset,d=y-inset,k=Math.min(edge,a,d);
     return [[a-k,d,zz],[a,d-k,zz],[a,-d+k,zz],[a-k,-d,zz],[-a+k,-d,zz],[-a,-d+k,zz],[-a,d-k,zz],[-a+k,d,zz]].reverse();
    };
    rings(b,color,m,[oct(-z,edge),oct(-z+edge,0),oct(z-edge,0),oct(z,edge)],true,true);break;
   }
   const c=(/** @type {number} */i,/** @type {number} */j,/** @type {number} */k)=>[i*x,j*y,k*z];
   quad(b,color,m,c(-1,-1,1),c(1,-1,1),c(1,1,1),c(-1,1,1));quad(b,color,m,c(1,-1,-1),c(-1,-1,-1),c(-1,1,-1),c(1,1,-1));
   quad(b,color,m,c(1,-1,1),c(1,-1,-1),c(1,1,-1),c(1,1,1));quad(b,color,m,c(-1,-1,-1),c(-1,-1,1),c(-1,1,1),c(-1,1,-1));
   quad(b,color,m,c(-1,1,1),c(1,1,1),c(1,1,-1),c(-1,1,-1));quad(b,color,m,c(-1,-1,-1),c(1,-1,-1),c(1,-1,1),c(-1,-1,1));break}
  case 'cylinder':{const r0=num(part.radius,p,.5),r1=num(part.radiusTop,p,r0),h=num(part.height,p,1),n=clamp(Math.round(num(part.segments,p,12)),3,MAX_SEGMENTS);
   const ring=(/** @type {number} */r,/** @type {number} */y)=>Array.from({length:n},(_,i)=>{const t=-i/n*Math.PI*2;return [r*Math.cos(t),y,r*Math.sin(t)]});
   rings(b,color,m,[ring(r0,0),ring(r1,h)],true,part.caps!==false);break}
  case 'sphere':{const r=num(part.radius,p,.5),n=clamp(Math.round(num(part.segments,p,12)),3,MAX_SEGMENTS),k=clamp(Math.round(num(part.rings,p,8)),2,MAX_SEGMENTS),noise=num(part.noise,p,0),squash=vec3(part.squash,p,[1,1,1]);
   // Noise moves each vertex once (shared between faces), so a rock stays closed.
   const grid=Array.from({length:k+1},(_,j)=>Array.from({length:n},(_,i)=>{const a=j/k*Math.PI,t=-i/n*Math.PI*2,f=j===0||j===k?1:1+(rnd()*2-1)*noise;return [r*f*Math.sin(a)*Math.cos(t)*squash[0],r*Math.cos(a)*squash[1]*(j===0||j===k?1+(rnd()*2-1)*noise*.5:f),r*f*Math.sin(a)*Math.sin(t)*squash[2]]}));
   grid.reverse();rings(b,color,m,grid,true,false);break}
  case 'revolve':{const profile=(part.profile||[]).slice(0,MAX_POINTS).map((/** @type {any} */v)=>[Math.max(0,num(v[0],p)),num(v[1],p)]);if(profile.length<2)throw Error('Un profil de révolution a au moins deux points.');
   const n=clamp(Math.round(num(part.segments,p,16)),3,MAX_SEGMENTS);
   rings(b,color,m,profile.map((/** @type {number[]} */[r,y])=>Array.from({length:n},(_,i)=>{const t=-i/n*Math.PI*2;return [r*Math.cos(t),y,r*Math.sin(t)]})),true,part.caps!==false);break}
  // The cross-section is walked the other way round so the faces look outwards (side × up turns clockwise).
  case 'extrude':{const pts=pathPoints(part.path,p),shape=shapePoints(part.shape,p).reverse(),taper=Array.isArray(part.taper)?[num(part.taper[0],p,1),num(part.taper[1],p,1)]:[1,1];
   let total=0;const lengths=[0];for(let i=1;i<pts.length;i++){total+=len(sub(pts[i],pts[i-1]));lengths.push(total)}
   /** @type {number[]|null} */
   let up=null;const list=pts.map((point,i)=>{const t=norm(sub(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)]));const f=frame(t,up);up=f.up;const s=taper[0]+(taper[1]-taper[0])*(total?lengths[i]/total:0);
    return shape.map((/** @type {number[]} */[x,y])=>[point[0]+(f.side[0]*x+f.up[0]*y)*s,point[1]+(f.side[1]*x+f.up[1]*y)*s,point[2]+(f.side[2]*x+f.up[2]*y)*s])});
   rings(b,color,m,list,true,part.caps!==false);break}
  case 'loft':{
   const closed=part.closed!==false,caps=part.caps!==false,n=part.sections[0].length;
   const vertices=6*(part.sections.length-1)*(closed?n:n-1)+(closed&&caps?6*n:0);
   if(b.count+vertices>MAX_VERTICES)throw Error('Modèle trop détaillé ('+MAX_VERTICES+' sommets au plus) : réduis les sections du loft.');
   const list=part.sections.map((/** @type {any[]} */section)=>section.map(point=>vec3(point,p)));
   rings(b,color,m,list,closed,caps);break}
  case 'repeat':{const n=clamp(Math.round(num(part.count,p,2)),0,MAX_REPEAT);if(!n)break;
   const jitterRotate=num(part.jitter?.rotate,p,0),jitterScale=num(part.jitter?.scale,p,0),jitterOffset=num(part.jitter?.offset,p,0);
   if(part.path!==undefined){
    const pts=pathPoints(part.path,p),lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+len(sub(pts[i],pts[i-1])));const total=/** @type {number} */(lengths.at(-1));
    for(let k=0;k<n;k++){const d=n===1?0:total*k/(n-1);let i=1;while(i<pts.length-1&&lengths[i]<d)i++;const u=lengths[i]===lengths[i-1]?0:(d-lengths[i-1])/(lengths[i]-lengths[i-1]);
     const at=[0,1,2].map(a=>pts[i-1][a]+(pts[i][a]-pts[i-1][a])*u),t=norm(sub(pts[i],pts[i-1])),yaw=part.align===false?0:Math.atan2(t[0],t[2])*180/Math.PI;
     const s=1+(rnd()*2-1)*jitterScale;at[0]+=(rnd()*2-1)*jitterOffset;at[2]+=(rnd()*2-1)*jitterOffset;
     addPart(b,part.part,p,multiply(m,matrix(at,[0,yaw+(rnd()*2-1)*jitterRotate,0],[s,s,s])),rnd)}
   }else{const step=vec3(part.step,p,[1,0,0]);for(let k=0;k<n;k++){const s=1+(rnd()*2-1)*jitterScale;addPart(b,part.part,p,multiply(m,matrix([step[0]*k+(rnd()*2-1)*jitterOffset,step[1]*k,step[2]*k+(rnd()*2-1)*jitterOffset],[0,(rnd()*2-1)*jitterRotate,0],[s,s,s])),rnd)}}
   break}
 }
}
/**
 * Builds the mesh of a recipe: flat-shaded triangles grouped by colour, with its bounds.
 * @param {any} recipe @param {Record<string,any>} [overrides]
 */
export function buildProceduralMesh(recipe,overrides={}){
 const r=validateRecipe(recipe),values=recipeValues(r,overrides),b=newBuilder(),rnd=random(num(r.seed,values,1));
 for(const part of r.parts){if(part.enabled===false)continue;addPart(b,part,values,matrix([0,0,0]),rnd)}
 const batches=[...b.batches.values()].filter(x=>x.positions.length);
 if(!batches.length)throw Error('La recette ne produit aucune géométrie.');
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const x of batches)for(let i=0;i<x.positions.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],x.positions[i+a]);max[a]=Math.max(max[a],x.positions[i+a])}
 return {batches,values,bounds:{min,max,size:[0,1,2].map(a=>max[a]-min[a])},vertexCount:b.count};
}

// ---- GLB ------------------------------------------------------------------------------------------------------
const rgb=(/** @type {string} */hex)=>[1,3,5].map(i=>Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2));
/**
 * The mesh as a GLB 2.0 file (one primitive and one material per colour, normals per face). The recipe and the
 * values used are kept in asset.extras.warlikeProcedural. @param {ReturnType<typeof buildProceduralMesh>} mesh
 * @param {{recipe?:any,name?:string}} [meta] @returns {ArrayBuffer}
 */
export function proceduralMeshToGlb(mesh,{recipe=null,name='Procedural'}={}){
 /** @type {any[]} */
 const views=[];
 /** @type {any[]} */
 const accessors=[];
 /** @type {any[]} */
 const primitives=[];
 /** @type {any[]} */
 const materials=[];
 /** @type {Uint8Array[]} */
 const chunks=[];
 let length=0;
 const add=(/** @type {Float32Array} */data,/** @type {string} */type,/** @type {number[]|null} */min=null,/** @type {number[]|null} */max=null)=>{views.push({buffer:0,byteOffset:length,byteLength:data.byteLength});chunks.push(new Uint8Array(data.buffer));length+=data.byteLength;accessors.push({bufferView:views.length-1,componentType:5126,type,count:data.length/3,...(min?{min,max}:{})});return accessors.length-1};
 for(const batch of mesh.batches){
  const positions=new Float32Array(batch.positions),normals=new Float32Array(positions.length),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=9){const a=[positions[i],positions[i+1],positions[i+2]],n=norm(cross(sub([positions[i+3],positions[i+4],positions[i+5]],a),sub([positions[i+6],positions[i+7],positions[i+8]],a)));for(let k=0;k<9;k+=3){normals[i+k]=n[0];normals[i+k+1]=n[1];normals[i+k+2]=n[2]}}
  for(let i=0;i<positions.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],positions[i+a]);max[a]=Math.max(max[a],positions[i+a])}
  const position=add(positions,'VEC3',min,max),normal=add(normals,'VEC3');
  materials.push({name:batch.color,pbrMetallicRoughness:{baseColorFactor:[...rgb(batch.color),1],metallicFactor:0,roughnessFactor:.85}});
  primitives.push({attributes:{POSITION:position,NORMAL:normal},material:materials.length-1});
 }
 const json={asset:{version:'2.0',generator:'WarLike procedural models',extras:recipe?{warlikeProcedural:{recipe,values:mesh.values}}:undefined},
  buffers:[{byteLength:length}],bufferViews:views,accessors,materials,meshes:[{name,primitives}],nodes:[{name,mesh:0}],scenes:[{nodes:[0]}],scene:0};
 const text=new TextEncoder().encode(JSON.stringify(json)),jsonSize=Math.ceil(text.length/4)*4,binSize=Math.ceil(length/4)*4,total=28+jsonSize+binSize;
 const out=new Uint8Array(total),view=new DataView(out.buffer);
 view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,total,true);view.setUint32(12,jsonSize,true);view.setUint32(16,0x4e4f534a,true);
 out.fill(32,20,20+jsonSize);out.set(text,20);view.setUint32(20+jsonSize,binSize,true);view.setUint32(24+jsonSize,0x004e4942,true);
 let offset=28+jsonSize;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength}
 return out.buffer;
}
/** The recipe kept in a GLB made by this module, or null. @param {ArrayBuffer} buffer */
export function proceduralRecipeOfGlb(buffer){
 try{const v=new DataView(buffer);if(v.getUint32(0,true)!==0x46546c67)return null;const length=v.getUint32(12,true);const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)));const data=json.asset?.extras?.warlikeProcedural;return data?.recipe?{recipe:validateRecipe(data.recipe),values:data.values||{}}:null}catch{return null}
}
