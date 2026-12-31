// PERF P0 (capture Hardi 2,7 FPS / 3672 draw calls) — compteurs simulés.
//
// Avant : RTSOrderPreview replanifiait la destination de groupe à chaque
// frame tant que le clic droit était maintenu (120 frames immobiles =
// 120 plans), et RTSUnitCombat.AdvanceTo appelait SetDestination à chaque
// frame de poursuite (60 appels/s par unité en chasse).
// Après : dirty-check de la preview (centre / forward / sélection) et
// garde AdvanceTo (destination bougée > 1 m, ou >= 0,25 s, ou pas de
// chemin après un succès) — sans changement visuel ni d'ordre confirmé :
// au relâchement, le dernier plan est forcé si le pointeur a bougé depuis
// le plan montré, puis exactement ce plan est confirmé.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {defaultNavMeshAgent,agentState} from '../js/core/nav-mesh-agent.js';
import {destinationPreview,clearDestinationPreviews} from '../js/core/destination-preview.js';
import {clearAllGhosts} from '../js/core/ghost-preview.js';
import {clearAllMarkers} from '../js/core/ground-markers.js';

const previewSource=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSOrderPreview.wls',import.meta.url),'utf8');
const combatSource=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSUnitCombat.wls',import.meta.url),'utf8');

const STUBS={
  RTSUnitOrders:`using UnityEngine;
public class RTSUnitOrders : MonoBehaviour {
  public bool selected = true;
  public bool moving = false;
}`,
  RTSUnitIdentity:`using UnityEngine;
public class RTSUnitIdentity : MonoBehaviour {
  public bool alive = true;
  public int factionId = 0;
  public int unitId = 0;
}`,
  RTSUnitHealth:`using UnityEngine;
public class RTSUnitHealth : MonoBehaviour {
  public float totalDamageReceived = 0f;
  public bool IsAlive() { return true; }
}`,
  RTSUnitAnimation:`using UnityEngine;
public class RTSUnitAnimation : MonoBehaviour {
  public void Fire() { }
}`,
};
const attach=(id,values={})=>({scriptId:id,name:id+'.wls',enabled:true,values,unityAxes:true});
const projectScripts=extra=>Object.entries({...STUBS,...extra})
  .map(([id,source])=>({id,name:id+'.wls',language:'warscript',source}));

// --- Preview : maintien immobile, dirty-check, relâchement exact ---------
function previewScene(){
  clearDestinationPreviews();clearAllGhosts();clearAllMarkers();
  const camera={id:1,name:'Main Camera',type:'object',x:0,y:0,w:32,h:32,
    depth3d:32,elevation3d:10,sceneCamera3d:{enabled:true}};
  const ground={id:2,name:'Ground',type:'object',layer:'Ground',
    x:-6400,y:-6400,w:12800,h:64,depth3d:12800,elevation3d:-1,
    boxCollider:{enabled:true}};
  const units=[0,1,2,3].map(i=>({id:10+i,name:'U'+i,type:'mesh3d',
    tags:['RTSUnit'],x:(i%2)*96-16,y:Math.floor(i/2)*96-16,w:32,h:64,
    depth3d:32,elevation3d:0,rotation:0,navMeshAgent:defaultNavMeshAgent(),
    warScripts:[attach('RTSUnitOrders')]}));
  const manager={id:30,name:'Commander',type:'object',x:0,y:0,w:16,h:16,
    depth3d:16,elevation3d:0,warScripts:[attach('RTSOrderPreview')]};
  const entities=[camera,ground,...units,manager];
  const H=600,pointer={screenX:0,screenY:0,screenWidth:800,screenHeight:H,
    buttons:new Set(),pressed:new Set(),released:new Set(),
    pressedAt:new Map(),dx:0,dy:0,scroll:0};
  const ctx={mode:'3d',entities,globals:{},keys:new Set(),
    pressedKeys:new Set(),previousKeys:new Set(),
    time:{scale:1,frame:0,targetFrameRate:-1},pointer,log:()=>{},
    activeCamera3dId:1,
    project:{id:'perf-p0',scripts:projectScripts({RTSOrderPreview:previewSource})},
    // Écran (origine bas-gauche) -> sol : 32 px/m, centre (400,300).
    screenPointToRay3d:(id,x,y)=>({origin:[(x-400)/32,10,(y-300)/32],
      direction:[0,-1,0]})};
  const runtime=new WarScriptRuntime();
  let plans=0,lastPlan=null;
  // Une frame au point sol (wx,wz) en mètres ; compte les nouveaux plans
  // (chaque PreviewGroupDestination crée un objet plan distinct).
  const frame=(wx,wz,{down=false,up=false,dt=1/60}={})=>{
    pointer.screenX=400+wx*32;pointer.screenY=H-(300+wz*32);
    pointer.pressed.clear();pointer.released.clear();
    if(down){pointer.buttons.add(1);pointer.pressed.add(1);
      pointer.pressedAt.set(1,{x:pointer.screenX,y:pointer.screenY});}
    if(up){pointer.buttons.delete(1);pointer.released.add(1);}
    runtime.update(dt,ctx);runtime.late();
    assert.deepEqual(runtime.errors,[]);
    const plan=destinationPreview('nav-preview:30');
    if(plan&&plan!==lastPlan){plans++;lastPlan=plan;}
    return plan;
  };
  return {units,manager,frame,plans:()=>plans,lastPlan:()=>lastPlan};
}

