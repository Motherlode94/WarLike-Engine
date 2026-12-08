// WarLike Originals · Forces armées: seven fictional armies × sixteen roles, built on the shared humanoid
// (same skeleton, sockets and clips as characters.mjs). An army is a kit: helmet, soft headgear, body
// armour, pack, rifle family, camouflage pattern and four palettes (forest, desert, urban, winter).
// A role is a loadout on top of the kit. Everything is fictional video-game equipment.
import {V} from './mesh.mjs';
import {headFrac} from './builder.mjs';
const HALF=Math.PI/2,PI=Math.PI;
// Extra detail for the standalone equipment props (buckles, knobs, straps on the pack itself). It is only built
// when the build asks for it, on a second pass used for the props: the soldiers' own files never contain it.
let GEAR_DETAIL=false;export const setGearDetail=on=>{GEAR_DETAIL=!!on};const fine=fn=>{if(GEAR_DETAIL)fn()};
const metal=(color,roughness=.5,metallic=.4)=>({color,metallic,roughness});

// ---------------------------------------------------------------- Camouflage
// Smooth 3D value noise sampled at the centre of every quad of the uniform: patches are real
// material regions (Camo1..Camo4), so a palette swap recolours the whole uniform.
const hash=(x,y,z,s)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1440662683)^Math.imul(s,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
const noise=(p,f,s)=>{const q=p.map((v,i)=>v*f[i]+100),i0=q.map(Math.floor),t=q.map((v,i)=>{const u=v-i0[i];return u*u*(3-2*u)});let out=0;
 for(let c=0;c<8;c++){const d=[c&1,c>>1&1,c>>2&1];out+=hash(i0[0]+d[0],i0[1]+d[1],i0[2]+d[2],s)*d.reduce((w,b,i)=>w*(b?t[i]:1-t[i]),1)}return out};
const camoPicker=({f,seed,cut=.52,spot=.66})=>mid=>{if(!mid)return 'Camo1';
 if(noise(mid,f,seed)>cut)return noise(mid,f.map(v=>v*1.7),seed+9)>.5?'Camo2':'Camo3';
 return noise(mid,f.map(v=>v*2.6),seed+21)>spot?'Camo4':'Camo1'};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>hex(rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*t));
// Environment palettes [base, patch, patch, spot]; every army tints them towards its own colour.
const ENVIRONMENTS={forest:['#5c6a3d','#3c4a2b','#86794c','#23281d'],desert:['#c0a777','#9b7f55','#dccb9f','#75613f'],urban:['#777c80','#52575c','#9da2a6','#2f3337'],winter:['#e4e7e6','#b7bfc1','#f6f7f6','#87918f']};
export const ENVIRONMENT_NAMES={forest:'forêt',desert:'désert',urban:'urbain',winter:'hiver'};
export const palette=(army,env)=>ENVIRONMENTS[env].map((c,i)=>mix(c,army.tint,env==='winter'?(i===3?.3:.06):army.tintAmount??.22));

// ---------------------------------------------------------------- Body units (male ↔ female base)
const LAND=[[.84,.79],[.97,.91],[1.1,1.02],[1.34,1.22],[1.43,1.34],[1.5,1.395],[1.6,1.485]];
function units(c){const fem=c.sk.base==='female';
 const Y=y=>{if(!fem)return y;let i=1;while(i<LAND.length-1&&LAND[i][0]<y)i++;const [a,b]=[LAND[i-1],LAND[i]];return b[1]+(y-b[0])*(b[1]-a[1])/(b[0]-a[0])};
 return {fem,Y,A:t=>fem?t*.9034:t,L:t=>fem?t*.923:t,sx:fem?.9:1,hf:f=>headFrac(c,f),head:c.W({Head:1}),
  back:(y,grow=0)=>c.point('torso',Y(y),-HALF,grow)[2],front:(y,grow=0)=>c.point('torso',Y(y),HALF,grow)[2]}}

// ---------------------------------------------------------------- Long guns (right hand, pistol grip)
// Same layout as the rifle of characters.mjs, so the two-handed holds of rifle-grip.mjs fit: butt at
// x=+.24, grip at -.07, handguard from -.29 to -.47 (hand frame: fingers -X, palm -Y, thumb +Z).
export function gun(c,style,{suppressed=false}={}){
 // The gun is skinned to Prop_Weapon (a bone resting on the right hand) so clips can sling or drop it.
 const h=c.sk.pos('RightHand'),w=c.sk.byShort.Prop_Weapon?{Prop_Weapon:1}:c.W({RightHand:1}),G='Weapon',R=(x,y,z)=>[h[0]+x,h[1]+y,h[2]+z],y=-.035;
 const B=(m,x,z,size,o={})=>c.box(G,m,R(x,y+(o.dy||0),z),size,w,{bevel:o.bevel??.22,rotate:o.rotate});
 const T=(m,x0,x1,z,r,o={})=>c.tube(G,m,R(x0,y+(o.dy||0),z),R(x1,y+(o.dy||0),z),r,o.r1??r,w,{sides:o.sides??6});
 c.box(G,'Gun',R(-.072,-.04,.005),[.032,.032,.11],w,{bevel:.25,rotate:[0,-14,0]});
 let muzzle=-.66,barrel=.011;
 if(style==='ak'){B('Gun',-.12,.085,[.36,.046,.066]);B('GunFurniture',-.38,.08,[.17,.05,.058],{bevel:.3});B('GunFurniture',.14,.068,[.2,.04,.082],{bevel:.25});
  B('Gun',-.2,.022,[.05,.03,.09],{rotate:[0,-14,0]});B('Gun',-.228,-.045,[.046,.03,.075],{rotate:[0,-34,0]});
  T('Gun',-.3,-.52,.118,.009);B('Gun',-.6,.115,[.018,.014,.04]);B('Gun',-.2,.124,[.05,.02,.016])}
 if(style==='bullpup'){B('Gun',.03,.085,[.46,.05,.085]);B('GunFurniture',.252,.08,[.03,.052,.1],{bevel:.3});B('Gun',.09,.012,[.05,.032,.11],{rotate:[0,-8,0]});
  B('GunFurniture',-.33,.082,[.26,.05,.064],{bevel:.3});B('Gun',-.14,.158,[.24,.018,.018],{bevel:.3});for(const x of [-.04,-.24])B('Gun',x,.138,[.02,.018,.04]);muzzle=-.6}
 if(style==='carbine'||style==='dmr'){B('Gun',-.12,.088,[.34,.046,.07]);B('GunFurniture',-.38,.088,[.2,.05,.056],{bevel:.18});B('Gun',-.27,.128,[.44,.02,.012],{bevel:.3});
  B('Gun',-.2,.008,[.05,.03,style==='dmr'?.085:.12],{rotate:[0,-6,0]});
  if(style==='carbine'){T('Gun',.04,.2,.09,.014);B('GunFurniture',.218,.072,[.05,.04,.1],{bevel:.3});B('Gun',-.14,.156,[.07,.034,.042],{bevel:.3});c.tube(G,'Lens',R(-.176,y,.158),R(-.18,y,.158),.014,.014,w,{sides:6})}
  else{B('GunFurniture',.14,.07,[.2,.042,.085],{bevel:.25});B('GunFurniture',.13,.122,[.1,.03,.03],{bevel:.4});T('Gun',-.02,-.3,.162,.021,{sides:8});T('Gun',-.3,-.34,.162,.027,{sides:8});c.tube(G,'Lens',R(-.34,y,.162),R(-.345,y,.162),.025,.025,w,{sides:8});
   for(const x of [-.08,-.24])B('Gun',x,.14,[.022,.02,.022]);for(const s of [-1,1])c.tube(G,'Gun',R(-.5,y+s*.014,.07),R(-.34,y+s*.026,.058),.006,.006,w,{sides:4});muzzle=-.86}}
 if(style==='lmg'){B('Gun',-.12,.085,[.36,.066,.085]);B('Gun',-.15,-.01,[.12,.075,.1],{dy:-.02});B('Gun',-.17,.14,[.16,.05,.02],{bevel:.3});B('GunFurniture',-.38,.082,[.18,.062,.066],{bevel:.3});
  B('GunFurniture',.14,.07,[.2,.042,.09],{bevel:.25});T('Gun',-.22,-.3,.165,.008);for(const s of [-1,1])c.tube(G,'Gun',R(-.52,y+s*.012,.065),R(-.35,y+s*.032,.05),.007,.007,w,{sides:4});muzzle=-.76;barrel=.016}
 // Revolving grenade launcher: fat barrel, six-chamber drum, folding sight.
 if(style==='gl'){B('Gun',-.1,.085,[.3,.05,.07]);T('Gun',-.17,-.31,.062,.05,{sides:10});for(const x of [-.19,-.24,-.29])T('GunFurniture',x,x-.012,.062,.052,{sides:10});B('GunFurniture',.14,.072,[.2,.04,.085],{bevel:.25});
  B('GunFurniture',-.4,.03,[.04,.036,.1],{bevel:.3});B('Gun',-.12,.142,[.07,.02,.045],{bevel:.3,rotate:[0,-20,0]});B('Gun',-.4,.09,[.16,.05,.05],{bevel:.3});muzzle=-.54;barrel=.026}
 // Heavy machine gun: long receiver, feed cover, ammunition box, finned barrel, bipod.
 if(style==='hmg'){B('Gun',-.14,.09,[.44,.075,.1]);B('Gun',-.16,.152,[.22,.06,.022],{bevel:.3});B('GunFurniture',-.16,-.005,[.15,.1,.13],{dy:-.055,bevel:.2});B('GunFurniture',.17,.075,[.18,.046,.1],{bevel:.25});
  T('Gun',-.2,-.36,.185,.008);for(const x of [-.2,-.36])B('Gun',x,.165,[.014,.014,.04]);T('Gun',-.36,-.62,.092,.03,{sides:8});for(const x of [-.4,-.46,-.52,-.58])T('GunFurniture',x,x-.012,.092,.036,{sides:8});
  for(const s of [-1,1])c.tube(G,'Gun',R(-.66,y+s*.014,.06),R(-.46,y+s*.04,.042),.008,.008,w,{sides:4});muzzle=-.94;barrel=.018}
 T('Gun',-.47,muzzle,.092,barrel);T('Gun',muzzle+.02,muzzle-.025,.092,barrel+.007);
 if(suppressed)T('Gun',muzzle+.06,muzzle-.11,.092,.022,{sides:8});
}
// A shoulder-fired tube slung across the back (fictional, non functional): anti-tank or anti-air.
function launcher(c,u,kind){const w=c.W({Spine2:.6,Spine1:.4}),z=u.back(1.3,.05)-.12,at=kind==='at';
 const a=[-.2*u.sx,u.Y(.98),z],b=[.26*u.sx,u.Y(1.5)+(at?.16:.34),z],d=V.norm(V.sub(b,a)),P=t=>V.add(a,V.mul(V.sub(b,a),t));
 c.tube('Gear','Launcher',a,b,at?.046:.04,at?.046:.04,w,{sides:10});
 c.tube('Gear','LauncherDark',V.sub(a,V.mul(d,.05)),a,at?.07:.045,at?.05:.045,w,{sides:10});c.tube('Gear','LauncherDark',b,V.add(b,V.mul(d,at?.07:.03)),at?.05:.045,at?.062:.05,w,{sides:10});
 c.box('Gear','LauncherDark',V.add(P(.42),[0,0,-.06]),[.05,.09,.05],w,{bevel:.25,rotate:[0,0,-40]});c.box('Gear','LauncherDark',V.add(P(.6),[0,0,-.065]),[.045,.06,.07],w,{bevel:.3,rotate:[0,0,-40]});
 if(!at){c.tube('Gear','LauncherDark',V.add(P(.72),[0,-.03,-.07]),V.add(P(.72),[0,.03,-.07]),.03,.03,w,{sides:8});c.box('Gear','Lens',V.add(P(.82),[0,0,-.06]),[.07,.05,.012],w,{bevel:.3,rotate:[0,0,-40]})}
 for(const t of [.2,.8])c.tube('Gear','Webbing',V.sub(P(t),V.mul(d,.012)),V.add(P(t),V.mul(d,.012)),at?.05:.044,at?.05:.044,w,{sides:10});
}

