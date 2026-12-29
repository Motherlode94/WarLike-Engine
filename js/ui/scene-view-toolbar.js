// Unity Scene View conveniences: orientation gizmo (click an axis to look along it), Gizmos and
// Grid toggles. Display preferences only (warlike.sceneView.*): never written into projects.
import {view3d} from '../core/viewport-3d.js';
import {workspace} from '../core/workspaces.js';
import {state,notify} from '../core/state.js';
import {toolsState} from '../core/view-options.js';

const PREF_GIZMOS='warlike.sceneView.gizmos.v1',PREF_GRID='warlike.sceneView.grid.v1',PREF_REST_POSE='warlike.sceneView.restPose.v1',PREF_ORTHO='warlike.sceneView.orthographic.v1',PREF_FOG='warlike.sceneView.fog3d.v1';
const readPref=(key,fallback)=>{try{const v=localStorage.getItem(key);return v===null?fallback:v==='true'}catch{return fallback}};
const writePref=(key,value)=>{try{localStorage.setItem(key,String(value))}catch{}};
const ns='http://www.w3.org/2000/svg';
const svg=(tag,attrs={})=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node};

/** Camera basis for the editor orbit (same convention as viewport-3d.js). */
export function orbitBasis(yaw,pitch){
 const forward=[-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
 const right=[Math.cos(yaw),0,-Math.sin(yaw)];
 const up=[right[1]*forward[2]-right[2]*forward[1],right[2]*forward[0]-right[0]*forward[2],right[0]*forward[1]-right[1]*forward[0]];
 return {forward,right,up};
}
/** Orbit angles that look at the target from the given world axis side (Unity scene gizmo click). */
export const AXIS_VIEWS={
 '+x':{yaw:Math.PI/2,pitch:0},'-x':{yaw:-Math.PI/2,pitch:0},
 '+z':{yaw:0,pitch:0},'-z':{yaw:Math.PI,pitch:0},
 '+y':{yaw:0,pitch:Math.PI/2},'-y':{yaw:0,pitch:-Math.PI/2}
};
const AXES=[['x',[1,0,0],'#e8615a'],['y',[0,1,0],'#7fd36b'],['z',[0,0,1],'#5a9cf0']];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

export function initSceneViewToolbar(){
 const viewport=document.getElementById('viewport'),actions=document.querySelector('.scene-actions');
 if(!viewport||!actions||document.getElementById('sceneOrientationGizmo'))return;
 // Gizmos / Grid toggles in the Scene header, before the Affichage menu.
 const toggle=(id,label,title,key,apply,defaultOn=true)=>{
  const button=document.createElement('button');button.type='button';button.id=id;button.className='scene-view-toggle';button.textContent=label;button.title=title;
  let on=readPref(key,defaultOn);const sync=()=>{button.setAttribute('aria-pressed',String(on));apply(on)};
  button.onclick=()=>{on=!on;writePref(key,on);sync()};sync();return button;
 };
 const gizmos=toggle('sceneGizmosToggle','Gizmos','Afficher les icônes et le cadre des caméras dans la vue Scène (les poignées de transformation restent)',PREF_GIZMOS,on=>{document.body.classList.toggle('scene-gizmos-hidden',!on);toolsState.gizmos=on});
 const gridBox=document.getElementById('gridEnabled');
 const grid=toggle('sceneGridToggle','Grille','Afficher la grille de la vue Scène',PREF_GRID,on=>{view3d.showGrid=on;toolsState.grid=on;if(gridBox)gridBox.checked=on});
 // The older checkbox in the Affichage menu stays in sync with the button.
 gridBox?.addEventListener('change',()=>{if(grid.getAttribute('aria-pressed')!==String(gridBox.checked))grid.click()});
 // Animated characters shown in the Scene in the pose the game starts with (frame 0 of their entry animation),
 // so a weapon placed on a hand outside Play sits where it will be in Play. Off: the model's bind pose.
 const pose=toggle('sceneRestPoseToggle','Pose','Montrer les personnages animés dans leur pose de départ du jeu (image 0 de l’animation d’entrée) au lieu de la pose de liaison du modèle',PREF_REST_POSE,on=>{const changed=view3d.editorRestPose!==on;view3d.editorRestPose=on;if(changed)notify()});
 const fog=toggle('sceneFogToggle','Brouillard','Afficher le brouillard et la brume dans la vue Scène 3D uniquement. Ne modifie pas le jeu ni le projet.',PREF_FOG,on=>{const changed=toolsState.sceneFog3d!==on;toolsState.sceneFog3d=on;if(changed)notify()},false);
 const menu=actions.querySelector('.reference-scene-menu');actions.insertBefore(gizmos,menu||null);actions.insertBefore(grid,menu||null);actions.insertBefore(pose,menu||null);actions.insertBefore(fog,menu||null);

 // Orientation gizmo, top right under the Placement menu.
 const size=72,c=size/2,len=24;
 const host=document.createElement('div');host.id='sceneOrientationGizmo';host.className='scene-orientation-gizmo';host.setAttribute('role','group');host.setAttribute('aria-label','Orientation de la vue Scène');
 const layer=svg('svg',{width:size,height:size,viewBox:`0 0 ${size} ${size}`});host.append(layer);
 const parts=[];
 for(const [axis,vector,color] of AXES)for(const sign of [1,-1]){
  const id=(sign>0?'+':'-')+axis,group=svg('g',{'data-view':id,cursor:'pointer'}),line=svg('line',{x1:c,y1:c,stroke:color,'stroke-width':sign>0?3:1.5}),head=svg('circle',{r:sign>0?7:5,fill:sign>0?color:'#2a313b',stroke:color,'stroke-width':1.5});
  const text=svg('text',{'text-anchor':'middle','dominant-baseline':'central','font-size':9,'font-weight':700,fill:'#0f141a'});text.textContent=sign>0?axis.toUpperCase():'';
  const title=svg('title');title.textContent='Vue depuis '+id.toUpperCase();
  group.append(title,line,head,text);group.addEventListener('click',()=>{const v=AXIS_VIEWS[id];view3d.followPlayer=false;view3d.yaw=v.yaw;view3d.pitch=v.pitch});
  parts.push({vector:vector.map(n=>n*sign),line,head,text,group});layer.append(group);
 }
 // Perspective / orthographic (Unity: the text under the scene gizmo). A display preference, like the grid.
 const projection=document.createElement('button');projection.type='button';projection.id='sceneProjectionToggle';projection.className='scene-projection-toggle';projection.title='Vue Scène en perspective ou orthographique (les distances ne raccourcissent pas) · seulement dans l’éditeur';
 const showProjection=on=>{view3d.orthographic=on;projection.textContent=on?'Ortho':'Persp';projection.setAttribute('aria-pressed',String(on));projection.setAttribute('aria-label','Projection de la vue Scène : '+(on?'orthographique':'perspective'))};
 projection.addEventListener('click',()=>{showProjection(!view3d.orthographic);writePref(PREF_ORTHO,view3d.orthographic);notify()});showProjection(readPref(PREF_ORTHO,false));host.append(projection);
 viewport.append(host);
 let last='';
 const frame=()=>{
  const visible=workspace.mode==='3d'&&!state.playing;host.hidden=!visible;fog.hidden=workspace.mode!=='3d';
  if(visible){
   const key=view3d.yaw.toFixed(3)+','+view3d.pitch.toFixed(3);
   if(key!==last){
    last=key;const {forward,right,up}=orbitBasis(view3d.yaw,view3d.pitch);
    // Far axes first so the near ones are drawn (and clicked) on top.
    for(const part of [...parts].sort((a,b)=>dot(b.vector,forward)-dot(a.vector,forward))){
     const x=c+dot(part.vector,right)*len,y=c-dot(part.vector,up)*len;
     part.line.setAttribute('x2',x);part.line.setAttribute('y2',y);
     for(const node of [part.head,part.text]){node.setAttribute(node===part.head?'cx':'x',x);node.setAttribute(node===part.head?'cy':'y',y)}
     layer.append(part.group);
    }
   }
  }
  requestAnimationFrame(frame);
 };
 requestAnimationFrame(frame);
}
