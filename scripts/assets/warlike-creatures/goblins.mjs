// WarLike Originals · Slime Adventure: the goblins. Six bodies (not six colours): small scout, hulking brute,
// lean shaman, wiry archer, round bomber, and the chief. Humanoid rig (Mixamo names) with Jaw, EarL, EarR,
// a weapon on Prop_Weapon and sockets. Equipment is on its own mesh nodes (Weapon, Shield, Hat, Pack, Cloth,
// Armor) so a game can hide a piece or hang another on a socket.
import {Biped,sampleBipedClips,V,PI,TAU,HALF} from './biped.mjs';
const DEG=PI/180;
const hide=(color,o={})=>({color,roughness:.75,texture:'hide',...o}),cloth=(color,o={})=>({color,roughness:.9,texture:'cloth',...o}),metal=(color,o={})=>({color,metallic:.85,roughness:.4,texture:'metal',...o}),wood=(color='#6b4a2a')=>({color,roughness:.85,texture:'wood'});
const COMMON={Eye:{color:'#ffd84a',emissive:'#ffd84a',glow:1.2,roughness:.3},Pupil:{color:'#17130c',roughness:.3},Mouth:{color:'#3a1418',roughness:.6},Tooth:{color:'#efe6cf',roughness:.45,texture:'bone'},Claw:{color:'#2e2a22',roughness:.5}};
// Skins shared by every goblin: one species, several tribes.
const TRIBES=skin=>({forêt:{Skin:skin},marais:{Skin:'#5f8f7a'},caverne:{Skin:'#8a8f9a'},cendre:{Skin:'#a0694a'}});
const extras=o=>P=>{const headY=P.legs+P.torso+P.neck,ry=P.head*.5;return [['Jaw','Head',[0,headY+ry*.55,-o.rz*.1]],['EarL','Head',[o.rx*.9,headY+ry*1.05,0]],['EarR','Head',[-o.rx*.9,headY+ry*1.05,0]]]};

// Head: skull, hinged jaw with tusks, long pointed ears, a nose, glowing eyes under a brow.
function head(g,{rx,rz,ear=.2,earUp=.3,nose=.08,noseDrop=.5,tusks=0,eye=1,brow=10,chin=1}){const {sk,m}=g,ry=sk.P.head*.5,cy=sk.headY+ry*1.0,w=g.W({Head:1}),jw={Jaw:1};
 m.ellipsoid('Body','Skin',[0,cy,.01],[rx,ry,rz],w,{segments:g.n(14),rings:g.n(8)});
 m.ellipsoid('Body','Skin',[0,cy-ry*.5,rz*.28],[rx*.72*chin,ry*.36,rz*.78],jw,{segments:g.n(10),rings:g.n(5)});
 m.bevelBox('Body','Mouth',[0,cy-ry*.36,rz*.6],[rx*.9,ry*.1,rz*.5],w,{bevel:.3});
 for(const x of [1,-1]){const e=[x*rx*.9,cy+ry*.05,0],tip=[x*(rx+ear),cy+ry*.05+ear*earUp,-ear*.3],wt={[x>0?'EarL':'EarR']:1};
  g.chain('Body','Skin',[e,V.lerp(e,tip,.45),tip],[rx*.3,rx*.22,.006],wt,5);
  const p=[x*rx*.44,cy+ry*.1,rz*.84];m.ellipsoid('Body','Eye',p,[rx*.2*eye,ry*.15*eye,rz*.1],w,{segments:g.n(8),rings:g.n(5),rotate:[0,x*18,0]});
  if(!g.lod){m.bevelBox('Body','Pupil',V.add(p,[x*-.004,0,rz*.085]),[rx*.05,ry*.2*eye,.012],w,{bevel:.4});m.bevelBox('Body','Skin',V.add(p,[0,ry*.2*eye,rz*.03]),[rx*.5,ry*.1,rz*.2],w,{bevel:.35,rotate:[0,x*18,-x*brow]})}
  if(tusks)m.tube('Body','Tooth',[x*rx*.42,cy-ry*.44,rz*.82],[x*rx*.5,cy-ry*.44+tusks,rz*.9],rx*.09,.004,jw,{sides:5})}
 g.chain('Body','Skin',[[0,cy-ry*.02,rz*.88],[0,cy-ry*.12,rz+nose*.6],[0,cy-ry*.12-nose*noseDrop,rz+nose]],[rx*.2,rx*.16,rx*.06],w,6);
 if(!g.lod)for(const x of [-.18,.18])m.tube('Body','Tooth',[x*rx,cy-ry*.42,rz*.9],[x*rx,cy-ry*.3,rz*.92],rx*.05,.003,jw,{sides:4});
 return {cy,ry}}