test('PERF P0 preview : maintien immobile 120 frames = 1 seul plan',()=>{
  const s=previewScene();
  s.frame(12,0,{down:true});
  for(let i=0;i<119;i++)s.frame(12,0);
  assert.equal(s.plans(),1,'120 frames immobiles, 1 plan (avant : 120)');
  // Micro-mouvement sous previewMinMove (0,05 m) : toujours pas de plan.
  for(let i=0;i<10;i++)s.frame(12.02,0);
  assert.equal(s.plans(),1,'micro-mouvement < 0,05 m ignoré');
  // Mouvement franc (centre déplacé, sous le seuil drag-to-orient) :
  // replanification, bornée par l’intervalle minimal.
  for(let i=0;i<10;i++)s.frame(13,0);
  assert.equal(s.plans(),2,'centre bougé de 1 m : 1 nouveau plan');
  assert.ok(Math.abs(s.lastPlan().center.x-13*64)<1,'centre du plan à 13 m');
  // Drag au-delà du seuil : centre = point d’appui, forward = glissement.
  for(let i=0;i<10;i++)s.frame(16,0);
  assert.equal(s.plans(),3,'forward apparu : 1 nouveau plan');
  assert.ok(Math.abs(s.lastPlan().center.x-12*64)<1,'centre revenu au point d’appui');
  // Rotation du forward de 90° : replanification ; micro-rotation : non.
  for(let i=0;i<10;i++)s.frame(12,4);
  assert.equal(s.plans(),4,'forward tourné de 90° : 1 nouveau plan');
  for(let i=0;i<10;i++)s.frame(12.01,4);
  assert.equal(s.plans(),4,'micro-rotation ignorée');
  // Sélection changée à pointeur immobile : replanification.
  // L’unité quitte la sélection (tag retiré : FindGameObjectsWithTag
  // lit les tags en direct, contrairement aux champs snapshot).
  s.units[3].tags=[];
  for(let i=0;i<10;i++)s.frame(12.01,4);
  assert.equal(s.plans(),5,'sélection changée : 1 nouveau plan');
  assert.equal(s.lastPlan().members.length,3,'plan pour 3 unités');
});

