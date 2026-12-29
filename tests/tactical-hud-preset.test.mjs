import test from 'node:test';
import assert from 'node:assert/strict';
import {tacticalHudPreset,ensureTacticalHud,createHudAlertQueue,pushHudAlert,hudAlertText,clearHudAlerts,hudContrastRatio,HUD_CONTRAST_PRESET} from '../js/core/ui-hud-preset.js';
import {gameUiBinding,gameUiElements} from '../js/core/ui-game-overlay.js';
import {sequenceRuntime} from '../js/core/logic-sequences.js';

const byName=(entities,name)=>entities.find(e=>e.name===name);

test('preset layout: squad bottom-left, orders bottom-right, objective top-centre, centre clear (H2)',()=>{
 const entities=tacticalHudPreset({baseId:100});
 for(const [width,height] of [[1280,720],[1920,1080],[2560,1440],[3440,1440]]){
  const items=gameUiElements(entities,width,height);
  const rect=name=>items.find(i=>i.id===byName(entities,name).id).rect;
  const squad=rect('HUD Escouade'),command=rect('HUD Commandement'),objective=rect('HUD Objectif');
  assert.ok(squad.x<width/3&&squad.y+squad.height>height*2/3,`${width}x${height} squad`);
  assert.ok(command.x+command.width>width*2/3&&command.y+command.height>height*2/3,`${width}x${height} orders`);
  assert.ok(Math.abs(objective.x+objective.width/2-width/2)<2&&objective.y<height/4,`${width}x${height} objective`);
  for(const item of items){
   assert.ok(item.rect.x>=-1&&item.rect.y>=-1&&item.rect.x+item.rect.width<=width+1&&item.rect.y+item.rect.height<=height+1,`${width}x${height} ${item.id} inside`);
   const cx=item.rect.x+item.rect.width/2,cy=item.rect.y+item.rect.height/2;
   assert.ok(!(cx>width*.42&&cx<width*.58&&cy>height*.38&&cy<height*.62),`${width}x${height} centre clear`);
  }
 }
});

test('preset is data-driven: keys, labels, orders and minimap are options, no scene value baked in (H6)',()=>{
 const entities=tacticalHudPreset({baseId:7,selectionKey:'escouadeId',ammoKey:'cartouches',objectiveKey:'mission',minimap:true,mapTargets:'12, 34',
  orders:[{label:'Go',eventName:'ordre:go'}],labels:{health:'PV'}});
 assert.equal(byName(entities,'HUD Santé barre').uiElement.dataKey,'escouadeId');
 assert.equal(byName(entities,'HUD Munitions').uiElement.dataKey,'cartouches');
 assert.equal(byName(entities,'HUD Objectif texte').uiElement.dataKey,'mission');
 assert.equal(byName(entities,'HUD Santé label').uiElement.text,'PV');
 assert.equal(byName(entities,'HUD Ordre Go').uiElement.eventName,'ordre:go');
 assert.equal(byName(entities,'HUD Mini-carte').uiElement.mapTargets,'12, 34');
 assert.ok(!JSON.stringify(entities).includes('CENDRE'));
 assert.equal(byName(tacticalHudPreset(),'HUD Mini-carte'),undefined);
 const ids=entities.map(e=>e.id);assert.equal(new Set(ids).size,ids.length);
});

test('only order buttons take the pointer; panels and texts let clicks reach the terrain (H5)',()=>{
 for(const entity of tacticalHudPreset()){
  if(!entity.uiElement)continue;
  assert.equal(entity.uiElement.interactable,entity.uiElement.kind==='button',entity.name);
 }
});

test('contrast preset clears WCAG AA for every text pair, labels carry the meaning (H1)',()=>{
 for(const fg of [HUD_CONTRAST_PRESET.text,HUD_CONTRAST_PRESET.muted,HUD_CONTRAST_PRESET.ammo,HUD_CONTRAST_PRESET.alert,HUD_CONTRAST_PRESET.buttonText]){
  assert.ok(hudContrastRatio(fg,HUD_CONTRAST_PRESET.panel)>=4.5,fg+' on panel');
  assert.ok(hudContrastRatio(fg,HUD_CONTRAST_PRESET.button)>=4.5,fg+' on button');
 }
 assert.ok(hudContrastRatio('#ffffff','#000000')>20);
 assert.equal(hudContrastRatio('red','#000000'),0);
 const texts=tacticalHudPreset().filter(e=>e.uiElement?.kind==='text').map(e=>e.uiElement.text).join(' ');
 for(const label of ['Santé','Endurance','Munitions','Objectif'])assert.ok(texts.includes(label),label);
});

