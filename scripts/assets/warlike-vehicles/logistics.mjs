// WAR VEHICLES COLLECTION · lot VEH.04 — Logistique (15). Original, fictional civil transport: a van, rigid trucks,
// tractors, semi-trailers and warehouse machines. No brand, no real livery, no company name.
// Convention: metres, +Y up, +Z forward, origin on the ground at the centre of the vehicle.
// Wheels, steering knuckles, doors, rear doors, landing gear, fork mast and forks are separate nodes on their pivots.
// A tractor carries Socket_FifthWheel, a semi-trailer Socket_Kingpin: the engine couples them, no clip moves Hull.
// Materials: Paint1 (cab), Paint2 (body, container, tank), Paint3 (chassis trim, bumpers), Insignia (plates, blank panels).
import {PI,spin,swing,slide} from './kit.mjs';
import {SIDES} from './armor.mjs';
export const LOGISTICS_MATERIALS={Rim:{color:'#b9bcc0',metallic:.8,roughness:.35},Interior:{color:'#2a2a2c',roughness:.9},Steel:{color:'#8d9298',metallic:.9,roughness:.35},Alu:{color:'#c3c7cb',metallic:.8,roughness:.4},Deck:{color:'#6b4a2a',roughness:.85},Hazard:{color:'#e0b020',roughness:.6}};
const P=(v,n)=>v.damaged?'paint':'Paint'+n,rad=d=>d*PI/180,deg=r=>r*180/PI,lerp=(a,b,t)=>a+(b-a)*t,metal=(v,m)=>v.damaged?'Rust':m;
// A plain box of twelve triangles (the kit's bevelled box always costs sixty-four).
function cube(v,node,mat,c,size,rotate){const [rx,ry,rz]=(rotate||[0,0,0]).map(rad),R=p=>{let [x,y,z]=p;[y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];[x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];[x,y]=[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)];return [c[0]+x,c[1]+y,c[2]+z]},[a,b,d]=size.map(q=>q/2),Q=(i,j,k)=>R([i*a,j*b,k*d]);
 v.m.hull(node,v.mat(mat,c),[[Q(-1,-1,-1),Q(1,-1,-1),Q(1,1,-1),Q(-1,1,-1)],[Q(-1,-1,1),Q(1,-1,1),Q(1,1,1),Q(-1,1,1)],[Q(-1,-1,-1),Q(-1,-1,1),Q(-1,1,1),Q(-1,1,-1)],[Q(1,-1,-1),Q(1,-1,1),Q(1,1,1),Q(1,1,-1)],[Q(-1,-1,-1),Q(1,-1,-1),Q(1,-1,1),Q(-1,-1,1)],[Q(-1,1,-1),Q(1,1,-1),Q(1,1,1),Q(-1,1,1)]],{})}
/** Large panels are always plain boxes; small parts are bevelled on the master and plain below it. */
function setup(v){const box=v.box.bind(v);v.box=(n,m,c,size,o={})=>o.plain||v.lod>=1&&Math.max(...size)<.9?cube(v,n,m,c,size,o.rotate):box(n,m,c,size,o);v.panel=(n,m,c,size,rotate)=>cube(v,n,m,c,size,rotate)}
const T=(v,node,mat,a,b,r,sides=7,r1=r)=>v.tube(node,mat,a,b,r,r1,{sides});
// ---------------------------------------------------------------- Running gear
/** Axles: zs = their positions; dual = indexes with twin tyres; the first axle steers unless steer is false. */
function wheels(v,{W,zs,r,ww,dual=[],steer=true,guards=true,rim='Rim'}){const names=[];
 zs.forEach((z,i)=>{T(v,'Hull',metal(v,'DarkMetal'),[-W/2+ww,r,z],[W/2-ww,r,z],.06,6);v.mid(()=>v.box('Hull',metal(v,'DarkMetal'),[0,r,z],[.3,.26,.3],{bevel:.3}));
  for(const [s,k] of SIDES){const two=dual.includes(i),x=k*(W/2-ww/2),p=[x,r,z],name='Wheel_'+s+(i+1),parent=steer&&i===0?v.node('Steer_'+s,'Hull',p):'Hull';v.node(name,parent,p);names.push(name);
   if(!v.lost(name,.22)){const S=v.lod===2?10:v.lod===1?14:20,tyre=(c)=>{v.tube(name,'Rubber',[c-ww/2,r,z],[c+ww/2,r,z],r,r,{sides:S});v.fine(()=>{for(const d of [-.2,.2])v.tube(name,'DarkMetal',[c+d*ww-.01,r,z],[c+d*ww+.01,r,z],r*1.004,r*1.004,{sides:S,capStart:false,capEnd:false})})};tyre(x);if(two)tyre(x-k*ww*1.12);
    const f=x+k*(ww/2+.004);v.tube(name,metal(v,rim),[x+k*ww*.2,r,z],[f,r,z],r*.6,r*.56,{sides:14});v.mid(()=>{v.tube(name,metal(v,'Steel'),[f,r,z],[f+k*(two?-.06:.05),r,z],r*.26,r*.22,{sides:10});v.fine(()=>{for(let n=0;n<8;n++){const a=n/8*PI*2;cube(v,name,'DarkMetal',[f+k*.006,r+Math.sin(a)*r*.38,z+Math.cos(a)*r*.38],[.014,.04,.04])}})})}
   if(guards&&!(steer&&i===0)){const gw=two?ww*2.2:ww+.06,gx=two?x-k*ww*.56:x;v.box('Hull',P(v,3),[gx,r*2+.09,z],[gw,.035,r*2.3],{plain:true});v.mid(()=>{v.box('Hull','Rubber',[gx,r*.95,z-r*1.2],[gw,r*1.3,.02],{plain:true})})}}});return names}
// ---------------------------------------------------------------- Cabs
/**
 * A cab extruded from its side profile. kind: 'cabover' (flat nose), 'bonnet' (long nose), 'van' (one-box front).
 * zf = front, zb = back of the cab, f = floor of the body, H = roof. Returns what the bodies need.
 */
