// RTS command layer, after the controls shared by StarCraft II / Age of Empires /
// Company of Heroes: control groups (Ctrl+1..9 assign, 1..9 recall, Shift+1..9 add),
// attack-move (A + click), Shift-queued waypoints, oriented formations
// (box / line / column / wedge) and team fog of war (unexplored / explored / visible).
// Pure data helpers; the runtime (rts-orders.js, viewport-3d.js) applies them.
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;

export const FORMATIONS=Object.freeze(['box','line','column','wedge']);
// Slot offsets in a local frame (x = right, y = forward), then rotated to face `facing`
// (radians, 0 = +y). Spacing in scene pixels.
export function formationOffsets(count,shape='box',facing=0,spacing=56){
 const out=[];if(!(count>0))return out;
 if(shape==='line')for(let i=0;i<count;i++)out.push([(i-(count-1)/2)*spacing,0]);
 else if(shape==='column'){const cols=Math.min(2,count);for(let i=0;i<count;i++)out.push([((i%cols)-(cols-1)/2)*spacing,-Math.floor(i/cols)*spacing]);}
 else if(shape==='wedge'){out.push([0,0]);for(let i=1;i<count;i++){const row=Math.ceil(i/2),side=i%2?-1:1;out.push([side*row*spacing*.75,-row*spacing*.75]);}}
 else{const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols);for(let i=0;i<count;i++)out.push([((i%cols)-(cols-1)/2)*spacing,-(Math.floor(i/cols)-(rows-1)/2)*spacing]);}
 const c=Math.cos(facing),s=Math.sin(facing);
 return out.map(([x,y])=>[x*c+y*s,-x*s+y*c]);
}
export const facingTowards=(from,to)=>Math.atan2(n(to.x)-n(from.x),n(to.y)-n(from.y));

// Control groups live in the match, not in the saved scene (runtime only).
export function createControlGroups(){return {groups:new Map(),lastRecall:{key:null,at:-1}};}
export function assignGroup(cg,key,ids,{add=false}={}){if(!/^[0-9]$/.test(String(key)))return false;const set=new Set(add?cg.groups.get(String(key))||[]:[]);for(const id of ids)set.add(id);cg.groups.set(String(key),[...set]);return true;}
// Recall: returns the living ids; a double tap within 0.35 s asks the camera to focus.
export function recallGroup(cg,key,entities,now=0,alive=o=>o){
 const ids=(cg.groups.get(String(key))||[]).filter(id=>entities.some(o=>o.id===id&&alive(o)));cg.groups.set(String(key),ids);
 const focus=cg.lastRecall.key===String(key)&&now-cg.lastRecall.at<.35;cg.lastRecall={key:String(key),at:now};return {ids,focus};
}

// Fog of war: one grid per team. 0 = never seen, 1 = explored (terrain known),
// 2 = currently visible. Vision radius per unit (scene px), optional blocking test.
export function createFog(width,height,cell=64){const cols=Math.max(1,Math.ceil(n(width,3200)/cell)),rows=Math.max(1,Math.ceil(n(height,1900)/cell));return {cell,cols,rows,teams:new Map()};}
export function updateFog(fog,units,{team,center=o=>({x:o.x+o.w/2,y:o.y+(o.depth3d??o.h)/2}),radius=o=>n(o.tacticalUnit?.visionRange,n(o.tacticalUnit?.attackRange,190)*1.6),blocks=null}={}){
 let grid=fog.teams.get(team);if(!grid){grid=new Uint8Array(fog.cols*fog.rows);fog.teams.set(team,grid);}
 for(let i=0;i<grid.length;i++)if(grid[i]===2)grid[i]=1;
 for(const u of units){if(u.team!==team)continue;const c=center(u),r=radius(u),r2=r*r;
  const x0=Math.max(0,Math.floor((c.x-r)/fog.cell)),x1=Math.min(fog.cols-1,Math.floor((c.x+r)/fog.cell)),y0=Math.max(0,Math.floor((c.y-r)/fog.cell)),y1=Math.min(fog.rows-1,Math.floor((c.y+r)/fog.cell));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=(x+.5)*fog.cell,py=(y+.5)*fog.cell;if((px-c.x)**2+(py-c.y)**2>r2)continue;if(blocks&&blocks(c,{x:px,y:py}))continue;grid[y*fog.cols+x]=2;}
 }
 return grid;
}
export function fogState(fog,team,point){const grid=fog.teams.get(team);if(!grid)return 0;const x=Math.floor(n(point.x)/fog.cell),y=Math.floor(n(point.y)/fog.cell);if(x<0||y<0||x>=fog.cols||y>=fog.rows)return 0;return grid[y*fog.cols+x];}
export const visibleTo=(fog,team,o)=>fogState(fog,team,{x:o.x+o.w/2,y:o.y+(o.depth3d??o.h)/2})===2;

// Scene integration (opt-in, StarCraft / AoE style): when at least one player-side RTS unit
// has `tacticalUnit.fogOfWar === true`, hostile entities outside the vision of that team are
// flagged `_fogHidden` (runtime-only, never saved). Returns the team or null when disabled.
const isRtsControlled=o=>(o?.tacticalUnit?o.tacticalUnit.enabled!==false:Array.isArray(o?.tags)&&o.tags.includes('rts-unit'))&&!o.ai?.enabled;
const teamOf=o=>String(o?.aiFaction||(o?.team??o?.threatIntel?.faction??(o?.ai?.enabled?'enemy':'player')));
const hostile=o=>!!(o?.ai?.enabled||o?.tags?.includes?.('enemy')||o?.tags?.includes?.('hostile')||o?.tacticalUnit&&o.ai?.enabled);
export function applyFogOfWar(fog,entities,{alive=()=>true}={}){
 const scouts=entities.filter(o=>isRtsControlled(o)&&o.tacticalUnit?.fogOfWar===true&&alive(o));
 if(!scouts.length){for(const o of entities)if(o._fogHidden)delete o._fogHidden;return null;}
 const team=teamOf(scouts[0]);
 const mine=entities.filter(o=>isRtsControlled(o)&&teamOf(o)===team&&alive(o)).map(o=>({...o,team}));
 updateFog(fog,mine,{team});
 for(const o of entities){
  if(teamOf(o)!==team&&hostile(o)&&!visibleTo(fog,team,o))o._fogHidden=true;else if(o._fogHidden)delete o._fogHidden;
 }
 return team;
}