// ---------------------------------------------------------------- Headgear
function chinstrap(c,u,grow=.008){const y=c.parts.face.mouthY-.05,pts=[-.15,.35,.85,HALF,PI-.85,PI-.35,PI+.15].map((th,i)=>({p:c.point('head',i===0||i===6?u.hf(.5):i===3?c.parts.head.keys[0].t+.012:u.hf(i===1||i===5?.3:.14),th,grow),w:u.head}));
 void y;c.cord('Hat','Webbing',pts,.006,{sides:4})}
function helmet(c,u,o,material){const top=c.parts.head.keys.at(-1).t,{hf}=u,r=o.rim,g=o.grow??.03;
 const rim=th=>{const s=Math.sin(th);return r.side+(r.front-r.side)*Math.max(0,s)**1.5+(r.back-r.side)*Math.max(0,-s)**1.5+(r.ear||0)*Math.abs(Math.cos(th))**8};
 c.shell('head',hf(Math.min(r.side,r.back)-.02),top,g,'Hat',material,{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,hf(rim(th)))});
 if(o.brim)c.tube('Hat','Helmet',[0,hf(r.side+.015),-.005],[0,hf(r.side+.04),-.005],.118+g+o.brim,.112+g,u.head,{sides:16,squash:1.12});
 if(o.band)c.band('head',hf(.73),.014,g+.004,'Hat','Webbing',{sides:16});
 if(o.goggles){c.band('head',hf(.8),.012,g+.004,'Hat','Webbing',{sides:16});c.band('head',hf(.8),.04,g+.01,'Hat','Lens',{arc:[HALF-.62,HALF+.62],sides:6})}
 if(o.rails)worn(c,()=>{for(const x of [-1,1])c.box('Hat','Webbing',c.point('head',hf(.72),x>0?.12:PI-.12,g+.004),[.012,.022,.085],u.head,{bevel:.3})});
 if(o.shroud)c.box('Hat','Webbing',c.point('head',hf(.82),HALF,g+.002),[.045,.04,.014],u.head,{bevel:.25,rotate:[-20,0,0]});
 if(o.nvg){const p=c.point('head',hf(.9),HALF,g+.012);c.box('Hat','Webbing',V.add(p,[0,.01,0]),[.04,.03,.04],u.head,{bevel:.3});for(const x of [-1,1]){c.tube('Hat','Gun',V.add(p,[x*.03,.02,-.005]),V.add(p,[x*.03,.075,.035]),.017,.02,u.head,{sides:8});c.tube('Hat','Lens',V.add(p,[x*.03,.075,.035]),V.add(p,[x*.03,.079,.038]),.016,.016,u.head,{sides:8})}}
 if(o.earcups)worn(c,()=>{for(const x of [-1,1]){const e=c.point('head',c.parts.face.ear[1],x>0?0:PI,.014);c.ball('Hat','Webbing',e,[.02,.042,.036],u.head,{segments:8,rings:5});
  if(x>0){const m=c.point('head',c.parts.face.mouthY,HALF-.5,.03);c.cord('Hat','Webbing',[{p:V.add(e,[.01,-.03,.02]),w:u.head},{p:V.add(m,[.02,-.01,-.02]),w:u.head},{p:m,w:u.head}],.004,{sides:4});c.ball('Hat','Webbing',m,[.01,.008,.008],u.head,{segments:6,rings:3})}}});
 if(o.flap)c.shell('head',hf(.2),hf(r.back+.02),g*.6,'Hat',material,{arc:[-HALF-1.25,-HALF+1.25],sides:10});
 if(o.mandible)c.shell('head',hf(.04),hf(.36),g,'Hat','Helmet',{arc:[HALF-1.3,HALF+1.3],sides:10});
 if(o.ridges)for(const x of [-.05,0,.05])c.cord('Hat','Webbing',[.66,.84,.97,.9,.7].map((f,i)=>({p:V.add(c.point('head',hf(f),i<2?HALF:i===2?HALF:-HALF,i===2?g+.02:g+.004),[x*(i===2?.6:1),0,i===2?-.11:0]),w:u.head})),.013,{sides:5});
 if(o.cateyes)for(const x of [-1,1])c.box('Hat','Insignia',c.point('head',hf(.73),-HALF+x*.2,g+.006),[.022,.012,.006],u.head,{bevel:.3});
 if(o.chinstrap!==false)worn(c,()=>chinstrap(c,u));
 fine(()=>{const edge=th=>hf(rim(th))+.012;
  // On the prop the chin strap hangs from the shell itself (two side straps meeting at a buckle), and the rails sit on the shell.
  if(o.chinstrap!==false){const a=c.point('head',edge(0),0,g*.5),b=c.point('head',edge(PI),PI,g*.5),low=Math.min(a[1],b[1])-.13,fa=c.point('head',edge(.9),.9,g*.5),fb=c.point('head',edge(PI-.9),PI-.9,g*.5);
   c.cord('Hat','Webbing',[a,[a[0]*.86,low+.06,a[2]+.03],[a[0]*.45,low+.012,a[2]+.05],[0,low,a[2]+.055],[b[0]*.45,low+.012,b[2]+.05],[b[0]*.86,low+.06,b[2]+.03],b].map(p=>({p,w:u.head})),.006,{sides:4});
   for(const [f,e] of [[fa,a],[fb,b]])c.cord('Hat','Webbing',[{p:f,w:u.head},{p:[e[0]*.86,low+.06,e[2]+.03],w:u.head}],.005,{sides:4});c.box('Hat','Steel',[0,low,a[2]+.058],[.024,.018,.012],u.head,{bevel:.3})}
  if(o.rails)for(const x of [-1,1]){const th=x>0?.1:PI-.1;c.box('Hat','Webbing',c.point('head',Math.max(hf(.8),edge(th)+.02),th,g+.003),[.01,.022,.08],u.head,{bevel:.3})}
  if(o.nvg){const p=c.point('head',hf(.9),HALF,g+.012);c.box('Hat','Webbing',V.add(p,[0,.03,.008]),[.022,.05,.022],u.head,{bevel:.3});c.box('Hat','Gun',V.add(p,[0,.05,.016]),[.08,.022,.024],u.head,{bevel:.3})}
  c.ball('Hat','Webbing',c.point('head',hf(r.back+.07),-HALF,g+.006),[.018,.018,.009],u.head,{segments:8,rings:4});c.box('Hat','Webbing',c.point('head',hf(r.back+.07),-HALF,g+.002),[.07,.014,.006],u.head,{bevel:.3});
  for(const th of [.55,PI-.55,-1.0,PI+1.0])c.ball('Hat','Steel',c.point('head',hf(.82),th,g+.002),[.008,.008,.005],u.head,{segments:6,rings:3});
  for(const x of [-1,1])c.box('Hat','Webbing',V.add(c.point('head',hf(.97),HALF,g+.001),[x*.03,0,-.06]),[.012,.006,.05],u.head,{bevel:.4})});
}
const SOFT={
 beret(c,u,m){const y=u.hf(.68);c.band('head',y,.03,.011,'Hat',m,{sides:16});c.ball('Hat',m,[-.022,y+.045,-.012],[.128,.042,.128],u.head,{segments:14,rings:6,rotate:[0,0,10]});c.box('Hat','Insignia',c.point('head',y+.012,HALF-.55,.014),[.028,.032,.008],u.head,{bevel:.3,rotate:[0,32,0]})},
 patrol(c,u,m){const y=u.hf(.64),top=c.parts.head.keys.at(-1).t;c.tube('Hat',m,[0,y,-.005],[0,top+.012,-.005],.108,.104,u.head,{sides:14,squash:1.12});c.box('Hat',m,[0,y+.006,.118],[.14,.012,.085],u.head,{bevel:.3,rotate:[-12,0,0]})},
 boonie(c,u,m){const y=u.hf(.66);c.tube('Hat',m,[0,y,-.005],[0,y+.014,-.005],.2,.19,u.head,{sides:18});c.tube('Hat',m,[0,y+.01,-.005],[0,y+.09,-.008],.115,.102,u.head,{sides:14,squash:1.1});c.band('head',y+.03,.012,.03,'Hat','Webbing',{sides:14})},
 ushanka(c,u,m){const top=c.parts.head.keys.at(-1).t;c.shell('head',u.hf(.6),top,.03,'Hat',m,{capEnd:true,sides:16});c.shell('head',u.hf(.3),u.hf(.64),.034,'Hat',m,{arc:[-HALF-1.45,-HALF+1.45],sides:12});
  c.shell('head',u.hf(.62),u.hf(.8),.04,'Hat',m,{arc:[HALF-.8,HALF+.8],sides:6});c.box('Hat','Insignia',c.point('head',u.hf(.72),HALF,.044),[.022,.022,.008],u.head,{bevel:.3})},
 flapcap(c,u,m){SOFT.patrol(c,u,m);c.shell('head',u.hf(.18),u.hf(.66),.012,'Hat',m,{arc:[-HALF-1.3,-HALF+1.3],sides:10})},
 peaked(c,u,m){const top=c.parts.head.keys.at(-1).t,y=u.hf(.64);c.tube('Hat',m,[0,y,-.005],[0,top+.015,-.005],.112,.14,u.head,{sides:16,squash:1.1});c.tube('Hat','Insignia',[0,y-.004,-.005],[0,y+.034,-.005],.116,.12,u.head,{sides:16,squash:1.1});
  c.box('Hat','Leather',[0,y+.002,.116],[.15,.012,.08],u.head,{bevel:.3,rotate:[-14,0,0]});c.box('Hat','Gold',[0,y+.062,.132],[.03,.032,.01],u.head,{bevel:.3})},
};
// Balaclava: the head surface itself is masked by the outfit; this adds the rolled edges around the eyes.
const balaclava=(c,u)=>worn(c,()=>{for(const f of [.44,.57])c.band('head',u.hf(f),.012,.006,'Hat','Mask',{sides:14});c.band('neck',u.Y(1.5),.05,.008,'Hat','Mask')});

