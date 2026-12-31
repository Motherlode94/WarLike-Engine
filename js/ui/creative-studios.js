import {militaryClips,makeMilitaryClip} from '../core/military-clips.js';
import {infantrySet,canLinkInfantry,linkInfantry} from '../core/infantry-animator.js';
import {loadAnimationLibrary} from '../core/animation-sets.js';
import {animatorWire} from './animator-wires.js';
import {nativeAnimationDragType} from '../core/native-animation-assets.js';
import {dropNativeAnimationOnObject} from './project-animator-assets.js';
import {defaultTransformMask} from '../core/animation-mask.js';
import {defaultAnimationRig,inspectAnimationRig,skeletalClips} from '../core/skeletal-animation.js';
import {humanoidMasks,createHumanoidAvatar,inspectHumanoidAvatar,retargetHumanoidClip} from '../core/humanoid-avatar.js';
import {machineAncestors,machineExitTargets,inspectMachineExit,animatorMachineView,animatorLayerGraph,createAnimatorLayerMachine,animatorLayerName,uniqueAnimatorLayerName} from '../core/animator-advanced.js';
import {renderAdvancedAnimator,renderBlendTree1d,createAnimatorDebuggerPanel} from './animator-advanced.js';
import {state,active,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {defaultAnimatorGraph,inspectAnimatorGraph,playAnimatorState,playAnimatorPreviewState,clearAnimatorPreview,setAnimatorParameter,setAnimatorPreviewParameter,setAnimatorTrigger} from '../core/animator-graph.js';
import {animatorSetupSteps,diagnoseAnimator,skeletonCompatibility} from '../core/animator-setup.js';
import {sourceAnimationLibrary,animationCategories,uniqueAnimationName} from '../core/animation-library.js';
import {createCharacterAnimatorGraph} from '../core/animator-model-template.js';
import {defaultFxEmitter,fxPresets,emitFx,fxRuntime,fxCenter} from '../core/fx-runtime.js';
import {getModelGeometry,realModels3d,importedModels3d} from '../assets/real-models-3d.js';
import {makeWindowResizable} from './resizable-window.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const clipCache=new Map(),boneCache=new Map(),durationCache=new Map(),profileClipCache=new Map(),rigCache=new Map();
export function initCreativeStudios(){
 const panels={};let animatorDebugger=null;let lastPlaying=state.playing;let ownerId=null,selectedState='motion',animatorTab='parameters',selectedTransition=null,viewScope=null,viewOwner=null,viewController=null,selectedLayer=null;
 const owner=()=>state.entities.find(o=>o.id===ownerId)||active();
 const save=label=>{record(label);notify()};
 const field=(host,label,value,change,{type='number',step='any',min,max,choices,live=false}={})=>{const row=el('label','creative-field'),title=el('span','',label),input=el(choices?'select':'input');if(choices){for(const item of choices){const option=el('option','',typeof item==='string'?item:item.label);option.value=typeof item==='string'?item:item.value;input.append(option)}}else{input.type=type;input.step=step;if(min!=null)input.min=min;if(max!=null)input.max=max}input.value=value??'';input.disabled=state.playing&&!live;input.setAttribute('aria-label',label);input.onchange=()=>{change(type==='number'&&!choices?Number(input.value):input.value);save(label)};row.append(title,input);host.append(row);return input};
 const check=(host,label,value,change)=>{const row=el('label','creative-check'),input=el('input');input.type='checkbox';input.checked=!!value;input.disabled=state.playing;input.onchange=()=>{change(input.checked);save(label)};row.append(input,document.createTextNode(label));host.append(row)};
 const button=(host,label,fn,disabled=state.playing)=>{const b=el('button','',label);b.type='button';b.disabled=disabled;b.onclick=fn;host.append(b);return b};
 function windowFor(kind,title){const panel=el('section','creative-window');panel.id=kind==='animator'?'animatorGraphStudio':'fxStudio';panel.hidden=true;const header=el('header'),close=el('button','','×');close.type='button';close.setAttribute('aria-label','Fermer '+title);close.onclick=()=>panel.hidden=true;header.append(el('strong','',title),close);panel.append(header,el('div','creative-body'));document.body.append(panel);makeWindowResizable(panel,{storageKey:'warlike.window.'+kind,minWidth:360,minHeight:280,moveHandle:header});panels[kind]=panel;return panel}
 const animator=windowFor('animator','Animator · États et mélange'),fx=windowFor('fx','FX Studio · Particules et courbes');
 function heading(panel){const body=panel.querySelector('.creative-body');body.replaceChildren();const o=owner();body.append(el('p','creative-owner',o?'Objet : '+o.name:'Sélectionne un objet dans la Hiérarchie.'));return {body,o}}
 const clipsFor=o=>[...new Set([...(clipCache.get(o.model3dId||o.assetId)||[]),...(o.spriteAnimation2d?.clips||[]).map(c=>c.name)])];
 const applyModelAnimator=o=>{
  if(state.playing)return;
  const id=o.model3dId||o.assetId,clips=profileClipCache.get(id)||[];
  if(!clips.length){const message='Aucune animation GLB chargée. Sélectionne un modèle animé, ou édite son squelette.';window.alert(message);return}
  if(o.animatorGraph&&!window.confirm('Remplacer le graphe Animator de cet objet par un contrôleur généré à partir des clips GLB ?'))return;
  try{
   const {graph,warnings}=createCharacterAnimatorGraph(clips);
   o.animatorGraph=graph;selectedState='motion';save('Générer Animator depuis GLB');renderAnimator();
   const note=animator.querySelector('#animatorModelMapping');
   if(note)note.textContent=warnings.length?'Association GLB : '+warnings.join(' · '):'Association GLB : tous les clips reconnus sont liés à leurs états.';
  }catch(error){window.alert('Animator GLB : '+error.message)}
 };
 function loadClips(o){const id=o.model3dId||o.assetId;if(!id||clipCache.has(id))return;clipCache.set(id,[]);getModelGeometry(id).then(g=>{profileClipCache.set(id,g.rig?.animations||[]);clipCache.set(id,g.rig?.animations.map(c=>c.name)||[]);durationCache.set(id,new Map((g.rig?.animations||[]).map(c=>[c.name,c.duration])));boneCache.set(id,g.rig?.nodes.map(n=>n.name).filter(Boolean)||[]);rigCache.set(id,g.rig||null);if(!animator.hidden&&owner()===o)renderAnimator()}).catch(()=>{})}
 function renderSetupWizard(body,o,graph){
  const id=o.model3dId||o.assetId,rig=rigCache.get(id)||null;
  const clips=[...(profileClipCache.get(id)||[]),...(o.animationRig?.clips||[]),...(o.spriteAnimation2d?.clips||[])];
  const bones=boneCache.get(id)||[],nodeNames=(rig?.nodes||[]).map(n=>n?.name||null);
  const issues=graph?diagnoseAnimator({graph,clips,bones,nodeNames,mapping:o.animationMap||{}}):[];
  const {steps,next}=animatorSetupSteps({owner:o,graph,clips,bones,issues});
  const panel=el('details','animator-setup');panel.open=true;
  const doneCount=steps.filter(step=>step.done).length;
  panel.append(el('summary','','Assistant de configuration Animator · '+doneCount+'/'+steps.length+' étapes'));
  const mode=state.playing?'▶ Play en cours : l’état actif du jeu est surligné en vert dans le graphe.':o.animatorPreview?'👁 Prévisualisation éditeur : le graphe joue dans la scène, sans lancer le jeu et sans toucher l’état de Play.':'⏸ Arrêté : ni Play ni prévisualisation. Lance la prévisualisation pour tester sans jouer.';
  panel.append(el('p','animator-mode-badge '+(state.playing?'is-play':o.animatorPreview?'is-preview':'is-stopped'),mode));
  const list=el('ol','animator-setup-steps');
  for(const step of steps){
   const item=el('li',step.done?'is-done':step.id===next?'is-next':'');
   item.append(el('strong','',(step.done?'✓ ':'')+step.title),el('span','',step.detail));
   list.append(item);
  }
  panel.append(list);
  if(issues.length){
   const box=el('div','animator-diagnostics');box.setAttribute('role','status');
   box.append(el('strong','','Diagnostics · '+issues.filter(i=>i.severity==='error').length+' erreur(s), '+issues.filter(i=>i.severity==='warning').length+' avertissement(s)'));
   const ul=el('ul');
   for(const issue of issues.slice(0,12))ul.append(el('li','is-'+issue.severity,(issue.severity==='error'?'✗ ':'⚠ ')+issue.message));
   if(issues.length>12)ul.append(el('li','','… et '+(issues.length-12)+' autre(s).'));
   box.append(ul);panel.append(box);
  }else if(graph&&clips.length){
   panel.append(el('p','animator-diagnostics-ok','✓ Aucun clip ni os manquant détecté pour les états du graphe.'));
  }
  const actions=el('div','creative-toolbar');
  if(!state.playing){
   button(actions,o.animatorPreview?'Arrêter la prévisualisation éditeur':'Prévisualiser dans la scène (hors Play)',()=>{
    o.animatorPreview=!o.animatorPreview;if(!o.animatorPreview)clearAnimatorPreview(o);save('Prévisualisation Animator');renderAnimator();
   },false);
  }
  button(actions,'Squelette · os et poses',()=>document.dispatchEvent(new Event('warlike:skeleton-open')),false);
  panel.append(actions);
  body.append(panel);
  return issues;
 }
 function renderAnimator(){
  animatorDebugger=null;
  const {body,o}=heading(animator);if(!o)return;loadClips(o);
  if(!o.animatorGraph){
   renderSetupWizard(body,o,null);
   const zone=el('div','creative-card','Déposer un clip .anim ici pour créer Animator · ou glisse un clip natif depuis Project/Assets');zone.setAttribute('aria-label','Créer Animator par dépôt de clip natif');body.append(zone);
   zone.ondragover=e=>{if(!state.playing&&workspace.mode==='3d'&&Array.from(e.dataTransfer?.types||[]).includes(nativeAnimationDragType)){e.preventDefault();e.dataTransfer.dropEffect='copy';}};
   zone.ondrop=async e=>{if(state.playing||workspace.mode!=='3d'||!Array.from(e.dataTransfer?.types||[]).includes(nativeAnimationDragType))return;e.preventDefault();e.stopPropagation();
    try{const result=await dropNativeAnimationOnObject(o,e.dataTransfer.getData(nativeAnimationDragType),{addState:true,valid:()=>owner()===o&&!animator.hidden&&!o.animatorGraph});if(result){selectedState=result.state.id;renderAnimator();}}catch(error){window.alert(error.message);}
   };
   body.append(el('p','creative-status','Associe un Animator à ce GameObject à partir de ses vrais clips GLB. Aucun état fictif ne sera créé.'));
   const available=[...new Set([...clipsFor(o),...(o.animationRig?.clips||[]).map(clip=>clip.name)])];
   if(available.length){
    const selector=el('select','animator-first-clip');
    selector.setAttribute('aria-label','Premier clip réel du contrôleur');
    for(const name of available){const option=el('option','',name);option.value=name;selector.append(option)}
    body.append(selector);
    button(body,'Créer Animator depuis ce clip',()=>{
     const name=selector.value,duration=o.animationRig?.clips?.find(c=>c.name===name)?.duration||durationCache.get(o.model3dId||o.assetId)?.get(name)||1;
     o.animatorGraph={enabled:true,entry:'main',states:[{id:'main',name,clip:name,loop:true,speed:1,duration,x:110,y:170,events:[]}],transitions:[],layers:[],parameters:[]};
     selectedState='main';save('Créer Animator depuis le vrai clip '+name);renderAnimator()
    });
   }else body.append(el('p','creative-status','Aucun clip GLB trouvé. Importe un modèle animé ou crée une animation dans le studio Squelette.'));
   button(body,'Squelette · Animations et rig',()=>document.dispatchEvent(new Event('warlike:skeleton-open')),false);
   return
  }
  const controller=o.animatorGraph;controller.parameters??=[];controller.layers??=[];
  if(viewOwner!==o.id||viewController!==controller){viewOwner=o.id;viewController=controller;viewScope=null;selectedLayer=null;selectedTransition=null;selectedState=controller.states[0]?.id;}
  if(selectedLayer&&(!controller.layers.includes(selectedLayer)||!animatorLayerGraph(selectedLayer))){selectedLayer=null;viewScope=null;selectedTransition=null;selectedState=controller.states[0]?.id;}
  const layerIndex=selectedLayer?controller.layers.indexOf(selectedLayer):-1,graph=selectedLayer?animatorLayerGraph(selectedLayer):controller,layerTitle=animatorLayerName(controller,layerIndex);
  graph.machines??=[];
  const switchLayer=layer=>{selectedLayer=layer;viewScope=null;selectedTransition=null;selectedState=(layer?animatorLayerGraph(layer):controller).states[0]?.id;animatorTab='layers';renderAnimator();};
  const isCurrentGraph=()=>owner()===o&&o.animatorGraph===controller&&selectedLayer===(layerIndex<0?null:controller.layers[layerIndex])&&graph===(selectedLayer?animatorLayerGraph(selectedLayer):controller);
  body.append(el('p','animator-layer-note','Graphe actif · '+layerTitle));
  renderSetupWizard(body,o,controller);
  const view=animatorMachineView(graph,viewScope);viewScope=view.level;const scoped=viewScope!==null,scopeMachine=graph.machines.find(m=>m.id===viewScope);const toolbar=el('div','creative-toolbar animator-primary-toolbar');
  const navigate=scope=>{viewScope=scope;selectedTransition=null;const next=animatorMachineView(graph,scope);selectedState=(next.directStates[0]||graph.states.find(s=>scope&&machineAncestors(graph,s.id).includes(scope))||graph.states[0])?.id;renderAnimator();};
  if(graph.machines.length){const nav=el('div','creative-toolbar');nav.setAttribute('aria-label','Navigation des sous-machines Animator');button(nav,'Vue globale',()=>navigate(null),false);button(nav,layerTitle,()=>navigate(''),false);for(const m of view.chain)button(nav,m.name||m.id,()=>navigate(m.id),false);if(scopeMachine)button(nav,'↑ Machine parente',()=>navigate(scopeMachine.parentId||''),false);nav.append(el('span','',scoped?'Niveau : '+(scopeMachine?.name||layerTitle):'Tous les états'));body.append(nav);}
  check(toolbar,selectedLayer?'Machine de couche active':'Animator actif',graph.enabled!==false,v=>graph.enabled=v);
  field(toolbar,'État initial',scopeMachine?.entry??graph.entry,v=>{if(scopeMachine)scopeMachine.entry=v;else graph.entry=v;renderAnimator()},{
   choices:[...view.directStates.map(s=>({value:s.id,label:s.name})),...view.children.map(m=>({value:'@'+m.id,label:'▱ '+m.name})),...((scopeMachine?.entry??graph.entry)&&!view.directStates.some(s=>s.id===(scopeMachine?.entry??graph.entry))&&!view.children.some(m=>'@'+m.id===(scopeMachine?.entry??graph.entry))?[{value:scopeMachine?.entry??graph.entry,label:'Entrée existante (hors niveau)'}]:[])]});
  const realClips=[...new Set([...clipsFor(o),...(o.animationRig?.clips||[]).map(clip=>clip.name)])];
  const clipPicker=el('select','animator-add-clip');
  clipPicker.setAttribute('aria-label','Choisir un vrai clip GLB');
  for(const name of realClips){const option=el('option','',name);option.value=name;clipPicker.append(option)}
  const noneOption=el('option','','None (état vide)');noneOption.value='';clipPicker.append(noneOption);toolbar.append(clipPicker);
  button(toolbar,'Ajouter un état',()=>{
   if(graph.states.length>=32)return;
   const clip=clipPicker.value,name=clip||'New State',id='state-'+Date.now().toString(36);
   const duration=o.animationRig?.clips?.find(c=>c.name===name)?.duration||durationCache.get(o.model3dId||o.assetId)?.get(name)||1;
   graph.states.push({id,name,clip,...(!clip?{motionNone:true}:{}),...(scopeMachine?{machineId:scopeMachine.id}:{}),loop:true,speed:1,duration,x:60,y:60,events:[]});
   selectedState=id;save('Ajouter état Animator : '+name);renderAnimator()
  },state.playing);
  const advanced=el('details','animator-advanced-options');
  advanced.append(el('summary','','Options avancées · Avatar, aperçu et outils'));
  const extended=el('div','creative-toolbar');
  check(extended,'Prévisualisation éditeur dans la scène (hors Play)',o.animatorPreview,v=>{o.animatorPreview=v;if(!v)clearAnimatorPreview(o)});
  field(extended,'Animator · Speed (vitesse globale)',controller.speed??1,v=>{const value=Math.max(0,Math.min(10,v));if(value===1)delete controller.speed;else controller.speed=value},{min:0,max:10});
  field(extended,'Vitesse simulée · prévisualisation',controller.previewSpeed??4.2,v=>controller.previewSpeed=Math.max(0,Math.min(12,v)),{min:0,max:12});
  field(extended,'Vitesse locale X · prévisualisation',controller.previewX??0,v=>controller.previewX=Math.max(-12,Math.min(12,v)),{min:-12,max:12});
  field(extended,'Vitesse locale Y · prévisualisation',controller.previewY??0,v=>controller.previewY=Math.max(-12,Math.min(12,v)),{min:-12,max:12});
  button(extended,'Squelette · Poses, courbes et IK',()=>document.dispatchEvent(new Event('warlike:skeleton-open')),false);
  button(extended,'GLB → Contrôleur personnage',()=>applyModelAnimator(o),state.playing||!!selectedLayer);
  advanced.append(extended);
  if(!selectedLayer&&workspace.mode==='3d'&&canLinkInfantry(graph)){
   const link=button(toolbar,'Relier · Infanterie au fusil',async()=>{
    if(state.playing||!isCurrentGraph()||!canLinkInfantry(graph))return;
    if(!window.confirm('Relier les 10 états, ajouter visée, tir, rechargement et impact, puis appliquer le jeu Fusil à cet objet ? Les états seront réorganisés. Ctrl + Z pour annuler.'))return;
    const id=o.model3dId||o.assetId,revision=JSON.stringify(graph);
    link.disabled=true;link.textContent='Adaptation des clips…';
    try{
     const [model]=await Promise.all([getModelGeometry(id),loadAnimationLibrary(infantrySet.library)]);
     if(!link.isConnected||animator.hidden||state.playing||!isCurrentGraph()||id!==(o.model3dId||o.assetId)||revision!==JSON.stringify(graph))return;
     if(!model.rig?.skins?.length)throw Error('Squelette humanoïde absent.');
     const animationRig={...(o.animationRig||defaultAnimationRig()),enabled:true};
     const staged={animationSet:{...infantrySet},animationRig};
     const clips=skeletalClips(staged,model.rig);
     if(staged._animationSetWarning)throw Error('Le jeu Fusil ne peut pas être adapté à ce squelette.');
     const linked=linkInfantry(graph,clips);
     Object.assign(o,staged,{animatorGraph:linked});
     animatorTab='parameters';selectedTransition=null;
     save('Relier les animations d’infanterie');renderAnimator();
    }catch(error){window.alert('Animator · '+error.message)}
    finally{link.disabled=state.playing;link.textContent='Relier · Infanterie au fusil'}
   });
   link.className='animator-link-infantry';
   link.title='Marche, course et sprint selon la vitesse. Paramètres aim, crouch et déclencheurs d’action.';
  }
  if(!graph.transitions.length&&graph.states.length>1)toolbar.append(el('span','animator-no-links','Aucune transition'));
  body.append(toolbar);
  const mappingNote=el('p','creative-status');mappingNote.id='animatorModelMapping';mappingNote.textContent='Associe les clips réels du modèle à Repos, Marche, Course et actions. Les états absents seront signalés.';advanced.append(mappingNote);
  const layout=el('div','creative-layout animator-workbench'),board=el('div','animator-board'),world=el('div','animator-world'),details=el('aside','creative-details'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('animator-wires');world.append(svg);board.append(world);const sidebar=el('aside','animator-sidebar'),tabs=el('div','animator-sidebar-tabs'),library=el('div','animator-library-pane');sidebar.append(tabs);layout.append(sidebar,board,details);body.append(layout);
  // Same-model source clips only: no implicit retarget or cross-object transfer.
  const sourceRows=sourceAnimationLibrary({animations:profileClipCache.get(o.model3dId||o.assetId)||[]});
  const uniqueRows=sourceRows.filter(row=>sourceRows.filter(other=>other.name===row.name).length===1);
  const modelId=o.model3dId||o.assetId;
  if(workspace.mode==='3d'&&modelId){
   const section=el('details','animation-model-library'),picker=el('select','military-picker'),status=el('p','creative-status');
   section.open=true;section.append(el('summary','','Animations militaires'),picker,status);
   picker.setAttribute('aria-label','Animation militaire du Tactical Pack');picker.style.maxWidth='100%';
   status.setAttribute('role','status');
   for(const {name,label} of militaryClips){
    const option=el('option','',label);option.value=name;picker.append(option);
   }
   picker.value=militaryClips.find(c=>c.name===selectedState)?.name||militaryClips[0].name;
   const insert=button(section,'Ajouter cette animation',async()=>{
    if(!valid()||insert.disabled)return;
    const name=picker.value;
    insert.disabled=picker.disabled=true;
    try{
     const {rig}=await getModelGeometry(modelId);
     if(!valid()||!section.isConnected)return;
     const config=o.animationRig||defaultAnimationRig();
     const existing=config.clips.find(c=>c.name===name);
     if(existing||rig?.animations?.some(c=>c.name===name)||graph.states.some(s=>s.id===name||s.clip===name)){
      throw Error(name+' existe déjà. Choisis ce clip dans Motion.');
     }
     if(config.clips.length>=32||graph.states.length>=32)throw Error('Limite de 32 clips ou états atteinte.');
     const clip=makeMilitaryClip(rig,name);
     const next={...config,enabled:true,clips:[...config.clips,clip]};
     const positions=Array.from({length:42},(_,i)=>({x:24+(i%6)*222,y:24+Math.floor(i/6)*156}));
     const point=positions.find(p=>p.y>24&&graph.states.every(s=>Math.abs(p.x-s.x)>=198||Math.abs(p.y-s.y)>=105));
     if(!point)throw Error('Libère une place dans le graphe.');
     const item={id:name,name,clip:name,loop:clip.loop,speed:1,duration:clip.duration,...point,events:[],...(scopeMachine?{machineId:scopeMachine.id}:{})};
     const errors=[...inspectAnimationRig(next),...inspectAnimatorGraph({...graph,states:[...graph.states,item]},!selectedLayer)];
     if(errors.length)throw Error(errors.join(' · '));
     o.animationRig=next;graph.states.push(item);selectedState=name;selectedTransition=null;
     save('Ajouter animation militaire · '+name);renderAnimator();
    }catch(error){status.textContent=error.message}
    finally{insert.disabled=picker.disabled=state.playing}
   });
   insert.className='military-add';library.append(section);
  }
  const clipPanel=el('details','animation-model-library');clipPanel.append(el('summary','','Clips GLB · glisser vers Animator'));
  const search=el('input');search.type='search';search.placeholder='Rechercher un clip…';search.setAttribute('aria-label','Rechercher un clip Animator');
  const filter=el('select');filter.setAttribute('aria-label','Catégorie Animator');for(const category of animationCategories){const option=el('option','',category);option.value=category;filter.append(option);}
  const list=el('div','animation-model-clip-list'),feedback=el('p','creative-status');feedback.setAttribute('role','status');clipPanel.append(search,filter,list,feedback);library.append(clipPanel);
  const mime='application/x-warlike-animator-source-clip';
  const addClip=(row,x=60,y=60)=>{
   if(state.playing||!isCurrentGraph()||graph.states.length>=32||!uniqueRows.includes(row))return false;
   let id='state-'+Date.now().toString(36),i=2;while(graph.states.some(s=>s.id===id))id='state-'+Date.now().toString(36)+'-'+i++;
   const item={id,name:row.name,clip:row.name,loop:row.loop,speed:1,duration:row.duration,x,y,events:[],...(scopeMachine?{machineId:scopeMachine.id}:{})};
   graph.states.push(item);const errors=inspectAnimatorGraph(graph);if(errors.length){graph.states.pop();feedback.textContent=errors.join(' · ');return false;}
   selectedState=id;save('Ajouter clip GLB : '+row.name);renderAnimator();return true;
  };
  const drawClips=()=>{list.replaceChildren();for(const row of uniqueRows.filter(row=>(filter.value==='Tous'||row.category===filter.value)&&row.name.toLowerCase().includes(search.value.trim().toLowerCase()))){
   const card=el('div','animation-model-clip');card.append(el('strong','',row.name),el('small','',row.category+' · '+row.duration.toFixed(2)+' s'));
   card.draggable=!state.playing;card.ondragstart=e=>{if(state.playing||!e.dataTransfer){e.preventDefault();return;}e.dataTransfer.setData(mime,JSON.stringify({ownerId:o.id,modelId,key:row.key}));e.dataTransfer.effectAllowed='copy';};
   button(card,'Ajouter au graphe',()=>addClip(row),state.playing||graph.states.length>=32);list.append(card);
  }if(!list.children.length)list.append(el('p','','Aucun clip source unique correspondant.'));};
  search.oninput=filter.onchange=drawClips;drawClips();
  board.addEventListener('dragover',e=>{if(!state.playing&&Array.from(e.dataTransfer?.types||[]).includes(mime)){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
  board.addEventListener('drop',e=>{if(state.playing||!Array.from(e.dataTransfer?.types||[]).includes(mime))return;e.preventDefault();try{
   const token=JSON.parse(e.dataTransfer.getData(mime));if(token.ownerId!==o.id||token.modelId!==modelId)throw Error('Transfert entre objets non autorisé.');
   const row=uniqueRows.find(r=>r.key===token.key);if(!row)throw Error('Clip absent ou ambigu.');
   const rect=world.getBoundingClientRect(),scale=rect.width/world.offsetWidth||1;
   addClip(row,Math.max(0,Math.min(1100,(e.clientX-rect.left)/scale)),Math.max(0,Math.min(1000,(e.clientY-rect.top)/scale)));
  }catch(error){feedback.textContent=error.message;}});
  // Explicit transfer from catalog, imported assets or another scene model.
  const transfer=el('details','animation-model-library');transfer.append(el('summary','','Animations réutilisables · transfert humanoïde'));
  const sourceSelect=el('select'),clipSelect=el('select'),transferStatus=el('p','creative-status');
  sourceSelect.setAttribute('aria-label','Modèle source du clip Animator');clipSelect.setAttribute('aria-label','Clip à transférer');transferStatus.setAttribute('role','status');
  const sourceObjects=state.entities.filter(e=>e.id!==o.id&&(e.model3dId||e.assetId));
  const sources=new Map();for(const a of realModels3d)if(a.id!==modelId&&a.animationClips?.length)sources.set(a.id,{name:a.name,origin:'Bibliothèque'});
  for(const [id,a] of importedModels3d)if(id!==modelId)sources.set(id,{name:a.name,origin:'Import local'});
  for(const e of sourceObjects){const id=e.model3dId||e.assetId;if(id!==modelId&&!sources.has(id))sources.set(id,{name:e.name,origin:'Scène'});}
  const assetSearch=el('input');assetSearch.type='search';assetSearch.placeholder='Rechercher un modèle animé…';assetSearch.setAttribute('aria-label','Rechercher un asset animation');assetSearch.disabled=state.playing;
  const drawSources=()=>{const previous=sourceSelect.value;sourceSelect.replaceChildren();const empty=el('option','','Choisir un modèle source');empty.value='';sourceSelect.append(empty);
   for(const [id,a] of [...sources].sort((a,b)=>a[1].name.localeCompare(b[1].name))){if(id!==previous&&!(a.name+' '+a.origin).toLowerCase().includes(assetSearch.value.trim().toLowerCase()))continue;const option=el('option','',a.name+' · '+a.origin);option.value=id;sourceSelect.append(option);}
   sourceSelect.value=previous||'';
  };drawSources();assetSearch.oninput=drawSources;
  transfer.append(assetSearch,sourceSelect,clipSelect,transferStatus);library.append(transfer,advanced);
  let generation=0,sourceGeometry=null,busy=false,transferCompatible=false;
  const valid=()=>transfer.isConnected&&!animator.hidden&&!state.playing&&isCurrentGraph()&&(o.model3dId||o.assetId)===modelId;
  const applyTransfer=async(x=60,y=120)=>{
   if(!valid()||busy||!sourceGeometry||!clipSelect.value)return;
   const request=generation,sourceId=sourceSelect.value,source=sourceGeometry,clipName=clipSelect.value;
   busy=true;apply.disabled=true;
   try{
    const target=await getModelGeometry(modelId);
    if(!valid()||request!==generation)return;
    const original=source.rig.animations.filter(c=>c.name===clipName);
    if(original.length!==1||!target.rig?.skins?.length)throw Error('Clip ambigu ou cible sans skin.');
    const config=o.animationRig||defaultAnimationRig();
    if(config.clips.length>=32||graph.states.length>=32)throw Error('Limite de 32 clips ou états atteinte.');
    const name=uniqueAnimationName([...config.clips,...(target.rig.animations||[])],clipName+' · humanoïde');
    const sourceAvatar=createHumanoidAvatar(source.rig),targetAvatar=o.animationRig?.avatar||createHumanoidAvatar(target.rig);
    const humanoidErrors=[...inspectHumanoidAvatar(sourceAvatar,source.rig),...inspectHumanoidAvatar(targetAvatar,target.rig)];
    if(humanoidErrors.length)throw Error('Transfert refusé, squelettes incompatibles : '+humanoidErrors.slice(0,4).join(' · '));
    const clip=retargetHumanoidClip(source.rig,target.rig,original[0],sourceAvatar,targetAvatar,{name,fps:Math.min(30,Math.floor(511/original[0].duration))});
    clip.loop=sourceAnimationLibrary({animations:original})[0]?.loop??false;
    const next={...config,clips:[...config.clips,clip]};
    const errors=inspectAnimationRig(next);if(errors.length)throw Error(errors.join(' · '));
    let id='state-'+Date.now().toString(36),i=2;while(graph.states.some(s=>s.id===id))id='state-'+Date.now().toString(36)+'-'+i++;
    const item={id,name,clip:name,loop:clip.loop,speed:1,duration:clip.duration,x,y,events:[],...(scopeMachine?{machineId:scopeMachine.id}:{})};
    const graphErrors=inspectAnimatorGraph({...graph,states:[...graph.states,item]},!selectedLayer);if(graphErrors.length)throw Error(graphErrors.join(' · '));
    o.animationRig=next;graph.states.push(item);selectedState=id;save('Transférer animation humanoïde depuis '+sourceId);renderAnimator();
   }catch(error){transferStatus.textContent=error.message;}finally{busy=false;apply.disabled=!valid()||!clipSelect.value;}
  };
  const apply=button(transfer,'Transférer et ajouter au graphe',()=>applyTransfer(),true);
  sourceSelect.disabled=state.playing;clipSelect.disabled=true;
  sourceSelect.onchange=async()=>{const request=++generation,id=sourceSelect.value;sourceGeometry=null;transferCompatible=false;clipSelect.replaceChildren();clipSelect.disabled=apply.disabled=true;if(!id)return;
   try{const g=await getModelGeometry(id);if(!valid()||request!==generation)return;if(!g.rig)throw Error('Squelette source absent.');
    sourceGeometry=g;for(const row of sourceAnimationLibrary(g.rig)){if(g.rig.animations.filter(c=>c.name===row.name).length!==1)continue;const option=el('option','',row.name);option.value=row.name;clipSelect.append(option);}
    clipSelect.disabled=!clipSelect.value;apply.disabled=!clipSelect.value;
    const targetRig=rigCache.get(modelId),direct=targetRig?skeletonCompatibility(g.rig,targetRig):null;
    const humanoidErrors=targetRig?[...inspectHumanoidAvatar(createHumanoidAvatar(g.rig),g.rig),...inspectHumanoidAvatar(o.animationRig?.avatar||createHumanoidAvatar(targetRig),targetRig)]:['Squelette cible pas encore chargé.'];
    transferStatus.textContent=direct?.compatible?'✓ Squelettes directement compatibles ('+direct.animated+' os) : transfert simple, vérifie la pose avant utilisation.':humanoidErrors.length?'✗ Transfert refusé : squelettes incompatibles. '+humanoidErrors.slice(0,3).join(' · '):'✓ Squelettes humanoïdes compatibles : transfert par retargeting, vérifie la pose avant utilisation.';
    transferCompatible=!humanoidErrors.length||!!direct?.compatible;if(!transferCompatible){apply.disabled=true;dragClip.disabled=true;}
   }catch(error){if(request===generation)transferStatus.textContent=error.message;}
  };
  const transferMime='application/x-warlike-retarget-clip';
  const dragClip=el('button','','Glisser le clip transféré vers le graphe');dragClip.type='button';dragClip.draggable=true;dragClip.disabled=true;transfer.append(dragClip);
  const refreshDrag=()=>{dragClip.disabled=!valid()||busy||!sourceGeometry||!clipSelect.value||!transferCompatible;if(!transferCompatible)apply.disabled=true;};
  clipSelect.addEventListener('change',refreshDrag);sourceSelect.addEventListener('change',refreshDrag);
  const originalLoad=sourceSelect.onchange;sourceSelect.onchange=async()=>{dragClip.disabled=true;await originalLoad();refreshDrag();};
  dragClip.onclick=()=>applyTransfer();
  dragClip.ondragstart=e=>{if(dragClip.disabled||!valid()||!e.dataTransfer){e.preventDefault();return;}e.dataTransfer.setData(transferMime,JSON.stringify({target:o.id,modelId,sourceId:sourceSelect.value,clip:clipSelect.value,generation}));e.dataTransfer.effectAllowed='copy';};
  board.addEventListener('dragover',e=>{if(valid()&&Array.from(e.dataTransfer?.types||[]).includes(transferMime)){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
  board.addEventListener('drop',e=>{if(!valid()||!Array.from(e.dataTransfer?.types||[]).includes(transferMime))return;e.preventDefault();try{const token=JSON.parse(e.dataTransfer.getData(transferMime));
   if(token.target!==o.id||token.modelId!==modelId||token.generation!==generation||token.sourceId!==sourceSelect.value||token.clip!==clipSelect.value)throw Error('Sélection du transfert périmée.');
   const rect=world.getBoundingClientRect(),scale=rect.width/world.offsetWidth||1;
   void applyTransfer(Math.max(0,Math.min(1100,(e.clientX-rect.left)/scale)),Math.max(0,Math.min(1000,(e.clientY-rect.top)/scale)));
  }catch(error){transferStatus.textContent=error.message;}});
  board.addEventListener('dragover',e=>{if(!selectedLayer&&!state.playing&&workspace.mode==='3d'&&Array.from(e.dataTransfer?.types||[]).includes(nativeAnimationDragType)){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
  board.addEventListener('drop',async e=>{if(selectedLayer||state.playing||!Array.from(e.dataTransfer?.types||[]).includes(nativeAnimationDragType))return;e.preventDefault();const rect=world.getBoundingClientRect(),scale=rect.width/world.offsetWidth||1,id=e.dataTransfer.getData(nativeAnimationDragType);
   try{const result=await dropNativeAnimationOnObject(o,id,{addState:true,x:Math.max(0,Math.min(1100,(e.clientX-rect.left)/scale)),y:Math.max(0,Math.min(1000,(e.clientY-rect.top)/scale)),valid:()=>!animator.hidden&&isCurrentGraph()});if(result){if(scopeMachine){result.state.machineId=scopeMachine.id;save('Ranger clip dans sous-machine');}selectedState=result.state.id;renderAnimator();}}catch(error){window.alert(error.message);}
  });
  // Visual connections edit the existing executable graph, not a parallel UI model.
  let transitionSource=null;
  const connect=button(toolbar,'Connecter deux états',()=>{transitionSource=selectedState;connect.textContent='Choisir la destination';connect.setAttribute('aria-pressed','true')},state.playing||scoped&&!view.directStates.some(s=>s.id===selectedState));
  const cancelConnection=()=>{transitionSource=null;connect.textContent='Connecter deux états';connect.setAttribute('aria-pressed','false')};
  connect.setAttribute('aria-pressed','false');
  button(toolbar,'Annuler connexion',cancelConnection,false);
  const completeConnection=target=>{
   if(state.playing||transitionSource===null)return false;
   const from=transitionSource;cancelConnection();
   if(from===target||graph.transitions.length>=96)return true;
   const scope=from==='*'&&scopeMachine?scopeMachine.id:undefined;
   if(graph.transitions.some(t=>t.from===from&&t.to===target&&t.scopeMachineId===scope))return true;
   const transition={from,to:target,conditions:[{parameter:'action',operator:'==',value:target}],blend:.18,...(scope?{scopeMachineId:scope}:{})};
   graph.transitions.push(transition);
   if(inspectAnimatorGraph(graph).length){graph.transitions.pop();window.alert('Connexion invalide : vérifie le graphe.');return true}
   selectedTransition=null;selectedState=target.startsWith('@')?graph.states.find(s=>machineAncestors(graph,s.id).includes(target.slice(1)))?.id:target;save('Connecter états Animator');renderAnimator();return true;
  };
  const occupied=view.directStates.map(s=>({x:s.x||0,y:s.y||0}));
  const freeSpecial=()=>{for(let y=16;y<1400;y+=120)for(let x=16;x<1400;x+=220){if(!occupied.some(p=>Math.abs(p.x-x)<205&&Math.abs(p.y-y)<105)){const p={x,y};occupied.push(p);return p}}return {x:16,y:1400}};
  const reserve=(x,y)=>{
   if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||occupied.some(p=>Math.abs(p.x-x)<205&&Math.abs(p.y-y)<105))return null;
   const p={x,y};occupied.push(p);return p;
  };
  const initial=view.directStates.find(s=>s.id===(scopeMachine?.entry??graph.entry));
  const entryPoint=initial&&(reserve(initial.x-256,initial.y)||reserve(initial.x,initial.y-166)||reserve(initial.x,initial.y+166))||freeSpecial();
  const any=(view.directStates.some(s=>s.id==='rifle-Aim')&&reserve(536,24))||freeSpecial();const source=el('div','animator-any','Any State');source.setAttribute('aria-label',scopeMachine?'Any State · '+scopeMachine.name:'Tous les états');source.style.left=any.x+'px';source.style.top=any.y+'px';world.append(source);
  source.setAttribute('role','button');source.tabIndex=0;
  const selectAny=()=>{if(state.playing)return;transitionSource='*';connect.textContent='Choisir la destination';connect.setAttribute('aria-pressed','true')};
  source.onclick=selectAny;source.oncontextmenu=e=>{e.preventDefault();selectAny()};source.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectAny()}};
  const entryNode=el('div','animator-entry','Entry');entryNode.style.left=entryPoint.x+'px';entryNode.style.top=entryPoint.y+'px';world.append(entryNode);
  const exitPoints=new Map();for(const m of scoped?(scopeMachine?[scopeMachine]:[]):graph.machines){if(!graph.transitions.some(t=>t.exitMachineId===m.id))continue;const pos=freeSpecial();exitPoints.set(m.id,pos);const node=el('div','animator-entry animator-exit','Exit · '+m.name);node.style.left=pos.x+'px';node.style.top=pos.y+'px';node.setAttribute('aria-label','Exit de '+m.name);world.append(node);}
  const fit=()=>{const width=Math.max(350,...occupied.map(s=>s.x+220),...view.directStates.map(s=>(s.x||0)+220)),height=Math.max(240,...occupied.map(s=>s.y+120),...view.directStates.map(s=>(s.y||0)+120));world.style.width=width+'px';world.style.height=height+'px';svg.style.width=width+'px';svg.style.height=height+'px';world.style.zoom=String(Math.max(.32,Math.min(1,(board.clientWidth-18)/width,(board.clientHeight-18)/height)));board.scrollTo(0,0)};button(toolbar,'Cadrer le graphe',fit,false);button(toolbar,'100 %',()=>world.style.zoom='1',false);requestAnimationFrame(()=>{if(board.isConnected)fit()});
  const positions=new Map();if(scoped)for(const m of view.children)positions.set(m.id,freeSpecial());const parentPoint=scopeMachine?freeSpecial():null;if(parentPoint){const up=el('button','animator-entry','↑ Machine parente');up.type='button';up.style.left=parentPoint.x+'px';up.style.top=parentPoint.y+'px';up.onclick=()=>navigate(scopeMachine.parentId||'');world.append(up);}
  const machinePosition=id=>{if(scoped)return positions.get(id)||null;const states=graph.states.filter(s=>machineAncestors(graph,s.id).includes(id));return states.length?{x:Math.min(...states.map(s=>s.x||0))-15,y:Math.min(...states.map(s=>s.y||0))-30}:null};for(const machine of view.children){const pos=machinePosition(machine.id);if(!pos)continue;const label=el(scoped?'button':'div',scoped?'animator-node':'animator-machine-label','▱ '+machine.name);if(scoped)label.type='button';else{label.setAttribute('role','button');label.tabIndex=0;}label.style.left=pos.x+'px';label.style.top=pos.y+'px';label.setAttribute('aria-label','Ouvrir sous-machine '+machine.name);label.onclick=()=>{if(!completeConnection('@'+machine.id))navigate(machine.id);};label.onkeydown=e=>{if(!scoped&&(e.key==='Enter'||e.key===' ')){e.preventDefault();label.click();}};world.append(label);}
  const point=endpoint=>{const projected=view.project(endpoint);return projected==='$parent'?parentPoint:projected?.startsWith('@')?machinePosition(projected.slice(1)):view.directStates.find(s=>s.id===projected);};
  const wire=()=>{svg.replaceChildren();const defs=document.createElementNS(svg.namespaceURI,'defs');for(const [id,color] of [['animator-arrow','#b1becd'],['animator-entry-arrow','#e5b263']]){const marker=document.createElementNS(svg.namespaceURI,'marker');for(const [k,v] of Object.entries({id,viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'6',markerHeight:'6',orient:'auto'}))marker.setAttribute(k,v);const tip=document.createElementNS(svg.namespaceURI,'polygon');tip.setAttribute('points','0,0 10,5 0,10');tip.setAttribute('fill',color);marker.append(tip);defs.append(marker)}svg.append(defs);
   const entryTarget=point(scopeMachine?.entry??graph.entry);if(entryTarget){const line=document.createElementNS(svg.namespaceURI,'path');line.classList.add('animator-entry-wire');line.setAttribute('d',animatorWire(entryPoint,entryTarget,occupied));line.setAttribute('marker-end','url(#animator-entry-arrow)');svg.append(line)}
   for(const t of graph.transitions){const a=t.from==='*'?(t.scopeMachineId?(t.scopeMachineId===viewScope?any:point('@'+t.scopeMachineId)):any):point(t.from),b=point(t.to);if(!a||!b||(a===b&&t.from!==t.to)||a===parentPoint&&b===parentPoint)continue;const line=document.createElementNS(svg.namespaceURI,'path');const exit=t.exitMachineId&&exitPoints.get(t.exitMachineId);const segment=(from,to)=>animatorWire(from,to,occupied,Math.min(3,graph.transitions.slice(0,graph.transitions.indexOf(t)).filter(other=>other.from===t.from&&other.to===t.to).length));if(exit){const incoming=document.createElementNS(svg.namespaceURI,'path');incoming.setAttribute('d',segment(a,exit));incoming.setAttribute('marker-end','url(#animator-arrow)');incoming.setAttribute('aria-hidden','true');svg.append(incoming);}line.setAttribute('d',segment(exit||a,b));line.setAttribute('marker-end','url(#animator-arrow)');const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=(t.from==='*'?'Any State':a.name||t.from)+' → '+(b.name||t.to)+' · '+((t.conditions||[]).map(c=>c.parameter+(c.operator==='trigger'?'':(' '+c.operator+' '+c.value))).join(' et ')||(t.hasExitTime?'Temps de sortie':'Sans condition'));line.append(title);line.dataset.animatorTransition=String(graph.transitions.indexOf(t));line.setAttribute('role','button');line.setAttribute('aria-label','Transition '+(t.scopeMachineId?'Any State ('+t.scopeMachineId+')':t.from)+' vers '+t.to);line.setAttribute('tabindex','0');if(selectedTransition===t)line.classList.add('selected-transition');const choose=()=>{selectedTransition=t;selectedState=t.to.startsWith('@')?graph.states.find(s=>machineAncestors(graph,s.id).includes(t.to.slice(1)))?.id:t.to;renderAnimator()};line.onclick=choose;line.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};svg.append(line)}};
  for(const s of view.directStates){const node=el('button','animator-node'+(s.id===selectedState?' selected':'')+(s.id===(scopeMachine?.entry??graph.entry)?' entry-state':''));node.type='button';node.dataset.animatorState=s.id;node.style.left=(s.x||0)+'px';node.style.top=(s.y||0)+'px';node.append(el('strong','',s.name),el('small','',s.blend2d?.length?'Mélange 2D · '+(s.parameterX||'moveX')+' / '+(s.parameterY||'moveY'):s.blend?.length?'Mélange 1D · '+(s.parameter||'speed'):s.motionNone===true?'None':s.clip||'idle'));node.onclick=()=>{if(completeConnection(s.id))return;selectedTransition=null;selectedState=s.id;renderAnimator()};node.oncontextmenu=e=>{e.preventDefault();if(state.playing)return;world.querySelector('.animator-context-menu')?.remove();const menu=el('div','animator-context-menu');menu.style.left=(s.x||0)+20+'px';menu.style.top=(s.y||0)+35+'px';button(menu,'Make Transition',()=>{selectedState=s.id;selectedTransition=null;transitionSource=s.id;connect.textContent='Choisir la destination';connect.setAttribute('aria-pressed','true');menu.remove()});button(menu,'Set as Default State',()=>{if(scopeMachine)scopeMachine.entry=s.id;else graph.entry=s.id;selectedState=s.id;selectedTransition=null;save('État initial Animator');renderAnimator()});button(menu,'Cancel',()=>menu.remove(),false);world.append(menu)};node.onpointerdown=e=>{if(state.playing||transitionSource!==null||e.button!==0)return;const rect=world.getBoundingClientRect(),scale=rect.width/world.offsetWidth,start={x:e.clientX,y:e.clientY,left:s.x||0,top:s.y||0};node.setPointerCapture(e.pointerId);let moved=false;const move=event=>{const dx=(event.clientX-start.x)/scale,dy=(event.clientY-start.y)/scale;if(Math.hypot(dx,dy)>4)moved=true;s.x=Math.max(0,Math.min(1100,start.left+dx));s.y=Math.max(0,Math.min(1000,start.top+dy));node.style.left=s.x+'px';node.style.top=s.y+'px';wire()};const end=()=>{node.removeEventListener('pointermove',move);node.removeEventListener('pointerup',end);node.removeEventListener('pointercancel',end);if(moved)save('Déplacer état Animator')};node.addEventListener('pointermove',move);node.addEventListener('pointerup',end);node.addEventListener('pointercancel',end)};world.append(node)}wire();
  const selected=graph.states.find(s=>s.id===selectedState)||view.directStates[0]||graph.states[0];if(!selected)return;selectedState=selected.id;details.append(el('h3','',selected.name));if(scoped&&!view.directStates.includes(selected))details.append(el('p','animator-layer-note','État sélectionné dans un autre niveau du graphe.'));field(details,'Nom de l’état',selected.name,v=>{selected.name=v;renderAnimator()},{type:'text'});const choices=[...new Set(['idle','walk','run','jump','fall','attack','fly','death',...clipsFor(o),...graph.states.map(s=>s.clip).filter(Boolean),...(o.animationRig?.clips||[]).map(c=>c.name)])];field(details,'Motion',selected.clip,v=>{selected.clip=v;if(v){delete selected.motionNone}else{selected.motionNone=true;delete selected.blend;delete selected.blend2d;}const duration=o.animationRig?.clips?.find(c=>c.name===v)?.duration??durationCache.get(o.model3dId||o.assetId)?.get(v);if(duration>0)selected.duration=Math.max(.05,duration);renderAnimator()},{type:'text',choices:[{value:'',label:'None (pose de repos)'},...choices]});check(details,'Boucle',selected.loop!==false,v=>selected.loop=v);field(details,'Vitesse du clip',selected.speed??1,v=>selected.speed=Math.max(.05,Math.min(4,v)),{min:.05,max:4});
  // Unity Animation State: Speed · Parameter (Multiplier), Motion Time · Parameter, Cycle Offset (· Parameter).
  {const names=['',...new Set([...(controller.parameters||[]).map(p=>p.name),'speed','moveX','moveY','vertical','airTime'])].map(name=>({value:name,label:name||'— aucun —'}));
   const parameter=(label,key)=>field(details,label,selected[key]||'',v=>{if(v)selected[key]=v;else delete selected[key]},{type:'text',choices:names});
   parameter('Speed · Multiplier (paramètre)','speedParameter');
   parameter('Motion Time (paramètre 0 à 1)','timeParameter');
   field(details,'Cycle Offset · 0 à 1',selected.cycleOffset??0,v=>{const value=Math.max(0,Math.min(1,v));if(value)selected.cycleOffset=value;else delete selected.cycleOffset},{min:0,max:1});
   parameter('Cycle Offset (paramètre)','cycleOffsetParameter');
   // Unity Animation State: Mirror (· Parameter) and Foot IK. Nothing is stored while they are off.
   check(details,'Mirror · jouer l’animation inversée gauche ↔ droite',selected.mirror===true,v=>{if(v)selected.mirror=true;else delete selected.mirror});
   parameter('Mirror (paramètre · vrai ou non nul)','mirrorParameter');
   if(!selectedLayer)check(details,'Foot IK · poser les pieds sur le sol réel (personnage humanoïde 3D)',selected.footIK===true,v=>{if(v)selected.footIK=true;else delete selected.footIK});}
field(details,'Durée de l’état · s',selected.duration??1,v=>selected.duration=Math.max(.05,v));
  const playSelected=fade=>{if(!isCurrentGraph())return;if(state.playing){if(playAnimatorState(o,selected.id,selected.duration||1,{layer:layerIndex+1,fade}))notify()}else{o.animatorPreview=true;if(playAnimatorPreviewState(o,selected.id,selected.duration||1,{layer:layerIndex+1,fade}))notify()}};button(details,state.playing?'Jouer cet état dans Play':'Prévisualiser cet état (éditeur, hors Play)',()=>playSelected(selectedLayer?0:null),false);if(selectedLayer){button(details,'CrossFade · 0,25 s',()=>playSelected(.25),false);details.append(el('p','animator-layer-note','Commande limitée à cette couche. Pour les clips .anim, importe d’abord le clip sur le modèle puis sélectionne sa Motion ici.'));}
  renderBlendTree1d(details,selected,{el,field,check,button,save,render:renderAnimator,clipChoices:choices,previewOwner:o,previewMode:workspace.mode,previewValid:()=>isCurrentGraph()&&!state.playing});
  const transitions=el('details');transitions.open=true;transitions.append(el('summary','','Transitions vers cet état'));for(const [index,t] of graph.transitions.entries()){if(t.to!==selected.id&&!machineAncestors(graph,selected.id).some(id=>t.to==='@'+id)&&!(t.exitMachineId&&t.from===selected.id))continue;const card=el('div','creative-card');card.dataset.transitionIndex=String(index);if(t.exitMachineId)card.append(el('strong','','Exit · '+(graph.machines.find(m=>m.id===t.exitMachineId)?.name||t.exitMachineId)));field(card,'Destination',t.to,v=>{const old=t.to;t.to=v;if(inspectMachineExit(graph,t).length)t.to=old;renderAnimator()},{choices:t.exitMachineId?machineExitTargets(graph,t.exitMachineId):[...graph.states.map(s=>({value:s.id,label:s.name})),...graph.machines.map(m=>({value:'@'+m.id,label:'▱ '+m.name}))]});field(card,'Depuis',t.from,v=>{const old=t.from;t.from=v;if(inspectMachineExit(graph,t).length)t.from=old;if(t.from!=='*')delete t.scopeMachineId;renderAnimator()},{choices:t.exitMachineId?graph.states.filter(s=>machineAncestors(graph,s.id).includes(t.exitMachineId)).map(s=>({value:s.id,label:s.name})): [{value:'*',label:'Tous les états'},...graph.states.map(s=>({value:s.id,label:s.name})),...graph.machines.map(m=>({value:'@'+m.id,label:'▱ '+m.name}))]});if(t.from==='*')field(card,'Portée Any State',t.scopeMachineId||'',v=>{if(v)t.scopeMachineId=v;else delete t.scopeMachineId;renderAnimator()},{choices:[{value:'',label:'Tout le graphe (historique)'},...graph.machines.map(m=>({value:m.id,label:'Sous-machine · '+(m.name||m.id)}))]});field(card,'Source d’interruption',t.interruptionSource||'current',v=>t.interruptionSource=v,{choices:[{value:'none',label:'Aucune'},{value:'current',label:'État source'},{value:'next',label:'État cible'},{value:'currentThenNext',label:'Source puis cible'},{value:'nextThenCurrent',label:'Cible puis source'}]});check(card,'Interruption selon la priorité',t.orderedInterruption,v=>t.orderedInterruption=v);field(card,'Fondu',t.blend??.18,v=>t.blend=Math.max(0,Math.min(3,v)));check(card,'Durée du fondu en secondes',t.fixedDuration!==false,v=>t.fixedDuration=v);check(card,'Attendre le temps de sortie',t.hasExitTime===true,v=>{t.hasExitTime=v;t.exitTime??=1;renderAnimator()});if(t.hasExitTime)field(card,'Temps de sortie normalisé',t.exitTime??1,v=>t.exitTime=Math.max(0,Math.min(100,v)),{min:0,max:100});field(card,'Décalage du clip cible 0–1',t.offset??0,v=>t.offset=Math.max(0,Math.min(1,v)),{min:0,max:1});for(const c of t.conditions){field(card,'Paramètre',c.parameter,v=>c.parameter=v,{choices:[...new Set(['speed','moveX','moveY','vertical','grounded','flight','dead','casting','attacking','action',...controller.parameters.map(p=>p.name),...Object.keys(o.animatorParameters||{}),c.parameter])]});field(card,'Comparaison',c.operator||'==',v=>{c.operator=v;renderAnimator()},{choices:['==','!=','>','>=','<','<=','trigger']});if(c.operator!=='trigger')field(card,'Valeur',c.value,v=>c.value=v,{type:'text'});button(card,'Retirer cette condition',()=>{t.conditions.splice(t.conditions.indexOf(c),1);save('Retirer condition Animator');renderAnimator()})}button(card,'Ajouter une condition',()=>{if(t.conditions.length<12)t.conditions.push({parameter:'speed',operator:'>',value:0});save('Condition Animator');renderAnimator()});button(card,'Priorité ↑',()=>{if(index>0){graph.transitions.splice(index,1);graph.transitions.splice(index-1,0,t);save('Priorité Animator');renderAnimator()}});button(card,'Supprimer la transition',()=>{graph.transitions.splice(index,1);save('Transition Animator');renderAnimator()});transitions.append(card)}button(transitions,'Nouvelle transition',()=>{if(graph.transitions.length>=96)return;graph.transitions.unshift({from:'*',to:selected.id,conditions:[{parameter:'action',operator:'==',value:selected.id}],blend:.18});save('Transition Animator');renderAnimator()});details.append(transitions);
  const events=el('details');events.append(el('summary','','Événements synchronisés'));for(const [i,event] of (selected.events||[]).entries()){const row=el('div','creative-card');field(row,'Instant normalisé 0–1',event.time,v=>event.time=Math.max(0,Math.min(1,v)));field(row,'Type d’événement',event.type,v=>event.type=v,{choices:['fx','signal','sound']});field(row,'Effet / signal / son',event.value,v=>event.value=v,{type:'text'});button(row,'Retirer cet événement',()=>{selected.events.splice(i,1);save('Événement Animator');renderAnimator()});events.append(row)}button(events,'Ajouter événement',()=>{selected.events??=[];if(selected.events.length<32)selected.events.push({time:.25,type:'fx',value:'energy',color:o.superhero?.color||'#64e9ff'});save('Événement Animator');renderAnimator()});details.append(events);
  const layers=el('details');layers.append(el('summary','','Couches d’animation · 2D / 3D'));layers.append(el('small','','Os du modèle : '+(boneCache.get(o.model3dId||o.assetId)||[]).slice(0,60).join(', ')));for(const [i,l] of (controller.layers||[]).entries()){const row=el('div','creative-card'),own=animatorLayerGraph(l);const openLayer=button(row,animatorLayerName(controller,i)+(own?' · Machine':' · Clip'),()=>switchLayer(l),!own);openLayer.setAttribute('aria-pressed',String(l===selectedLayer));field(row,'Nom de la couche '+(i+1),animatorLayerName(controller,i),v=>{if(uniqueAnimatorLayerName(controller,v,i))l.name=v.trim();else window.alert('Nom de couche vide ou déjà utilisé.');renderAnimator()},{type:'text'});if(!own){field(row,'Clip de la couche',l.clip,v=>l.clip=v,{choices:[...new Set([l.clip,...choices])]});button(row,'Convertir en machine à états',()=>{l.stateMachine=createAnimatorLayerMachine(l,durationCache.get(o.model3dId||o.assetId)?.get(l.clip)||o.animationRig?.clips?.find(c=>c.name===l.clip)?.duration||1);const errors=inspectAnimatorGraph(controller);if(errors.length){delete l.stateMachine;window.alert(errors.join(' · '));return;}save('Convertir couche Animator');switchLayer(l);});}field(row,'Poids de la couche 0–1',l.weight,v=>l.weight=Math.max(0,Math.min(1,v)));check(row,'Couche active',l.enabled!==false,v=>l.enabled=v);if(workspace.mode==='2d'){check(row,'Superposition sprite 2D / iso',l.spriteComposite===true,v=>{if(v)l.spriteComposite=true;else delete l.spriteComposite});row.append(el('small','animator-layer-note','Clips transparents du même atlas, composés dans l’ordre des couches avec leur poids alpha. Les sockets suivent le sprite de base. Les masques osseux et le mode additif restent propres à la 3D.'));}field(row,'Mode de mélange',l.mode||'override',v=>l.mode=v,{choices:[{value:'override',label:'Remplacement'},{value:'additive',label:'Additif · relatif à une pose de référence'}]});field(row,'Vitesse de la couche',l.speed??1,v=>l.speed=Math.max(.05,Math.min(4,v)),{min:.05,max:4});if(!own){field(row,'Décalage normalisé de la couche',l.offset??0,v=>l.offset=Math.max(0,Math.min(1,v)),{min:0,max:1});check(row,'Boucle de la couche',l.loop!==false,v=>l.loop=v);}field(row,'Masque humanoïde',l.avatarMask||'',v=>{if(v)l.avatarMask=v;else delete l.avatarMask},{choices:[{value:'',label:'Os manuels / tous les os'},{value:'fullBody',label:'Corps entier'},{value:'upperBody',label:'Haut du corps'},{value:'lowerBody',label:'Bas du corps'},{value:'head',label:'Tête'},{value:'leftArm',label:'Bras gauche'},{value:'rightArm',label:'Bras droit'}].filter(choice=>!choice.value||humanoidMasks.includes(choice.value))});field(row,'Paramètre de poids',l.weightParameter||'',v=>{if(v)l.weightParameter=v;else delete l.weightParameter},{choices:[{value:'',label:'Poids fixe'},...(controller.parameters||[]).filter(p=>['float','int'].includes(p.type)).map(p=>({value:p.name,label:p.name}))]});check(row,own?'Synchroniser la pose sur la phase de base':'Synchroniser sur la phase de base',l.syncPhase===true,v=>{l.syncPhase=v;renderAnimator()});if(own&&l.syncPhase)row.append(el('small','animator-layer-note','La pose suit le cycle de Base Layer. La vitesse, les transitions, les événements et les commandes Play de cette machine gardent leur horloge indépendante.'));field(row,'Pose de référence additive',l.referenceClip||'',v=>{if(v)l.referenceClip=v;else delete l.referenceClip},{choices:[{value:'',label:'Pose de repos du squelette'},...choices]});field(row,'Instant de référence normalisé',l.referenceTime??0,v=>l.referenceTime=Math.max(0,Math.min(1,v)),{min:0,max:1});
   field(row,'Ressource masque partagée',l.maskId||'',v=>{if(v)l.maskId=v;else delete l.maskId;save('Choisir masque');renderAnimator()},{choices:[{value:'',label:'Masque propre à cette couche'},...(controller.masks||[]).map(m=>({value:m.id,label:m.name}))]});
   const maskSection=el('details');maskSection.append(el('summary','','Masque pondéré · os et exclusions'));const resource=(controller.masks||[]).find(m=>m.id===l.maskId),mask=resource?.mask||l.transformMask||defaultTransformMask();const writeMask=()=>{if(!resource)l.transformMask=mask};
   field(maskSection,'Poids des os non listés',mask.defaultWeight,v=>{writeMask();mask.defaultWeight=Math.max(0,Math.min(1,v))},{min:0,max:1});
   for(const [mi,entry] of mask.transforms.entries()){const item=el('div','creative-card');field(item,'Os du masque '+(mi+1),entry.bone,v=>entry.bone=v,{type:'text'});field(item,'Influence du masque '+(mi+1),entry.weight,v=>entry.weight=Math.max(0,Math.min(1,v)),{min:0,max:1});check(item,'Inclure les descendants '+(mi+1),entry.recursive!==false,v=>entry.recursive=v);button(item,'Retirer cet os du masque',()=>{writeMask();mask.transforms.splice(mi,1);save('Masque Animator');renderAnimator()});maskSection.append(item)}
   button(maskSection,'Ajouter un os au masque',()=>{if(mask.transforms.length>=128)return;writeMask();const bone=(boneCache.get(o.model3dId||o.assetId)||[]).find(b=>!mask.transforms.some(t=>t.bone===b))||'';mask.transforms.push({bone,weight:0,recursive:true});save('Masque Animator');renderAnimator()});
   if(resource){maskSection.append(el('small','','Cette ressource est partagée : ses modifications affectent toutes les couches qui la choisissent.'));field(maskSection,'Nom de la ressource masque',resource.name,v=>resource.name=v.slice(0,100),{type:'text'})}else button(maskSection,'Enregistrer comme masque réutilisable',()=>{controller.masks??=[];if(controller.masks.length>=16)return;const id='mask-'+Date.now().toString(36);controller.masks.push({id,name:'Masque '+(controller.masks.length+1),mask:structuredClone(mask)});l.maskId=id;save('Créer ressource masque');renderAnimator()});row.append(maskSection);
   field(row,'Os racines · séparés par virgules',(l.bones||[]).join(', '),v=>l.bones=v.split(',').map(s=>s.trim()).filter(Boolean).slice(0,32),{type:'text'});button(row,'Supprimer la couche',()=>{if(!window.confirm('Supprimer cette couche et sa machine ?'))return;controller.layers.splice(i,1);if(selectedLayer===l){selectedLayer=null;viewScope=null;selectedTransition=null;selectedState=controller.states[0]?.id;}save('Supprimer couche Animator');renderAnimator()});layers.append(row)}button(layers,'Ajouter une couche',()=>{if(controller.layers.length>=4)return;let n=1;while(!uniqueAnimatorLayerName(controller,'Layer '+n))n++;const layer={name:'Layer '+n,clip:'',weight:1,bones:[],enabled:true,stateMachine:createAnimatorLayerMachine()};controller.layers.push(layer);save('Ajouter machine de couche Animator');switchLayer(layer);},state.playing||controller.layers.length>=4);button(layers,'Ajouter une couche de clip',()=>{if(controller.layers.length>=4)return;let n=1;while(!uniqueAnimatorLayerName(controller,'Layer '+n))n++;controller.layers.push({name:'Layer '+n,clip:realClips[0]||'attack',weight:.5,bones:[],enabled:true});save('Ajouter couche de clip Animator');renderAnimator();},state.playing||controller.layers.length>=4);const layerPane=el('div','animator-layer-pane');const baseLayerButton=button(layerPane,'Base Layer',()=>switchLayer(null),false);baseLayerButton.setAttribute('aria-pressed',String(!selectedLayer));layerPane.append(el('p','animator-layer-note','Paramètres et masques partagés · jusqu’à quatre couches supplémentaires'),layers);layers.open=true;
  if(selected.id!==graph.entry&&!graph.machines.some(m=>m.entry===selected.id||m.entryTransitions?.some(t=>t.to===selected.id)))button(details,'Supprimer cet état',()=>{graph.states=graph.states.filter(s=>s!==selected);graph.transitions=graph.transitions.filter(t=>t.to!==selected.id&&t.from!==selected.id);selectedState=graph.entry;save('Supprimer état');renderAnimator()});
  renderAdvancedAnimator(details,graph,selected,{el,field,check,button,save,render:renderAnimator,clipChoices:choices,parameters:controller.parameters,previewOwner:o,previewMode:workspace.mode,previewValid:()=>isCurrentGraph()&&!state.playing});
  const parameters=el('details','animator-parameters');parameters.open=true;parameters.append(el('summary','','Paramètres Animator'));
  if(graph.transitions.some(t=>t.conditions?.some(c=>c.parameter==='speed'))){
   const speed=el('div','creative-card animator-live-speed','speed · vitesse automatique');
   speed.title='Vitesse mesurée sur le déplacement de l’objet en m/s';parameters.append(speed);
  }
  for(const parameter of controller.parameters){const row=el('div','creative-card'),value=(state.playing?o.animatorParameters?.[parameter.name]:o._animatorPreviewParameters?.[parameter.name]??o.animatorParameters?.[parameter.name])??parameter.default;row.append(el('strong','',parameter.name+' · '+parameter.type));if(parameter.type==='trigger')button(row,'Déclencher '+parameter.name+(state.playing?' (Play)':' (prévisualisation)'),()=>{if(state.playing)setAnimatorTrigger(o,parameter.name);else{o.animatorPreview=true;setAnimatorPreviewParameter(o,parameter.name,true)}notify()},false);else field(row,'Valeur '+parameter.name+(state.playing?' · Play':' · prévisualisation'),value,v=>{const parsed=['bool'].includes(parameter.type)?v==='true':v;if(state.playing)setAnimatorParameter(o,parameter.name,parsed);else{o.animatorPreview=true;setAnimatorPreviewParameter(o,parameter.name,parsed)}},{type:['float','int'].includes(parameter.type)?'number':'text',choices:parameter.type==='bool'?['false','true']:undefined,step:parameter.type==='int'?1:'any',live:true});button(row,'Retirer le paramètre',()=>{controller.parameters=controller.parameters.filter(p=>p!==parameter);delete o.animatorParameters?.[parameter.name];save('Retirer paramètre Animator');renderAnimator()});parameters.append(row)}
  const entry=el('div','creative-card'),name=el('input'),type=el('select');name.placeholder='Nouveau paramètre';name.setAttribute('aria-label','Nom du nouveau paramètre Animator');name.maxLength=40;name.disabled=state.playing;for(const item of ['float','int','bool','trigger','string']){const option=el('option','',item);option.value=item;type.append(option)}type.setAttribute('aria-label','Type du nouveau paramètre Animator');type.disabled=state.playing;entry.append(name,type);button(entry,'Ajouter le paramètre',()=>{const key=name.value.trim();if(controller.parameters.length>=32||controller.parameters.some(p=>p.name===key)||!/^[-a-zA-Z0-9_]{1,40}$/.test(key)||['__proto__','constructor','prototype','speed','moveX','moveY','vertical','grounded','flight','dead','casting','attacking','action'].includes(key))return;const value=['bool','trigger'].includes(type.value)?false:type.value==='string'?'':0;controller.parameters.push({name:key,type:type.value,default:value});setAnimatorParameter(o,key,value);save('Ajouter paramètre Animator');renderAnimator()});parameters.append(entry);animatorDebugger=createAnimatorDebuggerPanel({el,button});const panes={parameters,layers:layerPane,clips:library,debug:animatorDebugger.element};const switchTab=key=>{animatorTab=key;for(const [k,pane] of Object.entries(panes))pane.hidden=k!==key;for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.tab===key))};for(const [key,label] of [['layers','Layers'],['parameters','Parameters'],['clips','Clips'],['debug','Debug']]){const tab=button(tabs,label,()=>switchTab(key),false);tab.dataset.tab=key;}sidebar.append(parameters,layerPane,library,animatorDebugger.element);switchTab(animatorTab);
  if(selectedTransition&&graph.transitions.includes(selectedTransition)){const card=transitions.querySelector('[data-transition-index="'+graph.transitions.indexOf(selectedTransition)+'"]');if(card){details.replaceChildren(el('h3','','Transition'),el('p','',selectedTransition.from+' → '+selectedTransition.to),card);const back=button(details,'Retour à l’état',()=>{selectedTransition=null;renderAnimator()},false);}}
  const status=el('p','creative-status');status.id='animatorLiveStatus';status.textContent=inspectAnimatorGraph(controller).join(' · ')||'Graphe valide · transitions évaluées dans l’ordre affiché.';body.append(status);
 }
 function curve(host,cfg,key,label,maximum){
  const group=el('div','fx-curve-group');group.append(el('strong','',label),el('small','','Clique pour ajouter un point · glisse pour ajuster · clic droit pour supprimer'));const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('fx-curve');svg.setAttribute('viewBox','0 0 300 100');svg.setAttribute('aria-label',label);group.append(svg);host.append(group);cfg[key]??=[{time:0,value:1},{time:1,value:0}];
  const draw=()=>{svg.replaceChildren();const path=document.createElementNS(svg.namespaceURI,'polyline');path.setAttribute('points',cfg[key].map(p=>(8+p.time*284)+','+(92-p.value/maximum*84)).join(' '));svg.append(path);for(const [i,p] of cfg[key].entries()){const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',String(8+p.time*284));dot.setAttribute('cy',String(92-p.value/maximum*84));dot.setAttribute('r','5');dot.dataset.curveIndex=i;svg.append(dot)}};draw();
  const position=e=>{const r=svg.getBoundingClientRect();return {time:Math.max(0,Math.min(1,((e.clientX-r.left)/r.width*300-8)/284)),value:Math.max(0,Math.min(maximum,(92-(e.clientY-r.top)/r.height*100)/84*maximum))}};
  svg.onpointerdown=e=>{if(state.playing||e.button!==0)return;e.preventDefault();const at=position(e),index=e.target.dataset.curveIndex==null?null:Number(e.target.dataset.curveIndex);let point=index==null?null:cfg[key][index];if(!point){if(cfg[key].length>=8)return;point={...at};cfg[key].push(point)}svg.setPointerCapture(e.pointerId);const move=event=>{Object.assign(point,position(event));cfg[key].sort((a,b)=>a.time-b.time);draw()};const end=()=>{svg.removeEventListener('pointermove',move);svg.removeEventListener('pointerup',end);svg.removeEventListener('pointercancel',end);save(label)};move(e);svg.addEventListener('pointermove',move);svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end)};
  svg.oncontextmenu=e=>{e.preventDefault();if(state.playing||cfg[key].length<=2)return;const i=e.target.dataset.curveIndex;if(i!=null){cfg[key].splice(Number(i),1);draw();save(label)}};
 }
 function renderFx(){
  const {body,o}=heading(fx);if(!o)return;if(!o.fxEmitter){button(body,'Ajouter un émetteur FX',()=>{o.fxEmitter=defaultFxEmitter();save('Ajouter FX');renderFx()});return}const cfg=o.fxEmitter;
  const presets=el('div','creative-toolbar');for(const [kind,preset] of Object.entries(fxPresets))button(presets,({energy:'Énergie',fire:'Feu',electric:'Éclair',smoke:'Fumée',heal:'Soin',portal:'Portail'})[kind],()=>{Object.assign(cfg,defaultFxEmitter(),preset,{kind,preview:true});save('Preset FX '+kind);renderFx()});body.append(presets);
  const layout=el('div','creative-layout fx-layout'),settings=el('div','creative-details'),curves=el('div','creative-curves');layout.append(settings,curves);body.append(layout);check(settings,'Émetteur actif',cfg.enabled!==false,v=>cfg.enabled=v);check(settings,'Aperçu FX dans la scène',cfg.preview,v=>cfg.preview=v);field(settings,'Type de particules',cfg.kind,v=>cfg.kind=v,{choices:Object.keys(fxPresets)});
  field(settings,'Couleur de départ',cfg.color,v=>cfg.color=v,{type:'color'});field(settings,'Couleur de fin',cfg.endColor||cfg.color,v=>cfg.endColor=v,{type:'color'});
  for(const [key,label,min,max] of [['rate','Particules / seconde',0,120],['scale','Échelle',.1,12],['lifetime','Durée de vie · s',.06,8],['speed','Vitesse · px/s',0,2000],['gravity','Gravité',-1000,1000],['drag','Résistance à l’air',0,10],['direction','Direction · degrés',-360,360],['spread','Ouverture · degrés',0,360]])field(settings,label,cfg[key]??0,v=>cfg[key]=Math.max(min,Math.min(max,v)),{min,max});
  field(settings,'Forme d’émission',cfg.shape||'burst',v=>cfg.shape=v,{choices:[{value:'burst',label:'Éclatement radial'},{value:'cone',label:'Cône directionnel'}]});check(settings,'Traînées lumineuses',cfg.trail,v=>cfg.trail=v);check(settings,'Arrêter au contact des colliders',cfg.collision,v=>cfg.collision=v);
  button(settings,'Tester une explosion',()=>emitFx(cfg.kind,fxCenter(o,workspace.mode),{...cfg,count:40,mode:workspace.mode,ownerId:o.id}),false);
  curve(curves,cfg,'sizeCurve','Taille au cours de la vie',2);curve(curves,cfg,'alphaCurve','Opacité au cours de la vie',1);
 }
 const open=(kind,id)=>{ownerId=id??active()?.id??null;panels[kind].hidden=false;if(kind==='animator')renderAnimator();else renderFx()};
 document.addEventListener('warlike:animator-open',e=>open('animator',e.detail?.id));document.addEventListener('warlike:fx-open',e=>open('fx',e.detail?.id));
 document.addEventListener('warlike:change',()=>{if(active()?.id!==ownerId||state.playing!==lastPlaying){lastPlaying=state.playing;ownerId=active()?.id??null;if(!animator.hidden)renderAnimator();if(!fx.hidden)renderFx()}});
 const menu=[...document.querySelectorAll('#studioMenus>details')].find(d=>d.querySelector('summary')?.textContent.includes('Animation'))?.querySelector('.studio-dropdown')||[...document.querySelectorAll('#studioMenus>details')].find(d=>d.querySelector('summary')?.textContent.trim()==='Window')?.querySelector('.studio-dropdown');
 if(menu)for(const [kind,label,id] of [['animator','Animator · Graphe et mélanges','openAnimatorGraph'],['fx','FX Studio · Courbes et traînées','openFxStudio']]){const b=button(menu,label,()=>{b.closest('details').open=false;open(kind)},false);b.id=id}
 let last=0;const frame=now=>{requestAnimationFrame(frame);if(now-last<150)return;last=now;const o=owner(),rootFrame=state.playing?o?._animatorFrame:o?._animatorPreviewFrame,index=o?.animatorGraph?.layers?.indexOf(selectedLayer)??-1,current=selectedLayer?(index>=0?rootFrame?.layers?.[index]?.frame:null):rootFrame;if(!animator.hidden){animatorDebugger?.update(o,state.playing);const speed=animator.querySelector('.animator-live-speed');if(speed)speed.textContent='speed · '+(Number.isFinite(current?.parameters?.speed)?current.parameters.speed.toFixed(2)+' m/s':'automatique');for(const node of animator.querySelectorAll('[data-animator-state]')){const active=node.dataset.animatorState===current?.stateId;node.classList.toggle('playing-state',active&&state.playing);node.classList.toggle('preview-state',active&&!state.playing);node.setAttribute('aria-current',active?(state.playing?'État actif en Play':'État en prévisualisation éditeur'):'false')}const status=animator.querySelector('#animatorLiveStatus');const problems=o?.animatorGraph?inspectAnimatorGraph(o.animatorGraph):[];const modeLabel=state.playing?'▶ Play · état actif : ':o?.animatorPreview?'👁 Prévisualisation éditeur (hors Play) · état : ':'⏸ Arrêté · ';if(status)status.textContent=problems.join(' · ')||(!current?modeLabel+'graphe valide, aucun état en lecture.':modeLabel+current.name+' · '+Math.round((current.normalizedTime||0)*100)+' % · vitesse '+current.parameters.speed.toFixed(2)+' m/s · '+current.samples.map(s=>s.clip+' '+Math.round(s.weight*100)+' %').join(' / '))}const status=fx.querySelector('#fxLiveStatus');if(status)status.textContent=fxRuntime.particles.length+' particules · qualité '+fxRuntime.quality};requestAnimationFrame(frame);
}
