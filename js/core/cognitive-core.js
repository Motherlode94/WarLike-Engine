// @ts-check
/**
 * WARAI.01 — cognitive scheduler: decides WHEN each agent runs, never what it thinks (no game rule here).
 *  - Due agents come out of a heap: an agent that is not due costs nothing.
 *  - A tick runs the due agents phase by phase, then by priority, then by due time, then by registration order.
 *  - When the frame budget is spent the other due agents wait, keep their turn, and the ones that waited
 *    `maxDeferrals` ticks go first at the next one: nobody starves.
 *  - Callbacks are synchronous: the budget is checked BETWEEN two agents and an overrun is reported, not interrupted.
 */
export const CognitiveStatus=Object.freeze({IDLE:'idle',RUNNING:'running',PAUSED:'paused',ERROR:'error'});
export const COGNITIVE_PHASES=Object.freeze(['perception','memory','interpretation','decision','action']);
const MAX_AGENTS=4096,SAMPLES=64;

/**
 * @typedef {{id:string,intervalMs?:number,frequencyHz?:number,delayMs?:number,priority?:number,budgetMs?:number,phase?:string,enabled?:boolean,tick:(context:any)=>void}} AgentDefinition
 * @typedef {{id:string,tick:(context:any)=>void,intervalMs:number,priority:number,budgetMs:number,phase:string,enabled:boolean,delayMs:number,nextTickMs:number,lastTickMs:number|null,startedMs:number,order:number,version:number,deferrals:number,executions:number,errors:number,overruns:number,missed:number,lastDurationMs:number,maxDurationMs:number,samples:number[]}} Agent
 * @typedef {{due:number,order:number,version:number,agent:Agent}} Slot
 */

const finite=(/** @type {any} */v,/** @type {string} */name)=>{const n=Number(v);if(typeof v==='boolean'||v===null||v===''||!Number.isFinite(n))throw Error('WarAI : '+name+' doit être un nombre.');return n};
/** @param {any} d @param {number} fallback */
function intervalOf(d,fallback){
 if(d.intervalMs!==undefined){const v=finite(d.intervalMs,'intervalMs');if(v<=0)throw Error('WarAI : intervalMs doit être positif.');return v}
 if(d.frequencyHz!==undefined){const v=finite(d.frequencyHz,'frequencyHz');if(v<=0)throw Error('WarAI : frequencyHz doit être positif.');return 1000/v}
 return fallback;
}
const before=(/** @type {Slot} */a,/** @type {Slot} */b)=>a.due!==b.due?a.due<b.due:a.order<b.order;