// ---------------------------------------------------------------- Armour, webbing, packs
function pouches(c,u,kind,y,grow){const row=(xs,size,m='Pouch')=>{for(const x of xs)c.box('Gear',m,V.add(c.point('torso',u.Y(y),HALF+x,grow),[0,0,size[2]/2-.004]),size,c.weights('torso',u.Y(y)),{bevel:.25,rotate:[0,-x*40,0]})};
 if(kind==='triple'){row([-.3,0,.3],[.062,.1,.036]);row([-.3,0,.3].map(x=>x*.98),[.066,.02,.04],'Webbing')}
 if(kind==='quad')row([-.48,-.16,.16,.48],[.052,.12,.034]);
 if(kind==='wide'){row([0],[.17,.09,.04]);row([-.52,.52],[.06,.1,.04])}
 if(kind==='double')row([-.22,.22],[.08,.09,.04]);
 if(kind==='belt')for(const x of [-1.0,-.55,.55,1.0])c.box('Gear','Pouch',V.add(c.point('torso',u.Y(.985),HALF+x,.014),[0,0,0]),[.07,.075,.045],c.weights('torso',u.Y(.985)),{bevel:.25,rotate:[0,-x*57,0]})}
function vest(c,u,o,cam){const m=o.camo?cam:'Vest',g=o.grow;
 if(o.rig){c.shell('torso',u.Y(1.1),u.Y(1.32),g,'Gear',m,{arc:[HALF-1.25,HALF+1.25],sides:10});c.band('torso',u.Y(1.12),.03,g*.6,'Gear','Webbing');
  for(const x of [-1,1])c.cord('Gear','Webbing',[[1.3,HALF-x*.6],[1.4,HALF-x*.75],[1.44,HALF-x*1.2],[1.4,-HALF+x*.75],[1.25,-HALF+x*.4],[1.12,-HALF+x*.3]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.012),w:c.weights('torso',u.Y(y))})),.012,{sides:4})}
 else{c.shell('torso',u.Y(o.from),u.Y(1.435),g,'Armor',m);
  for(const x of [-1,1])c.box('Armor','Webbing',[x*.105*u.sx,u.Y(1.45),-.016],[.055,.022,.15],c.W({Spine2:1}),{bevel:.3});
  if(o.cummerbund)c.band('torso',u.Y(1.1),.1,g+.008,'Armor','Webbing');
  if(o.plate)c.box('Armor',typeof m==='string'?m:'Vest',[0,u.Y(1.3),u.front(1.3,g)+.006],[.2*u.sx,.16,.02],c.W({Spine2:.6,Spine1:.4}),{bevel:.2});}
 if(o.collar)c.band('neck',u.Y(1.49),.06,o.collar,'Armor',typeof m==='string'?m:'Vest',o.collarBack?{arc:[-HALF-1.4,-HALF+1.4],sides:8}:{});
 if(o.groin)c.box('Armor',typeof m==='string'?m:'Vest',[0,u.Y(.9),u.front(.93,.01)+.012],[.15*u.sx,.15,.026],c.W({Hips:1}),{bevel:.25,rotate:[-6,0,0]});
 if(o.shoulders)for(const s of ['Left','Right']){const x=s==='Left'?1:-1;c.ball('Armor',typeof m==='string'?m:'Vest',[x*.215*u.sx,u.Y(1.44)+.012,-.02],[.085,.045,.085],c.W({[s+'Shoulder']:.3,[s+'Arm']:.7}),{segments:10,rings:5})}
 if(o.pouches)pouches(c,u,o.pouches,o.rig?1.2:1.14,g);
}
function pack(c,u,kind,cam){const w=c.W({Spine2:.6,Spine1:.4}),z0=u.back(1.28,.03);if(kind==='none')return;
 const body=(y,size,m='Pack',o={})=>c.box('Gear',m,[o.x||0,u.Y(y),z0-size[2]/2+(o.z||0)],[size[0]*u.sx,size[1],size[2]],w,{bevel:o.bevel??.25});
 const straps=()=>{for(const x of [-1,1])c.cord('Gear','Webbing',[[1.16,HALF-x*.75],[1.3,HALF-x*.72],[1.42,HALF-x*.8],[1.445,HALF-x*1.25],[1.42,-HALF+x*.8]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.038),w:c.weights('torso',u.Y(y))})),.013,{sides:4})};
 worn(c,straps);
 if(kind==='small'){body(1.28,[.24,.24,.08]);body(1.22,[.16,.1,.03],'Pouch',{z:-.08})}
 if(kind==='assault'){body(1.27,[.28,.32,.11]);body(1.2,[.19,.13,.035],'Pouch',{z:-.11});c.box('Gear','Webbing',[0,u.Y(1.36),z0-.115],[.2*u.sx,.025,.012],w,{bevel:.3})}
 if(kind==='ruck'){body(1.24,[.32,.42,.15]);body(1.47,[.3,.07,.13],'Pack',{bevel:.45});for(const x of [-1,1])body(1.16,[.07,.18,.1],'Pouch',{x:x*.2*u.sx,z:-.02});
  c.tube('Gear',typeof cam==='string'?cam:'Camo2',[-.17*u.sx,u.Y(1.02),z0-.08],[.17*u.sx,u.Y(1.02),z0-.08],.055,.055,w,{sides:10});for(const x of [-.09,.09])c.tube('Gear','Webbing',[x*u.sx-.008,u.Y(1.02),z0-.08],[x*u.sx+.008,u.Y(1.02),z0-.08],.058,.058,w,{sides:10})}
 if(kind==='radio'){body(1.27,[.26,.3,.1],'Radio');body(1.3,[.2,.2,.02],'Pouch',{z:-.1});c.tube('Gear','Gun',[.09*u.sx,u.Y(1.42),z0-.05],[.11*u.sx,u.Y(1.42)+.62,z0-.09],.005,.003,w,{sides:4});
  c.tube('Gear','Gun',[.09*u.sx,u.Y(1.41),z0-.05],[.09*u.sx,u.Y(1.45),z0-.05],.012,.012,w,{sides:6});c.box('Gear','Gun',[-.07*u.sx,u.Y(1.43),z0-.05],[.05,.02,.04],w,{bevel:.3})}
 if(kind==='medic'){body(1.26,[.3,.36,.13],'MedBag');body(1.3,[.1,.03,.012],'MedCross',{z:-.13,bevel:.2});body(1.3,[.03,.1,.012],'MedCross',{z:-.13,bevel:.2});for(const x of [-1,1])body(1.2,[.05,.2,.09],'MedBag',{x:x*.175*u.sx})}
 if(kind==='engineer'){body(1.27,[.28,.34,.11]);const x=.17*u.sx;c.tube('Gear','Wood',[x,u.Y(1.0),z0-.06],[x,u.Y(1.5),z0-.06],.012,.012,w,{sides:6});c.box('Gear','Steel',[x,u.Y(1.58),z0-.06],[.012,.2,.13],w,{bevel:.3});
  c.tube('Gear','Steel',[-.06*u.sx,u.Y(1.04),z0-.07],[.06*u.sx,u.Y(1.04),z0-.07],.07,.07,w,{sides:12});for(const xx of [-1,1])c.tube('Gear','Webbing',[xx*.06*u.sx,u.Y(1.04),z0-.07],[xx*.072*u.sx,u.Y(1.04),z0-.07],.085,.085,w,{sides:12})}
 if(kind==='ammo'){body(1.26,[.3,.34,.14]);body(1.3,[.22,.16,.02],'Pouch',{z:-.14});
  // Belt feed chute from the pack to the right hip, folded tripod strapped on top.
  worn(c,()=>c.cord('Gear','Steel',[[1.22,-HALF-.75],[1.12,PI+.25],[1.04,PI-.35]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.05),w:c.weights('torso',u.Y(y))})),.024,{sides:4}));
  for(const dz of [-.03,-.075,-.12])c.tube('Gear','LauncherDark',[-.2*u.sx,u.Y(1.47)+(dz===-.075?.03:0),z0+dz],[.2*u.sx,u.Y(1.47)+(dz===-.075?.03:0),z0+dz],.014,.012,w,{sides:6});c.box('Gear','LauncherDark',[.2*u.sx,u.Y(1.485),z0-.075],[.05,.07,.12],w,{bevel:.3});for(const x of [-.1,.1])c.box('Gear','Webbing',[x*u.sx,u.Y(1.48),z0-.075],[.02,.075,.13],w,{bevel:.3})}
 if(kind==='mortar'){body(1.2,[.26,.26,.09]);const z=z0-.15,a=[-.17*u.sx,u.Y(.98),z],b=[.2*u.sx,u.Y(1.66),z],d=V.norm(V.sub(b,a)),P=t=>V.add(a,V.mul(V.sub(b,a),t));
  // Tube across the back, base plate flat against the pack, folded bipod along the tube.
  c.tube('Gear','Launcher',a,b,.04,.04,w,{sides:10});c.tube('Gear','LauncherDark',b,V.add(b,V.mul(d,.03)),.046,.046,w,{sides:10});c.ball('Gear','LauncherDark',a,[.05,.05,.05],w,{segments:8,rings:5});
  c.tube('Gear','LauncherDark',[0,u.Y(1.24),z0-.092],[0,u.Y(1.24),z0-.112],.15,.14,w,{sides:10});for(const x of [-1,1])c.box('Gear','LauncherDark',[x*.08*u.sx,u.Y(1.24),z0-.118],[.02,.2,.014],w,{bevel:.3});
  for(const x of [-.03,.03])c.tube('Gear','Steel',V.add(P(.3),[x,0,-.05]),V.add(P(.85),[x,0,-.05]),.009,.009,w,{sides:5});for(const t of [.28,.62])c.tube('Gear','Webbing',V.sub(P(t),V.mul(d,.014)),V.add(P(t),V.mul(d,.014)),.046,.046,w,{sides:10})}
 if(kind==='radioLong'){body(1.27,[.3,.36,.12],'Radio');body(1.46,[.26,.03,.1],'Gun',{bevel:.3});for(const x of [-.07,0,.07])c.tube('Gear','Steel',[x*u.sx,u.Y(1.475),z0-.04],[x*u.sx,u.Y(1.49),z0-.04],.012,.012,w,{sides:6});body(1.2,[.22,.14,.025],'Pouch',{z:-.12});
  // Long whip aerial, short stub aerial, handset on the left shoulder with its cord.
  c.tube('Gear','Gun',[.11*u.sx,u.Y(1.47),z0-.09],[.11*u.sx,u.Y(1.53),z0-.09],.014,.012,w,{sides:6});c.tube('Gear','Gun',[.11*u.sx,u.Y(1.53),z0-.09],[.15*u.sx,u.Y(1.53)+1.0,z0-.2],.006,.002,w,{sides:4});
  c.tube('Gear','Gun',[-.11*u.sx,u.Y(1.47),z0-.09],[-.11*u.sx,u.Y(1.47)+.24,z0-.1],.01,.008,w,{sides:5});
  worn(c,()=>{const hs=c.point('torso',u.Y(1.36),HALF-.62,.035);c.box('Gear','Gun',hs,[.04,.1,.034],c.weights('torso',u.Y(1.36)),{bevel:.3,rotate:[0,24,0]});
  c.cord('Gear','Gun',[[1.32,HALF-.62],[1.42,HALF-.8],[1.46,HALF-1.3],[1.42,-HALF+.7]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.04),w:c.weights('torso',u.Y(y))})),.006,{sides:4})})}
 if(kind==='drone'){body(1.24,[.28,.32,.1]);const zc=z0-.13,yc=u.Y(1.28);
  // A folded quadcopter strapped to the pack: body, four arms, rotor discs, camera.
  c.box('Gear','Drone',[0,yc,zc],[.13,.13,.045],w,{bevel:.3});c.ball('Gear','Lens',[0,yc-.075,zc-.005],[.022,.022,.022],w,{segments:6,rings:4});
  for(const [sx,sy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){const e=[sx*.092*u.sx,yc+sy*.1,zc-.004];c.tube('Gear','Drone',[sx*.05,yc+sy*.05,zc],e,.011,.009,w,{sides:5});c.tube('Gear','Drone',e,V.add(e,[0,0,-.03]),.017,.015,w,{sides:8});
   // Two-blade propeller folded along the arm.
   c.box('Gear','Steel',V.add(e,[0,0,-.034]),[.1,.014,.004],w,{bevel:.3,rotate:[0,0,sx*sy*45]});c.ball('Gear','Steel',V.add(e,[0,0,-.036]),[.008,.008,.006],w,{segments:6,rings:3})}
  for(const sx of [-1,1])c.box('Gear','Drone',[sx*.05*u.sx,yc-.06,zc-.02],[.012,.05,.012],w,{bevel:.3});
  for(const y of [1.2,1.36])c.box('Gear','Webbing',[0,u.Y(y),zc+.012],[.3*u.sx,.018,.01],w,{bevel:.3})}
 if(kind==='parachute'){body(1.27,[.3,.42,.12],'Canopy',{bevel:.4});body(1.42,[.26,.1,.03],'Canopy',{z:-.115,bevel:.4});c.box('Gear','Steel',[.1*u.sx,u.Y(1.44),z0-.13],[.03,.03,.02],w,{bevel:.3});
  // Harness: chest strap, leg straps, reserve on the belly with its red handle.
  worn(c,()=>{c.band('torso',u.Y(1.3),.025,.04,'Gear','Webbing');c.box('Gear','Steel',c.point('torso',u.Y(1.3),HALF,.045),[.04,.035,.012],c.W({Spine2:1}),{bevel:.3});
  for(const s of ['Left','Right']){c.band('leg'+s,u.L(.84),.03,.012,'Gear','Webbing');const x=s==='Left'?1:-1;c.cord('Gear','Webbing',[[1.16,HALF-x*.75],[1.04,HALF-x*.8],[.95,HALF-x*.7]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.04),w:c.weights('torso',u.Y(y))})),.013,{sides:4})}
  const f=u.front(1.1,.03),fw=c.W({Spine1:.6,Spine:.4});c.box('Gear','Canopy',[0,u.Y(1.1),f+.05],[.25*u.sx,.16,.1],fw,{bevel:.4});c.box('Gear','Insignia',[.09*u.sx,u.Y(1.12),f+.105],[.05,.03,.014],fw,{bevel:.35});c.box('Gear','Webbing',[0,u.Y(1.1),f+.102],[.26*u.sx,.02,.008],fw,{bevel:.3})})}
 fine(()=>{const dim={small:[1.28,.24,.24,.08],assault:[1.27,.32,.28,.11],ruck:[1.24,.42,.32,.15],radio:[1.27,.3,.26,.1],medic:[1.26,.36,.3,.13],engineer:[1.27,.34,.28,.11],ammo:[1.26,.34,.3,.14],mortar:[1.2,.26,.26,.09],radioLong:[1.27,.36,.3,.12],drone:[1.24,.32,.28,.1],parachute:[1.27,.42,.3,.12],frame:[1.24,.44,.28,.14]}[kind];if(!dim)return;
  const [yc,h,wd,d]=dim,Y=u.Y(yc),zb=z0-d,radio=kind==='radio'||kind==='radioLong';
  // Shoulder straps on the pack itself (body side), with their buckles, and a grab handle on top.
  for(const x of [-1,1]){c.box('Gear','Webbing',[x*wd*.27*u.sx,Y,z0+.008],[.045,h*.92,.012],w,{bevel:.3});c.box('Gear','Steel',[x*wd*.27*u.sx,Y-h*.36,z0+.016],[.05,.022,.008],w,{bevel:.3});c.box('Gear','Pad',[x*wd*.27*u.sx,Y+h*.3,z0+.014],[.06,h*.3,.014],w,{bevel:.4})}
  c.box('Gear','Webbing',[0,Y-h*.42,z0+.01],[wd*.9*u.sx,.04,.012],w,{bevel:.3});c.box('Gear','Steel',[0,Y-h*.42,z0+.018],[.04,.03,.008],w,{bevel:.3});
  c.cord('Gear','Webbing',[[-.045,0],[-.03,.03],[.03,.03],[.045,0]].map(([x,dy])=>({p:[x,Y+h/2+dy,z0-d*.3],w})),.007,{sides:4});
  if(radio){// Front panel: three knobs, a small display, a speaker grille, corner guards and side latches.
   for(const [i,x] of [-.07,0,.07].entries())c.tube('Gear','Steel',[x*u.sx,Y+h*.3,zb-.022],[x*u.sx,Y+h*.3,zb-.04],.013-.002*i,.011-.002*i,w,{sides:8});
   c.box('Gear','Lens',[-.05*u.sx,Y+h*.1,zb-.025],[.09,.04,.006],w,{bevel:.2});c.box('Gear','Gun',[.07*u.sx,Y+h*.1,zb-.025],[.05,.05,.008],w,{bevel:.3});for(const dy of [-.016,0,.016])c.box('Gear','Steel',[.07*u.sx,Y+h*.1+dy,zb-.03],[.04,.005,.004],w,{bevel:.2});
   for(const x of [-1,1]){c.box('Gear','Steel',[x*(wd/2+.004)*u.sx,Y+h*.2,z0-d/2],[.01,.05,.03],w,{bevel:.3});for(const sy of [-1,1])c.box('Gear','Gun',[x*wd*.46*u.sx,Y+sy*h*.46,zb+.004],[.03,.03,.03],w,{bevel:.3})}}
  else if(kind!=='frame'&&kind!=='drone'&&kind!=='mortar'){// Compression straps with buckles, webbing rows on the lid.
   for(const sy of [-.28,.3]){c.box('Gear','Webbing',[0,Y+sy*h,zb-.004-(kind==='medic'?.004:0)],[(wd+.012)*u.sx,.018,.01],w,{bevel:.3});for(const x of [-.5,.5])c.box('Gear','Steel',[x*wd*.5*u.sx,Y+sy*h,zb-.01],[.026,.026,.01],w,{bevel:.3})}
   for(const x of [-1,1])for(const sy of [-.1,.1])c.box('Gear','Webbing',[x*(wd/2+.003)*u.sx,Y+sy*h,z0-d/2],[.008,.02,d*.7],w,{bevel:.3})}});
 if(kind==='frame'){for(const x of [-1,1])c.tube('Gear','Steel',[x*.13*u.sx,u.Y(.98),z0-.02],[x*.13*u.sx,u.Y(1.5),z0-.02],.01,.01,w,{sides:5});body(1.34,[.3,.2,.16],'Crate',{bevel:.12});body(1.12,[.26,.2,.12],'Jerrycan',{bevel:.3});
  c.tube('Gear','Jerrycan',[.06*u.sx,u.Y(1.225),z0-.07],[.06*u.sx,u.Y(1.245),z0-.07],.018,.018,w,{sides:6});for(const y of [1.3,1.38])c.box('Gear','Webbing',[0,u.Y(y),z0-.165],[.31*u.sx,.016,.008],w,{bevel:.3})}
}
function legGear(c,u,army,{pads=army.pads,holster=false,gsuit=false}={}){const {W}=c;
 for(const s of ['Left','Right']){const x=s==='Left'?1:-1,top=u.L(army.bootTop);
  c.band('leg'+s,top,.045,.01,'Shoes','Boots');c.box('Shoes','Sole',[x*(u.fem?.09:.095),.012,.045],[u.fem?.094:.108,.024,u.fem?.24:.26],W({[s+'Foot']:.7,[s+'ToeBase']:.3}),{bevel:.3});
  if(army.gaiters)c.band('leg'+s,u.L(.36),.1,.008,'Shoes','Webbing');
  if(pads.knee)c.ball('Gear','Pad',V.add(c.point('leg'+s,u.L(.52),HALF,.004),[0,0,.012]),[.05,.058,.028],c.weights('leg'+s,u.L(.52)),{segments:8,rings:4});
  if(pads.elbow)c.ball('Gear','Pad',V.add(c.point('arm'+s,u.A(.46),-HALF,.004),[0,0,-.008]),[.04,.038,.026],c.weights('arm'+s,u.A(.46)),{segments:8,rings:4});
  c.box('Bottom','Pouch',V.add(c.point('leg'+s,u.L(.72),0,.004),[x*.01,0,0]),[.03,.11,.1],c.weights('leg'+s,u.L(.72)),{bevel:.25});
  if(gsuit)for(const t of [.4,.66,.8])c.band('leg'+s,u.L(t),.05,.012,'Gear','Webbing');
  c.box('Top','Insignia',V.add(c.point('arm'+s,u.A(.3),0,.006),[0,0,0]),[.055,.008,.05],c.weights('arm'+s,u.A(.3)),{bevel:.3});}
 c.band('torso',u.Y(.99),.035,.012,'Gear','Webbing');c.box('Gear','Steel',c.point('torso',u.Y(.99),HALF,.014),[.045,.032,.012],W({Hips:1}),{bevel:.3});
 if(holster){const p=c.point('legRight',u.L(.74),0,.012),w=c.weights('legRight',u.L(.74));c.box('Gear','Webbing',p,[.035,.14,.075],w,{bevel:.25});c.box('Gear','Gun',V.add(p,[-.004,.085,-.012]),[.026,.05,.04],w,{bevel:.3,rotate:[18,0,0]});
  c.band('legRight',u.L(.74),.02,.012,'Gear','Webbing');c.band('legRight',u.L(.66),.02,.012,'Gear','Webbing')}
}
const binoculars=(c,u)=>{const z=u.front(1.26,.05),w=c.W({Spine2:.6,Spine1:.4});for(const x of [-1,1]){c.tube('Gear','Gun',[x*.028,u.Y(1.3),z+.012],[x*.03,u.Y(1.2),z+.022],.02,.026,w,{sides:8});c.tube('Gear','Lens',[x*.03,u.Y(1.2),z+.022],[x*.03,u.Y(1.196),z+.0225],.022,.022,w,{sides:8})}
 c.box('Gear','Gun',[0,u.Y(1.265),z+.016],[.03,.04,.02],w,{bevel:.3});
 c.cord('Gear','Webbing',[[1.3,HALF-.2],[1.42,HALF-.5],[1.46,HALF-1.3],[1.46,HALF+1.3],[1.42,HALF+.5],[1.3,HALF+.2]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.03),w:c.weights('torso',u.Y(y))})),.004,{sides:4})};
