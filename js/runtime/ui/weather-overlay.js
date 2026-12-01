// Weather · rain and snow, drawn over the game (2D and 3D, editor Game view, play.html,
// exported games). Screen-space particles on a canvas under the game's interface: light
// to draw, the same on every renderer. Only while a game is running.
import {state} from '../../core/state.js';
import {workspace} from '../../core/workspaces.js';
import {gameSession} from '../../core/game-session.js';
import {view3d} from '../../core/viewport-3d-shared.js';
import {weatherFrame} from '../../core/atmosphere.js';

// How many drops or flakes, and how the wind pushes them across the screen. Pure, for tests.
// In 3D the wind is seen from the camera: blowing across the view it slants the rain, along it it does not.
export function precipitationPlan(weather,{mode='2d',yaw=0,width=1280,height=720}={}){
 if(!weather||!(weather.rain>0||weather.snow>0))return null;
 const area=Math.max(.3,Math.min(2.5,width*height/(1280*720))),angle=weather.windDirection*Math.PI/180,across=mode==='3d'?Math.cos(angle-yaw):Math.cos(angle);
 const slant=Math.max(-1,Math.min(1,across*weather.windStrength));
 return {rain:Math.round(Math.min(1,weather.rain)*420*area),snow:Math.round(Math.min(1,weather.snow)*260*area),slant,rainSpeed:900+500*weather.rain,snowSpeed:70+90*weather.snow};
}
export function initWeatherOverlay(){
 if(document.getElementById('weatherOverlay'))return;
 const host=document.getElementById('viewport')||document.body;
 const canvas=document.createElement('canvas');canvas.id='weatherOverlay';canvas.hidden=true;
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:17;pointer-events:none';host.append(canvas);
 const drops=[],flakes=[];let last=0;
 const fill=(list,count,make)=>{while(list.length<count)list.push(make());if(list.length>count)list.length=count};
 const frame=now=>{
  requestAnimationFrame(frame);
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  const weather=state.playing&&gameSession.phase==='playing'?weatherFrame(state.entities,true):null,width=host.clientWidth,height=host.clientHeight;
  const plan=precipitationPlan(weather,{mode:workspace.mode==='3d'?'3d':'2d',yaw:view3d.yaw||0,width,height});
  if(!plan||!(width>0)||!(height>0)){if(!canvas.hidden){canvas.hidden=true;drops.length=0;flakes.length=0}return}
  canvas.hidden=false;if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  canvas.dataset.rain=String(plan.rain);canvas.dataset.snow=String(plan.snow);
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,width,height);
  // Rain: short slanted streaks, three depths (far ones thinner and slower).
  fill(drops,plan.rain,()=>({x:Math.random()*(width+200)-100,y:Math.random()*height,z:.45+Math.random()*.55}));
  ctx.strokeStyle='rgba(205,222,240,.5)';ctx.lineCap='round';
  for(const d of drops){
   const speed=plan.rainSpeed*d.z,dx=plan.slant*speed*.45;d.x+=dx*dt;d.y+=speed*dt;
   if(d.y>height+20||d.x<-120||d.x>width+120){d.y=-20-Math.random()*60;d.x=Math.random()*(width+200)-100}
   const length=10+16*d.z;ctx.lineWidth=.8+d.z*.9;ctx.globalAlpha=.25+.45*d.z;ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-dx/speed*length,d.y-length);ctx.stroke();
  }
  // Snow: soft flakes that sway.
  fill(flakes,plan.snow,()=>({x:Math.random()*width,y:Math.random()*height,z:.4+Math.random()*.6,phase:Math.random()*6.28}));
  ctx.fillStyle='#f4f8ff';
  for(const f of flakes){
   f.phase+=dt*(1+f.z);f.x+=(plan.slant*120+Math.sin(f.phase)*18)*f.z*dt;f.y+=plan.snowSpeed*f.z*dt;
   if(f.y>height+6){f.y=-6;f.x=Math.random()*width}if(f.x<-10)f.x=width+8;else if(f.x>width+10)f.x=-8;
   ctx.globalAlpha=.35+.55*f.z;ctx.beginPath();ctx.arc(f.x,f.y,1+2.2*f.z,0,6.2832);ctx.fill();
  }
  ctx.globalAlpha=1;
 };
 requestAnimationFrame(frame);
}
