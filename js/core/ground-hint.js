// Aide de l'Inspector : un objet soumis à la gravité sans rien de solide sous lui tombe dans le vide
// dès Play. On le signale avant le lancement (avertissement, Play n'est pas bloqué).
import {inspectPlacementFootprint} from './placement-footprint.js';
import {collider2dOf} from './collider-shapes-2d.js';
import {defaultBoxCollider2d} from './unity-physics-2d.js';
const M=64;
const overlap=(a0,a1,b0,b1)=>a0<b1&&b0<a1;
function falls3d(o){return !!(o.rigidbody3d&&o.rigidbody3d.enabled!==false&&o.rigidbody3d.kinematic!==true&&Number(o.rigidbody3d.gravity??15)>0)||!!(o.controller3d&&o.controller3d.enabled!==false)||o.playable3d===true}
function falls2d(o){const rb=o.rigidbody2d;return !!(rb&&rb.enabled!==false&&rb.bodyType!=='kinematic'&&rb.bodyType!=='static'&&Number(rb.gravity??980)*Number(rb.gravityScale??1)>0)}
function solid3d(o){return o.collision3d!==false&&o.collider3d?.enabled!==false&&!o.collider3d?.isTrigger&&!(o.rigidbody3d&&o.rigidbody3d.enabled!==false&&o.rigidbody3d.kinematic!==true)}
function solid2d(o){const c=collider2dOf(o);return !!c&&c.enabled!==false&&!c.isTrigger&&!(o.rigidbody2d&&o.rigidbody2d.enabled!==false&&o.rigidbody2d.bodyType==='dynamic')}
export function groundHint(owner,entities,mode){
  if(!owner||owner.visible===false)return null;
  if(mode==='3d'){
    if(!falls3d(owner))return null;
    if(entities.some(o=>/terrain|gaia/i.test(String(o.type))||o.terrain3d||o.gaiaTerrain))return null;
    const bottom=Number(owner.elevation3d)||0,x0=owner.x,x1=owner.x+(owner.w||M),z0=owner.y,z1=owner.y+(owner.depth3d||owner.h||M);
    const support=entities.some(o=>o!==owner&&o.visible!==false&&solid3d(o)&&overlap(x0,x1,o.x,o.x+(o.w||M))&&overlap(z0,z1,o.y,o.y+(o.depth3d||o.h||M))&&(Number(o.elevation3d)||0)+(o.h||M)/M<=bottom+.05);
    return support?null:'Rien de solide sous cet objet : avec la gravité, il tombera dans le vide au lancement de Play. Ajoute un sol (cube, plateforme ou terrain) en dessous.';
  }
  if(!falls2d(owner))return null;
  const bottom=owner.y+(owner.h||M),x0=owner.x,x1=owner.x+(owner.w||M);
  const support=entities.some(o=>o!==owner&&o.visible!==false&&solid2d(o)&&overlap(x0,x1,o.x,o.x+(o.w||M))&&o.y>=bottom-4);
  return support?null:'Rien de solide sous cet objet : avec la gravité, il tombera hors de l’écran au lancement de Play. Ajoute un sol ou une plateforme avec un Collider 2D en dessous.';
}

// Références d'un composant vers un autre objet : objet supprimé, ou Source jamais choisie.
const CONSTRAINTS={positionConstraint:'Position Constraint',rotationConstraint:'Rotation Constraint',scaleConstraint:'Scale Constraint',lookAtConstraint:'Look At Constraint',aimConstraint:'Aim Constraint',parentConstraint:'Parent Constraint'};
const REFERENCE_KEYS=['sourceId','targetId','connectedId','groupId','firstSelectedId'];
export function referenceHints(owner,entities,names={}){
  if(!owner)return [];const ids=new Set(entities.map(o=>o.id)),out=[];
  for(const [key,value] of Object.entries(owner)){
    if(!value||typeof value!=='object'||Array.isArray(value)||value.enabled===false||key==='joint3d')continue; // joint3d : déjà bloquant dans la validation de Play
    const label=names[key]||CONSTRAINTS[key]||key;
    for(const ref of REFERENCE_KEYS){const id=Number(value[ref]);if(Number.isFinite(id)&&id>0&&!ids.has(id))out.push(label+' : l’objet #'+id+' n’existe plus (supprimé ?). Choisis une autre référence.')}
    if(CONSTRAINTS[key]&&!(Number(value.sourceId)>0))out.push(label+' : choisis l’objet Source, sinon la contrainte ne fait rien.');
    if(key==='placementFootprint')out.push(...inspectPlacementFootprint(value));
    if(key==='navigationAgent'&&!(Number(value.targetId)>0)&&!(value.waypoints||[]).length)out.push((names[key]||'Navigation Agent')+' : ajoute une cible ou des points de passage, sinon l’agent reste sur place.');
  }
  return out;
}

// Correction en un clic : un sol solide de 10 m (2D : 640 px) centré sous l'objet, juste sous sa base.
export function groundUnder(owner,mode,id){
  const span=Math.max(640,(owner.w||M)*4),cx=owner.x+(owner.w||M)/2;
  if(mode==='3d'){const depth=Math.max(640,(owner.depth3d||owner.h||M)*4),cz=owner.y+(owner.depth3d||owner.h||M)/2,h=32;
    return {x:Math.round(cx-span/2),y:Math.round(cz-depth/2),w:span,depth3d:depth,h,elevation3d:(Number(owner.elevation3d)||0)-h/M,name:'Sol',collision3d:true,solid3d:true,color:'#5b6470',colorCustomized:true};}
  return {id,name:'Sol',type:'object',x:Math.round(cx-span/2),y:Math.round(owner.y+(owner.h||M)),w:span,h:40,color:'#5b6470',boxCollider2d:defaultBoxCollider2d()};
}

// Objet sol prêt à ajouter à la scène (en 3D : un cube du catalogue redimensionné).
export async function createGroundUnder(owner,mode,id){
  const props=groundUnder(owner,mode,id);if(mode!=='3d')return props;
  const {prefab3d}=await import('../assets/catalog-3d.js');return Object.assign(prefab3d('primitive-cube',id,props.x,props.y),props,{id});
}
