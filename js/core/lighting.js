import {rotationQuaternion3d} from './collider-3d.js';
import {underInactiveParent} from './active-hierarchy.js';
// WarLike 3D Beta.3 lighting: real per-fragment directional, point and spot shading.
/** @type {{hour:number,speed:number,dayNight:boolean,sunEnabled:boolean,sunIntensity:number,ambient:number,[key:string]:any}} */
export const lighting={hour:14,speed:0,dayNight:false,sunEnabled:true,sunIntensity:1.25,ambient:.24};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const lightTypes=['point','spot'];
const activeLight=o=>o.enabled!==false&&o.sequenceEnabled!==false&&!o._sequenceDestroyed;
function lightVector(o,[x,y,z]){
 const q=rotationQuaternion3d(o),[qx,qy,qz,qw]=[q.x,q.y,q.z,q.w];
 const tx=2*(qy*z-qz*y),ty=2*(qz*x-qx*z),tz=2*(qx*y-qy*x);
 return [x+qw*tx+qy*tz-qz*ty,y+qw*ty+qz*tx-qx*tz,z+qw*tz+qx*ty-qy*tx];
}
export function updateLighting(dt,playing){if(playing&&lighting.dayNight&&lighting.speed>0)lighting.hour=(lighting.hour+Math.min(.1,Math.max(0,Number(dt)||0))*lighting.speed/3600)%24}
export function periodAt(hour=lighting.hour){const h=((Number(hour)||0)%24+24)%24;return h>=6&&h<8?'aube':h>=8&&h<18?'jour':h>=18&&h<20?'crépuscule':'nuit'}
export function sunAt(hour=lighting.hour,entities=null,{sunSource=0}={}){
 const directional=Array.isArray(entities)?entities.filter(o=>o?.lightType==='directional'):[];
 // Lighting window « Sun Source » first; then the first active directional light.
 // Disabled scene lights must not resurrect the legacy global sun.
 const chosen=sunSource?directional.find(o=>o.id===sunSource):null;
 const sceneLight=chosen||directional.find(o=>activeLight(o)&&!underInactiveParent(o,entities)&&o.lightEnabled!==false)||directional[0];
 const enabled=sceneLight?activeLight(sceneLight)&&!underInactiveParent(sceneLight,entities)&&sceneLight.lightEnabled!==false:lighting.sunEnabled;
 const intensity=sceneLight&&Number.isFinite(Number(sceneLight.lightIntensity))?Math.max(0,Math.min(10,Number(sceneLight.lightIntensity))):lighting.sunIntensity;
 const theta=((hour-6)/24)*Math.PI*2;
 const altitude=Math.sin(theta),sun=Math.max(0,altitude),twilight=Math.max(0,1-Math.abs(altitude)*4),night=1-sun;
 const manual=sceneLight?.lightDirectionMode==='transform';
 return {direction:manual?lightVector(sceneLight,[0,0,-1]):[Math.cos(theta)*.45,Math.max(.08,altitude),Math.sin(theta)*.55],
 intensity:enabled?intensity*(manual?1:.07+.93*sun):0,
 ambient:Math.max(.035,lighting.ambient*(.3+.7*sun))+sun*.12,
 color:manual?colorRgb(sceneLight.lightColor||'#ffffff'):[1,.93-.21*twilight,.80-.28*twilight],
 sky:[.014+.31*sun+.11*twilight,.020+.49*sun+.045*twilight,.046+.71*sun+.065*twilight],
 // Shadow Type of the sun's Light: soft, hard or none (historical global sun: soft), and its Strength.
 shadows:sceneLight?lightShadowType(sceneLight):'soft',shadowStrength:sceneLight?lightShadowStrength(sceneLight):1};
}
// Unity Light › Shadow Type. Saved scenes without it keep their historical behaviour: the directional
// light (sun) casts soft shadows, point and spot lights cast none.
export const SHADOW_TYPES=Object.freeze(['none','hard','soft']);
export function lightShadowType(o){return SHADOW_TYPES.includes(o?.lightShadows)?o.lightShadows:o?.lightType==='directional'?'soft':'none'}
export function lightShadowStrength(o){const v=Number(o?.lightShadowStrength);return Number.isFinite(v)?clamp(v,0,1):1}
export const validColor=value=>/^#[0-9a-f]{6}$/i.test(value||'')?value:'#ffd48b';
export const colorRgb=hex=>[1,3,5].map(i=>parseInt(validColor(hex).slice(i,i+2),16)/255);
export function lightFromEntity(o){
 if(!o||!activeLight(o)||!lightTypes.includes(o.lightType)||o.lightEnabled===false)return null;
 const intensity=clamp(Number(o.lightIntensity)||0,0,10),range=clamp(Number(o.lightRange)||5,.2,120),outer=clamp(Number(o.lightAngle)||40,5,170);
 if(intensity<=0)return null;
 const position=[(o.x+o.w/2)/64,(Number(o.elevation3d)||0)+Math.max(.5,(Number(o.h)||64)/64), (o.y+(Number(o.depth3d??o.h)||64)/2)/64];
 // Spotlights historically use positive yaw, unlike the mesh/collider helper.
 // Adapt only that helper's input, preserving saved data and the old downward
 // tilt while composing authored pitch/roll for both old and new spotlights.
 const orientation={rotation:-(Number(o.rotation)||0),rotationX3d:o.rotationX3d,rotationZ3d:o.rotationZ3d};
 return {position,color:colorRgb(o.lightColor||'#ffd48b'),intensity,range,
 direction:lightVector(orientation,[0,-.45,1]),cone:Math.cos(outer*Math.PI/360),spot:o.lightType==='spot',
 // Inner Spot Angle (Unity): full light inside it, fading to the outer angle. Without it, the historical soft edge.
 inner:Number.isFinite(Number(o.lightInnerAngle))&&o.lightInnerAngle!==null?Math.cos(clamp(Number(o.lightInnerAngle),0,outer)*Math.PI/360):-2,
 shadows:lightShadowType(o),shadowStrength:lightShadowStrength(o),id:o.id};
}
export function visibleLights(entities,cam,max=8){
 return entities.map(o=>underInactiveParent(o?.lightType?o:null,entities)?null:lightFromEntity(o)).filter(Boolean).sort((a,b)=>{
 const da=(a.position[0]-cam[0])**2+(a.position[2]-cam[2])**2,db=(b.position[0]-cam[0])**2+(b.position[2]-cam[2])**2;return da-db
 }).slice(0,max);
}
// ---- Scene view gizmos of a Light (Unity): range sphere, spot cone, sun rays ----
/** World position of a light (also for a disabled one), as the renderer places it. */
export function lightPosition3d(o){return [(Number(o.x)+Number(o.w||0)/2)/64,(Number(o.elevation3d)||0)+Math.max(.5,(Number(o.h)||64)/64),(Number(o.y)+(Number(o.depth3d??o.h)||64)/2)/64]}
/**
 * Line segments [[a, b], …] in world metres drawn for a selected light: three circles of its Range (Point),
 * its cone to Range with the inner angle (Spot), parallel rays along the light (Directional).
 */
