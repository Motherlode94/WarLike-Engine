import {placeNewAssetOnSupport3d} from '../core/viewport-3d-picking.js';
import {setThumbnailSrc} from '../assets/thumbnail-atlas.js';
import {durableStorage} from '../core/durable-storage.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {openAnimationStudio,closeAnimationStudio} from '../core/animation-studio.js';
import {registerDockView} from './docking.js';
import {addSpriteClip2d,switchSpriteClip2d,renameSpriteClip2d,saveSpriteClip2d} from '../core/sprite-animation-2d.js';
import {applyInspectorPrefab} from '../core/inspector-prefabs.js';
import {paginateAssets,uniqueAssets} from '../core/asset-browser.js';
import {assetInProjectFolder,projectAssetFolders} from '../core/project-asset-folders.js';
import {gameProject} from '../core/game-project.js';
import {assetCredits} from './asset-credits.js';
import {bindPanelSplitter,projectPanelRange} from './resizable-window.js';
import {prefabsForMode,readPrefabs,savePrefab,instantiatePrefabHierarchy,applyPrefabChanges,updatePrefab} from '../core/prefab-library.js';
import {hub,sanitizeAssetPack} from '../core/project-hub.js';
import {persistLocalModel,clearLocalModels} from '../core/local-asset-library.js';
import {addCommunityModels3d} from '../assets/community-models-3d.js';
import {loadKenneyUnityAssets} from '../assets/kenney-unity-library.js';
import {exportModelForUnity} from '../assets/unity-obj-export.js';
import {free3dLibraries} from '../assets/free-3d-libraries.js';
import {assignModelThumbnail} from './real-model-thumbnail.js';
import {registerLocalModel,registerRemoteModel,realModels3d} from '../assets/real-models-3d.js';
import {createImportQueue,fileKey} from '../core/import-queue.js';
import {view3d,sceneCamera3d,groundHit3d} from '../core/viewport-3d.js';
import {workspace} from '../core/workspaces.js';
import {assets3d,allAssets3d,categories3d,url3d,get3dAsset,prefab3d} from '../assets/catalog-3d.js';
import {record} from '../core/history.js';
import {spriteSocketPanel} from './sprite-socket-panel.js';
import {remapSocketFrames2d} from '../core/sprite-socket-editor-2d.js';
import {genreKeywords} from '../assets/genre-essentials.js';
import {state,notify,replaceEntities,select as selectEntities} from '../core/state.js';
import {catalog,urlFor,categories} from '../assets/catalog.js';
import {addPrefab} from '../core/scene.js';
import {placeEntityOnSurface3d} from '../core/scene-graph-v2.js';
import {toolsState} from '../core/view-options.js';
export {toolsState};
const $=s=>document.querySelector(s);
export function setTool(id){if(!['hand','move','rotate','scale','rect','transform'].includes(id))return;toolsState.tool=id;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===id));$('#toolStatus').textContent=id[0].toUpperCase()+id.slice(1)+' tool';log('Outil : '+id)}
let lines=[];
// Unity Console options (editor preference only, never project data).
const CONSOLE_PREFS='warlike.console.prefs.v1';
const consolePrefs={collapse:false,clearOnPlay:false,errorPause:false};
try{Object.assign(consolePrefs,JSON.parse(localStorage.getItem(CONSOLE_PREFS)||'{}'))}catch{}
const saveConsolePrefs=()=>{try{localStorage.setItem(CONSOLE_PREFS,JSON.stringify(consolePrefs))}catch{}};
/**
 * @param {string} message
 * @param {'info'|'warn'|'error'} [level]
 * @param {{entityId?:number|null}} [source] the object concerned: clicking the line selects it
 */
export function log(message,level='info',source={}){const entityId=Number.isInteger(source?.entityId)?source.entityId:null;lines.push({message,time:new Date().toLocaleTimeString(),level,...(entityId!==null?{entityId,scene:logScene()}:{})});if(lines.length>160)lines.shift();
 // Error Pause: the first error while playing pauses the game, like Unity.
 if(level==='error'&&consolePrefs.errorPause&&state.playing){const pause=document.getElementById('editorPause');if(pause&&!pause.disabled&&pause.getAttribute('aria-pressed')!=='true')pause.click()}
 drawLogs()}
// A Console line about an object selects it (like a Unity log with a context object).
// Ids are numbered per scene: a link only works in the project, workspace (2D/3D) and scene it was logged in.
const logScene=()=>[hub.projectId??'',workspace.mode,gameProject.activeSceneId??''].join('|');
function linkLogToEntity(/** @type {HTMLElement} */div,/** @type {number} */id,/** @type {string} */scene){
 div.dataset.entityId=String(id);if(logScene()!==scene){div.title='Objet d’une autre scène ou d’un autre projet';return}
 div.classList.add('console-link');div.tabIndex=0;div.setAttribute('role','button');
 const exists=()=>logScene()===scene&&state.entities.some(o=>o.id===id);div.title=exists()?'Sélectionner l’objet concerné':'Objet introuvable dans la scène';
 const go=()=>{if(!exists()){div.title=logScene()===scene?'Objet introuvable dans la scène':'Objet d’une autre scène ou d’un autre projet';return}selectEntities([id])};
 div.onclick=go;div.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}};
}
function drawLogs(){const root=$('#consoleEntries');if(!root)return;root.replaceChildren();const filters={info:$('#showInfo')?.checked,warn:$('#showWarn')?.checked,error:$('#showError')?.checked};
 const query=($('#consoleSearch')?.value||'').trim().toLocaleLowerCase('fr');
 const counts={info:0,warn:0,error:0};for(const entry of lines)counts[entry.level]=(counts[entry.level]||0)+1;
 let shown=lines.filter(x=>filters[x.level]&&(!query||String(x.message).toLocaleLowerCase('fr').includes(query)));
 if(consolePrefs.collapse){const groups=new Map();for(const entry of shown){const key=entry.level+'\u0000'+entry.message+'\u0000'+(entry.entityId??'');const group=groups.get(key);if(group){group.count++;group.time=entry.time}else groups.set(key,{...entry,count:1})}shown=[...groups.values()]}
 for(const entry of shown){const div=document.createElement('div');div.className='console-line '+entry.level;div.textContent='['+entry.time+'] '+entry.message;if(entry.level==='error'&&String(entry.message).includes('\n')){div.textContent='['+entry.time+'] '+String(entry.message).split('\n')[0];div.title=String(entry.message);div.addEventListener('dblclick',()=>{div.textContent='['+entry.time+'] '+entry.message;div.style.whiteSpace='pre-wrap';});}if(entry.entityId!=null)linkLogToEntity(div,entry.entityId,entry.scene);if(entry.count>1){const badge=document.createElement('span');badge.className='console-collapse-count';badge.textContent=String(entry.count);div.append(badge)}root.append(div)}
 for(const [id,level] of [['consoleInfoCount','info'],['consoleWarnCount','warn'],['consoleErrorCount','error']]){const node=$('#'+id);if(node)node.textContent=String(counts[level]>999?'999+':counts[level])}
 $('#consoleCount').textContent=counts.error||lines.length}