function cab(v,{kind='cabover',W,zf,zb,f,H,belt,hood=1.2,sleeper=false,deflector=0,stack=false}){const hw=W/2*.97,body=P(v,1),doors=[],by=belt??f+(H-f)*.5;let prof,ws0,ws1,cowl=zf;
 if(kind==='cabover'){prof=[[zb,f],[zf-.04,f],[zf,f+.45],[zf-.03,by],[zf-.26,H-.14],[zf-.48,H],[zb,H]];ws0=[zf-.03,by];ws1=[zf-.26,H-.14]}
 else if(kind==='bonnet'){cowl=zf-hood;const hy=by-.02;prof=[[zb,f],[zf-.05,f],[zf,f+.4],[zf-.02,hy-.14],[zf-.16,hy],[cowl,hy+.06],[cowl-.34,H-.14],[cowl-.56,H],[zb,H]];ws0=[cowl,hy+.06];ws1=[cowl-.34,H-.14]}
 else{cowl=zf-.75;prof=[[zb,f],[zf-.1,f],[zf,f+.32],[zf-.06,by-.26],[cowl,by],[cowl-.56,H-.08],[cowl-.8,H],[zb,H]];ws0=[cowl,by];ws1=[cowl-.56,H-.08]}
 v.prism('Hull',body,prof,-hw,hw,{nx:1,cell:9});
 // Windscreen, side windows, doors (hinged at the front edge), handles, steps.
 const wl=Math.hypot(ws1[0]-ws0[0],ws1[1]-ws0[1]),wa=Math.atan2(ws1[1]-ws0[1],ws0[0]-ws1[0]);v.panel('Hull','Glass',[0,(ws0[1]+ws1[1])/2+.01,(ws0[0]+ws1[0])/2+.012],[hw*1.82,.02,wl*.86],[deg(wa),0,0]);
 v.fine(()=>{for(const s of [-1,1])v.box('Hull','DarkMetal',[s*hw*.42,(ws0[1]+ws1[1])/2-wl*.2,(ws0[0]+ws1[0])/2+.06],[hw*.7,.012,.016],{plain:true,rotate:[0,0,s*9]})});
 const d0=ws1[0]-.02,d1=Math.max(zb+.12,d0-(kind==='van'?1.05:.95));for(const [s,k] of SIDES){const n='Door_'+s,x=k*(hw+.012);v.node(n,'Hull',[k*hw,f,d0]);doors.push([n,k>0?-62:62]);if(v.lost(n,.3))continue;
  v.panel(n,body,[x,(f+.12+by)/2,(d0+d1)/2],[.024,by-f-.12,d0-d1]);v.panel(n,'Glass',[x,(by+H-.16)/2+.02,(d0+d1)/2-.03],[.02,H-.2-by,d0-d1-.14]);v.mid(()=>{v.box(n,metal(v,'DarkMetal'),[x+k*.016,by-.12,d1+.12],[.02,.03,.14],{bevel:.3});v.box(n,metal(v,'DarkMetal'),[x,(f+by)/2+.2,d0],[.03,by-f-.3,.02],{plain:true})})}
 if(kind!=='van')v.mid(()=>{for(const [,k] of SIDES){v.box('Hull',metal(v,'Steel'),[k*(hw+.02),f-.22,(d0+d1)/2],[.2,.04,.5],{bevel:.2});v.box('Hull',metal(v,'Steel'),[k*(hw+.02),f-.48,(d0+d1)/2],[.2,.04,.44],{bevel:.2})}});
 // Nose: grille, bumper, lamps, plate; mirrors; roof lamps.
 const gy=kind==='van'?f+.42:f+.62;v.box('Hull','DarkMetal',[0,gy,zf+.006],[W*(kind==='bonnet'?.5:.6),kind==='van'?.2:.5,.05],{bevel:.15});v.fine(()=>{for(let i=0;i<(kind==='van'?3:6);i++)v.box('Hull',metal(v,'Steel'),[0,gy-(kind==='van'?.07:.2)+i*.07,zf+.035],[W*(kind==='bonnet'?.46:.56),.016,.012],{plain:true})});
 v.box('Hull',P(v,3),[0,f+(kind==='van'?.08:.06),zf+.05],[W*.98,kind==='van'?.26:.34,.2],{bevel:.25});v.mid(()=>v.box('Hull','Insignia',[0,f+.08,zf+.155],[.5,.11,.012],{plain:true}));
 for(const [s,k] of SIDES){v.box('Hull','Light',[k*W*.36,kind==='van'?f+.5:f+.1,zf+(kind==='van'?-.02:.14)],[W*.2,.12,.07],{bevel:.35});v.mid(()=>{v.box('Hull','Hazard',[k*W*.46,kind==='van'?f+.34:f+.26,zf+.1],[.08,.06,.05],{bevel:.35});
   const my=by+.12,mz=ws0[0]-.12;T(v,'Hull',metal(v,'DarkMetal'),[k*hw,my+.2,mz],[k*(hw+.24),my+.24,mz+.04],.014,5);T(v,'Hull',metal(v,'DarkMetal'),[k*hw,my-.1,mz],[k*(hw+.24),my-.12,mz+.04],.014,5);v.box('Hull',metal(v,'DarkMetal'),[k*(hw+.27),my+.06,mz+.04],[.05,kind==='van'?.26:.46,.16],{bevel:.3})});v.socket('Socket_Light_'+s,'Hull',[k*W*.36,f+.3,zf+.2])}
 if(kind!=='van')v.fine(()=>{for(let i=0;i<5;i++)v.box('Hull','Hazard',[lerp(-hw*.7,hw*.7,i/4),H+.02,ws1[0]-.3],[.07,.04,.06],{bevel:.3});v.box('Hull',P(v,3),[0,H-.06,ws1[0]+.02],[hw*1.9,.05,.26],{bevel:.25,rotate:[-12,0,0]})});
 if(sleeper)v.mid(()=>{for(const [,k] of SIDES)v.panel('Hull','Glass',[k*(hw+.008),by+.36,zb+.5],[.02,.3,.4])});
 if(deflector)v.prism('Hull',body,[[zb,H],[ws1[0]-.3,H],[zb+.25,H+deflector],[zb,H+deflector]],-hw*.92,hw*.92,{nx:1,cell:9});
 if(stack)for(const k of stack===2?[-1,1]:[1]){T(v,'Hull',metal(v,'Alu'),[k*(hw-.1),f-.1,zb-.16],[k*(hw-.1),H+.25,zb-.16],.07,10);v.mid(()=>T(v,'Hull',metal(v,'Steel'),[k*(hw-.1),f+.3,zb-.16],[k*(hw-.1),H-.3,zb-.16],.1,10));v.socket('Socket_Exhaust','Hull',[k*(hw-.1),H+.3,zb-.16])}
 // Inside: seats, dashboard, steering wheel on its own node.
 const sx=hw*.5,sy=f+.5,sz=ws1[0]-.55;for(const x of [sx,-sx]){v.box('Hull','Interior',[x,sy,sz],[.5,.14,.5],{plain:true});v.box('Hull','Interior',[x,sy+.42,sz-.26],[.5,.76,.12],{plain:true,rotate:[-8,0,0]})}v.box('Hull','Interior',[0,by-.1,ws0[0]-.3],[hw*1.9,.2,.3],{plain:true});
 v.node('SteeringWheel','Hull',[sx,by+.02,sz+.42]);v.tube('SteeringWheel','Interior',[sx,by+.02,sz+.42],[sx,by+.035,sz+.44],.21,.21,{sides:10});v.tube('Hull','Interior',[sx,by-.12,sz+.62],[sx,by+.02,sz+.42],.025,.025,{sides:5});
 v.socket('Socket_Driver','Hull',[sx,sy+.1,sz]);v.socket('Socket_Passenger','Hull',[-sx,sy+.1,sz]);v.socket('Socket_Camera_Cockpit','Hull',[sx,by+.4,sz-.05]);
 return {doors,hw,by,cowl,d0,d1}}