/** @param {{maxAgents?:number,budgetMs?:number,maxDeferrals?:number,phaseOrder?:readonly string[],now?:()=>number,onError?:(error:any,agent:any,context:any)=>void,onOverrun?:(agent:any,durationMs:number)=>void}} [options] */
export function createCognitiveCore({maxAgents=MAX_AGENTS,budgetMs=4,maxDeferrals=8,phaseOrder=COGNITIVE_PHASES,now=()=>globalThis.performance?.now?.()??Date.now(),onError,onOverrun}={}){
 const limit=Math.max(1,Math.floor(finite(maxAgents,'maxAgents'))),budget=Math.max(0,finite(budgetMs,'budgetMs')),patience=Math.max(1,Math.floor(finite(maxDeferrals,'maxDeferrals')));
 const rank=new Map(phaseOrder.map((p,i)=>[p,i])),rankOf=(/** @type {Agent} */a)=>rank.get(a.phase)??rank.size;
 /** @type {Map<string,Agent>} */const agents=new Map();
 /** @type {Slot[]} */let heap=[];
 /** @type {Agent[]} */let waiting=[];
 let elapsed=0,frame=0,serial=0,generation=0,running=false,paused=false,failed=false;
 let last={processed:0,skipped:0,missed:0,overruns:0,durationMs:0};

 const swap=(/** @type {number} */a,/** @type {number} */b)=>{const t=heap[a];heap[a]=heap[b];heap[b]=t};
 /** @param {Slot} slot */
 function push(slot){let i=heap.push(slot)-1;while(i>0){const p=i-1>>1;if(!before(heap[i],heap[p]))break;swap(i,p);i=p}}
 function pop(){const top=heap[0],end=/** @type {Slot} */(heap.pop());if(heap.length){heap[0]=end;for(let i=0;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&before(heap[l],heap[m]))m=l;if(r<heap.length&&before(heap[r],heap[m]))m=r;if(m===i)break;swap(i,m);i=m}}return top}
 const current=(/** @type {Slot} */s)=>agents.get(s.agent.id)===s.agent&&s.version===s.agent.version&&s.agent.enabled;
 /** Plans the next run; the slots written before are void. @param {Agent} a @param {number} due */
 function plan(a,due){a.nextTickMs=due;a.version++;a.deferrals=0;if(a.enabled)push({due,order:a.order,version:a.version,agent:a});if(heap.length>64&&heap.length>agents.size*4)heap=rebuilt()}
 function rebuilt(){const live=heap.filter(current).sort((x,y)=>before(x,y)?-1:1);return live}
 const phaseName=(/** @type {any} */p)=>{if(typeof p!=='string'||!p||p.length>64)throw Error('WarAI : phase invalide.');return p};

 /** @param {AgentDefinition} definition */
 function register(definition){
  if(!definition||typeof definition!=='object')throw Error('Invalid cognitive agent');
  const id=typeof definition.id==='string'?definition.id.trim():'';
  if(!id||id.length>128)throw Error('Invalid cognitive agent id');
  if(agents.has(id))throw Error('Duplicate cognitive agent: '+id);
  if(agents.size>=limit)throw Error('Cognitive agent limit reached ('+limit+')');
  if(typeof definition.tick!=='function')throw Error('Cognitive agent '+id+' has no tick function');
  const intervalMs=intervalOf(definition,100),delayMs=definition.delayMs===undefined?intervalMs:Math.max(0,finite(definition.delayMs,'delayMs'));
  /** @type {Agent} */
  const agent={id,tick:definition.tick,intervalMs,priority:finite(definition.priority??0,'priority'),budgetMs:Math.max(0,finite(definition.budgetMs??0,'budgetMs')),phase:phaseName(definition.phase??'decision'),enabled:definition.enabled!==false,delayMs,
   nextTickMs:0,lastTickMs:null,startedMs:elapsed,order:serial++,version:0,deferrals:0,executions:0,errors:0,overruns:0,missed:0,lastDurationMs:0,maxDurationMs:0,samples:[]};
  agents.set(id,agent);plan(agent,elapsed+delayMs);return id;
 }
 const unregister=(/** @type {string} */id)=>agents.delete(id);
 function setEnabled(/** @type {string} */id,enabled=true){
  const a=agents.get(id);if(!a)return false;const on=Boolean(enabled);if(on===a.enabled)return true;
  a.enabled=on;if(on)a.startedMs=elapsed;plan(a,elapsed);return true;
 }
 /** The agent runs at the next tick, whatever its rhythm. @param {string} id */
 function wake(id){const a=agents.get(id);if(!a||!a.enabled)return false;plan(a,elapsed);return true}
 /** @param {string|(Partial<AgentDefinition>&{id:string})} target @param {Partial<AgentDefinition>} [patch] */
 function update(target,patch){
  const d=typeof target==='string'?{...patch,id:target}:target;if(!d||typeof d!=='object')return false;
  const a=agents.get(d.id);if(!a)return false;
  // Everything is checked before anything changes.
  if(d.tick!==undefined&&typeof d.tick!=='function')throw Error('Cognitive agent '+d.id+' has no tick function');
  const interval=intervalOf(d,a.intervalMs),priority=d.priority===undefined?a.priority:finite(d.priority,'priority'),own=d.budgetMs===undefined?a.budgetMs:Math.max(0,finite(d.budgetMs,'budgetMs')),phase=d.phase===undefined?a.phase:phaseName(d.phase);
  if(d.tick)a.tick=d.tick;a.priority=priority;a.budgetMs=own;a.phase=phase;
  if(interval!==a.intervalMs){a.intervalMs=interval;if(a.enabled&&!waiting.includes(a))plan(a,(a.lastTickMs??a.startedMs)+interval)}
  if(d.enabled!==undefined)setEnabled(d.id,d.enabled);
  return true;
 }
 /** @param {Agent} a @param {number} delta @param {any} context */
 function run(a,delta,context){
  const start=now(),since=elapsed-(a.lastTickMs??a.startedMs);
  try{a.tick({...context,agentId:a.id,elapsedMs:elapsed,frame,deltaMs:delta,sinceLastMs:since})}
  catch(error){a.errors++;failed=true;if(typeof onError==='function')onError(error,a,context)}
  const spent=Math.max(0,now()-start);a.executions++;a.lastTickMs=elapsed;a.lastDurationMs=spent;a.maxDurationMs=Math.max(a.maxDurationMs,spent);a.samples.push(spent);if(a.samples.length>SAMPLES)a.samples.shift();
  if(a.budgetMs>0&&spent>a.budgetMs){a.overruns++;last.overruns++;if(typeof onOverrun==='function')onOverrun(a,spent)}
 }
 /** @param {number} dt milliseconds @param {any} [context] */
 function tick(dt,context={}){
  const result=()=>({...last,elapsed,frame});
  // A callback that ticks its own scheduler would run agents inside agents.
  if(running)throw Error('WarAI : tick() appelé depuis un agent.');
  const delta=Number(dt);last={processed:0,skipped:0,missed:0,overruns:0,durationMs:0};
  if(paused||!Number.isFinite(delta)||delta<=0)return result();
  elapsed+=delta;frame++;failed=false;running=true;const mine=generation,start=now();
  try{
   const due=new Set(waiting.filter(a=>agents.get(a.id)===a&&a.enabled));waiting=[];
   while(heap.length&&heap[0].due<=elapsed+1e-6){const slot=pop();if(current(slot))due.add(slot.agent)}
   const ready=[...due];
   const starving=(/** @type {Agent} */a)=>a.deferrals>=patience;
   ready.sort((a,b)=>Number(starving(b))-Number(starving(a))||(starving(a)?a.nextTickMs-b.nextTickMs:rankOf(a)-rankOf(b)||b.priority-a.priority||a.nextTickMs-b.nextTickMs)||a.order-b.order);
   for(const a of ready){
    if(generation!==mine)break;
    if(agents.get(a.id)!==a||!a.enabled)continue;// removed or stopped by an agent that ran before it
    // At least one agent runs per tick, so a budget that is always spent never stops the queue.
    if(budget>0&&last.processed>0&&now()-start>=budget){a.deferrals++;last.skipped++;waiting.push(a);continue}
    const planned=a.nextTickMs,version=a.version;run(a,delta,context);last.processed++;
    if(generation!==mine)break;
    if(agents.get(a.id)!==a||a.version!==version)continue;// planned again from inside its own callback
    // The next turn follows the previous due time (no drift); the turns already gone are counted, not replayed.
    const late=Math.max(0,Math.floor((elapsed-planned)/a.intervalMs+1e-9));a.missed+=late;last.missed+=late;plan(a,planned+(late+1)*a.intervalMs);
   }
  }finally{running=false;last.durationMs=Math.max(0,now()-start)}
  return result();
 }
 /** Starts over with the same agents. */
 function reset(){generation++;elapsed=0;frame=0;paused=false;failed=false;heap=[];waiting=[];for(const a of agents.values()){Object.assign(a,{lastTickMs:null,startedMs:0,executions:0,errors:0,overruns:0,missed:0,lastDurationMs:0,maxDurationMs:0,samples:[]});plan(a,a.delayMs)}}
 /** Forgets every agent: no callback, and nothing it holds, stays reachable (Stop, new scene). Safe from inside a callback. */
 function clear(){generation++;agents.clear();heap=[];waiting=[];elapsed=0;frame=0;paused=false;failed=false;last={processed:0,skipped:0,missed:0,overruns:0,durationMs:0}}
 const p95=(/** @type {number[]} */v)=>v.length?[...v].sort((a,b)=>a-b)[Math.min(v.length-1,Math.ceil(v.length*.95)-1)]:0;
 function snapshot(){return {status:paused?CognitiveStatus.PAUSED:running?CognitiveStatus.RUNNING:failed?CognitiveStatus.ERROR:CognitiveStatus.IDLE,elapsedMs:elapsed,frame,budgetMs:budget,last:{...last},
  agents:[...agents.values()].map(a=>({id:a.id,intervalMs:a.intervalMs,priority:a.priority,budgetMs:a.budgetMs,phase:a.phase,enabled:a.enabled,nextTickMs:a.nextTickMs,lastTickMs:a.lastTickMs,deferrals:a.deferrals,lastDurationMs:a.lastDurationMs,maxDurationMs:a.maxDurationMs,p95DurationMs:p95(a.samples),executions:a.executions,errors:a.errors,overruns:a.overruns,missed:a.missed}))}}
 return Object.freeze({register,unregister,destroyAgent:unregister,update,setEnabled,wake,has:(/** @type {string} */id)=>agents.has(id),get size(){return agents.size},tick,pause:()=>{paused=true},resume:()=>{paused=false},reset,clear,snapshot});
}
export const createCognitiveScheduler=createCognitiveCore;
