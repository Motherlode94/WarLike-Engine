// « Weapon » : the weapon (or any object made to be held) in a character's hand, chosen from the catalogue. One character or a whole selection (a
// squad): the same model everywhere, only what each one holds changes. Works from the character or from the object held.
import {allAssets3d,get3dAsset} from '../assets/catalog-3d.js';
import {holdAsset,dropHeld,heldBy,holdableAssets,holdPointOf} from '../core/held-object.js';
import {animationSetsOf} from '../core/animation-sets.js';
import {state,notify,replaceEntities} from '../core/state.js';
import {record} from '../core/history.js';

const FAMILIES={'assault-rifle':'Fusils d’assaut',carbine:'Carabines','battle-rifle':'Fusils de combat',rifle:'Fusils à levier',marksman:'Tireur d’élite',sniper:'Précision','machine-gun':'Mitrailleuses',smg:'Pistolets-mitrailleurs',sidearm:'Pistolets',shotgun:'Fusils de chasse',launcher:'Lanceurs',melee:'Corps à corps',grenade:'Grenades',explosive:'Explosifs'};
const pointsOf=owner=>get3dAsset(owner.model3dId||owner.assetId)?.rig?.sockets||[];
/** The characters concerned by a selection: themselves, or the holder of a selected object. */
const holdersOf=objects=>[...new Set(objects.map(o=>o.socket3d?.targetId!=null?state.entities.find(e=>e.id===o.socket3d.targetId):o))];
export function renderHeldObjectInspector(root,objects){
 if(state.playing||!objects.length)return;
 const owners=holdersOf(objects);if(owners.some(o=>!o))return;
 const selected=objects.find(o=>o.socket3d?.targetId!=null)?.socket3d.bone;
 // The points that every selected character has, among those the catalogue has something for.
 const shared=pointsOf(owners[0]).filter(p=>owners.every(o=>pointsOf(o).includes(p))),choices=holdableAssets(allAssets3d(),shared);if(!choices.length)return;
 const points=[...new Set(choices.map(holdPointOf))],point=points.includes(selected)?selected:points[0],ids=owners.map(o=>o.id);
 const section=document.createElement('details');section.className='inspector-component';section.open=true;section.dataset.openByDefault='true';const title=document.createElement('summary');title.textContent='Weapon'+(owners.length>1?' · '+owners.length+' personnages':'');
 const help=document.createElement('p');help.className='notice';help.textContent='Change seulement l’arme : taille, prise, seconde main et animation suivent. Le soldat, ses scripts et sa place ne bougent pas.';section.append(title,help);
 const current=[...new Set(ids.map(id=>heldBy(state.entities,id,point)?.assetId||''))],row=document.createElement('label'),select=document.createElement('select');row.textContent='Weapon';select.setAttribute('aria-label','Weapon');
 if(current.length>1){const mixed=new Option('— différents —','?');mixed.disabled=true;select.append(mixed)}
 select.append(new Option('Rien',''));const groups=new Map();
 for(const asset of choices.filter(a=>holdPointOf(a)===point)){const role=asset.taxonomy?.role||asset.packName||'Autres';if(!groups.has(role)){const g=document.createElement('optgroup');g.label=FAMILIES[role]||role;groups.set(role,g);select.append(g)}groups.get(role).append(new Option(asset.nativePrefab.name,asset.id))}
 select.value=current.length>1?'?':current[0];
 select.onchange=()=>{
  if(select.value){const made=holdAsset(state.entities,ids,get3dAsset(select.value),state.nextId);state.nextId=made.nextId;replaceEntities(made.entities,'held-object')}
  else{const left=dropHeld(state.entities,ids,point);replaceEntities(left.entities,'held-object');state.selected=state.selected.filter(id=>!left.removed.has(id));if(!state.selected.length)state.selected=ids}
  record('Weapon : '+select.selectedOptions[0].textContent);notify();
 };
 row.append(select);section.append(row);
 // The animations come with the weapon; another set can be chosen (a heavy rifle held like a machine gun…).
 const library=owners.map(o=>o.animationSet?.library).find(Boolean),sets=library?animationSetsOf(library):[];
 if(sets.length){
  const line=document.createElement('label'),choice=document.createElement('select'),now=[...new Set(owners.map(o=>o.animationSet?.set||''))];line.textContent='Animations';choice.setAttribute('aria-label','Weapon Animations');
  if(now.length>1){const mixed=new Option('— différentes —','?');mixed.disabled=true;choice.append(mixed)}
  for(const [name,label] of sets)choice.append(new Option(label,name));choice.value=now.length>1?'?':now[0];
  choice.onchange=()=>{for(const o of owners)o.animationSet={library,set:choice.value};record('Weapon : animations '+choice.selectedOptions[0].textContent);notify()};line.append(choice);section.append(line);
 }
 root.append(section);
}