export function initWorkspace(){
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('#snapEnabled').checked=localStorage.getItem('warlike.snap3d.enabled')==='true';toolsState.snap=$('#snapEnabled').checked;
$('#snapEnabled').onchange=e=>{toolsState.snap=e.target.checked;localStorage.setItem('warlike.snap3d.enabled',String(toolsState.snap));document.dispatchEvent(new CustomEvent('warlike:snap3d',{detail:{enabled:toolsState.snap}}));log('Snap '+(toolsState.snap?'activé':'désactivé'))};
$('#gridEnabled').onchange=e=>{toolsState.grid=e.target.checked};
$('#colliderVisible').onchange=e=>{toolsState.colliders=e.target.checked};
$('#hierarchySearch').oninput=notify;
const project=$('#projectContent'),consolePanel=$('#consoleContent');
const spriteTab=document.createElement('button');spriteTab.type='button';spriteTab.className='bottom-tab';spriteTab.id='spriteFramesTab';spriteTab.textContent='SpriteFrames';$('#consoleTab').after(spriteTab);
const spritePanel=document.createElement('div');spritePanel.id='spriteFramesContent';spritePanel.hidden=true;consolePanel.after(spritePanel);
const tileTabs=['TileMap','TileSet'].map(label=>{const button=document.createElement('button');button.type='button';button.className='bottom-tab';button.id=label==='TileMap'?'tileMapTab':'tileSetTab';button.textContent=label;spriteTab.after(button);return button;});
const tileMapPanel=document.createElement('div');tileMapPanel.id='tileMapContent';tileMapPanel.hidden=true;spritePanel.after(tileMapPanel);
const tileSetPanel=document.createElement('div');tileSetPanel.id='tileSetContent';tileSetPanel.hidden=true;tileMapPanel.after(tileSetPanel);
const animationTab=document.createElement('button');animationTab.type='button';animationTab.className='bottom-tab';animationTab.textContent='Animation';animationTab.id='animationDockTab';spriteTab.before(animationTab);
const animationDock=document.createElement('div');animationDock.id='animationDockContent';animationDock.hidden=true;spritePanel.before(animationDock);
// Timeline (Window › Sequencing › Timeline): content is rendered by timeline-window.js.
const timelineTab=document.createElement('button');timelineTab.type='button';timelineTab.className='bottom-tab';timelineTab.textContent='Timeline';timelineTab.id='timelineDockTab';animationTab.after(timelineTab);
const timelineDock=document.createElement('div');timelineDock.id='timelineDockContent';timelineDock.hidden=true;animationDock.after(timelineDock);
timelineTab.onclick=()=>tab('timeline');
let currentTab='project',selectedFrame=0,previousOwner=null;
// UI.DOCK.02 — views torn out of this bar into panels of their own stay visible and up to date.
const tornViews=new Set();
const visibleViews=()=>[...new Set([currentTab,...tornViews])];
animationTab.onclick=()=>tab('animation');
document.getElementById('openAnimationStudio')?.addEventListener('click',()=>tab('animation'));
tileTabs.forEach((button,i)=>button.onclick=()=>tab(i===0?'tilemap':'tileset'));
function renderTileTabs(){
 const visible=workspace.mode==='2d'&&!state.playing;
 tileTabs.forEach(button=>{button.hidden=!visible});
 if(!visible&&['tilemap','tileset'].includes(currentTab))tab('project');
}
document.addEventListener('warlike:change',renderTileTabs);
document.getElementById('workspace2d')?.addEventListener('click',renderTileTabs);
document.getElementById('workspace3d')?.addEventListener('click',renderTileTabs);
renderTileTabs();
function renderSpriteFrames(){
 if(currentTab!=='spriteframes'&&!tornViews.has('spriteframes'))return;
 const owner=state.entities.find(o=>o.id===state.selected.at(-1));
 if(owner!==previousOwner){selectedFrame=0;previousOwner=owner;}
 spritePanel.replaceChildren();
 if(workspace.mode!=='2d'||!owner?.spriteAnimation2d||!owner.spriteDataUrl){spritePanel.textContent='Sélectionne un objet 2D avec Sprite Animation 2D et une texture PNG importée.';return;}
 const animation=owner.spriteAnimation2d,grid=animation.grid;
 const columns=grid?.columns??Math.max(1,Math.min(256,Math.floor(Number(animation.frames)||1))),rows=grid?.rows??1;
 if(!Number.isInteger(columns)||!Number.isInteger(rows)||columns<1||rows<1||columns*rows>4096){spritePanel.textContent='Grille invalide.';return;}
 const sequence=grid?.sequence??Array.from({length:Math.min(256,columns*rows)},(_,i)=>i);
 if(!Array.isArray(sequence)||!sequence.length||sequence.length>256||sequence.some(i=>!Number.isInteger(i)||i<0||i>=columns*rows)){spritePanel.textContent='Séquence invalide.';return;}
 selectedFrame=Math.min(selectedFrame,sequence.length-1);
 const left=document.createElement('div'),right=document.createElement('div');left.className='sf-list';right.className='sf-detail';
 const heading=document.createElement('strong');heading.textContent='Animations :';left.append(heading);
 const names=animation.clips?.map(c=>c.name)||['default'];
 for(const clipName of names){const button=document.createElement('button');button.type='button';button.textContent=clipName;button.className='sf-current';button.setAttribute('aria-pressed',String(clipName===(animation.activeClip||'default')));button.disabled=state.playing;button.onclick=()=>{if(!state.playing&&switchSpriteClip2d(animation,clipName)){selectedFrame=0;record('SpriteFrames · Animation');notify();}};left.append(button);}
 const create=document.createElement('button'),rename=document.createElement('button');create.type=rename.type='button';create.textContent='＋ Animation';rename.textContent='Renommer';create.disabled=rename.disabled=state.playing;
 create.onclick=()=>{if(state.playing)return;const name=prompt('Nom de la nouvelle animation');if(name&&addSpriteClip2d(animation,name)){selectedFrame=0;record('SpriteFrames · Créer animation');notify();}};
 rename.onclick=()=>{if(state.playing)return;const name=prompt('Nouveau nom',animation.activeClip||'default');if(name){saveSpriteClip2d(animation);if(renameSpriteClip2d(animation,name)){record('SpriteFrames · Renommer');notify();}}};left.append(create,rename);
 const toolbar=document.createElement('div');toolbar.className='sf-toolbar';const title=document.createElement('strong');title.textContent='Trames d’animation :';
 const fps=document.createElement('input');fps.type='number';fps.min='.1';fps.max='120';fps.step='.1';fps.value=animation.fps??8;fps.setAttribute('aria-label','Images par seconde');fps.disabled=state.playing;fps.onchange=()=>{if(state.playing)return;const value=Number(fps.value);if(!Number.isFinite(value)||value<.1||value>120){fps.value=animation.fps??8;return;}animation.fps=value;if(animation.clips)saveSpriteClip2d(animation);record('SpriteFrames · FPS');notify();};
 const loop=document.createElement('button');loop.type='button';loop.textContent='↻ Boucle';loop.setAttribute('aria-pressed',String(animation.loop!==false));loop.disabled=state.playing;loop.onclick=()=>{if(state.playing)return;animation.loop=animation.loop===false;if(animation.clips)saveSpriteClip2d(animation);record('SpriteFrames · Boucle');notify();};
 const play=document.createElement('button');play.type='button';play.textContent=animation.preview?'■ Stop':'▶ Aperçu';play.disabled=state.playing||!animation.enabled;play.onclick=()=>{if(state.playing)return;animation.preview=!animation.preview;notify();};
 toolbar.append(title,loop,fps,document.createTextNode('IPS'),play);
 const split=document.createElement('button');split.type='button';split.textContent='Découper la texture';split.disabled=state.playing;toolbar.append(split);
 split.onclick=()=>{
  if(state.playing)return;
  const dialog=document.createElement('dialog');dialog.style.maxWidth='85vw';dialog.style.maxHeight='85vh';
  const controls=document.createElement('div'),cells=document.createElement('div'),status=document.createElement('p');
  const cols=document.createElement('input'),rowsInput=document.createElement('input');for(const [input,value,label] of [[cols,columns,'Colonnes'],[rowsInput,rows,'Lignes']]){input.type='number';input.min='1';input.max='64';input.value=String(value);input.setAttribute('aria-label',label);controls.append(document.createTextNode(label+' '),input);}
  let chosen=[...sequence];const texture=new Image();let previousGrid=columns+':'+rows;
  const render=()=>{cells.replaceChildren();const nc=Number(cols.value),nr=Number(rowsInput.value);if(!Number.isInteger(nc)||!Number.isInteger(nr)||nc<1||nr<1||nc>64||nr>64||nc*nr>4096)return;const key=nc+':'+nr;if(key!==previousGrid){chosen=[];previousGrid=key;}if(!texture.naturalWidth)return;cells.style.cssText='display:grid;grid-template-columns:repeat('+nc+',48px);overflow:auto;max-height:50vh';for(let i=0;i<nc*nr;i++){const b=document.createElement('button'),cv=document.createElement('canvas');b.type='button';cv.width=cv.height=40;const ctx=cv.getContext('2d'),fw=texture.naturalWidth/nc,fh=texture.naturalHeight/nr;ctx.imageSmoothingEnabled=false;ctx.drawImage(texture,i%nc*fw,Math.floor(i/nc)*fh,fw,fh,0,0,40,40);b.append(cv);b.setAttribute('aria-label','Cellule '+i);b.setAttribute('aria-pressed',String(chosen.includes(i)));b.classList.toggle('active',chosen.includes(i));b.onclick=()=>{if(chosen.includes(i))chosen=chosen.filter(n=>n!==i);else if(chosen.length<256)chosen.push(i);b.classList.toggle('active',chosen.includes(i));b.setAttribute('aria-pressed',String(chosen.includes(i)));status.textContent=chosen.length+' frames sélectionnées';};cells.append(b);}status.textContent=chosen.length+' frames sélectionnées';};
  cols.onchange=rowsInput.onchange=render;texture.onload=render;texture.src=owner.spriteDataUrl;
  const save=document.createElement('button'),cancel=document.createElement('button');save.type=cancel.type='button';save.textContent='Appliquer';cancel.textContent='Annuler';cancel.onclick=()=>dialog.close();save.onclick=()=>{const nc=Number(cols.value),nr=Number(rowsInput.value);if(state.playing||state.entities.find(o=>o.id===state.selected.at(-1))!==owner||!Number.isInteger(nc)||!Number.isInteger(nr)||nc<1||nr<1||nc>64||nr>64||nc+':'+nr!==previousGrid||!chosen.length||chosen.some(i=>i>=nc*nr)||!texture.naturalWidth||texture.naturalWidth/nc<1||texture.naturalHeight/nr<1)return;animation.grid={columns:nc,rows:nr,sequence:[...chosen]};if(animation.clips)saveSpriteClip2d(animation);record('SpriteFrames · Découpage');dialog.close();notify();};
  dialog.append(controls,cells,status,save,cancel);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
 };
 const frames=document.createElement('div');frames.className='sf-frames';const image=new Image();
 sequence.forEach((cell,index)=>{const button=document.createElement('button');button.type='button';button.className='sf-frame'+(index===selectedFrame?' active':'');button.setAttribute('aria-label','Frame '+index);const canvas=document.createElement('canvas');canvas.width=96;canvas.height=80;const label=document.createElement('span');label.textContent=String(index);button.append(canvas,label);button.onclick=()=>{selectedFrame=index;animation.editorFrame=index;animation.preview=false;duration.value=String(weights[index]);frames.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===index));notify();};frames.append(button);
 const draw=()=>{if(!image.naturalWidth||!image.naturalHeight)return;const fw=image.naturalWidth/columns,fh=image.naturalHeight/rows,scale=Math.min(96/fw,80/fh),ctx=canvas.getContext('2d');if(!ctx)return;ctx.imageSmoothingEnabled=false;ctx.drawImage(image,(cell%columns)*fw,Math.floor(cell/columns)*fh,fw,fh,(96-fw*scale)/2,(80-fh*scale)/2,fw*scale,fh*scale);};image.addEventListener('load',draw,{once:true});});
 const editFrames=document.createElement('div');editFrames.className='sf-toolbar';
 const weights=Array.isArray(grid?.durations)&&grid.durations.length===sequence.length?grid.durations.map(v=>Number.isFinite(v)&&v>=.1&&v<=100?v:1):sequence.map(()=>1);
 const duration=document.createElement('input');duration.type='number';duration.min='.1';duration.max='100';duration.step='.1';duration.value=String(weights[selectedFrame]);duration.disabled=state.playing;duration.setAttribute('aria-label','Durée de la frame sélectionnée');
 duration.onchange=()=>{if(state.playing||state.entities.find(o=>o.id===state.selected.at(-1))!==owner)return;const v=Number(duration.value);if(!Number.isFinite(v)||v<.1||v>100){duration.value=String(weights[selectedFrame]);return;}const next=[...weights];next[selectedFrame]=v;animation.grid={columns,rows,sequence:[...sequence],durations:next};if(animation.clips)saveSpriteClip2d(animation);record('SpriteFrames · Durée');notify();};
 editFrames.append(document.createTextNode('Durée × '),duration);
 const command=(label,fn)=>{const button=document.createElement('button');button.type='button';button.textContent=label;button.disabled=state.playing;button.onclick=()=>{if(state.playing||state.entities.find(o=>o.id===state.selected.at(-1))!==owner)return;const next=[...sequence],durations=[...weights],index=selectedFrame,order=sequence.map((_,i)=>i);fn(order,index,[...weights]);if(!fn(next,index,durations))return;remapSocketFrames2d(owner,String(animation.activeClip||''),order);animation.grid={columns,rows,sequence:next,durations};animation.frames=next.length;animation.editorFrame=selectedFrame;if(animation.clips)saveSpriteClip2d(animation);record('SpriteFrames · '+label);notify();};editFrames.append(button);};
 command('← Déplacer',(next,i,d)=>{if(i<=0)return false;[next[i-1],next[i]]=[next[i],next[i-1]];[d[i-1],d[i]]=[d[i],d[i-1]];selectedFrame=i-1;return true;});
 command('Déplacer →',(next,i,d)=>{if(i>=next.length-1)return false;[next[i+1],next[i]]=[next[i],next[i+1]];[d[i+1],d[i]]=[d[i],d[i+1]];selectedFrame=i+1;return true;});
 command('Dupliquer',(next,i,d)=>{if(next.length>=256)return false;next.splice(i+1,0,next[i]);d.splice(i+1,0,d[i]);selectedFrame=i+1;return true;});
 command('Supprimer',(next,i,d)=>{if(next.length<=1)return false;next.splice(i,1);d.splice(i,1);selectedFrame=Math.min(i,next.length-1);return true;});
 image.src=owner.spriteDataUrl;right.append(toolbar,editFrames,frames,spriteSocketPanel(owner));spritePanel.append(left,right);
}
function tab(which){if(currentTab==='animation'&&which!=='animation'&&!tornViews.has('animation'))closeAnimationStudio();currentTab=which;animationDock.hidden=which!=='animation'&&!tornViews.has('animation');timelineDock.hidden=which!=='timeline'&&!tornViews.has('timeline');timelineTab.classList.toggle('active',which==='timeline');animationTab.classList.toggle('active',which==='animation');if(which==='animation')openAnimationStudio();project.hidden=which!=='project';consolePanel.hidden=which!=='console'&&!tornViews.has('console');spritePanel.hidden=which!=='spriteframes'&&!tornViews.has('spriteframes');tileMapPanel.hidden=which!=='tilemap'&&!tornViews.has('tilemap');tileSetPanel.hidden=which!=='tileset'&&!tornViews.has('tileset');tileTabs.forEach((button,i)=>button.classList.toggle('active',which===(i===0?'tilemap':'tileset')));document.dispatchEvent(new CustomEvent('warlike:bottom-tab',{detail:{tab:which,visible:visibleViews()}}));$('#projectTab').classList.toggle('active',which==='project');$('#consoleTab').classList.toggle('active',which==='console');spriteTab.classList.toggle('active',which==='spriteframes');if(which==='spriteframes')renderSpriteFrames();}
spriteTab.onclick=()=>tab('spriteframes');
document.addEventListener('warlike:change',renderSpriteFrames);
$('#projectTab').onclick=()=>tab('project');$('#consoleTab').onclick=()=>tab('console');
// Unity: drag a tab out of this bar and it becomes a window of its own (docked, stacked or floating).
const announceViews=()=>document.dispatchEvent(new CustomEvent('warlike:bottom-tab',{detail:{tab:currentTab,visible:visibleViews()}}));
for(const [kind,tabButton,content] of [['console',$('#consoleTab'),consolePanel],['animation',animationTab,animationDock],['timeline',timelineTab,timelineDock],['spriteframes',spriteTab,spritePanel],['tilemap',tileTabs[0],tileMapPanel],['tileset',tileTabs[1],tileSetPanel]])
 registerDockView(kind,{tab:tabButton,content,
  onTear:()=>{tornViews.add(kind);content.hidden=false;if(currentTab===kind)tab('project');else announceViews();if(kind==='animation')openAnimationStudio();if(kind==='spriteframes')renderSpriteFrames()},
  onRestore:()=>{tornViews.delete(kind);if(kind==='animation'&&currentTab!=='animation')closeAnimationStudio();content.hidden=currentTab!==kind;announceViews()}});$('#consoleClear').onclick=()=>{lines=[];drawLogs()};
