import test from 'node:test';
import assert from 'node:assert/strict';
import {readGameDockPreference,dockDropEdge,oppositeDockEdge,upgradeGameViewToTabs,GAME_DOCK_PREF_KEY,GAME_DOCK_BACKUP_KEY,GAME_TABS_UPGRADE_KEY,GAME_TABS_BACKUP_KEY} from '../js/ui/scene-game-dock.js';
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

const LAYOUT='warlike.workspace.layout.v1';
const projectKeys={'warlike.hub.projects.v1':'[{"id":"p"}]','warlike.hub.project.p':'{"entities":[{"id":7}]}','warlike.save.v1:p':'{"level":3}','warlike.prefs.v1:p':'{"volume":.4}'};
test('a Game view left floating over the Scene goes back to its tab once; backup kept, projects untouched',()=>{
 const layout=JSON.stringify({leftWidth:205,rightWidth:325,float:{game:{x:640,y:130,width:560,height:360},console:{x:5,y:5,width:300,height:200}},tabGroups:[['game','console'],['hierarchy','project']],slots:{hierarchy:'left'}});
 const pref=JSON.stringify({version:2,open:true,layout:'floating',edge:'right',split:.6,view:{stats:true}});
 const s=storage({[LAYOUT]:layout,[GAME_DOCK_PREF_KEY]:pref,...projectKeys});
 assert.equal(upgradeGameViewToTabs(s),true);
 const next=JSON.parse(s.getItem(LAYOUT));
 assert.equal(next.float.game,undefined);assert.deepEqual(next.float.console,{x:5,y:5,width:300,height:200},'other floating windows keep their place');
 assert.deepEqual(next.tabGroups,[['hierarchy','project']]);assert.equal(next.leftWidth,205);
 const p=JSON.parse(s.getItem(GAME_DOCK_PREF_KEY));assert.equal(p.open,false);assert.equal(p.layout,'docked');assert.equal(p.split,.6);assert.equal(p.view.stats,true);
 assert.deepEqual(JSON.parse(s.getItem(GAME_TABS_BACKUP_KEY)),{layout,pref});
 for(const [k,v] of Object.entries(projectKeys))assert.equal(s.getItem(k),v,k);
 // Idempotent: nothing changes the second time, and a floating Game view chosen afterwards is kept.
 const again=JSON.stringify({...next,float:{game:{x:10,y:40,width:500,height:300}}}),prefAgain=JSON.stringify({...p,open:true,layout:'floating'});
 s.setItem(LAYOUT,again);s.setItem(GAME_DOCK_PREF_KEY,prefAgain);
 assert.equal(upgradeGameViewToTabs(s),false);assert.equal(s.getItem(LAYOUT),again);assert.equal(s.getItem(GAME_DOCK_PREF_KEY),prefAgain);
 assert.deepEqual(JSON.parse(s.getItem(GAME_TABS_BACKUP_KEY)),{layout,pref},'the first backup is never overwritten');
});
test('a Game view docked beside the Scene, a fresh install and unreadable keys are left as they are',()=>{
 const docked=JSON.stringify({float:{},slots:{game:'bottom'}}),pref=JSON.stringify({version:2,open:true,layout:'docked',edge:'bottom'});
 const a=storage({[LAYOUT]:docked,[GAME_DOCK_PREF_KEY]:pref});
 assert.equal(upgradeGameViewToTabs(a),false);assert.equal(a.getItem(LAYOUT),docked);assert.equal(a.getItem(GAME_DOCK_PREF_KEY),pref);assert.equal(a.getItem(GAME_TABS_BACKUP_KEY),null);assert.equal(a.getItem(GAME_TABS_UPGRADE_KEY),'done');
 const fresh=storage({});assert.equal(upgradeGameViewToTabs(fresh),false);assert.equal(fresh.getItem(GAME_TABS_UPGRADE_KEY),'done');
 for(const bad of ['{broken','[]','null','7']){
  const s=storage({[LAYOUT]:bad,[GAME_DOCK_PREF_KEY]:pref});
  assert.equal(upgradeGameViewToTabs(s),false,bad);assert.equal(s.getItem(LAYOUT),bad);assert.equal(s.getItem(GAME_DOCK_PREF_KEY),pref);assert.equal(s.getItem(GAME_TABS_BACKUP_KEY),null);
 }
 assert.equal(upgradeGameViewToTabs(null),false);
});
test('a failed write leaves the old layout in place and retries next time',()=>{
 const layout=JSON.stringify({float:{game:{x:1,y:2,width:300,height:200}}});
 const s=storage({[LAYOUT]:layout});const set=s.setItem;s.setItem=(k,v)=>{if(k===GAME_TABS_BACKUP_KEY)throw Error('quota');set(k,v)};
 assert.equal(upgradeGameViewToTabs(s),false);assert.equal(s.getItem(LAYOUT),layout);assert.equal(s.getItem(GAME_TABS_UPGRADE_KEY),null);
 s.setItem=set;assert.equal(upgradeGameViewToTabs(s),true);assert.equal(JSON.parse(s.getItem(LAYOUT)).float.game,undefined);
});
