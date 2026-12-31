// Guided Animator setup: pure diagnostics and helpers shared by the editor UI.
// Nothing here invents clips or bones: a referenced clip that the model does
// not carry, and a clip channel whose bone the skeleton does not carry, are
// reported with the state and clip concerned instead of failing silently in
// Play (the runtime resolver falls back to a pattern match or to idle).
import {resolveAnimationClip} from './gltf-animation.js';
import {autoBoneMap,normalizeBoneName} from './skeletal-animation.js';

const clipBones=clip=>{
 const bones=[];
 for(const channel of clip?.channels||[]){
  const bone=typeof channel?.bone==='string'?channel.bone:null;
  if(bone&&!bones.includes(bone))bones.push(bone);
 }
 return bones;
};
// GLB clips address bones by node index; the editor passes rig node names so
// those channels can be named in diagnostics too.
export function clipBoneNames(clip,nodeNames=[]){
 const bones=clipBones(clip);
 for(const channel of clip?.channels||[]){
  if(typeof channel?.bone==='string')continue;
  const name=Number.isInteger(channel?.node)?nodeNames[channel.node]:null;
  if(name&&!bones.includes(name))bones.push(name);
 }
 return bones;
}

function referencedClips(graph){
 const refs=[];
 const push=(clip,stateName,stateId,where)=>{
  if(typeof clip==='string'&&clip)refs.push({clip,stateName:stateName||stateId||where,stateId:stateId||null,where});
 };
 const walk=(machine,where)=>{
  for(const s of machine?.states||[]){
   if(s?.motionNone!==true)push(s?.clip,s?.name,s?.id,where);
   for(const p of s?.blend||[])push(p?.clip,s?.name,s?.id,where+' · mélange 1D');
   for(const p of s?.blend2d||[])push(p?.clip,s?.name,s?.id,where+' · mélange 2D');
  }
 };
 walk(graph,'État');
 for(const [i,layer] of (graph?.layers||[]).entries()){
  const machine=layer?.stateMachine??(Array.isArray(layer?.states)?layer:null);
  if(machine)walk(machine,'Couche '+(i+1));
  else push(layer?.clip,layer?.name||('Couche '+(i+1)),null,'Couche '+(i+1));
  push(layer?.referenceClip,layer?.name||('Couche '+(i+1)),null,'Couche '+(i+1)+' · clip de référence');
 }
 return refs;
}

/**
 * Diagnose a graph against the clips and bones a model really has.
 * clips: [{name, channels?}] available on the model (GLB + authored).
 * bones: skeleton bone names. nodeNames: rig node names for GLB channels.
 * Returns issues: {kind, severity, stateId, stateName, clip, bone, message}.
 */
export function diagnoseAnimator({graph=null,clips=[],bones=[],nodeNames=[],mapping={}}={}){
 const issues=[];
 if(!graph)return [{kind:'no-controller',severity:'error',stateId:null,stateName:null,clip:null,bone:null,message:'Aucun Animator Controller sur cet objet.'}];
 const available=Array.isArray(clips)?clips.filter(c=>c&&typeof c.name==='string'):[];
 const boneCounts=new Map();
 for(const bone of bones||[])if(bone)boneCounts.set(bone,(boneCounts.get(bone)||0)+1);
 const checkedBones=new Set();
 for(const ref of referencedClips(graph)){
  const exact=available.filter(c=>c.name===ref.clip);
  if(exact.length>1){
   issues.push({kind:'ambiguous-clip',severity:'error',...ref,bone:null,message:'État « '+ref.stateName+' » : '+exact.length+' clips portent le nom « '+ref.clip+' », le choix est ambigu.'});
   continue;
  }
  const resolved=exact[0]||resolveAnimationClip(available,ref.clip,mapping);
  // A generic role (idle, walk…) resolved by pattern is the documented
  // behaviour; a precise clip name that is absent is an error even though
  // the runtime would silently fall back to another clip in Play.
  const genericRole=/^(idle|walk|run|jump|fall|attack|death|fly|hurt|drive)$/i.test(ref.clip)||!!mapping?.[ref.clip];
  if(!exact.length&&!genericRole){
   issues.push({kind:'missing-clip',severity:'error',...ref,bone:null,message:'État « '+ref.stateName+' » : clip « '+ref.clip+' » absent du modèle'+(resolved?' (le jeu jouerait « '+resolved.name+' » à la place)':'')+'. Glisse un clip existant ou choisis-en un autre dans Motion.'});
   continue;
  }
  if(!resolved){
   issues.push({kind:'missing-clip',severity:'error',...ref,bone:null,message:'État « '+ref.stateName+' » : aucun clip du modèle ne correspond à « '+ref.clip+' ». Glisse un clip existant ou choisis-en un autre dans Motion.'});
   continue;
  }
  if(!exact.length){
   issues.push({kind:'clip-fallback',severity:'warning',...ref,bone:null,message:'État « '+ref.stateName+' » : clip « '+ref.clip+' » absent tel quel, le jeu jouera « '+resolved.name+' » à la place.'});
  }
  if(!bones?.length)continue;
  for(const bone of clipBoneNames(resolved,nodeNames)){
   const key=resolved.name+'\0'+bone;
   if(checkedBones.has(key))continue;
   checkedBones.add(key);
   const count=boneCounts.get(bone)||0;
   if(count===0)issues.push({kind:'missing-bone',severity:'error',...ref,clip:resolved.name,bone,message:'État « '+ref.stateName+' », clip « '+resolved.name+' » : os « '+bone+' » absent du squelette, cette piste ne bougera rien.'});
   else if(count>1)issues.push({kind:'ambiguous-bone',severity:'error',...ref,clip:resolved.name,bone,message:'État « '+ref.stateName+' », clip « '+resolved.name+' » : os « '+bone+' » présent '+count+' fois dans le squelette, la piste est ambiguë.'});
  }
 }
 for(const [i,layer] of (graph.layers||[]).entries()){
  for(const bone of layer?.bones||[]){
   if(bones?.length&&!boneCounts.has(bone))issues.push({kind:'missing-bone',severity:'error',stateId:null,stateName:layer?.name||('Couche '+(i+1)),clip:layer?.clip||null,bone,message:'Couche '+(i+1)+' : os racine « '+bone+' » absent du squelette.'});
  }
 }
 if(graph.states?.length>1&&!(graph.transitions||[]).length){
  issues.push({kind:'no-transition',severity:'warning',stateId:null,stateName:null,clip:null,bone:null,message:graph.states.length+' états mais aucune transition : le jeu restera sur l’état initial. Utilise « Connecter deux états ».'});
 }
 return issues;
}