/** Chassis rails, cross members, fuel tank, side guards, rear underrun bar and lamps. */
function chassis(v,{W,z0,z1,y,tank=0,guard=null,lamps=true}){for(const [,k] of SIDES)v.box('Hull',metal(v,'DarkMetal'),[k*.42,y-.12,(z0+z1)/2],[.09,.24,z0-z1],{plain:true});v.mid(()=>{const n=Math.max(2,Math.round((z0-z1)/1.2));for(let i=0;i<=n;i++)v.box('Hull',metal(v,'DarkMetal'),[0,y-.14,lerp(z0,z1,i/n)],[.8,.1,.08],{plain:true})});
 if(tank)for(const k of tank===2?[-1,1]:[-1]){T(v,'Hull',metal(v,'Alu'),[k*(W/2-.36),y-.36,tank[0]??z0-1.0],[k*(W/2-.36),y-.36,(tank[0]??z0-1.0)-1.0],.3,12);v.mid(()=>{for(const d of [.25,.75])v.box('Hull',metal(v,'DarkMetal'),[k*(W/2-.36),y-.36,(tank[0]??z0-1.0)-d],[.64,.64,.04],{bevel:.4})})}
 if(guard)v.mid(()=>{for(const [,k] of SIDES)for(const dy of [.0,.22])v.box('Hull',metal(v,'Alu'),[k*(W/2-.03),y-.5+dy,(guard[0]+guard[1])/2],[.03,.1,guard[0]-guard[1]],{plain:true})});
 if(lamps){v.box('Hull',metal(v,'DarkMetal'),[0,y-.5,z1+.02],[W*.96,.12,.1],{bevel:.2});for(const [,k] of SIDES){v.box('Hull','TailLight',[k*W*.38,y-.26,z1+.01],[.36,.14,.05],{bevel:.3});v.mid(()=>v.box('Hull','Hazard',[k*W*.44,y-.5,z1-.04],[.12,.1,.02],{plain:true}))}v.mid(()=>v.box('Hull','Insignia',[0,y-.26,z1-.012],[.5,.11,.012],{plain:true}));v.socket('Socket_Tow','Hull',[0,y-.5,z1-.1])}}
// ---------------------------------------------------------------- Bodies
/** A closed box body with two rear doors on their hinges; ribs, top rail, lock rods. reefer adds the cooling unit. */
function boxBody(v,{W,z0,z1,y,H,mat,reefer=false,ribs=true,canvas=false}){const m=mat||P(v,2),hw=W/2,L=z0-z1,doors=[];
 v.panel('Hull',m,[0,(y+H)/2,(z0+z1)/2+.02],[W,H-y,L-.04]);v.box('Hull',metal(v,'Alu'),[0,H-.015,(z0+z1)/2],[W+.03,.06,L+.02],{plain:true});v.box('Hull',metal(v,'Alu'),[0,y+.015,(z0+z1)/2],[W+.03,.06,L+.02],{plain:true});
 if(canvas)v.mid(()=>{for(const [,k] of SIDES){v.panel('Hull',v.damaged?'Burnt':'Canvas',[k*(hw+.012),(y+H)/2,(z0+z1)/2],[.02,H-y-.16,L-.2]);const n=Math.round(L/.7);for(let i=1;i<n;i++)v.box('Hull','DarkMetal',[k*(hw+.026),(y+H)/2,lerp(z0,z1,i/n)],[.012,H-y-.2,.04],{plain:true})}});
 else if(ribs)v.mid(()=>{const n=Math.round(L/(reefer?1.4:.6));for(const [,k] of SIDES)for(let i=1;i<n;i++)v.box('Hull',metal(v,'Alu'),[k*(hw+.008),(y+H)/2,lerp(z0,z1,i/n)],[.02,H-y-.1,.03],{plain:true})});
 v.mid(()=>{for(const [,k] of SIDES)v.box('Hull','Insignia',[k*(hw+.014),(y+H)/2+.1,(z0+z1)/2],[.012,(H-y)*.4,L*.34],{plain:true})});
 for(const [s,k] of SIDES){const n='RearDoor_'+s;v.node(n,'Hull',[k*hw,y,z1]);doors.push([n,k>0?105:-105]);if(v.lost(n,.3))continue;v.panel(n,m,[k*hw/2,(y+H)/2,z1-.016],[hw-.02,H-y-.1,.03]);v.mid(()=>{for(const d of [.3,.7])T(v,n,metal(v,'Steel'),[k*hw*d,y+.1,z1-.04],[k*hw*d,H-.1,z1-.04],.014,5);v.box(n,metal(v,'Steel'),[k*hw*.3,y+(H-y)*.4,z1-.05],[.2,.04,.03],{plain:true});for(const h of [.15,.5,.85])v.box(n,metal(v,'DarkMetal'),[k*(hw-.02),lerp(y,H,h),z1-.03],[.06,.12,.04],{plain:true})})}
 if(reefer){v.box('Hull',metal(v,'Alu'),[0,H-.55,z0+.2],[W*.8,.9,.4],{bevel:.15});v.mid(()=>{v.box('Hull','DarkMetal',[0,H-.5,z0+.405],[W*.6,.5,.02],{plain:true});v.fine(()=>{for(let i=0;i<6;i++)v.box('Hull',metal(v,'Steel'),[0,H-.72+i*.08,z0+.42],[W*.58,.016,.012],{plain:true})})})}
 v.socket('Socket_Cargo','Hull',[0,y+.06,(z0+z1)/2]);return doors}