['showInfo','showWarn','showError'].forEach(id=>$('#'+id).onchange=drawLogs);
for(const [id,key] of [['consoleCollapse','collapse'],['consoleClearOnPlay','clearOnPlay'],['consoleErrorPause','errorPause']]){const button=$('#'+id);if(!button)continue;button.setAttribute('aria-pressed',String(!!consolePrefs[key]));button.onclick=()=>{consolePrefs[key]=!consolePrefs[key];button.setAttribute('aria-pressed',String(consolePrefs[key]));saveConsolePrefs();drawLogs()}}
if($('#consoleSearch'))$('#consoleSearch').oninput=drawLogs;
// Clear on Play: empty the Console just before entering Play (button, menu or Ctrl+P).
document.addEventListener('click',event=>{if(consolePrefs.clearOnPlay&&!state.playing&&event.target.closest?.('#play')){lines=[];drawLogs()}},true);
// Keep the full diagnostic accessible on hover without expanding every console row.
window.addEventListener('error',e=>log(e.error?.stack||[e.message,e.filename&&`${e.filename}:${e.lineno}:${e.colno}`].filter(Boolean).join('\n'),'error'));
window.addEventListener('unhandledrejection',e=>log(e.reason?.stack||String(e.reason),'error'));
const tree=$('#assetFolders'),select=$('#assetCategory'),search=$('#assetSearch'),grid=$('#assetGrid'),sort=$('#assetSort'),size=$('#assetSize'),preview=$('#assetPreview');
const lazyGlbObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  lazyGlbObserver.unobserve(entry.target);
  if(entry.target.isConnected)assignModelThumbnail(entry.target,entry.target.dataset.glbId);
 }
},{root:grid,rootMargin:'180px'}):null;

