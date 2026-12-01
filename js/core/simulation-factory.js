// Simulation extension (2D and 3D): a workshop that runs by itself and is managed, not played
// with a character — machines, a production chain, stocks, sales, wear and upgrades.
//   simStock   : the warehouse of the scene. Starting stock, room per good, and the goal.
//   simMachine : turns an input into an output in a cycle (no input = a source, a mine).
//                Wears at each cycle and breaks down at 100 %; can be stopped, repaired,
//                upgraded (each level shortens the cycle by 20 %).
//   simMarket  : sells a good at regular intervals; the money goes to the stock.
// The stock belongs to the game in progress; machines keep their state on `_sim` (discarded
// by Stop). Variables for Blueprints: sim_money, sim_<good>, sim_running, sim_broken, sim_goal.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,n(value,fallback)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const safeSignal=/^[a-zA-Z][a-zA-Z0-9_.:-]{0,95}$/;
const alive=o=>o&&o.enabled!==false&&!o._sequenceDestroyed&&o.sequenceEnabled!==false;
export const MONEY='argent';
export const goodName=value=>{const text=String(value??'').trim().toLowerCase();return /^[a-z][a-z0-9_]{0,23}$/.test(text)?text:''};
// « minerai:10 ; argent:60 » → Map.
export function parseStock(text){const stock=new Map();for(const part of String(text??'').split(/[;,\n]+/)){const [name,amount]=part.split(':'),good=goodName(name);if(good)stock.set(good,Math.max(0,Math.round(n(amount))))}return stock}

export const defaultSimStock=()=>({enabled:true,start:'argent:60',capacity:50,goalGood:MONEY,goalAmount:400,eventName:''});
export const defaultSimMachine=()=>({enabled:true,showState:true,input:'',inputAmount:1,output:'minerai',outputAmount:1,cycleTime:3,wearPerCycle:4,repairCost:15,upgradeCost:40,maxLevel:5,eventName:''});
export const defaultSimMarket=()=>({enabled:true,good:'outil',price:40,batch:1,interval:2});
export const simulationLabels=Object.freeze({
 simStock:{enabled:'Actif',start:'Stock de départ « argent:60 ; minerai:10 »',capacity:'Place par marchandise (l’argent n’est pas limité)',goalGood:'Objectif · marchandise à réunir',goalAmount:'Objectif · quantité (0 = pas d’objectif)',eventName:'Signal émis quand l’objectif est atteint'},
 simMachine:{enabled:'Actif',showState:'Couleur selon l’état pendant le jeu (attente, plein, panne, arrêt)',input:'Entrée (vide = source, comme une mine)',inputAmount:'Quantité consommée par cycle',output:'Sortie',outputAmount:'Quantité produite par cycle',cycleTime:'Durée d’un cycle (s)',wearPerCycle:'Usure par cycle (% ; 0 = jamais en panne)',repairCost:'Coût d’une réparation',upgradeCost:'Coût d’une amélioration (× niveau)',maxLevel:'Niveau maximum',eventName:'Signal émis à chaque cycle terminé'},
 simMarket:{enabled:'Actif',good:'Marchandise vendue',price:'Prix à l’unité',batch:'Quantité par vente',interval:'Délai entre deux ventes (s)'}});

const fresh=()=>({stock:null,won:false,market:new Map()});
let session=fresh();
export function resetSimulationFactory(){session=fresh()}
export const simulationSession=()=>session;
export const stockOwner=entities=>entities.find(o=>alive(o)&&on(o.simStock))||null;
export const simMachines=entities=>entities.filter(o=>alive(o)&&on(o.simMachine));
const stockOf=entities=>{if(!session.stock){const owner=stockOwner(entities);session.stock=parseStock(owner?owner.simStock.start:'')}return session.stock};
const have=(stock,good)=>stock.get(good)||0;
const roomFor=(entities,stock,good,amount)=>{if(good===MONEY)return true;const owner=stockOwner(entities),cap=owner?clamp(owner.simStock.capacity,1,1e6,50):1e9;return have(stock,good)+amount<=cap};
const machineState=o=>o._sim||(o._sim={progress:0,busy:false,wear:0,level:1,running:true,stalled:'',cycles:0});
export const machineCycle=o=>clamp(o.simMachine.cycleTime,.1,3600,3)*.8**(machineState(o).level-1);
// What a machine is doing: 'marche', 'entrée' (waits for its input), 'plein' (no room for its output), 'panne', 'arrêt'.
export const machineStatus=o=>{const s=machineState(o);return s.wear>=100?'panne':!s.running?'arrêt':s.stalled||'marche'};

// The manager's three gestures. Each returns true when it was done.
export function simToggle(o){if(!alive(o)||!on(o.simMachine))return false;const s=machineState(o);s.running=!s.running;return true}
export function simRepair(o,entities){
 if(!alive(o)||!on(o.simMachine))return false;const s=machineState(o),stock=stockOf(entities),cost=Math.max(0,Math.round(n(o.simMachine.repairCost,15)));
 if(s.wear<=0||have(stock,MONEY)<cost)return false;stock.set(MONEY,have(stock,MONEY)-cost);s.wear=0;return true;
}
export const upgradeCost=o=>Math.max(0,Math.round(n(o.simMachine.upgradeCost,40)))*machineState(o).level;
export function simUpgrade(o,entities){
 if(!alive(o)||!on(o.simMachine))return false;const s=machineState(o),stock=stockOf(entities),cost=upgradeCost(o);
 if(s.level>=Math.round(clamp(o.simMachine.maxLevel,1,20,5))||have(stock,MONEY)<cost)return false;stock.set(MONEY,have(stock,MONEY)-cost);s.level+=1;return true;
}

