// The two reusable WarLike bodies (male, female): anatomical parts as key rings bound to the skeleton.
// Clothes are not separate hidden layers: each part of the surface takes the garment and material that
// covers it, and shells (collars, belts, cuffs, vests, hair) are sampled from the same rings, slightly grown.
import {Part,V} from './mesh.mjs';
const P='mixamorig:';
const W=(o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[P+k,v]));

// Rows: [t, w, front, back, du, dv, weights, bust]
const keys=(rows)=>rows.map(([t,w,f,b,du,dv,weights,bust=0])=>({t,w,f,b,du,dv,weights:W(weights),bust}));
const side=(o,s)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k.replace('Left',s),v]));

const ANATOMY={
 male:{
  torso:[[.84,.085,.07,.07,0,0,{Hips:1}],[.9,.155,.095,.105,0,0,{Hips:1}],[.97,.168,.1,.115,0,0,{Hips:1}],[1.04,.157,.1,.105,0,0,{Hips:.4,Spine:.6}],
   [1.1,.148,.1,.1,0,-.005,{Spine:1}],[1.18,.153,.108,.1,0,-.008,{Spine:.4,Spine1:.6}],[1.26,.168,.118,.104,0,-.01,{Spine1:.6,Spine2:.4}],[1.34,.182,.12,.105,0,-.012,{Spine2:1}],
   [1.39,.175,.096,.094,0,-.015,{Spine2:1}],[1.43,.155,.085,.088,0,-.016,{Spine2:1}],[1.465,.11,.072,.078,0,-.017,{Spine2:.5,Neck:.5}],[1.5,.07,.062,.066,0,-.014,{Neck:1}]],
  neck:[[1.47,.064,.06,.064,0,-.012,{Neck:1}],[1.55,.058,.056,.06,0,-.01,{Neck:.6,Head:.4}],[1.6,.052,.05,.052,0,-.005,{Head:1}]],
  head:[[1.555,.03,.03,.03,0,.045,{Head:1}],[1.57,.056,.06,.05,0,.035,{Head:1}],[1.6,.076,.075,.075,0,.02,{Head:1}],[1.635,.086,.09,.09,0,.012,{Head:1}],
   [1.67,.091,.094,.1,0,.005,{Head:1}],[1.71,.093,.095,.102,0,0,{Head:1}],[1.75,.089,.088,.1,0,0,{Head:1}],[1.785,.073,.07,.085,0,0,{Head:1}],[1.81,.046,.042,.055,0,0,{Head:1}],[1.826,.012,.01,.015,0,0,{Head:1}]],
  arm:[[.12,.056,.07,.068,-.012,0,{LeftShoulder:.7,Spine2:.3}],[.16,.064,.072,.07,-.008,0,{LeftShoulder:.45,LeftArm:.55}],[.2,.068,.066,.064,-.004,0,{LeftShoulder:.15,LeftArm:.85}],[.23,.066,.061,.059,0,0,{LeftArm:1}],[.3,.057,.058,.052,0,0,{LeftArm:1}],
   [.38,.049,.049,.046,0,0,{LeftArm:1}],[.46,.042,.043,.043,0,0,{LeftArm:.5,LeftForeArm:.5}],[.52,.047,.046,.045,0,0,{LeftForeArm:1}],[.6,.042,.04,.04,0,0,{LeftForeArm:1}],
   [.68,.033,.034,.03,0,0,{LeftForeArm:1}],[.725,.03,.032,.028,0,0,{LeftForeArm:.4,LeftHand:.6}]],
  hand:[[.715,.026,.036,.036,0,0,{LeftHand:.7,LeftForeArm:.3}],[.75,.028,.045,.043,0,0,{LeftHand:1}],[.79,.025,.047,.045,0,0,{LeftHand:1}],[.83,.02,.043,.04,0,0,{LeftHand:.4,LeftHandIndex1:.6}],
   [.87,.014,.036,.034,0,-.004,{LeftHandIndex1:1}],[.895,.006,.02,.02,0,-.008,{LeftHandIndex1:1}]],
  leg:[[.1,.042,.045,.05,0,-.012,{LeftLeg:.5,LeftFoot:.5}],[.16,.046,.048,.052,0,-.012,{LeftLeg:1}],[.28,.054,.055,.064,0,-.015,{LeftLeg:1}],[.38,.061,.058,.075,0,-.018,{LeftLeg:1}],
   [.46,.058,.058,.065,0,-.008,{LeftLeg:1}],[.52,.056,.062,.058,0,0,{LeftLeg:.5,LeftUpLeg:.5}],[.6,.066,.07,.066,0,0,{LeftUpLeg:.85,LeftLeg:.15}],[.72,.076,.08,.075,-.003,0,{LeftUpLeg:1}],
   [.84,.088,.09,.088,-.006,0,{LeftUpLeg:1}],[.93,.095,.094,.098,-.01,0,{LeftUpLeg:.6,Hips:.4}]],
  foot:[[-.075,.036,.03,.045,0,.05,{LeftFoot:1}],[-.03,.046,.062,.055,0,.06,{LeftFoot:1}],[.03,.05,.045,.045,0,.05,{LeftFoot:1}],[.09,.052,.03,.035,0,.04,{LeftFoot:.5,LeftToeBase:.5}],
   [.15,.046,.02,.03,0,.035,{LeftToeBase:1}],[.185,.025,.012,.025,0,.03,{LeftToeBase:1}]],
  face:{eyeY:1.685,eyeX:.035,eyeZ:.089,nose:[1.705,1.652,.118],mouthY:1.622,ear:[.09,1.68,-.005],brow:1.713},
 },
 female:{
  torso:[[.79,.08,.065,.07,0,0,{Hips:1}],[.85,.165,.095,.115,0,-.005,{Hips:1}],[.91,.18,.1,.125,0,-.008,{Hips:1}],[.97,.162,.095,.11,0,-.006,{Hips:.5,Spine:.5}],
   [1.02,.13,.088,.09,0,-.004,{Spine:1}],[1.09,.128,.09,.088,0,-.006,{Spine:.5,Spine1:.5}],[1.16,.14,.1,.092,0,-.008,{Spine1:1},.012],[1.22,.15,.11,.094,0,-.01,{Spine1:.4,Spine2:.6},.032],
   [1.28,.152,.1,.092,0,-.012,{Spine2:1},.02],[1.305,.152,.085,.085,0,-.014,{Spine2:1}],[1.34,.135,.076,.079,0,-.015,{Spine2:1}],[1.37,.095,.064,.07,0,-.016,{Spine2:.5,Neck:.5}],[1.395,.055,.05,.054,0,-.014,{Neck:1}]],
  neck:[[1.37,.049,.048,.052,0,-.012,{Neck:1}],[1.44,.046,.047,.049,0,-.01,{Neck:.6,Head:.4}],[1.485,.044,.044,.044,0,-.005,{Head:1}]],
  head:[[1.448,.026,.026,.026,0,.04,{Head:1}],[1.46,.05,.054,.046,0,.032,{Head:1}],[1.488,.07,.07,.07,0,.018,{Head:1}],[1.52,.08,.084,.085,0,.01,{Head:1}],
   [1.555,.085,.088,.094,0,.004,{Head:1}],[1.592,.087,.089,.097,0,0,{Head:1}],[1.63,.084,.083,.095,0,0,{Head:1}],[1.662,.069,.066,.081,0,0,{Head:1}],[1.684,.044,.04,.052,0,0,{Head:1}],[1.698,.011,.01,.014,0,0,{Head:1}]],
  arm:[[.11,.05,.062,.06,-.01,0,{LeftShoulder:.7,Spine2:.3}],[.145,.057,.063,.061,-.007,0,{LeftShoulder:.45,LeftArm:.55}],[.18,.06,.057,.055,-.003,0,{LeftShoulder:.15,LeftArm:.85}],[.21,.055,.052,.05,0,0,{LeftArm:1}],[.28,.047,.047,.044,0,0,{LeftArm:1}],
   [.35,.042,.042,.04,0,0,{LeftArm:1}],[.415,.036,.037,.037,0,0,{LeftArm:.5,LeftForeArm:.5}],[.47,.039,.038,.038,0,0,{LeftForeArm:1}],[.55,.035,.034,.034,0,0,{LeftForeArm:1}],
   [.62,.028,.029,.026,0,0,{LeftForeArm:1}],[.655,.026,.027,.024,0,0,{LeftForeArm:.4,LeftHand:.6}]],
  hand:[[.648,.022,.031,.031,0,0,{LeftHand:.7,LeftForeArm:.3}],[.68,.024,.039,.037,0,0,{LeftHand:1}],[.715,.021,.041,.039,0,0,{LeftHand:1}],[.75,.017,.037,.035,0,0,{LeftHand:.4,LeftHandIndex1:.6}],
   [.785,.012,.031,.029,0,-.003,{LeftHandIndex1:1}],[.808,.005,.017,.017,0,-.007,{LeftHandIndex1:1}]],
  leg:[[.095,.037,.04,.045,0,-.011,{LeftLeg:.5,LeftFoot:.5}],[.15,.041,.043,.047,0,-.011,{LeftLeg:1}],[.26,.049,.05,.058,0,-.014,{LeftLeg:1}],[.35,.055,.053,.068,0,-.016,{LeftLeg:1}],
   [.42,.052,.053,.058,0,-.007,{LeftLeg:1}],[.48,.051,.056,.053,0,0,{LeftLeg:.5,LeftUpLeg:.5}],[.56,.063,.066,.064,0,0,{LeftUpLeg:.85,LeftLeg:.15}],[.67,.075,.078,.076,-.004,-.002,{LeftUpLeg:1}],
   [.78,.088,.088,.092,-.008,-.004,{LeftUpLeg:1}],[.87,.094,.09,.1,-.012,-.006,{LeftUpLeg:.6,Hips:.4}]],
  foot:[[-.068,.031,.026,.04,0,.046,{LeftFoot:1}],[-.028,.04,.055,.05,0,.055,{LeftFoot:1}],[.027,.044,.04,.041,0,.046,{LeftFoot:1}],[.082,.046,.026,.032,0,.037,{LeftFoot:.5,LeftToeBase:.5}],
   [.135,.04,.018,.027,0,.032,{LeftToeBase:1}],[.165,.022,.011,.022,0,.028,{LeftToeBase:1}]],
  face:{eyeY:1.574,eyeX:.033,eyeZ:.085,nose:[1.592,1.548,.108],mouthY:1.513,ear:[.086,1.57,-.005],brow:1.6},
 },
};

