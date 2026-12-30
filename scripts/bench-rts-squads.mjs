// Bench palier escouades RDC : N soldats Realistic Assets animés en
// escouades de 5 (modèle RTSSquad + RTSUnitIdentity.squadKey),
// simulés avec le vrai runtime WarScript et le vrai NavMeshAgent,
// en Node, hors navigateur.
//
// Usage : node scripts/bench-rts-squads.mjs [--units 50] [--frames 120]
// Paliers prévus : 50 (mesuré, tranche 1), puis 100/150/200/300
// (voir docs/rts-armee-extensible.md). Les chiffres sont ceux de la
// machine qui exécute : temps de frame logique (scripts IA/combat/
// escouades + NavMesh), mémoire process, entités et draw calls
// estimés (entités mesh actives). Le skinning CPU, le rendu GPU et
// les FPS navigateur ne sont PAS mesurés ici : à certifier dans le
// navigateur avec la scène réelle (perf-rts-combined.mjs).
import {readFileSync} from 'node:fs';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {updateNavMeshAgents,setAgentDestination}
  from '../js/core/nav-mesh-agent.js';

const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',import.meta.url),'utf8'));
const entities=scene.workspaces['3d'].entities;
const squadSource=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSSquad.wls',import.meta.url),'utf8');
const scriptOf=(e,name)=>(e.warScripts||[]).find(s=>s.name===name);

function cloneSoldier(model,nextId){
  const tree=[model,...entities.filter(e=>e.parentId===model.id)];
  const ids=new Map(tree.map((o,i)=>[o.id,nextId+i]));
  return tree.map(o=>{
    const copy=structuredClone(o);
    copy.id=ids.get(o.id);
    copy.parentId=o.id===model.id?null:ids.get(o.parentId);
    if(copy.warScripts)for(const s of copy.warScripts)
      for(const k of Object.keys(s.values||{}))
        if(ids.has(s.values[k]))s.values[k]=ids.get(s.values[k]);
    if(copy.socket3d&&ids.has(copy.socket3d.targetId))
      copy.socket3d.targetId=ids.get(copy.socket3d.targetId);
    delete copy.worldMatrix3d;delete copy.matrixReference3d;
    return copy;
  });
}

export function runBench(units=50,frames=120){
  const model=entities.find(e=>e.name==='Modèle · Soldat RD Congo');
  const squadSize=5,squads=Math.ceil(units/squadSize);
  const list=[];let nextId=10000;
  for(let s=0;s<squads;s++){
    const key='RDC-INF-'+String(s+1).padStart(2,'0');
    list.push({id:nextId++,name:'Escouade '+key,type:'object',x:0,y:0,w:64,h:64,
      depth3d:64,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,
      solid2d:false,solid3d:false,parentId:null,tags:['RTSSquad'],
      scripts:['bench-squad-'+s],
      warScripts:[{scriptId:'bench-squad-'+s,enabled:true,unityAxes:true,
        name:'RTSSquad.wls',source:squadSource,
        values:{squadKey:key,displayName:key,category:'Fusiliers',
          buildingType:'Caserne',factionId:0,targetSize:squadSize,cardSlot:-1}}]});
    for(let m=0;m<squadSize&&s*squadSize+m<units;m++){
      const index=s*squadSize+m;
      const copies=cloneSoldier(model,nextId);nextId+=copies.length;
      const soldier=copies[0];
      soldier.enabled=true;soldier.visible=true;
      soldier.name=key+' · Soldat '+(m+1);
      // Grille 3 m, départ décalé par escouade ; ordre de marche +20 m.
      const gx=(index%10)*3,gy=Math.floor(index/10)*3;
      const dx=gx*64-soldier.x,dy=gy*64-soldier.y;
      for(const c of copies){c.x+=dx;c.y+=dy}
      const identity=scriptOf(soldier,'RTSUnitIdentity.wls');
      identity.values={...identity.values,unitId:index+1,
        unitName:soldier.name,squadKey:key,category:'Fusiliers',
        role:m===0?'Chef':'Fusilier',factionId:0,playerControlled:true};
      list.push(...copies);
    }
  }
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  const soldiers=list.filter(e=>(e.tags||[]).includes('RTSUnit'));
  const step=()=>{runtime.update(0.05,ctx);runtime.late?.();
    updateNavMeshAgents(list,0.05,'3d')};
  for(let i=0;i<5;i++)step();
  for(const soldier of soldiers)
    setAgentDestination(list,soldier,
      {x:soldier.x,y:soldier.y+20*64},'3d');
  const memBefore=process.memoryUsage();
  for(let i=0;i<20;i++)step(); // chauffe
  const times=[];
  for(let i=0;i<frames;i++){
    const t0=performance.now();step();times.push(performance.now()-t0);
  }
  const memAfter=process.memoryUsage();
  if(runtime.errors.length)throw Error(runtime.errors.join('\n'));
  times.sort((a,b)=>a-b);
  const at=q=>times[Math.min(times.length-1,Math.floor(q*times.length))];
  const anchors=list.filter(e=>(e.tags||[]).includes('RTSSquad'));
  const alive=anchors.reduce((sum,a)=>
    sum+(scriptOf(a,'RTSSquad.wls').runtime?.fields?.aliveCount||0),0);
  const meshActive=list.filter(e=>e.type==='mesh3d'&&e.enabled!==false);
  return {
    units:soldiers.length,squads,frames,dtSeconds:0.05,
    aliveAggregated:alive,
    entities:list.length,
    meshEntitiesActive:meshActive.length,
    drawCallsEstimated:meshActive.length,
    frameLogicMs:{median:+at(0.5).toFixed(3),p95:+at(0.95).toFixed(3),
      max:+times[times.length-1].toFixed(3),
      mean:+(times.reduce((a,b)=>a+b,0)/times.length).toFixed(3)},
    memoryMB:{rssBefore:+(memBefore.rss/1048576).toFixed(1),
      rssAfter:+(memAfter.rss/1048576).toFixed(1),
      heapUsedAfter:+(memAfter.heapUsed/1048576).toFixed(1)},
    skinning:'non mesuré (pas de rendu Node) : pose/Animator graph présents, déformation GPU/CPU à certifier navigateur',
    renderer:'aucun (Node) : FPS et draw calls réels à certifier navigateur',
  };
}

if(import.meta.url===new URL(process.argv[1],'file:').href){
  const args=process.argv.slice(2);
  const value=(flag,fallback)=>{const i=args.indexOf(flag);
    return i>=0?Number(args[i+1]):fallback};
  console.log(JSON.stringify(
    runBench(value('--units',50),value('--frames',120)),null,2));
}
