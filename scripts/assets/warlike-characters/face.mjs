// Face rig and expressions of the WarLike humanoids. Seven small bones under the head carry the brows,
// the upper eyelids, the lower lip and the mouth corners:
//   Face_BrowL/R, Face_LidL/R, Face_Jaw, Face_MouthL/R   (L = the character's left, +X)
// Expressions are short clips that author these bones only (Face_Happy, Face_Angry…). An Animator layer
// plays them over any body clip: a layer only touches the channels its clip authors, so the body keeps
// its motion; the layer weight sets the intensity. Idle blinks and Death closes the eyes by themselves.
import {ANATOMY_KEYS} from './body.mjs';
export const FACE_BONES=['Face_BrowL','Face_BrowR','Face_LidL','Face_LidR','Face_Jaw','Face_MouthL','Face_MouthR'];
/** Rest position of every face bone (its pivot), in metres. */
export function faceBones(base){const F=ANATOMY_KEYS[base].face,z=F.nose[2]-.022,out=[];
 for(const [s,x] of [['L',1],['R',-1]])out.push(['Face_Brow'+s,[x*F.eyeX,F.brow,F.eyeZ]],['Face_Lid'+s,[x*F.eyeX,F.eyeY,F.eyeZ]],['Face_Mouth'+s,[x*.019,F.mouthY,z]]);
 out.push(['Face_Jaw',[0,F.mouthY-.004,z]]);return out}

// Parameters: browUp (m), browTilt (degrees; + lowers the inner end: frown), lid (0 open … 1 closed, negative
// opens wider), jaw (m, mouth opening), corner (m, + up: smile), wide (m, corners apart).
const DEG=Math.PI/180,qz=d=>[0,0,Math.sin(d*DEG/2),Math.cos(d*DEG/2)];
export function facePose(o={}){const v=k=>o[k]??0,rotations={},translations={};
 for(const [s,x] of [['L',1],['R',-1]]){
  rotations['Face_Brow'+s]=qz(x*v('browTilt'));translations['Face_Brow'+s]=[0,v('browUp'),0];
  translations['Face_Lid'+s]=[0,-.013*v('lid'),.0024*Math.max(0,v('lid'))];
  translations['Face_Mouth'+s]=[x*v('wide'),v('corner'),0]}
 translations.Face_Jaw=[0,-v('jaw'),0];return {rotations,translations}}
export const EXPRESSIONS={
 Neutral:{},
 Happy:{corner:.0065,wide:.004,browUp:.0025,lid:.2,jaw:.003},
 Angry:{browUp:-.004,browTilt:17,corner:-.003,lid:.22},
 Sad:{browUp:.0015,browTilt:-16,corner:-.006,lid:.3},
 Surprised:{browUp:.009,jaw:.012,lid:-.25,wide:-.002},
 Fear:{browUp:.006,browTilt:-11,jaw:.006,lid:-.15,corner:-.002},
 Pain:{browUp:-.003,browTilt:13,lid:.9,jaw:.005,corner:-.0025,wide:.002},
};
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)},scale=(o,k)=>Object.fromEntries(Object.entries(o).map(([key,x])=>[key,x*k]));
const FACE_CLIPS=[
 // Hold an expression: reached in 0.2 s, then kept (play the layer without looping).
 ...Object.entries(EXPRESSIONS).map(([name,o])=>({name:'Face_'+name,duration:.4,loop:false,frames:8,at:p=>scale(o,smooth(p/.5))})),
 {name:'Face_Blink',duration:.3,loop:false,frames:9,at:p=>({lid:Math.sin(Math.min(1,p)*Math.PI)**.7})},
 {name:'Face_EyesClosed',duration:.3,loop:false,frames:6,at:p=>({lid:smooth(p/.7)})},
 // Talking: the jaw and the corners move in an irregular rhythm (no lip sync).
 {name:'Face_Talk',duration:1.6,loop:true,frames:32,at:p=>{const a=Math.abs(Math.sin(p*Math.PI*6)),b=.5+.5*Math.sin(p*Math.PI*4+1);return {jaw:.0015+.0065*a*(.45+.55*b),wide:.0015*b-.001*a,browUp:.001*b}}},
];
const sampleFace=c=>{const times=[],tracks={},translations={};
 for(let i=0;i<=c.frames;i++){const p=i/c.frames;times.push(+(p*c.duration).toFixed(5));const pose=facePose(c.at(c.loop?p%1:p));
  for(const [b,q] of Object.entries(pose.rotations))(tracks[b]??=[]).push(q.map(x=>+x.toFixed(6)));for(const [b,t] of Object.entries(pose.translations))(translations[b]??=[]).push(t.map(x=>+x.toFixed(5)))}
 return {name:c.name,duration:c.duration,loop:c.loop,times,tracks,translations,hips:null}};
/** The face-only clips (no body channel at all). */
export const faceClips=()=>FACE_CLIPS.map(sampleFace);
export const FACE_CLIP_NAMES=FACE_CLIPS.map(c=>c.name);
// Life in the body clips themselves: a blink in Idle, eyes closing in Death.
const BODY_FACE={Idle:p=>({lid:p>.44&&p<.56?Math.sin((p-.44)/.12*Math.PI)**.7:0}),
 Death:p=>({...scale(EXPRESSIONS.Pain,smooth(p/.25)*(1-.4*smooth((p-.6)/.4))),lid:smooth(p/.3)*.9+.1*smooth((p-.6)/.4)})};
/** Adds the face channels to the body clips that have some (same sample times). */
export function withFace(clips){return clips.map(c=>{const at=BODY_FACE[c.name];if(!at)return c;const tracks={...c.tracks},translations={...(c.translations||{})};
 c.times.forEach(time=>{const p=c.duration?time/c.duration:0,pose=facePose(at(Math.min(1,p)));
  for(const [b,q] of Object.entries(pose.rotations))(tracks[b]??=[]).push(q.map(x=>+x.toFixed(6)));for(const [b,t] of Object.entries(pose.translations))(translations[b]??=[]).push(t.map(x=>+x.toFixed(5)))});
 return {...c,tracks,translations}})}