test('PERF P0 preview : relâchement force le dernier plan puis confirme exactement celui-ci',()=>{
  const s=previewScene();
  s.frame(12,0,{down:true});
  for(let i=0;i<30;i++)s.frame(12,0);
  assert.equal(s.plans(),1);
  // Pointeur bougé de 0,02 m (< previewMinMove) puis relâché aussitôt :
  // le plan confirmé doit être celui du point de relâchement, pas l’ancien.
  s.frame(12.02,0);
  assert.equal(s.plans(),1,'pas encore replanifié pendant le maintien');
  const shownBefore=s.lastPlan();
  const oldSlots=new Map(shownBefore.members.map(m=>[m.id,m.slot]));
  s.frame(12.02,0,{up:true});
  // Le plan forcé est confirmé dans la même frame (preview effacée) :
  // on le prouve par les destinations, décalées de 0,02 m par rapport
  // aux fantômes du plan précédent, centrées sur le point de relâchement.
  let sumX=0;
  for(const u of s.units){
    const d=agentState(u).destination;
    assert.ok(d,'destination confirmée pour '+u.name);
    assert.ok(Math.abs(d.x-oldSlots.get(u.id).x-0.02*64)<1,
      'dernier plan forcé au relâchement pour '+u.name);
    sumX+=d.x;
  }
  assert.ok(Math.abs(sumX/s.units.length-12.02*64)<2,
    'centre final au point de relâchement');
});

// --- AdvanceTo : poursuite bornée ---------------------------------------
test('PERF P0 AdvanceTo : poursuite 60 appels = au plus 4 SetDestination/s',()=>{
  const attacker={id:1,name:'A',type:'mesh3d',tags:['RTSUnit'],
    x:-16,y:-16,w:32,h:64,depth3d:32,elevation3d:0,rotation:0,
    navMeshAgent:defaultNavMeshAgent(),
    warScripts:[attach('RTSUnitIdentity',{factionId:0,unitId:1}),
      attach('RTSUnitHealth'),attach('RTSUnitAnimation'),
      attach('RTSUnitOrders',{selected:false}),
      attach('RTSUnitCombat',{chaseTarget:true,repositionUnderFire:false,
        detectionRange:40,attackRange:24,preferredRange:14,
        requireLineOfSight:false})]};
  const target={id:2,name:'B',type:'mesh3d',tags:['RTSUnit'],
    x:30*64-16,y:-16,w:32,h:64,depth3d:32,elevation3d:0,rotation:0,
    navMeshAgent:defaultNavMeshAgent(),
    warScripts:[attach('RTSUnitIdentity',{factionId:1,unitId:2}),
      attach('RTSUnitHealth')]};
  const entities=[attacker,target];
  const ctx={mode:'3d',entities,globals:{},keys:new Set(),
    pressedKeys:new Set(),previousKeys:new Set(),
    time:{scale:1,frame:0,targetFrameRate:-1},
    pointer:{screenX:0,screenY:0,screenWidth:800,screenHeight:600,
      buttons:new Set(),pressed:new Set(),released:new Set(),
      pressedAt:new Map()},
    log:()=>{},
    project:{id:'perf-p0-combat',
      scripts:projectScripts({RTSUnitCombat:combatSource})}};
  const runtime=new WarScriptRuntime();
  let calls=0,lastDestination=null;
  // Chaque SetDestination crée un nouvel objet destination d’agent.
  const frame=(dt=1/60)=>{
    runtime.update(dt,ctx);runtime.late();
    assert.deepEqual(runtime.errors,[]);
    const d=agentState(attacker).destination;
    if(d&&d!==lastDestination){calls++;lastDestination=d;}
  };
  for(let i=0;i<60;i++)frame();
  assert.ok(calls>=1,'la poursuite démarre');
  assert.ok(calls<=4,'60 appels de poursuite en 1 s : '+calls+
    ' SetDestination (avant : 60)');
  // Cible déplacée de 5 m : destination bougée > 1 m, réaction immédiate.
  const before=calls;
  target.x+=5*64;frame();
  assert.equal(calls,before+1,'destination bougée > 1 m : SetDestination immédiat');
  // Cible déplacée de 0,5 m : pas avant l’intervalle de 0,25 s.
  target.x+=0.5*64;
  for(let i=0;i<5;i++)frame();
  assert.equal(calls,before+1,'petit déplacement : garde temporelle');
  for(let i=0;i<20;i++)frame();
  assert.equal(calls,before+2,'après >= 0,25 s : SetDestination renouvelé');
});
