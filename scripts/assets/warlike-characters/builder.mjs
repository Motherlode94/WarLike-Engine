// Assembles one character: body surface (garment per region), face, hair, clothing shells and props.
import {SkinnedMesh,V} from './mesh.mjs';
import {skeleton} from './skeleton.mjs';
import {bodyParts} from './body.mjs';
const P='mixamorig:';
export const W=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[P+k,v]));
const HALF=Math.PI/2;

export function buildCharacter(spec){
 const sk=skeleton(spec.base),parts=bodyParts(spec.base,sk),mesh=new SkinnedMesh();
 for(const [name,m] of Object.entries(spec.materials)){const o=typeof m==='string'?{color:m}:m;mesh.material(name,o.color,o)}
 const look=(tag,t,side)=>spec.outfit(tag,t,side);
 // ---- Body surface: every quad takes the garment of its region.
 const surface=(name,tag,side,{capStart=false,capEnd=false,t0,t1}={})=>{const part=parts[name];const {ts,rings}=part.rings(t0??part.keys[0].t,t1??part.keys.at(-1).t);
  mesh.loft(rings,{pick:i=>look(tag,(ts[i]+ts[i+1])/2,side),capStart,capEnd})};
 surface('torso','torso');surface('neck','neck');surface('head','head',null,{capStart:true,capEnd:true});
 for(const s of ['Left','Right']){
  surface('arm'+s,'arm',s);surface('hand'+s,'hand',s,{capEnd:true});surface('leg'+s,'leg',s);surface('foot'+s,'foot',s,{capStart:true,capEnd:true});
  // Thumb: a short tapered tube from the side of the palm towards the front.
  const hand=parts['hand'+s],x=s==='Left'?1:-1,k=hand.keys[1],root=V.add(hand.origin,[x*k.t,-.008,.03]),[g,m]=look('hand',k.t,s);
  mesh.tube(g,m,root,V.add(root,[x*.045,-.012,.045]),.015,.011,W({[s+'Hand']:1}),{sides:6});
 }
 // ---- Context for the outfit: shells, bands and props in body coordinates.
 const ctx={sk,parts,mesh,W,
  shell(name,t0,t1,grow,garment,material,{arc=null,clamp=null,lip=true,capEnd=false,sides,shape=null}={}){const part=parts[name];
   const o={grow,arc,clamp,sides:sides??part.sides,shape};const {rings}=part.rings(t0,t1,o);
   if(lip){rings.unshift(part.ring(t0,{...o,grow:grow*.2}));if(!capEnd)rings.push(part.ring(t1,{...o,grow:grow*.2}))}
   mesh.loft(rings,{pick:()=>[garment,material],open:!!arc,capEnd,capLift:grow})},
  band(name,t,width,grow,garment,material,o={}){ctx.shell(name,t-width/2,t+width/2,grow,garment,material,o)},
  point:(name,t,th,grow=0)=>parts[name].point(t,th,grow),
  weights:(name,t)=>parts[name].key(t).weights,
  box:(garment,material,center,size,w,o)=>mesh.bevelBox(garment,material,center,size,w,o),
  ball:(garment,material,center,radii,w,o)=>mesh.ellipsoid(garment,material,center,radii,w,o),
  tube:(garment,material,a,b,r0,r1,w,o)=>mesh.tube(garment,material,a,b,r0,r1,w,o),
  hull:(garment,material,faces,w)=>mesh.hull(garment,material,faces,w),
  // A strap or cord following points [{p,w}] (weights per point).
  cord(garment,material,points,r,{sides=5}={}){for(let i=0;i<points.length-1;i++)mesh.tube(garment,material,points[i].p,points[i+1].p,r,r,[points[i].w,points[i+1].w],{sides,capStart:i===0,capEnd:i===points.length-2})},
 };
 face(ctx,spec);
 if(spec.hair)hair(ctx,spec.hair);
 spec.dress?.(ctx);
 return {sk,mesh,parts};
}

// Hairline: a height for every angle around the head (front, sides, back as fractions of the head).
const headSpan=head=>[head.keys[0].t,head.keys.at(-1).t];
const hairline=(head,{front,side,back})=>{const [a,b]=headSpan(head),h=f=>a+(b-a)*f;return th=>{const s=Math.sin(th);return h(side)+(h(front)-h(side))*Math.max(0,s)**1.5+(h(back)-h(side))*Math.max(0,-s)**1.5}};
export const headFrac=(ctx,f)=>{const [a,b]=headSpan(ctx.parts.head);return a+(b-a)*f};

