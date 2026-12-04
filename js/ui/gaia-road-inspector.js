// Inspector for Gaia roads and junctions: everything the Gaia toolbar edits, plus the control points one by one and
// a move of the whole road. Edits go through the same pure functions (gaia-road-spline, gaia-road-streetscape), so
// the toolbar, the Scene view handles and the Inspector can never disagree. No gameplay: roads are scene data.
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {editRoadSpline,setRoadEntitySpline,sampleRoadSpline} from '../core/gaia-road-spline.js';
import {ROAD_STREETSCAPE_FIELDS,setRoadStreetscape} from '../core/gaia-road-streetscape.js';
import {installRoadJunctionFollower3d} from '../core/gaia-road-follow.js';

// Junctions follow their roads after every edit (toolbar, handles, Inspector, Undo / Redo).
installRoadJunctionFollower3d({state,notify});

const element=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node};
const round=v=>String(Math.round(v*1000)/1000);
function card(parent,key,title){
 const details=element('details','inspector-component gaia-road-inspector');details.open=true;details.dataset.componentKey=key;details.dataset.componentTitle=title;
 const fields=element('div','component-content gaia-road-fields');details.append(element('summary','',title),fields);parent.append(details);return fields;
}
function numberRow(fields,{label,value,min,max,step,aria},apply){
 const row=element('label','gaia-road-property'),input=element('input');input.type='number';
 Object.assign(input,{min:String(min),max:String(max),step:String(step),value:round(value)});input.setAttribute('aria-label',aria||label);
 input.onchange=()=>{const v=Number(input.value);let message='';
  if(!input.value.trim()||!Number.isFinite(v)||v<min||v>max)message='Entre '+min+' et '+max+'.';
  else try{if(apply(v)===false)return}catch(error){message=String(error.message||error)}
  input.setCustomValidity(message);if(message)input.reportValidity()};
 input.oninput=()=>input.setCustomValidity('');row.append(element('span','',label),input);fields.append(row);return input;
}
const roadLength=road=>{const p=sampleRoadSpline(road,{segmentsPerSpan:8});let n=0;for(let i=1;i<p.length;i++)n+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z);return n};

/** Adds the « Route Gaia » or « Carrefour Gaia » card when the inspected object is one. */
export function renderGaiaRoadInspector(parent,object){
 if(object?.roadSpline)return roadCard(parent,object);
 if(object?.roadJunction3d)return junctionCard(parent,object);
}
function roadCard(parent,o){
 const fields=card(parent,'roadSpline','⛙ Route Gaia'),road=o.roadSpline,locked=state.playing;
 fields.append(element('p','gaia-road-hint',road.points.length+' points · '+roundLength(roadLength(road))+' m · les hauteurs suivent le terrain Gaia.'));
 const edit=(label,change)=>{if(locked)return false;setRoadEntitySpline(o,editRoadSpline(o.roadSpline,change));record('Route Gaia · '+label);notify()};
 numberRow(fields,{label:'Largeur (m)',value:road.width,min:1,max:60,step:.5,aria:'Route Gaia · Largeur'},v=>v===o.roadSpline.width?false:edit('largeur',{action:'width',width:v}));
 numberRow(fields,{label:'Hauteur sur Gaia (m)',value:road.elevationOffset,min:0,max:10,step:.01,aria:'Route Gaia · Hauteur'},v=>v===o.roadSpline.elevationOffset?false:edit('hauteur',{action:'elevation',elevationOffset:v}));
 for(const f of ROAD_STREETSCAPE_FIELDS)numberRow(fields,{label:f.label,value:o.roadStreetscape3d?.[f.key]??f.fallback,min:f.min,max:f.max,step:f.step,aria:'Route Gaia · '+f.label},v=>{
  if(locked||!setRoadStreetscape(o,f.key,v))return false;record('Route Gaia · '+f.label);notify()});
 const collide=element('label','gaia-road-flag'),box=element('input');box.type='checkbox';box.checked=o.collision3d!==false;box.disabled=locked;box.setAttribute('aria-label','Route Gaia · Collision');
 box.onchange=()=>{o.collision3d=box.checked;record('Route Gaia · collision');notify()};collide.append(box,document.createTextNode(' Collision (on roule dessus en Play)'));fields.append(collide);
 // Move the whole road: the points move, the heights are read again from Gaia.
 const move=element('div','gaia-road-move'),dx=element('input'),dz=element('input'),go=element('button','','Déplacer');
 for(const [input,axis] of [[dx,'X'],[dz,'Z']]){input.type='number';input.step='.5';input.value='0';input.setAttribute('aria-label','Route Gaia · Décalage '+axis)}
 go.type='button';go.disabled=locked;go.onclick=()=>{const x=Number(dx.value)||0,z=Number(dz.value)||0;if(x||z)edit('déplacer',{action:'translate',dx:x,dz:z})};
 move.append(element('span','','Déplacer de X / Z (m)'),dx,dz,go);fields.append(move);
 const list=element('div','gaia-road-points');list.setAttribute('aria-label','Points de contrôle');
 road.points.forEach((p,index)=>{
  const row=element('div','gaia-road-point');row.append(element('span','','Point '+(index+1)));
  for(const axis of ['x','z']){const input=element('input');input.type='number';input.step='.1';input.value=round(p[axis]);input.disabled=locked;input.setAttribute('aria-label','Point '+(index+1)+' · '+axis.toUpperCase());
   input.onchange=()=>{const v=Number(input.value);try{if(!Number.isFinite(v))throw Error('Nombre attendu');edit('point '+(index+1),{action:'move',index,point:{...o.roadSpline.points[index],[axis]:v}})}catch(error){input.setCustomValidity(String(error.message||error));input.reportValidity()}};
   input.oninput=()=>input.setCustomValidity('');row.append(input)}
  const remove=element('button','','✕');remove.type='button';remove.title='Retirer ce point';remove.setAttribute('aria-label','Retirer le point '+(index+1));remove.disabled=locked||road.points.length<=2;
  remove.onclick=()=>edit('retirer point '+(index+1),{action:'remove',index});row.append(remove);list.append(row);
 });
 fields.append(element('h4','','Points de contrôle'),list);
}
function roundLength(v){return String(Math.round(v*10)/10)}
function junctionCard(parent,o){
 const j=o.roadJunction3d,fields=card(parent,'roadJunction3d','✚ Carrefour Gaia');
 const names=(j.roadIds||[]).map(id=>state.entities.find(e=>e.id===id)?.name||('#'+id));
 fields.append(element('p','gaia-road-hint','Relie : '+names.join(', ')+' · rayon '+roundLength(j.radius)+' m · centre '+roundLength(j.center.x)+', '+roundLength(j.center.z)+'.'));
 const collide=element('label','gaia-road-flag'),box=element('input');box.type='checkbox';box.checked=o.collision3d!==false;box.disabled=state.playing;box.setAttribute('aria-label','Carrefour Gaia · Collision');
 box.onchange=()=>{o.collision3d=box.checked;record('Carrefour Gaia · collision');notify()};collide.append(box,document.createTextNode(' Collision'));fields.append(collide);
}
