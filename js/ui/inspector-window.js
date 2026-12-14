import {readMultipleTransforms,mixedMultipleTransformValue,applyMultipleTransform,applyMultipleScalar,applyMultipleComponent,multipleTransformKeys} from './inspector-multiple-model.js';
import {trackInspectorSection} from './inspector-reactivity.js';
import {bindInspectorTargets,bindInspectorComputed} from './inspector-reactivity.js';
import {bindObjectReferenceDrop} from './object-reference-drag-drop.js';
import {state,notify} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {componentChoices} from '../core/component-definitions.js';
import {record} from '../core/history.js';
import {commonInspectorFields,mixedInspectorValue,inspectorNumber} from '../core/inspector-model.js';
import {inspectorSelection,inspectorContext} from './inspector-context.js';
import {enhanceInspectorDetails} from './inspector-details.js';
let debug=false;
export const inspectorDebug=()=>debug;
const make=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node};
export function inspectorWindowHeader(root,objects,{locked=inspectorSelection.locked,toggle=()=>inspectorSelection.toggle()}={}){
 const bar=make('div','inspector-window-toolbar'),title=make('strong','','Inspector');
 const mode=make('select','inspector-view-mode');mode.setAttribute('aria-label','Mode de l’Inspector');
 for(const [value,label] of [['normal','Normal'],['debug','Debug']]){const option=make('option','',label);option.value=value;mode.append(option)}mode.value=debug?'debug':'normal';mode.onchange=()=>{debug=mode.value==='debug';notify()};
 const lock=make('button','inspector-lock',locked?'Verrouillé':'Verrouiller');lock.type='button';lock.disabled=!objects.length;lock.setAttribute('aria-pressed',String(locked));lock.setAttribute('aria-label','Verrouiller l’Inspector sur la sélection');lock.onclick=()=>{toggle();notify()};bar.append(title,mode,lock);root.append(bar);
 if(locked)root.append(make('p','inspector-lock-note','Sélection verrouillée · '+objects.map(object=>object.name).join(', ')));
 if(state.playing)root.append(make('p','inspector-play-note','Play · valeurs modifiables ici et dans la vue Scène. Les changements sont rétablis à Stop, sauf ceux que tu gardes (« Garder le Transform » / « Garder tout l’objet »).'));
}
export function renderInspectorDebug(root,objects){
 const note=make('p','inspector-debug-note','Données sérialisées · lecture seule'),code=make('pre','inspector-debug-data');code.textContent=JSON.stringify(objects.length===1?objects[0]:objects,null,2);bindInspectorComputed(code,['*'],()=>({textContent:JSON.stringify(objects.length===1?objects[0]:objects,null,2)}));root.append(note,code);
}
const enumFields={'collider2d.shape':['box','circle','capsule'],'joint2d.kind':['distance','spring'],'rigidbody2d.bodyType':['dynamic','kinematic','static'],'controller2d.mode':['auto','topDown','platformer'],'collider3d.shape':['box','capsule','sphere'],'joint3d.kind':['hinge','ball','fixed'],'joint3d.limitMode':['off','on'],'ai.state':['idle','patrol','chase','attack','investigate','search','return','dead']};
function multipleEditGuard(objects,context){
 if(state.playing||context!==inspectorContext())throw Error('Le contexte d’édition a changé.');
 const live=new Set(inspectorSelection.resolve(state.entities,state.selected,context));
 if(live.size!==objects.length||objects.some(o=>!live.has(o)))throw Error('La sélection a changé.');
}
const fieldLabels={bodyType:'Type de corps',mode:'Mode',shape:'Forme',gravityScale:'Multiplicateur de gravité',restitution:'Rebond',friction:'Friction',vx:'Vitesse X',vy:'Vitesse Y',vz:'Vitesse Z',x:'Position X',y:'Position Y',elevation3d:'Position Y',rotation:'Rotation (°)',rotationX3d:'Rotation X (°)',rotationZ3d:'Rotation Z (°)',w:'Largeur',h:'Hauteur',depth3d:'Profondeur',enabled:'Actif',speed:'Vitesse',mass:'Masse',gravity:'Gravité',hp:'Santé',maxHp:'Santé maximale',walkSpeed:'Marche',sprintSpeed:'Sprint',jumpForce:'Saut',name:'Nom',color:'Couleur'};
function multiField(parent,objects,path,{label=fieldLabels[path.at(-1)]||path.slice(1).join(' / ')||path[0],divisor=1,positive=false,fallback=null,read=null,write=null,refresh=null}={}){
 const context=inspectorContext(),readViews=read||(()=>fallback?objects.map(object=>Object.hasOwn(object,path[0])?object:{...object,[path[0]]:fallback(object)}):objects),apply=next=>{multipleEditGuard(objects,context);if(!parent.isConnected)throw Error('Le champ n’est plus actif.');return write?write(next):applyMultipleScalar(objects,path,next,workspace.mode)};
 const mixedValue=views=>read?mixedMultipleTransformValue(views,path):mixedInspectorValue(views,path);
 const meta=!write&&path.length===2?componentChoices(workspace.mode).find(d=>d.id===path[0])?.properties?.[path[1]]:null;
 const {value,mixed}=mixedValue(readViews()),choices=enumFields[path.join('.')]||(meta?.type==='enum'?meta.options:null),row=make('label','property-row inspector-multi-field'),title=make('span','',label),reference=/^(targetId|ownerId|actorId|entityId)$/.test(path.at(-1)),input=make(reference||choices?'select':'input','');
 input.setAttribute('aria-label',label);input.dataset.propertyPath=path.join('.');input.disabled=state.playing;
 if(choices){for(const entry of choices){const option=make('option','',entry);option.value=entry;input.append(option)}if(mixed||!choices.includes(value)){const option=make('option','',mixed?'— Valeurs différentes':'Valeur inconnue : '+value);option.value='';input.prepend(option)}input.value=mixed||!choices.includes(value)?'':value}
 else if(reference){for(const entity of [{id:0,name:'Aucun'},...state.entities]){const option=make('option','',entity.name+' · #'+entity.id);option.value=String(entity.id);input.append(option)}if(mixed){const option=make('option','','— Valeurs différentes');option.value='';input.prepend(option)}input.value=mixed?'':String(value)}
 else if(typeof value==='boolean'){input.type='checkbox';input.checked=value;input.indeterminate=mixed;input.setAttribute('aria-checked',mixed?'mixed':String(value))}
 else {input.type='text';if(typeof value==='number')input.inputMode='decimal';input.value=mixed?'':String(typeof value==='number'?Number((value/divisor).toFixed(4)):value);if(mixed)input.placeholder='— Valeurs différentes'}
 if(mixed)row.classList.add('inspector-mixed');
 input.onchange=()=>{try{const next=typeof value==='boolean'?input.checked:typeof value==='number'?inspectorNumber(input.value)*divisor:input.value;if(positive&&next<=0)throw Error('La dimension doit être positive.');if(choices&&!choices.includes(next))throw Error('Choisis une valeur dans la liste.');const changed=apply(next);input.setCustomValidity('');if(changed){record('Inspector multiple : '+label);notify()}}catch(error){input.setCustomValidity(error.message);input.reportValidity()}};
 input.oninput=()=>input.setCustomValidity('');if(reference)bindObjectReferenceDrop(input);
 const values=make('select','inspector-value-source');values.setAttribute('aria-label','Utiliser la valeur de : '+label);values.disabled=state.playing;
 const placeholder=make('option','','Valeur de…');placeholder.value='';values.append(placeholder);
 const populateSources=()=>{if(values.options.length>1)return;const fragment=document.createDocumentFragment();for(const object of objects){const option=make('option','',object.name);option.value=String(object.id);fragment.append(option)}values.append(fragment)};
 values.addEventListener('focus',populateSources);values.addEventListener('pointerdown',populateSources);values.addEventListener('keydown',populateSources);
 values.onchange=()=>{try{refresh?.();const source=readViews().find(object=>String(object.id)===values.value);if(!source)return;const next=mixedValue([source]).value;const changed=apply(next);input.setCustomValidity('');values.value='';if(changed){record('Copier la propriété : '+label);notify()}}catch(error){input.setCustomValidity(error.message);input.reportValidity()}};
 values.hidden=!mixed;row.append(title,input,values);parent.append(row);
 bindInspectorTargets(row,objects.map(object=>({object,path})),()=>{const next=mixedValue(readViews());values.hidden=!next.mixed;row.classList.toggle('inspector-mixed',next.mixed);return {}});
 bindInspectorTargets(input,objects.map(object=>({object,path})),()=>{
  const next=mixedValue(readViews());
  if((reference||choices)&&next.mixed&&!input.querySelector('option[value=""]')){const option=make('option','','— Valeurs différentes');option.value='';input.prepend(option)}
  if(typeof value==='boolean')return {checked:Boolean(next.value),indeterminate:next.mixed,ariaChecked:next.mixed?'mixed':String(Boolean(next.value)),mixed:next.mixed};
  return {value:next.mixed?'':String(typeof next.value==='number'?Number((next.value/divisor).toFixed(4)):next.value),placeholder:next.mixed?'— Valeurs différentes':'',mixed:next.mixed};
 });
}
let multipleSearch={key:'',query:''};
export function renderMultipleInspector(root,objects){
 const header=make('div','inspector-object'),heading=make('strong','',objects.length+' GameObjects sélectionnés'),meta=make('small','',objects.map(object=>object.name).join(', '));header.append(heading,meta);root.append(header);
 multiField(header,objects,['name'],{label:'Nom des GameObjects'});
 const ids=objects.map(o=>o.id),mode=workspace.mode,context=inspectorContext(),error=make('p','inspector-multi-error');error.setAttribute('role','alert');error.hidden=true;root.append(error);
 const commit=(label,operation)=>{try{multipleEditGuard(objects,context);if(!error.isConnected)throw Error('Le panneau n’est plus actif.');error.hidden=true;if(operation()){record(label);notify()}}catch(failure){error.textContent=failure.message;error.hidden=false}};
 const card=(title,key)=>{const node=make('details','inspector-component');node.open=key==='transform';node.dataset.componentTitle=title;node.dataset.componentKey=key;const summary=make('summary','',title),body=make('div','component-content');node.append(summary,body);root.append(node);return body};
 trackInspectorSection(root,multipleTransformKeys,()=>{
  const transform=card('Transform','transform');let views;
  const refresh=()=>{views=readMultipleTransforms(state.entities,ids,mode)},read=()=>objects.map(o=>views.get(o.id));
  try{refresh()}catch(failure){const note=make('p','inspector-multi-error',failure.message);note.setAttribute('role','alert');transform.append(note);return}
  // Refresh derived values once before this card's field bindings are read.
  bindInspectorTargets(transform.parentElement,objects.flatMap(object=>multipleTransformKeys.map(key=>({object,path:[key]}))),()=>{refresh();return {}});
  const field=(path,options={})=>multiField(transform,objects,path,{...options,read,refresh,write:next=>{const changed=applyMultipleTransform(state.entities,ids,mode,path,next);refresh();if(changed&&mode==='3d')document.dispatchEvent(new CustomEvent('warlike:transform-committed',{detail:{ids}}));return changed}});
  const positionKeys=mode==='3d'?['x','elevation3d','y']:['x','y'];
  for(const key of positionKeys)field([key],{label:key==='y'&&mode==='3d'?'Position Z':fieldLabels[key],divisor:mode==='3d'&&key!=='elevation3d'?64:1});
  for(const key of mode==='3d'?['rotationX3d','rotation','rotationZ3d']:['rotation'])if(read().every(o=>Number.isFinite(o[key])))field([key],{label:mode==='3d'?{rotationX3d:'Rotation X (°)',rotation:'Rotation Y (°)',rotationZ3d:'Rotation Z (°)'}[key]:fieldLabels[key]});
  if(read().some(o=>o.rotationUnavailable))transform.append(make('p','inspector-multi-note','Rotation multiple indisponible pour une matrice avec cisaillement. Positions et dimensions restent modifiables.'));
  for(const [key,axis] of mode==='3d'?[['w','X'],['h','Y'],['depth3d','Z']]:[['w','X'],['h','Y']])field(['scale',key],{label:'Scale '+axis,positive:true});
  for(const key of mode==='3d'?['w','h','depth3d']:['w','h'])field([key],{label:fieldLabels[key],positive:true,divisor:mode==='3d'?64:1});
  transform.append(make('small','inspector-multi-note','Valeurs propres à chaque objet. Les descendants suivent leurs parents. En 3D, redimensionner un parent modifie aussi les décalages de ses enfants.'));
 });
 const definitions=componentChoices(mode).filter(definition=>!definition.multiple),common=definitions.filter(definition=>objects.every(object=>object[definition.id]!=null));
 for(const definition of common)trackInspectorSection(root,[definition.id],()=>{
  const body=card(definition.name,definition.id),fields=commonInspectorFields(objects,[definition.id]);for(const path of fields)multiField(body,objects,path);
  body.append(make('small','inspector-multi-note','Les listes, graphes et structures propres à un objet se modifient en sélection individuelle.'));
  const actions=make('div','inspector-bulk-actions');
  for(const [label,operation] of [['Réinitialiser la sélection','reset'],['Retirer de la sélection','remove']]){const button=make('button','',label);button.type='button';button.disabled=state.playing;button.onclick=()=>commit(label+' : '+definition.name,()=>applyMultipleComponent(objects,definition.id,operation,mode));actions.append(button)}body.append(actions);
 });
 const union=definitions.filter(definition=>objects.some(object=>object[definition.id]!=null));
 root.append(make('p','inspector-multi-note','Seuls les composants et champs communs sont affichés. '+(union.length-common.length)+' composants non partagés masqués. Scripts, graphes et composants C# : sélection individuelle.'));
 const searchKey=inspectorContext()+':'+ids.join(',');if(multipleSearch.key!==searchKey)multipleSearch={key:searchKey,query:''};
 const add=make('details','inspector-add-component');add.append(make('summary','','＋ Ajouter aux objets sélectionnés'));const search=make('input','');search.type='search';search.placeholder='Rechercher un composant…';search.setAttribute('aria-label','Rechercher un composant pour la sélection');search.value=multipleSearch.query;const list=make('div','component-browser-results');
 const render=()=>{list.replaceChildren();for(const definition of componentChoices(mode).filter(definition=>!definition.multiple&&(definition.name+' '+definition.category).toLocaleLowerCase('fr').includes(search.value.toLocaleLowerCase('fr')))){const missing=objects.filter(object=>object[definition.id]==null),button=make('button','component-browser-option',definition.name+' · '+missing.length+' à ajouter');button.type='button';button.disabled=state.playing||!missing.length;button.onclick=()=>commit('Ajouter '+definition.name+' à la sélection',()=>applyMultipleComponent(objects,definition.id,'add',mode));list.append(button)}};
 search.oninput=()=>{multipleSearch.query=search.value;render()};add.append(search,list);root.append(add);render();enhanceInspectorDetails(root,{id:ids.join(',')});
}