// Builds the Part objects of one body. Left and right limbs are mirrors (u flips for the right side).
export function bodyParts(base,sk){
 const A=ANATOMY[base];const parts={};
 parts.torso=new Part({origin:[0,0,0],dir:[0,1,0],u:[1,0,0],v:[0,0,1],keys:keys(A.torso),sides:12,tag:'torso'});
 parts.neck=new Part({origin:[0,0,0],dir:[0,1,0],u:[1,0,0],v:[0,0,1],keys:keys(A.neck),sides:8,tag:'neck'});
 parts.head=new Part({origin:[0,0,0],dir:[0,1,0],u:[1,0,0],v:[0,0,1],keys:keys(A.head),sides:14,tag:'head'});
 for(const [s,x] of [['Left',1],['Right',-1]]){
  const sw=rows=>rows.map(r=>{const c=[...r];c[6]=side(r[6],s);return c});
  const armY=sk.pos(s+'Arm')[1],armZ=sk.pos(s+'Arm')[2],hip=sk.pos(s+'UpLeg'),foot=sk.pos(s+'Foot');
  parts['arm'+s]=new Part({origin:[0,armY,armZ],dir:[x,0,0],u:[0,1,0],v:[0,0,1],keys:keys(sw(A.arm)),sides:9,tag:'arm'});
  parts['hand'+s]=new Part({origin:[0,armY,armZ],dir:[x,0,0],u:[0,1,0],v:[0,0,1],keys:keys(sw(A.hand)),sides:8,tag:'hand'});
  // The u axis of the right leg is mirrored so du (inner thigh) still points to the centre line.
  parts['leg'+s]=new Part({origin:[hip[0],0,0],dir:[0,1,0],u:[x,0,0],v:[0,0,1],keys:keys(sw(A.leg)),sides:9,tag:'leg'});
  parts['foot'+s]=new Part({origin:[foot[0],0,0],dir:[0,0,1],u:[x,0,0],v:[0,1,0],keys:keys(sw(A.foot)),sides:8,tag:'foot'});
 }
 // Shoulders: weights per vertex, not per ring. Around each shoulder joint the surface follows the arm
 // progressively (0 at 8 cm inside the joint, 1 at 7 cm outside), so lowering the arm rounds the shoulder
 // instead of leaving the square corner of the T-pose. Below the armpit the torso stays on the spine.
 const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 const shoulder=(p,w)=>{const side=p[0]>=0?'Left':'Right',J=sk.pos(side+'Arm'),ax=Math.abs(p[0]),jx=Math.abs(J[0]);
  const v=smooth((p[1]-(J[1]-.11))/.06)*smooth((ax-.06)/.05);if(v<=0)return w;
  const s=smooth((ax-(jx-.08))/.15),target={[P+side+'Arm']:s,[P+side+'Shoulder']:1-s},out={};
  for(const [k,x] of Object.entries(w))out[k]=(out[k]||0)+x*(1-v);for(const [k,x] of Object.entries(target))out[k]=(out[k]||0)+x*v;return out};
 parts.torso.weightFn=shoulder;for(const s of ['Left','Right'])parts['arm'+s].weightFn=(p,w)=>Math.abs(p[0])>Math.abs(sk.pos(s+'Arm')[0])+.06?w:shoulder(p,w);
 parts.face=A.face;
 return parts;
}
export const ANATOMY_KEYS=ANATOMY;
export {V};