function face(ctx,spec){
 const F=ctx.parts.face,{mesh}=ctx,head=ctx.parts.head,w=ctx.W({Head:1}),skin='Skin',G='Body';
 mesh.material('Eye','#f1eee6',{roughness:.35});mesh.material('Iris',spec.eyes||'#3b2a1c',{roughness:.3});mesh.material('Lips',spec.lips||'#9c5a4a');
 const brows=spec.hair?.color||spec.brows||'#3a2c22';mesh.material('Brows',brows);
 for(const x of [-1,1]){
  const th=Math.acos(Math.min(.95,F.eyeX/head.key(F.eyeY).w)),theta=x>0?th:Math.PI-th,s=head.point(F.eyeY,theta);
  const eye=V.add(s,[0,0,-.005]);mesh.ellipsoid(G,'Eye',eye,[.016,.0115,.008],w,{segments:12,rings:6});
  mesh.ellipsoid(G,'Iris',V.add(eye,[0,-.0005,.0066]),[.0078,.0088,.0032],w,{segments:10,rings:4});
  mesh.ellipsoid(G,'Brows',V.add(eye,[0,.0095,.0035]),[.0175,spec.base==='female'?.0035:.0025,.006],w,{segments:10,rings:3});
  const b=head.point(F.brow,x>0?th*1.02:Math.PI-th*1.02);mesh.bevelBox(G,'Brows',V.add(b,[0,0,.002]),[.034,.008,.012],w,{rotate:[0,x*-12,x*-7],bevel:.3});
  const ear=head.point(F.ear[1],x>0?0:Math.PI);mesh.ellipsoid(G,skin,V.add(ear,[x*.004,0,-.004]),[.011,.026,.02],w,{segments:7,rings:4,rotate:[0,x*-15,0]});
 }
 const top=head.point(F.nose[0],HALF,-.003),tipY=F.nose[1],base=head.point(tipY,HALF,-.004),tip=[0,tipY+.008,base[2]+.017];
 const L=head.point(tipY+.003,HALF-.16,-.002),R=head.point(tipY+.003,HALF+.16,-.002),under=[0,tipY-.002,base[2]+.007];
 mesh.hull(G,skin,[[top,tip,L],[top,R,tip],[L,tip,under],[tip,R,under],[top,L,base],[top,base,R],[L,under,base],[base,under,R]],w);
 const m=head.point(F.mouthY,HALF,-.004);const fem=spec.base==='female';mesh.bevelBox(G,'Lips',V.add(m,[0,.003,0]),[fem?.032:.038,fem?.007:.006,.012],w,{bevel:.4});mesh.bevelBox(G,'Lips',V.add(m,[0,-.0035,-.001]),[fem?.028:.032,fem?.008:.006,.012],w,{bevel:.45});
}

function hair(ctx,o){
 const {mesh,parts}=ctx,head=parts.head,G='Hair';mesh.material('Hair',o.color,{roughness:.7});
 const styles={short:{front:.73,side:.52,back:.34,grow:.012},crop:{front:.76,side:.6,back:.42,grow:.007},ponytail:{front:.64,side:.46,back:.3,grow:.013},bun:{front:.7,side:.48,back:.32,grow:.013}};
 const s=styles[o.style]||styles.short,line=hairline(head,s),[a,b]=headSpan(head),t0=a+(b-a)*Math.min(s.front,s.side,s.back);
 ctx.shell('head',t0,b,s.grow,G,'Hair',{clamp:(th,t)=>Math.max(t,line(th)),capEnd:true,sides:16,
  // A little volume on top and a fringe that sits forward.
  shape:(th,x,y,k)=>{const lift=Math.max(0,(k.t-(a+(b-a)*.75))/((b-a)*.25));return [x*(1+.05*lift),y*(1+.04*lift)]}});
 if(o.style==='ponytail'){const back=head.point(a+(b-a)*.52,-HALF,s.grow);const n=ctx.sk.base==='female'?.935:1;
  const pts=[[0,0,0,{Head:1}],[0,-.02,-.035,{Head:1}],[0,-.09,-.055,{Head:.6,Neck:.4}],[0,-.17,-.06,{Neck:.6,Spine2:.4}],[0,-.24,-.05,{Spine2:1}]];
  mesh.ellipsoid(G,'Hair',V.add(back,[0,.005,.005]),[.035,.03,.03],ctx.W({Head:1}),{segments:8,rings:4});
  const rad=[.03,.034,.03,.022,.012];
  for(let i=0;i<pts.length-1;i++)mesh.tube(G,'Hair',V.add(back,V.mul(pts[i].slice(0,3),n)),V.add(back,V.mul(pts[i+1].slice(0,3),n)),rad[i],rad[i+1],[ctx.W(pts[i][3]),ctx.W(pts[i+1][3])],{sides:8,capStart:i===0,capEnd:i===pts.length-2});
  mesh.tube(G,o.tie||'Hair',V.add(back,[0,-.012,-.03]),V.add(back,[0,-.03,-.04]),.026,.026,ctx.W({Head:1}),{sides:8});
 }
 if(o.style==='bun'){const top=head.point(a+(b-a)*.78,-HALF,s.grow);mesh.ellipsoid(G,'Hair',V.add(top,[0,.02,-.02]),[.05,.045,.045],ctx.W({Head:1}),{segments:10,rings:6})}
 if(o.beard){const F=parts.face,top=th=>{const s=Math.sin(th);return s>.3?F.mouthY-.006:F.ear[1]-.01*(1-Math.max(0,s))};
  ctx.shell('head',a,F.ear[1],o.beard,G,'Hair',{arc:[-.35,Math.PI+.35],sides:14,lip:false,clamp:(th,t)=>Math.min(t,top(th))});
  const m=head.point(F.mouthY+.012,HALF,.002);mesh.bevelBox(G,'Hair',m,[.06,.014,.016],ctx.W({Head:1}),{bevel:.35});}
}
