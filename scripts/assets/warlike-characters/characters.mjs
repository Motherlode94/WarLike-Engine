// WarLike Originals characters. Four prototypes for art validation: soldier, civilian woman, worker, knight.
// Garments (mesh nodes): Body, Hair, Top, Bottom, Shoes, Gloves, Hat, Gear, Armor, Weapon/Tool. Each can be
// hidden or recoloured on its own; all share one skeleton and one set of animations.
import {V} from './mesh.mjs';
import {headFrac} from './builder.mjs';
const HALF=Math.PI/2;
const metal=(color,roughness=.42,metallic=.5)=>({color,metallic,roughness});

// Long guns in the right hand, as a real pistol grip: the grip runs through the fist across the palm (thumb
// side up), the receiver sits above the index finger, the barrel follows the fingers and the stock the
// forearm. Hand frame in T-pose: fingers -X, palm -Y, thumb +Z (the rifle's top). The stock, grip and
// handguard sit at the same places for every kind, so the holds of rifle-grip.mjs fit them all.
function rifle(c,kind='rifle'){
 const h=c.sk.pos('RightHand'),w=c.W({RightHand:1}),G='Weapon',R=(x,y,z)=>[h[0]+x,h[1]+y,h[2]+z];
 c.mesh.material('Gun','#2c2e31',{roughness:.55,metallic:.35});c.mesh.material('GunWood','#5b3d26');c.mesh.material('Lens','#2f6f8f',{roughness:.2,metallic:.3});
 c.box(G,'Gun',R(-.072,-.04,.005),[.032,.032,.11],w,{bevel:.25,rotate:[0,-14,0]});
 c.box(G,'Gun',R(-.12,-.035,.085),[.36,kind==='mg'?.07:.048,kind==='mg'?.085:.07],w,{bevel:.2});
 c.box(G,'Gun',R(-.38,-.035,.085),[.18,kind==='mg'?.07:.046,kind==='mg'?.07:.058],w,{bevel:.3});
 const end=kind==='sniper'?-.86:kind==='mg'?-.74:-.66;
 c.tube(G,'Gun',R(-.47,-.035,.092),R(end,-.035,.092),kind==='mg'?.016:.011,kind==='mg'?.016:.011,w,{sides:6});c.tube(G,'Gun',R(end+.02,-.035,.092),R(end-.02,-.035,.092),.018,.018,w,{sides:6});
 c.box(G,'GunWood',R(.14,-.035,.072),[.2,.042,.085],w,{bevel:.25});
 if(kind==='rifle'){c.box(G,'Gun',R(-.2,-.035,.015),[.05,.034,.1],w,{bevel:.2,rotate:[0,-12,0]});c.box(G,'Gun',R(-.16,-.035,.13),[.08,.022,.024],w,{bevel:.25})}
 if(kind==='sniper'){c.tube(G,'Gun',R(-.03,-.035,.15),R(-.27,-.035,.15),.022,.022,w,{sides:8});c.tube(G,'Lens',R(-.27,-.035,.15),R(-.28,-.035,.15),.023,.023,w,{sides:8});
  c.box(G,'Gun',R(-.15,-.035,.12),[.03,.02,.03],w,{bevel:.3});c.box(G,'Gun',R(-.17,-.035,.025),[.045,.032,.07],w,{bevel:.2})}
 if(kind==='mg'){c.box(G,'Gun',R(-.15,-.08,.04),[.11,.07,.1],w,{bevel:.2});c.box(G,'Gun',R(-.17,-.035,.14),[.14,.05,.02],w,{bevel:.3});
  for(const s of [-1,1])c.tube(G,'Gun',R(-.5,-.035+s*.012,.06),R(-.33,-.035+s*.03,.05),.007,.007,w,{sides:4})}
}
const boots=(c,material,t=.3)=>{for(const s of ['Left','Right']){const x=s==='Left'?1:-1;c.band('leg'+s,t,.045,.01,'Shoes',material);
 c.box('Shoes','Sole',[x*(c.sk.base==='female'?.09:.095),.012,.045],[c.sk.base==='female'?.094:.108,.024,c.sk.base==='female'?.24:.26],c.W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.3})}};
// A peaked cap (officer, police): crown, coloured band, visor.
const peakedCap=(c,crown,band,visor)=>{const H=c.parts.head,top=H.keys.at(-1).t,y0=headFrac(c,.64),w=c.W({Head:1});
 c.tube('Hat',crown,[0,y0,-.005],[0,top+.01,-.005],.112,.135,w,{sides:16,squash:1.1});c.tube('Hat',band,[0,y0-.004,-.005],[0,y0+.035,-.005],.116,.12,w,{sides:16,squash:1.1});
 c.box('Hat',visor,[0,y0+.002,.115],[.15,.012,.08],w,{bevel:.3,rotate:[-14,0,0]});c.box('Hat','Gold',[0,y0+.06,.13],[.03,.03,.01],w,{bevel:.3})};
const brimHat=(c,material,{brim=.24,crown=.13,height=.12,frac=.66,pointed=0}={})=>{const y0=headFrac(c,frac),w=c.W({Head:1});
 c.tube('Hat',material,[0,y0,-.005],[0,y0+.015,-.005],brim,brim,w,{sides:18});
 c.tube('Hat',material,[0,y0+.01,-.005],[0,y0+height,-.01],crown,pointed?.02:crown*.88,w,{sides:14});
 if(pointed)c.tube('Hat',material,[0,y0+height,-.01],[0,y0+height+pointed,-.09],.022,.004,w,{sides:8})};

