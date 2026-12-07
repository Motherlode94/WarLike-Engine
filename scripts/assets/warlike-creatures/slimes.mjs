// WarLike Originals · Slime Adventure: the slimes. Sixteen species, each with its own body shape and
// appendages (a new colour is a palette, never a species), a jelly rig and nine clips.
// Rig (plain bone names, +Z is the front, +X the creature's left, metres, feet at y = 0):
//   Root ─ Body (squash and stretch) ─ Top (lean, wobble) ─ EyeL, EyeR and what the species wears
//                                    └ Core, Mouth
import {SkinnedMesh,V} from '../warlike-characters/mesh.mjs';
const PI=Math.PI,TAU=PI*2,DEG=PI/180;
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const axisQ=(axis,deg)=>{const h=deg*DEG/2,s=Math.sin(h),c=Math.cos(h);return axis==='x'?[s,0,0,c]:axis==='y'?[0,s,0,c]:[0,0,s,c]};
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];

// ---------------------------------------------------------------- Body
// Height profiles (radius at height t, as a fraction of R).
const PROFILES={
 dome:t=>t<.28?.84+.16*Math.sin(t/.28*PI/2):Math.max(.1,Math.cos((t-.28)/.72*PI/2)**.6),
 drop:t=>t<.22?.8+.2*Math.sin(t/.22*PI/2):Math.max(.05,Math.cos((t-.22)/.78*PI/2)**1.15),
 squat:t=>t<.35?.9+.1*Math.sin(t/.35*PI/2):Math.max(.16,Math.cos((t-.35)/.65*PI/2)**.5),
 melt:t=>t<.12?1.28-.3*smooth(t/.12):t<.3?.98:Math.max(.1,.98*Math.cos((t-.3)/.7*PI/2)**.7),
 tall:t=>t<.2?.78+.22*Math.sin(t/.2*PI/2):Math.max(.12,(1-.18*smooth((t-.2)/.5))*Math.cos(Math.max(0,t-.55)/.45*PI/2)**.6),
};
class Slime{
 constructor(spec){Object.assign(this,{spec,H:spec.H,R:spec.R,profile:PROFILES[spec.profile||'dome'],mod:spec.mod||null,squashZ:spec.squashZ||1,m:new SkinnedMesh(),bones:[]});
  const {H}=this;this.bone('Root',null,[0,0,0]);this.bone('Body','Root',[0,0,0]);this.bone('Top','Body',[0,H*.55,0]);this.bone('Core','Body',[0,H*.4,0],{bob:.03,pulse:.06});
  for(const [name,m] of Object.entries(spec.materials))this.m.material(name,m.color,m)}
 bone(name,parent,world,motion={}){this.bones.push({name,parent,world,motion});return {[name]:1}}
 // Point of the body surface: th = 0 is the front, t the height fraction.
 surf(th,t,grow=0){const r=this.R*this.profile(t)*(this.mod?this.mod(th,t):1)+grow;return [Math.sin(th)*r,this.H*t,Math.cos(th)*r*this.squashZ]}
 out(th,t=.5){const n=V.norm([Math.sin(th),.0,Math.cos(th)]);void t;return n}
 weights(y){const w=smooth((y/this.H-.2)/.65);return {Body:1-w,Top:w}}
 body({sides=16,stacks=10,smoothShade=true,material='Gel'}={}){const rings=[];
  for(let i=0;i<=stacks;i++){const t=i/stacks,ring=[];for(let j=0;j<sides;j++){const p=this.surf(j/sides*TAU,t);ring.push({p,w:this.weights(p[1])})}ring.center=[0,this.H*t,0];rings.push(ring)}
  this.m.loft(rings,{pick:()=>['Body',material],capStart:true,capEnd:true,smooth:smoothShade,id:'body'});
  // The nucleus, seen through the jelly.
  if(this.spec.materials.Core)this.m.ellipsoid('Core','Core',[0,this.H*.4,0],[this.R*.3,this.H*.2,this.R*.3*this.squashZ],{Core:1},{segments:14,rings:8})}
 // Eyes (tall dark ovals with a glint) and mouth. slant > 0: angry, < 0: sad or sleepy.
 face({eyeT=.5,eyeTh=.36,size=1,slant=0,mouthT=.3,mouth=1,one=false}={}){const {R,m}=this,k=R*size;
  for(const x of one?[0]:[1,-1]){const th=x*eyeTh,c=this.surf(th,eyeT,-k*.02),name=one?'EyeL':x>0?'EyeL':'EyeR',w=this.bone(name,'Top',c),yaw=th/DEG,big=one?1.6:1;
   m.ellipsoid('Face','Eye',c,[k*.1*big,k*.15*big,k*.06],w,{segments:12,rings:6,rotate:[0,yaw,-x*slant]});
   const n=this.out(th);m.ellipsoid('Face','Glint',V.add(c,[n[0]*k*.05+x*k*-.02,k*.065*big,n[2]*k*.05]),[k*.032*big,k*.04*big,k*.02],w,{segments:8,rings:4,rotate:[0,yaw,0]});
   if(slant)m.bevelBox('Face','Eye',V.add(c,[n[0]*k*.03,k*.2*big,n[2]*k*.03]),[k*.2,k*.035,k*.05],w,{rotate:[0,yaw,-x*slant*1.6],bevel:.4})}
  if(mouth){const c=this.surf(0,mouthT,-k*.01),w=this.bone('Mouth','Body',c);m.ellipsoid('Face','Mouth',c,[k*.1*mouth,k*.04*mouth,k*.04],w,{segments:10,rings:4})}}
 cone(part,material,a,b,r,w,sides=6){this.m.tube(part,material,a,b,r,r*.06,w,{sides})}
 // A chain of tubes through points (a tentacle, a flame, a horn).
 chain(part,material,points,radii,w,sides=6){const n=points.length,rings=[];let ref=null;
  for(let i=0;i<n;i++){const t=V.norm(V.sub(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)]));
   const u=V.norm(ref?V.sub(ref,V.mul(t,V.dot(ref,t))):V.cross(t,Math.abs(t[1])>.9?[1,0,0]:[0,1,0])),v=V.cross(t,u),wt=Array.isArray(w)?w[i]:w;ref=u;
   const ring=Array.from({length:sides},(_,k)=>{const a=k/sides*TAU;return {p:V.add(points[i],V.add(V.mul(u,Math.cos(a)*radii[i]),V.mul(v,Math.sin(a)*radii[i]))),w:wt}});ring.center=points[i];rings.push(ring)}
  this.m.loft(rings,{pick:()=>[part,material],capStart:true,capEnd:true})}
 // A thin plate from an outline (wing membrane, fin, cape): two faces and the rim.
 plate(part,material,points,thickness,w){const c=V.mul(points.reduce((s,p)=>V.add(s,p),[0,0,0]),1/points.length),n=V.norm(V.cross(V.sub(points[1],points[0]),V.sub(points[2],points[0]))),h=V.mul(n,thickness/2);
  const A=points.map(p=>V.add(p,h)),B=points.map(p=>V.sub(p,h));void c;for(let i=1;i<points.length-1;i++){this.m.tri(part,material,A[0],A[i],A[i+1],w);this.m.tri(part,material,B[0],B[i+1],B[i],w)}
  for(let i=0;i<points.length;i++){const j=(i+1)%points.length;this.m.tri(part,material,A[i],B[i],B[j],w);this.m.tri(part,material,A[i],B[j],A[j],w)}}
 top(){return [0,this.H*1.02,0]}
}

