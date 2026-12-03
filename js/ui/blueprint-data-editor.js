import {dataOperations,dataNodePorts,readableProperties} from '../core/blueprint-ports.js';
import {variableTypes,coerceVariable} from '../core/blueprint-types.js';
import {element,field,select,editTypedValue} from './blueprint-controls.js';
import {gameProject} from '../core/game-project.js';
import {ENVIRONMENT_NUMBERS,ENVIRONMENT_SWITCHES,ENVIRONMENT_LABELS} from '../core/environment-controls.js';
export function editDataNode(host,node,change,{parameters=[]}={}){
 select(host,'Opération',node.op,Object.entries(dataOperations).map(([value,label])=>({value,label})),op=>{node.op=op;node.inputs={};if(op==='property')node.property='hp';if(op==='environmentValue')node.property='hour';if(op==='component')node.componentKind='stats';if(op==='entity')node.role='self';if(op==='variable'){node.scope='global';node.name=gameProject.variables[0]?.name||''}if(op==='scriptField'){node.script='Player';node.field='health'}
  // Unconnected inputs start with a usable value (Clamp 0–1, Lerp alpha 0.5…), as Unreal's pin defaults.
  const preset={max:1,alpha:.5,b:op==='power'?2:op==='modulo'?2:undefined};for(const p of dataNodePorts(node).inputs)if(!['object','component'].includes(p.type))node.inputs[p.name]=p.type==='number'&&preset[p.name]!==undefined?preset[p.name]:coerceVariable(p.type,undefined);change()});
 select(host,'Type de donnée',node.valueType||'number',variableTypes,type=>{node.valueType=type;if(node.op==='constant')node.value=coerceVariable(type,node.value);change()});
 if(node.op==='constant')editTypedValue(host,'Valeur',node,'value',node.valueType||'number',change,{literalOnly:true});
 if(node.op==='variable'){
  select(host,'Portée',node.scope||'global',[{value:'global',label:'Globale'},{value:'local',label:'Locale'},{value:'parameter',label:'Paramètre'}],scope=>{node.scope=scope;change()});
  field(host,{key:'name',label:'Nom de la variable',type:'text'},node,change);
 }
 if(node.op==='entity'){
  select(host,'Objet source',node.role||'self',[{value:'self',label:'Cet objet'},{value:'player',label:'Le joueur'},{value:'id',label:'ID précis'}],role=>{node.role=role;change()});
  if(node.role==='id')field(host,{key:'entityId',label:'ID de l’objet',type:'number'},node,change);
 }
 if(node.op==='component')field(host,{key:'componentKind',label:'Type du composant · ex. stats, Health',type:'text'},node,change);
 if(node.op==='property'){
  select(host,'Source de la propriété',node.sourceType||'object',[{value:'object',label:'Objet'},{value:'component',label:'Composant'}],value=>{node.sourceType=value;change()});
  select(host,'Propriété',node.property||'hp',[...readableProperties],value=>{node.property=value;change()});
 }
 if(node.op==='environmentValue')select(host,'Paramètre',node.property||'hour',[...Object.keys(ENVIRONMENT_NUMBERS),...Object.keys(ENVIRONMENT_SWITCHES)].map(value=>({value,label:ENVIRONMENT_LABELS[value]||value})),value=>{node.property=value;change()});
 if(node.op==='proceduralValue')field(host,{key:'property',label:'Paramètre de la recette (ex. height)',type:'text'},node,change);
 if(node.op==='makeArray')field(host,{key:'count',label:'Nombre d’entrées (1 à 6) · une entrée vide est ignorée',type:'number',default:3},node,change);
 if(node.op==='eventPayload')host.append(element('p','bp-hint','La valeur envoyée par « Appeler un événement » ; à utiliser dans un graphe déclenché par « Événement personnalisé ».'));
 if(node.op==='scriptField'){field(host,{key:'script',label:'Script · nom de la classe (ex. Player)',type:'text'},node,change);field(host,{key:'field',label:'Champ public (ex. health)',type:'text'},node,change);host.append(element('p','bp-hint','Relie l’objet qui porte le script. Le type de donnée choisi plus haut doit correspondre au champ (int / float → number).'))}
 if(node.op==='vectorComponent')field(host,{key:'axis',label:'Coordonnée · 0 = X, 1 = Y, 2 = Z',type:'number',default:0},node,change);
 node.inputs??={};
 for(const port of dataNodePorts(node).inputs)editTypedValue(host,port.name+' · valeur sans câble',node.inputs,port.name,port.type,change,{parameters,literalOnly:true});
 host.append(element('p','bp-hint','Les prises colorées transportent des données. Relie une sortie à une entrée du même type. Les câbles d’exécution restent séparés.'));
}
