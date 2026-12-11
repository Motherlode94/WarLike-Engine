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