// ---------------------------------------------------------------- Species
const gel=(color,o={})=>({color,alpha:.8,roughness:.22,texture:'gel',...o}),EYES={Eye:{color:'#1b1a22',roughness:.2},Glint:{color:'#ffffff',emissive:'#ffffff',roughness:.2},Mouth:{color:'#3a1622',roughness:.5}};
const glow=(color,strength=1.6,o={})=>({color,emissive:color,glow:strength,roughness:.5,...o});
export const SLIMES=[
 {id:'slime',name:'Slime',element:'neutral',tier:'common',H:.52,R:.36,profile:'dome',
  silhouette:'dôme rond, mèche recourbée au sommet',
  materials:{Gel:gel('#63c97a'),Core:glow('#d8ffd0',1.2),...EYES},
  palettes:{pré:{Gel:'#63c97a',Core:'#d8ffd0'},azur:{Gel:'#58b7e8',Core:'#dff4ff'},corail:{Gel:'#e8705f',Core:'#ffe3d6'},prune:{Gel:'#b085e0',Core:'#f0e2ff'},miel:{Gel:'#f2c14e',Core:'#fff3c8'}},
  build(s){s.body();s.face();const w=s.bone('Tip','Top',s.top(),{sway:{axis:'x',amp:14}});s.chain('Body','Gel',[[0,s.H*.9,0],[0,s.H*1.06,-.005],[0,s.H*1.17,-.035],[0,s.H*1.22,-.085],[0,s.H*1.2,-.135],[0,s.H*1.13,-.16]],[.085,.062,.048,.036,.024,.008],w,8)}},
 {id:'slimelet',name:'Slimelet',element:'neutral',tier:'common',H:.26,R:.22,profile:'squat',
  silhouette:'petite galette, très grands yeux, pousse à deux feuilles, bulle',
  materials:{Gel:gel('#8fe0a0'),Leaf:{color:'#4fae52',roughness:.7},Core:glow('#eaffdf',1.2),Bubble:{color:'#eafff4',alpha:.45,roughness:.1},...EYES},
  build(s){s.body({sides:14,stacks:8});s.face({size:1.5,eyeT:.52,eyeTh:.42,mouthT:.26,mouth:.7});const sp=s.bone('Sprout','Top',[0,s.H,0],{sway:{axis:'z',amp:16,freq:2}});s.chain('Body','Leaf',[[0,s.H*.94,0],[0,s.H*1.22,0]],[.014,.01],sp,5);for(const x of [1,-1])s.m.ellipsoid('Body','Leaf',[x*.05,s.H*1.27,0],[.055,.012,.032],sp,{segments:8,rings:4,rotate:[0,0,x*28]});
   const w=s.bone('Bubble','Top',[.13,s.H*1.3,.02],{bob:.12,pulse:.1});s.m.ellipsoid('Body','Bubble',[.13,s.H*1.3,.02],[.045,.045,.045],w,{segments:10,rings:6})}},
 {id:'fire-slime',name:'Slime de feu',element:'fire',tier:'elemental',H:.6,R:.34,profile:'drop',
  silhouette:'goutte coiffée de cinq flammes, braises autour',
  materials:{Gel:gel('#f0653a',{alpha:.86}),Core:glow('#ffd36b',2.4),Flame:glow('#ff8a2a',2.2,{alpha:.9}),FlameCore:glow('#ffe27a',2.6),Ember:glow('#ffb347',2),...EYES},
  build(s){s.body();s.face({slant:9,eyeT:.46});const {H}=s;
   const flame=(name,base,h,r,lean,motion)=>{const w=s.bone(name,'Top',base,motion),mid=V.add(base,[lean[0]*.5,h*.55,lean[1]*.5]),tip=V.add(base,[lean[0],h,lean[1]]);
    s.chain('Flames','Flame',[base,mid,tip],[r,r*.72,.006],w,7);s.chain('Flames','FlameCore',[V.add(base,[0,h*.05,0]),V.add(mid,[0,-h*.12,0])],[r*.5,.006],w,6)};
   flame('Flame0',[0,H*.86,0],H*.62,.085,[0,-.05],{sway:{axis:'x',amp:16,freq:2},stretch:.18});
   flame('Flame1',[.1,H*.8,.02],H*.38,.06,[.07,-.02],{sway:{axis:'z',amp:20,freq:3,phase:.3},stretch:.22});flame('Flame2',[-.1,H*.8,.02],H*.38,.06,[-.07,-.02],{sway:{axis:'z',amp:20,freq:3,phase:.7},stretch:.22});
   flame('Flame3',[.04,H*.82,-.1],H*.32,.05,[.02,-.08],{sway:{axis:'x',amp:22,freq:2,phase:.5},stretch:.2});flame('Flame4',[-.05,H*.82,-.09],H*.28,.045,[-.03,-.07],{sway:{axis:'x',amp:22,freq:3,phase:.1},stretch:.2});
   const e=s.bone('Embers','Root',[0,H*.9,0],{bob:.1,spin:1});for(const [x,y,z] of [[.36,.5,.1],[-.33,.75,-.12],[.1,1.25,.3],[-.2,1.4,-.25]])s.m.bevelBox('Flames','Ember',[x,H*y,z],[.03,.03,.03],e,{rotate:[30,40,20],bevel:.2})}},
 {id:'water-slime',name:'Slime d\'eau',element:'water',tier:'elemental',H:.62,R:.36,profile:'drop',
  silhouette:'goutte à pointe recourbée, couronne d\'éclaboussures, bulles',
  materials:{Gel:gel('#3f9be8',{alpha:.62,roughness:.1}),Core:glow('#c8f1ff',1.3),Foam:gel('#bfe6fa',{alpha:.8,roughness:.1}),Bubble:{color:'#dff6ff',alpha:.4,roughness:.08},...EYES},
  build(s){s.body({sides:18,stacks:11});s.face({eyeT:.44,mouthT:.26});const {H}=s;
   const tip=s.bone('Tip','Top',[0,H*.95,0],{sway:{axis:'x',amp:16}});s.chain('Body','Gel',[[0,H*.9,0],[0,H*1.1,.01],[0,H*1.24,.07],[0,H*1.26,.14]],[.075,.05,.03,.01],tip,8);
   // Splash crown: droplets thrown up around the waist.
   for(let i=0;i<7;i++){const th=i/7*TAU+.3,p=s.surf(th,.36,-.02),o=s.out(th),w=s.bone('Splash'+i,'Body',p,{sway:{axis:Math.abs(o[0])>Math.abs(o[2])?'z':'x',amp:12,freq:2,phase:i/7},stretch:.3});
    const end=V.add(p,[o[0]*.16,.16,o[2]*.16]);s.chain('Splash','Gel',[p,V.add(p,[o[0]*.1,.05,o[2]*.1]),V.add(p,[o[0]*.15,.11,o[2]*.15]),end],[.05,.034,.024,.018],w,6);s.m.ellipsoid('Splash','Foam',V.add(end,[o[0]*.03,.03,o[2]*.03]),[.034,.04,.034],w,{segments:8,rings:5})}
   const b=s.bone('Bubbles','Root',[0,H,0],{bob:.14,spin:1});for(const [x,y,z,r] of [[.34,1.05,.12,.05],[-.3,1.3,-.1,.035],[.08,1.5,-.28,.028]])s.m.ellipsoid('Splash','Bubble',[x,H*y,z],[r,r,r],b,{segments:10,rings:6})}},
 {id:'ice-slime',name:'Slime de glace',element:'ice',tier:'elemental',H:.58,R:.36,profile:'dome',mod:(th,t)=>1+.06*Math.cos(th*7)*(1-t),
  silhouette:'bloc à facettes, éclats de glace dressés sur le dos',
  materials:{Gel:{color:'#8fd6f2',alpha:.9,roughness:.12,metallic:.1,texture:'ice'},Core:glow('#f1fbff',1.4),Shard:{color:'#d8f3ff',alpha:.85,roughness:.08,metallic:.15,texture:'ice'},Frost:{color:'#f4fbff',roughness:.6},...EYES},
  build(s){s.body({sides:7,stacks:4,smoothShade:false});s.face({eyeT:.48,eyeTh:.42,slant:-4});const {H}=s;
   const shard=(name,base,tip,r)=>{const w=s.bone(name,'Top',base,{stretch:.08});s.m.tube('Shards','Shard',base,V.add(base,V.mul(V.sub(tip,base),.35)),r*.7,r,w,{sides:5,smooth:false});s.m.tube('Shards','Shard',V.add(base,V.mul(V.sub(tip,base),.35)),tip,r,.004,w,{sides:5,smooth:false,capStart:false})};
   shard('Shard0',[0,H*.8,-.08],[0,H*1.55,-.2],.085);shard('Shard1',[.14,H*.72,-.1],[.3,H*1.25,-.24],.06);shard('Shard2',[-.15,H*.72,-.08],[-.34,H*1.18,-.18],.06);
   shard('Shard3',[.05,H*.6,-.24],[.12,H*.95,-.5],.05);shard('Shard4',[-.08,H*.55,-.24],[-.16,H*.82,-.48],.045);
   s.m.ellipsoid('Body','Frost',[0,H*.93,.04],[.17,.05,.15],{Top:1},{segments:7,rings:3,smooth:false})}},
 {id:'earth-slime',name:'Slime de terre',element:'earth',tier:'elemental',H:.42,R:.54,profile:'squat',mod:(th,t)=>1+.07*Math.cos(th*5+1)*(1-t),
  silhouette:'galette large et basse, gros blocs de roche qui dépassent, touffe d\'herbe et grand champignon',
  materials:{Gel:{color:'#a07a4e',roughness:.9,texture:'rock'},Rock:{color:'#7a6a5c',roughness:.95,texture:'rock'},Moss:{color:'#5f8f3a',roughness:.9},Cap:{color:'#c8553a',roughness:.7},Stem:{color:'#e8dcc0',roughness:.8},...EYES},
  build(s){s.body({sides:12,stacks:7});s.face({eyeT:.5,eyeTh:.3,size:.9,slant:-5,mouthT:.3});const {H}=s;
   for(const [x,y,z,r,rot] of [[0,1.0,-.08,.24,[10,20,0]],[.34,.8,-.1,.22,[0,50,25]],[-.36,.78,-.02,.24,[0,-30,-25]],[.06,.8,-.36,.2,[-30,10,0]],[-.5,.42,-.2,.2,[-20,-40,-30]],[.56,.4,-.12,.19,[-10,60,30]]])
    s.m.ellipsoid('Rocks','Rock',[x,H*y,z],[r,r*.6,r*.9],s.weights(H*y),{segments:5,rings:3,smooth:false,rotate:rot});
   const t=s.bone('Tuft','Top',[.12,H*1.05,.08],{sway:{axis:'z',amp:14,freq:2}});for(const [dx,dz,h] of [[0,0,.2],[.04,.02,.15],[-.04,.01,.17],[.01,-.04,.13]])s.cone('Rocks','Moss',[.12+dx,H*1.02,.08+dz],[.12+dx*3,H*1.02+h,.08+dz*3],.018,t,4);
   const c=s.bone('Mushroom','Top',[-.16,H*1.0,.1],{sway:{axis:'x',amp:8}});s.m.tube('Rocks','Stem',[-.16,H*.96,.1],[-.18,H*1.5,.1],.035,.028,c,{sides:6});s.m.ellipsoid('Rocks','Cap',[-.18,H*1.54,.1],[.13,.06,.13],c,{segments:8,rings:4})}},
 {id:'lightning-slime',name:'Slime de foudre',element:'lightning',tier:'elemental',H:.56,R:.33,profile:'dome',mod:(th,t)=>1+.16*Math.abs(Math.sin(th*4))**3*Math.sin(Math.min(1,t*1.6)*PI),
  silhouette:'corps en étoile à huit pointes, deux antennes en zigzag',
  materials:{Gel:gel('#f2c62e',{alpha:.88}),Core:glow('#fffbe0',2.6),Spark:glow('#fff27a',2.8),...EYES},
  build(s){s.body({sides:24,stacks:9});s.face({slant:11,eyeT:.5,eyeTh:.3});const {H}=s;
   for(let i=0;i<8;i++){const th=(i+.5)/8*TAU,p=s.surf(th,.42,-.03),o=s.out(th);s.cone('Sparks','Spark',p,V.add(p,[o[0]*.17,.03,o[2]*.17]),.035,s.weights(p[1]),5)}
   for(const x of [1,-1]){const w=s.bone(x>0?'AntennaL':'AntennaR','Top',[x*.09,H*.9,0],{sway:{axis:'z',amp:18,freq:4,phase:x>0?0:.5}});
    s.chain('Sparks','Spark',[[x*.09,H*.9,0],[x*.2,H*1.12,0],[x*.11,H*1.26,0],[x*.25,H*1.5,0]],[.03,.026,.022,.006],w,5)}}},
 {id:'poison-slime',name:'Slime de poison',element:'poison',tier:'elemental',H:.5,R:.36,profile:'melt',
  silhouette:'corps qui fond en flaque, coulures, pustules, yeux tombants',
  materials:{Gel:gel('#9a5ad0',{alpha:.86}),Core:glow('#8af05a',1.8),Pustule:glow('#8af05a',1.5,{alpha:.9}),Drip:gel('#7a49a6',{alpha:.9}),...EYES},
  build(s){s.body({sides:18,stacks:12});s.face({slant:-12,eyeT:.56,eyeTh:.34,mouthT:.36,mouth:1.2});const {H}=s;
   [[.95,.64,.055],[-1.3,.5,.045],[2.4,.66,.05],[-2.6,.46,.04],[.15,.9,.045],[3.3,.8,.04]].forEach(([th,t,r],i)=>{const p=s.surf(th,t,-r*.3),w=s.bone('Pustule'+i,t>.55?'Top':'Body',p,{pulse:.22,phase:i/6});s.m.ellipsoid('Pustules','Pustule',p,[r,r,r],w,{segments:8,rings:5})});
   // Drips hanging from the brow of the body.
   for(const [th,t,l] of [[.75,.44,.12],[-.9,.4,.1],[1.9,.42,.14],[-2.2,.38,.09],[3.0,.42,.11]]){const p=s.surf(th,t,-.01);s.chain('Body','Drip',[p,V.add(p,[0,-l*.6,0]),V.add(p,[0,-l,0])],[.035,.022,.03],s.weights(p[1]),6)}}},
 {id:'light-slime',name:'Slime de lumière',element:'light',tier:'elemental',H:.56,R:.34,profile:'dome',
  silhouette:'boule lisse, auréole flottante, deux petites ailes',
  materials:{Gel:gel('#ffe9a8',{alpha:.93,emissive:'#ffe9a0',glow:.5}),Core:glow('#ffffff',2.6),Halo:glow('#ffe9a0',2.6),Wing:{color:'#ffffff',roughness:.6,emissive:'#fff4d6',glow:.3},...EYES},
  build(s){s.body();s.face({eyeT:.5});const {H}=s,halo=s.bone('Halo','Top',[0,H*1.3,0],{bob:.05,tilt:6});
   for(let i=0;i<14;i++){const a=i/14*TAU,b=(i+1)/14*TAU,r=.2;s.m.tube('Halo','Halo',[Math.sin(a)*r,H*1.3,Math.cos(a)*r],[Math.sin(b)*r,H*1.3,Math.cos(b)*r],.022,.022,halo,{sides:6,capStart:false,capEnd:false})}
   for(const x of [1,-1]){const root=[x*.26,H*.55,-.1],w=s.bone(x>0?'WingL':'WingR','Body',root,{flap:{amp:26,side:x}});
    for(const [dx,dy,l,r] of [[.2,.14,.2,.07],[.24,.03,.17,.06],[.2,-.07,.13,.05]])s.m.ellipsoid('Wings','Wing',V.add(root,[x*dx,dy,-.03]),[l,r,.025],w,{segments:8,rings:4,rotate:[0,0,x*(dy*120)]})}}},
 {id:'dark-slime',name:'Slime des ténèbres',element:'dark',tier:'elemental',H:.6,R:.36,profile:'tall',
  silhouette:'corps haut, deux cornes courbes, jupe de lambeaux pointus, feux follets',
  materials:{Gel:gel('#4a3a6e',{alpha:.94,roughness:.35}),Core:glow('#d04aa0',2.2),Horn:{color:'#1c1626',roughness:.4},Eye:glow('#ff4c7a',2.4),Glint:{color:'#ffd0dc',emissive:'#ffd0dc'},Mouth:{color:'#120c1a'},Wisp:glow('#b04cff',2.4,{alpha:.85})},
  build(s){s.body();s.face({slant:16,eyeT:.56,eyeTh:.32,mouthT:.36,mouth:1.3});const {H}=s;
   for(const x of [1,-1]){const w=s.bone(x>0?'HornL':'HornR','Top',[x*.14,H*.88,0]);s.chain('Horns','Horn',[[x*.14,H*.86,0],[x*.27,H*1.02,-.02],[x*.3,H*1.24,.0],[x*.22,H*1.4,.04]],[.055,.045,.03,.006],w,7)}
   for(let i=0;i<9;i++){const th=i/9*TAU+.2,p=s.surf(th,.14,-.03),o=s.out(th),w=s.bone('Tatter'+i,'Body',p,{sway:{axis:Math.abs(o[0])>Math.abs(o[2])?'z':'x',amp:10,freq:2,phase:i/9}});s.cone('Body','Gel',p,V.add(p,[o[0]*.2,-.06,o[2]*.2]),.06,w,5)}
   const wisp=s.bone('Wisps','Root',[0,H*.8,0],{spin:1,bob:.1});for(const [x,y,z] of [[.42,.9,0],[-.3,1.2,.3],[-.2,.6,-.4]]){s.m.ellipsoid('Wisps','Wisp',[x,H*y,z],[.045,.06,.045],wisp,{segments:8,rings:5});s.cone('Wisps','Wisp',[x,H*y+.04,z],[x,H*y+.15,z],.03,wisp,5)}}},
 {id:'wind-slime',name:'Slime de vent',element:'wind',tier:'elemental',H:.56,R:.32,profile:'drop',
  silhouette:'goutte penchée à pointe en spirale, rubans de vent enroulés autour du corps, deux nuages',
  materials:{Gel:gel('#7fd8b8',{alpha:.7,roughness:.12}),Core:glow('#e2fff2',1.4),Gust:{color:'#ffffff',alpha:.75,roughness:.3,emissive:'#c8fff0',glow:.5},Cloud:{color:'#f4fffb',alpha:.9,roughness:.9},...EYES},
  build(s){s.body();s.face({eyeT:.46});const {H,R}=s;
   const tip=s.bone('Tip','Top',[0,H*.95,0],{sway:{axis:'z',amp:18,freq:2}}),curl=[];for(let i=0;i<=9;i++){const a=i/9*TAU*1.25,r=.02+.085*Math.sin(i/9*PI);curl.push([Math.sin(a)*r+.02*i/9,H*(.9+.5*i/9),-.01-Math.cos(a)*r-.05*i/9])}
   s.chain('Body','Gel',curl,curl.map((_,i)=>.075*(1-i/9)+.008),tip,7);
   // Two ribbons of wind winding around the body; they turn on themselves.
   for(const [k,y0,turns] of [[0,.2,1.15],[1,.5,1.0]]){const w=s.bone('Gust'+k,'Root',[0,H*y0,0],{spin:k?-1:1,bob:.04,phase:k*.5}),pts=[];
    for(let i=0;i<=14;i++){const u=i/14,a=u*TAU*turns+k*2.1,r=R*(1.35-.35*u)+.03;pts.push([Math.sin(a)*r,H*(y0+.42*u),Math.cos(a)*r])}
    s.chain('Wind','Gust',pts,pts.map((_,i)=>.006+.03*Math.sin(i/14*PI)),w,5)}
   const c=s.bone('Clouds','Root',[0,H*.4,-R],{bob:.06,sway:{axis:'y',amp:10}});for(const [x,y,z,r] of [[-.2,.42,-.44,.09],[-.3,.38,-.5,.07],[-.1,.36,-.52,.075],[.24,.72,-.4,.07],[.32,.7,-.46,.055]])s.m.ellipsoid('Wind','Cloud',[x,H*y,z],[r*1.2,r,r],c,{segments:8,rings:5})}},
 {id:'nature-slime',name:'Slime de nature',element:'nature',tier:'elemental',H:.54,R:.36,profile:'dome',
  silhouette:'dôme coiffé de trois grandes feuilles et d\'un bouton de fleur, lianes à la base',
  materials:{Gel:gel('#6cc04a'),Core:glow('#c8f29a',1.3),Leaf:{color:'#3e8a2e',roughness:.7,texture:'membrane'},Vine:{color:'#2e6a22',roughness:.8},Petal:{color:'#ff8fb3',roughness:.6},Pollen:glow('#ffd84a',1.6),...EYES},
  build(s){s.body();s.face({eyeT:.5});const {H,R}=s;
   [[0,-.02,.36,0],[.16,.02,.28,34],[-.16,.02,.28,-34]].forEach(([x,z,l,tilt],i)=>{const base=[x,H*.92,z],w=s.bone('Leaf'+i,'Top',base,{sway:{axis:'z',amp:9,freq:2,phase:i/3}});
    const t=tilt*DEG,d=[Math.sin(t),Math.cos(t),-.12],at=u=>V.add(base,V.mul(d,l*u)),side=[Math.cos(t),-Math.sin(t),0];
    s.chain('Leaves','Vine',[base,at(.95)],[.012,.004],w,4);for(const u of [.3,.55,.8]){const half=l*.3*Math.sin(u*PI)+.02;s.m.ellipsoid('Leaves','Leaf',at(u),[half,l*.2,.014],w,{segments:8,rings:4,rotate:[-8,0,-tilt]})}void side});
   const bud=s.bone('Bud','Top',[.02,H*1.0,.1],{sway:{axis:'x',amp:10,freq:2},pulse:.05});s.chain('Leaves','Vine',[[.02,H*.9,.08],[.03,H*1.12,.14]],[.012,.008],bud,4);
   for(let i=0;i<5;i++){const a=i/5*TAU;s.m.ellipsoid('Leaves','Petal',[.03+Math.sin(a)*.04,H*1.14+Math.cos(a)*.04,.15],[.03,.03,.012],bud,{segments:6,rings:3})}s.m.ellipsoid('Leaves','Pollen',[.03,H*1.14,.158],[.02,.02,.014],bud,{segments:6,rings:3});
   for(let i=0;i<5;i++){const th=i/5*TAU+.5,p=s.surf(th,.2,-.02),o=s.out(th),w=s.bone('Vine'+i,'Body',p,{sway:{axis:Math.abs(o[0])>Math.abs(o[2])?'z':'x',amp:8,phase:i/5}});
    s.chain('Leaves','Vine',[p,V.add(p,[o[0]*.12,-.05,o[2]*.12]),V.add(p,[o[0]*.22,-.09,o[2]*.22]),V.add(p,[o[0]*.3,-.04,o[2]*.3])],[.026,.02,.014,.006],w,5);s.m.ellipsoid('Leaves','Leaf',V.add(p,[o[0]*.3,-.02,o[2]*.3]),[.04,.012,.03],w,{segments:6,rings:3})}}},
 {id:'metal-slime',name:'Slime de mercure',element:'metal',tier:'rare',H:.3,R:.3,profile:'squat',
  silhouette:'petite goutte chromée aplatie, clé de remontoir dans le dos',
  materials:{Gel:{color:'#c9d2da',metallic:1,roughness:.18,texture:'metal'},Rivet:{color:'#8d98a3',metallic:1,roughness:.35},Key:{color:'#d9a72e',metallic:.9,roughness:.3},...EYES},
  palettes:{mercure:{Gel:'#c9d2da',Key:'#d9a72e'},or:{Gel:'#e2b84a',Key:'#c9d2da'},cuivre:{Gel:'#c8794a',Key:'#e8dcc0'}},
  build(s){s.body({sides:16,stacks:8});s.face({size:1.15,eyeT:.55,eyeTh:.4,mouthT:.3,mouth:.8});const {H}=s;
   for(let i=0;i<10;i++){const p=s.surf(i/10*TAU+.3,.2);s.m.ellipsoid('Body','Rivet',p,[.016,.016,.016],s.weights(p[1]),{segments:6,rings:3})}
   const k=s.bone('Key','Body',[0,H*.6,-.22],{spin:{axis:'z',turns:1}});s.m.tube('Key','Key',[0,H*.6,-.2],[0,H*.6,-.36],.018,.018,k,{sides:6});
   for(const x of [1,-1])for(let i=0;i<8;i++){const a=i/8*TAU,b=(i+1)/8*TAU,c=[x*.065,H*.6,-.37],r=.05;s.m.tube('Key','Key',[c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r,c[2]],[c[0]+Math.cos(b)*r,c[1]+Math.sin(b)*r,c[2]],.014,.014,k,{sides:5,capStart:false,capEnd:false})}}},
 {id:'crystal-slime',name:'Slime de cristal',element:'crystal',tier:'rare',H:.55,R:.36,profile:'dome',
  silhouette:'dôme hérissé de gros prismes de cristal',
  materials:{Gel:gel('#7fd6c8',{alpha:.7}),Core:glow('#ffffff',1.8),Crystal:{color:'#b78cf2',emissive:'#6a3fc0',glow:1.2,alpha:.9,roughness:.08,metallic:.2,texture:'ice'},...EYES},
  palettes:{améthyste:{Crystal:'#b78cf2',Gel:'#7fd6c8'},rubis:{Crystal:'#f2607a',Gel:'#f2b8a0'},émeraude:{Crystal:'#4fd68a',Gel:'#a8e0c8'}},
  build(s){s.body();s.face({eyeT:.44,mouthT:.26});const {H}=s;
   [[0,.82,-.02,[.02,.62,-.06],.1],[.16,.7,-.06,[.34,.42,-.14],.075],[-.17,.7,-.02,[-.32,.4,.02],.075],[.04,.66,-.2,[.1,.3,-.4],.065],[-.1,.74,.1,[-.2,.3,.22],.05],[.2,.5,-.2,[.42,.16,-.36],.05]].forEach(([x,t,z,d,r],i)=>{
    const base=[x,H*t,z],tip=V.add(base,d),mid=V.add(base,V.mul(d,.7)),w=s.bone('Crystal'+i,t>.6?'Top':'Body',base,{stretch:.06});s.m.tube('Crystals','Crystal',base,mid,r*.8,r,w,{sides:6,smooth:false});s.m.tube('Crystals','Crystal',mid,tip,r,.004,w,{sides:6,smooth:false,capStart:false})})}},
 {id:'knight-slime',name:'Slime chevalier',element:'neutral',tier:'evolved',H:.8,R:.44,profile:'dome',
  silhouette:'slime casqué à plumet, bouclier rond et épée courte tenus par deux pseudopodes',
  materials:{Gel:gel('#5aa8e0'),Core:glow('#e0f4ff',1.3),Steel:{color:'#b8bec6',metallic:.9,roughness:.35,texture:'metal'},Trim:{color:'#d9a72e',metallic:.9,roughness:.3},Plume:{color:'#c0303a',roughness:.8},Wood:{color:'#7a5230',roughness:.8},...EYES},
  build(s){s.body();s.face({eyeT:.44,eyeTh:.34,slant:6,mouthT:.27});const {H,R}=s;
   // Open-faced helmet: a dome over the crown, cheek guards, a crest.
   const h=s.bone('Helmet','Top',[0,H*.8,0]);s.m.ellipsoid('Armor','Steel',[0,H*.78,-.03],[R*.72,H*.3,R*.74],h,{segments:14,rings:7});s.m.tube('Armor','Trim',[0,H*.7,-.03],[0,H*.74,-.03],R*.78,R*.76,h,{sides:14});
   for(const x of [1,-1])s.m.bevelBox('Armor','Steel',[x*R*.62,H*.58,.08],[.05,.2,.16],h,{rotate:[0,x*25,0],bevel:.3});
   const pl=s.bone('Plume','Top',[0,H*1.06,-.02],{sway:{axis:'x',amp:16,freq:2}});s.chain('Armor','Plume',[[0,H*1.04,.04],[0,H*1.22,-.02],[0,H*1.24,-.16],[0,H*1.1,-.28]],[.04,.06,.055,.02],pl,7);
   for(const x of [1,-1]){const sh=s.surf(x*1.35,.42,-.05),hand=[x*(R+.2),H*.44,.12],w=s.bone(x>0?'ArmL':'ArmR','Body',sh,x>0?{guard:25}:{strike:{axis:'x',amp:95}});
    s.chain('Body','Gel',[sh,V.lerp(sh,hand,.6),hand],[.09,.07,.075],[s.weights(sh[1]),w,w],8);
    if(x>0){s.m.tube('Armor','Steel',V.add(hand,[.04,0,.02]),V.add(hand,[.075,0,.03]),.2,.19,w,{sides:12});s.m.ellipsoid('Armor','Trim',V.add(hand,[.085,0,.032]),[.03,.055,.055],w,{segments:8,rings:4})}
    else{s.m.tube('Armor','Wood',V.add(hand,[0,-.06,0]),V.add(hand,[0,.06,0]),.02,.02,w,{sides:6});s.m.bevelBox('Armor','Trim',V.add(hand,[0,.075,0]),[.035,.03,.15],w,{bevel:.3});
     const b=(y,hw)=>[[hand[0],hand[1]+y,hand[2]-hw],[hand[0]+.012,hand[1]+y,hand[2]],[hand[0],hand[1]+y,hand[2]+hw],[hand[0]-.012,hand[1]+y,hand[2]]],b0=b(.09,.045),b1=b(.5,.035),tip=[hand[0],hand[1]+.6,hand[2]];
     s.m.hull('Armor','Steel',[b0,...b0.map((p,i)=>[p,b0[(i+1)%4],b1[(i+1)%4],b1[i]]),...b1.map((p,i)=>[p,b1[(i+1)%4],tip])],w)}}}},
 {id:'mage-slime',name:'Slime mage',element:'neutral',tier:'evolved',H:.74,R:.4,profile:'dome',
  silhouette:'grand chapeau pointu à bord large, bâton à orbe, orbes flottants',
  materials:{Gel:gel('#b085e0'),Core:glow('#f3e6ff',1.5),Hat:{color:'#3a2d6b',roughness:.85},Band:{color:'#d9a72e',metallic:.8,roughness:.35},Wood:{color:'#6b4a2a',roughness:.8},Orb:glow('#7af0ff',2.6,{alpha:.9}),...EYES},
  build(s){s.body();s.face({eyeT:.42,eyeTh:.36,mouthT:.25});const {H,R}=s;
   const hat=s.bone('Hat','Top',[0,H*.82,0],{sway:{axis:'x',amp:5}}),tip=s.bone('HatTip','Hat',[0,H*1.4,-.06],{sway:{axis:'x',amp:22,freq:2}});
   s.m.tube('Hat','Hat',[0,H*.8,0],[0,H*.84,0],R*1.25,R*1.18,hat,{sides:18});s.m.tube('Hat','Band',[0,H*.84,0],[0,H*.92,0],R*.62,R*.58,hat,{sides:14});
   s.chain('Hat','Hat',[[0,H*.84,0],[0,H*1.15,-.02],[0,H*1.4,-.06],[.03,H*1.58,-.16],[.06,H*1.56,-.27]],[R*.6,R*.38,R*.2,.05,.01],[hat,hat,tip,tip,tip],12);
   const sh=s.surf(-1.35,.42,-.05),hand=[-(R+.18),H*.46,.14],w=s.bone('ArmR','Body',sh,{strike:{axis:'x',amp:55}});s.chain('Body','Gel',[sh,V.lerp(sh,hand,.6),hand],[.085,.065,.07],[s.weights(sh[1]),w,w],8);
   s.m.tube('Staff','Wood',V.add(hand,[0,-.3,0]),V.add(hand,[0,.5,0]),.022,.02,w,{sides:6});for(const a of [0,2.1,4.2])s.cone('Staff','Wood',V.add(hand,[0,.48,0]),V.add(hand,[Math.sin(a)*.06,.6,Math.cos(a)*.06]),.016,w,4);
   s.m.ellipsoid('Staff','Orb',V.add(hand,[0,.6,0]),[.065,.065,.065],w,{segments:10,rings:6});
   const orbs=s.bone('Orbs','Root',[0,H*.9,0],{spin:1,bob:.08});for(const [x,y,z] of [[.5,1.0,.1],[-.2,1.35,-.4]])s.m.ellipsoid('Staff','Orb',[x,H*y,z],[.04,.04,.04],orbs,{segments:8,rings:5})}},
 {id:'giant-slime',name:'Slime colossal',element:'neutral',tier:'evolved',role:'mini-boss',H:1.25,R:1.15,profile:'squat',mod:(th,t)=>1+.1*Math.cos(th*3+.4)*(1-t*.6),
  silhouette:'large masse basse, trois slimes fusionnés qui dépassent (deux épaules, un sommet), large gueule à dents',
  materials:{Gel:gel('#4fb38a',{alpha:.78}),Core:glow('#d8ffe6',1.4),Lobe:gel('#6fd0a0',{alpha:.8}),Tooth:{color:'#f4f0e4',roughness:.4},...EYES},
  build(s){s.body({sides:22,stacks:12});s.face({eyeT:.6,eyeTh:.26,size:.62,slant:8,mouthT:.34,mouth:2.6});const {H,R}=s;
   for(const [x,z,r] of [[.34,.1,.22],[-.3,-.16,.18],[.05,-.3,.15]])s.m.ellipsoid('Core','Core',[x,H*.42,z],[r,r,r],{Core:1},{segments:8,rings:5});
   for(const [x,y,z,r,name] of [[1,.86,-.05,.52,'LobeL'],[-1,.8,-.1,.46,'LobeR'],[.12,1.12,-.3,.44,'LobeTop']]){const c=[x*R*.8,H*y,z],w=s.bone(name,'Top',c,{sway:{axis:'z',amp:6,phase:x>0?0:.5},pulse:.06});
    s.m.ellipsoid('Body','Lobe',c,[r,r*.95,r],w,{segments:12,rings:7});for(const e of [1,-1]){s.m.ellipsoid('Face','Eye',V.add(c,[e*r*.28,r*.2,r*.86]),[r*.1,r*.15,r*.08],w,{segments:8,rings:4})}
    s.chain('Body','Lobe',[V.add(c,[0,r*.85,0]),V.add(c,[0,r*1.3,-.03]),V.add(c,[0,r*1.42,-.14])],[r*.2,r*.11,.012],w,6)}
   const jaw=s.surf(0,.34,-.02);for(let i=-3;i<=3;i++){if(!i)continue;s.cone('Face','Tooth',[i*.07,jaw[1]+.07,jaw[2]+.005],[i*.07,jaw[1]-.02,jaw[2]+.03],.03,{Mouth:1},4)}}},
 {id:'king-slime',name:'Roi slime',element:'neutral',tier:'legendary',role:'boss',H:2.0,R:1.25,profile:'dome',
  silhouette:'énorme dôme couronné, col de fourrure, moustaches, sceptre',
  materials:{Gel:gel('#4f7fe0',{alpha:.8}),Core:glow('#e8f0ff',1.5),Gold:{color:'#e2b33a',metallic:.95,roughness:.28,texture:'metal'},Gem:glow('#e8405a',1.8),Fur:{color:'#f6f1e6',roughness:.95},FurSpot:{color:'#2a2622',roughness:.9},Velvet:{color:'#8a1f3a',roughness:.85,texture:'membrane'},Whisker:gel('#3f66c0',{alpha:.95}),...EYES},
  build(s){s.body({sides:24,stacks:14});s.face({eyeT:.56,eyeTh:.25,size:.55,slant:5,mouthT:.36,mouth:1.6});const {H,R}=s;
   // Crown: band, five points, a gem under each point.
   const cr=s.bone('Crown','Top',[0,H*.98,0],{sway:{axis:'z',amp:3},bobLag:.5}),y0=H*.93,rc=R*.36;
   s.m.tube('Crown','Gold',[0,y0,0],[0,y0+.18,0],rc,rc*1.06,cr,{sides:16});s.m.ellipsoid('Crown','Velvet',[0,y0+.18,0],[rc*.9,.16,rc*.9],cr,{segments:12,rings:5});
   for(let i=0;i<5;i++){const a=i/5*TAU,p=[Math.sin(a)*rc*1.03,y0+.16,Math.cos(a)*rc*1.03];s.cone('Crown','Gold',p,V.add(p,[Math.sin(a)*.05,.32,Math.cos(a)*.05]),.09,cr,5);s.m.ellipsoid('Crown','Gem',V.add(p,[Math.sin(a)*.03,-.07,Math.cos(a)*.03]),[.05,.06,.05],cr,{segments:6,rings:4});s.m.ellipsoid('Crown','Gold',V.add(p,[Math.sin(a)*.05,.33,Math.cos(a)*.05]),[.045,.045,.045],cr,{segments:6,rings:4})}
   // Ermine collar around the waist, velvet mantle on the back.
   for(let i=0;i<18;i++){const th=i/18*TAU,p=s.surf(th,.3,.02);s.m.ellipsoid('Mantle','Fur',p,[.2,.15,.2],s.weights(p[1]),{segments:7,rings:4});if(i%2){const q=s.surf(th,.3,.17);s.m.ellipsoid('Mantle','FurSpot',q,[.04,.06,.04],s.weights(q[1]),{segments:5,rings:3})}}
   const cape=[];for(let i=0;i<=5;i++){const t=.3-.26*i/5,ring=[];for(let j=0;j<=10;j++){const th=PI-1.3+2.6*j/10,p=s.surf(th,Math.max(.02,t),.06+.5*i/5*(1-.3*Math.abs(j-5)/5));ring.push({p:[p[0],Math.max(.02,p[1]),p[2]],w:{Body:1}})}cape.push(ring)}
   s.m.loft(cape,{pick:()=>['Mantle','Velvet'],open:true,id:'cape'});
   for(const x of [1,-1]){const base=s.surf(x*.22,.42,-.03),w=s.bone(x>0?'WhiskerL':'WhiskerR','Top',base,{sway:{axis:'z',amp:9,freq:2,phase:x>0?0:.5}});s.chain('Face','Whisker',[base,V.add(base,[x*.3,-.04,.1]),V.add(base,[x*.55,.08,.02]),V.add(base,[x*.62,.26,-.06])],[.08,.07,.05,.012],w,7)}
   const sh=s.surf(-1.3,.45,-.1),hand=[-(R+.42),H*.5,.3],w=s.bone('ArmR','Body',sh,{strike:{axis:'x',amp:70}});s.chain('Body','Gel',[sh,V.lerp(sh,hand,.6),hand],[.24,.18,.2],[s.weights(sh[1]),w,w],9);
   s.m.tube('Crown','Gold',V.add(hand,[0,-.7,0]),V.add(hand,[0,.95,0]),.05,.045,w,{sides:8});s.m.ellipsoid('Crown','Gem',V.add(hand,[0,1.1,0]),[.16,.16,.16],w,{segments:10,rings:6});for(const a of [0,1.57,3.14,4.71])s.cone('Crown','Gold',V.add(hand,[0,.93,0]),V.add(hand,[Math.sin(a)*.2,1.14,Math.cos(a)*.2]),.04,w,4)}},
 {id:'dragon-slime',name:'Slime draconique',element:'dragon',tier:'legendary',role:'boss',H:1.3,R:.8,profile:'tall',squashZ:1.25,
  silhouette:'corps allongé, cornes, crête dorsale, ailes membraneuses, queue',
  materials:{Gel:gel('#d84a3a',{alpha:.9}),Core:glow('#ffd36b',2.2),Horn:{color:'#f0e2c0',roughness:.4},Spike:{color:'#8a1f24',roughness:.5},Membrane:{color:'#f08a4a',alpha:.92,roughness:.6,texture:'membrane',doubleSided:true},Bone:{color:'#a82f2a',roughness:.5},Eye:glow('#ffe14a',2),Glint:{color:'#1b1a22'},Mouth:{color:'#3a1014'},Tooth:{color:'#f4f0e4',roughness:.4}},
  build(s){s.body({sides:20,stacks:12});s.face({eyeT:.6,eyeTh:.3,size:.7,slant:14,mouthT:.4,mouth:2});const {H,R}=s;
   for(const x of [1,-1]){const w=s.bone(x>0?'HornL':'HornR','Top',[x*.26,H*.9,-.05]);s.chain('Horns','Horn',[[x*.26,H*.86,-.05],[x*.4,H*1.02,-.2],[x*.42,H*1.2,-.4],[x*.34,H*1.3,-.6]],[.1,.08,.05,.01],w,7)}
   for(let i=0;i<7;i++){const t=.95-.11*i,p=s.surf(PI,Math.max(.2,t),-.04),top=i<2;s.cone('Horns','Spike',[0,Math.min(p[1],H*.98)+(top?.02:0),top?-.1-.2*i:p[2]],[0,Math.min(p[1],H*.98)+.2,(top?-.1-.2*i:p[2])-.14],.07,s.weights(p[1]),4)}
   const jaw=s.surf(0,.4,-.02);for(const i of [-2,-1,1,2])s.cone('Face','Tooth',[i*.09,jaw[1]+.06,jaw[2]+.01],[i*.09,jaw[1]-.05,jaw[2]+.05],.035,{Mouth:1},4);
   // Wings: an arm, three fingers and the membrane between them.
   for(const x of [1,-1]){const root=[x*R*.72,H*.66,-.3],w=s.bone(x>0?'WingL':'WingR','Body',root,{flap:{amp:30,side:x}}),elbow=V.add(root,[x*.55,.5,-.1]),wrist=V.add(root,[x*1.05,.75,-.2]);
    const tips=[V.add(root,[x*1.75,.95,-.25]),V.add(root,[x*1.7,.2,-.45]),V.add(root,[x*1.15,-.3,-.5])],heel=V.add(root,[x*.2,-.35,-.25]);
    s.chain('Wings','Bone',[root,elbow,wrist],[.07,.055,.045],w,6);for(const tip of tips)s.chain('Wings','Bone',[wrist,tip],[.04,.012],w,5);
    const fan=[wrist,...tips,heel,root,elbow];for(let i=1;i<fan.length-1;i++)s.plate('Wings','Membrane',[fan[0],fan[i],fan[i+1]],.012,w)}
   // Tail: three segments, each swaying a little later than the one before.
   const pts=[[0,H*.22,-R*1.05],[0,H*.2,-R*1.55],[0,H*.26,-R*2.0],[0,H*.4,-R*2.4]],r=[.26,.18,.11,.03],ws=[{Body:1}];let parent='Body';
   for(let i=0;i<3;i++){ws.push(s.bone('Tail'+(i+1),parent,pts[i],{sway:{axis:'y',amp:14,phase:i*.18}}));parent='Tail'+(i+1)}
   s.chain('Body','Gel',pts,r,[ws[1],ws[2],ws[3],ws[3]],9);s.cone('Horns','Spike',V.add(pts[3],[0,0,.02]),V.add(pts[3],[0,.22,-.2]),.08,ws[3],4)}},
];
export function buildSlime(spec){const s=new Slime(spec);spec.build(s);return s}