/** Step-by-step setup state for the guided assistant in the Animator window. */
export function animatorSetupSteps({owner=null,graph=null,clips=[],bones=[],issues=null}={}){
 const problems=issues??diagnoseAnimator({graph,clips,bones});
 const errors=problems.filter(i=>i.severity==='error');
 const modelId=owner?.model3dId||owner?.assetId||null;
 const steps=[
  {id:'model',title:'1 · Modèle et squelette',done:!!modelId&&bones.length>0,
   detail:modelId?(bones.length?bones.length+' os détectés sur le modèle.':'Modèle choisi, squelette pas encore chargé ou absent.'):'Sélectionne un soldat ou un modèle animé dans la Hiérarchie.'},
  {id:'clips',title:'2 · Clips disponibles',done:clips.length>0,
   detail:clips.length?clips.length+' clip(s) réel(s) : glisse-en un depuis Project/Assets ou la liste des clips vers le graphe pour créer un état.':'Aucun clip sur ce modèle : importe un modèle animé ou un clip .anim depuis Project/Assets.'},
  {id:'states',title:'3 · États et transitions',done:!!graph?.states?.length&&(graph.states.length===1||(graph.transitions||[]).length>0),
   detail:!graph?'Crée le Controller depuis un clip réel, ou dépose un clip .anim ici.':graph.states.length+' état(s), '+(graph.transitions||[]).length+' transition(s), entrée « '+(graph.states.find(s=>s.id===graph.entry)?.name||graph.entry||'—')+' ».'},
  {id:'validation',title:'4 · Validation',done:!!graph&&errors.length===0,
   detail:!graph?'À faire après la création du Controller.':errors.length?errors.length+' problème(s) à corriger ci-dessous (clips ou os manquants).':'Aucun clip ni os manquant : le Controller peut partir en Play.'},
  {id:'preview',title:'5 · Prévisualiser, puis Play',done:false,
   detail:'La prévisualisation éditeur joue dans la scène sans lancer le jeu et sans toucher l’état de Play. En Play, l’état actif est surligné en vert dans le graphe.'}
 ];
 return {steps,next:steps.find(s=>!s.done)?.id||null,issues:problems,errors:errors.length};
}

/** Create a state from a real clip (drag-and-drop and wizard share this). */
export function addClipState(graph,clipName,{duration=1,loop=true,x=60,y=60,machineId=null,name=null}={}){
 if(!graph||!Array.isArray(graph.states))throw Error('Aucun graphe Animator.');
 if(typeof clipName!=='string'||!clipName)throw Error('Clip manquant.');
 if(graph.states.length>=32)throw Error('32 états Animator maximum.');
 let id='state-'+Date.now().toString(36),i=2;
 while(graph.states.some(s=>s.id===id))id='state-'+Date.now().toString(36)+'-'+i++;
 const state={id,name:name||clipName,clip:clipName,loop:loop!==false,speed:1,
  duration:Number.isFinite(duration)&&duration>0?duration:1,x,y,events:[],
  ...(machineId?{machineId}:{})};
 graph.states.push(state);
 return state;
}

