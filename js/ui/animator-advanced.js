import {state} from '../core/state.js';
import {animatorBlendSamples} from '../core/animator-graph.js';
import {createBlendMotionPreview} from './animator-blend-motion-preview.js';
import {inspectMachines,machineEntryTargets,machineAncestors,machineExitTargets} from '../core/animator-advanced.js';

// The preview uses the same sampling function as the runtime. No Animator tick,
// entity parameters, play state or persisted controller data is changed by a probe.
const numericParameter=name=>typeof name==='string'&&/^[-a-zA-Z0-9_]{1,40}$/.test(name)&&!['__proto__','constructor','prototype'].includes(name);
const roundBlend=value=>Math.round(value*1000)/1000;
const blendPoints=(selected,dimension)=>dimension===1?selected.blend:selected.blend2d;
function blendPointAvailable(points,index,dimension,x,y){
 return Number.isFinite(x)&&(dimension===1||Number.isFinite(y))&&!points.some((p,i)=>i!==index&&(dimension===1?p.threshold===x:p.x===x&&p.y===y));
}
function renderBlendPlot(host,selected,dimension,{el,save,render,previewOwner,previewMode,previewValid}){
 const points=blendPoints(selected,dimension);
 if(!points?.length)return;
 const xs=points.map(p=>dimension===1?p.threshold:p.x),ys=dimension===1?[0]:points.map(p=>p.y);
 if([...xs,...ys].some(v=>!Number.isFinite(v)))return;
 const limits=values=>{const lo=Math.min(...values),hi=Math.max(...values),pad=Math.max(.1,(hi-lo)*.15);return lo===hi?[lo-1,hi+1]:[lo-pad,hi+pad]};
 const [left,right]=limits(xs),[bottom,top]=limits(ys);
 if(![left,right,bottom,top,right-left,top-bottom].every(Number.isFinite))return;
 const height=dimension===1?96:240,plot=el('div','creative-card'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.classList.add('skeletal-curve');svg.setAttribute('viewBox','0 0 240 '+height);svg.setAttribute('aria-label',dimension===1?'Positions du Blend Tree 1D':'Positions du Blend Tree 2D');svg.style.touchAction='none';svg.style.width='100%';
 const shape=(tag,attrs)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n};
 const px=x=>20+(x-left)/(right-left)*200,py=y=>dimension===1?height/2:20+(top-y)/(top-bottom)*(height-40);
 const position=e=>{const matrix=svg.getScreenCTM();if(!matrix)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());return {x:roundBlend(left+Math.max(0,Math.min(1,(p.x-20)/200))*(right-left)),y:dimension===1?0:roundBlend(top-Math.max(0,Math.min(1,(p.y-20)/(height-40)))*(top-bottom))}};
 if(dimension===1)shape('line',{x1:20,y1:height/2,x2:220,y2:height/2,stroke:'currentColor','stroke-opacity':.6});
 else{shape('rect',{x:20,y:20,width:200,height:height-40,fill:'none',stroke:'currentColor','stroke-opacity':.4});if(left<=0&&right>=0)shape('line',{x1:px(0),x2:px(0),y1:20,y2:height-20,stroke:'currentColor','stroke-opacity':.35});if(bottom<=0&&top>=0)shape('line',{x1:20,x2:220,y1:py(0),y2:py(0),stroke:'currentColor','stroke-opacity':.35});}
 const status=el('p','animator-layer-note'),weights=el('div','animator-layer-note'),probe=shape('circle',{r:5,fill:'none',stroke:'#e5b263','stroke-width':2,'pointer-events':'none'});
 const motion=previewOwner?createBlendMotionPreview({owner:previewOwner,mode:previewMode,valid:previewValid}):null;
 const probeAt=(x,y)=>{probe.setAttribute('cx',String(px(x)));probe.setAttribute('cy',String(py(y)));status.textContent='Aperçu local · '+(dimension===1?x:x+' / '+y);const previewState=dimension===1?{...selected,blend2d:undefined}:{...selected,blend:undefined};const parameters=dimension===1?{[selected.parameter||'speed']:x}:{[selected.parameterX||'moveX']:x,[selected.parameterY||'moveY']:y};const samples=animatorBlendSamples(previewState,parameters);motion?.setProbe(previewState,parameters);weights.replaceChildren(...samples.map(s=>el('div','',s.clip+' · '+Math.round(s.weight*100)+' %')));};
 probeAt(xs[0],ys[0]);let probing=null;svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=position(e);if(p){probeAt(p.x,p.y);probing=e.pointerId;svg.setPointerCapture(e.pointerId);}});svg.addEventListener('pointermove',e=>{if(probing!==e.pointerId)return;const p=position(e);if(p)probeAt(p.x,p.y);});svg.addEventListener('lostpointercapture',()=>{probing=null;});
 points.forEach((point,index)=>{
  const x=dimension===1?point.threshold:point.x,y=dimension===1?0:point.y;
  const marker=shape('circle',{cx:px(x),cy:py(y),r:6,fill:'#64b5f6',stroke:'currentColor','stroke-width':1});
  const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=point.clip+' ('+x+(dimension===1?'':', '+y)+')';marker.append(title);
  marker.style.cursor=state.playing?'default':'grab';marker.setAttribute('data-blend-point',String(index));
  marker.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;e.stopPropagation();probeAt(x,y);
   if(state.playing)return;
   marker.setPointerCapture(e.pointerId);let candidate={x,y},moved=false;
   const move=event=>{const p=position(event);if(!p)return;candidate=p;moved=true;marker.setAttribute('cx',String(px(p.x)));marker.setAttribute('cy',String(py(p.y)));};
   const end=event=>{marker.removeEventListener('pointermove',move);marker.removeEventListener('pointerup',end);marker.removeEventListener('pointercancel',end);if(event.type==='pointerup'&&moved&&!state.playing&&blendPoints(selected,dimension)===points&&points[index]===point&&blendPointAvailable(points,index,dimension,candidate.x,candidate.y)){if(dimension===1)point.threshold=candidate.x;else{point.x=candidate.x;point.y=candidate.y;}save('Déplacer point Blend Tree');render();}else{marker.setAttribute('cx',String(px(x)));marker.setAttribute('cy',String(py(y)));}};
   marker.addEventListener('pointermove',move);marker.addEventListener('pointerup',end);marker.addEventListener('pointercancel',end);
  });
 });
 plot.append(svg,status,weights,el('small','animator-layer-note','Cliquer pour sonder les poids. Déplacer un point pour modifier ses coordonnées hors Play. Les champs numériques permettent aussi une édition au clavier.'));if(motion)plot.append(motion.element);host.append(plot);
}
export function renderBlendTree1d(host,selected,options){
 const {el,field,check,button,save,render,clipChoices=[]}=options;
 const panel=el('details');panel.open=!!selected.blend?.length;panel.append(el('summary','','Blend Tree 1D'));
 check(panel,'Mélange de locomotion 1D',!!selected.blend?.length,v=>{if(v){if(selected.motionNone){delete selected.motionNone;selected.clip='idle';}delete selected.blend2d;selected.blend=[{clip:'idle',threshold:0},{clip:'walk',threshold:4.2},{clip:'run',threshold:7}];selected.parameter='speed';}else delete selected.blend;render()});
 if(selected.blend?.length){
  field(panel,'Paramètre 1D',selected.parameter||'speed',v=>{if(numericParameter(v))selected.parameter=v;render()},{type:'text'});
  renderBlendPlot(panel,selected,1,options);
  const choices=[...new Set([...clipChoices,...selected.blend.map(p=>p.clip)])];
  for(const [i,item] of selected.blend.entries()){
   const row=el('div','creative-card');
   field(row,'Clip de mélange '+(i+1),item.clip,v=>{if(v)item.clip=v;render()},{type:'text',choices});
   field(row,'Seuil 1D '+(i+1),item.threshold,v=>{if(blendPointAvailable(selected.blend,i,1,v,0))item.threshold=v;render()});
   if(selected.blend.length>1)button(row,'Retirer le point 1D '+(i+1),()=>{selected.blend.splice(i,1);save('Retirer point 1D');render()});panel.append(row);
  }
  if(selected.blend.length<16)button(panel,'Ajouter un point 1D',()=>{let threshold=0;while(selected.blend.some(p=>p.threshold===threshold))threshold++;selected.blend.push({clip:selected.clip||choices[0]||'idle',threshold});save('Ajouter point 1D');render()});
 }
 host.append(panel);
}