// Weapons, built from the right fist along +Z. They double as standalone props.
export const WEAPONS={
 dagger(g,w,G){g.m.tube('Weapon','Leather',V.add(G,[0,0,-.05]),V.add(G,[0,0,.05]),.014,.014,w,{sides:6});g.m.bevelBox('Weapon','Iron',V.add(G,[0,0,.06]),[.07,.02,.018],w,{bevel:.3});
  const b=(z,h)=>[[G[0]-h,G[1],G[2]+z],[G[0],G[1]+.006,G[2]+z],[G[0]+h,G[1],G[2]+z],[G[0],G[1]-.006,G[2]+z]],b0=b(.07,.022),b1=b(.24,.014),tip=[G[0],G[1],G[2]+.3];g.m.hull('Weapon','Iron',[b0,...b0.map((p,i)=>[p,b0[(i+1)%4],b1[(i+1)%4],b1[i]]),...b1.map((p,i)=>[p,b1[(i+1)%4],tip])],w)},
 club(g,w,G,s=1){g.chain('Weapon','Wood',[V.add(G,[0,0,-.1*s]),V.add(G,[0,0,.25*s]),V.add(G,[0,0,.55*s]),V.add(G,[0,0,.72*s])],[.022*s,.03*s,.075*s,.05*s],w,7);
  if(!g.lod)for(let i=0;i<6;i++){const a=i/6*TAU,z=.5*s+.06*s*(i%2);g.m.tube('Weapon','Iron',V.add(G,[Math.cos(a)*.06*s,Math.sin(a)*.06*s,z]),V.add(G,[Math.cos(a)*.12*s,Math.sin(a)*.12*s,z]),.016*s,.003,w,{sides:4})}},
 cleaver(g,w,G,s=1){g.m.tube('Weapon','Wood',V.add(G,[0,0,-.12*s]),V.add(G,[0,0,.2*s]),.024*s,.022*s,w,{sides:6});
  const pts=[[0,.2],[.0,.78],[.1,.84],[.24,.74],[.26,.34],[.12,.24]].map(([y,z])=>[G[0],G[1]-y*s,G[2]+z*s]),A=pts.map(p=>[p[0]+.012*s,p[1],p[2]]),B=pts.map(p=>[p[0]-.012*s,p[1],p[2]]);
  for(let i=1;i<pts.length-1;i++){g.m.tri('Weapon','Iron',A[0],A[i],A[i+1],w);g.m.tri('Weapon','Iron',B[0],B[i+1],B[i],w)}for(let i=0;i<pts.length;i++){const j=(i+1)%pts.length;g.m.tri('Weapon','Iron',A[i],B[i],B[j],w);g.m.tri('Weapon','Iron',A[i],B[j],A[j],w)}},
 staff(g,w,G,s=1){g.chain('Weapon','Wood',[V.add(G,[0,0,-.5*s]),V.add(G,[0,0,.2*s]),V.add(G,[.01,.01,.62*s]),V.add(G,[0,.03,.74*s])],[.016,.02,.022,.03],w,6);
  g.m.ellipsoid('Weapon','Skull',V.add(G,[0,.03,.82*s]),[.055,.05,.06],w,{segments:g.n(8),rings:g.n(5)});g.m.ellipsoid('Weapon','Glow',V.add(G,[0,.062,.83*s]),[.03,.012,.03],w,{segments:6,rings:3});
  if(!g.lod)for(const [dx,l] of [[.05,.16],[-.05,.13],[0,.2]])g.chain('Weapon','Feather',[V.add(G,[dx,-.02,.7*s]),V.add(G,[dx*1.6,-.02-l,.7*s-.03])],[.014,.004],w,4)},
 bow(g,w,G){const pts=[];for(let i=0;i<=8;i++){const u=i/8*2-1;pts.push(V.add(G,[-.02-.12*(1-u*u),0,u*.36]))}g.chain('Weapon','Wood',pts,pts.map((_,i)=>.008+.01*Math.sin(i/8*PI)),w,5);
  g.m.tube('Weapon','String',V.add(G,[-.02,0,-.36]),V.add(G,[-.02,0,.36]),.003,.003,w,{sides:4})},
 bomb(g,w,G){g.m.ellipsoid('Weapon','Iron',V.add(G,[0,-.04,.02]),[.09,.09,.09],w,{segments:g.n(10),rings:g.n(6)});g.m.tube('Weapon','Iron',V.add(G,[0,.04,.02]),V.add(G,[0,.07,.02]),.03,.03,w,{sides:6});
  g.chain('Weapon','String',[V.add(G,[0,.07,.02]),V.add(G,[.02,.11,.03]),V.add(G,[.01,.14,.05])],[.006,.006,.004],w,4);g.m.ellipsoid('Weapon','Glow',V.add(G,[.01,.15,.05]),[.02,.025,.02],w,{segments:6,rings:4})},
};
const loincloth=(g,material='Cloth')=>{const {sk}=g,r=sk.P.hipR0;g.skirt(sk.hipY+.05,sk.hipY-.2*sk.P.legs-.05,r,r*1.05,'Cloth',material,{arc:[HALF-.75,HALF+.75],jag:.02,depth:sk.P.hipD0});g.skirt(sk.hipY+.05,sk.hipY-.16*sk.P.legs-.05,r,r*1.05,'Cloth',material,{arc:[-HALF-.75,-HALF+.75],jag:.02,depth:sk.P.hipD0});
 g.shell('torso',sk.hipY+.01,sk.hipY+.07,.012,'Cloth','Leather')};