const scarf=(c,u,m='Scarf')=>{c.band('neck',u.Y(1.5),.07,.024,'Gear',m);c.box('Gear',m,[.03,u.Y(1.42),u.front(1.42,.03)+.01],[.1,.1,.02],c.W({Spine2:1}),{bevel:.35,rotate:[0,0,12]})};
const armband=(c,u,cross=true)=>{c.band('armLeft',u.A(.3),.07,.008,'Gear','MedBand');if(cross){const p=c.point('armLeft',u.A(.3),0,.012),w=c.weights('armLeft',u.A(.3));c.box('Gear','MedCross',p,[.044,.006,.014],w,{bevel:.2});c.box('Gear','MedCross',p,[.014,.006,.044],w,{bevel:.2})}};
function ghillie(c,u,cam){const top=c.parts.head.keys.at(-1).t;c.shell('head',u.hf(.3),top,.03,'Hat',cam,{capEnd:true,sides:16,clamp:(th,t)=>Math.max(t,u.hf(.34+.3*Math.max(0,Math.sin(th))**1.2))});
 // Veil over the shoulders and the upper back: a shell of the torso, so it follows the shoulders.
 worn(c,()=>c.shell('torso',u.Y(1.2),u.Y(1.45),.026,'Gear','Camo3',{arc:[-HALF-1.75,-HALF+1.75],sides:12}));
 // Tufts: short leaves of the patch colours on the hood, shoulders and back.
 let k=0;for(const [part,t,th,grow,w] of [...[.7,.82,.92].flatMap(f=>[0,1,2,3,4,5,6].map(i=>['head',u.hf(f),i*.9+f*3,.03,u.head])),...[1.26,1.34,1.42].flatMap(y=>[0,1,2,3,4,5].map(i=>['torso',u.Y(y),PI+.25+i*.52+y*.3,.03,c.weights('torso',u.Y(y))]))]){
  const p=c.point(part,t,th,grow),n=V.norm([Math.cos(th),.5,Math.sin(th)]),tuft=()=>c.tube('Gear',['Camo2','Camo3','Camo4','Camo1'][k++%4],p,V.add(p,V.mul(n,.05)),.016,.004,w,{sides:4});if(part==='torso')worn(c,tuft);else tuft()}}
