import {state,notify,replaceEntities} from './state.js';
import {workspace} from './workspaces.js';
import {prefab3d} from '../assets/catalog-3d.js';
import {defaultController,defaultStats,defaultInventory} from './gameplay-components.js';
import {horror} from './horror-survival.js';
import {infectedVariantPreset} from './horror-infection-variants.js';
import {record} from './history.js';

export function loadHorror3dDemo(){
 if(state.playing)throw Error('Arrete Play avant de charger la scene.');
 if(workspace.mode!=='3d')throw Error('Ouvre un projet 3D dans le Hub.');
 const entities=[];let next=1;
 const add=(asset,name,x,y,props={})=>{
  const o=prefab3d(asset,next++,x,y);
  if(!o)throw Error('Asset absent: '+asset);
  Object.assign(o,{name,...props});entities.push(o);return o;
 };
 const player=add('character-hero','Survivant',110,140,{playable3d:true,controller3d:defaultController(),stats:defaultStats(),inventory:defaultInventory()});
 add('primitive-cube','Sol de la scène',20,20,{w:1200,h:16,depth3d:850,elevation3d:-.25,collision3d:true,solid3d:true,tags:['ai-walkable']});
 for(const [x,y,w,h] of [[20,20,1200,40],[20,20,40,850],[20,830,1200,40],[1180,20,40,850],[330,50,38,350],[570,450,38,380],[800,50,38,370]]){
  add('building-wall','Mur',x,y,{w,h,depth3d:40,collision3d:true});
 }
 const spawnInfected=(name,x,y,variant,health)=>{
  const stats=defaultStats();stats.health=health;stats.maxHealth=health;
  return add('character-zombie',name,x,y,{
   playable3d:false,behavior:'none',collision3d:true,solid3d:false,
   tags:['enemy','warlike-infected'],stats,...infectedVariantPreset(variant)
  });
 };
 spawnInfected('Traqueur · Échotraumatisé',940,590,'echo',110);
 spawnInfected('Marcheur · Infecté errant',405,725,'ordinary',85);
 spawnInfected('Rampant · Mutant souterrain',785,300,'burrower',60);
 for(const [x,y] of [[220,650],[720,630]])add('prop-container','Cachette',x,y,{collision3d:false,horrorHideConfig:{enabled:true,radius:105}});
 add('prop-crate','Generateur',990,170,{collision3d:false,sequence:{enabled:true,event:'interact',key:'e',radius:120,once:true,conditions:[],instructions:[{type:'setVariable',key:'powerRestored',value:1},{type:'message',value:'Electricite retablie !'}]}});
 add('prop-crate','Porte de sortie',1060,750,{collision3d:false,sequence:{enabled:true,event:'interact',key:'e',radius:120,conditions:[{type:'variable',key:'powerRestored',operator:'==',value:1}],instructions:[{type:'setVariable',key:'escaped',value:1},{type:'message',value:'Evasion reussie !'}],elseInstructions:[{type:'message',value:'Le courant est coupe.'}]}});
 replaceEntities(entities,'horror-pursuit-3d-demo');state.nextId=next;state.selected=[player.id];horror.enabled=true;
 const toggle=document.getElementById('horrorSurvivalToggle');if(toggle)toggle.checked=true;
 record('Scene Horror Pursuit 3D');notify();
}