const project3dAssets=()=>{
 const pack=sanitizeAssetPack(hub.assetPack);
 return allAssets3d().filter(asset=>
  (asset.collection!=='Kenney CC0 • Unity export'||pack==='kenney'||pack==='both')
  &&(asset.collection!=='Polygonal Mind CC0'||pack==='community'||pack==='both'));
};
let selectedAsset=null,view=localStorage.getItem('warlike.assetView')==='list'?'list':'grid';
let assetPage=1;const assetPageSize=96;
const assetPager=document.createElement('nav');assetPager.className='free-asset-pager';assetPager.setAttribute('aria-label','Pages de la bibliothèque');
const assetPrevious=document.createElement('button'),assetPageLabel=document.createElement('span'),assetNext=document.createElement('button');
assetPrevious.type=assetNext.type='button';assetPrevious.textContent='← Précédent';assetNext.textContent='Suivant →';assetPageLabel.setAttribute('aria-live','polite');
assetPrevious.onclick=()=>{assetPage--;render();grid.scrollTop=0};assetNext.onclick=()=>{assetPage++;render();grid.scrollTop=0};assetPager.append(assetPrevious,assetPageLabel,assetNext);grid.before(assetPager);

const storedSize=Number(localStorage.getItem('warlike.assetSize'));if(storedSize>=90&&storedSize<=180)size.value=String(storedSize);
function selectFolder(cat){select.value=cat;selectedAsset=null;assetPage=1;render()}
function add3d(id,x,y,placement=null){
 if(state.playing||!get3dAsset(id))return null;
 const next=state.nextId,obj=prefab3d(id,next,x??120+((next+1)%8)*60,y??120+((next+1)%5)*60);
 if(!obj)return null;
 if(placement){const geometry=view3d.placementGeometryFor?.(obj);if(!geometry){log('Modèle en chargement : réessaie le placement','warn');return null}placeEntityOnSurface3d(obj,placement.hit,{...placement.options,smartContact:true,geometry});}
 else placeNewAssetOnSupport3d(obj);
 state.nextId=next+1;state.entities.push(obj);state.selected=[obj.id];record('Ajouter mesh 3D '+obj.name);notify();return obj;
}

