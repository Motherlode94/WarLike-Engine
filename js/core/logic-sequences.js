import {playSound,knownSound} from './audio.js';
import {playParticleSystem,stopParticleSystem,emitParticles} from './particle-system.js';
import {updateRtsEconomy,resetRtsEconomy,rtsQueueUnits,rtsCancelUnits,rtsGain,rtsTeamOf,rtsStock,rtsSupply,rtsHasTech} from './rts-economy.js';
import {updateRtsBuild,resetRtsBuild,rtsPlaceBuilding} from './rts-build.js';
import {updateRtsTech,resetRtsTech,rtsFindTech,rtsStartResearch} from './rts-tech.js';
import {fadeVolume,updateVolumeFades} from './volume.js';
import {updateWeather,publishSky,resetAtmosphere,setWeather,weatherOwner,weatherTypes,syncSkyClock} from './atmosphere.js';
import {lighting,periodAt} from './lighting.js';
import {updatePlatformerAction,resetPlatformerAction} from './platformer-action.js';
import {updateBattleRoyale,resetBattleRoyale} from './battle-royale.js';
import {updateSimulationFactory,resetSimulationFactory} from './simulation-factory.js';
import {updateFpsExtension,resetFpsExtension,fpsArmed,fpsActiveWeapon,fpsAddAmmo,fpsGiveWeapon,fpsSwitchWeapon,fpsReload,fpsHasWeapon,fpsStartWaves,fpsNotify,fpsPresetIds,fpsPresetLabel,fpsLoadoutOf,fpsAddGrenades} from './fps-extension.js';
import {raycastScene3d} from './collision-3d.js';
import {offerLink,resetLinkOffers} from './link-offers.js';
import {syncActiveHierarchy} from './active-hierarchy.js';
import {callAi,configureAi} from './ai-authoring.js';
import {inputActionPressed} from './input-actions.js';
import {combatAttack,combatReload,defaultCombat,claimCombatActor} from './combat-runtime.js';
import {resolveObjectReference} from './blueprint-ports.js';
import {compileGraph} from './blueprint-graph.js';
import {initializeBlueprintVariables} from './blueprint-variables.js';
import {typedValue,resolveBlueprintValue,resolveBlueprintAction} from './blueprint-data.js';
import {entitiesWithTag,countTag,MAX_TAG_TARGETS} from './object-tags.js';
import {blueprintDebugger,resetBlueprintDebugger,beforeBlueprintAction,afterBlueprintAction} from './blueprint-debugger.js';
import {questItemCount,consumeQuestItem,consumeHealingItem,transferInventoryItem} from './quest-inventory.js';
import {adventureTarget} from './adventure-runtime.js';
import {survivalToolStatus} from './survival-tools.js';
import {survivalAction,survivalMilestones} from './survival-runtime.js';
import {playAnimatorState,setAnimatorParameter} from './animator-graph.js';
import {castHeroPower,ensureHeroState,heroAbilities} from './superhero-runtime.js';
import {awardExperience,upgradeHeroSkill} from './rpg-progression.js';
import {emitFx} from './fx-runtime.js';
import {heroCenter} from './hero-movement.js';
import {interactSimulationNode,damageSimulationNode} from './simulation-nodes.js';
import {orderRtsMove,orderRtsGroup} from './rts-orders.js';
import {gameProject,safeKey} from './game-project.js';
import {resolveInputKeys} from './input-actions.js';
import {gameSession,resetGameSession,openGameDialogue,chooseGameDialogue,gameIsRunning,setGamePhase,setObjective,advanceObjective,completeObjective,startTimer,tickGameSession,saveGameSlot,queueLoadGame,hasGameSlot,captureGameSave,queueCheckpointRestore,queueScene,applySessionChange} from './game-session.js';
import {vehicleComponents,repairVehicle,refuelVehicle,setVehicleEngine,canDriveVehicle,setVehicleGear} from './vehicle-components.js';
import {fireVehicleWeapon} from './vehicle-weapons-3d.js';
import {currentVehicle,seatPlayerInVehicle,exitPlayerFromVehicle} from './vehicle.js';
import {currentVehicle3d,seatPlayerInVehicle3d,exitPlayerFromVehicle3d} from './vehicle-3d.js';
import {recordEngineEvent} from './engine-diagnostics.js';
import {coerceVariable} from './blueprint-graph.js';
import {horror,triggerHorrorJumpscare} from './horror-survival.js';
import {inventoryAdd,inventoryRemove,inventoryCount,equipItem,damage,setHealth,ensureAi} from './gameplay-components.js';
import {healthOf,sameFaction,isHostileTo} from './ai-perception.js';
import {updateEffectRenderers,resetEffectRenderers} from './effect-renderers.js';
import {resetPhysics2dUnity} from './physics-2d-unity.js';
import {updateStandardComponents,resetStandardComponents,playDirector,pauseDirector,stopDirector,directorState,skipDirector} from './unity-standard-components.js';
import {applyImpulse3d} from './physics-3d.js';
// WarLike Sequences — no-code event, branch, instruction and signal runtime.
// Independent of the legacy 2D Visual Logic component; works in either workspace.
export const sequenceEvents=['start','interact','enter','exit','keyDown','actionDown','actionHeld','actionUp','interval','signal','healthChanged','death','variableChanged','objectiveCompleted','timerExpired','triggerEnter2d','triggerStay2d','triggerExit2d','collisionEnter2d','collisionStay2d','collisionExit2d'];
sequenceEvents.push("damageReceived","healthRestored","revived");
// Game Creator–style triggers: On Update, On Key Up, On Become Visible / Invisible, On Director Stopped.
sequenceEvents.push("update","keyUp","becameVisible","becameInvisible","directorStopped");
export const sequenceConditions=['combatReady','combatAmmoAbove','combatManaAbove','dataBoolean','inventoryHasRoom','questItemAtLeast','survivalToolUsable','survivalToolDurabilityBelow','survivalMilestone','survivalPartyDefeated','survivalNeedBelow','survivalBuilt','survivalNightsAtLeast','animatorStateIs','heroEnergyAbove','heroPowerReady','heroFlightActive','rpgLevelAtLeast','heroReputationAtLeast','simulationPowered','simulationRescued','always','variable','localVariable','distanceLess','distanceGreater','objectEnabled','healthBelow','healthAbove','hasTag','tagCountAtLeast','tagNoneLeft','playerInVehicle','playerOnFoot','randomChance','inventoryHas','inventoryMissing','tagMissing','speedAbove','speedBelow','distanceToPointLess','distanceToPointGreater','horrorThreatAbove','horrorFearAbove','gameTimeAbove','objectType','entityExists','aiStateIs','aiAwarenessAbove','aiCanSeeTarget','aiHasTarget','sameFaction','isHostile','weaponAmmoAbove','weaponReady','vehicleDriveable','vehicleFuelBelow','vehicleHealthBelow','vehicleHasDriver','objectiveActive','objectiveComplete','timerRunning','timerExpired','gamePhaseIs','saveExists'];
// Game Creator–style conditions (Has Component, Is Player, Is Key Pressed, Compare Distance…).
sequenceConditions.push('hasComponent','isVisible','isPlayer','keyHeld','distanceToObjectLess','distanceToObjectGreater','directorPlaying','aboveElevation','rtsStockAtLeast','rtsSupplyAvailable','rtsHasTech','fpsAmmoAtLeast','fpsHasWeapon');
export const sequenceInstructions=['enterVehicle','exitVehicle','skipDirector','setAiBehavior','setAiRelation','setAiSpeed','followAiTarget','stopAi','combatMelee','combatFire','combatCast','combatReload','callFunction','returnFunction','consumeQuestItem','repairSurvivalTool','survivalInteract','craftSurvivalItem','consumeSurvivalItem','playAnimatorState','setAnimatorParameter','emitOwnedFx','castHeroPower','restoreHeroEnergy','giveExperience','upgradeHeroSkill','emitFx','repairSimulationNode','rtsOrder','message','setVariable','addVariable','setLocal','addLocal','wait','moveObject','teleportObject','setColor','enableObject','setHealth','addHealth','setAnimation','setBehavior','emitSignal','destroyObject','giveItem','removeItem','equipItem','consumeHealingItem','transferItem','damageObject','healObject','setTag','removeTag','setSpeed','addSpeed','setPosition','setRotation','setScale','setVisibility','setCollision','setObjective','completeObjective','setCheckpoint','setTeam','setScore','addScore','setFuel','addFuel','setHunger','addHunger','setThirst','addThirst','setStamina','addStamina','setFear','setThreat','setLight','setAudio','setVehicleState','setAiState','setAiFaction','setAiTarget','setAiDetection','setAiAttackRange','setAiPatrolPoint','setWeaponAmmo','addWeaponAmmo','reloadWeapon','setWeaponDamage','fireVehicleWeapon','repairVehicle','refuelVehicle','setVehicleEngine','setVehicleGear','setVehicleWeapon','clearAiTarget','setAiEnabled','setAiLineOfSight','setAiFieldOfView','setAiMemory','setAiSearchDuration','branch','addObjectiveProgress','startTimer','stopTimer','saveGame','loadGame','restoreCheckpoint','loadScene','winGame','loseGame','pauseGame','resumeGame','showDialogue','closeDialogue','spawnObject'];
// Game Creator–style instructions (Transform, Physics, Debug, Flow) and Timeline control.
sequenceInstructions.push('openLink','playSound','playVideo','pauseVideo','stopVideo','lookAtObject','rotateBy','translateBy','toggleVisibility','toggleActive','addForce','setVelocity','debugLog','waitRandom','restartSequence','stopSequence','playDirector','pauseDirector','stopDirector','playParticles','stopParticles','emitParticles','rtsTrain','rtsCancelTrain','rtsAddResource','rtsResearch','rtsBuild','volumeWeight','weatherSet','timeSet','fpsGiveAmmo','fpsGiveWeapon','fpsSwitchWeapon','fpsReload','fpsStartWaves','fpsGiveGrenades');
export const newSequence=()=>({enabled:true,event:'interact',key:'e',radius:96,interval:2,signal:'',once:false,conditions:[],instructions:[{type:'message',value:'Bienvenue !'}]});
export const sequenceRuntime={globals:{},messages:[],time:0,pressed:new Set(),inside:new Set(),fired:new Set(),cooldowns:new Map(),jobs:[],signals:[],trace:[],errors:[],observed:new Map(),interactions:[],signalActors:new Map()};
const number=(n,def=0)=>Number.isFinite(Number(n))?Number(n):def;
const MAX_ACTIONS=256,MAX_SIGNALS=64,MAX_JOBS=100;
const distance=(a,b)=>Math.hypot((number(a.x)+number(a.w)/2)-(number(b.x)+number(b.w)/2),(number(a.y)+number(a.h)/2)-(number(b.y)+number(b.h)/2));
const safeSteps=steps=>Array.isArray(steps)?steps.slice(0,MAX_ACTIONS):[];
const safeConditions=conditions=>Array.isArray(conditions)?conditions.slice(0,MAX_ACTIONS):[];
let initializedBlueprints=new WeakSet();
// FPS extension: the object when it carries a weapon, else the player.
const fpsOwner=(object,ctx)=>fpsArmed(object)?object:fpsArmed(ctx?.player)?ctx.player:null;
const fpsClock=owner=>fpsLoadoutOf(owner)?.time;
const fpsRequired='Arme FPS requise (« FPS · Arme » sur la cible ou le joueur)';
export function resetSequences(){resetRtsEconomy();resetFpsExtension();resetRtsBuild();resetRtsTech();resetAtmosphere();resetPlatformerAction();resetBattleRoyale();resetSimulationFactory();resetLinkOffers();initializedBlueprints=new WeakSet();resetStandardComponents();resetEffectRenderers();resetPhysics2dUnity();resetBlueprintDebugger();sequenceRuntime.globals={};sequenceRuntime.messages=[];sequenceRuntime.time=0;sequenceRuntime.pressed.clear();sequenceRuntime.inside.clear();sequenceRuntime.fired.clear();sequenceRuntime.cooldowns.clear();sequenceRuntime.jobs=[];sequenceRuntime.signals=[];sequenceRuntime.trace=[];sequenceRuntime.errors=[];sequenceRuntime.observed.clear();sequenceRuntime.interactions=[];sequenceRuntime.signalActors.clear();resetGameSession();for(const v of gameProject.variables)if(safeKey(v.name))sequenceRuntime.globals[v.name]=coerceVariable(v.type,v.value)}
const signalListeners=new Set();
/** Observes every signal emitted (WarScript events, tools); returns the function that stops observing. */
export const addSequenceSignalListener=listener=>{signalListeners.add(listener);return ()=>signalListeners.delete(listener)};
export const emitSequenceSignal=(name,actorId=null)=>{const key=String(name||'').slice(0,60);if(sequenceRuntime.signals.length<MAX_SIGNALS){sequenceRuntime.signals.push(key);if(Number.isSafeInteger(actorId))sequenceRuntime.signalActors.set(key,actorId)}for(const listener of signalListeners)try{listener(key,actorId)}catch(error){console.warn('[WarLike] signal',error)}};
export function queueSequenceInteraction(actorId,targetId){if(![actorId,targetId].every(id=>Number.isSafeInteger(id)&&id>0)||sequenceRuntime.interactions.length>=8)return false;sequenceRuntime.interactions.push({actorId,targetId});return true}
export function chooseSequenceDialogue(index,options={}){if(!gameIsRunning())return false;const owner=gameSession.dialogue?.actorId,signals=chooseGameDialogue(index,options);if(!signals)return false;for(const signal of signals)emitSequenceSignal(signal,owner);return true}
export function sequenceEntries(owner){
 const entries=owner.sequence&&typeof owner.sequence==='object'?[{key:owner.id,sequence:owner.sequence}]:[];
 if(Array.isArray(owner.sequences))owner.sequences.slice(0,32).forEach((sequence,i)=>{if(sequence&&typeof sequence==='object')entries.push({key:owner.id+':extra:'+i,sequence})});
 // A component owns a serializable copy of an existing WarNode sequence.
 // Stable instance IDs keep pending jobs separate when attachments are reordered.
 const seen=new Set();
 if(Array.isArray(owner.blueprintComponents))for(const component of owner.blueprintComponents.slice(0,32)){
  if(!component||typeof component.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(component.id)||seen.has(component.id))continue;
  seen.add(component.id);
  if(component.enabled===false||!component.sequence||typeof component.sequence!=='object')continue;
  entries.push({key:owner.id+':blueprint:'+component.id,sequence:component.sequence});
 }
 return entries;
}
const jobSequence=(owner,job)=>sequenceEntries(owner).find(entry=>entry.key===(job.sequenceKey??owner.id))?.sequence;
export const conditionsPass=(conditions,owner,ctx,mode='all')=>mode==='any'?safeConditions(conditions).some(c=>c&&conditionPass(c,owner,ctx)):safeConditions(conditions).every(c=>c&&conditionPass(c,owner,ctx));
function traceAction(job,action,status='ok',message=''){
 const rt=sequenceRuntime;rt.trace.push({time:rt.time,objectId:job.objectId,sequenceKey:job.sequenceKey,functionId:job.frames?.at(-1)?.id||null,type:action.type,nodeId:action._nodeId||null,status,message});
 if(rt.trace.length>160)rt.trace.shift();
 if(status==='error'){rt.errors.push(rt.trace.at(-1));if(rt.errors.length>40)rt.errors.shift();gameSession.notice=message;gameSession.revision++}
}
// Vehicle commands act on the player, even when a Timeline signal (whose actor
// is the Director) started the sequence.
const isPlayerActor=o=>!!o&&(o.type==='player'||o.playable3d===true||!!o.controller3d||!!o.controller2d);
function drivingActor(ctx){return isPlayerActor(ctx.player)?ctx.player:(ctx.entities||[]).find(o=>isPlayerActor(o)&&o.enabled!==false)||null}
export function resolveSequenceTarget(step,owner,ctx){
 if(step.targetRef){try{return resolveObjectReference(step.targetRef,ctx)}catch{return null}}
 if(step.targetRole==='player')return ctx.player||null;
 // A group as the subject of a condition: its first member still in play. Actions reach every member (see execute).
 if(step.targetRole==='tag')return entitiesWithTag(ctx.entities,step.targetTag,{activeOnly:true})[0]||null;
 if(step.targetId!=null&&step.targetId!==''&&number(step.targetId)>0)return (ctx.entities||[]).find(entity=>entity.id===number(step.targetId))||null;
 return owner;
}
export function conditionPass(c,o,ctx){
 try{c=resolveBlueprintAction(c,{globals:sequenceRuntime.globals,locals:o.sequenceLocal||{},parameters:ctx.parameters||{},entities:ctx.entities,owner:o,player:ctx.player})}catch(error){if(!sequenceRuntime.errors.some(e=>e.objectId===o.id&&e.message===error.message))traceAction({objectId:o.id,sequenceKey:o.id},c,'error',error.message);return false}
 const target=resolveSequenceTarget(c,o,ctx);
 const inventoryTarget=c.targetRole||c.targetId?target:ctx.player;
 const compare=(a,b,op)=>op==='>'?number(a)>number(b):op==='<'?number(a)<number(b):op==='>='?number(a)>=number(b):op==='<='?number(a)<=number(b):op==='!='?String(a)!==String(b):String(a)===String(b);
 let pass=false;
 switch(c.type){
 case 'combatReady':pass=!!target&&healthOf(target)>0&&target.enabled!==false&&!(target.combatState?.cooldown>0)&&!(target.combatState?.reloadRemaining>0);break;
 case 'combatAmmoAbove':pass=!!target&&number(target?.combatState?.ammo,target?.combat?.initialAmmo??12)>number(c.value,0);break;
 case 'combatManaAbove':pass=!!target&&number(target?.combatState?.mana,target?.combat?.initialMana??100)>number(c.value,0);break;
 case 'dataBoolean':pass=typedValue('boolean',c.value);break;
 case 'questItemAtLeast':pass=questItemCount(ctx.entities||[],String(c.key||''))>=Math.max(1,number(c.value,1));break;
 case 'survivalToolUsable':pass=survivalToolStatus(target,c.key)?.usable===true;break;
 case 'survivalToolDurabilityBelow':{const tool=survivalToolStatus(target,c.key);pass=!!tool?.owned&&tool.durability/tool.maxDurability*100<number(c.value,25);break}
 case 'survivalNeedBelow':pass=!!target?.survivalState&&['food','water','rest','warmth'].includes(c.key)&&number(target.survivalState[c.key],100)<number(c.value,20);break;
 case 'survivalMilestone':pass=survivalMilestones(ctx.entities||[],{mode:ctx.mode||'2d'})[c.key]===true;break;
 case 'survivalPartyDefeated':pass=survivalMilestones(ctx.entities||[]).defeated;break;
 case 'survivalBuilt':pass=number(target?.survivalState?.builds?.[c.key])>0;break;
 case 'survivalNightsAtLeast':pass=number(target?.survivalState?.nights)>=number(c.value,1);break;
 case 'animatorStateIs':pass=target?._animatorFrame?.stateId===String(c.value);break;
 case 'heroEnergyAbove':pass=!!target?.superhero&&number(target.heroState?.energy,target.superhero.maxEnergy)>=number(c.value,25);break;
 case 'heroPowerReady':{const def=Object.hasOwn(heroAbilities,String(c.value))?heroAbilities[String(c.value)]:null;pass=!!target?.superhero&&target.superhero.enabled!==false&&!!def&&number(target.heroState?.energy,target.superhero.maxEnergy)>=def.cost&&number(target.heroState?.cooldowns?.[c.value])<=0;break}
 case 'heroFlightActive':pass=target?.heroState?.flight===true;break;
 case 'rpgLevelAtLeast':pass=number(target?.rpgProgression?.level,1)>=number(c.value,1);break;
 case 'heroReputationAtLeast':pass=number(target?.heroState?.reputation)>=number(c.value,1);break;
 case 'simulationPowered':pass=target?.simulationNode?.enabled===true&&target.simulationNode.powered===true;break;
 case 'simulationRescued':pass=target?.simulationNode?.rescued===true;break;
 case 'always':pass=true;break;
 case 'objectiveActive':pass=gameSession.objectives[c.key]?.status==='active';break;
 case 'objectiveComplete':pass=gameSession.objectives[c.key]?.status==='complete';break;
 case 'timerRunning':pass=!!gameSession.timers[c.key]&&!gameSession.timers[c.key].expired;break;
 case 'timerExpired':pass=gameSession.timers[c.key]?.expired===true;break;
 case 'gamePhaseIs':pass=gameSession.phase===String(c.value);break;
 case 'saveExists':pass=hasGameSlot(ctx,c.key||'quick');break;
 case 'variable':pass=compare(sequenceRuntime.globals[c.key],c.value,c.operator||'==');break;
 // RTS extension: stock and population of the team of the tested object.
 case 'rtsStockAtLeast':pass=rtsStock(sequenceRuntime.globals,rtsTeamOf(target||o),String(c.key||'gold'))>=number(c.value);break;
 case 'rtsHasTech':pass=!!String(c.key||'').trim()&&rtsHasTech(sequenceRuntime.globals,rtsTeamOf(target||o),String(c.key));break;
 case 'rtsSupplyAvailable':{const supply=rtsSupply(ctx.entities,rtsTeamOf(target||o));pass=supply.cap<=0||supply.used+Math.max(1,number(c.value,1))<=supply.cap;break}
 // FPS extension: weapon in hand of the tested object, or of the player when it carries none.
 case 'fpsAmmoAtLeast':{const weapon=fpsActiveWeapon(fpsOwner(target||o,ctx));pass=!!weapon&&weapon.ammo>=number(c.value);break}
 case 'fpsHasWeapon':pass=fpsHasWeapon(fpsOwner(target||o,ctx),String(c.key||'shotgun'));break;
 case 'localVariable':pass=compare(o.sequenceLocal?.[c.key],c.value,c.operator||'==');break;
 case 'distanceLess':pass=!!ctx.player&&distance(o,ctx.player)<Math.max(0,number(c.value,96));break;
 case 'distanceGreater':pass=!!ctx.player&&distance(o,ctx.player)>Math.max(0,number(c.value,96));break;
 case 'healthBelow':pass=!!target&&healthOf(target)<number(c.value,50);break;
 case 'healthAbove':pass=!!target&&healthOf(target)>number(c.value,50);break;
 case 'tagCountAtLeast':pass=countTag(ctx.entities,String(c.key??''))>=number(c.value,1);break;
 case 'tagNoneLeft':pass=countTag(ctx.entities,String(c.key??''))===0;break;
 case 'hasTag':pass=Array.isArray(o.tags)&&o.tags.includes(String(c.value??''));break;
 case 'playerInVehicle':pass=!!ctx.player?._hiddenInVehicle;break;
 case 'playerOnFoot':pass=!!ctx.player&&!ctx.player._hiddenInVehicle;break;
 case 'randomChance':pass=Math.random()<Math.max(0,Math.min(1,number(c.value,.5)));break;
 case 'objectEnabled':pass=o.sequenceEnabled!==false;break;
 case 'inventoryHasRoom':{const inv=inventoryTarget?.inventory;pass=!!inv&&Array.isArray(inv.items)&&(inv.items.some(item=>item.id===c.key&&number(item.count)>0)||inv.items.length<Math.max(1,number(inv.capacity,16)));break}
 case 'inventoryHas':pass=inventoryCount(inventoryTarget,c.key)>=Math.max(1,number(c.value,1));break;
 case 'inventoryMissing':pass=inventoryCount(inventoryTarget,c.key)<Math.max(1,number(c.value,1));break;
 case 'tagMissing':pass=!Array.isArray(o.tags)||!o.tags.includes(String(c.value??''));break;
 case 'speedAbove':pass=number(o.aiSpeed??o.maxSpeed)>number(c.value);break;
 case 'speedBelow':pass=number(o.aiSpeed??o.maxSpeed)<number(c.value);break;
 case 'distanceToPointLess':pass=Math.hypot(number(o.x)-number(c.x),number(o.y)-number(c.y))<number(c.value,100);break;
 case 'distanceToPointGreater':pass=Math.hypot(number(o.x)-number(c.x),number(o.y)-number(c.y))>number(c.value,100);break;
 case 'horrorThreatAbove':pass=number(horror.threat)>number(c.value,.5);break;
 case 'horrorFearAbove':pass=number(horror.fear)>number(c.value,50);break;
 case 'gameTimeAbove':pass=number(sequenceRuntime.time)>number(c.value,10);break;
 case 'objectType':pass=String(o.type)===String(c.value);break;
 case 'aiStateIs':pass=!!target&&String(target.ai?.state||target.horrorAI?.state||target.behavior||'idle')===String(c.value);break;
 case 'aiCanSeeTarget':pass=target?.ai?.visible===true;break;
 case 'aiHasTarget':pass=target?.ai?.targetId!=null;break;
 case 'aiAwarenessAbove':pass=number(target?.horrorAI?.awareness??target?.ai?.awareness)>number(c.value,.5);break;
 case 'sameFaction':pass=sameFaction(target,ctx.player);break;
 case 'isHostile':pass=isHostileTo(target,ctx.player,ctx.player);break;
 case 'weaponAmmoAbove':pass=number(o.weaponSystem?.ammo)>number(c.value,0);break;
 case 'weaponReady':pass=number(o.weaponSystem?.ammo)>0&&number(o.weaponSystem?.cooldown)<=0;break;
 case 'vehicleDriveable':pass=!!o.vehicleSystems&&canDriveVehicle(o);break;
 case 'vehicleFuelBelow':pass=number(o.vehicleSystems?.fuel?.amount,100)<number(c.value,25);break;
 case 'vehicleHealthBelow':pass=number(o.vehicleSystems?.engine?.health,100)<number(c.value,50);break;
 case 'vehicleHasDriver':pass=o.vehicleSystems?.seats?.driverId!=null;break;
 case 'hasComponent':pass=!!target&&safeKey(String(c.value||''))&&(c.value==='sequence'?!!target.sequence:target[String(c.value)]!=null&&target[String(c.value)]!==false);break;
 case 'isVisible':pass=!!target&&target.visible!==false&&target.sequenceEnabled!==false&&!target._sequenceDestroyed;break;
 case 'isPlayer':pass=!!target&&target===ctx.player;break;
 case 'keyHeld':pass=(ctx.keys instanceof Set)&&ctx.keys.has(String(c.key||'space').toLowerCase()==='space'?' ':String(c.key||'').toLowerCase());break;
 case 'distanceToObjectLess':case 'distanceToObjectGreater':{const other=c.otherRole==='player'||!(number(c.otherId)>0)?ctx.player:(ctx.entities||[]).find(e=>e.id===number(c.otherId));const d=other&&target?distance(target,other):Infinity;pass=!!other&&!!target&&(c.type==='distanceToObjectLess'?d<number(c.value,96):d>number(c.value,96));break}
 case 'directorPlaying':pass=!!target?.playableDirector&&directorState(target).playing===true;break;
 case 'aboveElevation':pass=!!target&&number(target.elevation3d)>number(c.value,0);break;
 case 'entityExists':pass=(ctx.entities||[]).some(entity=>entity.id===number(c.value)||entity.name===String(c.value));break;
 default:pass=false;
 }
 return c.negate?!pass:pass;
}
export function chooseSequenceBranch(sequence,obj,ctx){
 if(!Array.isArray(sequence.branches)||!sequence.branches.length)return safeSteps(sequence.instructions);
 for(const branch of sequence.branches.slice(0,MAX_ACTIONS)){if(!branch||typeof branch!=='object')continue;if(conditionsPass(branch.conditions,obj,ctx,branch.conditionMode))return safeSteps(branch.instructions)}
 return safeSteps(sequence.elseInstructions);
}
const scopeFor=(job,owner,ctx={})=>({entities:ctx.entities,owner,player:ctx.player,globals:sequenceRuntime.globals,locals:job.frames?.at(-1)?.locals||owner.sequenceLocal||{},parameters:job.frames?.at(-1)?.parameters||{}});
function writeVariable(store,key,value,definitions,add=false){
 const type=definitions?.find(v=>v.name===key)?.type;
 if(add){if(type&&type!=='number')throw Error(key+' : addition réservée aux nombres.');value=number(store[key])+number(type?typedValue('number',value,key):value)}
 store[key]=type?typedValue(type,value,key):structuredClone(value);
}
function finishFunction(job,value,owner){
 const frame=job.frames?.at(-1);if(!frame)throw Error('Retour en dehors d’une fonction.');
 const result=frame.returnType==='void'?undefined:typedValue(frame.returnType,value,'Retour de '+frame.id);
 job.frames.pop();job.steps=frame.steps;job.index=frame.index;
 if(frame.resultKey&&frame.returnType!=='void'){if(!safeKey(frame.resultKey))throw Error('Nom de résultat invalide.');const local=job.frames?.at(-1)?.locals||(owner.sequenceLocal??={});const types=job.frames?.at(-1)?.localTypes||(owner.sequenceLocalTypes??={});writeVariable(local,frame.resultKey,result,types[frame.resultKey]?[{name:frame.resultKey,type:types[frame.resultKey]}]:[]);types[frame.resultKey]=frame.returnType}
}
function execute(job,ctx,actionsLeft){
 if(job.playerId!=null){const player=ctx.entities.find(o=>o.id===job.playerId);if(!player){job.index=job.steps.length;return 0}ctx={...ctx,player}}
 const rt=sequenceRuntime,entity=ctx.entities.find(o=>o.id===job.objectId);
 if(!entity||!jobSequence(entity,job)||jobSequence(entity,job)?.enabled===false||entity.enabled===false||entity.sequenceEnabled===false||entity._sequenceDestroyed){job.index=job.steps.length;return 0}
 let count=0;
 while(job.index<job.steps.length&&count<actionsLeft){
  if(gameSession.phase!=='playing'&&!job.runWhenPaused)return count;
  const raw=job.steps[job.index];
  if(raw?.type==='_functionEnd'){job.index++;try{finishFunction(job,undefined,entity)}catch(error){traceAction(job,raw,'error',error.message);job.steps=[];job.index=0}continue}
  const debugGraph=job.frames?.length?gameProject.functions.find(f=>f.id===job.frames.at(-1).id)?.graph:jobSequence(entity,job)?.graph;
  if(beforeBlueprintAction(job,raw,entity,{graph:debugGraph}))return count;
  job.index++;count++;let a;try{a=resolveBlueprintAction(raw,scopeFor(job,entity,ctx))}catch(error){traceAction(job,raw,'error',error.message);if(afterBlueprintAction(job,entity))return count;continue}
  if(!a||a.disabled||typeof a.type!=='string')continue;
  recordEngineEvent('blueprint',String(a.type)+' · '+String(entity.name||entity.id));
  const key=String(a.key||'score').slice(0,60),val=a.value;
  if(!safeKey(key)){traceAction(job,a,'error','Nom de variable réservé ou invalide');continue}
  // Target « every object with a tag »: the action is replaced by one copy per member, each aimed at
  // that member by ID, and they run next in scene order. An empty group is not an error: nothing to do.
  if(a.targetRole==='tag'){
   const members=entitiesWithTag(ctx.entities,a.targetTag,{activeOnly:true}).slice(0,MAX_TAG_TARGETS);
   traceAction(job,a);
   job.steps.splice(job.index,0,...members.map(member=>{const copy=structuredClone(raw);delete copy.targetRole;delete copy.targetTag;delete copy.targetRef;copy.targetId=member.id;return copy}));
   continue;
  }
  const targetObject=resolveSequenceTarget(a,entity,ctx);
  if(!targetObject){traceAction(job,a,'error','Objet cible introuvable');continue}
  traceAction(job,a);
  try{switch(a.type){
  case 'combatMelee':case 'combatFire':case 'combatCast':case 'combatReload':{
   const mode=ctx.mode||'2d',aim=number(a.aimId,0)>0?ctx.entities.find(o=>o.id===number(a.aimId)):null,context={...ctx,mode,playing:ctx.playing&&gameIsRunning(),aim:aim?heroCenter(aim,mode):null,targetId:aim?.id};
   const kind=a.type==='combatFire'?'firearm':a.type==='combatCast'?'magic':'melee',profile={...defaultCombat(kind),...Object.fromEntries(Object.keys(defaultCombat(kind)).filter(k=>a[k]!==undefined).map(k=>[k,a[k]])),mode:kind};
   const result=a.type==='combatReload'?combatReload(targetObject,context):combatAttack(targetObject,context,profile);
   if(a.resultVariable){if(!safeKey(a.resultVariable))throw Error('Variable résultat Combat invalide');rt.globals[a.resultVariable]=result.ok;}
   if(!result.ok&&result.reason==='invalid-profile')throw Error('Configuration de combat invalide');break;
  }
  case 'callFunction':{
   const f=gameProject.functions?.find(f=>f.id===a.functionId);if(!f)throw Error('Fonction introuvable : '+String(a.functionId));
   job.frames??=[];if(job.frames.length>=16)throw Error('16 appels imbriqués maximum.');
   if(job.frames.some(frame=>frame.id===f.id))throw Error('Appel récursif interdit : '+f.id);
   const parameters={},scope=scopeFor(job,entity,ctx);for(const p of f.parameters||[]){if(!safeKey(p.name))throw Error('Paramètre invalide.');parameters[p.name]=typedValue(p.type,resolveBlueprintValue(Object.hasOwn(a.arguments||{},p.name)?a.arguments[p.name]:p.value,scope),p.name)}
   const steps=f.graph?compileGraph(f.graph,{nodeIds:true}).instructions:structuredClone(f.instructions||[]);if(steps.length>256)throw Error('Fonction trop longue.');
   job.frames.push({id:f.id,parameters,locals:{},localTypes:{},returnType:f.returnType||'void',resultKey:a.resultKey,steps:job.steps,index:job.index});job.steps=[...steps,{type:'_functionEnd'}];job.index=0;break;
  }
  case 'returnFunction':finishFunction(job,val,entity);break;
  case 'consumeQuestItem':if(!consumeQuestItem(ctx.entities,key,number(val,1))){traceAction(job,a,'error','Objet de quête manquant.');job.index=job.steps.length;return count}break;
  case 'repairSurvivalTool':survivalAction(targetObject,'repair:'+String(val||'axe'),ctx.entities,{mode:ctx.mode||'2d'});break;
  case 'survivalInteract':survivalAction(targetObject,'gather',ctx.entities,{mode:ctx.mode||'2d'});break;
  case 'craftSurvivalItem':survivalAction(targetObject,'craft:'+String(val||'campfire'),ctx.entities,{mode:ctx.mode||'2d',allocateId:ctx.allocateId});break;
  case 'consumeSurvivalItem':survivalAction(targetObject,String(val||'drink'),ctx.entities,{mode:ctx.mode||'2d'});break;
  case 'playAnimatorState':playAnimatorState(targetObject,String(val||'motion'),number(a.duration,1));break;
  case 'setAnimatorParameter':setAnimatorParameter(targetObject,String(a.key||''),a.valueType==='boolean'?val===true||val==='true':a.valueType==='string'?String(val):number(val));break;
  case 'emitOwnedFx':if(targetObject.fxEmitter)emitFx(targetObject.fxEmitter.kind,heroCenter(targetObject,ctx.mode||'2d'),{...targetObject.fxEmitter,mode:ctx.mode||'2d',count:Math.max(1,Math.min(120,number(val,24))),ownerId:targetObject.id});break;
  case 'castHeroPower':{const result=castHeroPower(targetObject,String(val||'bolt'),{...ctx,mode:ctx.mode|| (targetObject.type==='mesh3d'?'3d':'2d'),yaw:ctx.player===targetObject?ctx.yaw:null});if(!result.ok)rt.messages.push({text:result.reason,ttl:2});break}
  case 'restoreHeroEnergy':if(targetObject.superhero){const s=ensureHeroState(targetObject);s.energy=Math.max(0,Math.min(targetObject.superhero.maxEnergy,s.energy+number(val,25)))}break;
  case 'giveExperience':awardExperience(targetObject,number(val,25));break;
  case 'upgradeHeroSkill':upgradeHeroSkill(targetObject,String(val||'power'));break;
  case 'emitFx':emitFx(String(val||'energy'),heroCenter(targetObject,ctx.mode|| (targetObject.type==='mesh3d'?'3d':'2d')),{mode:ctx.mode|| (targetObject.type==='mesh3d'?'3d':'2d'),color:a.color,scale:Math.max(.1,Math.min(8,number(a.scale,1))),count:24,ring:true});break;
  case 'repairSimulationNode':{const result=interactSimulationNode(ctx.player,targetObject,{mode:ctx.mode||'2d'});rt.messages.push({text:result.reason,ttl:2});break}
  case 'rtsOrder':if(val==='move')orderRtsMove(ctx.entities,[targetObject.id],{x:number(a.x),y:number(a.y)});else orderRtsGroup(ctx.entities,[targetObject.id],String(val||'follow'),a.key&&a.key!=='player'?number(a.key):ctx.player?.id);break;
  case 'message':rt.messages.push({text:String(val||'Action exécutée').slice(0,160),ttl:3});break;
  // Plays a one-shot sound (synthesized tone or recorded asset). Silent until the player has interacted (browser rule).
  case 'playSound':{const name=String(val||'').trim();if(!knownSound(name))throw Error('Son inconnu : '+(name||'(vide)'));playSound(name,{gain:Number.isFinite(Number(a.gain))?Math.max(0,Math.min(2,Number(a.gain))):1});rt.sounds=(rt.sounds||0)+1;break}
  // Offers a web link: the player opens it (click or O). https only; the host is shown.
  case 'openLink':{const offer=offerLink(val,{label:a.label});if(!offer)throw Error('Lien web invalide : adresse https requise');rt.messages.push({text:('Lien · '+offer.host+' — touche O pour ouvrir').slice(0,160),ttl:4});break}
  case 'setVariable':writeVariable(rt.globals,key,val??0,[...gameProject.variables,...(jobSequence(entity,job)?.graph?.variables||[])]);break;
  case 'addVariable':writeVariable(rt.globals,key,val,[...gameProject.variables,...(jobSequence(entity,job)?.graph?.variables||[])],true);break;
  case 'setLocal':{const frame=job.frames?.at(-1),locals=frame?.locals||(entity.sequenceLocal??={}),types=frame?.localTypes||(entity.sequenceLocalTypes??={});const type=types[key]||a.valueType;writeVariable(locals,key,val??0,type?[{name:key,type}]:[]);if(type)types[key]=type;break}
  case 'addLocal':{const frame=job.frames?.at(-1),locals=frame?.locals||(entity.sequenceLocal??={}),types=frame?.localTypes||entity.sequenceLocalTypes||{};writeVariable(locals,key,val,types[key]?[{name:key,type:types[key]}]:[],true);break}
  case 'moveObject':{const target=targetObject;target.x+=number(a.x);target.y+=number(a.y);break}
  case 'teleportObject':{const target=targetObject;target.x=number(a.x,target.x);target.y=number(a.y,target.y);break}
  case 'giveItem':{const target=targetObject;inventoryAdd(target,key,Math.max(1,number(val,1)));break}
  case 'removeItem':{const target=targetObject;inventoryRemove(target,key,Math.max(1,number(val,1)));break}
  case 'consumeHealingItem':{rt.globals.lastItemActionSucceeded=consumeHealingItem(targetObject,key,number(val,25));break}
  case 'transferItem':{const source=a.sourceId?ctx.entities.find(o=>o.id===number(a.sourceId)):entity;rt.globals.lastItemActionSucceeded=transferInventoryItem(source,targetObject,key,number(val,1));break}
  case 'equipItem':{const target=targetObject;equipItem(target,key,a.slot||'weapon');break}
  case 'damageObject':{const target=targetObject;if(target.simulationNode?.kind==='destructible')damageSimulationNode(target,number(val,10),ctx.player,{mode:ctx.mode||'2d'});else damage(target,number(val,10));break}
  case 'healObject':{const target=targetObject;setHealth(target,healthOf(target)+Math.max(0,number(val,10)));break}
  case 'setHealth':{const target=targetObject;setHealth(target,number(val,100));break}
  case 'addHealth':{const target=targetObject;setHealth(target,healthOf(target)+number(val));break}
  case 'setAnimation':{const target=targetObject;target.animation=String(val||'idle').slice(0,64);break}
  case 'setBehavior':{const target=targetObject;const behavior=String(val||'none');if(['none','patrol','chase','guard','wander','flee','follow'].includes(behavior))target.behavior=behavior;break}
  case 'setColor':if(/^#[a-f0-9]{6}$/i.test(String(val))){entity.color=val;entity.colorCustomized=true}break;
  case 'enableObject':{const target=targetObject;target.sequenceEnabled=val!==false&&String(val)!=='false';break}
  case 'emitSignal':if(horror.enabled&&String(val||key)==='horror:jumpscare')triggerHorrorJumpscare();emitSequenceSignal(val||key,ctx.player?.id);break;
  case 'destroyObject':targetObject._sequenceDestroyed=true;break;
  case 'setTag':targetObject.tags=Array.from(new Set([...(Array.isArray(targetObject.tags)?targetObject.tags:[]),String(val??key).slice(0,60)]));break;
  case 'removeTag':targetObject.tags=(targetObject.tags||[]).filter(tag=>tag!==String(val??key));break;
  case 'setSpeed':targetObject.aiSpeed=Math.max(0,number(val,65));if(targetObject.ai)targetObject.ai.speed=targetObject.aiSpeed;break;
  case 'addSpeed':targetObject.aiSpeed=Math.max(0,number(targetObject.ai?.speed??targetObject.aiSpeed,65)+number(val));if(targetObject.ai)targetObject.ai.speed=targetObject.aiSpeed;break;
  case 'setPosition':targetObject.x=number(a.x,targetObject.x);targetObject.y=number(a.y,targetObject.y);break;
  case 'setRotation':targetObject.rotation=number(val);break;
  case 'setScale':targetObject.scale=Math.max(.01,number(val,1));break;
  case 'setVisibility':targetObject.visible=val!==false&&String(val)!=='false';break;
  case 'setCollision':targetObject.collision3d=val!==false&&String(val)!=='false';if(targetObject.collider2d)targetObject.collider2d.enabled=targetObject.collision3d;break;
  case 'setObjective':setObjective(key,val,a.total);rt.globals['objective:'+key]=0;rt.messages.push({text:String(val||key).slice(0,160),ttl:3});break;
  case 'completeObjective':{const previous=gameSession.objectives[key]?.status;if(!gameSession.objectives[key])setObjective(key,key);completeObjective(key);rt.globals['objective:'+key]=1;if(previous!=='complete')emitSequenceSignal('objective:'+key);break}
  case 'setCheckpoint':rt.globals.checkpointX=number(targetObject.x);rt.globals.checkpointY=number(targetObject.y);gameSession.checkpoint=captureGameSave({...ctx,globals:rt.globals,fired:rt.fired});break;
  case 'setTeam':targetObject.team=Math.max(0,Math.trunc(number(val,1)));break;
  case 'setScore':rt.globals.score=number(val);break;
  case 'addScore':rt.globals.score=number(rt.globals.score)+number(val);break;
  case 'setFuel':targetObject.fuel=Math.max(0,number(val));break;
  case 'addFuel':targetObject.fuel=Math.max(0,number(targetObject.fuel)+number(val));break;
  case 'setHunger':rt.globals.hunger=Math.max(0,Math.min(100,number(val)));break;
  case 'addHunger':rt.globals.hunger=Math.max(0,Math.min(100,number(rt.globals.hunger,100)+number(val)));break;
  case 'setThirst':rt.globals.thirst=Math.max(0,Math.min(100,number(val)));break;
  case 'addThirst':rt.globals.thirst=Math.max(0,Math.min(100,number(rt.globals.thirst,100)+number(val)));break;
  case 'setStamina':rt.globals.stamina=Math.max(0,Math.min(100,number(val)));break;
  case 'addStamina':rt.globals.stamina=Math.max(0,Math.min(100,number(rt.globals.stamina,100)+number(val)));break;
  case 'setFear':horror.fear=Math.max(0,Math.min(100,number(val)));break;
  case 'setThreat':horror.threat=Math.max(0,Math.min(1,number(val)));break;
  case 'setLight':targetObject.lightEnabled=val!==false&&String(val)!=='false';break;
  case 'setAudio':targetObject.audioEnabled=val!==false&&String(val)!=='false';break;
  case 'setVehicleState':targetObject.vehicleState=String(val??'parked').slice(0,60);break;
  case 'setAiBehavior':configureAi(targetObject,'behavior',val);break;
  case 'setAiRelation':configureAi(targetObject,'relation',val);break;
  case 'setAiSpeed':configureAi(targetObject,'speed',val);break;
  case 'followAiTarget':callAi(targetObject,ctx,'Follow',[number(val),number(a.stoppingDistance,48)]);break;
  case 'stopAi':callAi(targetObject,ctx,'Stop',[]);break;
  case 'setAiState':ensureAi(targetObject).state=String(val||'idle').slice(0,40);break;
  case 'setAiFaction':targetObject.aiFaction=String(val||'neutral').slice(0,40);break;
  case 'setAiTarget':ensureAi(targetObject);targetObject.aiTargetId=number(val)>0?number(val):(ctx.player?.id??null);targetObject.ai.path=null;break;
  case 'clearAiTarget':targetObject.aiTargetId=null;if(targetObject.ai){Object.assign(targetObject.ai,{targetId:null,memoryRemaining:0,searchRemaining:0,path:null})}break;
  case 'setAiDetection':ensureAi(targetObject).detection=Math.max(0,number(val,300));break;
  case 'setAiAttackRange':ensureAi(targetObject).attackRange=Math.max(0,number(val,70));break;
  case 'setAiEnabled':ensureAi(targetObject).enabled=val!==false&&String(val)!=='false'&&String(val)!=='0';break;
  case 'setAiLineOfSight':ensureAi(targetObject).requireLineOfSight=val!==false&&String(val)!=='false'&&String(val)!=='0';break;
  case 'setAiFieldOfView':ensureAi(targetObject).fieldOfView=Math.max(0,Math.min(360,number(val,160)));break;
  case 'setAiMemory':ensureAi(targetObject).memoryDuration=Math.max(0,Math.min(120,number(val,4)));break;
  case 'setAiSearchDuration':ensureAi(targetObject).searchDuration=Math.max(0,Math.min(120,number(val,2)));break;
  case 'setAiPatrolPoint':ensureAi(targetObject);targetObject.ai.path=null;targetObject.ai.homeX=number(a.x,targetObject.x);targetObject.ai.homeY=number(a.y,targetObject.y);targetObject.ai.state='patrol';break;
  case 'setWeaponAmmo':targetObject.weaponSystem??={};targetObject.weaponSystem.ammo=Math.max(0,Math.trunc(number(val)));break;
  case 'addWeaponAmmo':targetObject.weaponSystem??={};targetObject.weaponSystem.ammo=Math.max(0,Math.trunc(number(targetObject.weaponSystem.ammo)+number(val)));break;
  case 'reloadWeapon':targetObject.weaponSystem??={};targetObject.weaponSystem.ammo=Math.max(0,Math.trunc(number(targetObject.weaponSystem.magazineSize,30)));break;
  case 'setWeaponDamage':targetObject.weaponSystem??={};targetObject.weaponSystem.damage=Math.max(0,number(val,20));break;
  case 'fireVehicleWeapon':{const shot=fireVehicleWeapon(targetObject,ctx.entities);if(shot.fired)emitSequenceSignal(shot.hit?'weapon:hit':'weapon:fired');break}
  case 'repairVehicle':repairVehicle(targetObject,Math.max(0,number(val,25)));break;
  case 'refuelVehicle':refuelVehicle(targetObject,Math.max(0,number(val,25)));break;
  case 'setVehicleEngine':setVehicleEngine(targetObject,val!==false&&String(val)!=='false'&&String(val)!=='0');break;
  case 'setVehicleGear':setVehicleGear(targetObject,number(val,1));break;
  case 'setVehicleWeapon':targetObject.vehicleWeapon??={};targetObject.vehicleWeapon.enabled=val!==false&&String(val)!=='false'&&String(val)!=='0';break;
  case 'branch':{const yes=conditionsPass((a.conditions||[]).map(c=>resolveBlueprintAction(c,scopeFor(job,entity,ctx))),{...entity,sequenceLocal:scopeFor(job,entity,ctx).locals},ctx,a.conditionMode);const steps=safeSteps(yes?a.thenInstructions:a.elseInstructions);if(job.steps.length+steps.length>1024)throw Error('Branche trop volumineuse');job.steps.splice(job.index,0,...structuredClone(steps));break}
  case 'addObjectiveProgress':{const was=gameSession.objectives[key]?.status;advanceObjective(key,number(val,1));if(was==='active'&&gameSession.objectives[key]?.status==='complete'){rt.globals['objective:'+key]=1;emitSequenceSignal('objective:'+key)}break}
  case 'startTimer':startTimer(key,number(val,10));break;
  case 'stopTimer':delete gameSession.timers[key];break;
  case 'saveGame':saveGameSlot({...ctx,globals:rt.globals,fired:rt.fired},a.key?key:'quick');emitSequenceSignal('game:saved');break;
  case 'loadGame':queueLoadGame(ctx,a.key?key:'quick');return count;
  case 'restoreCheckpoint':queueCheckpointRestore();return count;
  case 'loadScene':queueScene(String(val||key),a);return count;
  case 'winGame':setGamePhase('won',String(val||'Victoire !'));return count;
  case 'loseGame':setGamePhase('lost',String(val||'Partie terminée'));return count;
  case 'pauseGame':setGamePhase('paused');return count;
  case 'resumeGame':setGamePhase('playing');break;
  case 'showDialogue':openGameDialogue(a,ctx.player?.id,entity.name||'');break;
  case 'closeDialogue':gameSession.dialogue=null;gameSession.revision++;break;
  case 'spawnObject':{const template=ctx.entities.find(o=>o.id===number(val));if(!template)throw Error('Objet modèle introuvable');if(ctx.entities.length>=10000)throw Error('Limite de 10000 objets atteinte');const copy=structuredClone(template);copy.id=ctx.allocateId?ctx.allocateId():Math.max(0,...ctx.entities.map(o=>o.id))+1;copy.name=String(a.name||template.name+' · instance');copy.x=number(a.x,template.x+40);copy.y=number(a.y,template.y);copy.playable3d=false;delete copy._sequenceDestroyed;delete copy.sequenceLocal;delete copy.sequenceLocalTypes;ctx.entities.push(copy);break}
 case 'lookAtObject':{const other=a.otherRole==='player'||!(number(a.otherId)>0)?ctx.player:ctx.entities.find(o=>o.id===number(a.otherId));if(!other||other===targetObject)throw Error('Cible du regard introuvable');const dx=(number(other.x)+number(other.w)/2)-(number(targetObject.x)+number(targetObject.w)/2),dy=(number(other.y)+number(other.h)/2)-(number(targetObject.y)+number(targetObject.h)/2);if(Math.hypot(dx,dy)>1e-6)targetObject.rotation=Math.atan2(dx,-dy)*180/Math.PI+number(val);break}
 case 'rotateBy':targetObject.rotation=number(targetObject.rotation)+number(val,90);break;
 case 'translateBy':{const r=number(targetObject.rotation)*Math.PI/180,forward=number(a.y),right=number(a.x);targetObject.x=number(targetObject.x)+Math.sin(r)*forward+Math.cos(r)*right;targetObject.y=number(targetObject.y)-Math.cos(r)*forward+Math.sin(r)*right;break}
 case 'toggleVisibility':targetObject.visible=targetObject.visible===false;break;
 case 'toggleActive':targetObject.sequenceEnabled=targetObject.sequenceEnabled===false;break;
 case 'addForce':case 'setVelocity':{
  const is3d=ctx.mode==='3d'||targetObject.type==='mesh3d',set=a.type==='setVelocity',change=set||a.forceMode==='velocityChange';
  if(is3d){const rb=targetObject.rigidbody3d;if(!rb||rb.enabled===false||rb.kinematic)throw Error('Rigidbody 3D dynamique requis');if(set){rb.vx=number(a.x)*64;rb.vz=number(a.y)*64;rb.vy=number(a.up)}else if(change){rb.vx=number(rb.vx)+number(a.x)*64;rb.vz=number(rb.vz)+number(a.y)*64;rb.vy=number(rb.vy)+number(a.up)}else applyImpulse3d(targetObject,number(a.x)*64,number(a.up),number(a.y)*64)}
  else{const rb=targetObject.rigidbody2d;if(!rb||rb.enabled===false||(rb.bodyType&&rb.bodyType!=='dynamic'))throw Error('Rigidbody 2D dynamique requis');const mass=change?1:Math.max(.001,number(rb.mass,1));if(set){rb.vx=number(a.x);rb.vy=number(a.y)}else{rb.vx=number(rb.vx)+number(a.x)/mass;rb.vy=number(rb.vy)+number(a.y)/mass}}
  break;
 }
 case 'debugLog':{const text=String(val??'').slice(0,240);globalThis.console?.info?.('[WarLike Blueprint]',entity.name||entity.id,text);rt.trace.at(-1).message=text;break}
 case 'waitRandom':{const lo=Math.max(0,number(a.min,.5)),hi=Math.max(lo,number(a.max,2));job.wait=Math.min(120,lo+Math.random()*(hi-lo));afterBlueprintAction(job,entity);return count}
 case 'restartSequence':if(!Array.isArray(job.origin))throw Error('Redémarrage indisponible pour cette séquence');job.steps=structuredClone(job.origin);job.index=0;job.frames=[];job.wait=0;return count;
 case 'stopSequence':job.steps=[];job.index=0;job.frames=[];return count;
 // RTS extension: production queue of a building, stock of the target's team.
 case 'rtsTrain':if(!targetObject.rtsProduction)throw Error('Production RTS requise sur la cible');rtsQueueUnits(targetObject,Math.max(1,Math.min(50,Math.round(Number.isFinite(Number(val))?Number(val):1))));break;
 case 'rtsResearch':{const tech=rtsFindTech(ctx.entities,rtsTeamOf(targetObject),String(a.key||''));if(!tech)throw Error('Technologie introuvable dans l’équipe de la cible : '+String(a.key||''));rtsStartResearch(tech,ctx.entities,rt.globals);break}
 case 'rtsBuild':{if(!targetObject.rtsBuilder||targetObject.rtsBuilder.enabled===false)throw Error('Bâtisseur RTS requis sur la cible');const model=ctx.entities.find(t=>t.id===Math.trunc(Number(val)));if(!model?.rtsBuildable)throw Error('Modèle constructible introuvable (ID '+val+')');rtsPlaceBuilding(ctx.entities,model,{x:number(a.x),y:number(a.y)},{mode:ctx.mode==='3d'?'3d':'2d',globals:rt.globals,ctx,builders:[targetObject]});break}
 case 'rtsCancelTrain':if(!targetObject.rtsProduction)throw Error('Production RTS requise sur la cible');rtsCancelUnits(targetObject,rt.globals);break;
 // FPS extension: weapons of the target, or of the player when the target carries none.
 case 'fpsGiveAmmo':{const owner=fpsOwner(targetObject,ctx),weapon=fpsActiveWeapon(owner);if(!weapon)throw Error(fpsRequired);const added=fpsAddAmmo(owner,Number.isFinite(Number(val))&&Number(val)!==0?Number(val):weapon.def.magazine*2);if(added>0)fpsNotify(owner,'+'+added+' munitions',fpsClock(owner));break}
 case 'fpsGiveWeapon':{const owner=fpsOwner(targetObject,ctx),preset=String(a.key||'shotgun');if(!owner)throw Error(fpsRequired);if(!fpsPresetIds.includes(preset))throw Error('Arme inconnue : '+preset);if(fpsGiveWeapon(owner,preset))fpsNotify(owner,fpsPresetLabel(preset),fpsClock(owner));break}
 case 'fpsSwitchWeapon':{const owner=fpsOwner(targetObject,ctx);if(!owner)throw Error(fpsRequired);fpsSwitchWeapon(owner,Math.round(number(val,1))-1);break}
 case 'fpsReload':{const owner=fpsOwner(targetObject,ctx);if(!owner)throw Error(fpsRequired);fpsReload(owner);break}
 case 'fpsGiveGrenades':{const owner=fpsOwner(targetObject,ctx);if(!owner)throw Error(fpsRequired);if(!owner.fpsGrenades||owner.fpsGrenades.enabled===false)throw Error('« FPS · Grenades » requis sur la cible ou le joueur');const added=fpsAddGrenades(owner,Math.round(number(val,1))||1);if(added>0)fpsNotify(owner,'+'+added+' grenade'+(added>1?'s':''),fpsClock(owner));break}
 case 'fpsStartWaves':if(!targetObject.fpsWaveSpawner)throw Error('« FPS · Vagues d’ennemis » requis sur la cible');fpsStartWaves(targetObject,rt.globals);break;
 case 'rtsAddResource':{const resource=String(a.key||'gold').trim();if(!/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(resource))throw Error('Nom de ressource invalide');rtsGain(rt.globals,rtsTeamOf(targetObject),resource,Number.isFinite(Number(val))?Number(val):0);break}
 // Unity ParticleSystem.Play / Stop / Emit(count) on the target object.
 case 'volumeWeight':if(!targetObject.volume)throw Error('Volume requis sur la cible');fadeVolume(targetObject,number(val),number(a.duration));break;
 // Weather: on the target if it carries the component, else on the scene's weather.
 case 'weatherSet':{const owner=targetObject.weather?targetObject:weatherOwner(ctx.entities);if(!owner)throw Error('Aucun composant Weather dans la scène');if(!weatherTypes.includes(String(a.key)))throw Error('Temps inconnu : '+String(a.key));setWeather(owner,String(a.key),a.value===undefined||a.value===''?null:number(val),a.duration===undefined||a.duration===''||number(a.duration)<0?null:number(a.duration));break}
 case 'timeSet':lighting.hour=((number(val)%24)+24)%24;break;
 case 'playParticles':case 'stopParticles':case 'emitParticles':if(!targetObject.particleSystem)throw Error('Particle System requis sur la cible');if(a.type==='playParticles')playParticleSystem(targetObject);else if(a.type==='stopParticles')stopParticleSystem(targetObject);else emitParticles(targetObject,Math.max(1,Math.min(1600,Math.round(Number.isFinite(Number(val))?Number(val):10))));break;
 case 'playVideo':case 'pauseVideo':case 'stopVideo':if(!targetObject.videoPlayer)throw Error('Video Player requis sur la cible');targetObject._videoCommand=a.type==='playVideo'?'play':a.type==='pauseVideo'?'pause':'stop';break;
 case 'enterVehicle':{const driver=drivingActor(ctx),car=ctx.entities.find(o=>o.id===Math.trunc(number(val))),three=ctx.mode==='3d'||car?.type==='mesh3d';if(!driver||!(three?seatPlayerInVehicle3d(ctx.entities,driver,car,{speed:number(a.speed)}):seatPlayerInVehicle(driver,car,{speed:number(a.speed)*64})))throw Error('Véhicule conduisible requis (ID '+val+')');break}
 case 'exitVehicle':{const driver=drivingActor(ctx);if(driver&&!exitPlayerFromVehicle3d(ctx.entities,driver))exitPlayerFromVehicle(driver);break}
 case 'skipDirector':if(!skipDirector(targetObject,emitSequenceSignal))break;break;
 case 'playDirector':if(!playDirector(targetObject,{restart:val===true||String(val)==='true'}))throw Error('Playable Director requis sur la cible');break;
 case 'pauseDirector':if(!pauseDirector(targetObject))throw Error('Playable Director requis sur la cible');break;
 case 'stopDirector':if(!stopDirector(targetObject))throw Error('Playable Director requis sur la cible');break;
  case 'wait':job.wait=Math.min(120,Math.max(0,number(val,.5)));afterBlueprintAction(job,entity);return count;
  default:traceAction(job,a,'error','Instruction inconnue : '+a.type);
  }}catch(error){traceAction(job,a,'error',String(error.message||error))}
  if(afterBlueprintAction(job,entity)||blueprintDebugger.paused)return count;
 }
 return count;
}
export function updateSequences(dt,ctx){
 if(!ctx?.playing)return;
 const rt=sequenceRuntime;
 if(blueprintDebugger.paused){
  if(blueprintDebugger.step){const job=blueprintDebugger.current?.job||rt.jobs[0];if(job&&rt.jobs.includes(job)){execute(job,ctx,1);if(blueprintDebugger.step)afterBlueprintAction(job,ctx.entities.find(o=>o.id===job.objectId));rt.jobs=rt.jobs.filter(j=>j.index<j.steps.length)}else{blueprintDebugger.paused=false;updateSequences(0,ctx);blueprintDebugger.paused=true;blueprintDebugger.step=false}}
  return;
 }
 ctx={...ctx,globals:rt.globals,fired:rt.fired,signals:rt.signals,signalActors:rt.signalActors};
 const change=applySessionChange(ctx);
 if(change){
  rt.interactions=[];rt.signals=change.sequenceSignals?.queue||[];rt.signalActors=new Map(change.sequenceSignals?.actors||[]);
  rt.time=gameSession.elapsed;rt.jobs=[];rt.inside.clear();rt.cooldowns.clear();rt.observed.clear();rt.fired=new Set(change.fired||[]);
  if(change.kind==='restore')for(const o of ctx.entities)for(const entry of sequenceEntries(o))if(entry.sequence.event==='start')rt.cooldowns.set('start:'+entry.key,Infinity);
  // A persistent object has already started: its « start » Blueprints do not run again in each new scene.
  if(change.persistent?.length){const carried=new Set(change.persistent);for(const o of ctx.entities)if(carried.has(o.id))for(const entry of sequenceEntries(o))if(entry.sequence.event==='start')rt.cooldowns.set('start:'+entry.key,Infinity)}
  emitSequenceSignal(change.kind==='restore'?'game:loaded':'scene:loaded');
  // The load boundary is observable before the next gameplay/physics frame.
  // This allows editor tooling and export tests to inspect the exact restored
  // state rather than measuring it after a variable amount of simulation.
  if(change.kind==='restore')globalThis.document?.dispatchEvent(new Event('warlike:save-restored'));
  ctx.onSceneChange?.(change);ctx.pressedKeys?.clear();return;
 }
 const running=gameIsRunning();dt=running?Math.min(.1,Math.max(0,number(dt))):0;rt.time+=dt;
 for(const signal of tickGameSession(dt))emitSequenceSignal(signal);
 // activeInHierarchy: children of an inactive GameObject are inactive too.
 if(ctx?.playing)syncActiveHierarchy(ctx.entities);
 // Unity standard components (Constraints, Constant Force, Playable Director)
 // run before triggers so Timeline signals are observed in the same frame.
 updateStandardComponents(dt,ctx,{emitSignal:emitSequenceSignal,vehicleOf:player=>{const car=currentVehicle3d(ctx.entities||[])||currentVehicle();return car&&player?._hiddenInVehicle?car:null}});
 updateEffectRenderers(dt,ctx);
 // RTS extension: harvesters, production, headquarters, commander.
 updateRtsEconomy(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase});
 updateRtsBuild(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal});updateRtsTech(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal});
 updateVolumeFades(ctx.entities,dt);
 updateWeather(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal});if(ctx.playing)syncSkyClock(ctx.entities,lighting,true,dt);publishSky(ctx,lighting.hour,periodAt(lighting.hour),{globals:rt.globals,emitSignal:emitSequenceSignal});
 // Action-platformer extension: enemies, hazards, the hero's attack and lives.
 updatePlatformerAction(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal,restoreCheckpoint:queueCheckpointRestore});
 // Battle royale extension: the closing zone, who is left, the last one standing.
 updateBattleRoyale(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase});
 // Simulation extension: machines, stocks, sales, the goal.
 updateSimulationFactory(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase});
 // FPS extension: pickups, waves of enemies, weapon variables.
 updateFpsExtension(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase,sound:name=>{if(knownSound(name))playSound(name)},
  // Grenades: bounce and blast use the scene raycast; the blast is drawn with the existing FX.
  raycast:raycastScene3d,hurt:(target,amount)=>damage(target,amount),onKill:owner=>{if(owner)awardExperience(owner,40)},
  fx:(point,radius)=>{emitFx('fire',point,{mode:'3d',count:46,scale:Math.max(1,radius*.45),lifetime:.55,ring:true,shake:.45});emitFx('smoke',point,{mode:'3d',count:22,scale:Math.max(1,radius*.35),lifetime:1.1})}});
 // Shared race clock for racing Blueprints; advances only while a race is active.
 if(number(rt.globals.raceStarted)===1&&number(rt.globals.raceFinished)!==1)rt.globals.raceElapsed=Math.round((number(rt.globals.raceElapsed)+dt)*1000)/1000;
 const keys=ctx.keys instanceof Set?ctx.keys:new Set(),player=ctx.player||null,objects=Array.isArray(ctx.entities)?ctx.entities:[];
 const signals=rt.signals.splice(0,MAX_SIGNALS),signalActors=new Map(rt.signalActors),interactions=rt.interactions.splice(0,8);rt.signalActors.clear();let budget=MAX_ACTIONS;
 for(const owner of objects)if(!initializedBlueprints.has(owner)){initializeBlueprintVariables(owner,{preserveRuntime:true});initializedBlueprints.add(owner)}
 // Only jobs suspended before this frame spend dt. Newly started Wait actions
 // must receive their full requested delay, even on the first frame.
 // A trailing Wait keeps an On Update sequence busy until it elapses.
 const holdTrailingWait=job=>{if(job.wait>1e-9)rt.cooldowns.set('busy:'+job.sequenceKey,rt.time+job.wait)};
 const pendingJobs=running?rt.jobs.splice(0):[];
 for(const job of pendingJobs){
  const owner=objects.find(o=>o.id===job.objectId);
  if(!owner||!jobSequence(owner,job)||jobSequence(owner,job)?.enabled===false||owner.enabled===false||owner.sequenceEnabled===false||owner._sequenceDestroyed)continue;
  job.wait=Math.max(0,job.wait-dt);
  if(!blueprintDebugger.paused&&job.wait<=1e-9&&budget>0)budget-=execute(job,ctx,budget)||0;
  if(job.index<job.steps.length)rt.jobs.push(job);else holdTrailingWait(job);
 }
 const start=(o,s,id,actor=player)=>{
  const eventCtx={...ctx,player:actor};
  if(gameSession.phase!=='playing'&&!s.runWhenPaused)return;
  if(rt.jobs.length>=MAX_JOBS||budget<=0)return;
  if(s.once&&rt.fired.has(id))return;
  if(Array.isArray(s.graph?.variables))for(const v of s.graph.variables.slice(0,128)){if(v&&safeKey(v.name)&&!(v.name in rt.globals))rt.globals[v.name]=coerceVariable(v.type,v.value)}
  const basePassed=conditionsPass(s.conditions,o,eventCtx,s.conditionMode);
  if(!basePassed&&!Array.isArray(s.elseInstructions)){if(o.adventureInteractable?.lockedHint)rt.messages.push({text:String(o.adventureInteractable.lockedHint).slice(0,160),ttl:3});return;}
  rt.fired.add(id);const steps=safeSteps(basePassed?chooseSequenceBranch(s,o,eventCtx):s.elseInstructions);
  const job={objectId:o.id,playerId:objects.some(o=>o===actor)?actor.id:undefined,sequenceKey:id,runWhenPaused:s.runWhenPaused===true,steps:structuredClone(steps),origin:structuredClone(steps),index:0,wait:0};
  if(!blueprintDebugger.paused)budget-=execute(job,ctx,budget)||0;
  if(job.index<job.steps.length)rt.jobs.push(job);else holdTrailingWait(job);
 };
 for(const o of objects){
  if(!o||typeof o!=='object')continue;
  for(const {sequence:s,key:sequenceKey} of sequenceEntries(o)){if(o.enabled===false||s.enabled===false||o.sequenceEnabled===false||o._sequenceDestroyed)continue;
  const isInside=!!player&&distance(o,player)<=Math.max(0,number(s.radius,96));
  const wasInside=rt.inside.has(sequenceKey);if(isInside)rt.inside.add(sequenceKey);else rt.inside.delete(sequenceKey);
  if(!running&&!s.runWhenPaused)continue;
  const k=String(s.key||'e').toLowerCase();let newKey=ctx.pressedKeys?.has(k)||(keys.has(k)&&!rt.pressed.has(k));
  if(s.event==='interact'&&k==='e'){
   const current=resolveInputKeys(player,keys),previous=resolveInputKeys(player,rt.pressed),pressed=resolveInputKeys(player,ctx.pressedKeys||new Set());
   newKey=pressed.has('e')||(current.has('e')&&!previous.has('e'));
  }
  let trigger=false,eventPlayer=player;
  switch(s.event){
  case 'start':trigger=!rt.cooldowns.has('start:'+sequenceKey);rt.cooldowns.set('start:'+sequenceKey,Infinity);break;
  case 'interact':if(o.adventureInteractable){if(gameSession.dialogue)break;const request=interactions.find(r=>r.targetId===o.id);eventPlayer=request?objects.find(p=>p.id===request.actorId):player;trigger=!!(request||newKey&&!player?._vehicleInputConsumed)&&adventureTarget(eventPlayer,objects,{mode:ctx.mode||'2d'})===o}else trigger=isInside&&newKey&&!ctx.player?._vehicleInputConsumed;break;
  case 'keyDown':trigger=newKey;break;
  case 'actionDown':case 'actionHeld':case 'actionUp':{
   const name=String(s.key||''),held=inputActionPressed(o,name,keys),before=inputActionPressed(o,name,rt.pressed),edge=inputActionPressed(o,name,ctx.pressedKeys);
   trigger=s.event==='actionHeld'?held:s.event==='actionDown'?!before&&(held||edge):!held&&(before||edge);break;
  }
  case 'enter':{
   // A gate can become valid while the player remains inside (e.g. mounting
   // a car). Retry until it succeeds; rejected conditions never consume 'once'.
   const conditions=safeConditions(s.conditions);
   const allowed=conditionsPass(conditions,o,ctx,s.conditionMode);
   const key='inside-ok:'+sequenceKey;
   const already=rt.cooldowns.get(key)===true;
   trigger=isInside&&allowed&&!already&&(!wasInside||conditions.length>0);
   if(!isInside||!allowed)rt.cooldowns.delete(key);
   else if(trigger)rt.cooldowns.set(key,true);
   break;
  }
  case 'exit':trigger=!isInside&&wasInside;break;
  case 'triggerEnter2d':case 'triggerStay2d':case 'triggerExit2d':
  case 'collisionEnter2d':case 'collisionStay2d':case 'collisionExit2d':{
   const triggerType=s.event.startsWith('trigger')?'trigger':'collision';
   const stage=s.event.endsWith('Enter2d')?'enter':s.event.endsWith('Stay2d')?'stay':'exit';
   const signal='physics2d:'+triggerType+':'+stage+':'+o.id;
   trigger=signals.includes(signal);
   if(trigger&&signalActors.has(signal))eventPlayer=objects.find(p=>p.id===signalActors.get(signal))||player;
   break;
  }
  case 'update':trigger=!rt.jobs.some(job=>job.objectId===o.id&&job.sequenceKey===sequenceKey)&&!(rt.time<(rt.cooldowns.get('busy:'+sequenceKey)??-Infinity));break;
  case 'keyUp':{const name=k==='space'?' ':k;trigger=rt.pressed.has(name)&&!keys.has(name);break}
  case 'becameVisible':case 'becameInvisible':{const visible=o.visible!==false,key='visible:'+sequenceKey,previous=rt.observed.get(key);trigger=previous!==undefined&&previous!==visible&&visible===(s.event==='becameVisible');rt.observed.set(key,visible);break}
  case 'directorStopped':trigger=signals.includes('director:'+(number(s.signal)>0?number(s.signal):o.id)+':stopped');break;
  case 'signal':trigger=signals.includes(String(s.signal||''));if(trigger&&signalActors.has(String(s.signal||'')))eventPlayer=objects.find(p=>p.id===signalActors.get(String(s.signal||'')))||player;break;
  case 'healthChanged':case 'death':{const hp=healthOf(o),previous=rt.observed.get(sequenceKey);trigger=previous!==undefined&&(s.event==='death'?previous>0&&hp<=0:previous!==hp);rt.observed.set(sequenceKey,hp);break}
  case 'damageReceived':case 'healthRestored':case 'revived':{const hp=healthOf(o),previous=rt.observed.get(sequenceKey);trigger=previous!==undefined&&(s.event==='damageReceived'?hp<previous:s.event==='healthRestored'?hp>previous:previous<=0&&hp>0);rt.observed.set(sequenceKey,hp);break}
  case 'variableChanged':{const value=rt.globals[s.variable||'score'],previous=rt.observed.get(sequenceKey);trigger=rt.observed.has(sequenceKey)&&previous!==value;rt.observed.set(sequenceKey,value);break}
  case 'objectiveCompleted':trigger=signals.includes('objective:'+String(s.signal||s.variable||''));break;
  case 'timerExpired':trigger=signals.includes('timer:'+String(s.signal||s.variable||''));break;
  case 'interval':{const key='interval:'+sequenceKey,next=rt.cooldowns.get(key)??(rt.time+Math.max(.1,number(s.interval,2)));trigger=rt.time>=next;if(trigger||!rt.cooldowns.has(key))rt.cooldowns.set(key,rt.time+Math.max(.1,number(s.interval,2)));break}
  }
  if(trigger)start(o,s,sequenceKey,eventPlayer);
 }
 }
 for(const k of Array.from(rt.pressed))if(!keys.has(k))rt.pressed.delete(k);
 for(const k of keys)rt.pressed.add(k);
 ctx.pressedKeys?.clear();
 rt.jobs=rt.jobs.filter(j=>j.index<j.steps.length);
 rt.messages=rt.messages.filter(m=>(m.ttl-=dt)>0);
 // Remove objects only after action execution, never while iterating triggers.
 for(let i=objects.length-1;i>=0;i--)if(objects[i]._sequenceDestroyed)objects.splice(i,1);
}

