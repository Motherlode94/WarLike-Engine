// WarLike Originals · Slime Adventure: the skeletons. Bodies are bare bones, one rigid piece per bone of the
// rig, so nothing stretches: warrior, archer, mage, brute (beast skull, horns), legless crawler, bone lord.
// Humanoid rig (Mixamo names) with a Jaw, a weapon on Prop_Weapon and sockets. Death is a collapse into a
// heap; Rise is the same heap getting up.
import {Biped,sampleBipedClips,V,PI,TAU,HALF} from './biped.mjs';
import {WEAPONS as GOBLIN_WEAPONS} from './goblins.mjs';
const bone=(color='#e6dcc4')=>({color,roughness:.55,texture:'bone'}),cloth=(color,o={})=>({color,roughness:.9,texture:'cloth',...o}),metal=(color,o={})=>({color,metallic:.85,roughness:.5,texture:'iron',...o}),rusty=(color,o={})=>({color,metallic:.6,roughness:.7,texture:'rust',...o}),leather=(color='#4a3222')=>({color,roughness:.8,texture:'leather'}),gold=(color='#c9a23a')=>({color,metallic:.92,roughness:.32,texture:'gold'});
const COMMON=glow=>({Bone:bone(),Socket:{color:'#16120f',roughness:.8},EyeGlow:{color:glow,emissive:glow,glow:2.4,roughness:.3}});
const TINTS={ossuaire:{Bone:'#e6dcc4'},crypte:{Bone:'#b9c2b0'},cendre:{Bone:'#8f8a84'},ambre:{Bone:'#d8b070'}};
const extras=o=>P=>{const cy=P.legs+P.torso+P.neck+P.head*.5*1.05,ry=P.head*.5;return [['Jaw','Head',[0,P.legs+P.torso+P.neck+P.head*.3,-o.rz*.3]],...[1,-1].map(x=>['Glow'+(x>0?'L':'R'),'Head',[x*o.rx*.42,cy-ry*.05,o.rz*.92+(o.snout||0)*.15]])]};

// Skull: cranium, eye sockets with a glow, nose hole, teeth, hinged jaw. snout > 0: beast skull.
function skull(g,{rx,rz,snout=0,horns=0}){const {sk,m}=g,ry=sk.P.head*.5,cy=sk.headY+ry*1.05,w=g.W({Head:1}),jw={Jaw:1};
 m.ellipsoid('Body','Bone',[0,cy+ry*.1,-.005],[rx,ry*.92,rz],w,{segments:g.n(12),rings:g.n(7)});
 m.bevelBox('Body','Bone',[0,cy-ry*.5,rz*.42+snout*.5],[rx*1.15,ry*.42,rz*.9+snout],w,{bevel:.3});
 for(const x of [1,-1]){const e=[x*rx*.42,cy-ry*.05,rz*.86+snout*.15];m.ellipsoid('Body','Socket',e,[rx*.26,ry*.26,rz*.12],w,{segments:g.n(8),rings:g.n(5)});m.ellipsoid('Body','EyeGlow',V.add(e,[0,0,rz*.1]),[rx*.14,ry*.15,rz*.06],{['Glow'+(x>0?'L':'R')]:1},{segments:6,rings:4});
  if(horns)g.chain('Body','Bone',[[x*rx*.8,cy+ry*.5,0],[x*(rx+horns*.5),cy+ry*.9,-horns*.1],[x*(rx+horns*.7),cy+ry*.9+horns*.6,horns*.25]],[rx*.28,rx*.2,.008],w,6)}
 m.bevelBox('Body','Socket',[0,cy-ry*.38,rz*.9+snout],[rx*.16,ry*.2,.02],w,{bevel:.4});
 // Teeth on the skull and on the jaw; the jaw hangs from its hinge.
 m.bevelBox('Body','Bone',[0,cy-ry*.92,rz*.3+snout*.5],[rx*1.0,ry*.26,rz*.9+snout],jw,{bevel:.3});
 if(!g.lod)for(let i=-3;i<=3;i++){const x=i*rx*.14,z=rz*.86+snout-Math.abs(i)*rx*.03;m.bevelBox('Body','Bone',[x,cy-ry*.72,z],[rx*.1,ry*.14,.014],w,{bevel:.3});m.bevelBox('Body','Bone',[x,cy-ry*.84,z],[rx*.1,ry*.12,.014],jw,{bevel:.3})}
 return {cy,ry}}
