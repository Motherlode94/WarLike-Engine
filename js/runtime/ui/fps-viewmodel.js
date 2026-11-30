// FPS extension: the weapon in hand, drawn on a canvas of the HUD (bottom right,
// pointing at the crosshair), with the muzzle flash, a tracer, the kick of each
// shot, the dip of a reload or of a weapon change, and a sway while walking.
// Presentation only: it reads the HUD model and never touches game data.
// Each weapon is drawn in its own space: x along the barrel (muzzle at +x),
// y downwards, origin where the hand holds the grip. Sizes are for a view
// 520 px tall and scale with the view. `reach` is where the muzzle sits on
// screen at the hip (fractions of the view): long weapons leave by the bottom
// edge, as in a first-person view; a pistol shows the hand that holds it.
const METAL='#2c333b',DARK='#1d2227',LIGHT='#4a5561',EDGE='#11151a',WOOD='#6f4e31',WOOD_DARK='#4d3520',GLOVE='#3b434c',SLEEVE='#2f3a33';

function box(g,x,y,w,h,fill,radius=3){g.beginPath();g.roundRect?g.roundRect(x,y,w,h,radius):g.rect(x,y,w,h);g.fillStyle=fill;g.fill();g.strokeStyle=EDGE;g.lineWidth=1.5;g.stroke()}
function poly(g,points,fill){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle=EDGE;g.lineWidth=1.5;g.stroke()}
// The forearm comes from below the screen; the hand closes on the grip.
function arm(g,gripWidth=30){
 poly(g,[[-64,150],[-18,150],[6,58],[-40,44]],SLEEVE);
 poly(g,[[-44,10],[-10,2],[gripWidth-22,34],[4,62],[-42,48]],GLOVE);
}
// Second hand under the handguard, for long weapons.
function supportHand(g,x){poly(g,[[x-22,-6],[x+26,-6],[x+30,18],[x-18,26]],GLOVE)}
const weapons={
 assaultRifle:{length:292,height:-27,scale:1.5,reach:[.62,.66],draw(g){
  poly(g,[[-170,-34],[-62,-40],[-62,-8],[-170,4]],METAL);                      // stock
  box(g,-62,-42,156,34,METAL);box(g,-14,-52,52,10,DARK);                        // receiver, rear sight
  box(g,94,-44,152,32,LIGHT);for(let i=0;i<6;i++)box(g,106+i*22,-34,13,6,DARK,1); // handguard and its vents
  box(g,246,-35,28,13,DARK,2);box(g,268,-39,24,21,EDGE,3);box(g,232,-58,8,16,DARK,1); // barrel, muzzle brake, front sight
  poly(g,[[42,-8],[78,-8],[98,58],[64,64]],DARK);                               // curved magazine
  poly(g,[[-34,-8],[-4,-8],[-14,54],[-46,48]],DARK);                            // grip
  supportHand(g,138);arm(g);
 }},
 smg:{length:212,height:-25,scale:1.55,reach:[.64,.69],draw(g){
  box(g,-110,-30,52,8,DARK,2);box(g,-116,-34,10,30,DARK,2);                     // folding stock
  box(g,-60,-40,150,30,METAL);box(g,-6,-48,36,8,DARK);
  box(g,90,-40,86,28,LIGHT);box(g,176,-33,20,13,DARK,2);box(g,190,-37,22,21,EDGE,3);
  box(g,36,-10,22,82,DARK,2);                                                   // straight magazine
  poly(g,[[-32,-10],[-4,-10],[-14,52],[-44,46]],DARK);
  supportHand(g,112);arm(g);
 }},
 pistol:{length:132,height:-33,scale:1.75,reach:[.65,.7],draw(g){
  box(g,-18,-46,150,26,LIGHT);box(g,-18,-22,118,12,METAL);                       // slide, frame
  box(g,112,-52,8,8,DARK,1);box(g,-12,-52,10,8,DARK,1);                          // sights
  poly(g,[[-22,-12],[18,-12],[4,62],[-40,54]],DARK);                            // grip
  g.beginPath();g.arc(34,-4,13,0,Math.PI);g.strokeStyle=EDGE;g.lineWidth=3;g.stroke(); // trigger guard
  arm(g,34);
 }},
 shotgun:{length:300,height:-31,scale:1.5,reach:[.615,.66],draw(g){
  poly(g,[[-176,-30],[-58,-40],[-58,-8],[-176,10]],WOOD);                        // wooden stock
  box(g,-58,-42,128,30,METAL);
  box(g,70,-38,230,11,DARK,2);box(g,70,-25,196,11,METAL,2);                      // barrel, tube magazine
  box(g,112,-28,84,22,WOOD);for(let i=0;i<4;i++)box(g,122+i*18,-24,6,14,WOOD_DARK,1); // pump
  box(g,292,-48,6,10,DARK,1);
  poly(g,[[-30,-12],[-2,-12],[-14,50],[-44,44]],WOOD_DARK);
  supportHand(g,150);arm(g);
 }},
 sniper:{length:356,height:-29,scale:1.4,reach:[.6,.63],draw(g){
  poly(g,[[-184,-32],[-64,-40],[-64,-6],[-184,8]],METAL);box(g,-150,-46,60,10,DARK,2); // stock, cheek rest
  box(g,-64,-42,170,30,METAL);
  box(g,106,-42,132,26,LIGHT);box(g,238,-36,104,11,DARK,2);box(g,336,-40,22,19,EDGE,3); // forestock, long barrel, muzzle brake
  box(g,-30,-74,150,24,DARK,10);box(g,-44,-78,22,32,EDGE,4);box(g,112,-78,26,32,EDGE,4); // scope and its lenses
  box(g,6,-52,10,12,DARK,1);box(g,74,-52,10,12,DARK,1);                           // scope rings
  box(g,40,-12,34,36,DARK,2);                                                     // short magazine
  poly(g,[[-34,-10],[-6,-10],[-16,52],[-46,46]],DARK);
  supportHand(g,150);arm(g);
 }}
};
export const fpsViewmodelPresets=Object.freeze(Object.keys(weapons));
const ease=t=>t*t*(3-2*t);
// Where the weapon sits on screen for a model of the HUD. Pure, so it is tested without a canvas.
export function fpsViewmodelPose(vm,width,height,{bob=0,still=false}={}){
 const shape=weapons[vm.preset]||weapons.assaultRifle,unit=Math.min(width,height)/520,aim=ease(Math.max(0,Math.min(1,Number(vm.ads)||0)));
 const sway=still?0:1-aim,dip=(vm.reload!==null&&vm.reload!==undefined?Math.sin(Math.max(0,Math.min(1,vm.reload))*Math.PI)*150:0)+Math.max(0,Math.min(1,Number(vm.lower)||0))*300;
 const kick=Math.max(0,Math.min(1,Number(vm.kick)||0)),scale=unit*shape.scale*(1+.1*aim);
 // Hip: barrel from the lower right towards the crosshair. Aiming: centred, barrel almost upright.
 const angle=(50+34*aim)*Math.PI/180-kick*.04,cos=Math.cos(angle),sin=Math.sin(angle);
 const muzzle={x:width*(shape.reach[0]+(.5-shape.reach[0])*aim)+Math.sin(bob)*7*unit*sway+kick*9*unit*cos,
  y:height*(shape.reach[1]+(.64-shape.reach[1])*aim)+(Math.abs(Math.cos(bob))*8*sway+dip)*unit+kick*9*unit*sin};
 // The drawing is mirrored (the weapon points left and up): the grip follows from the muzzle.
 const mx=-shape.length*scale,my=shape.height*scale;
 return {x:muzzle.x-(mx*cos-my*sin),y:muzzle.y-(mx*sin+my*cos),angle,scale,unit,kick,muzzle,shape};
}
function flash(g,x,y,size,seed){
 const glow=g.createRadialGradient(x,y,0,x,y,size);glow.addColorStop(0,'rgba(255,255,235,.95)');glow.addColorStop(.35,'rgba(255,214,110,.8)');glow.addColorStop(1,'rgba(255,150,40,0)');
 g.fillStyle=glow;g.beginPath();
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2+seed,r=size*(i%2?.42:.75+.25*Math.sin(seed*7+i*2.3));i?g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r):g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}
 g.closePath();g.fill();
}
// Scope of the precision rifle when aiming: the view is seen through a lens.
function scope(g,width,height,amount){
 const radius=Math.min(width,height)*.44,cx=width/2,cy=height/2;
 g.save();g.globalAlpha=amount;g.fillStyle='#05070a';g.beginPath();g.rect(0,0,width,height);g.arc(cx,cy,radius,0,Math.PI*2,true);g.fill('evenodd');
 g.strokeStyle='#05070a';g.lineWidth=6;g.beginPath();g.arc(cx,cy,radius,0,Math.PI*2);g.stroke();
 g.lineWidth=1.5;g.beginPath();g.moveTo(cx-radius,cy);g.lineTo(cx-14,cy);g.moveTo(cx+14,cy);g.lineTo(cx+radius,cy);g.moveTo(cx,cy-radius);g.lineTo(cx,cy-14);g.moveTo(cx,cy+14);g.lineTo(cx,cy+radius);g.stroke();g.restore();
}
let reducedMotion=null;
export function drawFpsViewmodel(canvas,vm,{bob=0,time=0}={}){
 const width=canvas.clientWidth,height=canvas.clientHeight;if(!(width>0)||!(height>0))return false;
 const ratio=Math.min(2,globalThis.devicePixelRatio||1),w=Math.round(width*ratio),h=Math.round(height*ratio);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const g=canvas.getContext('2d');if(!g)return false;
 g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,width,height);
 if(!vm)return true;
 if(reducedMotion===null)reducedMotion=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const pose=fpsViewmodelPose(vm,width,height,{bob,still:reducedMotion}),scoped=vm.preset==='sniper'?Math.min(1,Math.max(0,((Number(vm.ads)||0)-.55)/.44)):0;
 if(vm.flash&&scoped<.5){
  // Tracer: a short streak from the muzzle towards the crosshair.
  const tx=pose.muzzle.x+(width/2-pose.muzzle.x)*.82,ty=pose.muzzle.y+(height/2-pose.muzzle.y)*.82,line=g.createLinearGradient(pose.muzzle.x,pose.muzzle.y,tx,ty);
  line.addColorStop(0,'rgba(255,238,180,.75)');line.addColorStop(1,'rgba(255,238,180,0)');
  g.strokeStyle=line;g.lineWidth=2.2*pose.unit;g.lineCap='round';g.beginPath();g.moveTo(pose.muzzle.x,pose.muzzle.y);g.lineTo(tx,ty);g.stroke();
 }
 if(scoped<1){
  g.save();g.globalAlpha=1-scoped;g.translate(pose.x,pose.y);g.rotate(pose.angle);g.scale(-pose.scale,pose.scale);g.lineJoin='round';
  pose.shape.draw(g);g.restore();
  if(vm.flash)flash(g,pose.muzzle.x,pose.muzzle.y,(vm.preset==='shotgun'||vm.preset==='sniper'?64:44)*pose.unit,time*90);
 }
 if(scoped>0)scope(g,width,height,scoped);
 return true;
}