const prefabTools=document.createElement('details');prefabTools.className='asset-folder-import prefab-tools-collapsible';
const prefabTitle=document.createElement('summary');prefabTitle.textContent='◇ Mes prefabs réutilisables';
const prefabSelect=document.createElement('select');prefabSelect.setAttribute('aria-label','Prefabs enregistrés');
const prefabSave=document.createElement('button');prefabSave.type='button';prefabSave.textContent='Créer depuis la sélection';
const prefabAdd=document.createElement('button');prefabAdd.type='button';prefabAdd.textContent='Instancier dans la scène';
const prefabApply=document.createElement('button');prefabApply.type='button';prefabApply.textContent='Appliquer les modifications';
const prefabInfo=document.createElement('small');prefabInfo.textContent='Modèles de scène réutilisables conservés dans le navigateur.';
const refreshPrefabList=()=>{const previous=prefabSelect.value,list=prefabsForMode(readPrefabs(),workspace.mode);prefabSelect.replaceChildren(...list.map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name;return o}));if(list.some(p=>p.id===previous))prefabSelect.value=previous};
prefabSave.onclick=()=>{if(state.playing)return;const entity=state.entities.find(o=>o.id===state.selected.at(-1));if(!entity){prefabInfo.textContent='Sélectionne un objet avant de créer un prefab.';return}try{const p=savePrefab(entity,durableStorage,{mode:workspace.mode});refreshPrefabList();prefabSelect.value=p.id;prefabInfo.textContent='Prefab créé : '+p.name}catch(error){prefabInfo.textContent=error.message}};
prefabAdd.onclick=()=>{if(state.playing)return;const p=prefabsForMode(readPrefabs(),workspace.mode).find(p=>p.id===prefabSelect.value);if(!p)return;let result;try{result=instantiatePrefabHierarchy(p,state.nextId,120+(state.nextId%7)*40,120+(state.nextId%5)*40)}catch(error){prefabInfo.textContent=error.message;return}state.entities.push(...result.entities);state.nextId=result.nextId;state.selected=[result.rootId];record('Instancier prefab '+p.name);notify()};
prefabApply.onclick=()=>{if(state.playing)return;const entity=state.entities.find(o=>o.id===state.selected.at(-1));const p=readPrefabs().find(p=>p.id===entity?.prefabSourceId);if(!p){prefabInfo.textContent='Sélectionne une instance de prefab.';return}try{if(p.nodes)replaceEntities(applyInspectorPrefab(p,entity,state.entities),'workspace');else{const result=applyPrefabChanges(p,entity,state.entities);updatePrefab(result.prefab);replaceEntities(result.instances,'workspace');}record('Appliquer prefab '+p.name);notify();prefabInfo.textContent='Modifications appliquées aux instances liées.'}catch(error){prefabInfo.textContent=error.message}};
prefabTools.append(prefabTitle,prefabSelect,prefabSave,prefabAdd,prefabApply,prefabInfo);
document.querySelector('.asset-content')?.prepend(prefabTools);
refreshPrefabList();
const genuineFilter=document.createElement('label');genuineFilter.className='genuine-model-filter';
const genuineToggle=document.createElement('input');genuineToggle.type='checkbox';
genuineToggle.checked=localStorage.getItem(workspace.mode==='3d'?'warlike.onlyReal3d':'warlike.onlyReal2d')!=='false';
const genuineText=document.createElement('span');genuineText.textContent='Afficher uniquement les vrais modèles 3D (GLB)';
genuineFilter.append(genuineToggle,genuineText);
document.querySelector('.asset-toolbar')?.append(genuineFilter);
genuineToggle.onchange=()=>{assetPage=1;localStorage.setItem(workspace.mode==='3d'?'warlike.onlyReal3d':'warlike.onlyReal2d',String(genuineToggle.checked));selectedAsset=null;render()};
const import3dPanel=document.createElement('div');import3dPanel.className='real-model-import';
const rapierOption=document.createElement('label');rapierOption.className='rapier-toggle';
const rapierCheckbox=document.createElement('input');rapierCheckbox.type='checkbox';rapierCheckbox.checked=gameProject.physics3d!=='builtin';
const rapierText=document.createElement('span');rapierText.textContent='⚙ Physique Rapier 3D (WASM) — capsules, pentes et articulations · prochain Play';
rapierCheckbox.onchange=()=>{gameProject.physics3d=rapierCheckbox.checked?'rapier':'builtin';document.dispatchEvent(new Event('warlike:change'));log('Physique 3D : '+(rapierCheckbox.checked?'Rapier demandé au prochain Play':'moteur interne'))};
document.addEventListener('warlike:project',()=>{rapierCheckbox.checked=gameProject.physics3d!=='builtin'});rapierOption.append(rapierCheckbox,rapierText);import3dPanel.append(rapierOption);
const label3d=document.createElement('label');label3d.textContent='Importer un modèle GLB (personnage, arme, véhicule…)';
const import3d=document.createElement('input');import3d.type='file';import3d.accept='.glb,model/gltf-binary';import3d.setAttribute('aria-label','Importer modèle 3D GLB');
import3d.onchange=async()=>{try{const file=import3d.files?.[0];if(!file)return;const model=registerLocalModel(file);const cat=prompt('Catégorie du modèle : Characters, Weapons, Vehicles ou Props','Weapons');if(['Characters','Weapons','Vehicles','Props'].includes(cat))model.category=cat;await persistLocalModel(model);render();log('GLB enregistré dans le navigateur : '+model.name);document.dispatchEvent(new Event('warlike:workspace'))}catch(error){alert(error.message)}finally{import3d.value=''}};
label3d.append(import3d);import3dPanel.append(label3d);
// Import a local folder of existing GLB models; browsers cannot read arbitrary disk paths.
const folderPanel=document.createElement('div');folderPanel.className='asset-folder-import';
const folderInput=document.createElement('input');folderInput.type='file';folderInput.multiple=true;folderInput.setAttribute('webkitdirectory','');folderInput.setAttribute('directory','');folderInput.accept='.glb,.fbx,.gltf';
folderInput.setAttribute('aria-label','Choisir le dossier de mes assets 3D');
const folderTitle=document.createElement('strong');folderTitle.textContent='📁 Mes assets 3D — importer un dossier';
const folderStatus=document.createElement('small');folderStatus.textContent='Choisis un dossier sur ton PC. GLB pris en charge ; FBX à convertir en GLB.';
const classifyLocal=(path)=>{
 const value=path.toLowerCase();
 if(/weapon|armes?|rifle|pistol|shotgun|sword|knife|gun|fusil|katana|bow/.test(value))return 'Weapons';
 if(/vehicle|vehicule|voiture|truck|car|tank|helicopter|bus|motor|bike/.test(value))return 'Vehicles';
 if(/character|personnage|soldier|human|zombie|enemy|npc|robot/.test(value))return 'Characters';
 if(/building|batiment|house|garage|hangar|architecture/.test(value))return 'Buildings';
 if(/nature|tree|rock|plant|grass/.test(value))return 'Nature';
 return 'Imported 3D';
};
// Files imported in this session, by path | size | date: the same folder picked twice is not imported twice.
const importedFileKeys=new Set();
folderInput.onchange=async()=>{
 const files=Array.from(folderInput.files||[]),glbs=files.filter(file=>/\.glb$/i.test(file.name));
 const fbxs=files.filter(file=>/\.fbx$/i.test(file.name)),gltfs=files.filter(file=>/\.gltf$/i.test(file.name));
 let imported=0,rejected=0;
 folderInput.disabled=true;folderStatus.textContent='Import des modèles GLB en cours…';
 try{
  // ED.UI.06: files go through a queue (2 at a time) with progress, cancel and duplicate protection.
  const importQueue=createImportQueue({concurrency:2,onChange:s=>{folderStatus.textContent='Import GLB '+Math.round(s.fraction*100)+' % · '+s.done+'/'+s.total+(s.failed?' · '+s.failed+' refusés':'')+(s.canceled?' · '+s.canceled+' annulés':'')}});
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Annuler l’import';cancel.onclick=()=>importQueue.cancelAll();folderPanel.append(cancel);
  const already=file=>importedFileKeys.has(fileKey(file));
  const jobs=[];
  for(const file of glbs){
   if(already(file)){log('Déjà importé, ignoré : '+file.name,'warn');continue}
   importedFileKeys.add(fileKey(file));// reserved now, released below if the import fails or is cancelled
   jobs.push(importQueue.enqueue({key:fileKey(file),label:file.name,run:async({signal,progress})=>{
    if(file.size>25*1024*1024)throw Error('trop volumineux');
    const header=new DataView(await file.slice(0,12).arrayBuffer());
    if(header.byteLength<12||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2)throw Error('GLB 2.0 invalide');
    if(signal.aborted)return null;progress(.3);
    const asset=registerLocalModel(file);
    asset.category=classifyLocal(file.webkitRelativePath||file.name);
    asset.sourcePath=file.webkitRelativePath||file.name;
    await persistLocalModel(asset,{resolve:async uri=>{
     const base=new URL('https://local.invalid/'+asset.sourcePath),address=new URL(uri,base);
     if(address.origin!==base.origin)throw Error('Texture externe hors du dossier.');
     const path=decodeURIComponent(address.pathname.slice(1)),image=files.find(f=>(f.webkitRelativePath||f.name)===path);
     if(!image)throw Error('Texture manquante : '+uri);
     const mimeType=image.type||(/\.png$/i.test(path)?'image/png':/\.webp$/i.test(path)?'image/webp':/\.jpe?g$/i.test(path)?'image/jpeg':'');
     return {bytes:await image.arrayBuffer(),mimeType};
    }});
    progress(1);return asset;
   }}).promise.then(outcome=>{if(outcome.error||outcome.canceled)importedFileKeys.delete(fileKey(file));if(outcome.error){rejected++;log('Asset ignoré '+file.name+' : '+String(outcome.error?.message||outcome.error),'warn')}else if(!outcome.canceled)imported++}));
  }
  await Promise.all(jobs);cancel.remove();
  document.dispatchEvent(new Event('warlike:workspace'));
  folderStatus.textContent=imported+' GLB importés · '+rejected+' refusés · '+fbxs.length+' FBX et '+gltfs.length+' glTF texte à convertir.';
  log('Dossier local : '+folderStatus.textContent);
 }finally{folderInput.disabled=false;folderInput.value=''}
};
folderPanel.append(folderTitle,folderInput,folderStatus);
import3dPanel.append(folderPanel);
const localTools=document.createElement('div');localTools.className='asset-local-tools';
const clearSaved=document.createElement('button');clearSaved.type='button';clearSaved.textContent='Supprimer mes GLB enregistrés';
clearSaved.onclick=async()=>{if(!confirm('Supprimer les fichiers GLB enregistrés dans ce navigateur ?'))return;try{await clearLocalModels();document.dispatchEvent(new Event('warlike:workspace'));folderStatus.textContent='Bibliothèque locale effacée.'}catch(error){folderStatus.textContent='Erreur : '+error.message}};
localTools.append(clearSaved);import3dPanel.append(localTools);
// Restoration is awaited by editor bootstrap before any project is opened.
const remoteForm=document.createElement('form');remoteForm.className='external-glb-form';
const remoteInput=document.createElement('input');remoteInput.type='url';remoteInput.placeholder='https://exemple.org/personnage.glb';remoteInput.required=true;remoteInput.setAttribute('aria-label','URL HTTPS directe du modèle GLB');
const categoryInput=document.createElement('select');categoryInput.setAttribute('aria-label','Catégorie de modèle externe');
for(const name of ['Characters','Monsters','Vehicles','Weapons','Props','Buildings','Imported 3D']){const option=document.createElement('option');option.value=name;option.textContent=name;categoryInput.append(option)}
const remoteSubmit=document.createElement('button');remoteSubmit.type='submit';remoteSubmit.textContent='↓ Importer URL GLB';
const remoteHelp=document.createElement('small');remoteHelp.textContent='Lien direct .glb en HTTPS • 25 Mo max • CORS autorisé • licence à vérifier';
remoteForm.append(remoteInput,categoryInput,remoteSubmit,remoteHelp);
remoteForm.onsubmit=async event=>{
 event.preventDefault();remoteSubmit.disabled=true;remoteSubmit.textContent='Téléchargement…';
 try{
  const asset=await registerRemoteModel(remoteInput.value,{category:categoryInput.value});
  await persistLocalModel(asset);
  remoteInput.value='';render();log('Modèle externe importé : '+asset.name);document.dispatchEvent(new Event('warlike:workspace'));
 }catch(error){log('Import externe : '+(error.message||error),'error');alert('Échec de l’import : '+(error.message||error)+'\\nLe serveur doit autoriser CORS et fournir un fichier GLB valide.')}
 finally{remoteSubmit.disabled=false;remoteSubmit.textContent='↓ Importer URL GLB'}
};
import3dPanel.append(remoteForm);import3dPanel.hidden=workspace.mode!=='3d';tree.parentNode?.querySelector('.asset-content')?.prepend(import3dPanel);
let kenneyAttempted=false;
let communityAttempted=false;
const communityImport=document.createElement('div');communityImport.className='real-model-import';
const communityButton=document.createElement('button');communityButton.textContent='＋ Charger jusqu’à 500 modèles 3D CC0';
const communityInfo=document.createElement('small');communityInfo.textContent='Catalogue externe réel : modèles GLB, chargés uniquement lorsque nécessaires. Connexion requise.';
communityImport.append(communityButton,communityInfo);
communityImport.hidden=workspace.mode!=='3d';
tree.parentNode?.querySelector('.asset-content')?.prepend(communityImport);
communityButton.onclick=async()=>{
 communityButton.disabled=true;communityButton.textContent='Récupération du catalogue…';
 try{
  const count=await addCommunityModels3d({limit:500});
  // Refresh categories and asset counts from current catalog data.
  document.dispatchEvent(new Event('warlike:workspace'));
  communityButton.textContent='✓ '+count+' modèles externes indexés';
  const breakdown=allAssets3d().filter(a=>a.collection==='Polygonal Mind CC0').reduce((map,a)=>(map[a.category]=(map[a.category]||0)+1,map),{});
  communityInfo.textContent=Object.entries(breakdown).map(([k,v])=>k+' : '+v).join(' · ')+' · GLB téléchargés à l’utilisation.';
  log(count+' modèles CC0 ajoutés au navigateur 3D');
 }catch(error){
  communityButton.textContent='↻ Réessayer : ajouter 150 modèles 3D';
  communityInfo.textContent='Erreur : '+String(error?.message||error);
  log('Catalogue CC0 : '+error,'error');
 }finally{communityButton.disabled=false}
};
// Kenney models: original CC0 GLB for WarLike and static Unity-ready OBJ export.
const kenneyTools=document.createElement('details');kenneyTools.id='legacyKenneySourcePanel';kenneyTools.className='real-model-import unity-asset-library';
const kenneyHeading=document.createElement('summary');kenneyHeading.textContent='▧ Assets compatibles Unity · Kenney CC0';
const kenneyDescription=document.createElement('p');kenneyDescription.textContent='Personnages, véhicules, armes, bâtiments et décors. Modèles Kenney réels sous licence CC0. GLB pour WarLike ; export OBJ (mesh statique) pour Unity.';
const kenneyButton=document.createElement('button');kenneyButton.type='button';kenneyButton.textContent='＋ Ajouter 500 assets 3D Kenney';
const kenneyStatus=document.createElement('small');kenneyStatus.textContent='Les modèles sont référencés à la demande ; connexion requise. Après chargement, choisis un asset et « Exporter OBJ pour Unity ».';
kenneyButton.onclick=async()=>{
 kenneyButton.disabled=true;kenneyButton.textContent='Chargement du catalogue Kenney…';
 try{
  const count=await loadKenneyUnityAssets({limit:500});
  document.dispatchEvent(new Event('warlike:workspace'));
  kenneyStatus.textContent=count+' modèles Kenney référencés · licence CC0 · sélectionne un modèle puis exporte son OBJ.';
  kenneyButton.textContent='✓ '+count+' assets Kenney disponibles';
  log(count+' assets Kenney CC0 disponibles pour Unity');
 }catch(error){
  kenneyButton.disabled=false;kenneyButton.textContent='↻ Réessayer de charger Kenney';
  kenneyStatus.textContent='Catalogue distant indisponible : '+String(error.message||error);
  log('Kenney : '+error,'warn');
 }
};
kenneyTools.append(kenneyHeading,kenneyDescription,kenneyButton,kenneyStatus);
kenneyTools.hidden=workspace.mode!=='3d';
tree.parentNode?.querySelector('.asset-content')?.prepend(kenneyTools);
const externalLibrary=document.createElement('details');externalLibrary.id='legacyExternalLibrariesPanel';externalLibrary.className='real-model-import';
const externalTitle=document.createElement('summary');externalTitle.textContent='🌐 Bibliothèques 3D gratuites (sites officiels)';
externalLibrary.append(externalTitle);
const externalNote=document.createElement('p');externalNote.textContent='Choisis un modèle sur le site, télécharge-le légalement, puis importe son fichier .glb ci-dessus. Les formats FBX/OBJ nécessitent une conversion GLB (par exemple via Blender).';externalLibrary.append(externalNote);
for(const site of free3dLibraries){
 const entry=document.createElement('div');entry.style.cssText='padding:7px 0;border-bottom:1px solid #53667855';
 const anchor=document.createElement('a');anchor.href=site.url;anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.textContent=site.name+' ↗';
 const detail=document.createElement('small');detail.style.cssText='display:block;line-height:1.45';detail.textContent=site.focus+' • '+site.license+' • '+site.format;
 entry.append(anchor,detail);externalLibrary.append(entry);
}
externalLibrary.hidden=workspace.mode!=='3d';tree.parentNode?.querySelector('.asset-content')?.prepend(externalLibrary);
document.addEventListener('warlike:workspace',()=>{kenneyTools.hidden=workspace.mode!=='3d';externalLibrary.hidden=workspace.mode!=='3d';communityImport.hidden=workspace.mode!=='3d';import3dPanel.hidden=workspace.mode!=='3d'});

