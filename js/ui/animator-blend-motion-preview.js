// Editor-only isolated preview. Never steps the scene or writes an Animator parameter.
import {animatorBlendSamples,animatorPoseOptions,animatorStateMirrored} from '../core/animator-graph.js';
import {sampleRigPose,deformGlbParts} from '../core/gltf-animation.js';
import {drawSpriteSheet2d} from '../core/sprite-animation-2d.js';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
/** State-local sampling, matching the runtime's blend weights and state time mapping. */
export function blendPreviewFrame(selected,parameters,elapsed){
 const duration=Math.max(.05,finite(selected.duration,1)),speed=clamp(finite(selected.speed,1),.05,4)*(selected.speedParameter?clamp(finite(parameters[selected.speedParameter],1),0,10):1);
 const time=selected.timeParameter?clamp(finite(parameters[selected.timeParameter]),0,1)*duration:Math.max(0,elapsed)*speed+clamp(finite(selected.cycleOffsetParameter?parameters[selected.cycleOffsetParameter]:selected.cycleOffset),0,1)*duration;
 return {samples:animatorBlendSamples(selected,parameters),time,loop:selected.loop!==false,mirror:animatorStateMirrored(selected,parameters),blend:1,layers:[]};
}
// Same tie-breaking as stepSingleAnimator's dominant sprite selection.
export const dominantPreviewClip=samples=>samples.reduce((a,b)=>a.weight>b.weight?a:b,{clip:'',weight:-1}).clip;
function renderMesh(ctx,geometry,vertices){
 const w=ctx.canvas.width,h=ctx.canvas.height,faces=[],stride=Math.max(1,Math.ceil(geometry.triangleCount/3000)||1);
 let index=0;
 const project=(x,y,z)=>{const a=x*.866-z*.5,b=x*.5+z*.866;return [w*.5+a*w*.78,h*.5-(y*.94-b*.342)*h*.78,y*.342+b*.94]};
 for(const [pi,part] of geometry.parts.entries()){
  const a=vertices[pi],color=part.color||[.65,.75,.86];
  for(let i=0;i+17<a.length;i+=18){
   if(index++%stride)continue;
   const p=[project(a[i],a[i+1],a[i+2]),project(a[i+6],a[i+7],a[i+8]),project(a[i+12],a[i+13],a[i+14])];
   if(!p.flat().every(Number.isFinite))continue;
   const shade=clamp(.75+.23*a[i+4]+.1*a[i+3],.3,1),rgb=color.slice(0,3).map(v=>Math.round(clamp(v*shade,0,1)*255));
   faces.push({p,z:(p[0][2]+p[1][2]+p[2][2])/3,fill:'rgb('+rgb.join(',')+')'});
  }
 }
 faces.sort((a,b)=>a.z-b.z);
 for(const face of faces){ctx.beginPath();ctx.moveTo(face.p[0][0],face.p[0][1]);ctx.lineTo(face.p[1][0],face.p[1][1]);ctx.lineTo(face.p[2][0],face.p[2][1]);ctx.closePath();ctx.fillStyle=face.fill;ctx.fill();}
}
export function createBlendMotionPreview({owner,mode,valid=()=>true}){
 const section=document.createElement('div');section.className='creative-card';
 const title=document.createElement('strong');title.textContent='Aperçu animé · état sélectionné';
 const canvas=document.createElement('canvas');canvas.width=240;canvas.height=240;canvas.style.width='100%';canvas.style.maxWidth='240px';canvas.style.background='#202936';canvas.setAttribute('aria-label','Aperçu animé du Blend Tree');
 const message=document.createElement('p');message.className='animator-layer-note';message.textContent='Lancer pour charger les vrais clips.';
 const controls=document.createElement('div');controls.className='creative-toolbar';
 const control=(name,action)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=action;controls.append(b);return b;};
 const ctx=canvas.getContext('2d');let running=false,request=0,generation=0,elapsed=0,last=null,lastDraw=0,source=null,selection=null;const buffers=[];
 const usable=()=>section.isConnected&&!section.closest('[hidden]')&&!section.closest('details:not([open])')&&valid();
 const stop=()=>{running=false;generation++;cancelAnimationFrame(request);request=0;last=null;play.textContent='Lire';};
 const fail=error=>{stop();message.textContent=String(error?.message||error);ctx?.clearRect(0,0,240,240);};
 const paint=()=>{
  if(!source||!selection||!ctx)return;
  const frame=blendPreviewFrame(selection.selected,{...owner.animatorParameters,...selection.parameters},elapsed);
  ctx.clearRect(0,0,240,240);
  if(source.kind==='3d'){
   const options=animatorPoseOptions(frame,source.clips,owner.animationMap||{});
   if(!options.samples.length)throw Error('Aucun clip GLB résolu pour ce mélange.');
   const pose=sampleRigPose(source.geometry.rig,null,0,options);
   renderMesh(ctx,source.geometry,deformGlbParts(source.geometry,pose,{buffers}));
   message.textContent='Pose GLB mélangée · matériaux simplifiés · '+elapsed.toFixed(2)+' s';
  }else{
   const name=dominantPreviewClip(frame.samples),clip=source.clips.find(c=>c.name===name);
   if(!clip)throw Error('Clip sprite absent : '+name);
   const ratio=Math.max(.01,finite(owner.w,1))/Math.max(.01,finite(owner.h,1)),w=Math.min(208,208*ratio),h=Math.min(208,208/ratio);
   const visual={x:(240-w)/2,y:(240-h)/2,w,h,spriteRenderer2d:{tint:owner.spriteRenderer2d?.tint},spriteAnimation2d:{...clip,enabled:true,loop:frame.loop,preview:false}};
   ctx.save();try{if(!!owner.flipX!==frame.mirror){ctx.translate(240,0);ctx.scale(-1,1);}if(!drawSpriteSheet2d(ctx,source.image,visual,frame.time,true))throw Error('Sprite non affichable.');}finally{ctx.restore();}
   message.textContent='Sprite dominant (comme le runtime) · '+name+' · '+elapsed.toFixed(2)+' s';
  }
 };
 const tick=now=>{if(!running||!usable()){stop();return;}if(last!==null)elapsed+=Math.min(.1,(now-last)/1000);last=now;if(now-lastDraw>=50){lastDraw=now;try{paint()}catch(e){fail(e);return;}}request=requestAnimationFrame(tick);};
 const load=async()=>{
  if(mode==='2d'){
   const clips=owner.spriteAnimation2d?.clips;
   if(!clips?.length||!owner.spriteDataUrl)throw Error('Aperçu 2D : une feuille importée avec clips nommés est nécessaire.');
   const image=new Image();image.src=owner.spriteDataUrl;await image.decode();return {kind:'2d',image,clips};
  }
  const id=owner.model3dId||owner.assetId;if(!id)throw Error('Aucun modèle GLB sélectionné.');
  const [{getModelGeometry},{skeletalClips}]=await Promise.all([import('../assets/real-models-3d.js'),import('../core/skeletal-animation.js')]);
  const geometry=await getModelGeometry(id);if(!geometry.rig)throw Error('Ce modèle GLB ne possède pas de rig animé.');
  if(geometry.triangleCount>100000)throw Error('Modèle trop lourd pour cet aperçu CPU (100 000 triangles maximum).');
  const clips=skeletalClips(owner,geometry.rig);if(!clips.length)throw Error('Aucun clip GLB disponible.');return {kind:'3d',geometry,clips};
 };
 const play=control('Lire',async()=>{if(running){stop();return;}if(!usable())return;const token=++generation;running=true;play.textContent='Pause';message.textContent='Chargement des animations…';try{const next=source||await load();if(token!==generation||!running)return;if(!usable()){stop();return;}source=next;last=null;paint();request=requestAnimationFrame(tick);}catch(e){if(token===generation)fail(e);}});
 control('Revenir à 0',()=>{elapsed=0;last=null;if(source&&usable())try{paint()}catch(e){fail(e);}});
 section.append(title,canvas,controls,message);
 return {element:section,setProbe(selected,parameters){selection={selected,parameters};if(source&&usable()&&!running)try{paint()}catch(e){fail(e);}}};
}