// The whole skeleton: spine, rib cage, pelvis, limbs, hands and feet. t scales the thickness of the bones.
function bones(g,{t=1,ribs=5,chest,depth,legs=true}){const {sk,m}=g,{torso,shoulder,arm,hand,hipW,foot,legs:legLen}=sk.P,{hipY,shY,neckY,headY,ua,knee,ankle}=sk,r=.016*t,spineBone=y=>y<hipY+torso*.2?'Hips':y<hipY+torso*.45?'Spine':y<hipY+torso*.7?'Spine1':y<shY+.02?'Spine2':'Neck';
 const nv=g.lod?5:9;for(let i=0;i<=nv;i++){const y=hipY+(headY-hipY)*i/nv;m.bevelBox('Body','Bone',[0,y,-depth*.55],[.045*t,(headY-hipY)/nv*.7,.045*t],g.W({[spineBone(y)]:1}),{bevel:.3})}
 for(let i=0;i<(g.lod?3:ribs);i++){const y=shY-.06*t-i*(torso*.5/ribs)*(g.lod?1.6:1),k=1-.1*i,w=g.W({[spineBone(y)]:1});
  for(const x of [1,-1]){const pts=[];for(let j=0;j<=5;j++){const a=-HALF+x*(j/5)*(PI-.25);pts.push([Math.cos(a)*chest*k,y-.03*Math.sin(j/5*PI),Math.sin(a)*depth*k-depth*.05])}g.chain('Body','Bone',pts,pts.map(()=>.011*t),w,4)}}
 m.bevelBox('Body','Bone',[0,shY-torso*.28,depth*.9],[.045*t,torso*.42,.02*t],g.W({Spine2:1}),{bevel:.3});
 for(const [s,x] of [['Left',1],['Right',-1]]){g.bone('Body','Bone',[x*.02,shY-.01,depth*.7],[x*shoulder,shY,0],r*.8,g.W({[s+'Shoulder']:1}),{knob:1.3});
  g.bone('Body','Bone',[x*shoulder,shY,0],[x*(shoulder+ua),shY,0],r*1.15,g.W({[s+'Arm']:1}));
  for(const dz of g.lod?[0]:[.014*t,-.014*t])g.bone('Body','Bone',[x*(shoulder+ua),shY,dz],[x*(shoulder+arm),shY,dz*.6],r*.75,g.W({[s+'ForeArm']:1}),{knob:1.3});
  // Hand: carpals, four fingers of two phalanges with knuckles, an opposed thumb.
  const hw=g.W({[s+'Hand']:1}),fw=g.W({[s+'HandIndex1']:1}),X=x*(shoulder+arm);m.bevelBox('Body','Bone',[X+x*hand*.2,shY,0],[hand*.4,hand*.16,hand*.56],hw,{bevel:.35});
  for(let i=0;i<(g.lod?3:4);i++){const z=(i-(g.lod?1:1.5))*hand*(g.lod?.24:.17),L=hand*(.5-.05*Math.abs(i-1.3)),k0=[X+x*hand*.42,shY,z],k1=[X+x*(hand*.42+L*.55),shY-hand*.05,z*1.15],k2=[X+x*(hand*.42+L),shY-hand*.2,z*1.2];
   m.tube('Body','Bone',[X+x*hand*.08,shY,z*.7],k0,hand*.05,hand*.055,hw,{sides:4});m.tube('Body','Bone',k0,k1,hand*.05,hand*.04,fw,{sides:4});m.bevelBox('Body','Bone',k0,[hand*.11,hand*.11,hand*.11],hw,{bevel:.35});m.tube('Body','Bone',k1,k2,hand*.04,hand*.012,fw,{sides:4})}
  {const t0=[X+x*hand*.1,shY-hand*.04,hand*.3],t1=[X+x*hand*.34,shY-hand*.12,hand*.52],t2=[X+x*hand*.56,shY-hand*.24,hand*.5];g.bone('Body','Bone',t0,t1,hand*.05,hw,{knob:1.3,sides:4});m.tube('Body','Bone',t1,t2,hand*.042,hand*.012,hw,{sides:4})}
  if(!legs)continue;
  g.bone('Body','Bone',[x*hipW,hipY-.04*legLen,0],[x*hipW,knee,.004],r*1.3,g.W({[s+'UpLeg']:1}));
  for(const dx of g.lod?[0]:[.014*t,-.014*t])g.bone('Body','Bone',[x*hipW+dx,knee,.004],[x*hipW+dx*.6,ankle,-.015],r*.85,g.W({[s+'Leg']:1}),{knob:1.3});
  m.ellipsoid('Body','Bone',[x*hipW,ankle*.55,-foot*.12],[foot*.15,ankle*.6,foot*.2],g.W({[s+'Foot']:1}),{segments:g.n(6),rings:g.n(4)});m.bevelBox('Body','Bone',[x*hipW,ankle*.5,foot*.3],[foot*.34,ankle*.6,foot*.7],g.W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.35});
  if(!g.lod)for(let i=0;i<4;i++){const dx=(i-1.5)*foot*.1;m.tube('Body','Bone',[x*hipW+dx,ankle*.4,foot*.6],[x*hipW+dx*1.25,.018,foot*(.98-.04*Math.abs(i-1))],foot*.045,foot*.02,g.W({[s+'ToeBase']:1}),{sides:4})}}
 // Pelvis: two wings and the sacrum.
 for(const x of [1,-1])m.ellipsoid('Body','Bone',[x*hipW*.95,hipY+.02*t,-.01],[hipW*.75,.085*t,.05*t+depth*.25],g.W({Hips:1}),{segments:g.n(8),rings:g.n(4),rotate:[0,0,x*-22]});
 m.bevelBox('Body','Bone',[0,hipY-.02,-depth*.4],[hipW*1.1,.09*t,.05*t],g.W({Hips:1}),{bevel:.35})}
