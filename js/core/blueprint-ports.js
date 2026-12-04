import {getEnvironment,getWeatherType,ENVIRONMENT_NUMBERS,ENVIRONMENT_SWITCHES} from './environment-controls.js';
import {isoTilemaps2d,isoCellAt2d,isoFindPath2d,isoWalkable2d,isoDirection2d,isoHeightAt2d,foot2d} from './isometric-2d.js';
import {placementBlockedBy,placeAt2d,snapPoint3d,snapValue} from './placement.js';
import {getProceduralValue} from './procedural-runtime.js';
import {isoStepAllowed2d} from './iso-heights-2d.js';
import {cellCenter2d} from './gaia-2d-look.js';
import {tileSolid2d} from './tilemap-2d.js';
import {variableTypes,typedValue,validEntityId} from './blueprint-types.js';
import {actionFields,targetable} from './blueprint-catalog.js';
import {flowDataOutputs,flowKey} from './blueprint-flow.js';
import {blueprintScripts,fromWarScript} from './blueprint-script-bridge.js';

// Data links never carry control flow. Expressions are serialized and evaluated
// just before an action, so Wait and function calls cannot capture stale values.
export const dataOperations={
 constant:'Valeur',variable:'Lire une variable',entity:'Objet',component:'Composant',property:'Lire une propriété',
 add:'Addition',subtract:'Soustraction',multiply:'Multiplication',divide:'Division',
 vector2:'Vector2',vector3:'Vector3',vectorComponent:'Coordonnée du vecteur',greater:'Supérieur à',equals:'Égal à',and:'ET',not:'NON',
 // Lot 1 Unreal: comparisons, logic, math, random, text, objects and WarScript fields.
 less:'Inférieur à · <',lessEqual:'Inférieur ou égal · <=',greaterEqual:'Supérieur ou égal · >=',notEquals:'Différent de · !=',or:'OU · OR',xor:'OU exclusif · XOR',
 min:'Min',max:'Max',clamp:'Clamp (borner)',lerp:'Lerp (interpoler)',abs:'Valeur absolue · Abs',negate:'Opposé · Negate',modulo:'Modulo · %',power:'Puissance · Power',sqrt:'Racine carrée · Sqrt',
 sin:'Sin (degrés)',cos:'Cos (degrés)',floor:'Arrondi inférieur · Floor',round:'Arrondi · Round',randomRange:'Nombre aléatoire · Random Float in Range',randomInt:'Entier aléatoire · Random Integer in Range',
 select:'Choisir · Select',concat:'Assembler du texte · Append',toText:'Convertir en texte · To String',distance:'Distance entre deux objets',
 vectorLength:'Longueur du vecteur · Vector Length',scriptField:'Lire un champ WarScript',
 // Lot 2: arrays and the value of a Custom Event.
 // ISO.12: the isometric grid of the scene (cells are Vector2 column, row; points are scene units).
 isoCellOf:'Grille iso · Cellule de l’objet',isoPointToCell:'Grille iso · Point → cellule',isoCellCenter:'Grille iso · Centre de la cellule',isoStandAt:'Grille iso · Position pour poser l’objet sur la cellule',
 isoWalkable:'Grille iso · Cellule praticable',isoHeight:'Grille iso · Hauteur de la cellule',isoCanStep:'Grille iso · Passage possible entre deux cellules',
 isoPathLength:'Grille iso · Longueur du chemin (cellules)',isoPathCell:'Grille iso · Cellule n du chemin',isoNextCell:'Grille iso · Prochaine cellule vers…',isoDirection:'Grille iso · Direction (N, NE, E…)',
 // Sky and weather (environment-controls.js: the same parameters as WarScript Sky.Get / Weather.Get).
 environmentValue:'Ciel et météo · Lire une valeur',weatherTypeValue:'Météo · Temps actuel (clear, rain…)',
 // Placement (placement.js: the rules of the editor's object brush). 3D: metres, point on the ground; 2D: scene units, foot point.
 placementSnap:'Placement · Aligner un point (grille ou losange iso)',placementCanPlace:'Placement · Place libre pour une copie de l’objet',
 proceduralValue:'Modèle procédural · Lire un paramètre',
 makeArray:'Make Array (créer un array)',arrayLength:'Array · Length',arrayGet:'Array · Get (élément à l’index)',arrayContains:'Array · Contains',arrayFind:'Array · Find (index ou −1)',eventPayload:'Valeur de l’événement · Custom Event',isValid:'Is Valid (l’objet existe)'
};
const safeKey=key=>typeof key==='string'&&key.length>0&&key.length<=80&&!['__proto__','constructor','prototype'].includes(key);
const scalar=new Set(['add','subtract','multiply','divide','greater','less','lessEqual','greaterEqual','min','max','modulo','power','randomRange','randomInt']);
const unary=new Set(['abs','negate','sqrt','sin','cos','floor','round']);
const comparisons=new Set(['greater','less','lessEqual','greaterEqual']);
const port=(name,type)=>({name,type});
export function dataNodePorts(node){
 const type=variableTypes.includes(node.valueType)?node.valueType:'number';
 if(node.kind==='action'){
  const action=node.action||{};
  const inputs=(action.type==='sequenceFlow'?[]:actionFields(action.type)).filter(f=>['number','text','boolean'].includes(f.type)&&!['resultKey','key'].includes(f.key)||f.key==='key'&&!/^array/.test(action.type)&&['number','text','boolean'].includes(f.type)).map(f=>port(f.key,f.key==='payload'||f.key==='value'&&['setVariable','setLocal','returnFunction','setScriptField','callScriptMethod','arrayAdd','arraySetAt'].includes(action.type)?action.valueType||'any':f.type==='text'?'string':f.type));
  if(action.type==='forEachArray')inputs.push(port('array','array'));
  if(action.type==='castTo')inputs.unshift(port('object','object'));
  if(targetable(action.type))inputs.push(port('target','object'));
  return {inputs,outputs:flowDataOutputs(node).map(o=>port(o.name,o.type))};
 }
 if(node.kind==='condition')return {inputs:[port('test','boolean')],outputs:[]};
 if(node.kind!=='data')return {inputs:[],outputs:[]};
 let inputs=[],output=type;
 if(scalar.has(node.op)){inputs=node.op.startsWith('random')?[port('min','number'),port('max','number')]:[port('a','number'),port('b','number')];output=comparisons.has(node.op)?'boolean':'number'}
 else if(unary.has(node.op)){inputs=[port('value','number')];output='number'}
 else if(node.op==='clamp'){inputs=[port('value','number'),port('min','number'),port('max','number')];output='number'}
 else if(node.op==='lerp'){inputs=[port('a','number'),port('b','number'),port('alpha','number')];output='number'}
 else if(node.op==='equals'||node.op==='notEquals'){inputs=[port('a',type),port('b',type)];output='boolean'}
 else if(node.op==='and'||node.op==='or'||node.op==='xor'){inputs=[port('a','boolean'),port('b','boolean')];output='boolean'}
 else if(node.op==='select'){inputs=[port('pick','boolean'),port('ifTrue',type),port('ifFalse',type)];output=type}
 else if(node.op==='concat'){inputs=[port('a','string'),port('b','string')];output='string'}
 else if(node.op==='toText'){inputs=[port('value',type)];output='string'}
 else if(node.op==='distance'){inputs=[port('a','object'),port('b','object')];output='number'}
 else if(node.op==='vectorLength'){inputs=[port('value',type==='vector2'?'vector2':'vector3')];output='number'}
 else if(node.op==='scriptField'){inputs=[port('object','object')];output=type}
 else if(node.op==='environmentValue')output='number';
 else if(node.op==='weatherTypeValue')output='string';
 else if(node.op==='placementSnap'){inputs=[port('point','vector3'),port('grid','number')];output='vector3'}
 else if(node.op==='placementCanPlace'){inputs=[port('object','object'),port('point','vector3'),port('rotation','number')];output='boolean'}
 else if(node.op==='proceduralValue'){inputs=[port('object','object')];output='number'}
 else if(node.op==='isoCellOf'){inputs=[port('object','object')];output='vector2'}
 else if(['isoPointToCell','isoCellCenter','isoWalkable','isoHeight','isoDirection'].includes(node.op)){inputs=[port(node.op==='isoPointToCell'?'point':node.op==='isoDirection'?'input':'cell','vector2')];output=node.op==='isoWalkable'?'boolean':node.op==='isoHeight'?'number':node.op==='isoDirection'?'string':'vector2'}
 else if(node.op==='isoStandAt'){inputs=[port('object','object'),port('cell','vector2')];output='vector2'}
 else if(['isoCanStep','isoPathLength','isoNextCell'].includes(node.op)){inputs=[port('start','vector2'),port('goal','vector2')];output=node.op==='isoCanStep'?'boolean':node.op==='isoPathLength'?'number':'vector2'}
 else if(node.op==='isoPathCell'){inputs=[port('start','vector2'),port('goal','vector2'),port('index','number')];output='vector2'}
 else if(node.op==='makeArray'){const n=Math.min(6,Math.max(1,Math.trunc(Number(node.count))||3));inputs=Array.from({length:n},(_,i)=>port('item'+i,'any'));output='array'}
 else if(node.op==='arrayLength'){inputs=[port('array','array')];output='number'}
 else if(node.op==='arrayGet'){inputs=[port('array','array'),port('index','number')];output=['number','boolean','string','object'].includes(type)?type:'number'}
 else if(node.op==='arrayContains'||node.op==='arrayFind'){inputs=[port('array','array'),port('item','any')];output=node.op==='arrayFind'?'number':'boolean'}
 else if(node.op==='eventPayload')output=type==='array'||type==='component'?'number':type;
 else if(node.op==='isValid'){inputs=[port('value','any')];output='boolean'}
 else if(node.op==='not'){inputs=[port('value','boolean')];output='boolean'}
 else if(node.op==='vector2'||node.op==='vector3'){inputs=['x','y',...(node.op==='vector3'?['z']:[])].map(n=>port(n,'number'));output=node.op}
 else if(node.op==='vectorComponent'){inputs=[port('value',type==='vector2'?'vector2':'vector3')];output='number'}
 else if(node.op==='entity')output='object';
 else if(node.op==='component'){inputs=[port('object','object')];output='component'}
 else if(node.op==='property')inputs=[port('source',node.sourceType==='component'?'component':'object')];
 return {inputs,outputs:[port('value',output)]};
}
export function inspectDataGraph(graph){
 const issues=[],add=(message,nodeId)=>issues.push({message,nodeId}),nodes=new Map(graph.nodes.map(n=>[n?.id,n])),inputs=new Set(),edges=new Map();
 for(const n of graph.nodes.filter(n=>n?.kind==='data')){
  if(!Object.hasOwn(dataOperations,n.op))add('Opération de données inconnue',n.id);
  if(n.valueType!==undefined&&!variableTypes.includes(n.valueType))add('Type de donnée inconnu',n.id);
  if(n.op==='constant')try{typedValue(n.valueType||'number',n.value)}catch(e){add(e.message,n.id)}
  if(n.op==='variable'&&(!['global','local','parameter'].includes(n.scope||'global')||!safeKey(n.name)))add('Variable de données invalide',n.id);
  if(n.op==='entity'&&!['self','player'].includes(n.role)&&!validEntityId(n.entityId))add('Choisis un objet existant',n.id);
  if(n.op==='property'&&(!safeKey(n.property)||!readableProperties.has(n.property)))add('Propriété non accessible',n.id);
  if(n.op==='component'&&!safeKey(n.componentKind))add('Type de composant requis',n.id);
  if(n.op==='environmentValue'&&!Object.hasOwn(ENVIRONMENT_NUMBERS,n.property)&&!Object.hasOwn(ENVIRONMENT_SWITCHES,n.property))add('Choisis un paramètre de ciel ou de météo',n.id);
  if(n.op==='scriptField'&&(!/^[A-Za-z_]\w{0,79}$/.test(String(n.script||''))||!/^[A-Za-z_]\w{0,79}$/.test(String(n.field||''))))add('Nom du script et du champ requis (ex. Player · health)',n.id);
 }
 for(const e of graph.links.filter(e=>e?.kind==='data')){
  const from=nodes.get(e.from),to=nodes.get(e.to),out=from&&dataNodePorts(from).outputs.find(p=>p.name===e.fromPort),input=to&&dataNodePorts(to).inputs.find(p=>p.name===e.toPort),key=e.to+':'+e.toPort;
  if(!out||!input){add('Port de données absent',e.to);continue}
  if(input.type!=='any'&&input.type!==out.type)add('Connexion incompatible : '+out.type+' → '+input.type,e.to);
  if(inputs.has(key))add('Une seule source par entrée de données',e.to);inputs.add(key);
  const list=edges.get(e.from)||[];list.push(e.to);edges.set(e.from,list);
 }
 const done=new Set(),visiting=new Set();
 function visit(id){if(visiting.has(id)){add('Boucle de données détectée',id);return}if(done.has(id))return;visiting.add(id);for(const next of edges.get(id)||[])visit(next);visiting.delete(id);done.add(id)}
 for(const id of nodes.keys())visit(id);
 for(const n of graph.nodes.filter(n=>n?.kind==='data'))for(const p of dataNodePorts(n).inputs){
  if(!inputs.has(n.id+':'+p.name))try{typedValue(p.type,n.inputs?.[p.name],p.name)}catch{add('Entrée de données manquante : '+p.name,n.id)}
 }
 return issues;
}
export function canConnectData(graph,edge){return inspectDataGraph({...graph,links:[...graph.links.filter(e=>!(e.kind==='data'&&e.to===edge.to&&e.toPort===edge.toPort)),{...edge,kind:'data'}]}).filter(i=>!/Entrée de données manquante/.test(i.message)&&(i.nodeId===edge.to||/Boucle/.test(i.message))).length===0}
export function compileDataInputs(graph,node){
 const byId=new Map(graph.nodes.map(n=>[n.id,n]));let budget=0;
 const expression=(id,depth=0,fromPort='value')=>{
  if(depth>12||++budget>512)throw Error('Expression de données trop complexe.');
  const n=byId.get(id),inputs={};
  // A loop's Index, a For Each's Element, a Flip Flop's Is A: the value the node keeps while it runs.
  if(n.kind==='action'){const out=dataNodePorts(n).outputs.find(p=>p.name===fromPort);if(!out)throw Error('Port de données absent');return {$expr:'flowValue',type:out.type,name:flowKey(n.id,fromPort),inputs:{}}}
  for(const p of dataNodePorts(n).inputs){const e=graph.links.find(e=>e.kind==='data'&&e.to===id&&e.toPort===p.name);inputs[p.name]=e?expression(e.from,depth+1,e.fromPort):structuredClone(n.inputs?.[p.name])}
  return {$expr:n.op,type:dataNodePorts(n).outputs[0].type,value:structuredClone(n.value),name:n.name,scope:n.scope,role:n.role,entityId:n.entityId,componentKind:n.componentKind,property:n.property,axis:n.axis,script:n.script,field:n.field,inputs};
 };
 const action={},conditions=[];
 for(const edge of graph.links.filter(e=>e.kind==='data'&&e.to===node.id)){
  const value=expression(edge.from,0,edge.fromPort);
  if(node.kind==='condition')conditions.push({type:'dataBoolean',value});
  else action[edge.toPort==='target'?'targetRef':edge.toPort]=value;
 }
 return {action,conditions};
}
export const readableProperties=new Set(['hp','maxHp','x','y','elevation3d','rotation','enabled','speed','health','regen','armor','damage','fireRate','teamId','fuel','amount','mass','maxSpeed']);
export function resolveObjectReference(reference,scope){
 typedValue('object',reference);const entity=scope.entities?.find(e=>e.id===reference.entityId);
 if(!entity)throw Error('Objet référencé absent : '+reference.entityId);return entity;
}
export function resolveComponentReference(reference,scope){
 typedValue('component',reference);const entity=resolveObjectReference({entityId:reference.entityId},scope);
 const component=entity.csharpComponents?.filter(c=>c.kind===reference.kind)[reference.index||0]||(Object.hasOwn(entity,reference.kind)?entity[reference.kind]:null);
 if(!component||typeof component!=='object')throw Error('Composant absent : '+reference.kind);return component;
}
export function evaluateDataExpression(expr,scope={},depth=0){
 if(depth>12)throw Error('Expression Blueprint trop profonde.');
 const read=(key,type)=>{const v=expr.inputs?.[key],result=v?.$expr?evaluateDataExpression(v,scope,depth+1):structuredClone(v);return type?typedValue(type,result,key):result};
 let result;
 switch(expr.$expr){
  case 'constant':result=expr.value;break;
  case 'variable':{const store={global:scope.globals,local:scope.locals,parameter:scope.parameters}[expr.scope||'global'];if(!safeKey(expr.name)||!store||!Object.hasOwn(store,expr.name))throw Error('Donnée introuvable : '+expr.name);result=store[expr.name];break}
  case 'entity':{const id=expr.role==='self'?scope.owner?.id:expr.role==='player'?scope.player?.id:expr.entityId;result={entityId:id};resolveObjectReference(result,scope);break}
  case 'component':{const object=read('object','object');result={...object,kind:expr.componentKind};resolveComponentReference(result,scope);break}
  case 'property':{if(!readableProperties.has(expr.property))throw Error('Propriété non accessible');const ref=read('source'),source=ref?.kind?resolveComponentReference(ref,scope):resolveObjectReference(ref,scope);result=['hp','health'].includes(expr.property)&&!ref?.kind?(source.stats?.health??source.hp??100):source[expr.property];break}
  case 'vector2':case 'vector3':result=['x','y',...(expr.$expr==='vector3'?['z']:[])].map(k=>read(k,'number'));break;
  case 'vectorComponent':{const v=read('value');if(!Array.isArray(v)||!v.every(Number.isFinite))throw Error('Vecteur attendu');const axis=Number(expr.axis??0);if(!Number.isInteger(axis)||axis<0||axis>=v.length)throw Error('Coordonnée invalide');result=v[axis];break}
  case 'add':result=read('a','number')+read('b','number');break;
  case 'subtract':result=read('a','number')-read('b','number');break;
  case 'multiply':result=read('a','number')*read('b','number');break;
  case 'divide':{const a=read('a','number'),b=read('b','number');if(b===0)throw Error('Division par zéro');result=a/b;break}
  case 'greater':result=read('a','number')>read('b','number');break;
  case 'less':result=read('a','number')<read('b','number');break;
  case 'lessEqual':result=read('a','number')<=read('b','number');break;
  case 'greaterEqual':result=read('a','number')>=read('b','number');break;
  case 'equals':result=JSON.stringify(read('a'))===JSON.stringify(read('b'));break;
  case 'notEquals':result=JSON.stringify(read('a'))!==JSON.stringify(read('b'));break;
  case 'and':result=read('a','boolean')&&read('b','boolean');break;
  case 'or':result=read('a','boolean')||read('b','boolean');break;
  case 'xor':result=read('a','boolean')!==read('b','boolean');break;
  case 'min':result=Math.min(read('a','number'),read('b','number'));break;
  case 'max':result=Math.max(read('a','number'),read('b','number'));break;
  case 'clamp':{const v=read('value','number'),lo=read('min','number'),hi=read('max','number');result=Math.min(Math.max(v,Math.min(lo,hi)),Math.max(lo,hi));break}
  case 'lerp':{const a=read('a','number');result=a+(read('b','number')-a)*read('alpha','number');break}
  case 'abs':result=Math.abs(read('value','number'));break;
  case 'negate':result=-read('value','number');break;
  case 'modulo':{const a=read('a','number'),b=read('b','number');if(b===0)throw Error('Modulo par zéro');result=a%b;break}
  case 'power':result=Math.pow(read('a','number'),read('b','number'));break;
  case 'sqrt':{const v=read('value','number');if(v<0)throw Error('Racine carrée d’un nombre négatif');result=Math.sqrt(v);break}
  case 'sin':result=Math.sin(read('value','number')*Math.PI/180);break;
  case 'cos':result=Math.cos(read('value','number')*Math.PI/180);break;
  case 'floor':result=Math.floor(read('value','number'));break;
  case 'round':result=Math.round(read('value','number'));break;
  case 'randomRange':{const lo=read('min','number'),hi=read('max','number');result=lo+Math.random()*(hi-lo);break}
  case 'randomInt':{const lo=Math.ceil(Math.min(read('min','number'),read('max','number'))),hi=Math.floor(Math.max(read('min','number'),read('max','number')));result=lo+Math.floor(Math.random()*(hi-lo+1));break}
  case 'select':result=read('pick','boolean')?read('ifTrue'):read('ifFalse');break;
  case 'concat':result=String(read('a','string'))+String(read('b','string'));break;
  case 'toText':{const v=read('value');result=Array.isArray(v)?'('+v.map(x=>Math.round(x*1000)/1000).join(', ')+')':v&&typeof v==='object'?(scope.entities?.find(e=>e.id===v.entityId)?.name??'Objet '+v.entityId):typeof v==='number'?String(Math.round(v*10000)/10000):String(v);break}
  case 'distance':{const a=resolveObjectReference(read('a','object'),scope),b=resolveObjectReference(read('b','object'),scope),c=o=>[Number(o.x)+Number(o.w||0)/2,Number(o.y)+Number(o.h||0)/2,Number(o.elevation3d||0)*64];const p=c(a),q=c(b);result=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);break}
  case 'vectorLength':{const v=read('value');if(!Array.isArray(v)||!v.every(Number.isFinite))throw Error('Vecteur attendu');result=Math.hypot(...v);break}
  case 'makeArray':result=Object.keys(expr.inputs||{}).sort().map(k=>read(k)).filter(v=>v!==undefined&&v!==null&&v!=='');break;
  case 'arrayLength':result=read('array','array').length;break;
  case 'arrayGet':{const list=read('array','array'),i=Math.trunc(read('index','number'));if(i<0||i>=list.length)throw Error('Index '+i+' hors de l’array ('+list.length+' éléments)');result=list[i];break}
  case 'arrayContains':{const item=JSON.stringify(read('item'));result=read('array','array').some(v=>JSON.stringify(v)===item);break}
  case 'arrayFind':{const item=JSON.stringify(read('item'));result=read('array','array').findIndex(v=>JSON.stringify(v)===item);break}
  case 'eventPayload':{const store=scope.locals;if(!store||!Object.hasOwn(store,'flow:event:payload')||store['flow:event:payload']===null)throw Error('Aucune valeur reçue avec cet événement');result=store['flow:event:payload'];break}
  case 'isValid':{const v=read('value');result=!!v&&typeof v==='object'&&Number.isSafeInteger(v.entityId)&&!!scope.entities?.some(e=>e.id===v.entityId&&!e._sequenceDestroyed);break}
  case 'flowValue':{const store=scope.locals;if(!store||!Object.hasOwn(store,expr.name))throw Error('Valeur de boucle lue en dehors de sa boucle');result=store[expr.name];break}
  case 'scriptField':{const object=resolveObjectReference(read('object','object'),scope),api=blueprintScripts.api;if(!api)throw Error('WarScript n’est pas démarré');result=fromWarScript(api.getField(object.id,String(expr.script),String(expr.field)),expr.type);break}
  case 'not':result=!read('value','boolean');break;
  case 'environmentValue':result=getEnvironment(scope.entities||[],String(expr.property||''),{playing:true});break;
  case 'weatherTypeValue':result=getWeatherType(scope.entities||[]);break;
  case 'placementSnap':{const p=read('point','vector3'),grid=Math.max(0,Number(read('grid','number'))||0),entities=scope.entities||[];
   if(scope.mode==='3d'){result=snapPoint3d(p,{grid});break}
   const k=isoCellAt2d(entities,p[0],p[1]);result=k?[k.center.x,k.center.y,p[2]||0]:[snapValue(p[0],grid),snapValue(p[1],grid),p[2]||0];break}
  case 'placementCanPlace':{const o=resolveObjectReference(read('object','object'),scope),p=read('point','vector3'),probe={...o,id:-1,parentId:null},entities=(scope.entities||[]).filter(e=>!e._sequenceDestroyed);
   if(scope.mode==='3d'){probe.x=p[0]*64-(Number(o.w)||64)/2;probe.y=p[2]*64-(Number(o.depth3d??o.h)||64)/2;probe.elevation3d=p[1];probe.rotation=Number(read('rotation','number'))||0}
   else placeAt2d(probe,{x:p[0],y:p[1]},entities,{snapIso:false});
   result=!placementBlockedBy(entities,probe,{mode:scope.mode==='3d'?'3d':'2d',ignore:[o.id]});break}
  case 'proceduralValue':result=getProceduralValue(resolveObjectReference(read('object','object'),scope),String(expr.property||''));break;
  case 'isoCellOf':case 'isoPointToCell':case 'isoCellCenter':case 'isoStandAt':case 'isoWalkable':case 'isoHeight':case 'isoCanStep':case 'isoPathLength':case 'isoPathCell':case 'isoNextCell':case 'isoDirection':{
   if(expr.$expr==='isoDirection'){const v=read('input','vector2');result=isoDirection2d({x:v[0],y:v[1]},8)?.name||'';break}
   const entities=scope.entities||[],grid=isoTilemaps2d(entities).at(-1);if(!grid)throw Error('Grille iso : aucun Tilemap isométrique dans la scène');
   const map=grid.tilemap2d,ox=Number(grid.x)||0,oy=Number(grid.y)||0,solid=k=>tileSolid2d(map,k);
   const cell=key=>{const v=read(key,'vector2');return [Math.trunc(v[0]),Math.trunc(v[1])]},center=([c,r])=>{const p=cellCenter2d(map,ox,oy,c,r);return [p.x,p.y]};
   const onMap=([c,r])=>c>=0&&r>=0&&c<map.columns&&r<map.rows;
   const path=()=>{const a=cell('start'),b=cell('goal');if(!onMap(a)||!onMap(b))return [];const pts=isoFindPath2d(grid,{x:center(a)[0],y:center(a)[1]},{x:center(b)[0],y:center(b)[1]},{solid})||[];return pts.map(p=>{const k=isoCellAt2d([grid],p.x,p.y);return [k.col,k.row]})};
   switch(expr.$expr){
    case 'isoCellOf':{const o=resolveObjectReference(read('object','object'),scope),f=foot2d(o),k=isoCellAt2d([grid],f.x,f.y);result=k?[k.col,k.row]:[-1,-1];break}
    case 'isoPointToCell':{const v=read('point','vector2'),k=isoCellAt2d([grid],v[0],v[1]);result=k?[k.col,k.row]:[-1,-1];break}
    case 'isoCellCenter':result=center(cell('cell'));break;
    case 'isoStandAt':{const o=resolveObjectReference(read('object','object'),scope),p=center(cell('cell'));result=[p[0]-(Number(o.w)||32)/2,p[1]-(Number(o.h)||32)];break}
    case 'isoWalkable':{const c=cell('cell');result=onMap(c)&&isoWalkable2d(grid,c[0],c[1],solid);break}
    case 'isoHeight':{const c=cell('cell');result=onMap(c)?isoHeightAt2d([grid],...center(c)):0;break}
    case 'isoCanStep':{const a=cell('start'),b=cell('goal'),dc=b[0]-a[0],dr=b[1]-a[1];const ok=(c,r)=>isoWalkable2d(grid,c,r,solid);result=onMap(a)&&onMap(b)&&Math.abs(dc)<=1&&Math.abs(dr)<=1&&ok(b[0],b[1])&&(!dc||!dr||ok(a[0]+dc,a[1])&&ok(a[0],a[1]+dr))&&isoStepAllowed2d(map,a[0],a[1],dc,dr);/* no corner cutting, as the paths */break}
    case 'isoPathLength':result=path().length;break;
    case 'isoPathCell':{const p=path(),i=Math.trunc(read('index','number'));if(i<0||i>=p.length)throw Error('Grille iso : index '+i+' hors du chemin ('+p.length+' cellules)');result=p[i];break}
    case 'isoNextCell':{const p=path();result=p[1]||p[0]||cell('start');break}
   }
   break}
  default:throw Error('Opération de données inconnue : '+expr.$expr);
 }
 return typedValue(expr.type,result,'Résultat '+expr.$expr);
}