export function drawSequenceMessages(ctx,width,height){
 if(!sequenceRuntime.messages.length||gameSession.dialogue)return;
 // Objectives already have a HUD. Keep one readable toast at the edge of the
 // playfield instead of stacking stretched text across the character.
 const labels=new Set(Object.values(gameSession.objectives).map(o=>o.label));
 const message=sequenceRuntime.messages.filter(m=>!labels.has(m.text)).at(-1);if(!message)return;
 ctx.save();ctx.font='12px system-ui';ctx.textAlign='left';
 const boxWidth=Math.max(40,Math.min(560,width-24)),lines=[];let line='';
 for(const word of message.text.split(/\s+/)){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>boxWidth-24){lines.push(line);line=word}else line=next}if(line)lines.push(line);
 const visible=lines.slice(0,3),boxHeight=visible.length*17+16,x=(width-boxWidth)/2,y=height-boxHeight-12;
 ctx.fillStyle='#162c3bf2';ctx.fillRect(x,y,boxWidth,boxHeight);ctx.fillStyle='#e0ffef';visible.forEach((text,i)=>ctx.fillText(text,x+12,y+20+i*17));
 ctx.restore();
}

export function prepareCombatBlueprints(ctx){
 const types=new Set(['combatMelee','combatFire','combatCast','combatReload']);
 for(const owner of ctx.entities||[]){if(owner.enabled===false||owner.sequenceEnabled===false||owner._sequenceDestroyed)continue;
  const walk=(value,seen=new Set(),depth=0)=>{if(!value||typeof value!=='object'||depth>24)return;
   if(types.has(value.type)){claimCombatActor(resolveSequenceTarget(value,owner,ctx));return;}
   if(value.type==='callFunction'&&!seen.has(value.functionId)){const next=new Set(seen);next.add(value.functionId);walk(gameProject.functions?.find(f=>f.id===value.functionId),next,depth+1);}
   for(const child of Object.values(value))if(child&&typeof child==='object')walk(child,seen,depth+1);
  };
  for(const {sequence} of sequenceEntries(owner))if(sequence.enabled!==false)walk(sequence);
 }
}