function renderMachineEntries(host,graph,machine,{el,field,button,save,render,parameters:sharedParameters}){
 const panel=el('details');panel.open=!!machine.entryTransitions?.length;panel.append(el('summary','','Entry · transitions conditionnelles'));
 panel.append(el('p','animator-layer-note','Premier résultat vrai, sinon entrée par défaut. Les paramètres Trigger ne sont pas utilisés par Entry.'));
 const targets=machineEntryTargets(graph,machine.id),parameters=(sharedParameters||graph.parameters||[]).filter(p=>p.type!=='trigger');
 const choices=parameters.map(p=>({value:p.name,label:p.name+' · '+p.type}));
 const parameterOf=name=>parameters.find(p=>p.name===name);
 const conditionFor=p=>({parameter:p.name,operator:'==',value:p.default});
 const rules=machine.entryTransitions||[];
 for(const [index,rule] of rules.entries()){
  const row=el('div','creative-card');row.append(el('strong','','Entry '+(index+1)));
  field(row,'Destination Entry '+(index+1),rule.to,v=>rule.to=v,{choices:targets});
  for(const [ci,c] of rule.conditions.entries()){
   const p=parameterOf(c.parameter),label='Entry '+(index+1)+' · condition '+(ci+1);
   field(row,label+' · paramètre',c.parameter,v=>{const next=parameterOf(v);if(next)Object.assign(c,conditionFor(next));render()},{choices:choices.some(x=>x.value===c.parameter)?choices:[...choices,{value:c.parameter,label:c.parameter}]});
   const kind=p?.type||(typeof c.value==='number'?'float':typeof c.value==='boolean'?'bool':'string');
   const ops=['float','int'].includes(kind)?['==','!=','>','>=','<','<=']:['==','!='];
   field(row,label+' · comparaison',c.operator||'==',v=>c.operator=v,{choices:[...new Set([...ops,c.operator||'=='])]});
   field(row,label+' · valeur',String(c.value),v=>c.value=kind==='bool'?v==='true':['float','int'].includes(kind)?(kind==='int'?Math.trunc(Number(v)):Number(v)):v,{type:['float','int'].includes(kind)?'number':'text',step:kind==='int'?1:'any',choices:kind==='bool'?['false','true']:undefined});
   if(rule.conditions.length>1)button(row,'Retirer condition '+(ci+1),()=>{rule.conditions.splice(ci,1);save('Retirer condition Entry');render()});
  }
  if(parameters.length&&rule.conditions.length<12)button(row,'Ajouter condition Entry',()=>{rule.conditions.push(conditionFor(parameters[0]));save('Ajouter condition Entry');render()});
  if(index>0)button(row,'Monter Entry '+(index+1),()=>{[rules[index-1],rules[index]]=[rules[index],rules[index-1]];save('Priorité Entry');render()});
  if(index+1<rules.length)button(row,'Descendre Entry '+(index+1),()=>{[rules[index+1],rules[index]]=[rules[index],rules[index+1]];save('Priorité Entry');render()});
  button(row,'Retirer Entry '+(index+1),()=>{rules.splice(index,1);if(!rules.length)delete machine.entryTransitions;save('Retirer Entry');render()});panel.append(row);
 }
 if(parameters.length&&targets.length&&rules.length<32)button(panel,'Ajouter une transition Entry',()=>{machine.entryTransitions??=[];machine.entryTransitions.push({to:targets.find(t=>t.value!==machine.entry)?.value||targets[0].value,conditions:[conditionFor(parameters[0])]});save('Ajouter Entry');render()});
 else if(!parameters.length)panel.append(el('p','animator-layer-note','Crée un paramètre Float, Int, Bool ou String pour ajouter une condition.'));
 host.append(panel);
}
export function renderAdvancedAnimator(host,graph,selected,{el,field,check,button,save,render,clipChoices=[],parameters=graph.parameters||[],previewOwner,previewMode,previewValid}){
 const groups=el('details');groups.open=false;groups.append(el('summary','','Sous-machines d’états'));graph.machines??=[];
 field(groups,'Sous-machine de cet état',selected.machineId||'',v=>{const old=selected.machineId;if(v)selected.machineId=v;else delete selected.machineId;if(inspectMachines(graph).length){selected.machineId=old;render();return}save('Groupe de l’état');render()},{choices:[{value:'',label:'Racine du graphe'},...graph.machines.map(m=>({value:m.id,label:m.name||m.id}))]});
 for(const machine of graph.machines){const card=el('div','creative-card');field(card,'Nom de la sous-machine '+machine.id,machine.name,v=>{machine.name=v;save('Nom de sous-machine')},{type:'text'});field(card,'Parent de '+machine.id,machine.parentId||'',v=>{const old=machine.parentId;machine.parentId=v||null;if(inspectMachines(graph).length)machine.parentId=old;save('Parent de sous-machine');render()},{choices:[{value:'',label:'Racine du graphe'},...graph.machines.filter(m=>m!==machine).map(m=>({value:m.id,label:m.name||m.id}))]});const children=[...graph.states.filter(s=>s.machineId===machine.id).map(s=>({value:s.id,label:s.name})),...graph.machines.filter(m=>m.parentId===machine.id).map(m=>({value:'@'+m.id,label:'▱ '+m.name}))];field(card,'Entrée de '+machine.id,machine.entry,v=>{const old=machine.entry;machine.entry=v;if(inspectMachines(graph).length)machine.entry=old;save('Entrée de sous-machine');render()},{choices:children});renderMachineEntries(card,graph,machine,{el,field,button,save,render,parameters});const exitTargets=machineExitTargets(graph,machine.id);if(machineAncestors(graph,selected.id).includes(machine.id)&&exitTargets.length)button(card,'Créer transition vers Exit',()=>{if(graph.transitions.length>=96)return;graph.transitions.push({from:selected.id,to:exitTargets[0].value,exitMachineId:machine.id,conditions:[],hasExitTime:true,exitTime:1,blend:.18});save('Créer transition Exit');render()});if(machine.entryTransitions?.length||graph.machines.some(m=>m.entryTransitions?.some(t=>t.to==='@'+machine.id))||graph.transitions.some(t=>t.scopeMachineId===machine.id||t.exitMachineId!=null))card.append(el('p','animator-layer-note','Retire les transitions Entry, Any State liées et les routes Exit avant de dissoudre un groupe.'));else button(card,'Dissoudre '+machine.name,()=>{for(const s of graph.states)if(s.machineId===machine.id)s.machineId=machine.parentId||undefined;for(const m of graph.machines)if(m.parentId===machine.id)m.parentId=machine.parentId||null;for(const t of graph.transitions){if(t.to==='@'+machine.id)t.to=machine.entry;if(t.from==='@'+machine.id)t.from='*';}for(const m of graph.machines)if(m.entry==='@'+machine.id)m.entry=machine.entry;if(graph.entry==='@'+machine.id)graph.entry=machine.entry;graph.machines=graph.machines.filter(m=>m!==machine);save('Dissoudre sous-machine');render()});groups.append(card);}
 button(groups,'Grouper cet état dans une sous-machine',()=>{if(graph.machines.length>=16)return;const id='group-'+Date.now().toString(36),parentId=selected.machineId||null;for(const machine of graph.machines){if(machine.entry===selected.id)machine.entry='@'+id;for(const t of machine.entryTransitions||[])if(t.to===selected.id)t.to='@'+id;}if(!parentId&&graph.entry===selected.id)graph.entry='@'+id;for(const t of graph.transitions)if(t.exitMachineId&&t.to===selected.id)t.to='@'+id;selected.machineId=id;graph.machines.push({id,name:'Groupe '+graph.machines.length,parentId,entry:selected.id});save('Créer sous-machine');render()});host.append(groups);
 const blend=el('details');blend.open=!!selected.blend2d;blend.append(el('summary','','Blend Tree 2D'));check(blend,'Activer le mélange 2D',!!selected.blend2d,v=>{if(v){if(selected.motionNone){delete selected.motionNone;selected.clip='idle';}delete selected.blend;selected.blend2d=[{clip:'idle',x:0,y:0},{clip:'walk',x:-1,y:0},{clip:'walk',x:1,y:0},{clip:'run',x:0,y:1},{clip:'walk',x:0,y:-1}];selected.parameterX='moveX';selected.parameterY='moveY';}else delete selected.blend2d;save('Mélange 2D');render()});
 if(selected.blend2d){for(const [key,label] of [['parameterX','Paramètre horizontal 2D'],['parameterY','Paramètre vertical 2D']])field(blend,label,selected[key],v=>{if(numericParameter(v)&&v!==selected[key==='parameterX'?'parameterY':'parameterX'])selected[key]=v;render()},{type:'text'});const choices=[...new Set([...clipChoices,selected.clip,'idle','walk','run',...selected.blend2d.map(p=>p.clip)])];for(const [index,point] of selected.blend2d.entries()){const card=el('div','creative-card');field(card,'Clip 2D '+(index+1),point.clip,v=>{if(v)point.clip=v;render()},{type:'text',choices});field(card,'Coordonnée X 2D '+(index+1),point.x,v=>{if(blendPointAvailable(selected.blend2d,index,2,v,point.y))point.x=v;render()});field(card,'Coordonnée Y 2D '+(index+1),point.y,v=>{if(blendPointAvailable(selected.blend2d,index,2,point.x,v))point.y=v;render()});button(card,'Retirer le point 2D '+(index+1),()=>{if(selected.blend2d.length>1){selected.blend2d.splice(index,1);save('Retirer point 2D');render()}});blend.append(card);}button(blend,'Ajouter un point 2D',()=>{if(selected.blend2d.length>=16)return;let x=0;while(selected.blend2d.some(p=>p.x===x&&p.y===0))x++;selected.blend2d.push({clip:'walk',x,y:0});save('Ajouter point 2D');render()});
  renderBlendPlot(blend,selected,2,{el,save,render,previewOwner,previewMode,previewValid});
 }host.append(blend);
}


