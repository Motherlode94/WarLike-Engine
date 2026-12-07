// Two-legged creatures of WarLike Originals (goblins, skeletons…): a humanoid skeleton of any proportions
// with Mixamo bone names, T-pose and identity rest rotations — so the engine's humanoid Avatar and its
// retargeting accept it — plus creature bones (Jaw, EarL, EarR), sockets, and a weapon on its own bone
// (Prop_Weapon) that the Death clip lets fall. Bodies are either flesh (lofted, skinned) or bare bones
// (rigid pieces, one per bone). detail < 1 builds the same creature with fewer sides and no small parts (LOD).
import {SkinnedMesh,Part,V} from '../warlike-characters/mesh.mjs';
import {pose,qmul,Q,track,BASE_POSE as base,STAFF_POSE,CLIPS} from '../warlike-characters/animations.mjs';
import {forward} from '../warlike-characters/rifle-grip.mjs';
const M='mixamorig:',PI=Math.PI,TAU=PI*2,HALF=PI/2;
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};

// ---------------------------------------------------------------- Skeleton
// P (metres): legs (hip height), torso (hip to shoulder), neck, head (height of the skull), shoulder (half
// width), arm (shoulder to wrist), hand, hipW (half distance between the legs), foot (length).
export function bipedSkeleton(P,{extras=[],weapon=false}={}){
 const {legs,torso,neck,head,shoulder,arm,hand,hipW,foot}=P,hipY=legs,shY=legs+torso,neckY=shY+.25*neck,headY=neckY+.75*neck,ua=arm*.52,knee=legs*.53,ankle=Math.max(.045,legs*.1);
 const T=[['Hips',null,[0,hipY,0]],['Spine','Hips',[0,hipY+torso*.2,0]],['Spine1','Spine',[0,hipY+torso*.45,0]],['Spine2','Spine1',[0,hipY+torso*.7,0]],['Neck','Spine2',[0,neckY,0]],['Head','Neck',[0,headY,0]],['HeadTop_End','Head',[0,headY+head,0]],
  ['LeftShoulder','Spine2',[shoulder*.3,shY,0]],['LeftArm','LeftShoulder',[shoulder,shY,0]],['LeftForeArm','LeftArm',[shoulder+ua,shY,0]],['LeftHand','LeftForeArm',[shoulder+arm,shY,0]],['LeftHandIndex1','LeftHand',[shoulder+arm+hand*.55,shY,0]],['LeftHandIndex4','LeftHandIndex1',[shoulder+arm+hand,shY,0]],
  ['LeftUpLeg','Hips',[hipW,hipY-.04*legs,0]],['LeftLeg','LeftUpLeg',[hipW,knee,.004]],['LeftFoot','LeftLeg',[hipW,ankle,-.015]],['LeftToeBase','LeftFoot',[hipW,.02,foot*.55]],['LeftToe_End','LeftToeBase',[hipW,.02,foot]]];
 const mirror=([n,p,w])=>[n.replace('Left','Right'),p&&p.replace('Left','Right'),[-w[0],w[1],w[2]]],all=[...T,...T.filter(([n])=>n.startsWith('Left')).map(mirror)];
 const bones=all.map(([short,parent,world])=>({name:M+short,short,parent:parent?M+parent:null,world})),at=short=>bones.find(b=>b.short===short).world,isCore=n=>all.some(([s])=>s===n);
 const add=(name,parent,world)=>bones.push({name,short:name,parent:isCore(parent)?M+parent:parent,world});
 if(weapon)add('Prop_Weapon','RightHand',at('RightHand'));
 for(const [name,parent,world] of extras)add(name,parent,world);
 // Sockets: empty bones to hang equipment on (Socket 3D component).
 const palm=s=>{const h=at(s+'Hand'),x=s==='Left'?1:-1;return [h[0]+x*hand*.5,h[1]-hand*.25,h[2]]};
 add('Socket_RightHand','RightHand',palm('Right'));add('Socket_LeftHand','LeftHand',palm('Left'));add('Socket_Head','Head',[0,headY+head,0]);
 add('Socket_Back','Spine2',[0,hipY+torso*.7,-(P.chestD??.12)-.04]);add('Socket_Hip','Hips',[-(P.hipR??hipW+.08),hipY,0]);
 // More places to hang things: a shield on the left forearm, the left hip, both shoulder blades (sheaths, quivers).
 add('Socket_Shield','LeftForeArm',[shoulder+ua+(arm-ua)*.5,shY,0]);add('Socket_HipLeft','Hips',[(P.hipR??hipW+.08),hipY,0]);
 for(const [n,x] of [['Left',1],['Right',-1]])add('Socket_Back'+n,'Spine2',[x*shoulder*.5,hipY+torso*.82,-(P.chestD??.12)-.03]);
 if(weapon)add('Socket_Weapon','Prop_Weapon',palm('Right'));
 return {bones,prefix:M,pos:at,palm,hipY,shY,neckY,headY,knee,ankle,ua,P,scale:legs/.98,byShort:Object.fromEntries(bones.map(b=>[b.short,b]))};
}

