// WarLike Originals · Slime Adventure: the goblins. Six bodies (not six colours): small scout, wiry archer,
// lean shaman, round bomber, hulking brute, and the chief, a boss twice the scout's height.
// Each has its own face (eyes, lids, brow, nose, teeth, ears, hair, scars, paint) and layered clothing.
// Humanoid rig (Mixamo names) with Jaw, EarL, EarR, LidL, LidR, a weapon on Prop_Weapon and sockets.
// Equipment is on its own mesh nodes (Weapon, Shield, Hat, Pack, Cloth, Armor) so a game can hide a piece
// or hang another on a socket.
import {Biped,sampleBipedClips,V,PI,TAU,HALF} from './biped.mjs';
const hide=(color,o={})=>({color,roughness:.72,texture:'hide',...o}),cloth=(color,o={})=>({color,roughness:.9,texture:'cloth',...o}),leather=(color='#5a3c26',o={})=>({color,roughness:.78,texture:'leather',...o});
const iron=(color='#8d9298',o={})=>({color,metallic:.85,roughness:.42,texture:'iron',...o}),rust=(color='#8a6a52',o={})=>({color,metallic:.6,roughness:.68,texture:'rust',...o}),wood=(color='#6b4a2a')=>({color,roughness:.85,texture:'wood'}),gold=(color='#d9a72e')=>({color,metallic:.92,roughness:.3,texture:'gold'});
const boneM=(color='#e8dfc8')=>({color,roughness:.5,texture:'bone'}),fur=(color='#6a563e')=>({color,roughness:.95,texture:'fur'});
const COMMON={Eye:{color:'#f2c93a',emissive:'#f2c93a',glow:.7,roughness:.25},Pupil:{color:'#15110b',roughness:.3},Mouth:{color:'#4a1620',roughness:.6},Tooth:boneM('#efe6cf'),Claw:{color:'#2e2a22',roughness:.5},Hair:{color:'#1e1a1c',roughness:.8}};
// Skins shared by every goblin: one species, several tribes.
const TRIBES=skin=>({'peau · forêt':{Skin:skin},'peau · marais':{Skin:'#5f8f7a'},'peau · caverne':{Skin:'#8a8f9a'},'peau · cendre':{Skin:'#a0694a'},'peau · lune':{Skin:'#b9b4d0'}});
// Clan colours dye the cloth; forge colours change the metal. A palette only touches its own materials,
// so a skin, a clan and a forge combine.
const DYED=['Cloth','Bandana','Hood','Banner','Lining'],FORGED=['Iron','Rust'];
const CLANS={'clan · rouge':'#a8322a','clan · bleu':'#2f5f9a','clan · vert':'#3f6a34','clan · noir':'#2c2a30','clan · ocre':'#c08a2e'},FORGES={'forge · fer':'#8d9298','forge · bronze':'#b0803a','forge · fer noir':'#3c3e46','forge · rouille':'#8a5a3a'};
const palettesOf=spec=>{const has=list=>list.filter(k=>spec.materials[k]),out={...TRIBES(spec.materials.Skin.color)};
 if(has(DYED).length)for(const [n,c] of Object.entries(CLANS))out[n]=Object.fromEntries(has(DYED).map(k=>[k,c]));
 if(has(FORGED).length)for(const [n,c] of Object.entries(FORGES))out[n]=Object.fromEntries(has(FORGED).map(k=>[k,c]));return out};
const extras=o=>P=>{const headY=P.legs+P.torso+P.neck,ry=P.head*.5,cy=headY+ry,ex=o.rx*(o.eye?.spacing??.46);
 return [['Jaw','Head',[0,headY+ry*.55,-o.rz*.1]],['EarL','Head',[o.rx*.86,cy+ry*.05,-o.rz*.08]],['EarR','Head',[-o.rx*.86,cy+ry*.05,-o.rz*.08]],['LidL','Head',[ex,cy+ry*.06,o.rz*.8]],['LidR','Head',[-ex,cy+ry*.06,o.rz*.8]],['BrowL','Head',[ex,cy+ry*.4,o.rz*.85]],['BrowR','Head',[-ex,cy+ry*.4,o.rz*.85]]]};