/** A flat deck with a headboard; load: 'pallets', 'crates', 'pipes' or nothing. */
function flatBody(v,{W,z0,z1,y,load,stakes=true}){const L=z0-z1,hw=W/2;v.box('Hull',v.damaged?'Burnt':'Deck',[0,y+.05,(z0+z1)/2],[W,.1,L],{plain:true});v.box('Hull',metal(v,'Alu'),[0,y-.02,(z0+z1)/2],[W+.04,.08,L+.04],{plain:true});
 v.box('Hull',P(v,2),[0,y+.75,z0-.04],[W,1.4,.08],{plain:true});v.mid(()=>{for(const x of [-.6,0,.6])v.box('Hull',metal(v,'Alu'),[x*hw,y+.75,z0+.005],[.06,1.4,.03],{plain:true})});
 if(stakes)v.mid(()=>{const n=Math.round(L/1.3);for(const [,k] of SIDES)for(let i=0;i<=n;i++)v.box('Hull',metal(v,'Steel'),[k*(hw-.03),y+.3,lerp(z0-.3,z1+.1,i/n)],[.05,.5,.05],{plain:true})});
 if(load==='pallets'){const n=Math.floor((L-.5)/1.3);for(let i=0;i<n;i++)for(const x of [-.55,.55]){if(v.lost('pal'+i+x,.5))continue;const z=z0-.9-i*1.3;v.box('Hull','Deck',[x*hw,y+.17,z],[1.0,.14,1.15],{plain:true});v.box('Hull',i%2?'Canvas':P(v,2),[x*hw,y+.24+.45,z],[.96,.9+(i%3)*.12,1.1],{bevel:.04});v.mid(()=>v.box('Hull','DarkMetal',[x*hw,y+.7,z],[.98,.04,1.12],{plain:true}))}}
 if(load==='crates'){const n=Math.floor((L-.6)/1.5);for(let i=0;i<n;i++){if(v.lost('cr'+i,.5))continue;const z=z0-1.0-i*1.5,h=1.0+(i%2)*.3;v.box('Hull','Deck',[0,y+.1+h/2,z],[1.7,h,1.3],{bevel:.03});v.mid(()=>{for(const d of [-.5,.5])v.box('Hull','Wood',[0,y+.1+h/2,z+d],[1.74,h+.02,.08],{plain:true})})}}
 if(load==='pipes'){for(let r=0;r<2;r++)for(let c=0;c<3-r;c++)if(!v.lost('pipe'+r+c,.4)){const x=(c-(2-r)/2)*.62,py=y+.4+r*.54;T(v,'Hull',metal(v,'Steel'),[x,py,z0-.5],[x,py,z1+.4],.3,12);v.mid(()=>T(v,'Hull','Hole',[x,py,z1+.398],[x,py,z1+.39],.26,12))}v.mid(()=>{for(const z of [z0-1.2,z1+1.2])for(const [,k] of SIDES)v.box('Hull',metal(v,'Steel'),[k*.98,y+.6,z],[.06,1.1,.06],{plain:true})})}
 v.socket('Socket_Cargo','Hull',[0,y+.1,(z0+z1)/2])}
/** A tank on saddles with a catwalk, a ladder, domes and a valve box. */
function tankBody(v,{W,z0,z1,y,r=1.0,mat}){const cy=y+.14+r,m=mat||P(v,2);T(v,'Hull',m,[0,cy,z0-.3],[0,cy,z1+.3],r,16);T(v,'Hull',m,[0,cy,z0-.3],[0,cy,z0],r,14,r*.72);T(v,'Hull',m,[0,cy,z1+.3],[0,cy,z1],r,14,r*.72);
 v.mid(()=>{const n=3;for(let i=0;i<n;i++){const z=lerp(z0-.8,z1+.8,i/(n-1));v.box('Hull',metal(v,'DarkMetal'),[0,y+.1,z],[W*.8,.22,.14],{plain:true});T(v,'Hull',metal(v,'Steel'),[0,cy,z-.03],[0,cy,z+.03],r+.012,16);T(v,'Hull',metal(v,'Alu'),[0,cy+r-.02,z+.6],[0,cy+r+.1,z+.6],.26,10)}
  v.box('Hull',metal(v,'Alu'),[0,cy+r+.02,(z0+z1)/2],[.5,.03,z0-z1-.8],{plain:true});for(const k of [-1,1])T(v,'Hull',metal(v,'Steel'),[k*.3,cy+r+.3,z0-.6],[k*.3,cy+r+.3,z1+.6],.014,5);
  for(const k of [-1,1])T(v,'Hull',metal(v,'Steel'),[k*.2,y,z1-.02],[k*.2,cy+r*.9,z1+.1],.016,5);for(let i=0;i<6;i++)T(v,'Hull',metal(v,'Steel'),[-.2,y+.2+i*.3,z1],[.2,y+.2+i*.3,z1],.012,4);
  v.box('Hull',metal(v,'Alu'),[W/2-.3,y-.1,(z0+z1)/2-.6],[.4,.5,.9],{bevel:.1});v.box('Hull','Hazard',[0,cy,z1-.012],[.4,.4,.012],{plain:true,rotate:[0,0,45]})});v.socket('Socket_Cargo','Hull',[0,cy,(z0+z1)/2])}
/** A corrugated container locked on the deck, with its doors and lock rods. */
function container(v,{W,z0,z1,y,H=2.6}){const doors=boxBody(v,{W:W-.1,z0,z1,y:y+.06,H:y+.06+H,ribs:false});v.mid(()=>{const L=z0-z1,n=Math.round(L/.3);for(const [,k] of SIDES)for(let i=1;i<n;i+=2)v.box('Hull',P(v,2),[k*(W/2-.05+.014),y+.06+H/2,lerp(z0,z1,i/n)],[.028,H-.3,L/n],{plain:true});
  for(const z of [z0,z1])for(const [,k] of SIDES)for(const yy of [y+.12,y+H])v.box('Hull',metal(v,'Steel'),[k*(W/2-.06),yy,z+(z===z0?-.08:.08)],[.18,.14,.18],{plain:true})});return doors}