// ---------------------------------------------------------------- Builder
export class Biped{
 constructor(spec,{detail=1}={}){this.spec=spec;this.detail=detail;this.sk=bipedSkeleton(spec.P,{extras:spec.extras?.(spec.P)||[],weapon:!!spec.weapon||!!spec.weaponBone});this.m=new SkinnedMesh();this.lod=detail<1;this.far=detail<.45;
  // LOD 2 (seen from far away): coarse rounds, three-sided tubes, plain boxes, and the smallest pieces are left out.
  if(this.far){const m=this.m,S=(spec.P.legs+spec.P.torso+spec.P.head)/1.1,e=m.ellipsoid.bind(m),t=m.tube.bind(m),b=m.bevelBox.bind(m);
   m.ellipsoid=(g,mat,c,r,w,o={})=>{if(Math.max(...r)<(g==='Body'?.014:.04)*S)return;const body=g==='Body';e(g,mat,c,r,w,{...o,segments:body&&Math.max(...r)>.3*spec.P.head?8:Math.min(o.segments??8,5),rings:body&&Math.max(...r)>.3*spec.P.head?5:Math.min(o.rings??4,3)})};
   m.tube=(g,mat,p0,p1,r0,r1,w,o={})=>{if(Math.max(r0,r1)<(g==='Body'?.004:.013)*S&&g!=='Weapon')return;t(g,mat,p0,p1,r0,r1,w,{...o,sides:Math.min(o.sides??6,g==='Weapon'?4:3)})};
   m.bevelBox=(g,mat,c,size,w,o={})=>{if(Math.max(...size)<(g==='Body'?.025:.05)*S&&g!=='Weapon')return;b(g,mat,c,size,w,g==='Body'?o:{...o,bevel:0})}}
  for(const [name,m] of Object.entries(spec.materials))this.m.material(name,m.color,m)}
 n(sides){return Math.max(this.far?3:4,Math.round(sides*this.detail))}
 W(o){return Object.fromEntries(Object.entries(o).map(([k,v])=>[this.sk.byShort[k]?.name||k,v]))}
 part(origin,dir,u,v,rows,sides){return new Part({origin,dir,u,v,sides:this.far?(sides>=12?7:4):this.n(sides),keys:rows.map(([t,w,f,b,weights,dv=0])=>({t,w,f,b,du:0,dv,weights:this.W(weights),bust:0}))})}
 loft(part,garment,material,{t0=part.keys[0].t,t1=part.keys.at(-1).t,grow=0,arc=null,capStart=false,capEnd=false,smoothShade=true}={}){const {rings}=part.rings(t0,t1,{grow,arc});this.m.loft(rings,{pick:()=>[garment,material],open:!!arc,capStart,capEnd,smooth:smoothShade})}
 // Flesh: torso, neck, arms and legs as one skinned surface each. B gives half widths and depths in metres.
 flesh(B,{skin='Skin'}={}){const {sk}=this,{legs,torso,shoulder,arm,hipW}=sk.P,{hipY,shY,neckY,headY,knee,ankle,ua}=sk,P=this.parts={};
  P.torso=this.part([0,0,0],[0,1,0],[1,0,0],[0,0,1],[[hipY-.11*legs,hipW*.7,B.hipD*.6,B.hipD*.6,{Hips:1}],[hipY,B.hip,B.hipD,B.hipD*1.1,{Hips:1}],[hipY+torso*.28,B.belly,B.bellyD,B.backD,{Hips:.3,Spine:.7}],
   [hipY+torso*.6,B.chest,B.chestD,B.backD,{Spine1:.6,Spine2:.4}],[shY-.03*torso,shoulder*.96,B.chestD*.82,B.backD*.95,{Spine2:1}],[shY+.1*torso,shoulder*.5,B.neck*1.2,B.neck*1.25,{Spine2:.6,Neck:.4}],[neckY,B.neck,B.neck,B.neck,{Neck:1}],[headY,B.neck*.92,B.neck*.92,B.neck*.92,{Neck:.4,Head:.6}]],12);
  this.loft(P.torso,'Body',skin,{capStart:true});
  for(const [s,x] of [['Left',1],['Right',-1]]){const r=B.arm,k=n=>({[s+n]:1});
   P['arm'+s]=this.part([0,shY,0],[x,0,0],[0,1,0],[0,0,1],[[shoulder*.7,r[0],r[0],r[0],{[s+'Shoulder']:.6,Spine2:.4}],[shoulder,r[0],r[0],r[0],{[s+'Shoulder']:.4,[s+'Arm']:.6}],[shoulder+ua*.45,r[1],r[1],r[1],k('Arm')],
    [shoulder+ua,r[2],r[2],r[2],{[s+'Arm']:.5,[s+'ForeArm']:.5}],[shoulder+ua+(arm-ua)*.35,r[3],r[3],r[3],k('ForeArm')],[shoulder+arm,r[4],r[4],r[4],{[s+'ForeArm']:.5,[s+'Hand']:.5}]],8);
   this.loft(P['arm'+s],'Body',skin,{capEnd:true});
   const l=B.leg;P['leg'+s]=this.part([x*hipW,0,0],[0,1,0],[x,0,0],[0,0,1],[[ankle,l[4],l[4],l[4],{[s+'Foot']:.5,[s+'Leg']:.5}],[legs*.3,l[3],l[3],l[3]*1.15,k('Leg')],[knee,l[2],l[2],l[2],{[s+'Leg']:.5,[s+'UpLeg']:.5}],
    [legs*.76,l[1],l[1],l[1],k('UpLeg')],[hipY,l[0],l[0],l[0],{[s+'UpLeg']:.6,Hips:.4}]],8);
   this.loft(P['leg'+s],'Body',skin,{capStart:true})}
  return P}
 // Joints of a flesh body: rounded shoulders, elbows and knee caps, wrist and ankle bones.
 joints(B,{skin='Skin'}={}){if(this.far)return;const {sk,m}=this,{shoulder,arm,hipW}=sk.P,{shY,ua,knee,ankle}=sk,r=B.arm,l=B.leg;
  for(const [s,x] of [['Left',1],['Right',-1]]){const seg=this.n(8),rg=this.n(5);
   m.ellipsoid('Body',skin,[x*(shoulder+r[0]*.1),shY+r[0]*.22,0],[r[0]*1.38,r[0]*1.2,r[0]*1.3],this.W({[s+'Shoulder']:.4,[s+'Arm']:.6}),{segments:seg,rings:rg});
   m.ellipsoid('Body',skin,[x*(shoulder+ua),shY,-r[2]*.45],[r[2]*1.15,r[2]*1.12,r[2]*1.2],this.W({[s+'Arm']:.5,[s+'ForeArm']:.5}),{segments:seg,rings:rg});
   m.ellipsoid('Body',skin,[x*hipW,knee,l[2]*.62],[l[2]*.82,l[2]*1.05,l[2]*.66],this.W({[s+'Leg']:.55,[s+'UpLeg']:.45}),{segments:seg,rings:rg});
   if(this.lod)continue;
   m.ellipsoid('Body',skin,[x*(shoulder+arm-r[4]*.3),shY+r[4]*.5,-r[4]*.5],[r[4]*.7,r[4]*.6,r[4]*.6],this.W({[s+'ForeArm']:1}),{segments:6,rings:4});
   for(const e of [1,-1])m.ellipsoid('Body',skin,[x*hipW+e*l[4]*.85,ankle*1.05,-.01],[l[4]*.5,l[4]*.6,l[4]*.6],this.W({[s+'Leg']:.6,[s+'Foot']:.4}),{segments:6,rings:4})}}
 // Hands: palm, knuckles, two-jointed fingers ending in a claw, opposed thumb. Feet: heel, forefoot, clawed toes.
 extremities({skin='Skin',claw='Claw',fingers=3,toes=3,handScale=1,footScale=1}={}){const {sk,m}=this,{foot,hipW,shoulder,arm}=sk.P,h=sk.P.hand*handScale,X0=shoulder+arm;
  for(const [s,x] of [['Left',1],['Right',-1]]){const w=this.W({[s+'Hand']:1}),wf=this.W({[s+'HandIndex1']:1}),at=(dx,dy,dz)=>[x*(X0+h*dx),sk.shY+h*dy,h*dz];
   m.ellipsoid('Body',skin,at(.4,-.02,0),[h*.44,h*.18,h*.42],w,{segments:this.n(8),rings:this.n(5)});
   if(this.far)m.tube('Body',skin,at(.7,-.02,0),at(1.4,-.2,0),h*.3,h*.08,wf,{sides:4});else for(let i=0;i<fingers;i++){const z=(fingers===1?0:(i/(fingers-1)-.5))*.62,len=1-.12*Math.abs(i-(fingers-1)/2);
    if(this.lod){m.tube('Body',skin,at(.72,-.02,z),at(.72+.72*len,-.2,z*1.1),h*.09,h*.03,wf,{sides:4});continue}
    m.ellipsoid('Body',skin,at(.74,0,z),[h*.1,h*.095,h*.1],w,{segments:6,rings:4});m.tube('Body',skin,at(.74,0,z),at(.74+.38*len,-.05,z*1.06),h*.082,h*.07,wf,{sides:5});
    m.ellipsoid('Body',skin,at(.74+.38*len,-.05,z*1.06),[h*.078,h*.075,h*.078],wf,{segments:5,rings:3});m.tube('Body',skin,at(.74+.38*len,-.05,z*1.06),at(.74+.68*len,-.19,z*1.1),h*.066,h*.05,wf,{sides:5,capStart:false});
    m.tube('Body',claw,at(.74+.66*len,-.18,z*1.1),at(.74+.9*len,-.34,z*1.12),h*.05,.003,wf,{sides:4,capStart:false})}
   if(!this.lod){m.ellipsoid('Body',skin,at(.3,-.05,.36),[h*.13,h*.11,h*.13],w,{segments:6,rings:4});m.tube('Body',skin,at(.3,-.05,.36),at(.56,-.1,.62),h*.09,h*.07,w,{sides:5});m.tube('Body',skin,at(.56,-.1,.62),at(.76,-.2,.72),h*.07,h*.05,w,{sides:5,capStart:false});m.tube('Body',claw,at(.75,-.19,.72),at(.88,-.3,.76),h*.05,.003,w,{sides:4,capStart:false})}
   const f=foot*footScale,fx=x*hipW,a=sk.ankle,wfoot=this.W({[s+'Foot']:1}),wtoe=this.W({[s+'ToeBase']:1});
   m.ellipsoid('Body',skin,[fx,a*.55,-f*.06],[f*.2,a*.6,f*.22],wfoot,{segments:this.n(7),rings:this.n(4)});m.ellipsoid('Body',skin,[fx,a*.42,f*.36],[f*.29,a*.5,f*.4],this.W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{segments:this.n(8),rings:this.n(5)});
   if(!this.lod)for(let i=0;i<toes;i++){const dx=(toes===1?0:(i/(toes-1)-.5))*f*.44;m.ellipsoid('Body',skin,[fx+dx,a*.34,f*.74],[f*.085,a*.34,f*.12],wtoe,{segments:5,rings:3});m.tube('Body',claw,[fx+dx,a*.3,f*.8],[fx+dx*1.25,a*.12,f*1.06],f*.06,.004,wtoe,{sides:4,capStart:false})}}}
 // A thin plate from an outline (ear, banner, blade of cloth): two faces and the rim.
 plate(garment,material,points,thickness,w){const n=V.norm(V.cross(V.sub(points[1],points[0]),V.sub(points[2],points[0]))),h=V.mul(n,thickness/2),A=points.map(p=>V.add(p,h)),B=points.map(p=>V.sub(p,h));
  for(let i=1;i<points.length-1;i++){this.m.tri(garment,material,A[0],A[i],A[i+1],w);this.m.tri(garment,material,B[0],B[i+1],B[i],w)}for(let i=0;i<points.length;i++){const k=(i+1)%points.length;this.m.tri(garment,material,A[i],B[i],B[k],w);this.m.tri(garment,material,A[i],B[k],A[k],w)}}
 // Rigid bone between two points, with a knob at each end (skeleton creatures).
 bone(garment,material,a,b,r,w,{knob=1.6,sides=6}={}){this.m.tube(garment,material,a,b,r,r*.85,w,{sides:this.n(sides)});if(!this.lod||knob>1.5)for(const p of [a,b])this.m.ellipsoid(garment,material,p,[r*knob,r*knob,r*knob],w,{segments:this.n(6),rings:this.n(4)})}
 // A cloth shell around a part (tunic, loincloth, armour plate).
 shell(part,t0,t1,grow,garment,material,o={}){const {rings}=this.parts[part].rings(t0,t1,{grow,arc:o.arc});rings.unshift(this.parts[part].ring(t0,{grow:grow*.2,arc:o.arc}));rings.push(this.parts[part].ring(t1,{grow:grow*.2,arc:o.arc}));this.m.loft(rings,{pick:()=>[garment,material],open:!!o.arc})}
 // Hanging cloth from the waist (loincloth, robe, tattered skirt). jag > 0 cuts a ragged hem.
 skirt(y0,y1,r0,r1,garment,material,{sides=12,arc=null,jag=0,depth=.8,weights=null}={}){const n=this.n(sides),rings=[];
  for(let i=0;i<=3;i++){const s=i/3,ring=[];for(let j=0;j<(arc?n+1:n);j++){const th=arc?arc[0]+(arc[1]-arc[0])*j/n:j/n*TAU,r=r0+(r1-r0)*s,y=y0+(y1-y0)*s+(i===3&&jag?jag*((j*7)%3-1):0);
    ring.push({p:[Math.cos(th)*r,y,Math.sin(th)*r*depth],w:weights?weights(s):this.W({Hips:1-.5*s,LeftUpLeg:.25*s,RightUpLeg:.25*s})})}ring.center=[0,y0+(y1-y0)*s,0];rings.push(ring)}
  this.m.loft(rings,{pick:()=>[garment,material],open:!!arc})}
 chain(garment,material,points,radii,w,sides=6){if(this.far){if(Math.max(...radii)<.011*(this.spec.P.legs+this.spec.P.torso+this.spec.P.head)/1.1&&garment!=='Weapon'&&garment!=='Body')return;sides=3;if(points.length>3&&garment!=='Body'){const k=[0,points.length>>1,points.length-1];points=k.map(i=>points[i]);radii=k.map(i=>radii[i]);if(Array.isArray(w)&&w.length>3)w=k.map(i=>w[i])}}const n=points.length,rings=[];let ref=null;
  for(let i=0;i<n;i++){const t=V.norm(V.sub(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)])),u=V.norm(ref?V.sub(ref,V.mul(t,V.dot(ref,t))):V.cross(t,Math.abs(t[1])>.9?[1,0,0]:[0,1,0])),v=V.cross(t,u),wt=Array.isArray(w)?w[i]:w;ref=u;
   const ring=Array.from({length:this.n(sides)},(_,k)=>{const a=k/this.n(sides)*TAU;return {p:V.add(points[i],V.add(V.mul(u,Math.cos(a)*radii[i]),V.mul(v,Math.sin(a)*radii[i]))),w:wt}});ring.center=points[i];rings.push(ring)}
  this.m.loft(rings,{pick:()=>[garment,material],capStart:true,capEnd:true})}
 // The point where the right fist closes; held weapons are built from here along +Z (the thumb side).
 grip(side='Right'){return this.sk.palm(side)}
 heldWeight(){return this.sk.byShort.Prop_Weapon?{Prop_Weapon:1}:this.W({RightHand:1})}
}