// ---------------------------------------------------------------- Face
// eye: size, spacing, slant (degrees, + = angry), squint (0..1), patch ('L' or 'R'). nose: kind (hook, bulb,
// point), len. ear: len, up, ring, notch. teeth: grin, fangs, snag. hair: mohawk, topknot, tufts.
function head(g,h){const {sk,m}=g,{rx,rz}=h,ry=sk.P.head*.5,cy=sk.headY+ry,w=g.W({Head:1}),jw={Jaw:1},eye={size:1,spacing:.46,slant:8,squint:0,...h.eye},ear={len:.2,up:.3,...h.ear},nose={kind:'point',len:.08,...h.nose},S=g.n(14),R=g.n(8);
 m.ellipsoid('Body','Skin',[0,cy,.01],[rx,ry,rz],w,{segments:S,rings:R});
 // Brow ridge, cheekbones, muzzle: the planes that give a face.
 m.bevelBox('Body','Skin',[0,cy+ry*.24,rz*.7],[rx*1.55,ry*.22*(h.brow?.thick||1),rz*.4],w,{bevel:.4,rotate:[-10,0,0]});
 for(const x of [1,-1])m.ellipsoid('Body','Skin',[x*rx*.56,cy-ry*.2,rz*.6],[rx*.34*(h.cheeks||1),ry*.26,rz*.32],w,{segments:g.n(8),rings:g.n(5)});
 m.ellipsoid('Body','Skin',[0,cy-ry*.3,rz*.66],[rx*.62,ry*.28,rz*.42],w,{segments:g.n(10),rings:g.n(5)});
 const chin=h.jaw?.chin||1,under=(h.jaw?.under||0)*rz;
 m.ellipsoid('Body','Skin',[0,cy-ry*.58,rz*.26+under],[rx*.74*chin,ry*.34,rz*.8],jw,{segments:g.n(10),rings:g.n(5)});
 m.bevelBox('Body','Mouth',[0,cy-ry*.44,rz*.5+under*.5],[rx*1.02,ry*.1,rz*.66],w,{bevel:.3});
 // Teeth: a row of small teeth, two fangs, or a few snaggled ones; tusks rise from the jaw.
 if(!g.lod){const tz=rz*1.02+under*.3,ty=cy-ry*.42;
  if(h.teeth==='fangs')for(const x of [1,-1])m.tube('Body','Tooth',[x*rx*.22,ty+ry*.02,tz],[x*rx*.2,ty-ry*.22,tz+.004],rx*.07,.003,w,{sides:4});
  else if(h.teeth==='snag')for(const [x,l] of [[-.3,.14],[.05,.2],[.34,.1]])m.tube('Body','Tooth',[x*rx,ty+ry*.02,tz-Math.abs(x)*rz*.2],[x*rx*1.05,ty-ry*l,tz-Math.abs(x)*rz*.2],rx*.06,.003,w,{sides:4});
  else for(let i=-3;i<=3;i++)m.bevelBox('Body','Tooth',[i*rx*.13,ty,tz-Math.abs(i)*rz*.06],[rx*.1,ry*.1,.012],w,{bevel:.3})}
 if(h.tusks)for(const x of [1,-1])m.tube('Body','Tooth',[x*rx*.46,cy-ry*.5,rz*.84+under],[x*rx*.56,cy-ry*.5+h.tusks,rz*.94+under],rx*.1,.004,jw,{sides:5});
 for(const x of [1,-1]){const side=x>0?'L':'R',e=[x*rx*eye.spacing,cy+ry*.06,rz*.8],yaw=x*16,lid={['Lid'+side]:1};
  if(eye.patch===side){m.ellipsoid('Hat','Leather',V.add(e,[0,0,rz*.06]),[rx*.27,ry*.24,rz*.08],w,{segments:g.n(8),rings:g.n(4),rotate:[0,yaw,0]});continue}
  m.ellipsoid('Body','Eye',e,[rx*.23*eye.size,ry*.2*eye.size,rz*.13],w,{segments:g.n(10),rings:g.n(6),rotate:[0,yaw,0]});
  m.bevelBox('Body','Pupil',V.add(e,[x*-.003,0,rz*.115]),[rx*.055,ry*.27*eye.size,.012],w,{bevel:.45,rotate:[0,yaw,0]});
  // Upper lid (it blinks), heavier when the goblin squints; lower lid; brow.
  m.ellipsoid('Body','Skin',V.add(e,[0,ry*(.3-.12*eye.squint)*eye.size,rz*.015]),[rx*.28*eye.size,ry*.2*eye.size,rz*.16],lid,{segments:g.n(8),rings:g.n(4),rotate:[0,yaw,-x*eye.slant]});
  if(!g.lod)m.ellipsoid('Body','Skin',V.add(e,[0,-ry*.2*eye.size,rz*.01]),[rx*.24*eye.size,ry*.07,rz*.13],w,{segments:6,rings:3,rotate:[0,yaw,0]});
  m.bevelBox('Body','Hair',V.add(e,[0,ry*.34*eye.size,rz*.07]),[rx*.56,ry*.1*(h.brow?.thick||1),rz*.2],{['Brow'+side]:1},{bevel:.4,rotate:[0,yaw,-x*(h.brow?.angle??eye.slant*1.4)]})}
 if(eye.patch){const y=cy+ry*.1;m.tube('Hat','Leather',[0,y-.008,.005],[0,y+.008,.005],rx*1.03,rx*1.03,w,{sides:g.n(12),squash:rz/rx})}
 // Nose.
 const nb=[0,cy-ry*.06,rz*.92];
 if(nose.kind==='bulb'){m.ellipsoid('Body','Skin',V.add(nb,[0,-ry*.12,nose.len*.5]),[rx*.26,ry*.24,nose.len*.7],w,{segments:g.n(8),rings:g.n(5)});if(!g.lod)for(const x of [1,-1])m.ellipsoid('Body','Skin',V.add(nb,[x*rx*.2,-ry*.2,nose.len*.3]),[rx*.13,ry*.12,rx*.14],w,{segments:6,rings:3})}
 else if(nose.kind==='hook')g.chain('Body','Skin',[nb,V.add(nb,[0,-ry*.02,nose.len*.7]),V.add(nb,[0,-ry*.3,nose.len]),V.add(nb,[0,-ry*.52,nose.len*.78])],[rx*.2,rx*.2,rx*.15,rx*.05],w,6);
 else g.chain('Body','Skin',[nb,V.add(nb,[0,-ry*.1,nose.len*.6]),V.add(nb,[0,-ry*.16,nose.len])],[rx*.2,rx*.15,rx*.04],w,6);
 if(h.wart&&!g.lod)for(const [x,y,z] of [[.1,-.16,.9+nose.len/rz*.4],[-.6,-.3,.72]])m.ellipsoid('Body','Skin',[x*rx,cy+y*ry,z*rz],[rx*.06,rx*.06,rx*.05],w,{segments:5,rings:3});
 // Ears: long flat blades on their own bones, with a notch or a ring.
 for(const x of [1,-1]){const wt={[x>0?'EarL':'EarR']:1},top=[x*rx*.84,cy+ry*.24,-rz*.1],bot=[x*rx*.9,cy-ry*.16,-rz*.04],tip=[x*(rx+ear.len),cy+ry*.1+ear.len*ear.up,-ear.len*.28],mid=[x*(rx+ear.len*.5),cy+ry*.4+ear.len*ear.up*.55,-ear.len*.1],low=[x*(rx+ear.len*.55),cy-ry*.05+ear.len*ear.up*.3,-ear.len*.14];
  const pts=ear.notch===(x>0?'L':'R')?[top,mid,V.lerp(mid,tip,.45),V.lerp(V.lerp(mid,tip,.5),low,.5),V.lerp(mid,tip,.62),tip,low,bot]:[top,mid,tip,low,bot];
  for(let i=1;i<pts.length-1;i++)g.plate('Body','Skin',x>0?[pts[0],pts[i],pts[i+1]]:[pts[0],pts[i+1],pts[i]],rx*.11,wt);
  g.chain('Body','Skin',[V.lerp(top,bot,.5),V.lerp(V.lerp(top,bot,.5),tip,.5),tip],[rx*.16,rx*.1,.004],wt,5);
  if(ear.ring===(x>0?'L':'R')||ear.ring==='both'){const c=V.add(low,[0,-rx*.12,0]);for(let i=0;i<7;i++){const a=i/7*TAU,b=(i+1)/7*TAU,r=rx*.13;m.tube('Body','Ring',[c[0],c[1]+Math.sin(a)*r,c[2]+Math.cos(a)*r],[c[0],c[1]+Math.sin(b)*r,c[2]+Math.cos(b)*r],rx*.03,rx*.03,wt,{sides:4,capStart:false,capEnd:false})}}}
 // Hair, scars, war paint.
 if(h.hair==='mohawk')for(let i=0;i<(g.lod?3:6);i++){const a=-.5+i*.34,p=[0,cy+ry*Math.cos(a)*.96,rz*Math.sin(-a)*.9+.01];m.tube('Body','Hair',p,V.add(p,[0,ry*(.5+.12*(i%2))*Math.cos(a*.6),-ry*.25*Math.sin(-a)-ry*.1]),rx*.16,.004,w,{sides:4})}
 if(h.hair==='topknot'){m.ellipsoid('Body','Hair',[0,cy+ry*1.08,-rz*.2],[rx*.24,ry*.2,rx*.24],w,{segments:g.n(8),rings:g.n(4)});g.chain('Body','Hair',[[0,cy+ry*1.2,-rz*.2],[0,cy+ry*1.6,-rz*.35],[0,cy+ry*1.5,-rz*.75]],[rx*.16,rx*.14,.006],w,5);m.tube('Hat','Ring',[0,cy+ry*.98,-rz*.2],[0,cy+ry*1.05,-rz*.2],rx*.2,rx*.2,w,{sides:g.n(8)})}
 if(h.hair==='tufts'&&!g.lod)for(const [x,z,l] of [[.5,-.5,.3],[-.5,-.55,.26],[0,-.8,.34],[.25,-.2,.2],[-.3,-.25,.22]])m.tube('Body','Hair',[x*rx,cy+ry*.8,z*rz],[x*rx*1.5,cy+ry*(.9+l),z*rz*1.4],rx*.1,.004,w,{sides:4});
 if(h.scar&&!g.lod){const x=h.scar==='L'?1:-1;m.bevelBox('Body','Mouth',[x*rx*.5,cy-ry*.02,rz*.9],[rx*.05,ry*.9,.012],w,{bevel:.4,rotate:[0,x*16,x*16]})}
 if(h.paint==='stripes'&&!g.lod)for(const x of [1,-1])for(const dy of [0,.14])m.bevelBox('Body','Paint',[x*rx*.72,cy-ry*(.22+dy),rz*.66],[rx*.3,ry*.06,.012],w,{bevel:.4,rotate:[0,x*46,x*14]});
 if(h.paint==='brow')m.bevelBox('Body','Paint',[0,cy+ry*.56,rz*.72],[rx*1.2,ry*.12,.012],w,{bevel:.4,rotate:[-32,0,0]});
 return {cy,ry}}

