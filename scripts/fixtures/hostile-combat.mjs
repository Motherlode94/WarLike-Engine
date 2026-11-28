import {defaultAi,defaultStats} from '../../js/core/gameplay-components.js';
// Acceptance-only actors: they run in the real editor/player, not in a parallel test loop.
export function hostileCombatActors({x=100,y=300,elevation=0}={}){
 const actor=(id,name,dx,dy,team,extra={})=>({id,name,type:'character',x:x+dx,y:y+dy,w:24,h:64,depth3d:24,elevation3d:elevation,collision3d:true,team,stats:defaultStats(),...extra});
 return [
  actor(8001,'Garde rouge',0,0,'red',{ai:{...defaultAi(),speed:0,patrolRadius:0,detection:160,attackRange:65,attackDamage:4,attackCooldown:1,requireLineOfSight:true,pathfinding:false}}),
  actor(8002,'Adversaire bleu',40,0,'blue'),
  actor(8003,'Allié rouge',0,70,'red'),
  actor(8004,'Adversaire désactivé',10,0,'blue',{enabled:false})
 ];
}
