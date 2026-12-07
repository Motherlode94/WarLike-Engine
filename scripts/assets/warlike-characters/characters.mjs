// WarLike Originals characters. Four prototypes for art validation: soldier, civilian woman, worker, knight.
// Garments (mesh nodes): Body, Hair, Top, Bottom, Shoes, Gloves, Hat, Gear, Armor, Weapon/Tool. Each can be
// hidden or recoloured on its own; all share one skeleton and one set of animations.
import {V} from './mesh.mjs';
import {headFrac} from './builder.mjs';
const HALF=Math.PI/2;
const metal=(color,roughness=.42,metallic=.5)=>({color,metallic,roughness});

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
   // Rifle in the right hand, as a real pistol grip: the grip runs through the fist across the palm (thumb
   // side up), the receiver sits above the index finger, the barrel follows the fingers and the stock the
   // forearm. Hand frame in T-pose: fingers -X, palm -Y, thumb +Z (the rifle's top). See rifle-grip.mjs.
   const h=c.sk.pos('RightHand'),w=W({RightHand:1}),G='Weapon',R=(x,y,z)=>[h[0]+x,h[1]+y,h[2]+z];
   c.mesh.material('Gun','#2c2e31',{roughness:.55,metallic:.35});c.mesh.material('GunWood','#5b3d26');
   c.box(G,'Gun',R(-.072,-.04,.005),[.032,.032,.11],w,{bevel:.25,rotate:[0,-14,0]});
   c.box(G,'Gun',R(-.12,-.035,.085),[.36,.048,.07],w,{bevel:.2});
   c.box(G,'Gun',R(-.38,-.035,.085),[.18,.046,.058],w,{bevel:.3});
   c.tube(G,'Gun',R(-.47,-.035,.092),R(-.66,-.035,.092),.011,.011,w,{sides:6});c.tube(G,'Gun',R(-.64,-.035,.092),R(-.68,-.035,.092),.017,.017,w,{sides:6});
   c.box(G,'Gun',R(-.2,-.035,.015),[.05,.034,.1],w,{bevel:.2,rotate:[0,-12,0]});
   c.box(G,'GunWood',R(.14,-.035,.072),[.2,.042,.085],w,{bevel:.25});
   c.box(G,'Gun',R(-.16,-.035,.13),[.08,.022,.024],w,{bevel:.25});}},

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
];
