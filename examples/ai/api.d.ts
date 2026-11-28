export interface AiApi {
 Set(key:'behavior',value:'idle'|'patrol'|'follow'|'guard'|'autonomous'):void;
 Set(key:'relation',value:'neutral'|'friendly'|'hostile'):void;
 Set(key:'enabled'|'pathfinding'|'requireLineOfSight',value:boolean):void;
 Set(key:'detection'|'attackRange'|'attackDamage'|'attackCooldown'|'speed'|'patrolRadius'|'fieldOfView'|'memoryDuration'|'searchDuration'|'pathCellSize'|'repathInterval'|'stoppingDistance',value:number):void;
 Get(key:'state'|'behavior'|'relation'|'faction'):string;
 Get(key:'enabled'|'pathfinding'|'requireLineOfSight'|'visible'|'detected'):boolean;
 Get(key:'targetId'|'followTargetId'|'awareness'|'speed'|'detection'|'attackRange'|'attackDamage'|'attackCooldown'|'patrolRadius'|'fieldOfView'|'memoryDuration'|'searchDuration'|'pathCellSize'|'repathInterval'|'stoppingDistance'):number;
 Faction(name:string):void;
 Target(id:number):void;
 Follow(id:number,stoppingDistance?:number):void;
 Patrol(x:number,y:number,radius:number):void;
 Stop():void;
}
export interface AiContext {AI:AiApi;fields:{targetId:number;speed:number;stoppingDistance:number};}