// ---------------------------------------------------------------- Vehicles
const drive=(names,o={})=>[{name:'Drive',duration:o.t??1,loop:true,tracks:spin(names)},{name:'Reverse',duration:(o.t??1)*1.4,loop:true,tracks:spin(names,{dir:-1})}];
const steer=(lock=28,nodes=['Steer_L','Steer_R'])=>({name:'Steer',duration:3,loop:true,tracks:[...nodes.map(n=>swing(n,'y',[[0,0],[.25,lock],[.5,0],[.75,-lock],[1,0]])),swing('SteeringWheel','z',[[0,0],[.25,-90],[.5,0],[.75,90],[1,0]])]});
const open=(name,pairs,duration=1)=>({name,duration,loop:false,tracks:pairs.map(([n,a])=>swing(n,'y',[[0,0],[1,a]]))});
function van(v,o){setup(v);const W=2.0,L=o.L??5.6,zf=L/2,zr=-zf,f=.34,H=o.H??2.45,r=.35,c=cab(v,{kind:'van',W,zf,zb:zr,f,H,belt:1.25}),names=wheels(v,{W,zs:[zf-1.0,zr+1.15],r,ww:.24,guards:false}),hw=W/2*.97,rear=[];
 for(const [,k] of SIDES)for(const z of [zf-1.0,zr+1.15])v.box('Hull','Hole',[k*(hw+.004),r+.06,z],[.02,r*2+.16,r*2.5],{bevel:.4});v.box('Hull',P(v,3),[0,f+.1,zr-.04],[W*.98,.24,.16],{bevel:.25});
 // Sliding side door (right side), rear doors, blank side panels.
 v.node('Door_Slide','Hull',[-hw,f,c.d1-.1]);if(!v.lost('slide',.3)){v.panel('Door_Slide',P(v,1),[-(hw+.014),(f+.14+H-.2)/2,c.d1-.75],[.026,H-f-.4,1.2]);v.mid(()=>v.box('Door_Slide',metal(v,'DarkMetal'),[-(hw+.03),1.2,c.d1-.25],[.02,.03,.14],{bevel:.3}))}
 for(const [s,k] of SIDES){const n='RearDoor_'+s;v.node(n,'Hull',[k*hw,f,zr]);rear.push([n,k>0?110:-110]);if(v.lost(n,.3))continue;v.panel(n,P(v,1),[k*hw/2,(f+.3+H-.14)/2,zr-.014],[hw-.02,H-f-.5,.026]);if(o.windows!==false)v.panel(n,'Glass',[k*hw/2,H-.6,zr-.03],[hw-.2,.5,.012]);v.mid(()=>v.box(n,metal(v,'DarkMetal'),[k*.08,1.2,zr-.04],[.03,.14,.02],{plain:true}))}
 v.mid(()=>{for(const [,k] of SIDES){v.box('Hull','TailLight',[k*(hw-.06),1.5,zr-.01],[.1,.5,.04],{bevel:.3});v.box('Hull',P(v,2),[k*(hw+.012),(f+H)/2+.1,(c.d1+zr)/2-.4+(k<0?-.7:0)],[.012,.7,1.5-(k<0?.4:0)],{plain:true})}v.box('Hull','Insignia',[0,f+.5,zr-.03],[.5,.11,.012],{plain:true})});
 if(o.roofRack)v.mid(()=>{for(const [,k] of SIDES)T(v,'Hull',metal(v,'Steel'),[k*hw*.8,H+.1,c.cowl-1.0],[k*hw*.8,H+.1,zr+.3],.018,5);for(let i=0;i<4;i++)T(v,'Hull',metal(v,'Steel'),[-hw*.8,H+.1,lerp(c.cowl-1.0,zr+.3,i/3)],[hw*.8,H+.1,lerp(c.cowl-1.0,zr+.3,i/3)],.016,5);T(v,'Hull',metal(v,'Alu'),[hw*.4,H+.16,c.cowl-1.2],[hw*.4,H+.16,zr+.5],.05,8)});
 v.socket('Socket_Cargo','Hull',[0,f+.1,zr+1.4]);v.socket('Socket_Exhaust','Hull',[hw*.6,f-.04,zr-.06]);v.socket('Socket_Tow','Hull',[0,f,zr-.14]);
 return [...drive(names),steer(),open('DoorsOpen',c.doors),{name:'SideDoorOpen',duration:1.2,loop:false,tracks:[slide('Door_Slide',[[0,[0,0,0]],[.15,[-.08,0,0]],[1,[-.08,0,-1.15]]])]},open('RearDoorsOpen',rear,1.2)]}
/** A rigid truck: cab, chassis, one body. */
function rigid(v,o){setup(v);const W=o.W??2.45,L=o.L,zf=L/2,zr=-zf,r=o.r??.48,y=o.deckY??1.12,cl=o.cabLen??2.1,c=cab(v,{kind:o.cab||'cabover',W,zf,zb:zf-cl,f:o.cabF??.95,H:o.cabH??2.9,hood:o.hood,deflector:o.deflector,stack:o.stack}),zs=o.zs||[zf-1.35,zr+1.5],names=wheels(v,{W,zs,r,ww:.28,dual:o.dual??zs.slice(1).map((_,i)=>i+1)});
 chassis(v,{W,z0:zf-.4,z1:zr,y,tank:o.tank??1,guard:[zs[0]-r-.5,zs[1]+r+.5]});const z0=zf-cl-.12,z1=zr+.02;let extra=[];
 if(o.body==='box'||o.body==='reefer'||o.body==='curtain')extra=[open('RearDoorsOpen',boxBody(v,{W:W+.05,z0,z1,y,H:o.bodyH??3.6,reefer:o.body==='reefer',canvas:o.body==='curtain',mat:o.body==='reefer'?'Insignia':undefined}),1.2)];
 if(o.body==='flat')flatBody(v,{W:W+.05,z0,z1,y,load:o.load});if(o.body==='tank')tankBody(v,{W,z0,z1,y,r:o.tankR??.95});
 if(o.liftgate){v.node('Liftgate','Hull',[0,y,z1]);if(!v.lost('lift',.3))v.box('Liftgate',metal(v,'Alu'),[0,y+.8,z1-.05],[W,1.6,.06],{plain:true});extra.push({name:'LiftgateDown',duration:1.5,loop:false,tracks:[swing('Liftgate','x',[[0,0],[1,-90]])]})}
 if(!c.doors.length)void 0;if(!o.stack)v.socket('Socket_Exhaust','Hull',[W/2-.3,y-.4,zr+2]);
 return [...drive(names),steer(o.lock??30),open('DoorsOpen',c.doors),...extra]}