// ---------------------------------------------------------------- Clothing and armour
const armT=(g,t)=>g.sk.P.shoulder+g.sk.ua+(g.sk.P.arm-g.sk.ua)*t,legT=(g,t)=>g.sk.ankle+(g.sk.knee-g.sk.ankle)*t;
const bracer=(g,s,material,{t0=.2,t1=.82,grow=.012,spikes=0,band=null,garment='Armor'}={})=>{g.shell('arm'+s,armT(g,t0),armT(g,t1),grow,garment,material);const x=s==='Left'?1:-1,w=g.W({[s+'ForeArm']:1});
 if(band)for(const t of [t0+.06,t1-.06])g.shell('arm'+s,armT(g,t)-.012,armT(g,t)+.012,grow+.008,garment,band);
 if(spikes&&!g.lod)for(let i=0;i<spikes;i++){const t=t0+(t1-t0)*(i+.5)/spikes,p=[x*armT(g,t),g.sk.shY+g.spec.body.arm[3]+grow,0];g.m.tube(garment,band||material,p,V.add(p,[0,g.spec.body.arm[3]*1.4,0]),g.spec.body.arm[3]*.4,.004,w,{sides:4})}};
const greave=(g,s,material,{t0=.12,t1=.9,grow=.012,knee=null,garment='Armor'}={})=>{g.shell('leg'+s,legT(g,t0),legT(g,t1),grow,garment,material);if(knee){const x=s==='Left'?1:-1,l=g.spec.body.leg[2];g.m.ellipsoid(garment,knee,[x*g.sk.P.hipW,g.sk.knee,l*.8],[l*.95,l*1.15,l*.7],g.W({[s+'Leg']:.55,[s+'UpLeg']:.45}),{segments:g.n(8),rings:g.n(4)})}};
const wraps=(g,part,ts,material,grow=.008)=>{for(const t of ts)g.shell(part,t-.014,t+.014,grow,'Cloth',material)};
function belt(g,material,{h=.05,grow=.016,buckle=null,pouches=[],pouch='Leather',y=null}={}){const {sk}=g,y0=y??sk.hipY+.03;g.shell('torso',y0,y0+h,grow,'Cloth',material);const pt=th=>g.parts.torso.point(y0+h*.4,th,grow);
 if(buckle)g.m.bevelBox('Cloth',buckle,V.add(pt(HALF),[0,0,.008]),[h*1.5,h*1.3,.02],g.W({Hips:1}),{bevel:.25});
 if(!g.lod)for(const th of pouches){const p=pt(th);g.m.bevelBox('Cloth',pouch,V.add(p,[Math.cos(th)*h*.5,-h*.9,Math.sin(th)*h*.5]),[h*1.5,h*1.9,h*1.1],g.W({Hips:1}),{bevel:.3,rotate:[0,90-th/PI*180,0]})}}
const pauldron=(g,s,material,{r=.1,spikes=0,rim=null,spike=null,up=0}={})=>{const x=s==='Left'?1:-1,{sk,m}=g,c=[x*(sk.P.shoulder+r*.25),sk.shY+r*.35+up,0],w=g.W({[s+'Shoulder']:.3,[s+'Arm']:.7});
 m.ellipsoid('Armor',material,c,[r*1.25,r*.8,r*1.2],w,{segments:g.n(10),rings:g.n(5)});if(rim)m.ellipsoid('Armor',rim,V.add(c,[x*r*.35,-r*.3,0]),[r*1.2,r*.5,r*1.28],w,{segments:g.n(10),rings:g.n(4)});
 if(!g.lod)for(let i=0;i<spikes;i++){const a=(i-(spikes-1)/2)*.8,p=V.add(c,[x*r*.3,r*.6,Math.sin(a)*r*.8]);m.tube('Armor',spike||material,p,V.add(p,[x*r*.5,r*1.3,Math.sin(a)*r*.5]),r*.26,.004,w,{sides:4})}};