/** Editor-only, read-only view of the last evaluated frame. No Animator API calls
 * that advance time, no new scene state, and no references to mutable frame objects.
 */
const debugNumber=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
const debugWeight=value=>Math.max(0,Math.min(1,debugNumber(value)));
const debugSamples=(samples,factor=1)=>(Array.isArray(samples)?samples:[]).filter(s=>s&&debugWeight(s.weight)>0).map(s=>({clip:s.rest===true?'Pose de repos':String(s.clip||'—'),weight:debugWeight(s.weight)*factor}));
export function animatorDebugSnapshot(owner,playing=false){
 const graph=owner?.animatorGraph;
 if(!graph)return {mode:'no-controller',layers:[],parameters:[]};
 const mode=owner.enabled===false||owner.sequenceEnabled===false||owner._sequenceDestroyed||graph.enabled===false?'disabled':playing?'play':owner.animatorPreview?'preview':'idle';
 const frame=mode==='play'?owner._animatorFrame:mode==='preview'?owner._animatorPreviewFrame:null;
 const values=frame?.parameters||{},declared=Array.isArray(graph.parameters)?graph.parameters:[];
 const keys=[...new Set([...declared.map(p=>p.name),...Object.keys(values)])].sort();
 const parameters=keys.map(name=>{
  const declaration=declared.find(p=>p.name===name),value=values[name];
  return {name,type:declaration?.type||typeof value,defaultValue:declaration?.default??null,value:frame&&Object.hasOwn(values,name)&&['number','boolean','string'].includes(typeof value)?value:null};
 });
 const layerFrame=(index,name,weight,enabled,f,kind,config)=>{
  const result={index,name,weight,enabled,kind,status:enabled?(f?'sampled':'no-frame'):'disabled',stateId:null,state:null,previous:null,normalizedTime:null,time:null,duration:null,loop:null,transition:null,samples:[],previousSamples:[],syncPhase:config?.syncPhase===true};
  if(!enabled||!f)return result;
  result.stateId=f.stateId??null;result.state=f.name||f.stateId||null;result.normalizedTime=debugNumber(f.normalizedTime);result.time=debugNumber(f.time);result.duration=debugNumber(f.duration);result.loop=f.loop!==false;
  const transitioning=!!f.inTransition&&!!f.previous;
  const alpha=transitioning?debugWeight(f.blend):1;
  result.samples=debugSamples(f.samples,alpha);
  if(transitioning){
   const p=f.previous;result.previous=p.state?.name||p.state?.id||null;
   result.transition={progress:alpha,duration:debugNumber(f.transitionDuration),index:Number.isInteger(f.transitionIndex)?f.transitionIndex:-1};
   result.previousSamples=debugSamples(p.composite||(p.state?animatorBlendSamples(p.state,p.parameters||{}):[]),1-alpha);
  }
  return result;
 };
 const layers=[layerFrame(0,'Base Layer',1,mode!=='disabled',frame,'machine')];
 for(const [i,l] of (graph.layers||[]).slice(0,4).entries()){
  const evaluated=frame?.layers?.[i],machine=l.stateMachine??(Array.isArray(l.states)?l:null),config=evaluated||l,enabled=mode!=='disabled'&&l.enabled!==false&&machine?.enabled!==false&&config.enabled!==false;
  const weight=debugWeight(config.weight??1)*(config.weightParameter&&frame?debugWeight(values[config.weightParameter]):1);
  const name=String(l.name||'Layer '+(i+1));
  if(machine)layers.push(layerFrame(i+1,name,weight,enabled,evaluated?.frame,'machine',config));
  else{
   const clip=layerFrame(i+1,name,weight,enabled,null,'clip',config);
   if(enabled&&evaluated&&frame&&config.clip){clip.status='sampled';clip.stateId=String(config.clip);clip.state=clip.stateId;clip.samples=[{clip:clip.state,weight:1}];}
   layers.push(clip);
  }
 }
 return {mode,layers,parameters};
}
export function createAnimatorDebuggerPanel({el,button}){
 const panel=el('div','animator-debugger'),header=el('div','creative-toolbar'),summary=el('p','animator-layer-note'),contents=el('div'),historyView=el('div','creative-card');
 panel.setAttribute('aria-label','Animator Debugger');panel.append(el('h3','','Animator Debugger'),header,summary,contents,historyView);
 let frozen=false,context=null,lastMode=null,lastGraph=null,history=[],observed=new Map(),lastRendered='';
 const pause=button(header,'Figer le diagnostic',()=>{frozen=!frozen;pause.textContent=frozen?'Reprendre le diagnostic':'Figer le diagnostic';pause.setAttribute('aria-pressed',String(frozen));lastRendered='';},false);
 pause.setAttribute('aria-pressed','false');
 button(header,'Effacer historique',()=>{history=[];observed.clear();historyView.replaceChildren();lastRendered='';},false);
 panel.append(el('small','animator-layer-note','Échantillonnage de la dernière frame (≈150 ms). Figer ne met pas le jeu en pause. Les transitions très brèves peuvent ne pas être observées.'));
 const number=v=>v==null?'—':Number.isFinite(v)?v.toFixed(2):String(v);
 const percent=v=>v==null?'—':Math.round(v*100)+' %';
 const appendSamples=(host,label,samples)=>{
  if(!samples.length)return;
  host.append(el('small','',label));
  for(const sample of samples){
   const row=el('div','creative-field'),bar=el('progress');bar.max=1;bar.value=sample.weight;bar.setAttribute('aria-label',sample.clip+' · '+percent(sample.weight));bar.style.width='100%';
   row.append(el('span','',sample.clip+' · '+percent(sample.weight)),bar);host.append(row);
  }
 };
 return {element:panel,update(owner,playing){
  if(panel.hidden||!panel.isConnected)return;
  const snapshot=animatorDebugSnapshot(owner,playing);
  if(context!==owner||lastGraph!==owner?.animatorGraph||lastMode!==snapshot.mode){
   context=owner;lastGraph=owner?.animatorGraph;lastMode=snapshot.mode;history=[];observed.clear();lastRendered='';frozen=false;pause.textContent='Figer le diagnostic';pause.setAttribute('aria-pressed','false');
  }
  if(frozen)return;
  for(const layer of snapshot.layers){
   const signature=JSON.stringify([layer.status,layer.stateId,layer.previous,layer.transition?.index??null]);
   if(observed.has(layer.index)&&observed.get(layer.index)!==signature){
    history.unshift(layer.name+' · '+(layer.previous?layer.previous+' → ':'')+(layer.state||layer.status));
    if(history.length>32)history.length=32;
   }
   observed.set(layer.index,signature);
  }
  const key=JSON.stringify([snapshot,history]);if(key===lastRendered)return;lastRendered=key;
  summary.textContent=({play:'Play · dernière frame évaluée',preview:'Aperçu scène · dernière frame évaluée',idle:'Édition · lance Play ou active l’aperçu scène',disabled:'Animator ou objet désactivé','no-controller':'Aucun contrôleur'})[snapshot.mode];
  const cards=[];
  for(const l of snapshot.layers){
   const card=el('div','creative-card');
   card.append(el('strong','',l.name+' · '+(l.kind==='clip'?'Clip':'Machine')+' · poids '+percent(l.weight)),el('p','',l.status==='sampled'?(l.previous?l.previous+' → ':'')+(l.state||'—'):l.status==='disabled'?'Désactivée':'Aucune frame évaluée'));
   if(l.status==='sampled'&&l.kind==='machine'){
    card.append(el('small','','Temps de pose '+number(l.time)+' s / '+number(l.duration)+' s · normalisé '+number(l.normalizedTime)+(l.loop?' · boucle':'')));
    if(l.transition)card.append(el('small','','Transition '+percent(l.transition.progress)+' · durée '+number(l.transition.duration)+' s · '+(l.transition.index<0?'commande / index indisponible':'index '+l.transition.index)));
   }
   if(l.syncPhase)card.append(el('small','animator-layer-note','Synchronisation de phase configurée'));
   appendSamples(card,'Contribution source',l.previousSamples);appendSamples(card,l.transition?'Contribution cible':'Clips évalués',l.samples);cards.push(card);
  }
  const params=el('div','creative-card');params.append(el('strong','','Paramètres · valeur évaluée'));
  for(const p of snapshot.parameters)params.append(el('p','',p.name+' ('+p.type+') : '+(p.value===null?'—':String(p.value))+(p.defaultValue===null?'':' · défaut '+String(p.defaultValue))));
  contents.replaceChildren(...cards,params);
  historyView.replaceChildren(el('strong','','Historique des changements observés · '+history.length+'/32'),...(history.length?history.map(line=>el('p','',line)):[el('p','animator-layer-note','Aucun changement observé.')]));
 }};
}
