import test from 'node:test';
import assert from 'node:assert/strict';
import {readGameDockPreference,dockDropEdge,oppositeDockEdge,GAME_DOCK_PREF_KEY,GAME_DOCK_BACKUP_KEY} from '../js/ui/scene-game-dock.js';
const storage=seed=>{const values=new Map(Object.entries(seed));return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),values}};
test('legacy Game dock preference migration is backed up, idempotent and UI-only',()=>{
 const old=JSON.stringify({open:true,layout:'floating',split:.6,view:{stats:true}}),project='{"entities":[{"id":7}]}';
 const s=storage({[GAME_DOCK_PREF_KEY]:old,'warlike.hub.project.old':project});
 const p=readGameDockPreference(s);assert.equal(p.version,2);assert.equal(p.layout,'docked');assert.equal(p.edge,'right');assert.equal(p.open,true);assert.equal(p.split,.6);assert.equal(p.view.stats,true);
 assert.equal(s.getItem(GAME_DOCK_BACKUP_KEY),old);assert.equal(s.getItem('warlike.hub.project.old'),project);
 s.setItem(GAME_DOCK_PREF_KEY,JSON.stringify({...p,layout:'floating',edge:'bottom'}));
 assert.equal(readGameDockPreference(s).layout,'floating');assert.equal(readGameDockPreference(s).edge,'bottom');assert.equal(s.getItem(GAME_DOCK_BACKUP_KEY),old);
});
test('fresh and corrupt preferences are safe; backup failure leaves old value unchanged',()=>{
 assert.equal(readGameDockPreference(storage({})).layout,'docked');
 assert.deepEqual(readGameDockPreference(storage({[GAME_DOCK_PREF_KEY]:'{broken'})),{});
 const old='{"open":true,"layout":"floating"}',s=storage({[GAME_DOCK_PREF_KEY]:old});s.setItem=()=>{throw Error('quota')};
 assert.equal(readGameDockPreference(s).layout,'floating');assert.equal(s.getItem(GAME_DOCK_PREF_KEY),old);
});
test('drag targets cover four edges, center and invalid geometry',()=>{
 const r={left:100,top:200,width:800,height:400};
 for(const [x,y,edge] of [[105,400,'left'],[895,400,'right'],[500,205,'top'],[500,595,'bottom'],[500,400,'tabs']])assert.equal(dockDropEdge(r,x,y),edge);
 assert.equal(dockDropEdge(r,0,0),'tabs');assert.equal(dockDropEdge({...r,width:0},100,200),'tabs');
 assert.equal(oppositeDockEdge('left'),'right');assert.equal(oppositeDockEdge('top'),'bottom');
});