const loincloth=(g,material='Cloth',{trim=null,len=.2}={})=>{const {sk}=g,r=sk.P.hipR0,y1=sk.hipY-len*sk.P.legs-.05;for(const [a,k] of [[HALF,1],[-HALF,.8]]){g.skirt(sk.hipY+.05,sk.hipY-(sk.hipY-y1)*k,r,r*1.06,'Cloth',material,{arc:[a-.75,a+.75],jag:.02,depth:sk.P.hipD0});
  if(trim&&!g.lod)g.skirt(sk.hipY-(sk.hipY-y1)*k+.03,sk.hipY-(sk.hipY-y1)*k-.01,r*1.07,r*1.09,'Cloth',trim,{arc:[a-.75,a+.75],depth:sk.P.hipD0})}};
const necklace=(g,material,{n=7,r=.012,y=.03,spread=.3}={})=>{const {sk}=g;if(g.lod)return;for(let i=0;i<n;i++){const a=(i-(n-1)/2)*spread,p=g.parts.torso.point(sk.shY-y-Math.cos(a)*.03,HALF+a,.006);g.m.ellipsoid('Cloth',material,p,[r,r*1.3,r],g.W({Spine2:1}),{segments:5,rings:3})}};
const patch=(g,material,y,th,size=.05)=>{if(g.lod)return;const p=g.parts.torso.point(y,th,.018);g.m.bevelBox('Cloth',material,p,[size,size*.9,.01],g.parts.torso.key(y).weights,{bevel:.2,rotate:[0,90-th/PI*180,8]})};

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