/** A road tractor: cab, short chassis, fifth wheel. */
function tractor(v,o){setup(v);const W=2.5,L=o.L,zf=L/2,zr=-zf,r=.52,y=1.1,cl=o.cabLen??2.4,c=cab(v,{kind:o.cab||'cabover',W,zf,zb:zf-cl,f:.98,H:o.cabH??3.5,hood:o.hood,sleeper:o.sleeper,deflector:o.deflector??.5,stack:o.stack??1}),zs=o.zs,names=wheels(v,{W,zs,r,ww:.3,dual:zs.slice(1).map((_,i)=>i+1)});
 chassis(v,{W,z0:zf-.4,z1:zr,y,tank:2});const fz=(zs.at(-1)+(zs.length>2?zs.at(-2):zs.at(-1)+.5))/2+(zs.length>2?0:.1);
 v.node('FifthWheel','Hull',[0,y+.12,fz]);v.tube('FifthWheel',metal(v,'DarkMetal'),[0,y+.08,fz],[0,y+.16,fz],.48,.48,{sides:12});v.mid(()=>{v.box('FifthWheel','Hole',[0,y+.165,fz-.3],[.14,.012,.5],{plain:true});v.box('Hull',metal(v,'Steel'),[0,y+.02,fz],[1.0,.1,.9],{plain:true})});
 v.mid(()=>{v.box('Hull',metal(v,'Alu'),[0,y+.03,zf-cl-.5],[W*.86,.04,.8],{plain:true});for(const k of [-1,0,1])T(v,'Hull',k?'Rubber':metal(v,'Steel'),[k*.14,y+1.2,zf-cl-.06],[k*.14,y+.5,zf-cl-.5],.02,5)});
 v.socket('Socket_FifthWheel','Hull',[0,y+.17,fz]);return [...drive(names),steer(o.lock??34),open('DoorsOpen',c.doors)]}
/** A semi-trailer: kingpin at the front, landing gear on its own node, two or three axles at the rear. */
function trailer(v,o){setup(v);const W=2.55,L=o.L??13.6,zf=L/2,zr=-zf,r=.5,y=o.deckY??1.2,zs=o.axles===2?[zr+2.6,zr+1.3]:[zr+3.9,zr+2.6,zr+1.3],names=wheels(v,{W,zs,r,ww:.3,dual:o.single?[]:zs.map((_,i)=>i),steer:false});
 chassis(v,{W,z0:zf-.3,z1:zr,y,guard:[zf-3.6,zs[0]+r+.4]});v.node('LandingGear','Hull',[0,y-.2,zf-2.6]);if(!v.lost('gear',.3))for(const [,k] of SIDES){v.box('LandingGear',metal(v,'Steel'),[k*.6,(y-.2)/2+.02,zf-2.6],[.1,y-.24,.1],{plain:true});v.box('LandingGear',metal(v,'Steel'),[k*.6,.03,zf-2.6],[.26,.05,.26],{plain:true})}
 v.mid(()=>{T(v,'Hull',metal(v,'Steel'),[0,y-.3,zf-1.2],[0,y-.14,zf-1.2],.04,8);v.box('Hull',metal(v,'DarkMetal'),[0,y-.12,zf-1.2],[1.0,.04,1.2],{plain:true});T(v,'Hull',metal(v,'Steel'),[-.6,y-.24,zf-2.6],[.6,y-.24,zf-2.6],.02,5)});
 const z0=zf,z1=zr+.02;let extra=[];
 if(o.body==='box'||o.body==='reefer'||o.body==='curtain')extra=[open('RearDoorsOpen',boxBody(v,{W,z0,z1,y,H:4.0,reefer:o.body==='reefer',canvas:o.body==='curtain',mat:o.body==='reefer'?'Insignia':undefined}),1.2)];
 if(o.body==='flat')flatBody(v,{W,z0,z1,y,load:o.load});if(o.body==='tank')tankBody(v,{W,z0,z1,y,r:1.05});
 if(o.body==='container'){v.box('Hull',metal(v,'DarkMetal'),[0,y+.03,(z0+z1)/2],[W*.9,.06,L-.1],{plain:true});extra=[open('RearDoorsOpen',container(v,{W:2.44,z0:z0-.6,z1:z0-.6-12.19,y}),1.2)]}
 v.socket('Socket_Kingpin','Hull',[0,y-.3,zf-1.2]);return [...drive(names),{name:'LandingGearUp',duration:1.5,loop:false,tracks:[slide('LandingGear',[[0,[0,0,0]],[1,[0,.45,0]]])]},...extra]}
function forklift(v){setup(v);const W=1.2,r=.3,rr=.24,zf=.95,zr=-.75,names=[],body=P(v,1);
 v.prism('Hull',body,[[zr-.45,.3],[.5,.3],[.5,.95],[-.1,1.0],[zr-.3,1.2],[zr-.5,1.0]],-W/2*.9,W/2*.9,{nx:1,cell:9});v.box('Hull',metal(v,'DarkMetal'),[0,.72,zr-.42],[W*.86,.8,.3],{bevel:.25});
 for(const [s,k] of SIDES){const p=[k*(W/2-.1),r,zf-.35],q=[k*(W/2-.16),rr,zr];v.node('Wheel_'+s+'1','Hull',p);v.node('Steer_'+s,'Hull',q);v.node('Wheel_'+s+'2','Steer_'+s,q);names.push('Wheel_'+s+'1','Wheel_'+s+'2');
  for(const [n,c,R,w] of [['Wheel_'+s+'1',p,r,.2],['Wheel_'+s+'2',q,rr,.16]])if(!v.lost(n,.2)){v.tube(n,'Rubber',[c[0]-w/2,R,c[2]],[c[0]+w/2,R,c[2]],R,R,{sides:16});v.tube(n,metal(v,'Hazard'),[c[0]+k*w*.2,R,c[2]],[c[0]+k*(w/2+.006),R,c[2]],R*.6,R*.56,{sides:10})}}
 // Overhead guard, seat, column, levers, lamp.
 for(const [,k] of SIDES){T(v,'Hull',metal(v,'DarkMetal'),[k*.5,.95,.45],[k*.48,2.1,.3],.03,6);T(v,'Hull',metal(v,'DarkMetal'),[k*.5,1.15,zr-.25],[k*.48,2.1,zr],.03,6);T(v,'Hull',metal(v,'DarkMetal'),[k*.48,2.1,.3],[k*.48,2.1,zr],.03,6)}for(const z of [.3,-.2,zr])T(v,'Hull',metal(v,'DarkMetal'),[-.48,2.1,z],[.48,2.1,z],.02,5);
 v.box('Hull','Interior',[0,1.08,-.4],[.5,.1,.46],{bevel:.3});v.box('Hull','Interior',[0,1.4,-.64],[.5,.56,.1],{bevel:.3,rotate:[-8,0,0]});v.node('SteeringWheel','Hull',[0,1.34,.18]);v.tube('SteeringWheel','Interior',[0,1.34,.18],[0,1.355,.2],.16,.16,{sides:10});T(v,'Hull','Interior',[0,1.0,.38],[0,1.34,.18],.025,5);
 v.mid(()=>{for(const x of [.2,.28,.36])T(v,'Hull',metal(v,'Steel'),[x,1.0,.3],[x,1.24,.36],.01,4);T(v,'Hull','Hazard',[.3,2.12,zr+.1],[.3,2.24,zr+.1],.06,8);for(const [,k] of SIDES)v.box('Hull','Light',[k*.5,1.9,.34],[.1,.08,.06],{bevel:.3})});
 // Mast (tilts) and forks (lift) on their own nodes.
 v.node('Mast','Hull',[0,.3,zf-.05]);v.node('Forks','Mast',[0,.2,zf+.05]);if(!v.lost('mast',.3)){for(const [,k] of SIDES){v.box('Mast',metal(v,'DarkMetal'),[k*.36,1.25,zf],[.1,2.2,.12],{plain:true});v.mid(()=>T(v,'Mast',metal(v,'Steel'),[k*.2,.4,zf-.05],[k*.2,1.6,zf-.05],.03,6))}for(const y of [.3,1.25,2.3])v.box('Mast',metal(v,'DarkMetal'),[0,y,zf],[.82,.08,.1],{plain:true})}
 if(!v.lost('forks',.3)){v.box('Forks',metal(v,'DarkMetal'),[0,.55,zf+.1],[.96,.6,.06],{plain:true});v.mid(()=>{for(let i=0;i<4;i++)v.box('Forks',metal(v,'DarkMetal'),[0,.95+i*.16,zf+.1],[.96,.03,.03],{plain:true});for(const [,k] of SIDES)v.box('Forks',metal(v,'DarkMetal'),[k*.46,1.2,zf+.1],[.04,.7,.04],{plain:true})});for(const [,k] of SIDES){v.box('Forks',metal(v,'Steel'),[k*.26,.16,zf+.68],[.12,.045,1.1],{plain:true});v.box('Forks',metal(v,'Steel'),[k*.26,.4,zf+.15],[.12,.5,.05],{plain:true})}}
 v.mid(()=>{v.box('Hull','Insignia',[0,.75,zr-.575],[.3,.2,.012],{plain:true});for(const [,k] of SIDES)v.box('Hull','TailLight',[k*.42,1.0,zr-.5],[.08,.1,.04],{bevel:.3})});
 v.socket('Socket_Driver','Hull',[0,1.16,-.4]);v.socket('Socket_Cargo','Forks',[0,.2,zf+.7]);v.socket('Socket_Camera_Cockpit','Hull',[0,1.8,-.45]);v.socket('Socket_Light_L','Hull',[.5,1.9,.4]);v.socket('Socket_Light_R','Hull',[-.5,1.9,.4]);
 return [...drive(names,{t:1.4}),steer(50),{name:'ForksRaise',duration:3,loop:false,tracks:[slide('Forks',[[0,[0,0,0]],[1,[0,1.7,0]]])]},{name:'MastTilt',duration:1.5,loop:false,tracks:[swing('Mast','x',[[0,0],[.5,-8],[1,5]])]}]}
