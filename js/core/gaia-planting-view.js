// Drawing of the Gaia plants (GAIA.BIOME.10): GPU instancing, chunks culled by the camera, by the sun's shadow volume and
// by distance, three levels of detail, and meadows that thin out far away. Chunks are planted when the camera gets near,
// within a time budget per image; far ones are gathered by regions of 128 m, one draw each.
import {gaiaPlanting,chunkKey} from './gaia-planting.js';
import {SPAWNER_CHUNK as SIZE,SPAWNER_STRIDE as STRIDE,plantedColor} from './gaia-spawner.js';
import {instanceStride3d as OUT} from './instancing-3d.js';
import {sphereInFrustum3d,sphereInShadowFrame3d} from './frustum-culling-3d.js';
import {mergedLod3d,plainColours3d} from './mesh-lod.js';

const REGION=4,THIN=1.2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
/** Distances (metres) at which a plant of this height changes to its lighter meshes. */
export const plantLodDistances=height=>[Math.max(14,height*7),Math.max(28,height*18)];
/** Share of a small plant drawn at a distance: all up to 45 % of its range, then fewer and fewer. */
export const plantShare=(item,distance,range)=>item.height>=THIN?1:clamp(1-(distance/range-.45)/.55*.8,.2,1);

/** @param {{gl:any,models:Map<string,any>,ensureModel:(id:string)=>void,makeBuffer:(data:Float32Array)=>any,draw:Function}} options */
export function createPlantingView({gl,models,ensureModel,makeBuffer,draw,planting=gaiaPlanting}){
 /** GPU side of each plan. @type {Map<number,any>} */const views=new Map();
 const meshes=/** @type {WeakMap<object,Map<string,any>>} */(new WeakMap());let frame=0,gpuBytes=0,first=true;
 const upload=data=>{const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gpuBytes+=data.byteLength;return {buffer,bytes:data.byteLength}};
 const free=entry=>{if(entry?.buffer){gl.deleteBuffer(entry.buffer);gpuBytes-=entry.bytes;entry.buffer=null}};
 const release=view=>{for(const c of view.chunks.values())c.parts.forEach(free);for(const r of view.regions.values())r.parts.forEach(free)};
 /** What is drawn for a model at a level: a list of { mesh, triangles, roughness, metallic, tint }. */
 const levels=(item,model)=>{
  let own=meshes.get(model);if(!own)meshes.set(model,own=new Map());let list=own.get(item.leaf);if(list)return list;
  const full=model.parts.map(p=>({mesh:p.mesh,triangles:(p.mesh.indexCount??p.mesh.count)/3,roughness:clamp(Number(p.roughness??.8),.04,1),tint:plantedColor(p.color,item.leaf),metallic:p.exportDefaultMetal?0:clamp(Number(p.metallic)||0,0,1)})),sum=l=>l.reduce((n,p)=>n+p.triangles,0),source=model.geometry?.parts||[];
  list=[full,full,full];
  if(!model.geometry?.rig&&source.length&&plainColours3d(source)){let last=full;
   [5,3].forEach((cells,i)=>{const data=mergedLod3d(source,cells,p=>plantedColor(p.color||[1,1,1,1],item.leaf));
    // Kept when it is really lighter, or saves draws; never an empty shape.
    if(data&&data.triangles>=4&&(data.triangles<sum(last)*.75||last.length>1&&data.triangles<=sum(last))){const mesh=makeBuffer(data.vertices);mesh.colorBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh.colorBuffer);gl.bufferData(gl.ARRAY_BUFFER,data.colors,gl.STATIC_DRAW);mesh.alphaMode='OPAQUE';last=[{mesh,triangles:data.triangles,roughness:.85,tint:null,metallic:0}]}
    list[i+1]=last});
   list.owned=[...new Set([list[1],list[2]])].filter(l=>l!==full).flatMap(l=>l.map(p=>p.mesh))}
  own.set(item.leaf,list);model.disposePlants=()=>{for(const l of own.values())for(const m of l.owned||[]){gl.deleteBuffer(m.buffer);gl.deleteBuffer(m.colorBuffer)}own.clear()};
  return list;
 };
 /** Library coordinates → instance attributes: the size of a model is known once it is loaded. */
 const write=(data,i,out,at,size)=>{const a=i*STRIDE,h=data[a+3],scale=h/Math.max(1e-4,size[1]),x=data[a+4],y=data[a+5],z=data[a+6],w=data[a+7],tint=data[a+8];
  out[at]=data[a]+2*(x*y-w*z)*h/2;out[at+1]=data[a+1]+(1-2*(x*x+z*z))*h/2;out[at+2]=data[a+2]+2*(y*z+w*x)*h/2;out[at+3]=out[at+4]=out[at+5]=scale;out[at+6]=x;out[at+7]=y;out[at+8]=z;out[at+9]=w;out[at+10]=out[at+11]=out[at+12]=tint;out[at+13]=1};
 /**
  * Adds the visible plants to the draw list.
  * @param {{entities:any[],spawners:any[],camera:any,aspect:number,pixelHeight:number,cull:boolean,shadowFrame:any,shadows:boolean,lamps:{c:number[],r:number}[],reach:number,time:number,playing:boolean,paused:boolean,budget?:number,push:(entry:any)=>void}} o
  */
 function render(o){
  frame++;let gathering=0;const started=performance.now();if(!o.paused)planting.follow(o.entities,o.spawners,{playing:o.playing});
  const eye=o.camera.eye,stats=/** @type {any} */({}),wanted=/** @type {any[]} */([]),totals={loaded:0,drawn:0,shadowOnly:0,draws:0,triangles:0,pending:0,levels:[0,0,0],culledChunks:0};
  const live=new Set();
  for(const spawner of o.spawners){
   const plan=planting.plan(spawner.id);if(!plan)continue;live.add(spawner.id);let view=views.get(spawner.id);
   if(!view||view.plan!==plan){if(view)release(view);views.set(spawner.id,view={plan,chunks:new Map(),regions:new Map()})}
   const items=plan.items.map(item=>{ensureModel(item.assetId);const model=models.get(item.assetId),ready=model?.status==='ready',lod=plantLodDistances(item.height).map(d=>d*o.reach);return {item,model:ready?model:null,range:item.draw*o.reach,lod,meshes:ready?levels(item,model):null,shadows:item.height>=.8}});
   const range=Math.max(...items.map(i=>i.range)),far=Math.max(...items.map(i=>i.lod[1])),S=SIZE*REGION,own={drawn:0,loaded:0,pending:0};
   const place=(center,radius)=>{const distance=Math.hypot(center[0]-eye[0],center[2]-eye[2])-radius;if(distance>range)return null;const sphere={center,radius},seen=!o.cull||sphereInFrustum3d(o.camera,o.aspect,sphere,0),shade=o.shadows&&(!o.shadowFrame||sphereInShadowFrame3d(o.shadowFrame,sphere)),lamp=!seen&&o.lamps.some(l=>Math.hypot(center[0]-l.c[0],center[1]-l.c[1],center[2]-l.c[2])<l.r+radius);return {distance:Math.max(0,distance),seen,shade,lamp}};
   const emit=(k,entry,count,level,where)=>{
    const {item,meshes:list,range:limit,shadows}=items[k];if(where.distance>limit||!list)return;const throws=shadows&&(where.shade||where.lamp);if(!where.seen&&!throws)return;
    const n=Math.max(1,Math.round(count*plantShare(item,where.distance,limit))),parts=list[level];entry.used=frame;
    if(where.seen){own.drawn+=n;totals.levels[level]+=n;totals.draws+=parts.length;for(const p of parts)totals.triangles+=p.triangles*n}else totals.shadowOnly+=n;
    for(const p of parts)o.push({draw:()=>draw(p.mesh,entry.buffer,n,p.roughness,item.wind*.5,o.time,false,p.tint,p.metallic),object:throws?null:{castShadows:false},shadowOnly:!where.seen,inShadow:throws});
   };
   const [low,high]=plan.relief(),mid=(low+high)/2,tall=Math.max(...plan.items.map(i=>i.height*(1+i.variation)*Math.max(1,i.footprint*2)));
   for(const [bx,bz,ex,ez] of plan.bounds()){
    const ax=Math.max(bx,eye[0]-range),az=Math.max(bz,eye[2]-range),cx1=Math.min(ex,eye[0]+range),cz1=Math.min(ez,eye[2]+range);if(ax>=cx1||az>=cz1)continue;
    for(let rz=Math.floor(az/S);rz<=Math.floor((cz1-1e-6)/S);rz++)for(let rx=Math.floor(ax/S);rx<=Math.floor((cx1-1e-6)/S);rx++){
     const key=chunkKey(rx,rz);let region=view.regions.get(key);if(!region)view.regions.set(key,region={parts:[],seen:0,signature:'',count:0,center:null,radius:0});if(region.seen===frame)continue;region.seen=frame;
     const around=place([(rx+.5)*S,mid,(rz+.5)*S],Math.hypot(S/2,S/2,(high-low)/2)+tall);if(!around)continue;
     const visible=around.seen||around.shade||around.lamp;let whole=around.distance>=far,signature='';const chunks=[];
     for(let z=rz*REGION;z<(rz+1)*REGION;z++)for(let x=rx*REGION;x<(rx+1)*REGION;x++){
      if(!plan.covers(x,z))continue;const chunk=plan.chunks.get(chunkKey(x,z));
      if(!chunk){const d=Math.hypot((x+.5)*SIZE-eye[0],(z+.5)*SIZE-eye[2]);if(d-SIZE*.71<=range&&!o.paused){wanted.push({plan,x,z,d:visible?d:d+range});own.pending++}whole=false;continue}
      chunk.used=frame;own.loaded+=chunk.count;if(chunk.count)chunks.push(chunk);signature+=chunk.serial+','}
     if(!visible){totals.culledChunks+=chunks.length;continue}if(!chunks.length)continue;
     const stale=region.signature!==signature||region.models?.some((/** @type {any} */m,/** @type {number} */i)=>m!==items[i].model);
     // Gathering a region takes a few milliseconds: when this image has spent its share, its chunks are drawn one by one.
     if(whole&&items.every(i=>i.model||i.item.weight<=0)&&(!stale||gathering<4)){
      if(stale){const from=performance.now();
       region.parts.forEach(free);region.signature=signature;region.models=items.map(i=>i.model);
       region.parts=items.map((it,k)=>{const lists=chunks.map(c=>c.parts.find(p=>p.item===k)).filter(Boolean),count=lists.reduce((n,p)=>n+p.count,0);if(!count||!it.model)return null;
        // One plant of each chunk in turn: drawing fewer still thins the region evenly.
        const out=new Float32Array(count*OUT),size=it.model.normalizedSize||[1,1,1],longest=Math.max(...lists.map(p=>p.count));let at=0;for(let i=0;i<longest;i++)for(const p of lists)if(i<p.count){write(p.data,i,out,at,size);at+=OUT}
        return {...upload(out),count,used:frame}});gathering+=performance.now()-from;
      }
      region.parts.forEach((entry,k)=>{if(entry)emit(k,entry,entry.count,2,around)});continue;
     }
     for(const chunk of chunks){
      const where=place(chunk.center,chunk.radius);if(!where||!(where.seen||where.shade||where.lamp)){totals.culledChunks++;continue}
      const id=chunkKey(chunk.cx,chunk.cz);let kept=view.chunks.get(id);if(!kept||kept.chunk!==chunk){kept?.parts.forEach(free);view.chunks.set(id,kept={chunk,parts:chunk.parts.map(()=>({buffer:null,bytes:0,model:null,used:frame}))})}kept.used=frame;
      chunk.parts.forEach((part,i)=>{const it=items[part.item],entry=kept.parts[i];if(!it.model||where.distance>it.range)return;
       if(entry.model!==it.model){free(entry);const out=new Float32Array(part.count*OUT),size=it.model.normalizedSize||[1,1,1];for(let n=0;n<part.count;n++)write(part.data,n,out,n*OUT,size);Object.assign(entry,upload(out));entry.model=it.model}
       emit(part.item,entry,part.count,where.distance<it.lod[0]?0:where.distance<it.lod[1]?1:2,where)});
     }
    }
   }
   totals.drawn+=own.drawn;totals.loaded+=own.loaded;totals.pending+=own.pending;stats[spawner.id]={total:own.loaded,drawn:own.drawn,loaded:own.loaded,pending:own.pending,limited:[...plan.chunks.values()].some(c=>c.limited)};
  }
  // Plant what is missing, nearest first. The first image waits a little longer so a scene does not open empty.
  wanted.sort((a,b)=>a.d-b.d);const budget=o.budget??(first?60:6);let planted=0;for(const w of wanted){if(planted&&performance.now()-started>budget)break;planting.chunk(w.plan,w.x,w.z);planted++}if(wanted.length)first=false;
  if(frame%120===0)sweep();
  for(const [id,view] of views)if(!live.has(id)){release(view);views.delete(id)}
  return {spawners:stats,...totals,gpuBytes,ms:performance.now()-started};
 }
 /** Gives back what has not been used for a few seconds. */
 function sweep(){for(const view of views.values()){
  for(const [k,c] of view.chunks)if(frame-c.used>300||view.plan.chunks.get(k)!==c.chunk){c.parts.forEach(free);view.chunks.delete(k)}
  for(const [k,r] of view.regions)if(frame-r.seen>300||r.parts.length&&r.parts.every(p=>!p||frame-p.used>600)){r.parts.forEach(free);if(frame-r.seen>300)view.regions.delete(k);else Object.assign(r,{parts:[],signature:''})}
  for(const [k,c] of view.plan.chunks)if(c.used&&frame-c.used>900)view.plan.chunks.delete(k)}}
 return {render,release(){for(const v of views.values())release(v);views.clear()}};
}