export const WEAPONS={
 sword(g,w,G,s=1){g.m.tube('Weapon','Leather',V.add(G,[0,0,-.08*s]),V.add(G,[0,0,.08*s]),.016*s,.016*s,w,{sides:6});g.m.ellipsoid('Weapon','Rust',V.add(G,[0,0,-.1*s]),[.024*s,.024*s,.024*s],w,{segments:6,rings:4});g.m.bevelBox('Weapon','Rust',V.add(G,[0,0,.095*s]),[.2*s,.026*s,.028*s],w,{bevel:.3});
  const b=(z,h)=>[[G[0]-h,G[1],G[2]+z],[G[0],G[1]+.007*s,G[2]+z],[G[0]+h,G[1],G[2]+z],[G[0],G[1]-.007*s,G[2]+z]],b0=b(.11*s,.03*s),b1=b(.78*s,.022*s),tip=[G[0],G[1],G[2]+.9*s];g.m.hull('Weapon','Rust',[b0,...b0.map((p,i)=>[p,b0[(i+1)%4],b1[(i+1)%4],b1[i]]),...b1.map((p,i)=>[p,b1[(i+1)%4],tip])],w)},
 boneClub(g,w,G,s=1){g.bone('Weapon','Bone',V.add(G,[0,0,-.14*s]),V.add(G,[0,0,.75*s]),.04*s,w,{knob:2.1,sides:7});if(!g.lod)for(let i=0;i<5;i++){const a=i/5*TAU;g.m.tube('Weapon','Bone',V.add(G,[Math.cos(a)*.07*s,Math.sin(a)*.07*s,.75*s]),V.add(G,[Math.cos(a)*.17*s,Math.sin(a)*.17*s,.83*s]),.025*s,.004,w,{sides:4})}},
 crystalStaff(g,w,G,s=1){g.chain('Weapon','Wood',[V.add(G,[0,0,-.75*s]),V.add(G,[0,0,.3*s]),V.add(G,[.01,.01,.72*s])],[.016,.02,.024],w,6);for(const a of [0,2.1,4.2])g.m.tube('Weapon','Bone',V.add(G,[0,0,.7*s]),V.add(G,[Math.cos(a)*.07,Math.sin(a)*.07,.86*s]),.014,.005,w,{sides:4});
  g.m.tube('Weapon','Crystal',V.add(G,[0,0,.74*s]),V.add(G,[0,0,.86*s]),.03,.05,w,{sides:5,smooth:false});g.m.tube('Weapon','Crystal',V.add(G,[0,0,.86*s]),V.add(G,[0,0,1.0*s]),.05,.004,w,{sides:5,smooth:false,capStart:false})},
 bow:GOBLIN_WEAPONS.bow,
};
const shield=(g,r=.26)=>{const {sk,m}=g,w=g.W({LeftForeArm:1}),c=[sk.P.shoulder+sk.ua+(sk.P.arm-sk.ua)*.5,sk.shY+.045,0];m.tube('Shield','Wood',c,V.add(c,[0,.03,0]),r,r*.97,w,{sides:g.n(12)});m.tube('Shield','Rust',V.add(c,[0,.028,0]),V.add(c,[0,.036,0]),r*1.02,r*1.02,w,{sides:g.n(12)});m.ellipsoid('Shield','Rust',V.add(c,[0,.04,0]),[r*.3,.04,r*.3],w,{segments:g.n(8),rings:g.n(4)})};
const tatters=(g,y0,y1,r,material,o={})=>g.skirt(y0,y1,r,r*1.15,'Cloth',material,{jag:.04,depth:.8,...o});