function pilotHelmet(c,u){helmet(c,u,{rim:{front:.66,side:.34,back:.26},grow:.034,chinstrap:false},'Helmet');
 c.shell('head',u.hf(.42),u.hf(.68),.04,'Hat','Visor',{arc:[HALF-1.2,HALF+1.2],sides:10});
 const m=c.point('head',c.parts.face.mouthY+.006,HALF,.0),w=u.head;c.ball('Hat','Mask',V.add(m,[0,0,.012]),[.05,.05,.045],w,{segments:10,rings:6});c.tube('Hat','Webbing',V.add(m,[0,-.005,.05]),V.add(m,[0,-.005,.066]),.022,.02,w,{sides:8});
 for(const x of [-1,1])c.cord('Hat','Webbing',[{p:V.add(m,[x*.04,.005,.02]),w},{p:c.point('head',u.hf(.38),x>0?.35:PI-.35,.036),w}],.007,{sides:4});
 c.cord('Gear','Mask',[{p:V.add(m,[0,-.04,.03]),w},{p:[.03,u.Y(1.48),u.front(1.44,.03)+.03],w:c.W({Neck:1})},{p:[.06,u.Y(1.3),u.front(1.3,.04)+.01],w:c.W({Spine2:1})},{p:[.1*u.sx,u.Y(1.12),u.front(1.12,.04)],w:c.W({Spine1:1})}],.014,{sides:6})}

// Grenade bandolier across the chest.
const bandolier=(c,u)=>{const pts=[[1.43,HALF-.8],[1.3,HALF-.35],[1.18,HALF+.15],[1.06,HALF+.75]];c.cord('Gear','Webbing',pts.map(([y,th])=>({p:c.point('torso',u.Y(y),th,.034),w:c.weights('torso',u.Y(y))})),.022,{sides:4});
 for(let i=0;i<5;i++){const t=(i+.5)/5*3,k=Math.min(2,Math.floor(t)),f=t-k,y=pts[k][0]+(pts[k+1][0]-pts[k][0])*f,th=pts[k][1]+(pts[k+1][1]-pts[k][1])*f,p=c.point('torso',u.Y(y),th,.06);c.ball('Gear','LauncherDark',p,[.024,.034,.024],c.weights('torso',u.Y(y)),{segments:7,rings:4});c.ball('Gear','Gold',V.add(p,[0,.03,0]),[.014,.01,.014],c.weights('torso',u.Y(y)),{segments:6,rings:3})}};
// Drone controller hanging on the chest (two sticks, tilted screen) and first-person goggles on the cap.
const controller=(c,u)=>{const z=u.front(1.14,.04)+.05,w=c.W({Spine1:.6,Spine2:.4}),y=u.Y(1.14);c.box('Gear','Drone',[0,y,z],[.2,.035,.11],w,{bevel:.3});for(const x of [-.06,.06])c.tube('Gear','Steel',[x,y+.015,z+.01],[x,y+.045,z+.016],.008,.01,w,{sides:5});
 c.box('Gear','Lens',[0,y+.05,z-.03],[.12,.075,.012],w,{bevel:.2,rotate:[-28,0,0]});
 fine(()=>{for(const x of [-1,1]){c.box('Gear','Pad',[x*.105,y-.004,z+.004],[.03,.045,.1],w,{bevel:.4});c.box('Gear','Steel',[x*.08,y+.006,z-.056],[.03,.014,.012],w,{bevel:.3});c.tube('Gear','Drone',[x*.07,y+.012,z-.045],[x*.085,y+.15,z-.07],.005,.003,w,{sides:4})}
  for(const [i,[bx,bz]] of [[-.02,.03],[.02,.03],[0,.045],[0,.015]].entries())c.ball('Gear',i%2?'Insignia':'Steel',[bx,y+.02,z+bz],[.007,.005,.007],w,{segments:6,rings:3});
  c.box('Gear','Drone',[0,y+.082,z-.052],[.13,.01,.03],w,{bevel:.3,rotate:[-28,0,0]});for(const x of [-1,1])c.box('Gear','Drone',[x*.064,y+.05,z-.04],[.008,.075,.03],w,{bevel:.3,rotate:[-28,0,0]})});c.tube('Gear','Drone',[.085,y+.01,z-.04],[.095,y+.12,z-.05],.004,.003,w,{sides:4});
 worn(c,()=>c.cord('Gear','Webbing',[[1.2,HALF-.3],[1.4,HALF-.55],[1.46,HALF-1.3],[1.46,HALF+1.3],[1.4,HALF+.55],[1.2,HALF+.3]].map(([yy,th])=>({p:c.point('torso',u.Y(yy),th,.034),w:c.weights('torso',u.Y(yy))})),.005,{sides:4}))};
const fpvGoggles=(c,u)=>{const p=c.point('head',u.hf(.86),HALF,.03);c.band('head',u.hf(.84),.014,.018,'Hat','Webbing',{sides:14});c.box('Hat','Drone',p,[.14,.052,.06],u.head,{bevel:.3,rotate:[-14,0,0]});
 for(const x of [-1,1]){c.tube('Hat','Drone',V.add(p,[x*.05,.02,-.01]),V.add(p,[x*.06,.09,-.03]),.005,.004,u.head,{sides:4});c.box('Hat','Lens',V.add(p,[x*.034,-.004,.032]),[.045,.028,.008],u.head,{bevel:.3,rotate:[-14,0,0]})}};