// ---------------------------------------------------------------- Clips
// Body parameters per sample: y (hop height, × H), z (lunge, × R), sy (vertical scale; the sides keep the
// volume), sz (extra stretch along the lunge), pitch and lean (degrees), blink, mouth, energy (how much the
// appendages move), flare (they swell), strike (weapon arm), flat (melting into a puddle).
const keys=(list,p)=>{let i=1;while(i<list.length-1&&list[i][0]<p)i++;const [p0,a]=list[i-1],[p1,b]=list[i],t=smooth((p-p0)/((p1-p0)||1)),out={};
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){const d=k==='sy'||k==='sz'||k==='mouth'||k==='energy'?1:0;out[k]=(a[k]??d)+((b[k]??d)-(a[k]??d))*t}return out};
const cyc=(p,shift=0)=>Math.sin((p+shift)*TAU);
const hop=(height,stretch)=>p=>keys([[0,{}],[.16,{sy:.8,lean:-4}],[.3,{sy:stretch,y:height*.7,lean:8}],[.46,{sy:1+(stretch-1)*.5,y:height,lean:6}],[.62,{sy:stretch*.97,y:height*.55,lean:2}],[.75,{sy:.76,y:0,lean:-3}],[.88,{sy:1.07}],[1,{}]],p);
export const SLIME_CLIPS=[
 {name:'Idle',duration:2,loop:true,frames:20,at:p=>({sy:1+.05*cyc(p),lean:2*cyc(p,.2),tilt:2.5*cyc(p,.5),blink:p>.46&&p<.56?Math.sin((p-.46)/.1*PI):0})},
 {name:'Walk',duration:.8,loop:true,frames:20,at:p=>({...hop(.22,1.16)(p),energy:1.4})},
 {name:'Run',duration:.5,loop:true,frames:16,at:p=>({...hop(.42,1.26)(p),energy:2,lean:(hop(.42,1.26)(p).lean||0)+6})},
 {name:'Jump',duration:1.1,loop:false,frames:26,at:p=>({...keys([[0,{}],[.22,{sy:.62,lean:-6}],[.36,{sy:1.35,y:.9,lean:6}],[.55,{sy:1.1,y:1.7}],[.74,{sy:1.25,y:.7}],[.84,{sy:.66,y:0}],[.93,{sy:1.1}],[1,{}]],p),energy:1.6})},
 {name:'Attack',duration:.8,loop:false,frames:22,at:p=>keys([[0,{}],[.28,{sy:.78,z:-.35,pitch:-14,mouth:1.3,strike:-.35,energy:1.5}],[.44,{sy:.9,sz:1.45,z:.9,pitch:16,mouth:3.2,strike:1,energy:2.5,y:.12}],[.56,{sy:.86,sz:1.3,z:.8,pitch:10,mouth:2.6,strike:.8,energy:2}],[.8,{sy:1.06,z:.1,mouth:1.2,strike:.1}],[1,{}]],p)},
 {name:'Cast',duration:1.2,loop:false,frames:26,at:p=>keys([[0,{}],[.3,{sy:.82,lean:-6,energy:2}],[.55,{sy:1.24,y:.12,flare:.5,energy:3,mouth:2}],[.68,{sy:1.3,y:.18,flare:.8,energy:3.5,mouth:2.6,tilt:4}],[.82,{sy:.86,flare:.1,energy:1.5}],[1,{}]],p)},
 {name:'Hit',duration:.45,loop:false,frames:14,at:p=>keys([[0,{}],[.2,{sy:1.22,sz:.68,z:-.3,pitch:-18,blink:1,mouth:1.8,energy:2.5}],[.5,{sy:.84,z:-.38,pitch:-8,blink:1,energy:2}],[.8,{sy:1.05,z:-.1,blink:.3}],[1,{}]],p)},
 {name:'Death',duration:1.4,loop:false,frames:30,at:p=>keys([[0,{}],[.15,{sy:1.18,pitch:-10,blink:1,mouth:2}],[.32,{sy:.8,tilt:8,blink:1,mouth:1.5}],[.48,{sy:1.05,tilt:-6,blink:1}],[.8,{flat:.85,blink:1,mouth:.6}],[1,{flat:1,blink:1,mouth:.4}]],p)},
 {name:'Spawn',duration:1.2,loop:false,frames:26,at:p=>keys([[0,{flat:1,blink:1}],[.35,{flat:.6,blink:1}],[.62,{sy:1.25,y:.1,flare:.3,energy:2}],[.8,{sy:.9}],[.92,{sy:1.04}],[1,{}]],p)},
];
export const SLIME_CLIP_NAMES=SLIME_CLIPS.map(c=>c.name);
export function sampleSlimeClips(slime){const {H,R,bones}=slime;
 return SLIME_CLIPS.map(c=>{const times=[],rotation={},translation={},scale={},cycles=Math.max(1,Math.round(c.duration/1));
  for(let i=0;i<=c.frames;i++){const p=i/c.frames;times.push(+(p*c.duration).toFixed(5));const o=c.at(c.loop?p%1:p),v=k=>o[k]??0,flat=v('flat'),energy=o.energy??1;
   let sy=(o.sy??1)*(1-.86*flat),side=(1/Math.sqrt(o.sy??1))*(1+.75*flat);const set=(map,bone,value)=>(map[bone]??=[]).push(value.map(x=>+x.toFixed(6)));
   for(const b of bones){const m=b.motion,ph=m.sway?.phase??m.phase??0;let q=[0,0,0,1],t=[0,0,0],sc=[1,1,1];
    if(b.name==='Root'){t=[0,v('y')*H,v('z')*R];q=axisQ('x',v('pitch'))}
    // What floats around the body (embers, bubbles, wisps) comes down with it when it melts.
    else if(b.parent==='Root'&&b.name!=='Body'&&flat){sc=[1,1-.86*flat,1];t=[0,-.86*flat*b.world[1],0]}
    else if(b.name==='Body')sc=[side,sy,side*(o.sz??1)];
    else if(b.name==='Top')q=qmul(axisQ('x',v('lean')),axisQ('z',v('tilt')));
    else if(b.name==='EyeL'||b.name==='EyeR')sc=[1,1-.88*Math.min(1,v('blink')),1];
    else if(b.name==='Mouth'){const mo=o.mouth??1;sc=[1+.35*(mo-1),mo,1]}
    if(m.sway)q=qmul(q,axisQ(m.sway.axis,m.sway.amp*energy*cyc(p*cycles*(m.sway.freq||1),ph)));
    if(m.flap)q=qmul(q,axisQ('z',m.flap.side*m.flap.amp*(.35+.65*energy/2)*cyc(p*cycles*(c.name==='Run'||c.name==='Jump'?2:1),.1)));
    if(m.tilt)q=qmul(q,axisQ('x',m.tilt*cyc(p*cycles)));
    if(m.spin){const s=typeof m.spin==='object'?m.spin:{axis:'y',turns:m.spin};q=qmul(q,axisQ(s.axis,360*s.turns*cycles*p))}
    if(m.bob)t=V.add(t,[0,m.bob*H*cyc(p*cycles,ph),0]);
    if(m.pulse){const k=1+m.pulse*energy*cyc(p*cycles*2,ph);sc=sc.map(x=>x*k)}
    if(m.stretch){const k=1+m.stretch*cyc(p*cycles*2,ph)*energy;sc=[sc[0],sc[1]*k,sc[2]]}
    if(m.strike)q=qmul(q,axisQ(m.strike.axis,m.strike.amp*v('strike')));
    if(m.guard)q=qmul(q,axisQ('y',-m.guard*Math.max(0,v('strike'))));
    if(v('flare')&&b.parent&&!['Body','Top','EyeL','EyeR','Mouth'].includes(b.name)){const k=1+v('flare');sc=sc.map(x=>x*k)}
    set(rotation,b.name,q);set(translation,b.name,t);set(scale,b.name,sc)}}
  return {name:c.name,duration:c.duration,loop:c.loop,times,rotation,translation,scale}});
}
