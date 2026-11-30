// Script API of the RTS extension: `RTS.*`, identical in WarScript, JavaScript
// and TypeScript. Every call acts on the object that carries the script and on
// its team; arguments are validated, a wrong call throws a clear error.
import {orderRtsMove,orderRtsGroup,isRtsUnit} from './rts-orders.js';
import {rtsTeamOf,rtsStock,rtsGain,rtsPay,rtsSupply,rtsQueueUnits,rtsCancelUnits,rtsProductionProgress,rtsHasTech} from './rts-economy.js';
import {rtsPlaceBuilding,rtsSiteProgress} from './rts-build.js';
import {rtsFindTech,rtsStartResearch,rtsTechState} from './rts-tech.js';

const resourceName=value=>{if(typeof value!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(value))throw Error('RTS : nom de ressource attendu entre guillemets (lettres, chiffres, _).');return value};
const amountOf=(value,min,max,what)=>{if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw Error('RTS : '+what+' attendu entre '+min+' et '+max+'.');return value};
const none=(args,method)=>{if(args.length)throw Error('RTS.'+method+' n’attend aucun argument.')};
export const rtsScriptMethods=Object.freeze(['Team','Stock','AddResource','Pay','Supply','SupplyCap','Train','CancelTraining','Queue','Progress','MoveTo','AttackMoveTo','Attack','Follow','Hold','Stop','HasTech','Research','ResearchProgress','Build','IsBuilding','BuildProgress']);
export function callRtsScript(entity,ctx,method,args){
 const globals=ctx.globals||{},team=rtsTeamOf(entity),entities=ctx.entities||[];
 const unit=()=>{if(!isRtsUnit(entity))throw Error('RTS.'+method+' : cet objet n’est pas une unité (Unité tactique ou Récolteur requis).')};
 const factory=()=>{if(!entity.rtsProduction||entity.rtsProduction.enabled===false)throw Error('RTS.'+method+' : composant « RTS · Production d’unités » requis.')};
 const techName=value=>{if(typeof value!=='string'||!value.trim()||value.length>60)throw Error('RTS.'+method+' attend le nom d’une technologie entre guillemets.');return value};
 const techOf=value=>{const tech=rtsFindTech(entities,team,techName(value));if(!tech)throw Error('RTS.'+method+' : technologie « '+value+' » introuvable dans l’équipe '+team+'.');return tech};
 const targetOf=value=>{if(!Number.isInteger(value))throw Error('RTS.'+method+' attend l’ID d’un objet.');const target=entities.find(o=>o.id===value);if(!target||target===entity)throw Error('RTS.'+method+' : objet cible introuvable.');return target};
 switch(method){
  case 'Team':none(args,method);return team;
  case 'Stock':if(args.length!==1)throw Error('RTS.Stock attend un nom de ressource.');return rtsStock(globals,team,resourceName(args[0]));
  case 'AddResource':if(args.length!==2)throw Error('RTS.AddResource attend une ressource et une quantité.');rtsGain(globals,team,resourceName(args[0]),amountOf(args[1],-1e9,1e9,'quantité'));return null;
  case 'Pay':if(args.length!==2)throw Error('RTS.Pay attend une ressource et un coût.');return rtsPay(globals,team,resourceName(args[0]),amountOf(args[1],0,1e9,'coût'));
  case 'Supply':none(args,method);return rtsSupply(entities,team).used;
  case 'SupplyCap':none(args,method);return rtsSupply(entities,team).cap;
  case 'Train':factory();if(args.length>1)throw Error('RTS.Train attend un nombre d’unités facultatif.');return rtsQueueUnits(entity,args.length?amountOf(args[0],1,50,'nombre d’unités'):1);
  case 'CancelTraining':factory();none(args,method);return rtsCancelUnits(entity,globals);
  case 'Queue':factory();none(args,method);return Math.max(0,Math.round(Number(entity.rtsProduction.queue)||0));
  case 'Progress':factory();none(args,method);return rtsProductionProgress(entity);
  case 'MoveTo':case 'AttackMoveTo':unit();if(args.length!==2)throw Error('RTS.'+method+' attend x et y.');
   if(!orderRtsMove(entities,[entity.id],{x:amountOf(args[0],-1e7,1e7,'x'),y:amountOf(args[1],-1e7,1e7,'y')},{type:method==='MoveTo'?'move':'attackMove'}))throw Error('RTS.'+method+' : ordre refusé.');return null;
  case 'Attack':case 'Follow':{unit();if(args.length!==1)throw Error('RTS.'+method+' attend l’ID d’un objet.');const target=targetOf(args[0]);
   // An order the engine refuses (same team for an attack, dead target) is reported, not ignored.
   if(!orderRtsGroup(entities,[entity.id],method==='Attack'?'attack':'follow',target.id))throw Error('RTS.'+method+' : cible refusée (même équipe ou hors de combat).');return null}
  case 'Hold':unit();none(args,method);orderRtsGroup(entities,[entity.id],'hold');return null;
  case 'Stop':unit();none(args,method);delete entity.rtsOrder;delete entity.rtsQueue;delete entity._rtsPath;return null;
  // Technologies and construction. Research and Build ask; they do nothing when the team
  // cannot pay or the place is taken: read HasTech / IsBuilding to know what happened.
  case 'HasTech':if(args.length!==1)throw Error('RTS.HasTech attend le nom d’une technologie.');return rtsHasTech(globals,team,techName(args[0]));
  case 'Research':if(args.length!==1)throw Error('RTS.Research attend le nom d’une technologie.');rtsStartResearch(techOf(args[0]),entities,globals);return null;
  case 'ResearchProgress':if(args.length!==1)throw Error('RTS.ResearchProgress attend le nom d’une technologie.');return rtsTechState(techOf(args[0]),entities,globals).progress;
  case 'Build':{if(!entity.rtsBuilder||entity.rtsBuilder.enabled===false)throw Error('RTS.Build : composant « RTS · Bâtisseur » requis.');if(args.length!==3)throw Error('RTS.Build attend l’ID du modèle, x et y.');
   if(!Number.isInteger(args[0]))throw Error('RTS.Build attend l’ID d’un modèle constructible.');const model=entities.find(o=>o.id===args[0]);
   if(!model?.rtsBuildable||model.rtsConstruction||rtsTeamOf(model)!==team)throw Error('RTS.Build : modèle constructible introuvable dans l’équipe '+team+'.');
   rtsPlaceBuilding(entities,model,{x:amountOf(args[1],-1e7,1e7,'x'),y:amountOf(args[2],-1e7,1e7,'y')},{mode:ctx.mode==='3d'?'3d':'2d',globals,ctx,builders:[entity]});return null}
  case 'IsBuilding':none(args,method);return Math.trunc(Number(entity.rtsBuilder?.siteId)||0)>0;
  case 'BuildProgress':none(args,method);return rtsSiteProgress(entity);
  default:throw Error('Méthode RTS inconnue : '+method);
 }
}