// Bomb disposal suit: thick shells over the torso, the arms and the legs, high collar, apron, chest plate.
function bombSuit(c,u){c.shell('torso',u.Y(.92),u.Y(1.45),.05,'Armor','BombSuit',{sides:14});c.band('neck',u.Y(1.5),.11,.06,'Armor','BombSuit');c.box('Armor','Pad',[0,u.Y(1.28),u.front(1.28,.05)+.012],[.24*u.sx,.2,.03],c.W({Spine2:.6,Spine1:.4}),{bevel:.25});
 c.box('Armor','BombSuit',[0,u.Y(.84),u.front(.9,.02)+.03],[.22*u.sx,.26,.04],c.W({Hips:1}),{bevel:.3,rotate:[-6,0,0]});
 for(const s of ['Left','Right']){c.shell('arm'+s,u.A(.14),u.A(.6),.032,'Armor','BombSuit');c.shell('leg'+s,u.L(.3),u.L(.5),.034,'Armor','BombSuit');c.shell('leg'+s,u.L(.56),u.L(.86),.036,'Armor','BombSuit');
  const x=s==='Left'?1:-1;c.ball('Armor','BombSuit',[x*.22*u.sx,u.Y(1.44)+.015,-.02],[.1,.055,.1],c.W({[s+'Shoulder']:.3,[s+'Arm']:.7}),{segments:10,rings:5})}}
function bombHelmet(c,u){helmet(c,u,{rim:{front:.64,side:.26,back:.2},grow:.05,chinstrap:false},'BombSuit');c.shell('head',u.hf(.26),u.hf(.72),.058,'Hat','Visor',{arc:[HALF-1.25,HALF+1.25],sides:10});
 c.box('Hat','Pad',c.point('head',u.hf(.2),HALF,.06),[.12,.05,.05],u.head,{bevel:.3});for(const x of [-1,1])c.ball('Hat','Pad',c.point('head',u.hf(.45),x>0?.05:PI-.05,.05),[.03,.05,.05],u.head,{segments:8,rings:4})}
// Mine detector slung across the back: pole, search coil, handle and control box.
function detector(c,u){const w=c.W({Spine2:.6,Spine1:.4}),z=u.back(1.3,.06)-.06,a=[-.2*u.sx,u.Y(.74),z],b=[.2*u.sx,u.Y(1.58),z],P=t=>V.add(a,V.mul(V.sub(b,a),t));
 c.tube('Gear','Steel',a,b,.012,.012,w,{sides:6});{const R=.11,hub=V.add(a,[-.03,-.09,0]),N=12;for(let i=0;i<N;i++){const t0=i/N*2*PI,t1=(i+1)/N*2*PI;c.tube('Gear','LauncherDark',V.add(hub,[Math.cos(t0)*R,Math.sin(t0)*R,0]),V.add(hub,[Math.cos(t1)*R,Math.sin(t1)*R,0]),.014,.014,w,{sides:5})}
  for(const t of [.5,2.6,4.7])c.tube('Gear','LauncherDark',hub,V.add(hub,[Math.cos(t)*R,Math.sin(t)*R,0]),.008,.008,w,{sides:4});c.ball('Gear','Steel',hub,[.022,.022,.016],w,{segments:8,rings:4});c.box('Gear','Steel',V.lerp?V.lerp(a,hub,.5):V.add(a,[-.015,-.045,0]),[.02,.1,.02],w,{bevel:.3,rotate:[0,0,-18]})}
 c.box('Gear','Radio',P(.72),[.06,.1,.05],w,{bevel:.3,rotate:[0,0,-25]});c.box('Gear','Pad',V.add(b,[.01,.02,0]),[.035,.11,.035],w,{bevel:.4,rotate:[0,0,-25]});
 worn(c,()=>c.cord('Gear','Webbing',[[1.42,HALF-.8],[1.25,HALF-.2],[1.08,HALF+.6]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.058),w:c.weights('torso',u.Y(y))})),.012,{sides:4}))}

// ---------------------------------------------------------------- Armies (fictional)
// `from` only records the real-world inspiration asked for by the brief; names, insignia and gear are invented.
const SKIN=['#f0c9a4','#e2b28c','#d8a27a','#c99a6e','#b07c52','#a86d45','#8a5a3b','#6e4429','#5a3721','#e8c39e','#d9b48f','#c7a17a'];
const HAIR=['#1b1512','#231b16','#2f241c','#4a3524','#6b4a2a','#8a6a3c','#3a3a3a','#101010'];
export const ARMIES=[
 {id:'fluvia',name:'Garde de Fluvia',from:'RDC',home:'forest',tint:'#3f6a3a',insignia:'#2a8fd0',pattern:{f:[4,24,4],seed:11,cut:.5,spot:.7},
  helmet:{rim:{front:.7,side:.62,back:.6},grow:.026,band:true},soft:'beret',softColor:'#7a1f24',vest:{rig:true,grow:.022,pouches:'quad'},gun:'ak',furniture:'#7a4b28',
  sleeves:.5,bootTop:.26,gloves:false,pads:{knee:false,elbow:false},webbing:'#3b3a26',packs:'small',skins:[8,7,6,8,7,5,8,6],female:['medic','scout','logistics']},
 {id:'hexa',name:'Brigade Hexa',from:'France',home:'forest',tint:'#5a5a34',insignia:'#27408b',pattern:{f:[5.5,5.5,5.5],seed:23,cut:.5,spot:.64},
  helmet:{rim:{front:.7,side:.6,back:.56,ear:.06},rails:true,shroud:true,cateyes:true},soft:'beret',softColor:'#1f2f4a',vest:{from:1.06,grow:.03,camo:true,cummerbund:true,pouches:'wide',plate:true},gun:'bullpup',furniture:'#2c2e31',
  sleeves:.665,bootTop:.3,gloves:true,pads:{knee:true,elbow:false},webbing:'#4a4a33',packs:'assault',skins:[1,2,4,0,6,3,1,7],female:['officer','pilot','engineer']},
 {id:'coalition',name:'Coalition Atlas',from:'États-Unis',home:'desert',tint:'#8a7a55',tintAmount:.12,insignia:'#b5412f',pattern:{f:[9,9,9],seed:37,cut:.5,spot:.6},
  helmet:{rim:{front:.71,side:.6,back:.58,ear:.14},rails:true,shroud:true,earcups:true,goggles:false},soft:'patrol',vest:{from:1.08,grow:.03,cummerbund:true,pouches:'triple',plate:false},gun:'carbine',furniture:'#9a8560',
  sleeves:.665,bootTop:.24,gloves:true,pads:{knee:true,elbow:true},webbing:'#8d7b58',packs:'assault',skins:[2,6,0,4,7,1,3,5],female:['engineer','logistics','marksman','crew']},
 {id:'boreal',name:'Front Boréal',from:'Russie',home:'winter',tint:'#4a5a3a',insignia:'#c0392b',pattern:{f:[13,13,13],seed:41,cut:.55,spot:.6},
  helmet:{rim:{front:.69,side:.56,back:.52},grow:.032,goggles:true},soft:'ushanka',vest:{from:1.0,grow:.034,collar:.02,groin:true,pouches:'quad'},gun:'ak',furniture:'#5b3d26',
  sleeves:.665,bootTop:.36,gloves:true,pads:{knee:false,elbow:false},webbing:'#4d5138',packs:'ruck',skins:[0,1,9,2,0,10,1,3],female:['medic','marksman']},
 {id:'jade',name:'Armée du Jade',from:'Chine',home:'urban',tint:'#3f5f6a',insignia:'#d4a017',pattern:{f:[11,11,11],seed:53,cut:.48,spot:.62},
  helmet:{rim:{front:.7,side:.6,back:.58},brim:.012,band:true},soft:'patrol',vest:{from:1.04,grow:.028,camo:true,pouches:'double',collar:.014},gun:'bullpup',furniture:'#3a4046',
  sleeves:.665,bootTop:.3,gloves:true,pads:{knee:true,elbow:true},webbing:'#3d4a52',packs:'small',skins:[9,10,11,9,10,2,11,9],female:['pilot','logistics','medic']},
 {id:'steppe',name:'Garde des Steppes',from:'Ukraine',home:'forest',tint:'#7a7a3a',tintAmount:.3,insignia:'#e0b21c',pattern:{f:[15,15,15],seed:67,cut:.5,spot:.58},
  helmet:{rim:{front:.7,side:.6,back:.57,ear:.08},rails:true,band:true,cateyes:true,cover:true},soft:'patrol',vest:{from:1.06,grow:.03,camo:true,cummerbund:true,pouches:'triple',shoulders:false},gun:'carbine',furniture:'#4d4a33',
  sleeves:.665,bootTop:.27,gloves:true,pads:{knee:true,elbow:false},webbing:'#55553a',packs:'assault',tape:true,skins:[0,1,2,9,0,1,10,3],female:['medic','commander','scout','antiair']},
 {id:'akatsu',name:'Force Akatsu',from:'Japon',home:'forest',tint:'#5a6a2f',insignia:'#c8102e',pattern:{f:[17,17,17],seed:79,cut:.6,spot:.5},
  helmet:{rim:{front:.69,side:.55,back:.5},grow:.03,flap:true,cover:true},soft:'flapcap',vest:{from:1.04,grow:.03,camo:true,collar:.026,collarBack:true,pouches:'double'},gun:'carbine',furniture:'#2c2e31',
  sleeves:.665,bootTop:.3,gaiters:true,gloves:true,pads:{knee:false,elbow:false},webbing:'#3f4630',packs:'assault',skins:[10,9,11,10,2,9,11,10],female:['officer','crew','support']},
];

// Records which triangles a piece of equipment added, so the build can also write it as a standalone prop
// (same geometry, origin on the socket it hangs from). The soldier's own mesh is not changed by this.
// worn() marks what only makes sense on a body (straps round the shoulders, a chute to the hip, ear cups): the
// soldier keeps it, the standalone prop leaves it out so that nothing floats beside it.
const sizes=c=>new Map([...c.mesh.groups].map(([k,g])=>[k,g.indices.length]));
function worn(c,fn){const before=sizes(c);fn();if(c.mesh.wornNow)for(const [k,g] of c.mesh.groups){const a=before.get(k)||0;if(g.indices.length>a)c.mesh.wornNow.push([k,a,g.indices.length])}}
function piece(c,kind,name,socket,fn){const before=sizes(c);c.mesh.wornNow=[];fn();const skip=c.mesh.wornNow;c.mesh.wornNow=null;const ranges=[];
 for(const [k,g] of c.mesh.groups){let a=before.get(k)||0;const z=g.indices.length;for(const [,s0,s1] of skip.filter(x=>x[0]===k).sort((x,y)=>x[1]-y[1])){if(s0>a)ranges.push([k,a,s0]);a=Math.max(a,s1)}if(z>a)ranges.push([k,a,z])}
 if(ranges.length)(c.mesh.pieces??=[]).push({kind,name,socket,ranges})}