export const GOBLINS=[
 {id:'goblin-scout',name:'Gobelin éclaireur',tier:'common',role:'melee',P:{legs:.4,torso:.3,neck:.04,head:.27,shoulder:.14,arm:.4,hand:.085,hipW:.065,foot:.16,chestD:.09,hipR0:.13,hipD0:.75},
  silhouette:'petit, grosse tête, oreilles immenses, bras longs, dague',stance:{lean:16,nod:-14,knee:22,leg:12,foot:-10,dy:-.03,armDown:-8,elbow:18},weapon:'dagger',hold:'up',
  body:{hip:.105,hipD:.075,belly:.1,bellyD:.085,backD:.08,chest:.115,chestD:.085,neck:.045,arm:[.04,.036,.03,.03,.024],leg:[.05,.048,.036,.034,.026]},head:{rx:.125,rz:.13,ear:.24,earUp:.25,nose:.07,eye:1.15,brow:12},
  materials:{Skin:hide('#6fa04a'),Cloth:cloth('#7a5a3a'),Leather:{color:'#4a3222',roughness:.8},Iron:metal('#8d9298'),...COMMON},
  dress(g){loincloth(g);const {sk}=g;g.shell('torso',sk.hipY+sk.P.torso*.35,sk.shY-.02,.012,'Cloth','Cloth',{arc:[HALF-2.2,HALF+2.2]});
   g.chain('Cloth','Leather',[[.12,sk.shY-.02,.07],[0,sk.hipY+sk.P.torso*.5,.1],[-.1,sk.hipY+.06,.07]],[.012,.012,.012],g.W({Spine1:1}),4)}},
 {id:'goblin-brute',name:'Gobelin brute',tier:'evolved',role:'melee',P:{legs:.5,torso:.62,neck:.03,head:.3,shoulder:.36,arm:.74,hand:.17,hipW:.15,foot:.28,chestD:.24,hipR0:.27,hipD0:.8},
  silhouette:'massif et voûté, épaules énormes, bras jusqu\'aux genoux, petite tête à défenses, massue cloutée',stance:{lean:22,nod:-20,knee:16,leg:9,foot:-7,dy:-.03,armDown:-10,elbow:16,shrug:8},weapon:'club',hold:'up',
  body:{hip:.22,hipD:.17,belly:.28,bellyD:.24,backD:.22,chest:.33,chestD:.24,neck:.1,arm:[.12,.115,.085,.095,.07],leg:[.13,.115,.085,.08,.06]},head:{rx:.14,rz:.15,ear:.13,earUp:.5,nose:.06,noseDrop:.2,tusks:.07,eye:.8,brow:18,chin:1.25},
  materials:{Skin:hide('#5a8a3a'),Cloth:cloth('#5a4630'),Leather:{color:'#3f2c1e',roughness:.8},Iron:metal('#7a7f85'),Wood:wood(),Bone:{color:'#e8dfc8',roughness:.5,texture:'bone'},...COMMON},
  dress(g){loincloth(g);const {sk}=g;
   // One shoulder plate with spikes, a belt of bones.
   g.m.ellipsoid('Armor','Iron',[.38,sk.shY+.04,0],[.17,.1,.16],g.W({LeftShoulder:.3,LeftArm:.7}),{segments:g.n(10),rings:g.n(5)});if(!g.lod)for(const [x,z] of [[.36,.08],[.44,0],[.36,-.08]])g.m.tube('Armor','Iron',[x,sk.shY+.11,z],[x+.04,sk.shY+.24,z],.03,.004,g.W({LeftArm:1}),{sides:4});
   g.chain('Armor','Leather',[[.3,sk.shY-.02,.2],[0,sk.hipY+sk.P.torso*.55,.26],[-.28,sk.hipY+.12,.2]],[.03,.03,.03],g.W({Spine1:1}),5);
   if(!g.lod)for(const x of [-.14,0,.14])g.bone('Armor','Bone',[x,sk.hipY+.02,.19],[x,sk.hipY-.12,.2],.014,g.W({Hips:1}),{knob:1.5})}},
 {id:'goblin-shaman',name:'Gobelin chaman',tier:'rare',role:'caster',P:{legs:.48,torso:.4,neck:.07,head:.25,shoulder:.15,arm:.5,hand:.09,hipW:.07,foot:.17,chestD:.09,hipR0:.14,hipD0:.8},
  silhouette:'grand et maigre, voûté, masque de bois à plumes, long nez, bâton à crâne',stance:{lean:20,nod:-16,knee:10,leg:5,foot:-5,dy:-.012,elbow:22},weapon:'staff',hold:'up',
  body:{hip:.11,hipD:.08,belly:.095,bellyD:.075,backD:.09,chest:.12,chestD:.08,neck:.04,arm:[.04,.034,.028,.027,.022],leg:[.05,.044,.034,.03,.024]},head:{rx:.11,rz:.12,ear:.2,earUp:.1,nose:.13,noseDrop:.7,eye:.9,brow:4},
  materials:{Skin:hide('#7aa85a'),Cloth:cloth('#5a3a6a'),Leather:{color:'#4a3222',roughness:.8},Wood:wood('#7a5a36'),Feather:{color:'#c0453a',roughness:.8},Skull:{color:'#e8dfc8',roughness:.5,texture:'bone'},Glow:{color:'#7af0c8',emissive:'#7af0c8',glow:2.2},Paint:{color:'#f0e6d0',roughness:.7},...COMMON},
  dress(g){const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5;g.skirt(sk.hipY+.06,sk.ankle+.08,.14,.2,'Cloth','Cloth',{jag:.03,depth:.85});g.shell('torso',sk.hipY+.02,sk.shY+.02,.014,'Cloth','Cloth');g.shell('torso',sk.hipY+.02,sk.hipY+.08,.022,'Cloth','Leather');
   // Wooden mask over the brow, crowned with feathers; bead necklace.
   m.bevelBox('Hat','Wood',[0,cy+.07,.105],[.2,.11,.03],w,{bevel:.25,rotate:[-12,0,0]});m.bevelBox('Hat','Paint',[0,cy+.085,.123],[.03,.07,.01],w,{bevel:.3,rotate:[-12,0,0]});
   for(let i=0;i<5;i++){const a=(i-2)*.38;g.chain('Hat','Feather',[[Math.sin(a)*.08,cy+.11,.09],[Math.sin(a)*.2,cy+.13+Math.cos(a)*.2,.04]],[.02,.005],w,4)}
   if(!g.lod)for(let i=0;i<7;i++){const a=(i-3)*.3;m.ellipsoid('Cloth','Skull',[Math.sin(a)*.1,sk.shY-.03-Math.cos(a)*.03,.075+Math.cos(a)*.02],[.014,.014,.014],g.W({Spine2:1}),{segments:5,rings:3})}}},
 {id:'goblin-archer',name:'Gobelin archer',tier:'common',role:'ranged',P:{legs:.5,torso:.34,neck:.05,head:.25,shoulder:.15,arm:.46,hand:.085,hipW:.068,foot:.17,chestD:.09,hipR0:.13,hipD0:.78},
  silhouette:'sec et haut sur jambes, capuche pointue, arc, carquois dans le dos',stance:{lean:10,nod:-8,knee:14,leg:8,foot:-6,dy:-.016,elbow:12},leftHand:'bow',clips:[['Shoot']],
  body:{hip:.1,hipD:.075,belly:.095,bellyD:.075,backD:.08,chest:.115,chestD:.08,neck:.042,arm:[.04,.035,.028,.028,.022],leg:[.052,.046,.034,.03,.024]},head:{rx:.115,rz:.12,ear:.2,earUp:.45,nose:.09,noseDrop:.4,eye:1,brow:8},
  materials:{Skin:hide('#6a9a52'),Cloth:cloth('#3f5a34'),Leather:{color:'#5a3a22',roughness:.8},Wood:wood('#8a6236'),String:{color:'#e8dfc8',roughness:.6},Feather:{color:'#d8c8a0',roughness:.8},...COMMON},
  dress(g){loincloth(g,'Leather');const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5,back=g.W({Spine2:.7,Spine1:.3});g.shell('torso',sk.hipY+sk.P.torso*.2,sk.shY+.01,.012,'Cloth','Cloth');
   // Pointed hood, open on the face, tip falling back.
   m.ellipsoid('Hat','Cloth',[0,cy+.02,-.02],[.135,.14,.14],w,{segments:g.n(12),rings:g.n(7)});g.chain('Hat','Cloth',[[0,cy+.12,-.06],[0,cy+.2,-.14],[0,cy+.16,-.24]],[.08,.045,.008],w,6);g.shell('torso',sk.shY-.03,sk.shY+.05,.02,'Hat','Cloth');
   m.tube('Pack','Leather',[.06,sk.hipY+.1,-.13],[-.1,sk.shY+.1,-.13],.045,.05,back,{sides:g.n(7)});if(!g.lod)for(const [dx,dz] of [[0,0],[.02,.02],[-.02,.015]]){m.tube('Pack','Wood',[-.1+dx,sk.shY+.1,-.13+dz],[-.13+dx,sk.shY+.24,-.13+dz],.006,.006,back,{sides:4});m.tube('Pack','Feather',[-.13+dx,sk.shY+.2,-.13+dz],[-.14+dx,sk.shY+.27,-.13+dz],.016,.006,back,{sides:4})}
   WEAPONS.bow(g,g.W({LeftHand:1}),g.grip('Left'))}},
 {id:'goblin-bomber',name:'Gobelin artificier',tier:'rare',role:'ranged',P:{legs:.3,torso:.4,neck:.02,head:.27,shoulder:.2,arm:.36,hand:.09,hipW:.1,foot:.17,chestD:.2,hipR0:.24,hipD0:.9},
  silhouette:'court et rond, gros ventre, lunettes, tonnelet de poudre dans le dos, bombe à la main',stance:{lean:6,nod:-6,knee:10,leg:6,foot:-4,dy:-.008,armDown:-14,elbow:14},weapon:'bomb',clips:[['Throw']],
  body:{hip:.2,hipD:.17,belly:.26,bellyD:.27,backD:.17,chest:.2,chestD:.17,neck:.06,arm:[.055,.05,.04,.04,.03],leg:[.085,.075,.055,.05,.036]},head:{rx:.13,rz:.135,ear:.18,earUp:.2,nose:.06,noseDrop:.3,eye:.9,brow:0,chin:1.15},
  materials:{Skin:hide('#7aa04a'),Cloth:cloth('#8a4a2a'),Leather:{color:'#4a3222',roughness:.8},Iron:metal('#3f4246',{roughness:.5}),Brass:metal('#c9a23a'),Lens:{color:'#7ad8f0',alpha:.7,roughness:.1,emissive:'#3a8aa0',glow:.6},Wood:wood(),String:{color:'#c8b890',roughness:.7},Glow:{color:'#ffb347',emissive:'#ffb347',glow:2.4},...COMMON},
  dress(g){loincloth(g);const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5,back=g.W({Spine2:.6,Spine1:.4});g.shell('torso',sk.hipY+sk.P.torso*.45,sk.shY,.014,'Cloth','Cloth',{arc:[HALF+.5,HALF+TAU-.5]});
   // Goggles pushed on the eyes, strap around the head.
   for(const x of [1,-1]){m.tube('Hat','Brass',[x*.058,cy+.03,.11],[x*.062,cy+.03,.15],.045,.045,w,{sides:g.n(8)});m.ellipsoid('Hat','Lens',[x*.062,cy+.03,.152],[.036,.036,.01],w,{segments:g.n(8),rings:3})}
   m.tube('Hat','Leather',[0,cy+.02,-.01],[0,cy+.05,-.01],.137,.137,w,{sides:g.n(12)});
   // Powder keg on the back, bandolier of small bombs.
   m.tube('Pack','Wood',[0,sk.hipY+.08,-.26],[0,sk.shY+.02,-.26],.11,.11,back,{sides:g.n(10)});for(const y of [.14,.3])m.tube('Pack','Iron',[0,sk.hipY+y-.012,-.26],[0,sk.hipY+y+.012,-.26],.116,.116,back,{sides:g.n(10)});
   for(const x of [1,-1])g.chain('Pack','Leather',[[x*.12,sk.shY-.02,.1],[x*.16,sk.shY+.02,-.04],[x*.1,sk.hipY+.2,-.18]],[.014,.014,.014],back,4);
   if(!g.lod)for(const [x,y] of [[-.16,.3],[-.04,.2],[.1,.12]])m.ellipsoid('Pack','Iron',[x,sk.hipY+y,.26-Math.abs(x)*.3],[.04,.04,.04],g.W({Spine:1}),{segments:6,rings:4})}},
 {id:'goblin-chief',name:'Chef gobelin',tier:'legendary',role:'mini-boss',P:{legs:.62,torso:.7,neck:.04,head:.34,shoulder:.38,arm:.72,hand:.17,hipW:.17,foot:.3,chestD:.26,hipR0:.32,hipD0:.85},
  silhouette:'grand et ventru, couronne d\'os, cape de fourrure, épaulières à crânes, hachoir géant',stance:{lean:12,nod:-10,knee:12,leg:7,foot:-5,dy:-.022,armDown:-12,elbow:14,shrug:4},weapon:'cleaver',hold:'up',clips:[['Taunt']],
  body:{hip:.27,hipD:.2,belly:.34,bellyD:.32,backD:.22,chest:.34,chestD:.25,neck:.11,arm:[.115,.105,.08,.09,.065],leg:[.14,.125,.09,.085,.062]},head:{rx:.16,rz:.17,ear:.2,earUp:.35,nose:.09,noseDrop:.35,tusks:.09,eye:.85,brow:16,chin:1.2},
  materials:{Skin:hide('#4f7f3a'),Cloth:cloth('#6a2a2a'),Leather:{color:'#3f2c1e',roughness:.8},Iron:metal('#8a8f95'),Wood:wood(),Bone:{color:'#e8dfc8',roughness:.5,texture:'bone'},Fur:{color:'#5a4a3a',roughness:.95,texture:'hide'},Gold:metal('#d9a72e',{roughness:.3}),...COMMON},
  dress(g){loincloth(g);const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5,back=g.W({Spine2:.6,Spine1:.4});
   // Crown of bones, fur cape, skull pauldrons, wide belt with a gold buckle.
   for(let i=0;i<7;i++){const a=i/7*TAU,p=[Math.sin(a)*.14,cy+.12,Math.cos(a)*.14-.01];g.bone('Hat','Bone',p,V.add(p,[Math.sin(a)*.05,.16+.04*(i%2),Math.cos(a)*.05]),.014,w,{knob:1.4})}m.tube('Hat','Leather',[0,cy+.1,-.01],[0,cy+.14,-.01],.158,.155,w,{sides:g.n(12)});
   g.skirt(sk.shY+.04,sk.hipY-.3,.4,.5,'Cloth','Fur',{arc:[-HALF-1.3,-HALF+1.3],jag:.05,depth:.75,weights:s=>g.W({Spine2:1-.6*s,Spine:.3*s,Hips:.3*s})});
   for(const x of [1,-1]){m.ellipsoid('Armor','Bone',[x*.4,sk.shY+.07,0],[.13,.12,.14],g.W({[x>0?'LeftShoulder':'RightShoulder']:.3,[x>0?'LeftArm':'RightArm']:.7}),{segments:g.n(10),rings:g.n(6)});
    if(!g.lod)for(const e of [1,-1])m.ellipsoid('Armor','Mouth',[x*.4+e*.05,sk.shY+.08,.12],[.03,.035,.02],g.W({[x>0?'LeftArm':'RightArm']:1}),{segments:6,rings:4})}
   g.shell('torso',sk.hipY+.02,sk.hipY+.13,.03,'Armor','Leather');m.bevelBox('Armor','Gold',[0,sk.hipY+.075,.36],[.13,.11,.03],g.W({Hips:1}),{bevel:.25});void back}},
];
// Skin palettes: the same goblin from another tribe (a colour, not a species).
for(const spec of GOBLINS)spec.palettes=TRIBES(spec.materials.Skin.color);
const BASE=[['Idle'],['Walk'],['Run'],['Jump'],['Attack'],['Hit'],['Death'],['Taunt'],['Sneak']];
export const goblinClipList=spec=>[...BASE,...(spec.clips||[]).filter(([n])=>!BASE.some(([b])=>b===n))];
export function buildGoblin(spec,options){const g=new Biped({...spec,extras:extras(spec.head)},options);g.flesh(spec.body);g.extremities();head(g,spec.head);spec.dress(g);
 if(spec.weapon)WEAPONS[spec.weapon](g,g.heldWeight(),g.grip('Right'),spec.P.legs/.42*.75);return g}
export const sampleGoblinClips=g=>sampleBipedClips(g,goblinClipList(g.spec));