function palletTruck(v){setup(v);const W=.8,names=[];v.box('Hull',P(v,1),[0,.5,-.5],[W,.7,.7],{bevel:.2});v.box('Hull',metal(v,'DarkMetal'),[0,.13,-.5],[W*.94,.1,.74],{bevel:.2});v.box('Hull','Hazard',[0,.25,-1.05],[W,.06,.44],{bevel:.25});
 v.mid(()=>{v.box('Hull','Hazard',[0,.86,-.5],[W*.9,.02,.6],{plain:true});v.box('Hull','Insignia',[W/2+.006,.55,-.5],[.012,.2,.3],{plain:true})});
 v.node('Steer_L','Hull',[0,.13,-.62]);v.node('Wheel_L1','Steer_L',[0,.13,-.62]);names.push('Wheel_L1');v.tube('Wheel_L1','Rubber',[-.06,.13,-.62],[.06,.13,-.62],.13,.13,{sides:14});
 v.node('Tiller','Steer_L',[0,.86,-.72]);T(v,'Tiller',metal(v,'DarkMetal'),[0,.86,-.72],[0,1.26,-.98],.03,6);v.box('Tiller',metal(v,'DarkMetal'),[0,1.3,-1.02],[.36,.1,.12],{bevel:.35});v.mid(()=>{for(const k of [-1,1])T(v,'Tiller','Rubber',[k*.12,1.3,-1.02],[k*.24,1.3,-1.02],.022,6)});
 v.node('Forks','Hull',[0,.09,-.14]);for(const [s,k] of SIDES){if(!v.lost('fork'+s,.3))v.box('Forks',P(v,1),[k*.2,.09,.45],[.17,.06,1.2],{bevel:.25});const n='Wheel_'+s+'2',p=[k*.2,.045,.86];v.node(n,'Forks',p);names.push(n);v.tube(n,'Rubber',[p[0]-.04,.045,p[2]],[p[0]+.04,.045,p[2]],.045,.045,{sides:10})}v.box('Forks',P(v,1),[0,.3,-.13],[W*.8,.5,.06],{plain:true});
 v.socket('Socket_Driver','Hull',[0,.28,-1.05]);v.socket('Socket_Cargo','Forks',[0,.13,.45]);v.socket('Socket_Hand_L','Tiller',[.18,1.3,-1.02]);v.socket('Socket_Hand_R','Tiller',[-.18,1.3,-1.02]);v.socket('Socket_Light_L','Hull',[.2,.5,-.14]);
 return [...drive(names,{t:1.6}),{name:'Steer',duration:3,loop:true,tracks:[swing('Steer_L','y',[[0,0],[.25,60],[.5,0],[.75,-60],[1,0]])]},{name:'ForksRaise',duration:1.5,loop:false,tracks:[slide('Forks',[[0,[0,0,0]],[1,[0,.12,0]]])]}]}