// ---------------------------------------------------------------- Roles (loadouts)
export const ROLES=[
 {id:'rifleman',name:'Fantassin',head:'helmet',vest:true,pack:'kit',gun:'std'},
 {id:'light',name:'Infanterie légère',head:'soft',vest:'rig',pack:'small',gun:'std',sleeves:.5,pads:{knee:false,elbow:false},extra:['beltPouches']},
 {id:'heavy',name:'Infanterie lourde',head:'helmet',vest:'heavy',pack:'none',gun:'lmg',extra:['mandible','beltPouches'],pads:{knee:true,elbow:true}},
 {id:'officer',name:'Officier',head:'soft',vest:'rig',pack:'none',gun:null,holster:true,extra:['binoculars','rank']},
 {id:'commander',name:'Commandant',head:'command',vest:false,pack:'none',gun:null,holster:true,extra:['coat','rank','gold']},
 {id:'scout',name:'Éclaireur',head:'boonie',vest:'rig',pack:'radio',gun:'std',extra:['binoculars','scarf'],sleeves:.5},
 {id:'marksman',name:'Tireur de précision',head:'ghillie',vest:'rig',pack:'none',gun:'dmr',extra:['facepaint']},
 {id:'support',name:'Soutien · Mitrailleur',head:'helmet',vest:true,pack:'ruck',gun:'lmg',extra:['beltPouches']},
 {id:'medic',name:'Infirmier militaire',head:'helmet',vest:true,pack:'medic',gun:null,holster:true,extra:['armband']},
 {id:'engineer',name:'Sapeur · Ingénieur',head:'helmet',vest:true,pack:'engineer',gun:'std',extra:['goggles','beltPouches'],pads:{knee:true,elbow:true}},
 {id:'special',name:'Forces spéciales',head:'special',vest:'slim',pack:'none',gun:'short',holster:true,extra:['balaclava'],pads:{knee:true,elbow:true}},
 {id:'crew',name:'Équipage de blindé',head:'crew',vest:false,pack:'none',gun:null,holster:true,suit:'Coverall',extra:['yoke']},
 {id:'pilot',name:'Pilote',head:'pilot',vest:'survival',pack:'none',gun:null,holster:true,suit:'FlightSuit',extra:['gsuit']},
 {id:'antitank',name:'Antichar',head:'helmet',vest:true,pack:'small',gun:'std',extra:['launcherAT']},
 {id:'antiair',name:'Antiaérien',head:'helmet',vest:true,pack:'radio',gun:null,holster:true,extra:['launcherAA']},
 {id:'logistics',name:'Logistique',head:'soft',vest:false,pack:'frame',gun:null,extra:['yoke','workGloves'],sleeves:.5,pads:{knee:false,elbow:false}},
];

