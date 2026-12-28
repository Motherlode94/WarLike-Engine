// Optional local-space locomotion for the 52-joint T-pose profile.
// The Animator owns time. No mutable clocks in the renderer or preview.
import {sampleRigPose,slerpQuaternion as mix} from './gltf-animation.js';
import {heightfieldAt3d} from './gaia-terrain-physics.js';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const plus=(a,b)=>a.map((v,i)=>v+b[i]),minus=(a,b)=>a.map((v,i)=>v-b[i]);
const xyz=(p,i)=>Array.from(p.world[i].slice(12,15));
const sides=['Left','Right'],axes=[[1,0,0],[0,1,0],[0,0,1]];
const walking=new Set(['motion','armed','aim','reload','shoot']);
const profiles=new WeakMap();
function profile(rig){
 if(!profiles.has(rig))profiles.set(rig,Object.fromEntries(rig.nodes.map((n,i)=>[n.name,i])));
 return profiles.get(rig);
}
function weightOf(f,test){
 const blend=f.previous?f.blend:1;
 return (test(f.stateId)?blend:0)+(test(f.previous?.state?.id)?1-blend:0);
}
function edit(pose){
 return pose.nodes.map(n=>({...n}));
}
function localTurn(n,q){
 delete n.matrix;
 n.rotation=q;
}