export const CHARACTERS=[
 {id:'soldier',name:'Soldat',base:'male',theme:'military',grip:'rifle',eyes:'#4a3524',lips:'#9a6a52',
  materials:{Skin:'#c99a6e',Uniform:'#5d6639',UniformDark:'#4a5130',Vest:'#7a7150',Strap:'#3a3d2a',Boots:'#3a3029',Gloves:'#2f302c',Helmet:'#525a37',Metal:metal('#3c3f44',.5,.4),Pouch:'#6a6244'},
  hair:{style:'crop',color:'#2f241c'},
  outfit:(tag,t)=>({torso:t<.99?['Bottom','UniformDark']:['Top','Uniform'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.665?['Top','Uniform']:['Body','Skin'],hand:['Gloves','Gloves'],
   leg:t<.3?['Shoes','Boots']:['Bottom','UniformDark'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;
   c.band('neck',1.485,.035,.013,'Top','Uniform');
   for(const s of ['Left','Right']){c.band('arm'+s,.645,.04,.007,'Top','Uniform');c.band('leg'+s,.3,.045,.01,'Shoes','Boots');c.band('leg'+s,.43,.06,.008,'Bottom','UniformDark');
    const x=s==='Left'?1:-1;c.ball('Gear','UniformDark',V.add(c.point('leg'+s,.52,HALF,.004),[0,0,.012]),[.05,.055,.028],c.weights('leg'+s,.52),{segments:8,rings:4});
    c.box('Bottom','UniformDark',V.add(c.point('leg'+s,.72,0,.004),[x*.01,0,0]),[.03,.11,.1],c.weights('leg'+s,.72),{bevel:.25});
    c.box('Shoes','Strap',[x*.095,.012,.045],[.108,.024,.26],W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.3})}
   c.band('torso',.99,.035,.012,'Gear','Strap');c.box('Gear','Metal',c.point('torso',.99,HALF,.014),[.05,.035,.012],W({Hips:1}),{bevel:.3});
   c.shell('torso',1.03,1.435,.03,'Gear','Vest');
   for(const x of [-.075,0,.075])c.box('Gear','Pouch',V.add(c.point('torso',1.11,HALF+x*4,.03),[0,0,.018]),[.066,.085,.04],c.weights('torso',1.11),{bevel:.25});
   for(const x of [-1,1])c.box('Gear','Pouch',V.add(c.point('torso',1.3,HALF-x*.55,.03),[0,0,.012]),[.06,.07,.03],c.weights('torso',1.3),{bevel:.25,rotate:[0,x*-25,0]});
   c.box('Gear','Vest',[0,1.26,-.16],[.28,.32,.11],W({Spine2:.6,Spine1:.4}),{bevel:.25});c.box('Gear','Strap',[0,1.32,-.218],[.2,.03,.012],W({Spine2:1}),{bevel:.3});
   c.shell('head',headFrac(c,.53),c.parts.head.keys.at(-1).t,.03,'Hat','Helmet',{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,headFrac(c,.6+.08*Math.max(0,Math.sin(th))))});
   c.band('head',headFrac(c,.58),.018,.036,'Hat','Helmet',{clamp:(th,t)=>t+headFrac(c,.08*Math.max(0,Math.sin(th)))-headFrac(c,0),sides:16});
   rifle(c,'rifle');}},

 {id:'civilian-woman',name:'Civile',base:'female',theme:'city',eyes:'#3f5a2e',lips:'#b5585a',
  materials:{Skin:'#e2b28c',Top:'#b4485a',Jeans:'#3d5a86',JeansDark:'#33496d',Shoes:'#efebe3',Sole:'#c9c3b6',Accent:'#d0574b',Bag:'#7a4b2a',Gold:metal('#d9a72e',.35,.6)},
  hair:{style:'ponytail',color:'#6b3f22'},
  outfit:(tag,t)=>({torso:t<.975?['Bottom','Jeans']:['Top','Top'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.57?['Top','Top']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.12?['Body','Skin']:['Bottom','Jeans'],foot:['Shoes','Shoes']})[tag],
  dress(c){const {W}=c;
   c.band('torso',.985,.03,.01,'Top','Top');c.band('torso',.955,.02,.007,'Bottom','JeansDark');
   c.band('neck',1.375,.02,.008,'Top','Top',{arc:[-HALF-.9,HALF-1.35]});
   for(const s of ['Left','Right']){const x=s==='Left'?1:-1;c.band('arm'+s,.555,.03,.007,'Top','Top');c.band('leg'+s,.14,.04,.009,'Bottom','JeansDark');
    c.box('Shoes','Sole',[x*.09,.01,.045],[.094,.02,.24],W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.3});
    c.box('Shoes','Accent',V.add(c.point('foot'+s,.02,0,.002),[x*.002,0,0]),[.006,.03,.07],W({[s+'Foot']:1}),{bevel:.3});
    c.ball('Body','Gold',V.add(c.point('head',c.parts.face.ear[1]-.028,x>0?0:Math.PI,.004),[0,0,0]),[.006,.006,.006],W({Head:1}),{segments:6,rings:3});
    c.box('Bottom','JeansDark',V.add(c.point('torso',.93,HALF+x*-.8,.006),[0,0,0]),[.07,.055,.012],c.weights('torso',.93),{bevel:.25,rotate:[0,x*35,0]});}
   // Cross-body bag: strap over the left shoulder to the right hip, following the torso surface.
   const T=c.parts.torso,path=[[1.34,.9],[1.22,1.25],[1.1,1.6],[1.0,1.95],[.94,2.2]],back=[[1.34,-.8],[1.22,-1.15],[1.1,-1.55],[1.0,-1.95],[.94,-2.25]];
   const pts=l=>l.map(([t,th])=>({p:T.point(t,th,.012),w:T.key(t).weights}));
   const top={p:[.11,1.405,-.02],w:W({Spine2:.6,LeftShoulder:.4})};
   c.cord('Gear','Bag',[...pts(path).reverse(),top,...pts(back)],.008,{sides:5});
   c.box('Gear','Bag',[-.2,.93,.03],[.05,.16,.2],W({Hips:1}),{bevel:.2});c.box('Gear','Gold',[-.228,.95,.03],[.006,.03,.03],W({Hips:1}),{bevel:.3});}},

 {id:'worker',name:'Ouvrier',base:'male',theme:'city',eyes:'#2b1d14',lips:'#7a4a38',
  materials:{Skin:'#8a5a3b',Shirt:'#3e6d8f',Vest:'#f28a1e',Reflect:metal('#d8dbd0',.3,.3),Pants:'#6e5a3a',PantsDark:'#5a4a30',Boots:'#5a3e22',BootToe:'#3a2a18',Belt:'#3b2a1c',HardHat:'#f2c230',Tool:metal('#9aa0a7',.35,.6),Gloves:'#c9a46a',Wood:'#8a5a32'},
  hair:{style:'crop',color:'#231b16',beard:.01},
  outfit:(tag,t)=>({torso:t<.985?['Bottom','Pants']:['Top','Shirt'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.47?['Top','Shirt']:['Body','Skin'],hand:['Gloves','Gloves'],
   leg:t<.27?['Shoes','Boots']:['Bottom','Pants'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;
   c.band('neck',1.488,.03,.012,'Top','Shirt');
   const open=[HALF+.2,HALF+2*Math.PI-.2];
   c.shell('torso',1.0,1.43,.022,'Gear','Vest',{arc:open,sides:14});
   for(const y of [1.12,1.3])c.band('torso',y,.035,.026,'Gear','Reflect',{arc:open,sides:14});
   c.band('torso',.975,.04,.016,'Gear','Belt');
   for(const x of [-1,1]){c.box('Gear','Belt',V.add(c.point('torso',.95,HALF+x*1.05,.016),[0,0,0]),[.08,.1,.05],c.weights('torso',.95),{bevel:.25,rotate:[0,x*-60,0]});}
   const hip=c.point('torso',.95,HALF-1.35,.03),w=W({Hips:1});c.tube('Gear','Wood',V.add(hip,[.01,.05,0]),V.add(hip,[.01,-.2,0]),.012,.012,w,{sides:6});c.box('Gear','Tool',V.add(hip,[.01,-.2,0]),[.03,.035,.11],w,{bevel:.25});
   for(const s of ['Left','Right']){const x=s==='Left'?1:-1;
    c.band('arm'+s,.46,.05,.013,'Top','Shirt');c.band('leg'+s,.27,.04,.012,'Shoes','Boots');
    c.ball('Bottom','PantsDark',V.add(c.point('leg'+s,.52,HALF,.004),[0,0,.01]),[.05,.06,.026],c.weights('leg'+s,.52),{segments:8,rings:4});
    c.box('Bottom','PantsDark',V.add(c.point('leg'+s,.7,0,.004),[x*.008,0,0]),[.03,.12,.11],c.weights('leg'+s,.7),{bevel:.25});
    c.ball('Shoes','BootToe',[x*.095,.045,.14],[.052,.035,.05],W({[s+'ToeBase']:1}),{segments:8,rings:4});
    c.box('Shoes','BootToe',[x*.095,.014,.045],[.11,.028,.27],W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.3})}
   // Hard hat: dome, ridge and a front brim.
   const top=c.parts.head.keys.at(-1).t;c.shell('head',headFrac(c,.6),top,.03,'Hat','HardHat',{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,headFrac(c,.66+.04*Math.max(0,Math.sin(th))))});
   c.tube('Hat','HardHat',[0,headFrac(c,.655),-.005],[0,headFrac(c,.675),-.005],.125,.122,W({Head:1}),{sides:16,squash:1.12});
   c.box('Hat','HardHat',[0,headFrac(c,.665),.12],[.16,.012,.07],W({Head:1}),{bevel:.3,rotate:[-6,0,0]});
   // Wrench in the right hand.
   const h=c.sk.pos('RightHand'),x=h[0]-.075,y=h[1]-.045,wr=W({RightHand:1});
   c.box('Tool','Tool',[x,y,.1],[.018,.03,.3],wr,{bevel:.3});c.tube('Tool','Tool',[x-.022,y,.27],[x+.022,y,.27],.03,.03,wr,{sides:6});c.box('Tool','Tool',[x,y,.3],[.05,.034,.03],wr,{bevel:.2});}},

 {id:'knight',name:'Chevalier',base:'male',theme:'medieval',eyes:'#3b4a5a',
  materials:{Skin:'#e0b48c',Steel:metal('#b8bec6'),SteelDark:metal('#80868e',.45,.5),Chain:metal('#8d939a',.6,.3),Tabard:'#2f4f8f',Trim:metal('#d9a72e',.35,.6),Leather:'#5e3b22',Plume:'#b3203a',Slit:'#16171a'},
  outfit:(tag,t)=>({torso:t<.98?['Bottom','Chain']:['Top','Chain'],neck:['Top','Chain'],head:['Body','Skin'],arm:t<.44?['Top','Chain']:['Armor','Steel'],hand:['Gloves','SteelDark'],
   leg:t<.49?['Armor','Steel']:['Bottom','Chain'],foot:['Shoes','Steel']})[tag],
  dress(c){const {W}=c;
   c.shell('torso',1.0,1.445,.032,'Armor','Steel',{sides:14});
   c.band('torso',.955,.05,.034,'Armor','SteelDark');c.band('torso',.915,.045,.036,'Armor','Steel');
   c.band('neck',1.49,.06,.022,'Armor','SteelDark');
   // Tabard over the breastplate, and its panels hanging over the thighs.
   c.shell('torso',1.0,1.38,.038,'Top','Tabard',{arc:[HALF-.75,HALF+.75],sides:8});
   c.box('Top','Trim',c.point('torso',1.22,HALF,.04),[.025,.13,.006],W({Spine1:.5,Spine2:.5}),{bevel:.3});c.box('Top','Trim',c.point('torso',1.25,HALF,.041),[.09,.022,.006],W({Spine2:1}),{bevel:.3});
   for(const [z,th] of [[1,HALF],[-1,-HALF]]){const p=c.point('torso',.95,th,.04);
    c.box('Top','Tabard',[0,.79,p[2]+z*.005],[.21,.3,.014],W({Hips:.5,LeftUpLeg:.25,RightUpLeg:.25}),{bevel:.2,rotate:[z*-5,0,0]});
    c.box('Top','Trim',[0,.645,p[2]+z*.012],[.21,.018,.016],W({Hips:.4,LeftUpLeg:.3,RightUpLeg:.3}),{bevel:.3,rotate:[z*-5,0,0]})}
   c.band('torso',.985,.035,.04,'Gear','Leather');c.box('Gear','Trim',c.point('torso',.985,HALF,.043),[.045,.04,.012],W({Hips:1}),{bevel:.3});
   for(const s of ['Left','Right']){const x=s==='Left'?1:-1;
    // Pauldrons: two stacked plates on the shoulder.
    c.ball('Armor','Steel',[x*.2,1.475,-.02],[.11,.07,.1],W({[s+'Shoulder']:.3,[s+'Arm']:.7}),{segments:10,rings:5});
    c.ball('Armor','SteelDark',[x*.235,1.445,-.02],[.09,.055,.09],W({[s+'Arm']:1}),{segments:10,rings:5});
    c.ball('Armor','SteelDark',V.add(c.point('arm'+s,.46,-HALF,.01),[0,0,-.01]),[.035,.04,.035],c.weights('arm'+s,.46),{segments:8,rings:4});
    c.band('arm'+s,.55,.12,.012,'Armor','Steel');c.band('arm'+s,.69,.04,.016,'Armor','SteelDark');
    c.ball('Armor','SteelDark',V.add(c.point('leg'+s,.52,HALF,.01),[0,0,.012]),[.052,.055,.03],c.weights('leg'+s,.52),{segments:8,rings:4});
    c.band('leg'+s,.62,.16,.014,'Armor','Steel');c.band('leg'+s,.3,.3,.012,'Armor','Steel');
    c.box('Shoes','SteelDark',[x*.095,.012,.045],[.108,.024,.27],W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.3})}
   // Great helm with an eye slit and a plume.
   const H=c.parts.head,top=H.keys.at(-1).t;c.shell('head',H.keys[0].t,top,.03,'Hat','Steel',{capEnd:true,sides:16});
   c.box('Hat','Slit',c.point('head',c.parts.face.eyeY,HALF,.03),[.12,.014,.02],W({Head:1}),{bevel:.3});
   c.box('Hat','Trim',c.point('head',c.parts.face.eyeY-.04,HALF,.032),[.014,.07,.012],W({Head:1}),{bevel:.3});
   c.band('head',headFrac(c,.6),.02,.036,'Hat','Trim',{sides:16});
   c.cord('Hat','Plume',[[0,top+.01,.03,.02],[0,top+.06,-.02,.035],[0,top+.07,-.1,.04],[0,top+.03,-.18,.03],[0,top-.06,-.22,.012]].map(([x,y,z])=>({p:[x,y,z],w:W({Head:1})})),.03,{sides:7});
   // Sword (right hand) and heater shield (left forearm, outer face up in T-pose so it faces out when the arm hangs).
   const h=c.sk.pos('RightHand'),x=h[0]-.075,y=h[1]-.045,w=W({RightHand:1}),G='Weapon';
   c.tube(G,'Leather',[x,y,-.06],[x,y,.07],.016,.016,w,{sides:6});c.ball(G,'Trim',[x,y,-.075],[.022,.022,.022],w,{segments:6,rings:4});
   c.box(G,'Trim',[x,y,.085],[.2,.026,.026],w,{bevel:.3});
   const blade=(z,hw,ht)=>[[x-hw,y,z],[x,y+ht,z],[x+hw,y,z],[x,y-ht,z]];const b0=blade(.1,.025,.007),b1=blade(.78,.02,.006),tip=[x,y,.86];
   c.hull(G,'Steel',[b0,...b0.map((p,i)=>[p,b0[(i+1)%4],b1[(i+1)%4],b1[i]]),...b1.map((p,i)=>[p,b1[(i+1)%4],tip])],w);
   const fa=c.sk.pos('LeftForeArm'),ws=W({LeftForeArm:1}),sy=fa[1]+.05;
   const shape=[[.3,-.21],[.3,.21],[.6,.21],[.76,.12],[.84,0],[.76,-.12],[.6,-.21]];
   const lo=shape.map(([px,pz])=>[px,sy,fa[2]+pz]),hi=shape.map(([px,pz])=>[px,sy+.03,fa[2]+pz]);
   c.hull('Gear','Tabard',[lo,hi,...lo.map((p,i)=>[p,lo[(i+1)%lo.length],hi[(i+1)%hi.length],hi[i]])],ws);
   c.box('Gear','Trim',[.52,sy+.033,fa[2]],[.42,.006,.04],ws,{bevel:.3});c.box('Gear','Trim',[.46,sy+.034,fa[2]],[.04,.006,.3],ws,{bevel:.3});}},
 // ---------------------------------------------------------------- Militaire et RTS
 {id:'officer',name:'Officier',base:'male',theme:'military',eyes:'#3b4a5a',
  materials:{Skin:'#d8a27a',Uniform:'#55603d',Pants:'#3f4730',Boots:'#2a2420',Sole:'#1c1a18',Cap:'#3f4730',Band:'#7a2a2a',Visor:'#1e1f22',Leather:'#5a3a22',Gold:metal('#d9a72e',.35,.6)},
  hair:{style:'short',color:'#6a6258'},
  outfit:(tag,t)=>({torso:t<.99?['Bottom','Pants']:['Top','Uniform'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.7?['Top','Uniform']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.45?['Shoes','Boots']:['Bottom','Pants'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots',.45);
   c.skirt(.99,.7,{grow:.024,flare:.02,garment:'Top',material:'Uniform',minWidth:.19});c.band('torso',1.0,.035,.03,'Gear','Leather');c.box('Gear','Gold',c.point('torso',1.0,HALF,.032),[.05,.035,.01],W({Hips:1}),{bevel:.3});
   c.band('neck',1.485,.045,.016,'Top','Uniform');for(const y of [1.3,1.2,1.1])c.box('Top','Gold',c.point('torso',y,HALF,.012),[.014,.014,.008],c.weights('torso',y),{bevel:.4});
   for(const x of [-1,1])c.box('Top','Gold',[x*.2,1.475,-.015],[.11,.015,.08],W({[x>0?'LeftShoulder':'RightShoulder']:.5,Spine2:.5}),{bevel:.3});
   for(const i of [0,1,2])c.box('Top',['Band','Gold','Band'][i],V.add(c.point('torso',1.33,HALF-.5,.01),[i*.018-.018,0,0]),[.014,.03,.008],c.weights('torso',1.33),{bevel:.3});
   c.box('Gear','Leather',c.point('torso',.96,HALF+1.5,.04),[.05,.13,.08],W({Hips:1}),{bevel:.25});
   peakedCap(c,'Cap','Band','Visor');}},
 {id:'sniper',name:'Tireur d\'élite',base:'male',theme:'military',grip:'rifle',eyes:'#4a3524',
  materials:{Skin:'#a86d45',Uniform:'#5f6b45',Pants:'#4c5538',Boots:'#3a3029',Sole:'#1c1a18',Gloves:'#3a3d2a',Hat:'#6b7350',Scarf:'#7c7350',Paint:'#3f4a2e',Pouch:'#55603d'},
  hair:{style:'crop',color:'#231b16'},
  outfit:(tag,t)=>({torso:t<.99?['Bottom','Pants']:['Top','Uniform'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.67?['Top','Uniform']:['Body','Skin'],hand:['Gloves','Gloves'],
   leg:t<.3?['Shoes','Boots']:['Bottom','Pants'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots');c.band('neck',1.5,.06,.022,'Gear','Scarf');
   for(const x of [-1,1])c.box('Body','Paint',V.add(c.point('head',c.parts.face.eyeY-.03,HALF-x*.65,.002),[0,0,0]),[.05,.012,.01],W({Head:1}),{bevel:.4,rotate:[0,x*35,-x*10]});
   c.shell('torso',1.05,1.4,.02,'Gear','Pouch',{arc:[HALF-.7,HALF+.7],sides:8});for(const x of [-.06,.06])c.box('Gear','Pouch',V.add(c.point('torso',1.15,HALF+x*5,.02),[0,0,.014]),[.06,.08,.03],c.weights('torso',1.15),{bevel:.25});
   for(const s of ['Left','Right'])c.box('Bottom','Pants',V.add(c.point('leg'+s,.72,0,.004),[(s==='Left'?1:-1)*.01,0,0]),[.03,.11,.1],c.weights('leg'+s,.72),{bevel:.25});
   brimHat(c,'Hat',{brim:.17,crown:.115,height:.085,frac:.64});rifle(c,'sniper');}},
 {id:'machine-gunner',name:'Mitrailleur',base:'male',theme:'military',grip:'rifle',eyes:'#2b1d14',lips:'#7a4a38',
  materials:{Skin:'#6e4a33',Uniform:'#5d6639',UniformDark:'#4a5130',Vest:'#6b6a4a',Boots:'#3a3029',Sole:'#1c1a18',Gloves:'#2f302c',Helmet:'#525a37',Brass:metal('#c9a23a',.35,.6),Strap:'#3a3d2a'},
  hair:{style:'crop',color:'#1c1612',beard:.009},
  outfit:(tag,t)=>({torso:t<.99?['Bottom','UniformDark']:['Top','Uniform'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.48?['Top','Uniform']:['Body','Skin'],hand:['Gloves','Gloves'],
   leg:t<.3?['Shoes','Boots']:['Bottom','UniformDark'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots');for(const s of ['Left','Right'])c.band('arm'+s,.46,.05,.012,'Top','Uniform');
   c.shell('torso',1.0,1.44,.04,'Gear','Vest');c.band('torso',.99,.04,.016,'Gear','Strap');
   for(const th of [HALF-.45,HALF,HALF+.45]){const p=c.point('torso',1.12,th,.04);c.box('Gear','Strap',V.add(p,[0,0,.02]),[.075,.09,.045],c.weights('torso',1.12),{bevel:.25});c.box('Gear','Brass',V.add(p,[0,.05,.022]),[.05,.012,.03],c.weights('torso',1.12),{bevel:.3})}
   c.shell('head',headFrac(c,.53),c.parts.head.keys.at(-1).t,.032,'Hat','Helmet',{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,headFrac(c,.6+.08*Math.max(0,Math.sin(th))))});
   c.band('head',headFrac(c,.58),.018,.038,'Hat','Helmet',{sides:16});rifle(c,'mg');}},
 {id:'medic',name:'Infirmier militaire',base:'male',theme:'military',eyes:'#3f5a2e',
  materials:{Skin:'#e0b48c',Uniform:'#5d6639',UniformDark:'#4a5130',Boots:'#3a3029',Sole:'#1c1a18',White:'#ece9e1',Red:'#b3262a',Bag:'#5e6340',Helmet:'#525a37'},
  hair:{style:'short',color:'#8a5a2b'},
  outfit:(tag,t)=>({torso:t<.99?['Bottom','UniformDark']:['Top','Uniform'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.67?['Top','Uniform']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.3?['Shoes','Boots']:['Bottom','UniformDark'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots');
   for(const s of ['Left','Right']){c.band('arm'+s,.25,.07,.006,'Gear','White');const p=c.point('arm'+s,.25,HALF,.008);c.box('Gear','Red',p,[.045,.012,.006],c.weights('arm'+s,.25),{bevel:.3});c.box('Gear','Red',p,[.012,.045,.007],c.weights('arm'+s,.25),{bevel:.3})}
   c.shell('head',headFrac(c,.53),c.parts.head.keys.at(-1).t,.03,'Hat','Helmet',{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,headFrac(c,.6+.08*Math.max(0,Math.sin(th))))});
   const hp=c.point('head',headFrac(c,.78),HALF,.03);c.box('Hat','White',hp,[.06,.06,.008],W({Head:1}),{bevel:.3});c.box('Hat','Red',V.add(hp,[0,0,.003]),[.04,.012,.006],W({Head:1}),{bevel:.3});c.box('Hat','Red',V.add(hp,[0,0,.003]),[.012,.04,.006],W({Head:1}),{bevel:.3});
   c.box('Gear','Bag',[0,1.2,-.17],[.3,.3,.13],W({Spine2:.5,Spine1:.5}),{bevel:.25});c.box('Gear','White',[0,1.22,-.236],[.09,.09,.006],W({Spine2:.5,Spine1:.5}),{bevel:.3});c.box('Gear','Red',[0,1.22,-.24],[.06,.016,.006],W({Spine2:.5,Spine1:.5}),{bevel:.3});c.box('Gear','Red',[0,1.22,-.24],[.016,.06,.006],W({Spine2:.5,Spine1:.5}),{bevel:.3});
   c.box('Gear','Bag',c.point('torso',.96,HALF+1.4,.03),[.06,.1,.14],W({Hips:1}),{bevel:.25});
   const l=c.handAt('Left',-.07,-.12,0);c.box('Tool','White',l,[.2,.14,.08],W({LeftHand:1}),{bevel:.25,rotate:[0,0,90]});c.box('Tool','Red',V.add(l,[0,0,.041]),[.06,.02,.004],W({LeftHand:1}),{bevel:.3});c.box('Tool','Red',V.add(l,[0,0,.041]),[.02,.06,.004],W({LeftHand:1}),{bevel:.3});}},
 {id:'engineer',name:'Ingénieure',base:'female',theme:'city',eyes:'#3b2a1c',lips:'#a8564e',
  materials:{Skin:'#c79a74',Coverall:'#3f6aa0',CoverallDark:'#34598a',Boots:'#4a3424',Sole:'#2a2018',Gloves:'#d1b36a',HardHat:'#ece9e1',Lens:metal('#2f4f5f',.2,.3),Belt:'#2f2a24',Tablet:'#26292e',Screen:'#5fb4d9',Reflect:metal('#d8dbd0',.3,.3)},
  hair:{style:'bun',color:'#3a241a'},
  outfit:(tag,t)=>({torso:['Top','Coverall'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.6?['Top','Coverall']:['Body','Skin'],hand:['Gloves','Gloves'],
   leg:t<.27?['Shoes','Boots']:['Bottom','Coverall'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots',.27);c.band('neck',1.38,.04,.012,'Top','CoverallDark');c.band('torso',.97,.04,.014,'Gear','Belt');
   for(const s of ['Left','Right']){c.band('arm'+s,.585,.03,.008,'Top','CoverallDark');c.band('leg'+s,.3,.03,.009,'Bottom','CoverallDark');c.band('leg'+s,.62,.03,.005,'Bottom','Reflect')}
   c.box('Top','CoverallDark',c.point('torso',1.25,HALF-.45,.012),[.06,.07,.01],c.weights('torso',1.25),{bevel:.25});c.box('Gear','Belt',c.point('torso',.94,HALF+1.2,.03),[.07,.09,.05],W({Hips:1}),{bevel:.25});
   const top=c.parts.head.keys.at(-1).t;c.shell('head',headFrac(c,.6),top,.03,'Hat','HardHat',{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,headFrac(c,.66+.04*Math.max(0,Math.sin(th))))});
   c.tube('Hat','HardHat',[0,headFrac(c,.655),-.005],[0,headFrac(c,.675),-.005],.118,.116,W({Head:1}),{sides:16,squash:1.12});c.box('Hat','HardHat',[0,headFrac(c,.665),.11],[.15,.012,.06],W({Head:1}),{bevel:.3,rotate:[-6,0,0]});
   for(const x of [-1,1])c.ball('Hat','Lens',V.add(c.point('head',headFrac(c,.74),HALF-x*.35,.035),[0,0,0]),[.026,.018,.012],W({Head:1}),{segments:8,rings:4});
   const l=c.handAt('Left',-.07,-.05,.02);c.box('Tool','Tablet',l,[.22,.016,.16],W({LeftHand:1}),{bevel:.2});c.box('Tool','Screen',V.add(l,[0,.009,0]),[.18,.004,.13],W({LeftHand:1}),{bevel:.2});}},
 // ---------------------------------------------------------------- Simulation et ville
 {id:'doctor',name:'Médecin',base:'male',theme:'city',eyes:'#3b4a5a',
  materials:{Skin:'#e2b28c',Shirt:'#a9c2db',Coat:'#eeece6',Pants:'#3d4048',Shoes:'#2a2a2a',Sole:'#1c1c1c',Tie:'#2f4f8f',Steth:'#2a2c30',Metal:metal('#b8bec6'),Frame:'#2a2422',Board:'#8a6a44',Paper:'#f2efe6'},
  hair:{style:'short',color:'#a7a39b'},
  outfit:(tag,t)=>({torso:t<.99?['Bottom','Pants']:['Top','Shirt'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.69?['Top','Coat']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.12?['Shoes','Shoes']:['Bottom','Pants'],foot:['Shoes','Shoes']})[tag],
  dress(c){const {W}=c;boots(c,'Shoes',.1);const open=[HALF+.28,HALF+2*Math.PI-.28];
   c.shell('torso',.99,1.44,.022,'Top','Coat',{arc:open,sides:14});c.skirt(.99,.56,{grow:.026,flare:.06,garment:'Top',material:'Coat',arc:open});
   c.box('Top','Tie',c.point('torso',1.28,HALF,.006),[.035,.2,.008],c.weights('torso',1.28),{bevel:.3});
   for(const s of ['Left','Right'])c.band('arm'+s,.67,.04,.01,'Top','Coat');
   c.box('Top','Coat',c.point('torso',1.3,HALF-.5,.024),[.07,.08,.01],c.weights('torso',1.3),{bevel:.25});c.box('Gear','Metal',c.point('torso',1.33,HALF-.45,.03),[.008,.05,.008],c.weights('torso',1.33),{bevel:.3});
   const N=c.parts.neck,T=c.parts.torso,ring=[0,1,2,3,4,5,6].map(i=>{const th=-.2+i*(Math.PI+.4)/6;return {p:N.point(1.49,th+Math.PI,.022),w:N.key(1.49).weights}});
   c.cord('Gear','Steth',[{p:T.point(1.2,HALF-.18,.03),w:T.key(1.2).weights},{p:T.point(1.33,HALF-.3,.026),w:T.key(1.33).weights},...ring,{p:T.point(1.33,HALF+.3,.026),w:T.key(1.33).weights},{p:T.point(1.22,HALF+.2,.03),w:T.key(1.22).weights}],.007);
   c.ball('Gear','Metal',T.point(1.19,HALF-.18,.035),[.018,.018,.008],T.key(1.19).weights,{segments:8,rings:4});
   const F=c.parts.face;for(const x of [-1,1]){const e=c.point('head',F.eyeY,x>0?HALF-.42:HALF+.42,.012);c.tube('Body','Frame',V.add(e,[-.017,0,0]),V.add(e,[.017,0,0]),.017,.017,W({Head:1}),{sides:8,squash:.15})}
   c.box('Body','Frame',c.point('head',F.eyeY+.004,HALF,.016),[.025,.004,.004],W({Head:1}),{bevel:.3});
   const l=c.handAt('Left',-.07,-.05,.02);c.box('Tool','Board',l,[.2,.012,.26],W({LeftHand:1}),{bevel:.2});c.box('Tool','Paper',V.add(l,[0,.008,0]),[.17,.004,.22],W({LeftHand:1}),{bevel:.2});}},
 {id:'nurse',name:'Infirmière',base:'female',theme:'city',eyes:'#2b1d14',lips:'#8e4a44',
  materials:{Skin:'#8a5a3b',Scrubs:'#4fa39b',ScrubsDark:'#3f8780',Shoes:'#efebe3',Sole:'#c9c3b6',Badge:'#efe3c6',Watch:'#2a2c30'},
  hair:{style:'bun',color:'#1c1410'},
  outfit:(tag,t)=>({torso:['Top','Scrubs'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.3?['Top','Scrubs']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.1?['Body','Skin']:['Bottom','Scrubs'],foot:['Shoes','Shoes']})[tag],
  dress(c){const {W}=c;boots(c,'Shoes',.09);c.band('torso',.985,.03,.01,'Top','ScrubsDark');
   c.band('neck',1.375,.02,.008,'Top','ScrubsDark',{arc:[-HALF-.9,HALF-1.35]});
   for(const s of ['Left','Right'])c.band('arm'+s,.29,.03,.008,'Top','ScrubsDark');
   c.box('Top','ScrubsDark',c.point('torso',1.1,HALF+.5,.012),[.08,.09,.01],c.weights('torso',1.1),{bevel:.25});c.box('Top','Badge',c.point('torso',1.27,HALF-.5,.014),[.045,.06,.006],c.weights('torso',1.27),{bevel:.3});
   c.band('armLeft',.6,.025,.008,'Gear','Watch');
   c.shell('head',headFrac(c,.6),c.parts.head.keys.at(-1).t,.022,'Hat','Scrubs',{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,headFrac(c,.64+.05*Math.max(0,Math.sin(th))))});}},
 {id:'police-officer',name:'Policier',base:'male',theme:'city',eyes:'#2b1d14',
  materials:{Skin:'#c8946a',Uniform:'#2f4a78',Pants:'#1f2d4a',Shoes:'#1c1c1c',Sole:'#111111',Belt:'#1c1c1e',Cap:'#1f2d4a',Band:'#e8e6df',Visor:'#111214',Gold:metal('#d9a72e',.35,.6),Radio:'#2a2c30'},
  hair:{style:'short',color:'#2b2420'},
  outfit:(tag,t)=>({torso:t<.99?['Bottom','Pants']:['Top','Uniform'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.32?['Top','Uniform']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.12?['Shoes','Shoes']:['Bottom','Pants'],foot:['Shoes','Shoes']})[tag],
  dress(c){const {W}=c;boots(c,'Shoes',.1);c.band('neck',1.488,.035,.013,'Top','Uniform');
   for(const s of ['Left','Right'])c.band('arm'+s,.31,.03,.008,'Top','Uniform');
   c.band('torso',.985,.05,.022,'Gear','Belt');c.box('Gear','Belt',c.point('torso',.96,HALF+1.45,.03),[.06,.14,.09],W({Hips:1}),{bevel:.25});
   for(const th of [HALF-.9,HALF+.9,HALF-2.2])c.box('Gear','Belt',c.point('torso',.985,th,.03),[.06,.06,.04],W({Hips:1}),{bevel:.25});
   c.box('Top','Gold',c.point('torso',1.3,HALF-.5,.014),[.04,.05,.008],c.weights('torso',1.3),{bevel:.3});
   c.box('Gear','Radio',[.13,1.43,.08],[.04,.07,.025],W({Spine2:.6,LeftShoulder:.4}),{bevel:.25});
   for(const y of [1.32,1.22,1.12])c.box('Top','Pants',c.point('torso',y,HALF,.008),[.012,.012,.006],c.weights('torso',y),{bevel:.4});
   peakedCap(c,'Cap','Band','Visor');}},
 {id:'civilian-man',name:'Civil',base:'male',theme:'city',eyes:'#3f5a2e',
  materials:{Skin:'#e0b48c',Hoodie:'#5d6d7e',HoodieDark:'#4d5c6b',Jeans:'#3d5a86',JeansDark:'#33496d',Shoes:'#2f3237',Sole:'#e8e6df',Lace:'#e8e6df'},
  hair:{style:'short',color:'#5a3a22'},
  outfit:(tag,t)=>({torso:t<.975?['Bottom','Jeans']:['Top','Hoodie'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.66?['Top','Hoodie']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.12?['Shoes','Shoes']:['Bottom','Jeans'],foot:['Shoes','Shoes']})[tag],
  dress(c){const {W}=c;boots(c,'Shoes',.1);c.band('torso',.99,.04,.012,'Top','HoodieDark');
   for(const s of ['Left','Right']){c.band('arm'+s,.65,.035,.009,'Top','HoodieDark');c.band('leg'+s,.14,.04,.008,'Bottom','JeansDark')}
   c.box('Top','HoodieDark',c.point('torso',1.08,HALF,.016),[.2,.11,.014],c.weights('torso',1.08),{bevel:.25});
   c.ball('Top','Hoodie',[0,1.49,-.1],[.12,.07,.07],W({Spine2:.6,Neck:.4}),{segments:10,rings:5});c.band('neck',1.48,.05,.02,'Top','Hoodie');
   for(const x of [-.03,.03])c.tube('Top','Lace',c.point('torso',1.4,HALF+x*6,.025),c.point('torso',1.27,HALF+x*6,.02),.005,.005,c.weights('torso',1.33),{sides:4});}},
 {id:'farmer',name:'Agriculteur',base:'male',theme:'simulation',grip:'staff',eyes:'#3b4a5a',lips:'#8a5a48',
  materials:{Skin:'#b98458',Shirt:'#9c3b33',ShirtDark:'#7d2f29',Overalls:'#3f5f8f',Boots:'#4a3a22',Sole:'#2a2018',Straw:'#d8bf6a',StrawDark:'#b89a48',Wood:'#8a5a32',Metal:metal('#8d939a',.45,.5),Brass:metal('#c9a23a',.35,.6)},
  hair:{style:'short',color:'#6b4a2b',beard:.008},
  outfit:(tag,t)=>({torso:t<1.0?['Bottom','Overalls']:['Top','Shirt'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.47?['Top','Shirt']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.3?['Shoes','Boots']:['Bottom','Overalls'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots');
   for(const s of ['Left','Right']){c.band('arm'+s,.46,.05,.013,'Top','Shirt');c.band('arm'+s,.2,.01,.004,'Top','ShirtDark');c.band('arm'+s,.36,.01,.004,'Top','ShirtDark')}
   for(const y of [1.12,1.24,1.36])c.band('torso',y,.012,.004,'Top','ShirtDark',{arc:[HALF+1.1,HALF+2*Math.PI-1.1]});
   c.shell('torso',.99,1.27,.014,'Bottom','Overalls',{arc:[HALF-.95,HALF+.95],sides:8});c.box('Bottom','Overalls',c.point('torso',1.17,HALF,.016),[.1,.08,.01],c.weights('torso',1.17),{bevel:.25});
   const T=c.parts.torso;for(const x of [-1,1]){c.cord('Bottom','Overalls',[[1.26,HALF-x*.6],[1.38,HALF-x*.85],[1.44,HALF-x*1.25],[1.38,-HALF+x*.6],[1.1,-HALF+x*.35]].map(([t,th])=>({p:T.point(t,th,.016),w:T.key(t).weights})),.012);c.box('Bottom','Brass',T.point(1.26,HALF-x*.6,.02),[.02,.02,.008],T.key(1.26).weights,{bevel:.3})}
   brimHat(c,'Straw',{brim:.27,crown:.13,height:.11});c.band('head',headFrac(c,.7),.02,.03,'Hat','StrawDark',{sides:16});
   c.pole('Right',-.88,.85,{r:.02});const top=c.gripAt('Right',.85);for(const dx of [-.07,0,.07])c.tube('Tool','Metal',V.add(top,[dx,0,0]),V.add(top,[dx,0,.25]),.008,.004,c.W({RightHand:1}),{sides:4});
   c.box('Tool','Metal',V.add(top,[0,0,-.01]),[.17,.03,.03],c.W({RightHand:1}),{bevel:.3});}},
 // ---------------------------------------------------------------- Aventure, RPG, survie
 {id:'adventurer',name:'Aventurier',base:'male',theme:'adventure',eyes:'#3b2a1c',
  materials:{Skin:'#c99a6e',Shirt:'#e3d6b8',Jacket:'#6b3f22',JacketDark:'#55321a',Pants:'#8a7a58',Boots:'#3f2a1a',Sole:'#231812',Hat:'#5a3e28',HatBand:'#2a1d14',Leather:'#7a4b2a',Whip:'#4a3220',Brass:metal('#c9a23a',.35,.6)},
  hair:{style:'short',color:'#4a3220',beard:.006},
  outfit:(tag,t)=>({torso:t<.985?['Bottom','Pants']:['Top','Shirt'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.69?['Top','Jacket']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.36?['Shoes','Boots']:['Bottom','Pants'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots',.36);const open=[HALF+.3,HALF+2*Math.PI-.3];
   c.shell('torso',.97,1.445,.022,'Top','Jacket',{arc:open,sides:14});c.band('torso',.985,.04,.026,'Top','JacketDark',{arc:open,sides:14});
   for(const s of ['Left','Right'])c.band('arm'+s,.68,.04,.01,'Top','JacketDark');
   c.band('neck',1.485,.04,.02,'Top','JacketDark',{arc:[-HALF-1.2,HALF-.9]});c.band('torso',.96,.035,.012,'Gear','Leather');
   const T=c.parts.torso;c.cord('Gear','Leather',[[1.4,.9],[1.25,1.3],[1.1,1.75],[.98,2.2]].map(([t,th])=>({p:T.point(t,th,.03),w:T.key(t).weights})).reverse().concat([{p:[.11,1.47,-.02],w:W({Spine2:.6,LeftShoulder:.4})},...[[1.36,-.75],[1.2,-1.2],[1.04,-1.7],[.96,-2.2]].map(([t,th])=>({p:T.point(t,th,.03),w:T.key(t).weights}))]),.01);
   c.box('Gear','Leather',[-.19,.9,.02],[.06,.17,.22],W({Hips:1}),{bevel:.2});c.box('Gear','Brass',[-.222,.93,.02],[.006,.03,.03],W({Hips:1}),{bevel:.3});
   const hip=c.point('torso',.92,HALF-1.25,.05);for(let k=0;k<3;k++){const r=.065-k*.006,ring=Array.from({length:13},(_,j)=>{const a=j/12*Math.PI*2;return {p:V.add(hip,[.008*k,.02+Math.sin(a)*r,Math.cos(a)*r]),w:W({Hips:1})}});c.cord('Gear','Whip',ring,.009,{sides:5})}
   brimHat(c,'Hat',{brim:.2,crown:.12,height:.1,frac:.66});c.band('head',headFrac(c,.7),.02,.032,'Hat','HatBand',{sides:16});}},
 {id:'explorer',name:'Exploratrice',base:'female',theme:'adventure',eyes:'#3f5a2e',lips:'#a8564e',
  materials:{Skin:'#d9a77f',Shirt:'#bba77a',ShirtDark:'#a28f64',Shorts:'#8a7a58',Socks:'#e3d6b8',Boots:'#5a3e22',Sole:'#2a2018',Helmet:'#e3d6b8',HelmetBand:'#8a7a58',Pack:'#6b5a3a',Strap:'#4a3a22',Map:'#e8dcb8',Brass:metal('#c9a23a',.35,.6)},
  hair:{style:'ponytail',color:'#8a5a2b'},
  outfit:(tag,t)=>({torso:t<.975?['Bottom','Shorts']:['Top','Shirt'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.4?['Top','Shirt']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.25?['Shoes','Boots']:t<.33?['Bottom','Socks']:t<.6?['Body','Skin']:['Bottom','Shorts'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots',.25);for(const s of ['Left','Right']){c.band('arm'+s,.39,.045,.012,'Top','ShirtDark');c.band('leg'+s,.6,.04,.012,'Bottom','Shorts');c.band('leg'+s,.32,.025,.006,'Bottom','Socks')}
   c.band('neck',1.38,.035,.012,'Top','ShirtDark',{arc:[-HALF-1.1,HALF-.95]});c.band('torso',.975,.035,.012,'Gear','Strap');
   for(const x of [-1,1])c.box('Top','ShirtDark',c.point('torso',1.25,HALF-x*.5,.012),[.06,.06,.01],c.weights('torso',1.25),{bevel:.25});
   c.box('Gear','Pack',[0,1.15,-.17],[.26,.36,.14],W({Spine2:.5,Spine1:.5}),{bevel:.25});c.tube('Gear','Strap',[-.12,1.3,-.25],[.12,1.3,-.25],.05,.05,W({Spine2:1}),{sides:8});
   for(const x of [-1,1])c.cord('Gear','Strap',[{p:[x*.09,1.33,-.12],w:W({Spine2:1})},{p:[x*.1,1.38,.0],w:W({Spine2:1})},{p:c.point('torso',1.2,HALF-x*.5,.016),w:c.weights('torso',1.2)}],.01);
   const top=c.parts.head.keys.at(-1).t,y0=headFrac(c,.63);c.tube('Hat','Helmet',[0,y0,-.005],[0,y0+.015,-.005],.17,.17,W({Head:1}),{sides:18,squash:1.15});
   c.shell('head',headFrac(c,.6),top,.035,'Hat','Helmet',{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,headFrac(c,.64))});c.band('head',headFrac(c,.69),.025,.04,'Hat','HelmetBand',{sides:16});
   const l=c.handAt('Left',-.07,-.05,.02);c.box('Tool','Map',l,[.2,.006,.15],W({LeftHand:1}),{bevel:.2});}},
 {id:'archer',name:'Archère',base:'female',theme:'rpg',eyes:'#3f5a2e',lips:'#b5585a',
  materials:{Skin:'#e8c09a',Tunic:'#4d6b3a',TunicDark:'#3e5730',Leggings:'#5a4632',Boots:'#4a3424',Sole:'#2a2018',Hood:'#3a5230',Leather:'#7a4b2a',Bow:'#6b4a2b',String:'#e8e0c8',Feather:'#e8e6df',Metal:metal('#8d939a',.45,.5)},
  hair:{style:'long',color:'#d9b45a'},
  outfit:(tag,t)=>({torso:t<.97?['Bottom','Leggings']:['Top','Tunic'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.5?['Top','Tunic']:['Body','Skin'],hand:['Body','Skin'],
   leg:t<.4?['Shoes','Boots']:['Bottom','Leggings'],foot:['Shoes','Boots']})[tag],
  dress(c){const {W}=c;boots(c,'Boots',.4);for(const s of ['Left','Right']){c.band('leg'+s,.4,.04,.012,'Shoes','Leather');c.band('arm'+s,.49,.03,.01,'Top','TunicDark')}
   c.skirt(.97,.7,{grow:.02,flare:.07,garment:'Top',material:'Tunic'});c.band('torso',.985,.04,.018,'Gear','Leather');c.box('Gear','Metal',c.point('torso',.985,HALF,.02),[.035,.03,.008],W({Hips:1}),{bevel:.3});
   c.band('armLeft',.6,.12,.012,'Gear','Leather');
   c.shell('head',c.parts.head.keys[0].t+.03,c.parts.head.keys.at(-1).t,.03,'Hat','Hood',{arc:[HALF+.85,HALF+2*Math.PI-.85],capEnd:true,sides:16});
   c.skirt(1.36,.85,{grow:.04,flare:.06,garment:'Gear',material:'Hood',arc:[Math.PI+.35,2*Math.PI-.35],sides:10,weights:s=>W({Spine2:1-s,Spine1:s*.6,Spine:s*.4}),minWidth:.1});
   c.band('neck',1.4,.05,.03,'Gear','Hood');
   // Quiver on the back with arrows, bow slung across the back.
   const q0=[.09,1.02,-.17],q1=[-.07,1.42,-.19],wq=W({Spine1:.5,Spine2:.5});c.tube('Gear','Leather',q0,q1,.045,.05,wq,{sides:8});
   for(const [dx,dz] of [[0,0],[.02,.02],[-.02,.015],[.01,-.02]]){const a=V.add(q1,[dx-.01,-.02,dz]),b=V.add(a,[-.04,.16,-.005]);c.tube('Gear','Bow',a,b,.005,.005,wq,{sides:4});c.box('Gear','Feather',V.add(b,[-.006,-.03,0]),[.012,.05,.02],wq,{bevel:.3,rotate:[0,0,14]})}
   const bow=[[-.2,1.48,-.2],[-.12,1.34,-.25],[0,1.17,-.26],[.12,1.0,-.24],[.2,.86,-.2]].map(p=>({p,w:W({Spine2:.5,Spine1:.5})}));c.cord('Gear','Bow',bow,.012,{sides:5});
   c.tube('Gear','String',bow[0].p,bow[4].p,.003,.003,W({Spine2:.5,Spine1:.5}),{sides:3});}},
 {id:'mage',name:'Mage',base:'male',theme:'rpg',grip:'staff',eyes:'#3b4a5a',
  materials:{Skin:'#e0b48c',Robe:'#4b3a8c',RobeDark:'#3a2d6e',Trim:metal('#d9a72e',.35,.6),Rope:'#c9a84a',Shoes:'#4a3424',Sole:'#2a2018',Wood:'#6b4a2b',Crystal:{color:'#7fe3f5',roughness:.15,metallic:.1}},
  hair:{style:'long',color:'#e6e2d6',beard:.014,longBeard:.2},
  outfit:(tag,t)=>({torso:['Top','Robe'],neck:['Body','Skin'],head:['Body','Skin'],arm:t<.66?['Top','Robe']:['Body','Skin'],hand:['Body','Skin'],leg:['Bottom','RobeDark'],foot:['Shoes','Shoes']})[tag],
  dress(c){const {W}=c;boots(c,'Shoes',.08);
   c.skirt(1.0,.05,{grow:.02,flare:.17,garment:'Top',material:'Robe',minWidth:.22});c.band('torso',1.0,.035,.03,'Gear','Rope');
   for(const s of ['Left','Right']){c.band('arm'+s,.6,.12,.03,'Top','Robe');c.band('arm'+s,.655,.025,.034,'Top','Trim')}
   c.box('Top','Trim',c.point('torso',1.2,HALF,.008),[.03,.42,.008],c.weights('torso',1.2),{bevel:.3});
   brimHat(c,'Robe',{brim:.26,crown:.14,height:.32,frac:.62,pointed:.12});c.band('head',headFrac(c,.66),.03,.05,'Hat','RobeDark',{sides:16});
   c.pole('Right',-.88,1.0,{r:.018,r1:.024});const top=c.gripAt('Right',1.0);c.ball('Tool','Crystal',V.add(top,[0,0,.07]),[.04,.04,.06],W({RightHand:1}),{segments:8,rings:5});
   for(const dx of [-1,1])c.tube('Tool','Wood',V.add(top,[dx*.02,0,-.02]),V.add(top,[dx*.05,0,.08]),.012,.006,W({RightHand:1}),{sides:5});}},
 {id:'zombie',name:'Zombie',base:'male',theme:'survival',grip:'zombie',eyes:'#c9c27a',lips:'#4a2e2a',
  materials:{Skin:'#8fa77a',Shirt:'#7d6b55',ShirtDark:'#5e4e3e',Pants:'#4b5160',Shoes:'#3b3530',Sole:'#262220',Blood:'#5a1e1c',Bone:'#d8d0b8'},
  hair:{style:'crop',color:'#3d3a2e'},
  outfit:(tag,t,side)=>({torso:t<.975?['Bottom','Pants']:['Top','Shirt'],neck:['Body','Skin'],head:['Body','Skin'],arm:side==='Left'?(t<.27?['Top','Shirt']:['Body','Skin']):(t<.6?['Top','Shirt']:['Body','Skin']),hand:['Body','Skin'],
   leg:t<.11?['Shoes','Shoes']:side==='Right'&&t<.36?['Body','Skin']:['Bottom','Pants'],foot:['Shoes','Shoes']})[tag],
  dress(c){const {W}=c;boots(c,'Shoes',.1);
   for(const [y,th,sz] of [[1.15,HALF+.3,[.08,.1]],[1.3,HALF-.6,[.06,.07]],[1.05,-HALF+.4,[.1,.08]]])c.box('Top','Blood',c.point('torso',y,th,.006),[sz[0],sz[1],.006],c.weights('torso',y),{bevel:.4,rotate:[0,0,20]});
   for(const th of [HALF-.4,HALF+.9,-HALF])c.box('Top','ShirtDark',c.point('torso',1.0,th,.008),[.05,.04,.012],c.weights('torso',1.0),{bevel:.2,rotate:[0,0,35]});
   c.band('armLeft',.26,.03,.01,'Top','ShirtDark');c.band('legRight',.37,.03,.01,'Bottom','Pants');
   c.box('Body','Bone',c.point('legRight',.25,HALF,.004),[.02,.04,.01],c.weights('legRight',.25),{bevel:.4});c.box('Body','Blood',c.point('head',headFrac(c,.72),HALF-.4,.002),[.03,.04,.006],W({Head:1}),{bevel:.4});}},
 {id:'robot',name:'Robot humanoïde',base:'male',theme:'action',face:false,
  materials:{Plate:metal('#c9ced4',.35,.55),Dark:metal('#3c4148',.5,.4),Joint:metal('#6b737c',.45,.5),Glow:{color:'#59d6ff',roughness:.2,metallic:0},Warn:'#e0b832'},
  outfit:(tag,t)=>({torso:t<1.0?['Bottom','Dark']:['Armor','Plate'],neck:['Body','Dark'],head:['Body','Dark'],arm:t<.4?['Body','Dark']:['Armor','Plate'],hand:['Gloves','Dark'],
   leg:t<.5?['Armor','Plate']:['Body','Dark'],foot:['Shoes','Plate']})[tag],
  dress(c){const {W}=c;
   c.shell('torso',1.03,1.43,.03,'Armor','Plate',{sides:14});c.shell('torso',.88,1.02,.03,'Armor','Joint');
   c.ball('Armor','Glow',c.point('torso',1.27,HALF,.032),[.045,.045,.015],c.weights('torso',1.27),{segments:10,rings:5});
   c.box('Armor','Dark',c.point('torso',1.12,HALF,.032),[.16,.012,.006],c.weights('torso',1.12),{bevel:.3});c.box('Armor','Warn',c.point('torso',1.06,HALF,.032),[.12,.02,.006],c.weights('torso',1.06),{bevel:.3});
   for(const s of ['Left','Right']){const x=s==='Left'?1:-1;
    c.ball('Armor','Plate',[x*.2,1.46,-.02],[.1,.08,.1],W({[s+'Shoulder']:.3,[s+'Arm']:.7}),{segments:10,rings:5});
    c.ball('Armor','Joint',c.point('arm'+s,.46,HALF,-.01),[.05,.05,.05],c.weights('arm'+s,.46),{segments:8,rings:5});
    c.shell('arm'+s,.24,.38,.02,'Armor','Plate');c.ball('Armor','Joint',c.point('leg'+s,.52,HALF,-.02),[.065,.065,.065],c.weights('leg'+s,.52),{segments:8,rings:5});
    c.shell('leg'+s,.62,.88,.02,'Armor','Plate');c.box('Shoes','Dark',[x*.095,.012,.045],[.11,.024,.26],W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.3})}
   const H=c.parts.head,top=H.keys.at(-1).t;c.shell('head',H.keys[0].t+.02,top,.02,'Hat','Plate',{capEnd:true,sides:14,arc:[HALF+.75,HALF+2*Math.PI-.75]});
   c.box('Hat','Glow',c.point('head',headFrac(c,.5),HALF,.012),[.14,.035,.02],W({Head:1}),{bevel:.4});
   for(const x of [-1,1]){c.tube('Hat','Joint',c.point('head',headFrac(c,.5),x>0?0:Math.PI,.015),c.point('head',headFrac(c,.5),x>0?0:Math.PI,.04),.03,.03,W({Head:1}),{sides:8})}
   c.tube('Hat','Dark',[.04,top+.01,-.02],[.04,top+.12,-.03],.006,.006,W({Head:1}),{sides:4});c.ball('Hat','Glow',[.04,top+.125,-.03],[.012,.012,.012],W({Head:1}),{segments:6,rings:4});}},
];