function soldier(army,role,env,index){
 const fem=army.female.includes(role.id),cam=camoPicker(army.pattern),pal=palette(army,env),has=x=>role.extra?.includes(x);
 const winter=env==='winter',sleeves=winter?.665:(role.sleeves??army.sleeves),gloves=winter||army.gloves||has('workGloves')||!!role.suit,masked=has('balaclava');
 const skin=SKIN[army.skins[index%army.skins.length]],suit=role.suit;
 const id=army.id+'-'+role.id+(env===army.home?'':'-'+env);
 const gunStyle=role.gun==='std'?army.gun:role.gun==='short'?(army.gun==='ak'?'carbine':army.gun):role.gun;
 const materials={Skin:skin,Camo1:pal[0],Camo2:pal[1],Camo3:pal[2],Camo4:pal[3],Vest:mix(pal[1],army.webbing,.5),Helmet:mix(pal[0],'#30352c',.35),Webbing:army.webbing,Pouch:mix(pal[0],army.webbing,.6),Pack:mix(pal[1],army.webbing,.35),
  Pad:mix(army.webbing,'#1c1d1c',.5),Boots:winter?'#4a4038':army.id==='coalition'?'#a08860':'#2e2823',Sole:'#191817',Gloves:winter?'#d9dcd8':has('workGloves')?'#b08d57':'#2f302c',Insignia:army.insignia,
  Gun:metal('#2c2e31',.55,.35),GunFurniture:army.furniture,Lens:{color:'#2f6f8f',roughness:.2,metallic:.3},Steel:metal('#8b9096',.45,.6),Wood:'#7a5a36',Leather:'#4a3222',Gold:metal('#d9a72e',.35,.6),
  Mask:'#23262a',Scarf:mix(pal[2],'#8a7a55',.4),Radio:mix(pal[1],'#2c3a2c',.5),MedBag:mix(pal[0],'#7a7f6a',.3),MedBand:'#f1efe8',MedCross:'#1f8a4c',Launcher:mix(pal[1],'#3c4a34',.6),LauncherDark:'#2a2d2b',
  Visor:{color:'#1b2a33',roughness:.15,metallic:.4},Coverall:mix(pal[1],'#2f3a33',.6),FlightSuit:mix('#5d6a4a',army.tint,.3),Coat:mix(pal[1],'#3a3f33',.5),Crate:'#7a6a44',Jerrycan:mix('#4a5a3a',army.tint,.4),Paint:mix(pal[1],'#1f251a',.5),
  // Materials of the later lots are only declared on their own soldiers: the files of the first set do not change.
  ...(ROLES_MIL01.includes(role)||role.pack==='parachute'?{BombSuit:mix(pal[1],'#4a5240',.55),Drone:metal('#2a2d30',.6,.2),Canopy:mix(pal[0],'#5a5f48',.45)}:{})};
 const spec={id,name:army.name+' · '+role.name+(env===army.home?'':' ('+ENVIRONMENT_NAMES[env]+')'),base:fem?'female':'male',theme:'military',grip:role.gun?'rifle':null,weaponBone:!!role.gun,weapon:role.gun?gunStyle+(role.gun==='short'?'-suppressed':''):null,
  slingDepth:({none:.05,small:.13,assault:.16,ruck:.2,radio:.15,medic:.18,engineer:.16,frame:.2,ammo:.2,mortar:.21,radioLong:.17,drone:.18,parachute:.18})[role.pack==='kit'?army.packs:role.pack]+(has('launcherAT')?.1:0),face:masked?'eyes':undefined,
  eyes:['#4a3524','#3b2a1c','#3b4a5a','#3f5a2e','#2b1d14'][index%5],lips:mix(skin,'#8a4a3a',.45),materials,
  hair:{style:fem?(role.head==='helmet'||role.head==='special'||role.head==='crew'||role.head==='pilot'||role.head==='ghillie'?'crop':'ponytail'):'crop',color:HAIR[(index*3+army.id.length)%HAIR.length],...(!fem&&!masked&&index%5===2&&army.id!=='jade'&&army.id!=='akatsu'?{beard:.008}:{})},
  military:{army:army.id,armyName:army.name,inspiration:army.from,role:role.id,roleName:role.name,environment:env,home:env===army.home,palettes:Object.fromEntries(Object.keys(ENVIRONMENTS).map(e=>[e,Object.fromEntries(palette(army,e).map((c,i)=>['Camo'+(i+1),c]))]))},
  outfit(tag,t,side,mid){const A=fem?.9034:1,cloth=suit||cam(mid);
   if(tag==='torso')return [t<(fem?.975:.99)&&!suit?'Bottom':'Top',cloth];if(tag==='neck')return masked?['Hat','Mask']:['Body','Skin'];
   if(tag==='head'){const [a,b]=fem?[1.448,1.698]:[1.555,1.826],f=(t-a)/(b-a);return masked&&(f<.46||f>.6)?['Hat','Mask']:['Body','Skin']}
   if(tag==='arm')return t<sleeves*A?['Top',cloth]:['Body','Skin'];if(tag==='hand')return gloves?['Gloves','Gloves']:['Body','Skin'];
   if(tag==='leg')return t<army.bootTop*(fem?.923:1)?['Shoes','Boots']:[suit?'Top':'Bottom',cloth];return ['Shoes','Boots']},
  dress(c){const u=units(c),{W}=c,pads=winter?{knee:army.pads.knee,elbow:false}:role.pads??army.pads,clothAt=suit||cam;
   // Cuffs, collar, trouser blousing.
   c.band('neck',u.Y(1.487),.035,.013,'Top',suit||'Camo1');for(const s of ['Left','Right']){c.band('arm'+s,u.A(sleeves-.02),sleeves<.6?.05:.04,sleeves<.6?.013:.007,'Top',suit||'Camo1');c.band('leg'+s,u.L(army.bootTop+.13),.06,.008,suit?'Top':'Bottom',suit||'Camo1')}
   legGear(c,u,army,{pads,holster:role.holster,gsuit:has('gsuit')});
   if(army.tape)for(const s of ['Left','Right'])c.band('arm'+s,u.A(.38),.03,.009,'Gear','Insignia');
   // Body armour and webbing.
   const kit=army.vest;
   if(role.vest===true)vest(c,u,kit,cam);
   else if(role.vest==='rig')vest(c,u,{rig:true,grow:.022,pouches:kit.rig?kit.pouches:'double'},cam);
   else if(role.vest==='heavy')vest(c,u,{...kit,rig:false,from:1.0,grow:(kit.grow||.03)+.006,collar:.024,groin:true,shoulders:true,plate:true,pouches:kit.pouches==='wide'?'wide':'triple'},cam);
   else if(role.vest==='slim')vest(c,u,{from:1.1,grow:.026,cummerbund:true,pouches:'triple',plate:false},'Vest');
   else if(role.vest==='eod')bombSuit(c,u);
   else if(role.vest==='survival'){c.shell('torso',u.Y(1.1),u.Y(1.4),.02,'Gear','Vest',{arc:[HALF+.25,HALF+2*PI-.25],sides:14});pouches(c,u,'double',1.2,.02);c.band('torso',u.Y(1.06),.03,.016,'Gear','Webbing')}
   if(has('yoke'))for(const x of [-1,1])c.cord('Gear','Webbing',[[1.0,HALF-x*.5],[1.2,HALF-x*.62],[1.4,HALF-x*.75],[1.445,HALF-x*1.25],[1.4,-HALF+x*.7],[1.2,-HALF+x*.35],[1.0,-HALF+x*.3]].map(([y,th])=>({p:c.point('torso',u.Y(y),th,.012),w:c.weights('torso',u.Y(y))})),.013,{sides:4});
   if(has('beltPouches'))pouches(c,u,'belt');if(has('bandolier'))bandolier(c,u);if(has('controller'))piece(c,'tool','drone-controller','Socket_Back',()=>controller(c,u));if(has('detector'))piece(c,'tool','mine-detector','Socket_Back',()=>detector(c,u));
   if(has('coat')){c.skirt(u.Y(.99),u.Y(.62),{grow:.022,flare:.05,garment:'Top',material:'Coat',sides:14,arc:[HALF+.12,HALF+2*PI-.12]});c.shell('torso',u.Y(.99),u.Y(1.44),.014,'Top','Coat',{arc:[HALF+.12,HALF+2*PI-.12],sides:14});
    for(const s of ['Left','Right'])c.shell('arm'+s,u.A(.2),u.A(.67),.012,'Top','Coat');c.band('torso',u.Y(1.0),.04,.03,'Gear','Leather');c.box('Gear','Gold',c.point('torso',u.Y(1.0),HALF,.032),[.045,.04,.012],W({Hips:1}),{bevel:.3});
    for(const y of [1.12,1.22,1.32])for(const x of [-1,1])c.ball('Top','Gold',c.point('torso',u.Y(y),HALF+x*.32,.018),[.01,.01,.006],c.weights('torso',u.Y(y)),{segments:6,rings:3})}
   if(has('rank'))for(const s of ['Left','Right']){const x=s==='Left'?1:-1;c.box('Top',has('gold')?'Gold':'Insignia',[x*.13*u.sx,u.Y(1.45)+(has('coat')?.016:.006),-.016],[.075,.012,.05],W({[s+'Shoulder']:1}),{bevel:.3})}
   if(has('gold'))for(const i of [0,1,2])c.box('Top',['Insignia','Gold','Insignia'][i],V.add(c.point('torso',u.Y(1.33),HALF+.45,.018),[i*-.022,0,0]),[.018,.012,.006],W({Spine2:1}),{bevel:.3});
   if(has('binoculars'))binoculars(c,u);if(has('scarf')||(env==='desert'&&role.head==='helmet'))scarf(c,u);if(has('armband'))armband(c,u);
   if(winter&&!suit&&role.head!=='pilot')c.band('neck',u.Y(1.5),.065,.02,'Gear','Scarf');
   if(has('facepaint'))for(const x of [-1,1])c.box('Body','Paint',c.point('head',c.parts.face.eyeY-.03,HALF-x*.65,.002),[.05,.012,.01],u.head,{bevel:.4,rotate:[0,x*35,-x*10]});
   // Headgear.
   const cover=army.helmet.cover||army.vest.camo?cam:'Helmet';
   piece(c,'head',role.head,'Socket_Head',()=>{
   if(role.head==='helmet')helmet(c,u,{...army.helmet,...(has('mandible')?{mandible:true}:{}),...(has('goggles')||env==='desert'?{goggles:true}:{})},cover);
   else if(role.head==='soft'){if(winter&&army.soft!=='ushanka')SOFT.ushanka(c,u,'Camo2');else SOFT[army.soft](c,u,army.soft==='beret'?'Beret':army.soft==='ushanka'?'Camo2':suit||'Camo1')}
   else if(role.head==='command')SOFT[army.soft==='beret'?'beret':army.soft==='ushanka'?'ushanka':'peaked'](c,u,army.soft==='beret'?'Beret':army.soft==='ushanka'?'Coat':'Coat');
   else if(role.head==='boonie')SOFT.boonie(c,u,'Camo1');
   else if(role.head==='ghillie')ghillie(c,u,cam);
   else if(role.head==='special'){balaclava(c,u);helmet(c,u,{rim:{front:.72,side:.62,back:.6,ear:.16},grow:.028,rails:true,shroud:true,nvg:true,earcups:true},'Helmet')}
   else if(role.head==='crew'){helmet(c,u,{rim:{front:.7,side:.42,back:.4},grow:.026,ridges:true,earcups:true,chinstrap:true},'Mask');c.band('head',u.hf(.72),.03,.032,'Hat','Lens',{arc:[HALF-.6,HALF+.6],sides:6})}
   else if(role.head==='pilot')pilotHelmet(c,u);
   else if(role.head==='eod')bombHelmet(c,u);
   else if(role.head==='jump')helmet(c,u,{rim:{front:.7,side:.5,back:.48},grow:.03,goggles:true,band:true},cover);
   if(has('fpv'))fpvGoggles(c,u)});
   // Pack, launcher, weapon.
   piece(c,'pack',role.pack==='kit'?army.packs:role.pack,'Socket_Back',()=>pack(c,u,role.pack==='kit'?army.packs:role.pack,cam));
   if(has('launcherAT'))piece(c,'launcher','at','Socket_Back',()=>launcher(c,u,'at'));if(has('launcherAA'))piece(c,'launcher','aa','Socket_Back',()=>launcher(c,u,'aa'));
   if(role.gun)gun(c,gunStyle,{suppressed:role.gun==='short'});
  }};
 if(army.soft==='beret')materials.Beret=army.softColor;
 return spec;
}
// War Military Collection, lot MIL.01: the roles the sixteen above did not cover. They come after every
// existing soldier, so no identifier and no file of the first set changes.
export const ROLES_MIL01=[
 {id:'recruit',name:'Recrue',head:'soft',vest:false,pack:'none',gun:'std',pads:{knee:false,elbow:false}},
 {id:'grenadier',name:'Grenadier',head:'helmet',vest:true,pack:'small',gun:'gl',extra:['bandolier','beltPouches']},
 {id:'heavygunner',name:'Mitrailleur lourd',head:'helmet',vest:'heavy',pack:'ammo',gun:'hmg',extra:['mandible'],pads:{knee:true,elbow:true}},
 {id:'mortar',name:'Opérateur mortier',head:'helmet',vest:true,pack:'mortar',gun:'std',extra:['beltPouches'],pads:{knee:true,elbow:false}},
 {id:'eod',name:'Démineur',head:'eod',vest:'eod',pack:'none',gun:null,extra:['detector'],pads:{knee:false,elbow:false}},
 {id:'radio',name:'Opérateur radio',head:'helmet',vest:true,pack:'radioLong',gun:'std',extra:['beltPouches']},
 {id:'droneop',name:'Opérateur drone',head:'soft',vest:'rig',pack:'drone',gun:'short',extra:['controller','fpv']},
 {id:'para',name:'Parachutiste',head:'jump',vest:true,pack:'parachute',gun:'std',pads:{knee:true,elbow:true}},
];
// Every army × every role in the army's home camouflage, plus the rifleman in the three other environments.
// Special units: operators built from the same wardrobe, in the seven factions. No new garment: only new combinations.
export const ROLES_SPECIAL=[
 {id:'commando',name:'Commando',head:'special',vest:'heavy',pack:'small',gun:'short',holster:true,extra:['balaclava','goggles','beltPouches'],pads:{knee:true,elbow:true}},
 {id:'sniper',name:'Tireur d\'élite',head:'ghillie',vest:'slim',pack:'small',gun:'dmr',extra:['facepaint','scarf','binoculars']},
 {id:'recon',name:'Reconnaissance spéciale',head:'boonie',vest:'slim',pack:'radioLong',gun:'short',extra:['facepaint','binoculars','scarf'],sleeves:.5},
 {id:'breacher',name:'Assaut · Effraction',head:'helmet',vest:'heavy',pack:'engineer',gun:'short',extra:['mandible','goggles','beltPouches'],pads:{knee:true,elbow:true}},
 {id:'freefall',name:'Chuteur opérationnel',head:'jump',vest:'slim',pack:'parachute',gun:'short',holster:true,extra:['goggles','balaclava'],pads:{knee:true,elbow:true}},
 {id:'jtac',name:'Contrôleur aérien avancé',head:'special',vest:'rig',pack:'radioLong',gun:'std',extra:['binoculars','beltPouches'],pads:{knee:true,elbow:false}},
];
export const MILITARY=ARMIES.flatMap((army,a)=>[
 ...ROLES.map((role,r)=>soldier(army,role,army.home,a*5+r)),
 ...Object.keys(ENVIRONMENTS).filter(e=>e!==army.home).map((env,i)=>soldier(army,ROLES[0],env,a*5+i+1))]).concat(ARMIES.flatMap((army,a)=>ROLES_MIL01.map((role,r)=>soldier(army,role,army.home,a*7+r+3)))).concat(ARMIES.flatMap((army,a)=>ROLES_SPECIAL.map((role,r)=>soldier(army,role,army.home,a*11+r+5))));

// The same long guns as standalone props (origin at the palm, like Socket_RightHand and Socket_Weapon): a game
// hides the soldier's Weapon mesh and spawns one of these when a weapon must really leave its owner.
export const WEAPONS=[
 {id:'assault-rifle-k',name:'Fusil d\'assaut K (crosse bois)',style:'ak',furniture:'#6b4426'},
 {id:'assault-rifle-b',name:'Fusil d\'assaut B (bullpup)',style:'bullpup',furniture:'#2c2e31'},
 {id:'assault-rifle-b-suppressed',name:'Fusil d\'assaut B silencieux',style:'bullpup',furniture:'#2c2e31',suppressed:true},
 {id:'carbine-m',name:'Carabine M (rail et viseur)',style:'carbine',furniture:'#4d4a3a'},
 {id:'carbine-m-suppressed',name:'Carabine M silencieuse',style:'carbine',furniture:'#2c2e31',suppressed:true},
 {id:'marksman-rifle',name:'Fusil de précision',style:'dmr',furniture:'#4a4d3a'},
 {id:'light-machine-gun',name:'Mitrailleuse légère',style:'lmg',furniture:'#3a3d40'},
 {id:'grenade-launcher',name:'Lance-grenades à barillet',style:'gl',furniture:'#3a3d40'},
 {id:'heavy-machine-gun',name:'Mitrailleuse lourde',style:'hmg',furniture:'#3a3d40'},
];