function terminalTractor(v){setup(v);const W=2.5,L=5.2,zf=L/2,zr=-zf,r=.52,y=1.1,hw=1.0;const c=cab(v,{kind:'cabover',W:1.5,zf:zf-.1,zb:zf-1.5,f:1.0,H:3.0});
 // A narrow cab in the middle, between two low engine covers.
 for(const k of [-1,1]){v.box('Hull',P(v,1),[k*1.0,1.4,zf-.85],[.5,.8,1.5],{bevel:.12});v.mid(()=>{for(let i=0;i<4;i++)v.box('Hull','DarkMetal',[k*1.256,1.2+i*.12,zf-.85],[.012,.05,1.1],{plain:true})})}
 const zs=[zf-1.0,zr+1.1],names=wheels(v,{W,zs,r,ww:.3,dual:[1]});chassis(v,{W,z0:zf-.2,z1:zr,y,tank:1});v.box('Hull',P(v,3),[0,.7,zf+.02],[W,.5,.16],{bevel:.2});
 v.node('FifthWheel','Hull',[0,y,zs[1]+1.2]);if(!v.lost('fifth',.2)){v.box('FifthWheel',metal(v,'Hazard'),[0,y+.06,zs[1]+.6],[.9,.12,1.5],{plain:true});v.tube('FifthWheel',metal(v,'DarkMetal'),[0,y+.12,zs[1]+.1],[0,y+.2,zs[1]+.1],.46,.46,{sides:12})}v.mid(()=>T(v,'Hull',metal(v,'Steel'),[0,y-.2,zs[1]+.5],[0,y+.02,zs[1]+.3],.06,8));
 v.mid(()=>{T(v,'Hull','Hazard',[.5,3.02,zf-1.2],[.5,3.16,zf-1.2],.07,8);v.box('Hull',metal(v,'Alu'),[0,y+.03,zf-1.9],[W*.8,.04,.6],{plain:true})});T(v,'Hull',metal(v,'Alu'),[-1.0,1.2,zf-1.62],[-1.0,3.2,zf-1.62],.06,8);
 v.socket('Socket_FifthWheel','Hull',[0,y+.21,zs[1]+.1]);v.socket('Socket_Exhaust','Hull',[-1.0,3.25,zf-1.62]);void hw;
 return [...drive(names),steer(40),open('DoorsOpen',c.doors),{name:'FifthWheelLift',duration:1.5,loop:false,tracks:[swing('FifthWheel','x',[[0,0],[1,-12]])]}]}

const G=(id,name,role,silhouette,build,colors,crew=1,tags=[])=>({id,name,category:'Vehicles',role,crew,silhouette,tags,materials:{Paint1:{color:colors[0],roughness:.4,metallic:.2},Paint2:{color:colors[1],roughness:.55},Paint3:{color:colors[2]||'#2a2c2e',roughness:.8},Insignia:{color:'#f2f0e8',roughness:.6}},build});
export const LOGISTICS=[
 G('delivery-van','Fourgon de livraison','van','fourgon tôlé à toit haut, porte latérale coulissante, deux portes arrière',v=>van(v,{}),['#e8e6df','#1f4f8f'],1,['fourgon','livraison']),
 G('box-truck','Camion fourgon','box-truck','porteur léger à cabine avancée, caisse aluminium nervurée, hayon élévateur',v=>rigid(v,{L:7.4,body:'box',bodyH:3.5,liftgate:true,deflector:.5}),['#1f4f8f','#e8e6df'],1,['porteur','livraison']),
 G('refrigerated-truck','Camion frigorifique','reefer-truck','porteur à caisse blanche lisse, groupe froid au-dessus de la cabine',v=>rigid(v,{L:8.2,body:'reefer',bodyH:3.7}),['#3f8f7a','#e8e6df'],1,['porteur','frigorifique']),
 G('curtain-truck','Camion à rideaux coulissants','curtain-truck','porteur trois essieux, caisse à bâches latérales sanglées',v=>rigid(v,{L:9.6,zs:[3.45,-2.4,-3.7],body:'curtain',bodyH:3.8,deflector:.6}),['#c2261e','#b9bcc0'],1,['porteur','bâché']),
 G('flatbed-truck','Camion plateau','flatbed-truck','porteur à capot, plateau bois à ridelle avant, palettes sanglées',v=>rigid(v,{L:8.4,cab:'bonnet',hood:1.3,cabLen:3.2,cabH:2.75,body:'flat',load:'pallets',stack:1}),['#2f6b4f','#b9bcc0'],1,['porteur','plateau']),
 G('fuel-truck','Camion-citerne de distribution','tank-truck','porteur à citerne cylindrique, passerelle, échelle arrière, coffre à vannes',v=>rigid(v,{L:8.6,zs:[2.95,-2.0,-3.3],body:'tank'}),['#e8e6df','#c2261e'],1,['citerne','carburant']),
 G('semi-tractor','Tracteur routier','tractor','tracteur à cabine avancée haute, couchette, déflecteur, sellette',v=>tractor(v,{L:6.0,zs:[1.65,-1.85],sleeper:true,cabLen:2.5}),['#1f3f8f','#e8e6df'],1,['tracteur','longue distance']),
 G('long-nose-tractor','Tracteur à capot','tractor','tracteur trois essieux à long capot, deux cheminées chromées, cabine couchette',v=>tractor(v,{L:7.6,cab:'bonnet',hood:1.9,cabLen:4.4,cabH:3.3,zs:[2.6,-1.9,-3.2],sleeper:true,stack:2,deflector:0}),['#7a1f24','#b9bcc0'],1,['tracteur','capot']),
 G('terminal-tractor','Tracteur de parc','terminal-tractor','tracteur portuaire court, cabine étroite déportée, sellette relevable, gyrophare',terminalTractor,['#e0b020','#2a2c2e'],1,['port','entrepôt']),
 G('box-trailer','Semi-remorque fourgon','trailer','semi-remorque fermée de 13,6 m, trois essieux, béquilles, portes arrière',v=>trailer(v,{body:'box'}),['#e8e6df','#b9bcc0'],0,['remorque','fourgon']),
 G('container-trailer','Semi-remorque porte-conteneur','trailer','châssis squelette portant un conteneur de quarante pieds à parois ondulées',v=>trailer(v,{body:'container',L:13.0}),['#3a3d42','#c2462a'],0,['remorque','conteneur']),
 G('tanker-trailer','Semi-remorque citerne','trailer','citerne cylindrique sur berceaux, passerelle, dômes, échelle',v=>trailer(v,{body:'tank',L:12.2}),['#b9bcc0','#b9bcc0'],0,['remorque','citerne']),
 G('flatbed-trailer','Semi-remorque plateau','trailer','plateau bois deux essieux chargé de tubes acier calés par des ranchers',v=>trailer(v,{body:'flat',load:'pipes',axles:2,L:12.6}),['#2a2c2e','#c2261e'],0,['remorque','plateau']),
 G('forklift','Chariot élévateur','forklift','chariot à contrepoids, mât vertical, fourches, toit de protection, gyrophare',forklift,['#e0b020','#2a2c2e'],1,['entrepôt','manutention']),
 G('pallet-truck','Transpalette électrique','pallet-truck','transpalette à conducteur porté, timon, fourches basses',palletTruck,['#c2261e','#2a2c2e'],1,['entrepôt','manutention']),
];

// Shared with the lots that carry bodies on the same cabs and chassis (construction, emergency…): they take an
// identical copy of this file, without registering this collection.
export {P,metal,cube,setup,T,wheels,cab,chassis,boxBody,flatBody,tankBody,drive,steer,open,G,van};