export const GOBLINS=[
 {id:'goblin-scout',name:'Gobelin éclaireur',tier:'common',role:'melee',P:{legs:.4,torso:.3,neck:.04,head:.27,shoulder:.14,arm:.4,hand:.075,hipW:.065,foot:.16,chestD:.09,hipR0:.13,hipD0:.75},lidDrop:.03,
  silhouette:'petit, grosse tête, yeux immenses, oreilles en lames, bandeau rouge, dague',stance:{lean:16,nod:-14,knee:22,leg:12,foot:-10,dy:-.03,armDown:-8,elbow:18},weapon:'dagger',hold:'up',
  body:{hip:.105,hipD:.075,belly:.1,bellyD:.085,backD:.08,chest:.115,chestD:.085,neck:.045,arm:[.042,.038,.03,.032,.024],leg:[.052,.05,.036,.036,.026]},
  head:{rx:.125,rz:.13,ear:{len:.26,up:.22,notch:'R',ring:'L'},nose:{kind:'point',len:.075},eye:{size:1.35,spacing:.46,slant:-4},brow:{angle:-6,thick:.8},teeth:'grin',hair:'tufts',cheeks:1.1},
  materials:{Skin:hide('#7fae4e'),Cloth:cloth('#8a6a44'),Bandana:cloth('#b8382e'),Leather:leather(),Iron:iron(),Tooth:boneM(),Ring:gold(),...COMMON},
  dress(g){const {sk,m}=g,cy=sk.headY+sk.P.head*.5;loincloth(g);g.shell('torso',sk.hipY+sk.P.torso*.32,sk.shY-.02,.012,'Cloth','Leather',{arc:[HALF+.45,HALF+TAU-.45]});patch(g,'Bandana',sk.hipY+sk.P.torso*.55,HALF+1.1,.04);
   belt(g,'Leather',{buckle:'Iron',pouches:[HALF+1.2,HALF-1.3]});for(const s of ['Left','Right']){bracer(g,s,'Leather',{garment:'Cloth',grow:.008});wraps(g,'leg'+s,[legT(g,.3),legT(g,.5),legT(g,.7)],'Cloth')}
   // Red bandana tied at the back, a string of teeth.
   m.tube('Hat','Bandana',[0,cy+.045,.005],[0,cy+.085,.005],.128,.124,g.W({Head:1}),{sides:g.n(12),squash:1.04});for(const dx of [.02,-.02])g.chain('Hat','Bandana',[[dx,cy+.06,-.13],[dx*2.5,cy+.02,-.2],[dx*3,cy-.06,-.21]],[.02,.016,.006],g.W({Head:1}),4);
   necklace(g,'Tooth',{n:5,r:.011})}},
 {id:'goblin-archer',name:'Gobelin archer',tier:'common',role:'ranged',P:{legs:.5,torso:.34,neck:.05,head:.25,shoulder:.15,arm:.46,hand:.075,hipW:.068,foot:.17,chestD:.09,hipR0:.13,hipD0:.78},lidDrop:.022,
  silhouette:'sec et haut sur jambes, capuche pointue, cache-œil, arc, carquois dans le dos',stance:{lean:10,nod:-8,knee:14,leg:8,foot:-6,dy:-.016,elbow:12},leftHand:'bow',clips:[['Shoot']],
  body:{hip:.1,hipD:.075,belly:.095,bellyD:.075,backD:.08,chest:.115,chestD:.08,neck:.042,arm:[.04,.036,.028,.03,.022],leg:[.052,.047,.034,.032,.024]},
  head:{rx:.115,rz:.12,ear:{len:.2,up:.5},nose:{kind:'hook',len:.085},eye:{size:.95,spacing:.46,slant:12,squint:.6,patch:'L'},brow:{angle:18},teeth:'fangs',scar:'R',jaw:{chin:.85}},
  materials:{Skin:hide('#6f8f4a'),Cloth:cloth('#3f5a34'),Hood:cloth('#2f4a3a'),Leather:leather('#6a4426'),Wood:wood('#8a6236'),String:{color:'#e8dfc8',roughness:.6},Feather:{color:'#d8c8a0',roughness:.8},Iron:iron(),...COMMON},
  dress(g){const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5,back=g.W({Spine2:.7,Spine1:.3});loincloth(g,'Leather');
   // Quilted jerkin: a shell with stitched bands, a belt with a pouch, an arm guard on the bow arm.
   g.shell('torso',sk.hipY+sk.P.torso*.18,sk.shY+.01,.012,'Cloth','Cloth');for(const t of [.4,.62,.84])g.shell('torso',sk.hipY+sk.P.torso*t-.006,sk.hipY+sk.P.torso*t+.006,.018,'Cloth','Leather');
   belt(g,'Leather',{buckle:'Iron',pouches:[HALF+1.25]});bracer(g,'Left','Leather',{garment:'Armor',band:'Iron'});wraps(g,'armRight',[armT(g,.3),armT(g,.6)],'Cloth');for(const s of ['Left','Right'])greave(g,s,'Leather',{garment:'Cloth',t1:.8,grow:.008});
   // Pointed hood open on the face, the tip falling back, and a short mantle on the shoulders.
   m.ellipsoid('Hat','Hood',[0,cy+.03,-.03],[.13,.135,.135],w,{segments:g.n(12),rings:g.n(7)});g.chain('Hat','Hood',[[0,cy+.12,-.06],[0,cy+.21,-.14],[0,cy+.17,-.25],[0,cy+.08,-.3]],[.08,.05,.025,.006],w,6);
   g.skirt(sk.shY+.05,sk.shY-.1,.1,.21,'Hat','Hood',{jag:.02,depth:.75,weights:()=>g.W({Spine2:1})});
   m.tube('Pack','Leather',[.06,sk.hipY+.1,-.13],[-.1,sk.shY+.1,-.13],.045,.05,back,{sides:g.n(7)});g.chain('Pack','Leather',[[-.12,sk.shY,.07],[0,sk.hipY+sk.P.torso*.55,.1],[.1,sk.hipY+.08,.07]],[.011,.011,.011],g.W({Spine1:1}),4);
   if(!g.lod)for(const [dx,dz] of [[0,0],[.02,.02],[-.02,.015]]){m.tube('Pack','Wood',[-.1+dx,sk.shY+.1,-.13+dz],[-.13+dx,sk.shY+.24,-.13+dz],.006,.006,back,{sides:4});m.tube('Pack','Feather',[-.13+dx,sk.shY+.2,-.13+dz],[-.14+dx,sk.shY+.27,-.13+dz],.016,.006,back,{sides:4})}
   WEAPONS.bow(g,g.W({LeftHand:1}),g.grip('Left'))}},
 {id:'goblin-shaman',name:'Gobelin chaman',tier:'rare',role:'caster',P:{legs:.48,torso:.4,neck:.07,head:.25,shoulder:.15,arm:.5,hand:.08,hipW:.07,foot:.17,chestD:.09,hipR0:.14,hipD0:.8},lidDrop:.02,
  silhouette:'grand et maigre, voûté, coiffe de plumes et de cornes, long nez crochu, mantelet de plumes, bâton à crâne',stance:{lean:20,nod:-16,knee:10,leg:5,foot:-5,dy:-.012,elbow:22},weapon:'staff',hold:'up',clips:[['Cast']],
  body:{hip:.11,hipD:.08,belly:.095,bellyD:.075,backD:.09,chest:.12,chestD:.08,neck:.04,arm:[.04,.034,.028,.028,.022],leg:[.05,.044,.034,.03,.024]},
  head:{rx:.11,rz:.12,ear:{len:.22,up:.05,ring:'both'},nose:{kind:'hook',len:.14},eye:{size:1.05,spacing:.44,slant:-10,squint:.3},brow:{angle:-14,thick:.7},teeth:'snag',wart:true,paint:'stripes',jaw:{chin:.8},cheeks:.8},
  materials:{Skin:hide('#86b08a'),Cloth:cloth('#5a3a7a'),Trim:cloth('#d8a03a'),Leather:leather(),Wood:wood('#7a5a36'),Feather:{color:'#c0453a',roughness:.8},FeatherB:{color:'#3a8a9a',roughness:.8},Skull:boneM(),Glow:{color:'#7af0c8',emissive:'#7af0c8',glow:2.2},Paint:{color:'#f0e6d0',roughness:.7},Ring:gold(),...COMMON},
  dress(g){const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5;
   // Robe with a golden hem, belt with charms, arm wraps.
   g.skirt(sk.hipY+.06,sk.ankle+.08,.14,.21,'Cloth','Cloth',{jag:.03,depth:.85});g.skirt(sk.ankle+.14,sk.ankle+.1,.2,.208,'Cloth','Trim',{depth:.85});g.shell('torso',sk.hipY+.02,sk.shY+.02,.014,'Cloth','Cloth');
   belt(g,'Leather',{grow:.024,pouches:[HALF+1.0,HALF-1.1]});if(!g.lod){const p=g.parts.torso.point(sk.hipY+.03,HALF+.4,.03);g.chain('Cloth','Leather',[p,V.add(p,[0,-.1,.01])],[.004,.004],g.W({Hips:1}),4);m.ellipsoid('Cloth','Skull',V.add(p,[0,-.13,.012]),[.03,.034,.03],g.W({Hips:1}),{segments:6,rings:4})}
   for(const s of ['Left','Right'])wraps(g,'arm'+s,[armT(g,.25),armT(g,.5),armT(g,.75)],'Trim',.006);
   // Feather mantle on the shoulders, in two colours; a necklace of small skulls.
   for(let i=0;i<(g.lod?8:14);i++){const a=i/(g.lod?8:14)*TAU,p=[Math.cos(a)*.13,sk.shY+.02,Math.sin(a)*.1],o=[Math.cos(a),-.55,Math.sin(a)*.8];g.chain('Hat',i%2?'Feather':'FeatherB',[p,V.add(p,V.mul(o,.09)),V.add(p,V.mul(o,.17))],[.03,.034,.006],g.W({Spine2:1}),4)}
   necklace(g,'Skull',{n:7,r:.014,y:.05});
   // Headdress: a horned band, a fan of tall feathers.
   m.tube('Hat','Leather',[0,cy+.05,.005],[0,cy+.09,.005],.116,.112,w,{sides:g.n(12),squash:1.06});m.bevelBox('Hat','Skull',[0,cy+.085,.12],[.05,.06,.03],w,{bevel:.35});
   for(const x of [1,-1])g.chain('Hat','Skull',[[x*.1,cy+.08,.03],[x*.17,cy+.14,.03],[x*.16,cy+.24,.05]],[.026,.02,.005],w,5);
   for(let i=0;i<7;i++){const a=(i-3)*.3;g.chain('Hat',i%2?'FeatherB':'Feather',[[Math.sin(a)*.07,cy+.1,-.02],[Math.sin(a)*.16,cy+.1+Math.cos(a)*.16,-.05],[Math.sin(a)*.22,cy+.1+Math.cos(a)*.3,-.1]],[.02,.026,.004],w,4)}}},
 {id:'goblin-bomber',name:'Gobelin artificier',tier:'rare',role:'ranged',P:{legs:.3,torso:.4,neck:.02,head:.27,shoulder:.2,arm:.36,hand:.085,hipW:.1,foot:.17,chestD:.2,hipR0:.24,hipD0:.9},lidDrop:.022,
  silhouette:'court et rond, gros ventre, lunettes de cuivre, tablier à poches, tonnelet de poudre dans le dos, bombe à la main',stance:{lean:6,nod:-6,knee:10,leg:6,foot:-4,dy:-.008,armDown:-14,elbow:14},weapon:'bomb',clips:[['Throw']],
  body:{hip:.2,hipD:.17,belly:.26,bellyD:.27,backD:.17,chest:.2,chestD:.17,neck:.06,arm:[.058,.052,.04,.042,.03],leg:[.085,.075,.055,.052,.036]},
  head:{rx:.13,rz:.135,ear:{len:.18,up:.15,notch:'L'},nose:{kind:'bulb',len:.06},eye:{size:1.0,spacing:.46,slant:-2},brow:{angle:-10,thick:1.2},teeth:'grin',hair:'tufts',jaw:{chin:1.15},cheeks:1.3,wart:true},
  materials:{Skin:hide('#9aa648'),Cloth:cloth('#c8602a'),Apron:leather('#7a5232'),Leather:leather('#4a3222'),Iron:iron('#4a4d52',{roughness:.5}),Brass:{color:'#c9a23a',metallic:.9,roughness:.35,texture:'gold'},Lens:{color:'#7ad8f0',alpha:.7,roughness:.1,emissive:'#3a8aa0',glow:.6},Wood:wood(),String:{color:'#c8b890',roughness:.7},Glow:{color:'#ffb347',emissive:'#ffb347',glow:2.4},Soot:{color:'#2a2622',roughness:.9},...COMMON},
  dress(g){const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5,back=g.W({Spine2:.6,Spine1:.4});loincloth(g,'Cloth',{len:.3});
   // Orange shirt, leather apron with pockets, thick gloves and boots.
   g.shell('torso',sk.hipY+sk.P.torso*.42,sk.shY,.012,'Cloth','Cloth');g.shell('torso',sk.hipY+.04,sk.shY-.06,.022,'Cloth','Apron',{arc:[HALF-1.05,HALF+1.05]});for(const th of [HALF-.45,HALF+.45]){const p=g.parts.torso.point(sk.hipY+sk.P.torso*.3,th,.03);m.bevelBox('Cloth','Leather',p,[.09,.075,.02],g.W({Spine:1}),{bevel:.25,rotate:[0,90-th/PI*180,0]})}
   belt(g,'Leather',{buckle:'Brass',grow:.03});for(const s of ['Left','Right']){bracer(g,s,'Leather',{garment:'Cloth',t0:.35,t1:1,grow:.016});greave(g,s,'Leather',{garment:'Cloth',t0:0,t1:.7,grow:.014})}
   // Brass goggles, strap, soot on the cheeks.
   for(const x of [1,-1]){m.tube('Hat','Brass',[x*.06,cy+.02,.105],[x*.064,cy+.02,.155],.05,.05,w,{sides:g.n(8)});m.ellipsoid('Hat','Lens',[x*.064,cy+.02,.157],[.04,.04,.01],w,{segments:g.n(8),rings:3})}
   m.tube('Hat','Leather',[0,cy+.0,-.01],[0,cy+.04,-.01],.137,.137,w,{sides:g.n(12)});if(!g.lod)for(const x of [1,-1])m.ellipsoid('Body','Soot',[x*.085,cy-.045,.1],[.03,.02,.012],w,{segments:5,rings:3});
   // Powder keg on the back with a fuse, bandolier of small bombs.
   m.tube('Pack','Wood',[0,sk.hipY+.08,-.26],[0,sk.shY+.02,-.26],.11,.11,back,{sides:g.n(10)});for(const y of [.14,.3])m.tube('Pack','Iron',[0,sk.hipY+y-.012,-.26],[0,sk.hipY+y+.012,-.26],.116,.116,back,{sides:g.n(10)});
   g.chain('Pack','String',[[.03,sk.shY+.02,-.26],[.06,sk.shY+.1,-.27],[.03,sk.shY+.16,-.3]],[.008,.007,.005],back,4);m.ellipsoid('Pack','Glow',[.03,sk.shY+.17,-.3],[.02,.026,.02],back,{segments:6,rings:4});
   for(const x of [1,-1])g.chain('Pack','Leather',[[x*.12,sk.shY-.02,.1],[x*.16,sk.shY+.02,-.04],[x*.1,sk.hipY+.2,-.18]],[.014,.014,.014],back,4);
   g.chain('Pack','Leather',[[-.19,sk.shY-.03,.12],[0,sk.hipY+sk.P.torso*.55,.3],[.2,sk.hipY+.1,.18]],[.016,.016,.016],g.W({Spine1:1}),4);
   if(!g.lod)for(const [x,y,z] of [[-.13,.31,.2],[-.02,.22,.3],[.1,.14,.27]]){m.ellipsoid('Pack','Iron',[x,sk.hipY+y,z],[.04,.04,.04],g.W({Spine:1}),{segments:6,rings:4});m.tube('Pack','String',[x,sk.hipY+y+.04,z],[x+.01,sk.hipY+y+.07,z+.01],.006,.004,g.W({Spine:1}),{sides:4})}}},
 {id:'goblin-brute',name:'Gobelin brute',tier:'evolved',role:'melee',P:{legs:.5,torso:.62,neck:.03,head:.37,shoulder:.36,arm:.74,hand:.15,hipW:.15,foot:.28,chestD:.24,hipR0:.27,hipD0:.8},lidDrop:.02,
  silhouette:'massif et voûté, épaules énormes, bras jusqu\'aux genoux, mâchoire à défenses, harnais de fer, massue cloutée',stance:{lean:22,nod:-20,knee:16,leg:9,foot:-7,dy:-.03,armDown:-10,elbow:16,shrug:8},weapon:'club',hold:'up',
  body:{hip:.22,hipD:.17,belly:.28,bellyD:.24,backD:.22,chest:.33,chestD:.24,neck:.1,arm:[.125,.12,.085,.1,.07],leg:[.13,.118,.085,.085,.06]},
  head:{rx:.175,rz:.185,ear:{len:.15,up:.5,notch:'L',ring:'R'},nose:{kind:'bulb',len:.07},eye:{size:.72,spacing:.42,slant:16,squint:.5},brow:{angle:22,thick:1.5},tusks:.09,teeth:'snag',hair:'mohawk',scar:'R',jaw:{chin:1.3,under:.14}},
  materials:{Skin:hide('#4f7a3c'),Cloth:fur('#5a4630'),Leather:leather('#3f2c1e'),Iron:iron('#7a7f85'),Rust:rust(),Wood:wood(),Bone:boneM(),Ring:gold(),...COMMON},
  dress(g){const {sk,m}=g,chest=g.W({Spine2:.6,Spine1:.4});loincloth(g,'Cloth',{len:.24});
   // Iron harness: crossed straps, a plate over the heart, a chain around the waist.
   for(const x of [1,-1])g.chain('Armor','Leather',[[x*.3,sk.shY-.02,.2],[0,sk.hipY+sk.P.torso*.55,.27],[-x*.28,sk.hipY+.12,.2]],[.032,.032,.032],g.W({Spine1:1}),5);
   m.ellipsoid('Armor','Rust',[0,sk.hipY+sk.P.torso*.56,.27],[.12,.12,.04],chest,{segments:g.n(8),rings:g.n(4)});if(!g.lod)m.tube('Armor','Iron',[0,sk.hipY+sk.P.torso*.56,.3],[0,sk.hipY+sk.P.torso*.56,.37],.035,.004,chest,{sides:5});
   belt(g,'Leather',{h:.09,grow:.02,buckle:'Rust'});if(!g.lod)for(let i=0;i<12;i++){const a=i/12*TAU,p=g.parts.torso.point(sk.hipY+.16,a,.02);m.ellipsoid('Armor','Iron',p,[.024,.016,.024],g.W({Hips:.5,Spine:.5}),{segments:5,rings:3})}
   if(!g.lod)for(const x of [-.14,0,.14])g.bone('Armor','Bone',[x,sk.hipY+.02,.2],[x,sk.hipY-.12,.21],.014,g.W({Hips:1}),{knob:1.5});
   // One big spiked pauldron, spiked bracers, iron knees.
   pauldron(g,'Left','Rust',{r:.16,spikes:3,rim:'Iron',spike:'Iron'});m.ellipsoid('Armor','Leather',[-.38,sk.shY+.05,0],[.14,.07,.14],g.W({RightShoulder:.3,RightArm:.7}),{segments:g.n(8),rings:g.n(4)});
   for(const s of ['Left','Right']){bracer(g,s,'Leather',{band:'Iron',spikes:3,grow:.014});greave(g,s,'Leather',{knee:'Rust',grow:.012,t1:.8})}}},
 {id:'goblin-chief',name:'Chef gobelin',tier:'legendary',role:'boss',P:{legs:.8,torso:.96,neck:.05,head:.56,shoulder:.54,arm:1.0,hand:.2,hipW:.23,foot:.4,chestD:.36,hipR0:.44,hipD0:.85},lidDrop:.03,
  silhouette:'colosse ventru de 2,3 m, couronne d\'os et d\'or, cape de fourrure à grand col, épaulières à crânes et défenses, étendard de trophées dans le dos, hachoir géant',
  stance:{lean:12,nod:-10,knee:12,leg:7,foot:-5,dy:-.022,armDown:-12,elbow:14,shrug:4},weapon:'cleaver',weaponScale:1.9,weaponLies:'x',clips:[['Taunt']],
  body:{hip:.37,hipD:.28,belly:.47,bellyD:.45,backD:.31,chest:.47,chestD:.35,neck:.15,arm:[.165,.15,.11,.13,.09],leg:[.19,.17,.125,.12,.085]},
  head:{rx:.27,rz:.285,ear:{len:.3,up:.35,notch:'R',ring:'both'},nose:{kind:'bulb',len:.11},eye:{size:.78,spacing:.42,slant:18,squint:.4},brow:{angle:24,thick:1.6},tusks:.15,teeth:'fangs',scar:'L',paint:'brow',jaw:{chin:1.3,under:.12},cheeks:1.2},
  materials:{Skin:hide('#44703a'),Cloth:cloth('#7a2424'),Leather:leather('#3f2c1e'),Iron:iron('#8a8f95'),Rust:rust('#7a6a5a'),Wood:wood(),Bone:boneM(),Fur:fur('#5a4a3a'),FurLight:fur('#c8b89a'),Gold:gold(),Gem:{color:'#e03a4a',emissive:'#e03a4a',glow:1.6,roughness:.2},Paint:{color:'#c0281e',roughness:.7},Banner:cloth('#8a1f1f'),Ring:gold(),...COMMON},
  dress(g){const {sk,m}=g,w=g.W({Head:1}),cy=sk.headY+sk.P.head*.5,back=g.W({Spine2:.6,Spine1:.4}),chest=back,T=sk.P.torso;loincloth(g,'Cloth',{trim:'Gold',len:.34});
   // Crown: a gold band with a gem, ringed by long bones.
   const R=g.spec.head.rx*1.0;m.tube('Hat','Gold',[0,cy+.19,-.01],[0,cy+.27,-.01],R,R*.98,w,{sides:g.n(14),squash:1.05});m.ellipsoid('Hat','Gem',[0,cy+.23,R*1.05],[.05,.06,.035],w,{segments:6,rings:4});
   for(let i=0;i<9;i++){const a=i/9*TAU+.35,p=[Math.sin(a)*R*.95,cy+.25,Math.cos(a)*R-.01];g.bone('Hat','Bone',p,V.add(p,[Math.sin(a)*.11,.3+.1*(i%2),Math.cos(a)*.11]),.024,w,{knob:1.4})}
   // Fur cape with a pale collar ruff, down to the calves.
   g.skirt(sk.shY+.06,sk.hipY-.5,.56,.72,'Cloth','Fur',{arc:[-HALF-1.35,-HALF+1.35],jag:.07,depth:.75,weights:s=>g.W({Spine2:1-.6*s,Spine:.3*s,Hips:.3*s})});
   for(let i=0;i<(g.lod?7:13);i++){const a=-HALF-1.5+3*i/(g.lod?6:12),p=[Math.cos(a)*.47,sk.shY+.1,Math.sin(a)*.34];m.ellipsoid('Cloth','FurLight',p,[.13,.1,.13],g.W({Spine2:1}),{segments:g.n(7),rings:g.n(4)})}
   // Chest plate with a skull, shoulder plates with skulls and tusks.
   m.ellipsoid('Armor','Rust',[.02,sk.hipY+T*.66,.3],[.3,.22,.1],chest,{segments:g.n(10),rings:g.n(5)});m.ellipsoid('Armor','Bone',[.02,sk.hipY+T*.68,.39],[.075,.085,.05],chest,{segments:g.n(8),rings:g.n(5)});
   if(!g.lod){for(const e of [1,-1])m.ellipsoid('Armor','Mouth',[.02+e*.03,sk.hipY+T*.69,.43],[.02,.024,.012],chest,{segments:5,rings:3});for(const x of [1,-1])g.chain('Armor','Leather',[[x*.5,sk.shY-.02,.2],[x*.2,sk.hipY+T*.8,.36]],[.03,.03],chest,5)}
   for(const [s,x] of [['Left',1],['Right',-1]]){pauldron(g,s,'Rust',{r:.22,rim:'Iron',up:.02});const c=[x*.62,sk.shY+.2,0],ws=g.W({[s+'Shoulder']:.3,[s+'Arm']:.7});
    m.ellipsoid('Armor','Bone',c,[.1,.11,.12],ws,{segments:g.n(8),rings:g.n(5)});for(const e of [1,-1]){if(!g.lod)m.ellipsoid('Armor','Mouth',V.add(c,[e*.04,.02,.1]),[.026,.03,.016],ws,{segments:5,rings:3});g.chain('Armor','Bone',[V.add(c,[e*.06,-.06,.08]),V.add(c,[e*.1,.08,.2]),V.add(c,[e*.07,.26,.24])],[.03,.024,.005],ws,5)}
    bracer(g,s,'Rust',{band:'Iron',spikes:3,grow:.018});greave(g,s,'Rust',{knee:'Iron',grow:.016})}
   // War belt with a gold buckle and three trophy skulls.
   belt(g,'Leather',{h:.14,grow:.03,buckle:'Gold'});for(const [th,dy] of [[HALF+.75,0],[HALF-.75,0],[HALF+1.5,.02]]){const p=g.parts.torso.point(sk.hipY+.02,th,.05);m.ellipsoid('Armor','Bone',V.add(p,[0,-.1-dy,0]),[.06,.07,.065],g.W({Hips:1}),{segments:g.n(7),rings:g.n(4)})}
   necklace(g,'Tooth',{n:9,r:.022,y:.06,spread:.28});
   // Trophy standard on the back: a pole, a crossbar, a torn banner with a painted hand, hanging skulls.
   const px=-.12,pz=-.38,top=sk.shY+1.15;m.tube('Pack','Wood',[px,sk.hipY+.1,pz],[px,top,pz],.03,.026,back,{sides:g.n(6)});m.tube('Pack','Wood',[px-.34,top-.14,pz],[px+.34,top-.14,pz],.022,.022,back,{sides:g.n(6)});
   g.plate('Pack','Banner',[[px-.3,top-.16,pz-.01],[px+.3,top-.16,pz-.01],[px+.3,top-.72,pz-.01],[px+.12,top-.6,pz-.01],[px,top-.82,pz-.01],[px-.14,top-.62,pz-.01],[px-.3,top-.74,pz-.01]],.012,back);
   m.ellipsoid('Pack','Paint',[px,top-.4,pz-.02],[.11,.13,.012],back,{segments:g.n(7),rings:3});m.tube('Pack','Bone',[px,top,pz],[px,top+.16,pz],.03,.004,back,{sides:5});
   for(const x of [1,-1]){g.chain('Pack','Leather',[[px+x*.33,top-.14,pz],[px+x*.34,top-.3,pz+.01]],[.005,.005],back,4);m.ellipsoid('Pack','Bone',[px+x*.34,top-.36,pz+.01],[.055,.065,.06],back,{segments:g.n(7),rings:g.n(4)})}}},
];
// Skin palettes: the same goblin from another tribe (a colour, not a species).
for(const spec of GOBLINS){spec.palettes=palettesOf(spec);spec.lidDrop=+(spec.P.head*.5*.3*(spec.head.eye?.size??1)).toFixed(4)}
// Every goblin: moving, three attacks, three deaths. A chief also slams and roars.
const BASE=[['Idle'],['Walk'],['WalkBack'],['StrafeLeft'],['StrafeRight'],['Run'],['Charge'],['Jump'],['Dodge'],['Sneak'],['Attack'],['AttackHeavy'],['AttackCombo'],['AttackLunge'],['Hit'],['Death'],['DeathFront'],['DeathSpin'],['Taunt']];
export const goblinClipList=spec=>[...BASE,...(spec.clips||[]).filter(([n])=>!BASE.some(([b])=>b===n))];
// The same goblin with nothing on but a loincloth and no weapon: the body a game dresses and arms itself
// (weapons, hats and packs are separate props that hang on the sockets). It has every clip of the family.
const NAKED=['Skin','Cloth','Eye','Pupil','Mouth','Tooth','Claw','Hair','Ring','Paint'];
export const GOBLIN_BASES=GOBLINS.map(spec=>{const head={...spec.head,eye:{...spec.head.eye}};delete head.eye.patch;
 return {...spec,id:spec.id+'-base',name:spec.name+' (corps nu)',variantOf:spec.id,head,weapon:null,weaponBone:true,leftHand:null,hold:null,weaponScale:null,silhouette:'le corps du '+spec.name.toLowerCase()+', pagne seul, sans arme ni équipement',
  clips:[['Throw'],['Cast'],['Shoot'],...(spec.role==='boss'?[['Slam'],['Roar']]:[])],dress(g){loincloth(g)},
  materials:Object.fromEntries(Object.entries(spec.materials).filter(([k])=>NAKED.includes(k)))}});
for(const spec of GOBLIN_BASES)spec.palettes=palettesOf(spec);
for(const spec of GOBLINS)if(spec.role==='boss')spec.clips=[...(spec.clips||[]),['Slam'],['Roar']];
export function buildGoblin(spec,options){const g=new Biped({...spec,extras:extras(spec.head)},options);g.flesh(spec.body);g.joints(spec.body);g.extremities();head(g,spec.head);spec.dress(g);
 if(spec.weapon)WEAPONS[spec.weapon](g,g.heldWeight(),g.grip('Right'),spec.weaponScale||spec.P.legs/.42*.75);return g}
export const sampleGoblinClips=g=>sampleBipedClips(g,goblinClipList(g.spec));