/**
 * Are two skeletons directly compatible for a clip? Every animated bone must
 * map to exactly one target bone (exact or canonical exporter name) with the
 * same hierarchy and rest transforms; otherwise retargeting is required.
 */
export function skeletonCompatibility(sourceRig,targetRig,clip=null){
 const sourceBones=(sourceRig?.nodes||[]).map(n=>n?.name).filter(Boolean);
 const targetBones=(targetRig?.nodes||[]).map(n=>n?.name).filter(Boolean);
 if(!sourceBones.length||!targetBones.length){
  return {compatible:false,map:{},missing:[],ambiguous:[],reason:'Squelette source ou cible absent.'};
 }
 const map=autoBoneMap(sourceRig,targetRig);
 const animated=clip?clipBoneNames(clip,sourceBones):sourceBones;
 const missing=[],ambiguous=[];
 const targetCounts=new Map();
 for(const bone of targetBones){
  const key=normalizeBoneName(bone);
  targetCounts.set(key,(targetCounts.get(key)||0)+1);
 }
 for(const bone of animated){
  if(map[bone])continue;
  if((targetCounts.get(normalizeBoneName(bone))||0)>1)ambiguous.push(bone);
  else missing.push(bone);
 }
 // Direct key copy is only safe when the rest pose also matches: same
 // hierarchy and same local rest transforms for every animated bone.
 // Otherwise the caller must retarget (humanoid) instead of overwriting
 // the target's authored proportions with source translations/rotations.
 const restMismatch=[];
 if(!missing.length&&!ambiguous.length){
  const sourceIndex=new Map((sourceRig.nodes||[]).map((n,i)=>[n?.name,i]));
  const targetIndex=new Map((targetRig.nodes||[]).map((n,i)=>[n?.name,i]));
  const vec=(v,fallback)=>[0,1,2].map(i=>Number.isFinite(v?.[i])?v[i]:fallback[i]);
  const quat=v=>[0,1,2,3].map(i=>Number.isFinite(v?.[i])?v[i]:[0,0,0,1][i]);
  const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=1e-4);
  const parentName=(rig,index)=>{const parent=rig.parents?.[index];return Number.isInteger(parent)&&parent>=0?normalizeBoneName(rig.nodes[parent]?.name||''):'';};
  for(const bone of animated){
   const si=sourceIndex.get(bone),ti=targetIndex.get(map[bone]);
   if(si===undefined||ti===undefined)continue;
   const sn=sourceRig.nodes[si],tn=targetRig.nodes[ti];
   const sameRest=parentName(sourceRig,si)===parentName(targetRig,ti)
    &&close(vec(sn.translation,[0,0,0]),vec(tn.translation,[0,0,0]))
    &&close(vec(sn.scale,[1,1,1]),vec(tn.scale,[1,1,1]))
    &&(close(quat(sn.rotation),quat(tn.rotation))||close(quat(sn.rotation),quat(tn.rotation).map(v=>-v)));
   if(!sameRest)restMismatch.push(bone);
  }
 }
 const compatible=animated.length>0&&!missing.length&&!ambiguous.length&&!restMismatch.length;
 return {compatible,map,missing,ambiguous,restMismatch,animated:animated.length,
  reason:compatible?'Squelettes compatibles : '+animated.length+' os animé(s) correspondent, pose de repos identique.':
   'Squelettes incompatibles pour un transfert direct : '+(missing.length?'os sans correspondance : '+missing.join(', ')+'. ':'')+(ambiguous.length?'os ambigus : '+ambiguous.join(', ')+'. ':'')+(restMismatch.length?'pose de repos différente (retargeting requis) : '+restMismatch.join(', ')+'.':'')};
}

/**
 * Simplified transfer of an authored (bone-named) clip between compatible
 * models: channels are renamed through the bone map, keys untouched.
 * Incompatible skeletons are refused explicitly, never partially copied.
 */
export function transferClipBetweenModels(sourceRig,targetRig,clip,{name=null}={}){
 if(!clip?.channels?.length)throw Error('Clip sans piste à transférer.');
 if(clip.channels.some(c=>typeof c?.bone!=='string'))throw Error('Transfert direct réservé aux clips squelettiques nommés par os ; utilise le transfert humanoïde pour un clip GLB brut.');
 const check=skeletonCompatibility(sourceRig,targetRig,clip);
 if(!check.compatible)throw Error(check.reason+' Transfert refusé, rien n’a été copié.');
 const moved=structuredClone(clip);
 moved.name=name||clip.name;
 for(const channel of moved.channels)channel.bone=check.map[channel.bone];
 return moved;
}