export function createAdaptiveMotion({constrainRigPose,poseFromNodes,quaternionMultiply:mul,inverse,axisAngle,rotate,fromTo,modelToWorld,worldToModel,applyAnimatorFootIk}){
 const turn=(axis,r)=>axisAngle(axes[axis],r);
 const rebuild=(rig,pose,nodes)=>({...pose,...poseFromNodes(rig,nodes)});
 // Reuse walk/run/sprint below the waist. Reverse the stride clock when
 // backing up. Hip abduction drives lateral steps without twisting the knees.
 function gait(rig,pose,f,weight){
  const {moveX:x=0,moveY:z=0,speed}=f.parameters;
  const length=Math.hypot(x,z);
  if(!(weight>0&&speed>.02&&length>.02))return pose;
  const side=x/length,forward=z/length;
  const action=f.stateId==='shoot'||f.stateId==='reload'||f.stateId==='aim';
  if(!action&&forward>.999&&!['shoot','reload','aim'].includes(f.previous?.state?.id))return pose;
  const idx=profile(rig),nodes=edit(pose);
  const clip=rig.animations.find(c=>c.name===(speed>=6.5?'Sprint':speed>=4?'Run':'Walk'));
  if(!clip)return pose;
  const t=f.layerTime||0,amount=weight*clamp(speed/2.2);
  const cycle=sampleRigPose(rig,clip,forward<0?(clip.duration-t%clip.duration):t%clip.duration);
  const hips=idx.Hips;
  nodes[hips].translation=nodes[hips].translation.map((v,i)=>i===1?v+(cycle.nodes[hips].translation[i]-v)*amount:v);
  for(const name of sides){
   const sign=name==='Left'?1:-1;
   const wave=Math.sin(t*2*Math.PI/clip.duration+sign*.55)*sign;
   const swing=side*wave;
   const spread=clamp(swing*sign,-.13,.46)*sign;
   const roll=spread*.58;
   const bend=Math.abs(side)*(.32+.45*Math.max(0,Math.cos(t*2*Math.PI/clip.duration)*sign));
   for(const [part,pitch,bank] of [['UpLeg',-bend*.55,roll],['Leg',bend,0],['Foot',-bend*.45,-roll],['ToeBase',0,0]]){
    const i=idx[name+part];
    const lateral=mul(turn(2,bank),turn(0,pitch));
    const q=mix(cycle.nodes[i].rotation,lateral,Math.abs(side));
    localTurn(nodes[i],mix(nodes[i].rotation,q,amount));
   }
  }
  return rebuild(rig,pose,nodes);
 }
 // Rotate the pelvis onto the belly, extend the neck, and advance
 // opposite shoulder and knee together. Retain the weapon's world aim.
 function prone(rig,pose,f,weight,clips){
  const idx=profile(rig),nodes=edit(pose),hips=idx.Hips;
  const armed=f.parameters.armed;
  const source=clips.find(c=>c.name===(armed?'Aim':'Idle'));
  if(!source)return pose;
  const base=poseFromNodes(rig,sampleRigPose(rig,source,f.layerTime||0).nodes);
  const phase=(f.layerTime||0)*5,travel=clamp(f.parameters.speed/1.5);
  const wave=Math.sin(phase)*travel;
  const set=(name,q)=>localTurn(nodes[idx[name]],mix(nodes[idx[name]].rotation,q,weight));
  const tilt=Math.PI/2;
  set('Hips',mul(turn(0,tilt),turn(2,wave*.08)));
  nodes[hips].translation=nodes[hips].translation.map((v,i)=>v+weight*([.03*wave,.27+.012*travel*Math.cos(2*phase),0][i]-v));
  set('Spine',turn(0,-.16));set('Spine1',turn(0,-.16));set('Spine2',turn(0,-.10));
  set('Neck',turn(0,-.48));set('Head',turn(0,-.46));
  for(const side of sides){
   const sign=side==='Left'?1:-1,step=Math.max(0,wave*sign);
   set(side+'UpLeg',mul(turn(2,sign*(.19+step*.53)),turn(0,-.15)));
   set(side+'Leg',mul(turn(2,-sign*step*.61),turn(0,.10)));
   set(side+'Foot',turn(0,-1.18));
   set(side+'Shoulder',turn(1,sign*.08+wave*.15));
   const arm=idx[side+'Arm'];
   const correction=turn(0,-tilt+.42);
   set(side+'Arm',armed?mul(turn(1,-sign*.08-wave*.15),mul(correction,base.rotations[arm])):
    mul(correction,turn(1,-sign*1.16)));
   for(const part of ['ForeArm','Hand'])set(side+part,armed?base.nodes[idx[side+part]].rotation:turn(1,-sign*.56));
   if(armed)for(const digit of ['Thumb','Index','Middle','Ring','Little'])for(let k=1;k<=3;k++){
    const name=side+'Hand'+digit+k;
    set(name,base.nodes[idx[name]].rotation);
   }
  }
  const out=rebuild(rig,pose,nodes);
  if(armed)return out;
  return constrainRigPose(rig,out,sides.map(side=>{
   const sign=side==='Left'?1:-1;
   return {type:'twoBone',bone:side+'Arm',mid:side+'ForeArm',tip:side+'Hand',weight,
    target:[sign*.20,.13+.06*Math.max(0,sign*wave),.77+sign*wave*.095],pole:[sign*.45,.02,.54]};
  }));
 }
 function terrain(owner,g,pose,entities,weight,authored){
  const rig=g.rig,idx=profile(rig),base=Number(owner.elevation3d)||0;
  const fields=entities.filter(o=>o.terrainHeightfield&&o.enabled!==false&&o.collision3d!==false);
  if(!fields.length)return null; // no usable terrain: caller falls back to ordinary Foot IK
  function floor([x,,z]){
   let top=null;
   for(const o of fields){
    const sample=heightfieldAt3d(o.terrainHeightfield,x,z);
    const y=sample==null?null:sample+(Number(o.elevation3d)||0); // world-space contact height
    if(y!=null&&Math.abs(y-base)<.5&&(top==null||y>top))top=y;
   }
   return top;
  }
  const soles=[];
  for(const name of sides){
   if(authored?.some(goal=>goal.enabled!==false&&goal.tip===name+'Foot'&&goal.weight>0))continue;
   const i=idx[name+'Foot'],p=xyz(pose,i),world=modelToWorld(owner,g,p),h=floor(world);
   if(h==null)continue;
   const d=.10,x=floor(plus(world,[d,0,0])),z=floor(plus(world,[0,0,d]));
   if(x==null||z==null)continue;
   const normal=[clamp((h-x)/d,-.65,.65),1,clamp((h-z)/d,-.65,.65)];
   const up=minus(worldToModel(owner,g,plus(world,normal)),p);
   soles.push({i,h,up,contact:clamp((.26-(world[1]-base))/.13)});
  }
  if(!soles.length)return null; // no usable contact: ordinary Foot IK still applies
  const before=poseFromNodes(rig,pose.nodes);
  // Lower the pelvis on the downhill side, leaving reach for the supporting leg.
  const drop=Math.max(-.16,Math.min(0,...soles.map(s=>(s.h-base)*s.contact)))*weight;
  let input=pose;
  if(drop<-.001){
   const nodes=edit(pose),hip=nodes[idx.Hips],p=modelToWorld(owner,g,hip.translation);
   hip.translation=worldToModel(owner,g,plus(p,[0,drop,0]));
   input=rebuild(rig,pose,nodes);
  }
  const solved=applyAnimatorFootIk(owner,g,rig,input,weight,entities,authored,p=>{
   const y=floor(p);return y==null?null:y-drop;
  });
  const result=poseFromNodes(rig,solved.nodes),nodes=edit(solved);
  for(const {i,up,contact} of soles){
   const world=mul(fromTo(axes[1],up),before.rotations[i]);
   const q=mul(inverse(result.rotations[rig.parents[i]]),world);
   localTurn(nodes[i],mix(nodes[i].rotation,q,weight*contact));
  }
  return rebuild(rig,solved,nodes);
 }
 function move(owner,g,pose,entities,options,clips){
  const f=owner._animatorFrame,rig=g.rig,authored=owner.animationRig?.enabled===false?[]:owner.animationRig?.ik;
  const low=weightOf(f,id=>id==='prone');
  const locomotion=weightOf(f,id=>walking.has(id));
  let out=gait(rig,pose,f,locomotion);
  if(low>0)out=prone(rig,out,f,low,clips());
  const ground=weightOf(f,id=>walking.has(id)||['crouch','crouchArmed','land'].includes(id));
  if(ground>0&&f.parameters.grounded&&entities.some(o=>o.terrainHeightfield)){
   const adapted=terrain(owner,g,out,entities,ground,authored);
   if(adapted)return adapted;
  }
  return applyAnimatorFootIk(owner,g,rig,out,Number(options.footIK)||0,entities,authored);
 }

 // Sample the surface near each grip once per mesh and grip point. Store
 // one point per 8 mm cell, in metres relative to the object centre.
 const surfaces=new WeakMap();
 function surface(mesh,point){
  let cache=surfaces.get(mesh);
  if(!cache){cache=new Map();surfaces.set(mesh,cache)}
  const key=point.join(',');
  if(cache.has(key))return cache.get(key);
  const cells=new Map();
  for(const {vertices:v} of mesh.parts){
   for(let j=0;j<v.length;j+=18){
    const at=i=>[0,1,2].map(k=>v[j+i*6+k]*mesh.normalizationScale+mesh.normalizationCenter[k]);
    const a=at(0),b=at(1),c=at(2);
    if(point.some((p,k)=>p<Math.min(a[k],b[k],c[k])-.095||p>Math.max(a[k],b[k],c[k])+.095))continue;
    const steps=clamp(Math.ceil(Math.max(Math.hypot(...minus(b,a)),Math.hypot(...minus(c,a)))/.008),1,24);
    for(let i=0;i<=steps;i++)for(let m=0;m<=steps-i;m++){
     const v=a.map((x,k)=>x+((b[k]-x)*i+(c[k]-x)*m)/steps);
     if(Math.hypot(...minus(v,point))<.095)cells.set(v.map(x=>Math.round(x*125)).join(','),v);
    }
   }
  }
  const points=[...cells.values()];
  if(cache.size>=8)cache.clear();
  cache.set(key,points);
  return points;
 }
 function grip(rig,pose,object,geometry,anchor,rotation,f){
  if(!anchor||!geometry.parts||!f.parameters.armed||!Array.isArray(object.socket3d.offset))return pose;
  const socket=object.socket3d,idx=profile(rig),nodes=edit(pose),m=anchor.matrix;
  const inverseTurn=inverse(rotation);
  const local=p=>{
   const d=minus(p,[m[12],m[13],m[14]]);
   return rotate(inverseTurn,minus([0,4,8].map(i=>m[i]*d[0]+m[i+1]*d[1]+m[i+2]*d[2]),anchor.offset));
  };
  let changed=false;
  for(const side of sides){
   const left=side==='Left';
   if(left&&(!object.socket3d.secondHand?.enabled||f.stateId==='reload'))continue;
   const point=left?socket.secondHand.position:rotate(inverseTurn,socket.offset.map(x=>-x));
   if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))continue;
   const points=surface(geometry,point);
   if(!points.length)continue;
   for(const digit of ['Thumb','Index','Middle','Ring','Little']){
    if(!left&&digit==='Index')continue; // keep the authored trigger motion
    const name=side+'Hand'+digit,tip=idx[name+3];
    if(tip==null)continue;
    const end=local(xyz(pose,tip)),joint=local(xyz(pose,idx[name+1]));
    let best=.065**2,target=null;
    for(const p of points){
     const d=(p[0]-end[0])**2+(p[1]-end[1])**2+(p[2]-end[2])**2;
     if(d<best){best=d;target=p}
    }
    if(!target||best<.006**2)continue;
    const a=minus(end,joint),b=minus(target,joint);
    if(Math.min(Math.hypot(...a),Math.hypot(...b))<.01)continue;
    const delta=fromTo(a,b),angle=2*Math.acos(clamp(delta[3]));
    if(angle<.01)continue;
    const axis=rotate(rotation,delta.slice(0,3));
    const worldAxis=[0,1,2].map(k=>m[k]*axis[0]+m[4+k]*axis[1]+m[8+k]*axis[2]);
    for(const k of [1,2]){
     const i=idx[name+k],parent=rig.parents[i];
     const ref=pose.world[parent];
     const localAxis=[0,4,8].map(i=>ref[i]*worldAxis[0]+ref[i+1]*worldAxis[1]+ref[i+2]*worldAxis[2]);
     const amount=Math.min(.14,angle*.45)*clamp((Math.sqrt(best)-.006)/.018);
     localTurn(nodes[i],mul(axisAngle(localAxis,amount),nodes[i].rotation));
    }
    changed=true;
   }
  }
  return changed?rebuild(rig,pose,nodes):pose;
 }
 return {move,grip};
}