// ---------------------------------------------------------------- Clips
// Poses use the parameters of warlike-characters/animations.mjs (degrees, metres for a 1.83 m human). A creature
// adds its stance to every clip (hunch, bent knees…) and scales the hip offsets by its leg length.
const cyc=(p,shift=0)=>Math.sin((p+shift)*TAU),human=name=>CLIPS.find(c=>c.name===name);
// Side step: the leading leg opens, the other closes; the body stays facing forward.
const strafe=(p,side)=>{const s=cyc(p),c=cyc(p,.25),up=Math.max(0,c),up2=Math.max(0,-c);return {...base,dy:-.03-.02*Math.abs(s),lean:4,hipsRoll:-side*3*s,LlegOut:6+13*s*side,RlegOut:6-13*s*side,Lknee:14+34*up,Lleg:8+16*up,Rknee:14+34*up2,Rleg:8+16*up2,armDown:60,swing:14,elbow:50,look:side*-10}};
// Faces: layer clips that only move the jaw, the lids, the brows, the ears (and the eye glow of the undead),
// so an Animator layer can play one over any body clip. Values: jaw (degrees), lid (1 shut, -1 wide open),
// brow (1 raised, -1 lowered), frown (degrees, inner end down), ears (degrees, + up), glow (scale of the eye glow).
const hold=v=>()=>v;
export const BIPED_FACES={
 Face_Neutral:{duration:.5,frames:2,jaw:hold(1.5)},
 Face_Angry:{duration:.5,frames:2,jaw:hold(15),lid:hold(.25),brow:hold(-.9),frown:hold(22),ears:hold(-18),glow:hold(1.7)},
 Face_Happy:{duration:1.2,loop:true,frames:12,jaw:p=>24+6*cyc(p),lid:hold(.35),brow:hold(.7),frown:hold(-8),ears:p=>12+5*cyc(p),glow:p=>1.15+.1*cyc(p)},
 Face_Fear:{duration:.8,loop:true,frames:12,jaw:p=>30+3*cyc(p*2),lid:hold(-1),brow:hold(1),frown:hold(-20),ears:p=>-30+3*cyc(p*3),glow:p=>.6+.15*cyc(p*3)},
 Face_Pain:{duration:.5,frames:2,jaw:hold(8),lid:hold(1),brow:hold(-.6),frown:hold(-14),ears:hold(-26),glow:hold(.45)},
 Face_Surprise:{duration:.5,frames:2,jaw:hold(38),lid:hold(-1),brow:hold(1),ears:hold(16),glow:hold(1.4)},
 Face_Sleep:{duration:3,loop:true,frames:12,jaw:p=>5+3*cyc(p),lid:hold(1),brow:hold(-.2),ears:p=>-14+2*cyc(p),glow:hold(.05)},
 Face_Talk:{duration:1.6,loop:true,frames:32,jaw:p=>9+9*cyc(p*4)*(.6+.4*cyc(p*1.5)),brow:p=>.3*cyc(p*2),ears:p=>4*cyc(p*2)},
 Face_Blink:{duration:.22,frames:6,lid:p=>Math.sin(p*PI),jaw:hold(1.5)},
};
export const FACE_CLIPS=Object.keys(BIPED_FACES);
export function sampleFaceClips(creature){const {sk,spec}=creature,d=spec.lidDrop||.02,out=[];
 for(const [name,c] of Object.entries(BIPED_FACES)){const times=[],rotation={},translation={},scale={},set=(map,bone,value)=>(map[bone]??=[]).push(value.map(x=>+x.toFixed(6)));
  for(let i=0;i<=c.frames;i++){const p=i/c.frames,ph=c.loop?p%1:p;times.push(+(p*c.duration).toFixed(5));
   if(sk.byShort.Jaw&&c.jaw)set(rotation,'Jaw',Q(['x',c.jaw(ph)]));
   if(sk.byShort.LidL&&c.lid)for(const lid of ['LidL','LidR']){const b=c.lid(ph);set(translation,lid,[0,-d*b*(b<0?.45:1),d*.25*Math.max(0,b)])}
   if(sk.byShort.BrowL&&(c.brow||c.frown))for(const [b,x] of [['BrowL',1],['BrowR',-1]]){set(translation,b,[0,d*.9*(c.brow?.(ph)??0),0]);set(rotation,b,Q(['z',-x*(c.frown?.(ph)??0)]))}
   if(c.ears)for(const [e,sign] of [['EarL',1],['EarR',-1]])if(sk.byShort[e])set(rotation,e,Q(['z',sign*c.ears(ph)]));
   if(c.glow)for(const e of ['GlowL','GlowR'])if(sk.byShort[e]){const g=c.glow(ph);set(scale,e,[g,g,g])}}
  if(Object.keys(rotation).length+Object.keys(translation).length+Object.keys(scale).length)out.push({name,duration:c.duration,loop:!!c.loop,times,rotation,translation,scale})}
 return out}
