// UI-only Scene/Game layout, independent from scenes and project storage.
export const GAME_DOCK_PREF_KEY='warlike.gameView.detached.v1';
export const GAME_DOCK_BACKUP_KEY='warlike.gameView.before-docking.v2';
export const DOCK_EDGES=Object.freeze(['left','right','top','bottom']);
export function readGameDockPreference(storage){
 let raw=null,v={};
 try{raw=storage?.getItem(GAME_DOCK_PREF_KEY);const parsed=JSON.parse(raw||'{}');if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))v=parsed}catch{return {}}
 if(v.version===2)return v;
 // Old open floating panels used to be the default. Migrate once, retaining a recovery copy.
 const next={...v,version:2,edge:'right',layout:'docked'};
 try{
  if(raw!==null&&raw!==undefined&&storage.getItem(GAME_DOCK_BACKUP_KEY)===null)storage.setItem(GAME_DOCK_BACKUP_KEY,raw);
  storage?.setItem(GAME_DOCK_PREF_KEY,JSON.stringify(next));
 }catch{return v}
 return next;
}
export function dockDropEdge(rect,x,y){
 if(!rect||rect.width<=0||rect.height<=0)return 'tabs';
 const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height;
 if(u<0||u>1||v<0||v>1)return 'tabs';
 const candidates=[['left',u],['right',1-u],['top',v],['bottom',1-v]].sort((a,b)=>a[1]-b[1]);
 return candidates[0][1]<=.25?candidates[0][0]:'tabs';
}
export const oppositeDockEdge=edge=>({left:'right',right:'left',top:'bottom',bottom:'top'})[edge]||'tabs';

// Unity puts Scene and Game in one tab group by default. Older layouts could keep the Game view floating over the
// Scene (the first « Jeu » window was a floating panel). Upgrade such a layout once: the Game view goes back to the
// « Jeu » tab beside « Scène ». UI only (two editor-preference keys): no project, scene, entity or save key is read or
// written. The previous values are kept in GAME_TABS_BACKUP_KEY, the upgrade runs once (idempotent), and a floating
// Game view chosen afterwards is kept. Anything unreadable or unwritable leaves every key exactly as it was.
export const GAME_TABS_UPGRADE_KEY='warlike.gameView.tabs-upgrade.v3';
export const GAME_TABS_BACKUP_KEY='warlike.gameView.before-tabs.v3';
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
/** @returns {boolean} true when a floating Game view was put back in the Scene's tab group */
export function upgradeGameViewToTabs(storage,layoutKey='warlike.workspace.layout.v1'){
 try{
  if(!storage||storage.getItem(GAME_TABS_UPGRADE_KEY)==='done')return false;
  const layoutRaw=storage.getItem(layoutKey),prefRaw=storage.getItem(GAME_DOCK_PREF_KEY);
  let layout={},pref={};
  if(layoutRaw!==null&&layoutRaw!==undefined){layout=JSON.parse(layoutRaw);if(!plain(layout))return false}
  if(prefRaw!==null&&prefRaw!==undefined){pref=JSON.parse(prefRaw);if(!plain(pref))return false}
  const floatingWindow=plain(layout.float)&&plain(layout.float.game);
  const floatingPref=pref.open===true&&pref.layout==='floating';
  if(!floatingWindow&&!floatingPref){storage.setItem(GAME_TABS_UPGRADE_KEY,'done');return false}
  if(storage.getItem(GAME_TABS_BACKUP_KEY)===null)storage.setItem(GAME_TABS_BACKUP_KEY,JSON.stringify({layout:layoutRaw,pref:prefRaw}));
  if(floatingWindow){
   const next={...layout,float:{...layout.float}};delete next.float.game;
   if(Array.isArray(next.tabGroups))next.tabGroups=next.tabGroups.map(g=>Array.isArray(g)?g.filter(k=>k!=='game'):g).filter(g=>!Array.isArray(g)||g.length>1);
   storage.setItem(layoutKey,JSON.stringify(next));
  }
  storage.setItem(GAME_DOCK_PREF_KEY,JSON.stringify({...pref,version:2,open:false,layout:'docked'}));
  storage.setItem(GAME_TABS_UPGRADE_KEY,'done');
  return true;
 }catch{return false}
}