test('selection binding: change, death, removal and reload never show a stale value (H4)',()=>{
 const alpha={id:11,name:'Alpha',stats:{health:80,maxHealth:100,stamina:30,maxStamina:50}};
 const bravo={id:12,name:'Bravo',stats:{health:45,maxHealth:90,stamina:10,maxStamina:40}};
 const name={dataBinding:'selection'},hp={dataBinding:'selectedHealth'},st={dataBinding:'selectedStamina'};
 sequenceRuntime.globals={};
 assert.equal(gameUiBinding(name,[alpha,bravo]).text,'—');
 sequenceRuntime.globals.selectedId=11;
 assert.equal(gameUiBinding(name,[alpha,bravo]).text,'Alpha');
 assert.deepEqual(gameUiBinding(hp,[alpha,bravo]),{value:80,max:100,text:'80 / 100'});
 assert.equal(gameUiBinding(st,[alpha,bravo]).text,'30 / 50');
 sequenceRuntime.globals.selectedId=12;
 assert.equal(gameUiBinding(name,[alpha,bravo]).text,'Bravo');
 assert.equal(gameUiBinding(hp,[alpha,bravo]).text,'45 / 90');
 bravo.stats.health=0;
 assert.equal(gameUiBinding(name,[alpha,bravo]).text,'—');
 assert.equal(gameUiBinding(hp,[alpha,bravo]).text,'—');
 bravo.stats.health=45;bravo.enabled=false;
 assert.equal(gameUiBinding(name,[alpha,bravo]).text,'—');
 delete bravo.enabled;
 assert.equal(gameUiBinding(name,[alpha]).text,'—');
 // Scene reload clears globals (resetSequences): no stale selection.
 sequenceRuntime.globals={};
 assert.equal(gameUiBinding(name,[alpha,bravo]).text,'—');
 // Custom Inspector key, invalid key falls back to the default.
 sequenceRuntime.globals={escouadeId:11};
 assert.equal(gameUiBinding({...name,dataKey:'escouadeId'},[alpha]).text,'Alpha');
 assert.equal(gameUiBinding({...name,dataKey:'bad key!'},[alpha]).text,'—');
 sequenceRuntime.globals={};
});

test('alert queue is bounded, deduplicated and expires (objectives/alerts)',()=>{
 const queue=createHudAlertQueue({max:2,durationMs:1000});
 assert.equal(queue.push('  Contact ! ',0),true);
 assert.equal(queue.push('Contact !',10),false);
 assert.equal(queue.current(500),'Contact !');
 queue.push('Repli',600);queue.push('Objectif atteint',700);
 assert.equal(queue.size,2);
 assert.equal(queue.current(1200),'Objectif atteint');
 assert.equal(queue.current(2000),'');
});

test('binding resolution stays cheap for a full HUD (H3 measure)',()=>{
 const entities=tacticalHudPreset({minimap:true});
 const units=Array.from({length:64},(_,i)=>({id:1000+i,name:'U'+i,stats:{health:50,maxHealth:100,stamina:20,maxStamina:40}}));
 sequenceRuntime.globals={selectedId:1001,ammo:24,alert:''};
 const bound=entities.filter(e=>e.uiElement?.dataBinding).map(e=>e.uiElement);
 const start=performance.now(),frames=600;
 for(let frame=0;frame<frames;frame++)for(const element of bound)gameUiBinding(element,units);
 const perFrame=(performance.now()-start)/frames;
 console.log(`HUD bindings: ${bound.length} liaisons, ${perFrame.toFixed(3)} ms/frame`);
 assert.ok(perFrame<1,'HUD binding resolution under 1 ms per frame');
 sequenceRuntime.globals={};
});

test('ensureTacticalHud adds the HUD once, with fresh ids, and never duplicates it',()=>{
 const entities=[{id:41,name:'Unité'},{id:7,name:'Sol'}];
 const first=ensureTacticalHud(entities,{name:'HUD Canvas'});
 assert.equal(first.created,true);
 assert.equal(first.canvas.hudPreset,'tactical-v1');
 assert.ok(first.canvas.id>41);
 const count=entities.length;
 const again=ensureTacticalHud(entities,{name:'HUD Canvas'});
 assert.equal(again.created,false);
 assert.equal(again.canvas.id,first.canvas.id);
 assert.equal(entities.length,count);
 const ids=entities.map(e=>e.id);assert.equal(new Set(ids).size,ids.length);
 // A differently named HUD is a separate, deliberate canvas.
 assert.equal(ensureTacticalHud(entities,{name:'HUD Secondaire'}).created,true);
});

test('no selection shows the preset none label, not a bare dash',()=>{
 const entities=tacticalHudPreset();
 const selection=byName(entities,'HUD Sélection').uiElement;
 assert.equal(selection.dataNoneText,'Aucune sélection');
 sequenceRuntime.globals={};
 assert.equal(gameUiBinding(selection,entities).text,'Aucune sélection');
 sequenceRuntime.globals={selectedId:999};
 assert.equal(gameUiBinding(selection,entities).text,'Aucune sélection');
 const custom=byName(tacticalHudPreset({labels:{none:'Rien de sélectionné'}}),'HUD Sélection').uiElement;
 assert.equal(gameUiBinding(custom,entities).text,'Rien de sélectionné');
 // Bars keep the dash: only the name line carries the label.
 assert.equal(gameUiBinding(byName(entities,'HUD Santé barre').uiElement,entities).text,'—');
 sequenceRuntime.globals={};
});

test('alert queue is wired: Hud.Alert pushes, the binding reads, expiry clears',()=>{
 clearHudAlerts();sequenceRuntime.globals={};
 const alert=byName(tacticalHudPreset(),'HUD Alerte').uiElement;
 assert.equal(alert.dataBinding,'alert');
 assert.equal(gameUiBinding(alert,[]).text,'');
 assert.equal(pushHudAlert('Contact ennemi'),true);
 assert.equal(pushHudAlert('Contact ennemi'),false);
 assert.equal(gameUiBinding(alert,[]).text,'Contact ennemi');
 assert.equal(hudAlertText(Date.now()+60000),'');
 assert.equal(gameUiBinding(alert,[]).text,'');
 // A project script writing the variable directly still shows when the
 // queue is empty; the queue wins while it holds a live alert.
 sequenceRuntime.globals={alert:'Message du projet'};
 assert.equal(gameUiBinding(alert,[]).text,'Message du projet');
 pushHudAlert('Alerte moteur');
 assert.equal(gameUiBinding(alert,[]).text,'Alerte moteur');
 clearHudAlerts();
 assert.equal(gameUiBinding(alert,[]).text,'Message du projet');
 sequenceRuntime.globals={};
});