export const BIPED_CLIPS={
 Idle:human('Idle'),Walk:human('Walk'),Run:human('Run'),Jump:human('Jump'),Attack:{...human('Attack'),jaw:p=>18*Math.sin(Math.min(1,p*1.6)*PI)},
 Hit:{name:'Hit',duration:.5,loop:false,frames:14,at:p=>track([[0,{...base}],[.2,{...base,lean:-16,twist:14,nod:-18,dz:-.06,knee:14,leg:8,LarmDown:50,Lswing:-20,RarmDown:56,Rswing:-10,elbow:40}],[.55,{...base,lean:-8,twist:8,nod:-8,dz:-.08,knee:10,leg:5}],[1,{...base}]],p),jaw:p=>25*Math.sin(Math.min(1,p*2)*PI)},
 Death:{...human('Death'),jaw:p=>30*smooth(p*3)},
 // Moving: backwards, sideways, a charge with the weapon raised, a hop aside.
 WalkBack:{name:'WalkBack',duration:1.15,loop:true,frames:24,at:p=>{const o=human('Walk').at(1-p);return {...o,lean:-5,look:0,nod:4}}},
 StrafeLeft:{name:'StrafeLeft',duration:.9,loop:true,frames:20,at:p=>strafe(p,1)},StrafeRight:{name:'StrafeRight',duration:.9,loop:true,frames:20,at:p=>strafe(p,-1)},
 Charge:{name:'Charge',duration:.62,loop:true,frames:20,at:p=>{const o=human('Run').at(p);return {...o,lean:(o.lean||0)+9,nod:-12,RarmDown:-58+6*cyc(p*2),Rswing:-18,Relbow:58,LarmDown:40,Lswing:36+10*cyc(p),Lelbow:70}},jaw:p=>22+6*cyc(p*2),ears:()=>-14,blink:()=>-.6},
 Dodge:{name:'Dodge',duration:.6,loop:false,frames:18,at:p=>track([[0,{...base}],[.2,{...base,dy:-.12,knee:50,leg:26,hipsRoll:-8,lean:10}],[.5,{...base,dx:.16,dy:.1,hipsRoll:16,LlegOut:26,RlegOut:-14,knee:30,leg:14,armDown:40,lean:6,look:-20}],[.78,{...base,dx:.06,dy:-.1,knee:46,leg:24,hipsRoll:4,lean:12,look:-14}],[1,{...base}]],p),ears:()=>-10},
 // Attacks: a heavy overhead blow with a wind-up, three linked strikes, a lunging thrust.
 AttackHeavy:{name:'AttackHeavy',duration:1.35,loop:false,frames:30,at:p=>track([[0,{...base}],[.22,{...base,dy:-.06,knee:26,leg:14,lean:-8,twist:-18,RarmDown:-40,Rswing:-10,Relbow:70,LarmDown:20,Lswing:30,Lelbow:40}],
  [.45,{...base,dy:.03,lean:-16,nod:-14,twist:-8,RarmDown:-84,Rswing:-10,Relbow:96,LarmDown:-60,Lswing:10,Lelbow:80,Lleg:16,Rleg:-10}],[.58,{...base,dy:-.16,dz:.12,lean:34,nod:6,twist:14,RarmDown:44,Rswing:78,Relbow:6,LarmDown:50,Lswing:-10,Lelbow:30,Lleg:34,Lknee:46,Rleg:-22,Rknee:30}],
  [.76,{...base,dy:-.17,dz:.12,lean:36,nod:10,twist:14,RarmDown:52,Rswing:70,Relbow:10,LarmDown:54,Lswing:-10,Lelbow:30,Lleg:34,Lknee:48,Rleg:-22,Rknee:32}],[1,{...base}]],p),jaw:p=>34*Math.sin(Math.min(1,Math.max(0,p-.3)*2)*PI),ears:p=>-16*Math.sin(Math.min(1,p*1.2)*PI),blink:p=>-.7*Math.sin(Math.min(1,p*1.4)*PI)},
 AttackCombo:{name:'AttackCombo',duration:1.5,loop:false,frames:34,at:p=>track([[0,{...base}],[.12,{...base,RarmDown:-30,Rswing:-40,Relbow:50,twist:-26,lean:-2,Lswing:25}],[.24,{...base,RarmDown:30,Rswing:80,Relbow:8,twist:26,lean:12,Lleg:12,Rleg:-8,Lswing:-20}],
  [.38,{...base,RarmDown:20,Rswing:96,Relbow:60,twist:34,lean:8,Lleg:12,Rleg:-8}],[.5,{...base,RarmDown:10,Rswing:-30,Relbow:10,twist:-30,lean:10,Lleg:-6,Rleg:14,Rknee:14}],[.64,{...base,RarmDown:70,Rswing:-20,Relbow:100,twist:-20,lean:-4,dz:-.04,Rleg:-10,Lleg:8}],
  [.76,{...base,RarmDown:8,Rswing:84,Relbow:2,twist:30,lean:22,dz:.14,Lleg:36,Lknee:40,Rleg:-24,Rknee:14}],[.88,{...base,RarmDown:14,Rswing:80,Relbow:6,twist:26,lean:20,dz:.14,Lleg:34,Lknee:40,Rleg:-22,Rknee:14}],[1,{...base}]],p),jaw:p=>14+12*Math.abs(cyc(p*1.5))},
 AttackLunge:{name:'AttackLunge',duration:.8,loop:false,frames:22,at:p=>track([[0,{...base}],[.28,{...base,dz:-.08,dy:-.08,knee:30,leg:16,lean:6,twist:-30,RarmDown:60,Rswing:-30,Relbow:110,LarmDown:40,Lswing:50,Lelbow:30}],
  [.48,{...base,dz:.3,dy:-.14,lean:26,twist:32,RarmDown:6,Rswing:88,Relbow:2,LarmDown:60,Lswing:-40,Lelbow:20,Lleg:44,Lknee:54,Rleg:-34,Rknee:8,Rfoot:-20}],[.7,{...base,dz:.3,dy:-.14,lean:24,twist:28,RarmDown:10,Rswing:84,Relbow:6,LarmDown:60,Lswing:-36,Lelbow:20,Lleg:44,Lknee:54,Rleg:-32,Rknee:10,Rfoot:-20}],[1,{...base}]],p),jaw:p=>20*Math.sin(Math.min(1,p*1.5)*PI)},
 // Bosses: a leap and a two-handed ground slam; a roar.
 Slam:{name:'Slam',duration:1.9,loop:false,frames:38,at:p=>track([[0,{...base}],[.2,{...base,dy:-.22,knee:70,leg:38,foot:-20,lean:20,armDown:50,swing:-30,elbow:30}],[.42,{...base,dy:.34,knee:30,leg:26,lean:-18,nod:-16,armDown:-80,swing:-6,elbow:50}],
  [.56,{...base,dy:-.3,knee:86,leg:52,foot:-26,lean:44,nod:10,armDown:36,swing:80,elbow:6}],[.8,{...base,dy:-.3,knee:86,leg:52,foot:-26,lean:46,nod:14,armDown:40,swing:76,elbow:8}],[1,{...base}]],p),jaw:p=>36*Math.sin(Math.min(1,Math.max(0,p-.3)*1.8)*PI),ears:()=>-16,blink:p=>-.7*Math.sin(p*PI)},
 Roar:{name:'Roar',duration:2,loop:false,frames:34,at:p=>track([[0,{...base}],[.2,{...base,lean:16,nod:14,armDown:50,swing:30,elbow:70,knee:20,leg:10,dy:-.05}],[.4,{...base,lean:-16,nod:-30,armDown:30,swing:-34,elbow:40,legOut:8,knee:12,leg:4,shrug:10}],
  [.8,{...base,lean:-14,nod:-28,armDown:32,swing:-36,elbow:44,legOut:8,knee:12,leg:4,shrug:10,look:6*cyc(p*6)}],[1,{...base}]],p),jaw:p=>44*smooth((p-.25)*6)*(1-smooth((p-.82)*6)),ears:p=>-22*smooth((p-.25)*6)*(1-smooth((p-.82)*6)),blink:p=>-.8*smooth((p-.25)*6)*(1-smooth((p-.82)*6))},
 // Other deaths: on the knees then face down; spun round and dropped on the side.
 DeathFront:{name:'DeathFront',duration:1.7,loop:false,frames:34,at:p=>track([[0,{...base}],[.16,{...base,lean:-10,nod:-22,armDown:50,elbow:40,twist:8}],[.42,{...base,dy:-.46,knee:118,leg:26,foot:-34,lean:14,nod:20,armDown:60,elbow:20}],[.7,{...base,hipsPitch:52,dy:-.6,dz:.2,knee:96,leg:8,foot:20,lean:20,nod:10,armDown:20,swing:30,elbow:50}],
  [1,{...base,hipsPitch:86,dy:-.84,dz:.44,knee:14,leg:2,foot:66,lean:2,nod:-16,look:54,LarmDown:-34,Lswing:-4,Lelbow:8,RarmDown:52,Rswing:-4,Relbow:8,legOut:8}]],p),jaw:p=>30*smooth(p*3)},
 DeathSpin:{name:'DeathSpin',duration:1.5,loop:false,frames:32,at:p=>track([[0,{...base}],[.2,{...base,twist:40,lean:-12,nod:-20,hipsYaw:30,RarmDown:-10,Rswing:-40,Relbow:40,LarmDown:40,Lswing:40,Lleg:10,Rleg:-10,knee:14}],[.5,{...base,hipsYaw:120,hipsRoll:30,dy:-.3,knee:60,leg:30,twist:20,lean:10,armDown:40,elbow:50}],
  [.78,{...base,hipsYaw:170,hipsRoll:70,dy:-.7,dx:.12,Lknee:70,Lleg:40,Rknee:30,Rleg:10,lean:14,nod:10,armDown:74,elbow:60,swing:24}],[1,{...base,hipsYaw:180,hipsRoll:88,dy:-.82,dx:.16,Lknee:76,Lleg:46,Rknee:24,Rleg:6,lean:12,nod:8,look:-10,LarmDown:70,Lswing:50,Lelbow:60,RarmDown:84,Rswing:30,Relbow:30}]],p),jaw:p=>30*smooth(p*3)},
 // Goblins.
 Taunt:{name:'Taunt',duration:1.6,loop:true,frames:24,at:p=>({...base,dy:.03*Math.abs(cyc(p*2)),knee:16+10*cyc(p*2),leg:8+5*cyc(p*2),lean:-6,nod:-10,LarmDown:-30+10*cyc(p*2),Lswing:20,Lelbow:70,RarmDown:-20-12*cyc(p*2),Rswing:25,Relbow:60+20*cyc(p*2),twist:8*cyc(p)}),jaw:p=>14+12*cyc(p*4),ears:p=>10*cyc(p*2)},
 Sneak:{name:'Sneak',duration:1.3,loop:true,frames:24,at:p=>{const s=cyc(p),c=cyc(p,.25);return {...base,dy:-.2,lean:26,nod:-22,Lleg:52+20*s,Rleg:52-20*s,Lknee:92+26*Math.max(0,c),Rknee:92+26*Math.max(0,-c),Lfoot:-40,Rfoot:-40,armDown:58,swing:30,elbow:70,look:10*s}}},
 Throw:{name:'Throw',duration:.9,loop:false,frames:22,at:p=>track([[0,{...base}],[.35,{...base,RarmDown:-50,Rswing:-45,Relbow:70,twist:-26,lean:-8,Lswing:40,LarmDown:50,Lleg:14,Rleg:-10}],[.5,{...base,RarmDown:10,Rswing:70,Relbow:10,twist:24,lean:16,Lswing:-20,Lleg:-6,Rleg:14,Rknee:16}],[.7,{...base,RarmDown:50,Rswing:50,Relbow:20,twist:14,lean:10}],[1,{...base}]],p)},
 Cast:{name:'Cast',duration:1.4,loop:false,frames:26,at:p=>track([[0,{...base}],[.3,{...base,armDown:40,swing:40,elbow:80,lean:8,nod:10}],[.55,{...base,LarmDown:-50,RarmDown:-50,swing:20,elbow:25,lean:-8,nod:-16,dy:.02}],[.75,{...base,LarmDown:-56,RarmDown:-56,swing:14,elbow:14,lean:-10,nod:-18,dy:.03}],[1,{...base}]],p),jaw:p=>24*Math.sin(Math.min(1,Math.max(0,p-.3)*2)*PI)},
 // Bow: held in the left hand (along the thumb axis), turned upright by the forearm; the right hand draws to the cheek.
 Shoot:{name:'Shoot',duration:1.3,loop:false,frames:26,at:p=>track([[0,{...base}],[.25,{...base,twist:-58,look:58,LarmDown:4,Lswing:28,Lelbow:4,LforeRoll:-88,RarmDown:14,Rswing:38,Relbow:96,Lleg:-6,Rleg:6}],[.6,{...base,twist:-66,look:66,LarmDown:2,Lswing:24,Lelbow:2,LforeRoll:-88,RarmDown:6,Rswing:-8,Relbow:128,Lleg:-6,Rleg:6,lean:-3}],
  [.66,{...base,twist:-64,look:64,LarmDown:4,Lswing:26,Lelbow:6,LforeRoll:-88,RarmDown:12,Rswing:-30,Relbow:70,Lleg:-6,Rleg:6}],[.85,{...base,twist:-40,look:40,LarmDown:20,Lswing:26,Lelbow:10,LforeRoll:-60,RarmDown:40,Rswing:-10,Relbow:40}],[1,{...base}]],p)},
 // Skeletons.
 Rattle:{name:'Rattle',duration:1.2,loop:true,frames:24,at:p=>({...base,lean:4*cyc(p*3),twist:6*cyc(p*3,.2),nod:-6+6*cyc(p*6),look:10*cyc(p*2),armDown:66+6*cyc(p*6),elbow:30+14*cyc(p*6,.3),knee:8+5*cyc(p*6),leg:4+3*cyc(p*6),dy:-.005}),jaw:p=>16+16*cyc(p*8)},
 Collapse:{name:'Death',duration:1.5,loop:false,frames:30,at:p=>track([[0,{...base}],[.18,{...base,lean:-8,nod:-20,knee:10,leg:4,armDown:60}],[.45,{...base,dy:-.4,leg:60,knee:120,foot:-40,lean:30,nod:30,armDown:70,elbow:50,twist:10}],
  [.75,{...base,dy:-.78,dz:-.05,leg:92,knee:150,foot:-30,lean:62,nod:50,LarmDown:84,RarmDown:60,elbow:80,swing:30,hipsRoll:10,legOut:16}],[1,{...base,dy:-.86,dz:-.06,leg:98,knee:156,foot:-20,lean:74,nod:64,LarmDown:88,RarmDown:66,elbow:96,swing:36,hipsRoll:14,legOut:22,look:30}]],p),jaw:p=>40*smooth(p*2)},
 Sprawl:{name:'Death',duration:1.2,loop:false,frames:24,at:p=>track([[0,{...base,elbow:86}],[.3,{...base,elbow:40,nod:-20,hipsRoll:8}],[.7,{...base,hipsPitch:14,armDown:20,elbow:20,nod:40,hipsRoll:20,dy:-.05}],[1,{...base,hipsPitch:16,armDown:24,elbow:14,nod:50,hipsRoll:26,look:30,dy:-.06}]],p),jaw:p=>36*smooth(p*2)},
 // Legless crawlers: the chest drags along the ground, the arms pull in turn.
 // (their stance already lays the body flat and brings the arms forward)
 CrawlIdle:{name:'Idle',duration:2.4,loop:true,frames:20,at:p=>({...base,elbow:86,look:14*cyc(p),breath:1.5*cyc(p),nod:3*cyc(p,.3)}),jaw:p=>8+6*cyc(p*2)},
 Crawl:{name:'Walk',duration:1.4,loop:true,frames:24,at:p=>{const s=cyc(p);return {...base,hipsRoll:7*s,LarmDown:50-26*s,RarmDown:50+26*s,Lelbow:64+50*Math.max(0,-s),Relbow:64+50*Math.max(0,s),twist:12*s,look:-8*s}}},
 CrawlFast:{name:'Run',duration:.8,loop:true,frames:20,at:p=>{const s=cyc(p);return {...base,hipsRoll:10*s,LarmDown:46-34*s,RarmDown:46+34*s,Lelbow:60+60*Math.max(0,-s),Relbow:60+60*Math.max(0,s),twist:18*s,look:-10*s,nod:-6}},jaw:p=>14+10*cyc(p*2)},
};
const STANCE_KEYS=/^(lean|nod|knee|leg|foot|armDown|elbow|swing|shrug|look|twist|legOut|hipsPitch)$/;
const withStance=(o,stance,amount=1)=>{const out={...o};for(const [k,v] of Object.entries(stance||{})){if(k==='dy'){out.dy=(out.dy||0)+v*amount;continue}if(!STANCE_KEYS.test(k))continue;let hit=false;for(const s of ['L','R'])if(out[s+k]!==undefined){out[s+k]+=v*amount;hit=true}if(out[k]!==undefined||!hit)out[k]=(out[k]||0)+v*amount}return out};
const conj=q=>[-q[0],-q[1],-q[2],q[3]],rot=(q,v)=>{const u=[q[0],q[1],q[2]],c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],t=c(u,v).map(k=>2*k),t2=c(u,t);return v.map((k,i)=>k+q[3]*t[i]+t2[i])};
const slerp=(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d}if(d>.9995){const q=a.map((v,i)=>v+(b[i]-v)*t),l=Math.hypot(...q);return q.map(v=>v/l)}const th=Math.acos(d),s=Math.sin(th);return a.map((v,i)=>v*Math.sin((1-t)*th)/s+b[i]*Math.sin(t*th)/s)};
// Samples the clips of a species: [[output name, library key], …]. hold:'up' keeps the weapon upright in the fist.
export function sampleBipedClips(creature,list){const {sk,spec}=creature,k=sk.scale,B=spec.body,lying=B?Math.max(B.bellyD,B.backD,B.chestD)*.92:.09*sk.scale,armed=!!sk.byShort.Prop_Weapon,UP=new Set(['Idle','Walk','Run','Jump','Hit','Taunt','Rattle','WalkBack','StrafeLeft','StrafeRight','Dodge']);
 return list.map(([name,key,reverse])=>{const c=BIPED_CLIPS[key||name],dying=name.startsWith('Death');if(!c)throw Error('Clip inconnu : '+(key||name));const times=[],rotation={},translation={},scale={};let last=null;
  const params=ph=>{let o=c.at(ph);if(spec.hold==='up'&&UP.has(name)){o=Object.fromEntries(Object.entries(o).filter(([key])=>!/^R(arm|swing|elbow|foreRoll|wrist)/.test(key)));o={...o,RarmDown:o.armDown??74,Rswing:o.swing??0,Relbow:o.elbow??12,...STAFF_POSE,Rgrip:60}}
   o=withStance(o,spec.stance,dying&&!spec.deathKeepsStance?1-smooth(ph*2.5):1);for(const d of ['dx','dy','dz'])if(o[d])o[d]*=k;if(dying&&o.dy<-(sk.hipY-lying))o.dy=-(sk.hipY-lying);
   // A body on the ground rests on it: lift the hips until the head, the chest, the hands and the feet are above it.
   if(dying&&!spec.deathKeepsStance){const fk=forward(o,sk),P=sk.P,at=n=>fk[n]?.p[1]??1e9,mid=(fk.Head.p[1]+fk.HeadTop_End.p[1])/2,low=Math.min(mid-P.head*.48,at('Spine2')-lying,at('Hips')-lying,...['Left','Right'].flatMap(s=>[at(s+'Hand')-P.hand*.3,at(s+'HandIndex4')-P.hand*.2,at(s+'ForeArm')-P.hand*.4]));
    if(low<0)o.dy=(o.dy||0)-low}
   return o};
  const drop=armed&&dying,release=drop?forward(params(.2),sk).RightHand:null,g=V.sub(sk.palm('Right'),sk.pos('RightHand'));
  // On the ground: the weapon's length (+Z) lies flat, pointing away to the front right.
  const ground=(()=>{const flat=spec.weaponLies==='x',ex=flat?[0,1,0]:[.8,0,-.6],ey=flat?[-.8,0,.6]:[0,1,0],ez=[.6,0,.8],m=[[ex[0],ey[0],ez[0]],[ex[1],ey[1],ez[1]],[ex[2],ey[2],ez[2]]],tr=m[0][0]+m[1][1]+m[2][2],s=Math.sqrt(tr+1)*2,q=[(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s,s/4];return {q,p:V.sub([-.34*k,.05,.3*k],rot(q,g))}})();
  for(let i=0;i<=c.frames;i++){const p=i/c.frames;times.push(+(p*c.duration).toFixed(5));const ph=reverse?1-p:c.loop?p%1:p,o=params(ph),{rotations,offset}=pose(o),set=(map,bone,value)=>(map[bone]??=[]).push(value.map(x=>+x.toFixed(6)));
   for(const [b,q] of Object.entries(rotations))set(rotation,M+b,q);set(translation,M+'Hips',offset);
   if(sk.byShort.Jaw)set(rotation,'Jaw',Q(['x',(c.jaw?.(ph)??0)+(name==='Idle'?2+2*cyc(ph):0)]));
   // Eyelids: a blink in Idle and Taunt, shut when hit and in death.
   if(sk.byShort.LidL){const b=c.blink?c.blink(ph):name==='Idle'?(ph>.45&&ph<.55?Math.sin((ph-.45)/.1*PI):0):dying?smooth(ph*3):name==='Hit'?Math.sin(Math.min(1,ph*1.6)*PI):0;for(const lid of ['LidL','LidR'])set(translation,lid,[0,-(spec.lidDrop||.02)*b*(b<0?.45:1),(spec.lidDrop||.02)*.25*Math.max(0,b)])}
   for(const [e,sign] of [['EarL',1],['EarR',-1]])if(sk.byShort[e])set(rotation,e,Q(['z',sign*((c.ears?.(ph)??0)+4*cyc(ph*(c.loop?2:1),.1))]));
   for(const [b,f] of Object.entries(spec.motion||{}))if(sk.byShort[b]){const v=f(ph,name,c);if(v.r)set(rotation,b,v.r);if(v.t)set(translation,b,v.t);if(v.s)set(scale,b,v.s)}
   if(armed){let q=[0,0,0,1],t=[0,0,0];if(drop&&ph>.2){const hand=forward(o,sk).RightHand,s=Math.min(1,(ph-.2)/.3),world={q:slerp(release.q,ground.q,smooth(s)),p:[release.p[0]+(ground.p[0]-release.p[0])*s,release.p[1]+(ground.p[1]-release.p[1])*s*s,release.p[2]+(ground.p[2]-release.p[2])*s]};
     q=qmul(conj(hand.q),world.q);t=rot(conj(hand.q),V.sub(world.p,hand.p))}
    if(last&&q[0]*last[0]+q[1]*last[1]+q[2]*last[2]+q[3]*last[3]<0)q=q.map(v=>-v);last=q;set(rotation,'Prop_Weapon',q);set(translation,'Prop_Weapon',t)}}
  return {name,duration:c.duration,loop:c.loop,times,rotation,translation,scale}});
}
// Per-vertex colour of a biped (multiplies the material colour): faces turned down and the lower body are
// darker, everything is slightly mottled; skin is lighter and warmer on the belly, darker and cooler on hands,
// feet and ears; cloth, leather, fur and bone drift a little in hue from place to place.
const h3=(x,y,z,s)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1440662683)^Math.imul(s,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
const n3=(p,f,s)=>{const q=p.map(v=>v*f+50),i0=q.map(Math.floor),t=q.map((v,i)=>{const u=v-i0[i];return u*u*(3-2*u)});let out=0;for(let c=0;c<8;c++){const d=[c&1,c>>1&1,c>>2&1];out+=h3(i0[0]+d[0],i0[1]+d[1],i0[2]+d[2],s)*d.reduce((w,b,i)=>w*(b?t[i]:1-t[i]),1)}return out};
export function bipedShade(creature){const H=creature.sk.headY+creature.sk.P.head,sum=(w,re)=>Object.entries(w).reduce((s,[b,x])=>s+(re.test(b)?x:0),0);
 return (p,n,material,w)=>{const k=(.78+.22*smooth((n[1]+1)/1.3))*(.86+.14*smooth(p[1]/H))*(.9+.2*n3(p,8,3));
  if(material==='Skin'){const ext=sum(w,/Hand|Foot|Toe|Ear/),belly=sum(w,/Spine|Hips/)*smooth(n[2]*1.5),drift=n3(p,3,11);return [k*(1+.16*belly-.22*ext)*(.93+.14*drift),k*(1+.1*belly-.13*ext),k*(1-.08*belly-.05*ext)*(1.05-.1*drift)]}
  if(/Cloth|Fur|Leather|Robe|Hood|Banner/.test(material)){const d=n3(p,5,17);return [k*(.88+.24*d),k*(.92+.16*d),k*(.97+.06*d)]}
  if(/Bone|Skull|Tooth/.test(material)){const d=n3(p,6,23);return [k*(.97+.06*d),k*(.92+.1*d),k*(.84+.16*d)]}
  if(/Iron|Rust|Steel|Brass|Gold/.test(material)){const d=n3(p,9,29);return [k*(.9+.2*d),k*(.9+.2*d),k*(.94+.14*d)]}
  return [k,k,k]}}
export {M as MIXAMO,V,HALF,PI,TAU,smooth,Q};