export function lightGizmoSegments3d(o,{hour=lighting.hour,steps=32}={}){
 if(!o||!['directional','point','spot'].includes(o.lightType))return [];
 const p=lightPosition3d(o),out=[],range=clamp(Number(o.lightRange)||5,.2,120);
 const add=(a,b)=>out.push([a,b]);
 const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const circle=(center,u,v,r)=>{for(let i=0;i<steps;i++){const a=i/steps*Math.PI*2,b=(i+1)/steps*Math.PI*2;add(center.map((c,k)=>c+(u[k]*Math.cos(a)+v[k]*Math.sin(a))*r),center.map((c,k)=>c+(u[k]*Math.cos(b)+v[k]*Math.sin(b))*r))}};
 if(o.lightType==='point'){circle(p,[1,0,0],[0,1,0],range);circle(p,[1,0,0],[0,0,1],range);circle(p,[0,1,0],[0,0,1],range);return out}
 if(o.lightType==='spot'){
  const orientation={rotation:-(Number(o.rotation)||0),rotationX3d:o.rotationX3d,rotationZ3d:o.rotationZ3d},d=unit(lightVector(orientation,[0,-.45,1]));
  const g=Math.abs(d[1])>.97?[0,0,1]:[0,1,0],u=unit(cross(d,g)),v=cross(u,d),outer=clamp(Number(o.lightAngle)||40,5,170);
  const ring=(angle,dashed)=>{const half=angle*Math.PI/360,center=p.map((c,k)=>c+d[k]*range*Math.cos(half)),r=range*Math.sin(half);circle(center,u,v,r);if(!dashed)for(const s of [[1,0],[-1,0],[0,1],[0,-1]])add(p,center.map((c,k)=>c+(u[k]*s[0]+v[k]*s[1])*r))};
  ring(outer,false);
  if(Number.isFinite(Number(o.lightInnerAngle))&&o.lightInnerAngle!==null&&Number(o.lightInnerAngle)>0)ring(clamp(Number(o.lightInnerAngle),0,outer),true);
  return out;
 }
 const dir=unit(o.lightDirectionMode==='transform'?lightVector(o,[0,0,-1]):sunAt(hour,[o]).direction),ray=dir.map(v=>-v);
 const g=Math.abs(ray[1])>.97?[0,0,1]:[0,1,0],u=unit(cross(ray,g)),v=cross(u,ray);
 circle(p,u,v,.35);
 for(const [a,b] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const start=p.map((c,k)=>c+(u[k]*a+v[k]*b)*.35);add(start,start.map((c,k)=>c+ray[k]*2))}
 return out;
}
