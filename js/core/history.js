import {replayPrefabDeletes} from './prefab-deletion.js';
import {gameProject,restoreGameProject} from './game-project.js';
import {state,notify,replaceEntities} from './state.js';
import {workspace} from './workspaces.js';
const timelines={'2d':{entries:[],cursor:-1},'3d':{entries:[],cursor:-1}};const limit=80;
// Each step keeps the whole scene as text: on a large scene 80 steps can weigh
// hundreds of megabytes and crash the tab. Oldest steps are dropped beyond the
// budget; the current step and the one before it are always kept.
export const HISTORY_BUDGET_CHARS=24_000_000;
export function trimHistory(entries,budget=HISTORY_BUDGET_CHARS){let total=0;for(const e of entries)total+=e.snapshot.length+(e.librarySize||0);let dropped=0;while(entries.length>2&&total>budget){const first=entries.shift();total-=first.snapshot.length+(first.librarySize||0);dropped++}return dropped}
const history=()=>timelines[workspace.mode];
export function resetHistory(){for(const t of Object.values(timelines)){t.entries.length=0;t.cursor=-1}renderHistory()}
export function record(label){appendStep(label,null)}
export function recordPrefabDeletion(label,removedPrefabs){appendStep(label,removedPrefabs)}
function appendStep(label,removedPrefabs){if(state.playing)return;const {entries}=history();let {cursor}=history();const snapshot=JSON.stringify({entities:state.entities,nextId:state.nextId,game:gameProject,selected:[...state.selected]});if(!removedPrefabs&&entries[cursor]?.snapshot===snapshot)return;entries.splice(cursor+1);entries.push({label,snapshot,removedPrefabs,librarySize:removedPrefabs?JSON.stringify(removedPrefabs).length:0});if(entries.length>limit)entries.shift();trimHistory(entries);history().cursor=entries.length-1;renderHistory()}
export function jump(index){const {entries}=history();if(state.playing||index<0||index>=entries.length)return;
 const from=history().cursor,back=index<from;
 const steps=entries.slice(Math.min(from,index)+1,Math.max(from,index)+1);
 const changes=(back?steps.reverse():steps).map(e=>e.removedPrefabs).filter(Boolean);
 try{replayPrefabDeletes(changes,back)}catch(error){globalThis.alert?.(error.message);return}
 history().cursor=index;const snap=JSON.parse(entries[index].snapshot);replaceEntities(snap.entities,'history');state.nextId=snap.nextId;if(snap.game)restoreGameProject(snap.game);
// Use the selection that belonged to this edit. Old history entries remain compatible.
const selected=Array.isArray(snap.selected)?snap.selected:state.selected;
state.selected=selected.filter(id=>state.entities.some(o=>o.id===id));notify();renderHistory()}
export const undo=()=>jump(history().cursor-1);export const redo=()=>jump(history().cursor+1);
export function renderHistory(){const {entries,cursor}=history();const panel=document.querySelector('#history');panel.replaceChildren();for(let i=0;i<entries.length;i++){const b=document.createElement('button');b.textContent=(i===cursor?'● ':'○ ')+entries[i].label;b.classList.toggle('selected',i===cursor);b.onclick=()=>jump(i);panel.append(b)}document.querySelector('#undo').disabled=state.playing||cursor<1;document.querySelector('#redo').disabled=state.playing||cursor>=entries.length-1}