export function updateSimulationFactory(dt,ctx,{globals={},emitSignal=()=>{},setPhase=()=>{}}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities))return false;
 let any=false;for(const o of entities)if(o.simStock||o.simMachine||o.simMarket){any=true;break}
 if(!any)return false;
 const stock=stockOf(entities),step=Math.max(0,n(dt)),signal=(name,id)=>{const text=String(name||'').trim();if(safeSignal.test(text))try{emitSignal(text,id)}catch{}};
 let running=0,broken=0;
 for(const o of simMachines(entities)){
  const c=o.simMachine,s=machineState(o),input=goodName(c.input),output=goodName(c.output),take=Math.max(1,Math.round(n(c.inputAmount,1))),give=Math.max(1,Math.round(n(c.outputAmount,1)));
  if(s.wear>=100){broken++;continue}
  if(!s.running||!output)continue;
  if(!s.busy){
   if(input&&have(stock,input)<take){s.stalled='entrée';continue}
   if(input)stock.set(input,have(stock,input)-take);s.busy=true;s.progress=0;s.stalled='';
  }
  // Ten steps of a tenth must make one whole (rounding would cost a frame per cycle).
  if(s.progress<1){s.progress=Math.min(1,s.progress+step/machineCycle(o));if(s.progress>1-1e-9)s.progress=1}
  if(s.progress>=1){
   // The finished goods wait in the machine while the warehouse is full.
   if(!roomFor(entities,stock,output,give)){s.stalled='plein';continue}
   stock.set(output,have(stock,output)+give);s.busy=false;s.progress=0;s.stalled='';s.cycles+=1;s.wear=Math.min(100,s.wear+Math.max(0,n(c.wearPerCycle,4)));signal(c.eventName,o.id);
  }
  if(s.wear>=100)broken++;else running++;
 }
 // The state of each machine can be read on the machine: amber waits, blue is full, red is broken, grey is off.
 for(const o of simMachines(entities)){if(o.simMachine.showState===false)continue;const s=machineState(o);if(s.base===undefined)s.base=o.color;const tone={entrée:'#d6a43a',plein:'#4f8fd6',panne:'#d64545',arrêt:'#6b7280'}[machineStatus(o)];o.color=tone||s.base}
 for(const o of entities){
  if(!alive(o)||!on(o.simMarket))continue;const c=o.simMarket,good=goodName(c.good),batch=Math.max(1,Math.round(n(c.batch,1)));if(!good||good===MONEY)continue;
  const clock=(session.market.get(o.id)||0)+step,interval=clamp(c.interval,.1,3600,2);
  if(clock>=interval){if(have(stock,good)>=batch){stock.set(good,have(stock,good)-batch);stock.set(MONEY,have(stock,MONEY)+Math.max(0,Math.round(n(c.price,40)))*batch);session.market.set(o.id,0)}else session.market.set(o.id,interval)}
  else session.market.set(o.id,clock);
 }
 const owner=stockOwner(entities),goal=owner?goodName(owner.simStock.goalGood):'',target=owner?Math.max(0,Math.round(n(owner.simStock.goalAmount))):0;
 if(!session.won&&goal&&target>0&&have(stock,goal)>=target){session.won=true;signal(owner.simStock.eventName,owner.id);try{setPhase('won','Objectif atteint : '+target+' '+goal+'.')}catch{}}
 for(const key of Object.keys(globals))if(key.startsWith('sim_'))delete globals[key];
 for(const [good,amount] of stock)globals['sim_'+(good===MONEY?'money':good)]=amount;
 Object.assign(globals,{sim_money:have(stock,MONEY),sim_running:running,sim_broken:broken,sim_goal:session.won?1:0});
 return true;
}
// What the interface shows, or null outside a simulation scene.
export function simulationHud(entities){
 if(!Array.isArray(entities)||!entities.some(o=>o.simStock||o.simMachine||o.simMarket))return null;
 const stock=session.stock||parseStock(stockOwner(entities)?.simStock.start||''),owner=stockOwner(entities),cap=owner?clamp(owner.simStock.capacity,1,1e6,50):0,goal=owner?goodName(owner.simStock.goalGood):'',target=owner?Math.max(0,Math.round(n(owner.simStock.goalAmount))):0;
 return {money:have(stock,MONEY),goods:[...stock].filter(([good])=>good!==MONEY).map(([good,amount])=>({good,amount,capacity:cap})),goal:goal&&target>0?{good:goal,amount:have(stock,goal),target}:null,won:session.won,
  machines:simMachines(entities).map(o=>{const s=machineState(o);return {id:o.id,name:String(o.name||'Machine'),status:machineStatus(o),progress:Math.round(s.progress*100),level:s.level,maxLevel:Math.round(clamp(o.simMachine.maxLevel,1,20,5)),wear:Math.round(s.wear),upgradeCost:upgradeCost(o),repairCost:Math.max(0,Math.round(n(o.simMachine.repairCost,15))),recipe:(goodName(o.simMachine.input)?Math.max(1,Math.round(n(o.simMachine.inputAmount,1)))+' '+goodName(o.simMachine.input)+' → ':'')+Math.max(1,Math.round(n(o.simMachine.outputAmount,1)))+' '+goodName(o.simMachine.output)}})};
}