export const SKELETONS=[
 {id:'skeleton-warrior',name:'Squelette guerrier',tier:'common',role:'melee',P:{legs:.86,torso:.5,neck:.1,head:.21,shoulder:.19,arm:.56,hand:.095,hipW:.09,foot:.22,chestD:.11},
  silhouette:'squelette droit, casque cabossé, épée rouillée levée, bouclier rond au bras gauche',stance:{lean:4,nod:-2,knee:6,leg:3,foot:-3,dy:-.004},weapon:'sword',hold:'up',skull:{rx:.085,rz:.095},frame:{chest:.16,depth:.11},
  materials:{...COMMON('#7af0c8'),Rust:metal('#8a5a3a',{metallic:.6,roughness:.7}),Wood:{color:'#6b4a2a',roughness:.85,texture:'wood'},Leather:leather('#4a3222'),Cloth:cloth('#5a2a2a')},
  dress(g){const {sk,m}=g,cy=sk.headY+sk.P.head*.5,w=g.W({Head:1});m.ellipsoid('Hat','Rust',[0,cy+.07,-.005],[.1,.075,.11],w,{segments:g.n(12),rings:g.n(5)});m.tube('Hat','Rust',[0,cy+.03,-.005],[0,cy+.045,-.005],.118,.112,w,{sides:g.n(12)});m.bevelBox('Hat','Rust',[0,cy-.01,.1],[.022,.1,.014],w,{bevel:.3});
   tatters(g,sk.hipY+.06,sk.hipY-.3,.15,'Cloth',{arc:[HALF-1.0,HALF+1.0]});tatters(g,sk.hipY+.06,sk.hipY-.24,.15,'Cloth',{arc:[-HALF-1.0,-HALF+1.0]});m.tube('Cloth','Leather',[0,sk.hipY+.03,0],[0,sk.hipY+.08,0],.16,.16,g.W({Hips:1}),{sides:g.n(10),squash:.8});shield(g)}},
 {id:'skeleton-archer',name:'Squelette archer',tier:'common',role:'ranged',P:{legs:.9,torso:.46,neck:.1,head:.2,shoulder:.17,arm:.58,hand:.09,hipW:.085,foot:.21,chestD:.1},
  silhouette:'squelette élancé, capuchon en lambeaux, arc long, carquois',stance:{lean:6,nod:-4,knee:6,leg:3,foot:-3,dy:-.004},leftHand:'bow',clips:[['Shoot']],skull:{rx:.08,rz:.09},frame:{chest:.14,depth:.1,t:.9},
  materials:{...COMMON('#ffd84a'),Wood:{color:'#7a5a36',roughness:.85,texture:'wood'},String:{color:'#d8d0b8',roughness:.6},Leather:leather('#4a3222'),Cloth:cloth('#3a4a3a'),Feather:{color:'#8a8478',roughness:.8}},
  dress(g){const {sk,m}=g,cy=sk.headY+sk.P.head*.5,w=g.W({Head:1}),back=g.W({Spine2:.7,Spine1:.3});m.ellipsoid('Hat','Cloth',[0,cy+.03,-.03],[.1,.115,.115],w,{segments:g.n(10),rings:g.n(6)});g.chain('Hat','Cloth',[[0,cy+.1,-.07],[0,cy+.12,-.16],[0,cy+.04,-.22]],[.06,.035,.008],w,5);
   g.skirt(sk.shY+.05,sk.shY-.18,.2,.26,'Hat','Cloth',{jag:.035,depth:.75,weights:s=>g.W({Spine2:1})});tatters(g,sk.hipY+.05,sk.hipY-.22,.13,'Cloth',{arc:[HALF-.9,HALF+.9]});
   m.tube('Pack','Leather',[.07,sk.hipY+.12,-.15],[-.1,sk.shY+.08,-.15],.04,.045,back,{sides:g.n(7)});if(!g.lod)for(const dx of [0,.02,-.02]){m.tube('Pack','Wood',[-.1+dx,sk.shY+.08,-.15],[-.13+dx,sk.shY+.24,-.15],.006,.006,back,{sides:4});m.tube('Pack','Feather',[-.13+dx,sk.shY+.2,-.15],[-.14+dx,sk.shY+.28,-.15],.016,.006,back,{sides:4})}
   WEAPONS.bow(g,g.W({LeftHand:1}),g.grip('Left'))}},
 {id:'skeleton-mage',name:'Squelette mage',tier:'rare',role:'caster',P:{legs:.84,torso:.5,neck:.11,head:.2,shoulder:.17,arm:.56,hand:.09,hipW:.085,foot:.21,chestD:.1},
  silhouette:'longue robe en lambeaux jusqu\'au sol, grand col dressé, bâton à cristal, yeux bleus',stance:{lean:12,nod:-10,knee:4,leg:2,foot:-2,dy:-.002,elbow:16},weapon:'crystalStaff',hold:'up',clips:[['Cast']],skull:{rx:.08,rz:.09},frame:{chest:.14,depth:.1,t:.9},
  materials:{...COMMON('#5ac8ff'),Wood:{color:'#3a2a22',roughness:.85,texture:'wood'},Crystal:{color:'#5ac8ff',emissive:'#2a8ae0',glow:2.2,alpha:.9,roughness:.1,texture:'ice'},Cloth:cloth('#2a2a4a'),Trim:gold('#c9a84a')},
  dress(g){const {sk,m}=g;g.skirt(sk.shY-.04,.03,.2,.34,'Cloth','Cloth',{jag:.05,depth:.8,weights:s=>s<.4?g.W({Spine2:1-s,Spine:s}):g.W({Hips:1-.6*(s-.4),LeftUpLeg:.3*(s-.4),RightUpLeg:.3*(s-.4)})});
   // Standing collar behind the skull, gold clasp, sleeves.
   g.skirt(sk.shY-.02,sk.headY+sk.P.head*.75,.19,.25,'Cloth','Cloth',{arc:[-HALF-1.5,-HALF+1.5],depth:.8,weights:()=>g.W({Spine2:1})});m.ellipsoid('Cloth','Trim',[0,sk.shY-.06,.13],[.035,.035,.02],g.W({Spine2:1}),{segments:6,rings:4});
   for(const [s,x] of [['Left',1],['Right',-1]]){const w0=g.W({[s+'Arm']:1}),w1=g.W({[s+'ForeArm']:1});g.chain('Cloth','Cloth',[[x*sk.P.shoulder,sk.shY,0],[x*(sk.P.shoulder+sk.ua),sk.shY,0],[x*(sk.P.shoulder+sk.P.arm*.9),sk.shY-.03,0]],[.05,.05,.085],[w0,w0,w1],6)}}},
 {id:'skeleton-brute',name:'Squelette colosse',tier:'evolved',role:'melee',P:{legs:1.0,torso:.86,neck:.08,head:.3,shoulder:.4,arm:.98,hand:.2,hipW:.18,foot:.36,chestD:.26},
  silhouette:'colosse voûté de 2,3 m, crâne de bête à cornes, cage thoracique énorme, massue d\'os',stance:{lean:20,nod:-18,knee:14,leg:8,foot:-6,dy:-.028,armDown:-10,elbow:14,shrug:6},weapon:'boneClub',hold:'up',skull:{rx:.12,rz:.13,snout:.12,horns:.3},frame:{chest:.36,depth:.25,t:2.3,ribs:6},
  materials:{...COMMON('#ff5a3a'),Bone:bone('#d8cdb2'),Leather:leather('#3f2c1e'),Rust:rusty('#8a6a52'),Cloth:cloth('#4a3a2a')},
  dress(g){const {sk,m}=g;tatters(g,sk.hipY+.1,sk.hipY-.4,.3,'Cloth');m.tube('Cloth','Leather',[0,sk.hipY+.05,0],[0,sk.hipY+.14,0],.32,.32,g.W({Hips:1}),{sides:g.n(10),squash:.85});
   for(const x of [1,-1]){m.ellipsoid('Armor','Rust',[x*.44,sk.shY+.06,0],[.2,.11,.19],g.W({[x>0?'LeftShoulder':'RightShoulder']:.3,[x>0?'LeftArm':'RightArm']:.7}),{segments:g.n(10),rings:g.n(5)});
    for(const t of [.3,.75])m.tube('Armor','Rust',[x*(sk.P.shoulder+sk.ua+(sk.P.arm-sk.ua)*t-.03),sk.shY,0],[x*(sk.P.shoulder+sk.ua+(sk.P.arm-sk.ua)*t+.03),sk.shY,0],.075,.075,g.W({[x>0?'LeftForeArm':'RightForeArm']:1}),{sides:g.n(8)})}}},
 {id:'skeleton-crawler',name:'Squelette rampant',tier:'common',role:'melee',P:{legs:.16,torso:.5,neck:.1,head:.21,shoulder:.19,arm:.6,hand:.11,hipW:.09,foot:.1,chestD:.11},
  silhouette:'demi-squelette sans jambes, ventre à terre, se hisse sur ses bras, colonne traînante',stance:{hipsPitch:74,nod:-54,armDown:-62,swing:74,dy:.95},deathKeepsStance:true,skull:{rx:.085,rz:.095},frame:{chest:.16,depth:.11,legs:false},
  clipList:[['Idle','CrawlIdle'],['Walk','Crawl'],['Run','CrawlFast'],['Attack'],['Hit'],['Death','Sprawl'],['Rattle'],['Rise','Sprawl',true]],
  materials:{...COMMON('#b0ff5a'),Cloth:cloth('#4a4a3a')},
  dress(g){const {sk,m}=g;
   // The spine goes on behind the pelvis, broken: a short trailing tail of vertebrae and rags.
   for(let i=0;i<4;i++)m.bevelBox('Body','Bone',[(i%2?.01:-.01),sk.hipY-.05-.065*i,-.06-.006*i],[.04,.05,.04],g.W({Hips:1}),{bevel:.3,rotate:[i*5,0,i*6]});tatters(g,sk.hipY+.04,sk.hipY-.2,.13,'Cloth',{weights:()=>g.W({Hips:1})})}},
 {id:'bone-lord',name:'Seigneur des os',tier:'legendary',role:'boss',P:{legs:1.56,torso:.98,neck:.14,head:.36,shoulder:.46,arm:1.1,hand:.2,hipW:.19,foot:.44,chestD:.25},
  silhouette:'géant de 3 m en armure noire et or, heaume couronné de cornes, feu d\'âme dans la cage thoracique, épaulières à crânes et pointes, col de fourrure, cape déchirée, espadon de 2,5 m',
  stance:{lean:5,nod:-4,knee:6,leg:3,foot:-3,dy:-.007,shrug:3},weapon:'sword',weaponScale:2.35,hold:'up',clips:[['Cast']],skull:{rx:.145,rz:.16},frame:{chest:.36,depth:.24,t:2.2,ribs:6},
  materials:{...COMMON('#ff3a5a'),Bone:bone('#cfc6b0'),Rust:metal('#3a3d46',{metallic:.9,roughness:.45}),Leather:leather('#2a2228'),Trim:gold('#b8963a'),Blood:metal('#8a1f2a',{roughness:.4}),Cloth:cloth('#3a1420'),Lining:cloth('#7a1c2c'),Fur:{color:'#2a2426',roughness:.95,texture:'fur'},
   Soul:{color:'#ff5a7a',emissive:'#ff2a50',glow:3,alpha:.85,roughness:.2},SoulCore:{color:'#ffd0d8',emissive:'#ff8aa0',glow:3.4,roughness:.2}},
  dress(g){const {sk,m}=g,K=1.45,cy=sk.headY+sk.P.head*.5,w=g.W({Head:1}),chest=g.W({Spine2:.6,Spine1:.4}),T=sk.P.torso;
   // Great helm: dome, gold brow band and crest, glowing slit, cheek plates, a crown of four horns.
   m.ellipsoid('Hat','Rust',[0,cy+.06,-.005],[.18,.215,.195],w,{segments:g.n(12),rings:g.n(7)});m.bevelBox('Hat','EyeGlow',[0,cy+.015,.18],[.22,.03,.03],w,{bevel:.3});m.bevelBox('Hat','Trim',[0,cy-.07,.186],[.03,.15,.03],w,{bevel:.3});
   m.tube('Hat','Trim',[0,cy+.07,-.005],[0,cy+.11,-.005],.186,.184,w,{sides:g.n(12),squash:1.08});g.plate('Hat','Trim',[[0,cy+.12,.19],[0,cy+.36,.02],[0,cy+.3,-.2],[0,cy+.1,-.2]],.024,w);
   for(const x of [1,-1]){m.bevelBox('Hat','Rust',[x*.14,cy-.09,.1],[.05,.17,.15],w,{bevel:.3,rotate:[0,x*20,0]});
    g.chain('Hat','Bone',[[x*.16,cy+.14,0],[x*.36,cy+.2,-.05],[x*.46,cy+.45,.02],[x*.36,cy+.68,.14]],[.07,.06,.042,.008],w,6);g.chain('Hat','Bone',[[x*.12,cy+.22,-.06],[x*.22,cy+.36,-.14],[x*.2,cy+.54,-.1]],[.04,.03,.006],w,5)}
   // Soul fire burning inside the rib cage.
   for(const [y,r] of [[.5,.13],[.62,.1],[.74,.06]])m.ellipsoid('Body','Soul',[0,sk.hipY+T*y,.02],[r,r*1.25,r*.9],g.W({Spine1:1}),{segments:g.n(8),rings:g.n(5)});m.ellipsoid('Body','SoulCore',[0,sk.hipY+T*.5,.02],[.06,.08,.055],g.W({Spine1:1}),{segments:g.n(6),rings:g.n(4)});
   // Gorget and a breastplate cut open on the ribs, edged in gold; fauld plates on the hips.
   m.tube('Armor','Rust',[0,sk.shY-.03,0],[0,sk.shY+.1,0],.2,.14,g.W({Spine2:.7,Neck:.3}),{sides:g.n(10),squash:.85});
   for(const x of [1,-1]){m.ellipsoid('Armor','Rust',[x*.2,sk.shY-.2,.15],[.2,.2,.11],chest,{segments:g.n(9),rings:g.n(5)});g.chain('Armor','Trim',[[x*.05,sk.shY-.04,.25],[x*.07,sk.shY-.22,.27],[x*.2,sk.shY-.41,.22]],[.018,.018,.018],chest,4)}
   m.ellipsoid('Armor','Blood',[0,sk.shY-.05,.25],[.05,.06,.03],chest,{segments:6,rings:4});
   for(const [th,l] of [[HALF,.42],[HALF+1.0,.36],[HALF-1.0,.36],[HALF+2.0,.3],[HALF-2.0,.3]]){const c=[Math.cos(th)*.3,sk.hipY-.05,Math.sin(th)*.2];m.bevelBox('Armor','Rust',V.add(c,[0,-l/2,0]),[.2,l,.035],g.W({Hips:1}),{bevel:.25,rotate:[0,90-th/PI*180,0]});if(!g.lod)m.bevelBox('Armor','Trim',V.add(c,[Math.cos(th)*.02,-l+.03,Math.sin(th)*.02]),[.2,.035,.03],g.W({Hips:1}),{bevel:.25,rotate:[0,90-th/PI*180,0]})}
   m.tube('Armor','Leather',[0,sk.hipY+.03,0],[0,sk.hipY+.15,0],.32,.32,g.W({Hips:1}),{sides:g.n(10),squash:.8});m.ellipsoid('Armor','Bone',[0,sk.hipY+.09,.27],[.075,.085,.06],g.W({Hips:1}),{segments:g.n(7),rings:g.n(4)});
   for(const [s,x] of [['Left',1],['Right',-1]]){const ws=g.W({[s+'Shoulder']:.3,[s+'Arm']:.7}),fa=g.W({[s+'ForeArm']:1}),A=sk.P.shoulder+sk.ua,F=sk.P.arm-sk.ua;
    // Layered pauldron with a gold rim, a skull and three spikes.
    m.ellipsoid('Armor','Rust',[x*.52,sk.shY+.09,0],[.27,.16,.26],ws,{segments:g.n(10),rings:g.n(5)});m.ellipsoid('Armor','Trim',[x*.6,sk.shY+.01,0],[.25,.09,.27],ws,{segments:g.n(10),rings:g.n(4)});m.ellipsoid('Armor','Rust',[x*.66,sk.shY-.06,0],[.2,.1,.23],ws,{segments:g.n(9),rings:g.n(4)});
    m.ellipsoid('Armor','Bone',[x*.56,sk.shY+.14,.2],[.08,.09,.075],ws,{segments:g.n(7),rings:g.n(4)});if(!g.lod)for(const e of [1,-1])m.ellipsoid('Armor','Socket',[x*.56+e*.032,sk.shY+.15,.265],[.022,.026,.014],ws,{segments:5,rings:3});
    for(const z of [.14,0,-.14])m.tube('Armor','Rust',[x*.54,sk.shY+.2,z],[x*.68,sk.shY+.5-.1*Math.abs(z)/.14,z*1.2],.05,.005,ws,{sides:g.n(5)});
    // Vambrace with a blade fin, gauntlet cuff, greave and winged knee.
    m.tube('Armor','Rust',[x*(A+F*.2),sk.shY,0],[x*(A+F*.9),sk.shY,0],.085,.07,fa,{sides:g.n(8)});for(const t of [.22,.86])m.tube('Armor','Trim',[x*(A+F*t-.015),sk.shY,0],[x*(A+F*t+.015),sk.shY,0],.09,.09,fa,{sides:g.n(8)});
    g.plate('Armor','Rust',[[x*(A+F*.25),sk.shY+.06,0],[x*(A+F*.1),sk.shY+.24,-.04],[x*(A+F*.75),sk.shY+.07,0]],.02,fa);
    m.tube('Armor','Rust',[x*sk.P.hipW,sk.ankle+.05,0],[x*sk.P.hipW,sk.knee-.05,.008],.085,.11,g.W({[s+'Leg']:1}),{sides:g.n(8)});m.tube('Armor','Trim',[x*sk.P.hipW,sk.ankle+.05,0],[x*sk.P.hipW,sk.ankle+.09,0],.092,.092,g.W({[s+'Leg']:1}),{sides:g.n(8)});
    m.ellipsoid('Armor','Rust',[x*sk.P.hipW,sk.knee,.06],[.1,.11,.09],g.W({[s+'Leg']:1}),{segments:g.n(8),rings:g.n(4)});m.tube('Armor','Rust',[x*sk.P.hipW,sk.knee+.04,.1],[x*sk.P.hipW,sk.knee+.22,.16],.04,.005,g.W({[s+'Leg']:1}),{sides:4});
    m.tube('Armor','Rust',[x*sk.P.hipW,sk.knee+.12,0],[x*sk.P.hipW,sk.hipY-.12,0],.1,.115,g.W({[s+'UpLeg']:1}),{sides:g.n(8)})}
   // Fur collar, torn cape lined in red, tattered tabard.
   for(let i=0;i<(g.lod?6:11);i++){const a=-HALF-1.45+2.9*i/(g.lod?5:10),p=[Math.cos(a)*.42,sk.shY+.12,Math.sin(a)*.26-.02];m.ellipsoid('Cloth','Fur',p,[.13,.1,.13],g.W({Spine2:1}),{segments:g.n(7),rings:g.n(4)})}
   const cw=s=>g.W({Spine2:1-.7*s,Spine:.35*s,Hips:.35*s});g.skirt(sk.shY+.06,.3,.44,.78,'Cloth','Cloth',{arc:[-HALF-1.3,-HALF+1.3],jag:.14,depth:.7,weights:cw});g.skirt(sk.shY+.02,.42,.42,.73,'Cloth','Lining',{arc:[-HALF-1.2,-HALF+1.2],jag:.1,depth:.7,weights:cw});
   tatters(g,sk.hipY+.1,sk.hipY-.75,.28,'Lining',{arc:[HALF-.45,HALF+.45]})}},
];
for(const spec of SKELETONS)spec.palettes=TINTS;
const BASE=[['Idle'],['Walk'],['WalkBack'],['StrafeLeft'],['StrafeRight'],['Run'],['Charge'],['Jump'],['Dodge'],['Attack'],['AttackHeavy'],['AttackCombo'],['AttackLunge'],['Hit'],['Death','Collapse'],['DeathFront'],['DeathSpin'],['Rattle'],['Rise','Collapse',true]];
for(const spec of SKELETONS)if(spec.role==='boss')spec.clips=[...(spec.clips||[]),['Slam'],['Roar']];
export const skeletonClipList=spec=>spec.clipList||[...BASE,...(spec.clips||[])];
export function buildSkeleton(spec,options){const g=new Biped({...spec,extras:extras(spec.skull)},options);bones(g,spec.frame);skull(g,spec.skull);spec.dress(g);
 if(spec.weapon)WEAPONS[spec.weapon](g,g.heldWeight(),g.grip('Right'),spec.weaponScale||spec.P.legs/.86);return g}
export const sampleSkeletonClips=g=>sampleBipedClips(g,skeletonClipList(g.spec));