for(const category of [...new Set([...categories,...categories3d])]){const library=workspace.mode==='3d'?project3dAssets():catalog;const count=category==='All'?library.length:library.filter(a=>a.category===category).length;const btn=document.createElement('button');btn.dataset.folder=category;btn.className='folder-item';const icon=document.createElement('span');icon.className='folder-icon';icon.textContent=category==='All'?'▣':'📁';const title=document.createElement('span');title.textContent=category==='All'?'Assets':category;const counter=document.createElement('small');counter.textContent=count;btn.append(icon,title,counter);btn.onclick=()=>selectFolder(category);tree.append(btn)}
// AP.02: keep a small persistent quick-access list without copying assets.
let placementAsset=null,placementYaw=0,placementScale=1,pendingAssetDrop=0;
function clearPlacement(){placementAsset=null;view3d.assetPlacementPreview=null;placementYaw=0;placementScale=1}
function startPlacement(id){if(state.playing||workspace.mode!=='3d'||!get3dAsset(id))return;clearPlacement();placementAsset=id;log('Placement : clic pour déposer, Q/E rotation, +/- échelle, Échap annuler')}
function placementOptions(e){const mode=localStorage.getItem('warlike.snap3d.mode')||'grid';return {snap:toolsState.snap&&mode==='grid'?Math.max(.01,Number(localStorage.getItem('warlike.snap3d.step'))||.5):0,alignNormal:e.shiftKey}}
function previewPlacement(e){if(!placementAsset||state.playing||workspace.mode!=='3d'){clearPlacement();return null}const hit=view3d.surfaceAt?.(e.clientX,e.clientY);if(!hit){view3d.assetPlacementPreview=null;return null}const obj=prefab3d(placementAsset,-1,0,0);if(!obj)return null;obj.rotation=placementYaw;for(const key of ['w','h','depth3d'])obj[key]*=placementScale;const geometry=view3d.placementGeometryFor?.(obj);if(!geometry){view3d.assetPlacementPreview=null;return null}placeEntityOnSurface3d(obj,hit,{...placementOptions(e),smartContact:true,geometry});view3d.assetPlacementPreview={...obj,_survivalPreview:true};return {obj,hit}}
document.addEventListener('warlike:workspace',()=>{pendingAssetDrop++;clearPlacement()});
document.addEventListener('keydown',event=>{if(event.key==='Escape')pendingAssetDrop++});
document.addEventListener('warlike:asset-drag-start',event=>{if(!state.playing&&workspace.mode==='3d'&&get3dAsset(event.detail?.id))startPlacement(event.detail.id)});
window.addEventListener('keydown',e=>{if(!placementAsset||state.playing||e.ctrlKey||e.metaKey||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;const k=e.key.toLowerCase();if(!['escape','q','e','+','=','-'].includes(k))return;e.preventDefault();e.stopImmediatePropagation();if(k==='escape'){pendingAssetDrop++;clearPlacement();return}if(k==='q'||k==='e')placementYaw+=(k==='q'?-15:15);else placementScale=Math.max(.1,Math.min(10,placementScale*(k==='-'?1/1.1:1.1)));if(lastPlacementPointer)previewPlacement(lastPlacementPointer)},true);
let lastPlacementPointer=null;
const hotbar=document.createElement('div');hotbar.className='asset-placement-hotbar';hotbar.setAttribute('aria-label','Assets favoris');hotbar.style.cssText='display:flex;gap:4px;align-items:center;overflow-x:auto;flex:none;padding:4px';
grid.before(hotbar);
let favoriteIds=[];try{const saved=JSON.parse(localStorage.getItem('warlike.placement.favorites')||'[]');if(Array.isArray(saved))favoriteIds=saved.filter(x=>typeof x==='string').slice(0,12)}catch{}
function refreshHotbar(){
 hotbar.replaceChildren();
 const pin=document.createElement('button');pin.type='button';pin.textContent='＋ Favori';pin.title='Ajouter le modèle sélectionné aux favoris';pin.disabled=!selectedAsset;
 pin.onclick=()=>{if(!selectedAsset)return;favoriteIds=[selectedAsset,...favoriteIds.filter(x=>x!==selectedAsset)].slice(0,12);saveFavorites();refreshHotbar()};
 hotbar.append(pin);
 for(const id of favoriteIds){
  const a=workspace.mode==='3d'?get3dAsset(id):catalog.find(x=>x.id===id);if(!a)continue;
  const slot=document.createElement('button');slot.type='button';slot.title=a.name+' — glisser dans Scene';slot.setAttribute('aria-label',a.name);slot.draggable=true;slot.style.cssText='display:flex;align-items:center;gap:4px;flex:none';
  const img=document.createElement('img');img.width=30;img.height=30;img.alt='';if(workspace.mode==='3d'&&a.shape==='glb')assignModelThumbnail(img,id);else setThumbnailSrc(img,workspace.mode==='3d'?url3d(id):urlFor(id));
  slot.append(img,document.createTextNode(a.name));slot.onclick=()=>{selectedAsset=id;render();if(workspace.mode==='3d')startPlacement(id)};slot.ondragstart=e=>{if(state.playing){e.preventDefault();return}if(workspace.mode==='3d')startPlacement(id);e.dataTransfer.setData('application/x-warlike-asset',id);e.dataTransfer.effectAllowed='copy'};
  const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Retirer '+a.name);remove.onclick=()=>{favoriteIds=favoriteIds.filter(x=>x!==id);saveFavorites();refreshHotbar()};hotbar.append(slot,remove);
 }
}
function saveFavorites(){try{localStorage.setItem('warlike.placement.favorites',JSON.stringify(favoriteIds))}catch{}}
function showPreview(){refreshHotbar();preview.replaceChildren();if(!selectedAsset){preview.hidden=true;return}const asset=workspace.mode==='3d'?get3dAsset(selectedAsset):catalog.find(a=>a.id===selectedAsset);if(!asset){preview.hidden=true;return}preview.hidden=false;const picture=document.createElement('img');if(workspace.mode==='3d'&&asset.shape==='glb')assignModelThumbnail(picture,asset.id);else setThumbnailSrc(picture,workspace.mode==='3d'?url3d(asset.id):urlFor(asset.id));picture.alt=asset.name;const info=document.createElement('div');const title=document.createElement('strong');title.textContent=asset.name;const meta=document.createElement('small');meta.textContent=workspace.mode==='3d'?'3D / '+asset.category+' / '+asset.id+' • Mesh '+asset.shape:'2D / '+asset.category+' / '+asset.id+' • '+asset.width+'×'+asset.height+(genreKeywords(asset.id)?' • Genre : '+genreKeywords(asset.id).split(' ').slice(0,2).join(', '):'');const desc=document.createElement('span');desc.textContent=workspace.mode==='3d'?(asset.shape==='glb'?'Véritable mesh GLB • Double-clic pour instancier':'Prototype procédural, pas un mesh réaliste • Double-clic pour instancier'):'Prefab 2D • Double-clic pour instancier';info.append(title,meta,desc);if(asset.author)info.append(assetCredits(asset));const add=document.createElement('button');add.textContent=workspace.mode==='3d'?'Placer dans Scene':'＋ Ajouter à la scène';add.disabled=state.playing;add.onclick=()=>{if(workspace.mode==='3d')startPlacement(asset.id);else addPrefab(asset.id)};const close=document.createElement('button');close.textContent='×';close.title='Fermer aperçu';close.onclick=()=>{selectedAsset=null;render()};if(workspace.mode==='3d'&&asset.shape==='glb'){
 const exportUnity=document.createElement('button');exportUnity.type='button';
 exportUnity.textContent='↓ Exporter OBJ pour Unity';
 exportUnity.title='OBJ statique compatible Unity : géométrie et normales uniquement, sans matériaux, textures ni animations';
 exportUnity.onclick=async()=>{
  exportUnity.disabled=true;exportUnity.textContent='Préparation du mesh OBJ…';
  try{const result=await exportModelForUnity(asset.id);exportUnity.textContent='✓ '+result.filename+' ('+result.triangles+' triangles)'}
  catch(error){exportUnity.textContent='Export impossible : '+String(error.message||error)}
  finally{exportUnity.disabled=false}
 };
 info.append(exportUnity);
 const source=realModels3d.find(m=>m.id===asset.id)||get3dAsset(asset.id);
 if(source?.url){
  const download=document.createElement('a');download.href=source.url;download.target='_blank';download.rel='noopener noreferrer';download.textContent='↓ Fichier GLB original';download.title='Ouvrir le téléchargement du véritable modèle GLB';info.append(download);
  const license=document.createElement('small');license.textContent='Licence : '+source.license;info.append(license);
 }
}
preview.append(picture,info,add,close)}
function render(){const query=search.value.trim().toLowerCase(),category=select.value;const library=workspace.mode==='3d'?(genuineToggle.checked?project3dAssets().filter(a=>a.shape==='glb'&&!a.url?.includes('KhronosGroup/glTF-Sample-Assets')):project3dAssets()):(genuineToggle.checked?catalog.filter(a=>a.spriteUrl):catalog);genuineFilter.hidden=false;genuineText.textContent=workspace.mode==='3d'?'Modèles 3D réels uniquement':'Sprites PNG et UI réels uniquement';const available=uniqueAssets(library);const matching=available.filter(a=>!query||a.name.toLowerCase().includes(query)||a.id.includes(query)||(workspace.mode==='2d'&&genreKeywords(a.id).includes(query)));for(const b of tree.querySelectorAll('[data-folder]')){const n=b.dataset.folder;const count=n==='All'?matching.length:matching.filter(a=>assetInProjectFolder(a,n)).length;b.querySelector('small').textContent=count}let found=available.filter(a=>assetInProjectFolder(a,category)&&(!query||a.name.toLowerCase().includes(query)||a.id.includes(query)||(workspace.mode==='2d'&&genreKeywords(a.id).includes(query))));if(sort.value==='name')found=found.slice().sort((a,b)=>a.name.localeCompare(b.name));if(sort.value==='category')found=found.slice().sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));const result=paginateAssets(found,{page:assetPage,size:assetPageSize}),pages=result.pages;assetPage=result.page;assetPrevious.disabled=assetPage===1;assetNext.disabled=assetPage===pages;assetPageLabel.textContent='Page '+assetPage+' / '+pages;assetPager.hidden=pages===1;lazyGlbObserver?.disconnect();grid.replaceChildren();grid.classList.toggle('asset-list-mode',view==='list');grid.style.setProperty('--asset-card-size',size.value+'px');$('#assetGridMode').classList.toggle('active',view==='grid');$('#assetListMode').classList.toggle('active',view==='list');for(const a of result.items){const button=document.createElement('button');button.className='asset';button.classList.toggle('selected',selectedAsset===a.id);button.title=a.category+' / '+a.name+' — double clic : ajouter';button.draggable=true;button.dataset.assetId=a.id;const img=document.createElement('img');if(workspace.mode==='3d'&&a.shape==='glb'&&(a.collection==='Polygonal Mind CC0'||a.collection==='Kenney CC0 • Unity export')){img.dataset.glbId=a.id;img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="10" fill="#20394a"/><text x="60" y="60" font-size="13" fill="#a3ebd6" text-anchor="middle">Aperçu 3D…</text></svg>');if(lazyGlbObserver)lazyGlbObserver.observe(img);else assignModelThumbnail(img,a.id);}else if(workspace.mode==='3d'&&a.shape==='glb')assignModelThumbnail(img,a.id);else setThumbnailSrc(img,workspace.mode==='3d'?url3d(a.id):urlFor(a.id));img.alt='';img.loading='lazy';const label=document.createElement('span');label.className='asset-name';label.textContent=a.name;const secondary=document.createElement('small');secondary.textContent=workspace.mode==='3d'?(a.shape==='glb'?(a.author?'● '+a.author+' · ':'● GLB réel · '):'◇ Prototype · ')+a.category:(a.author?a.author+' · CC0 · '+a.category:a.category);button.append(img,label,secondary);button.onclick=()=>{selectedAsset=a.id;grid.querySelectorAll('.asset').forEach(el=>el.classList.toggle('selected',el.dataset.assetId===a.id));showPreview();document.dispatchEvent(new CustomEvent('warlike:inspect-asset',{detail:{id:a.id}}))};button.ondblclick=()=>{if(state.playing)return;if(workspace.mode==='3d')add3d(a.id);else addPrefab(a.id);log('Prefab ajouté : '+a.name)};button.ondragstart=e=>{if(state.playing){e.preventDefault();return}if(workspace.mode==='3d')startPlacement(a.id);e.dataTransfer.setData('application/x-warlike-asset',a.id);e.dataTransfer.effectAllowed='copy'};grid.append(button)}$('#assetCount').textContent=result.start+'–'+result.end+' affichés / '+result.total+' résultats';$('#assetBreadcrumb').textContent='Assets  ›  '+(category==='All'?'All Assets':category);$('#assetFooterText').textContent=result.visible+' affichées · '+result.total+' résultats · '+available.length+' dans la bibliothèque · Page '+assetPage+' / '+pages+' • Glisser vers Scene • Double clic pour instancier';tree.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.folder===category));showPreview()}
document.addEventListener('warlike:workspace',()=>{
 import3dPanel.hidden=workspace.mode!=='3d';
 externalLibrary.hidden=workspace.mode!=='3d';
 genuineFilter.hidden=workspace.mode!=='3d';communityImport.hidden=workspace.mode!=='3d';
 const list=projectAssetFolders(workspace.mode,project3dAssets(),categories);
 const saved=select.value;
 select.replaceChildren(...list.map(cat=>{const o=document.createElement('option');o.value=cat;o.textContent=cat;return o}));
 select.value=list.includes(saved)?saved:'All';selectedAsset=null;
 for(const category of list){
  if(tree.querySelectorAll('[data-folder]').length&&Array.from(tree.querySelectorAll('[data-folder]')).some(node=>node.dataset.folder===category))continue;
  const btn=document.createElement('button');btn.className='folder-item';btn.dataset.folder=category;
  const icon=document.createElement('span');icon.className='folder-icon';icon.textContent='📁';
  const label=document.createElement('span');label.textContent=category;const counter=document.createElement('small');
  btn.append(icon,label,counter);btn.onclick=()=>selectFolder(category);tree.append(btn);
 }
 for(const b of tree.querySelectorAll('[data-folder]')){const n=b.dataset.folder,catAssets=workspace.mode==='3d'?allAssets3d():catalog;b.hidden=!list.includes(n);b.querySelector('small').textContent=n==='All'?catAssets.length:catAssets.filter(a=>assetInProjectFolder(a,n)).length}
 render();
 if(workspace.mode==='3d'){
  const pack=sanitizeAssetPack(hub.assetPack);
  if((pack==='community'||pack==='both')&&!communityAttempted){communityAttempted=true;communityButton.click()}
  if((pack==='kenney'||pack==='both')&&!kenneyAttempted){kenneyAttempted=true;kenneyButton.click()}
 }
});
// Re-evaluate chosen catalog when user changes projects or a project's asset pack in Hub.
document.addEventListener('warlike:asset-pack-change',()=>document.dispatchEvent(new Event('warlike:workspace')));
// Apply the correct library immediately on initial load as well as on workspace changes.
document.dispatchEvent(new Event('warlike:workspace'));
search.oninput=()=>{assetPage=1;render()};select.onchange=()=>{selectedAsset=null;assetPage=1;render()};sort.onchange=()=>{assetPage=1;render()};
$('#assetGridMode').onclick=()=>{view='grid';localStorage.setItem('warlike.assetView',view);render()};
$('#assetListMode').onclick=()=>{view='list';localStorage.setItem('warlike.assetView',view);render()};
size.oninput=()=>{localStorage.setItem('warlike.assetSize',size.value);grid.style.setProperty('--asset-card-size',size.value+'px')};
const center=document.querySelector('.center-stack'),splitter=$('#projectSplitter');
const projectLimits=()=>{const chrome=[...center.children].filter(el=>el.classList.contains('scene-tools')||el.classList.contains('scene-header')||el===splitter).reduce((height,el)=>height+el.offsetHeight,0);return projectPanelRange(center.clientHeight,chrome)};
const clampProjectHeight=(height,persist=true)=>{
 const {min,max}=projectLimits();
 const value=Math.round(Math.min(max,Math.max(min,Number.isFinite(height)?height:260)));
 center.style.setProperty('--project-height',value+'px');
 if(persist)try{localStorage.setItem('warlike.projectHeight',String(value))}catch{}
 return value;
};
let storedHeight=0;
try{storedHeight=Number(localStorage.getItem('warlike.projectHeight'))}catch{}
clampProjectHeight(storedHeight>0?storedHeight:205,false);
if(typeof ResizeObserver!=='undefined'){
 new ResizeObserver(()=>{if(!projectResize.isDragging()){clampProjectHeight(parseFloat(getComputedStyle(center).getPropertyValue('--project-height')),false);projectResize.refresh()}}).observe(center);
}
const projectResize=bindPanelSplitter(splitter,{axis:'y',direction:-1,getValue:()=>parseFloat(getComputedStyle(center).getPropertyValue('--project-height'))||260,setValue:height=>clampProjectHeight(height,false),getLimits:projectLimits,defaultValue:260,onEnd:()=>clampProjectHeight(parseFloat(getComputedStyle(center).getPropertyValue('--project-height')))});
render();
const canvas=$('#canvas');
const assetDrag=e=>!state.playing&&Array.from(e.dataTransfer?.types||[]).includes('application/x-warlike-asset');
canvas.addEventListener('dragover',e=>{if(workspace.mode!=='2d'||!assetDrag(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';canvas.classList.add('editor-asset-drop-target')});
canvas.addEventListener('dragleave',()=>canvas.classList.remove('editor-asset-drop-target'));
canvas.addEventListener('drop',e=>{
 canvas.classList.remove('editor-asset-drop-target');
 if(workspace.mode!=='2d'||!assetDrag(e))return;
 e.preventDefault();const id=e.dataTransfer.getData('application/x-warlike-asset');
 if(!catalog.some(a=>a.id===id))return;
 const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const position={x:((e.clientX-rect.left)*canvas.clientWidth/rect.width-state.camera.x)/state.camera.zoom,y:((e.clientY-rect.top)*canvas.clientHeight/rect.height-state.camera.y)/state.camera.zoom};
 addPrefab(id,{position});log('Déposé : '+id);
});
const canvas3d=$('#canvas3d');
canvas3d.addEventListener('pointermove',e=>{lastPlacementPointer=e;if(placementAsset)previewPlacement(e)});
canvas3d.addEventListener('pointerleave',()=>{view3d.assetPlacementPreview=null;lastPlacementPointer=null});
canvas3d.addEventListener('pointerdown',e=>{if(!placementAsset||state.playing||workspace.mode!=='3d'||e.button!==0||e.altKey)return;e.preventDefault();e.stopImmediatePropagation();const result=previewPlacement(e);if(!result)return;const obj=result.obj;obj.id=state.nextId++;obj.name=get3dAsset(placementAsset).name+' '+obj.id;state.entities.push(obj);state.selected=[obj.id];clearPlacement();record('Placer mesh 3D '+obj.name);notify()},true);

canvas3d.addEventListener('dragover',e=>{if(workspace.mode==='3d'&&assetDrag(e)){e.preventDefault();e.dataTransfer.dropEffect='copy';canvas3d.classList.add('editor-asset-drop-target');lastPlacementPointer=e;if(placementAsset)previewPlacement(e)}});canvas3d.addEventListener('dragleave',()=>{canvas3d.classList.remove('editor-asset-drop-target');view3d.assetPlacementPreview=null;lastPlacementPointer=null});document.addEventListener('dragend',()=>{clearPlacement();canvas.classList.remove('editor-asset-drop-target');canvas3d.classList.remove('editor-asset-drop-target')});
canvas3d.addEventListener('drop',async e=>{
 canvas3d.classList.remove('editor-asset-drop-target');
 if(workspace.mode!=='3d'||!assetDrag(e))return;
 e.preventDefault();
 const id=e.dataTransfer.getData('application/x-warlike-asset');
 if(!get3dAsset(id))return;
 const hit=view3d.surfaceAt?.(e.clientX,e.clientY)||null;
 if(!hit){log('Placement annulé : aucune surface détectée','warn');return;}
 const snapMode=localStorage.getItem('warlike.snap3d.mode')||'grid';
 const snapStep=(toolsState.snap||localStorage.getItem('warlike.snap3d.enabled')==='true')&&snapMode==='grid'?Math.max(.01,Number(localStorage.getItem('warlike.snap3d.step'))||.5):0;
 const epoch=pendingAssetDrop,entities=state.entities,projectId=gameProject.id,sceneId=gameProject.activeSceneId;
 const obj=prefab3d(id,-1,0,0);if(!obj)return;
 obj.rotation=placementAsset===id?placementYaw:0;
 if(placementAsset===id)for(const key of ['w','h','depth3d'])obj[key]*=placementScale;
 const options={snap:snapStep,alignNormal:e.shiftKey},status=document.getElementById('editorDropStatus');
 clearPlacement();
 try{
  let geometry=view3d.placementGeometryFor?.(obj);
  if(!geometry){
   if(status)status.textContent='Chargement du modèle…';
   const data=await getModelGeometry(id);geometry={parts:data.parts,normalizedSize:data.normalizedSize};
  }
  if(epoch!==pendingAssetDrop||state.playing||workspace.mode!=='3d'||gameProject.id!==projectId||gameProject.activeSceneId!==sceneId||state.entities!==entities){if(status)status.textContent='Placement annulé';return}
  placeEntityOnSurface3d(obj,hit,{...options,smartContact:true,geometry});
  obj.id=state.nextId++;obj.name=get3dAsset(id).name+' '+obj.id;
  state.entities.push(obj);state.selected=[obj.id];record('Placer mesh 3D '+obj.name);notify();
  if(status)status.textContent='Modèle déposé : '+get3dAsset(id).name;
  log('Prefab 3D déposé : '+id);
 }catch(error){if(epoch===pendingAssetDrop){if(status)status.textContent='Placement refusé : '+error.message;log('Placement impossible : '+error.message,'error')}}
});
window.addEventListener('keydown',e=>{if(e.defaultPrevented||view3d.drag?.nav==='look')return;if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||e.ctrlKey||e.metaKey||state.playing)return;const map={q:'hand',w:'move',e:'rotate',r:'scale',t:'rect',y:'transform'};if(map[e.key.toLowerCase()])setTool(map[e.key.toLowerCase()])});
log('WarLike Engine editor démarré');}
