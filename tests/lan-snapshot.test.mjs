// What a LAN guest accepts as the host's world, and the guest's own way out of a room.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lanEntitiesRefusal,LAN_ENTITY_TYPES,MAX_LAN_ENTITIES} from '../js/core/lan-snapshot.js';
import {lanState} from '../js/core/lan-state.js';

const thing=(id,type='object',extra={})=>({id,name:'o'+id,type,x:id,y:0,w:16,h:16,...extra});
test('a guest accepts every kind of object a scene holds — a Tilemap too',()=>{
 // A 2D scene with a Tilemap was refused whole, without a word: the guest waited for the host for ever.
 const scene=[thing(1,'player'),thing(2,'character'),thing(3,'prefab'),thing(4,'mesh3d'),thing(5,'object'),thing(6,'tilemap',{tilemap2d:{tileSize:32,columns:20,rows:12,cells:{'2,2':'grass'}}}),thing(7,'road-junction')];
 assert.equal(lanEntitiesRefusal(scene),'');
 for(const type of ['object','player','character','prefab','mesh3d','tilemap','terrain3d','road','road-junction'])assert.ok(LAN_ENTITY_TYPES.includes(type),type);
});
test('what is not a scene is refused, with a reason the guest can read',()=>{
 assert.match(lanEntitiesRefusal(null),/aucun objet/);assert.match(lanEntitiesRefusal(Array.from({length:MAX_LAN_ENTITIES+1},(_,i)=>thing(i+1))),/plus de 256 objets/);
 assert.equal(lanEntitiesRefusal(Array.from({length:MAX_LAN_ENTITIES},(_,i)=>thing(i+1))),'');
 assert.match(lanEntitiesRefusal([thing(1),thing(2,'script')]),/type « script » inconnu/);assert.match(lanEntitiesRefusal([thing(1),null]),/type « \? » inconnu/);
 assert.match(lanEntitiesRefusal([thing(1,'object',{type:'x'.repeat(200)})]),/type « x{24} » inconnu/,'a long name is cut');
 for(const bad of [[thing(1),thing(1)],[thing(0)],[thing(1.5)],[thing(1,'object',{x:NaN})],[thing(1,'object',{w:0})],[{id:1,type:'object'}],[thing(1,'road',{w:undefined})],[thing(1,'terrain3d',{w:undefined})]])assert.match(lanEntitiesRefusal(bad),/sans identifiant ou sans dimensions/,JSON.stringify(bad).slice(0,80));
});
test('the guest is told why a world is refused, and its inputs stop while its own menu is open',()=>{
 const play=readFileSync(new URL('../js/core/lan-play.js',import.meta.url),'utf8');
 assert.match(play,/refused=lanEntitiesRefusal\(incoming\.entities\);if\(refused\)\{lanState\.status='Scène de l’hôte refusée : '\+refused;changed\(\);return\}/);
 assert.match(play,/refused\?'Scène de l’hôte refusée : '\+refused:'En attente de la scène de l’hôte'/,'the reason stays shown between two snapshots');
 assert.match(play,/const blocked=gameplayInputBlocked\(\)\|\|!gameIsRunning\(\)\|\|lanState\.menuOpen/);
 assert.equal(lanState.menuOpen,false);assert.equal((play.match(/menuOpen:false/g)||[]).length,2,'joining and leaving close the menu');
});
test('a guest can leave by itself: Escape opens its own menu without pausing the host',()=>{
 const ui=readFileSync(new URL('../js/runtime/ui/game-flow-ui.js',import.meta.url),'utf8');
 assert.match(ui,/if\(event\.key==='Escape'&&isLanGuest\(\)&&gameSession\.phase==='playing'&&!gameSession\.dialogue\)\{[^}]*lanState\.menuOpen=!lanState\.menuOpen;[^}]*return\}/,'the guest never calls setGamePhase');
 assert.match(ui,/const ownMenu=active&&isLanGuest\(\)&&lanState\.menuOpen&&gameSession\.phase==='playing';/);
 assert.match(ui,/if\(ownMenu\)action\(menu,'Retour au jeu',\(\)=>\{lanState\.menuOpen=false\},'bp-primary'\)/);
 assert.match(ui,/action\(menu,'Quitter le salon',\(\)=>document\.dispatchEvent\(new Event\('warlike:lan-leave'\)\)/);
 assert.match(ui,/lanState\.peerId,lanState\.menuOpen,/,'the menu is redrawn when it opens or closes');
});
