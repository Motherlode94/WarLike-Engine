// Character Select screen. Same module in the editor Game view, in play.html
// and in exported games. Shown when Play starts if the player carries an
// enabled Character Select component and the scene offers characters.
import {state,notify} from '../../core/state.js';
import {gameProject} from '../../core/game-project.js';
import {get3dAsset} from '../../assets/catalog-3d.js';
import {setThumbnailSrc} from '../../assets/thumbnail-atlas.js';
import {characterSelectState,characterSelectOwner,characterCandidates,applyCharacterChoice,characterStorageKey,rememberedCharacter} from '../../core/character-select.js';

const read=key=>{try{return JSON.parse(globalThis.localStorage?.getItem(key)||'null')}catch{return null}};
const write=(key,value)=>{try{globalThis.localStorage?.setItem(key,JSON.stringify(value))}catch{}};
export function initCharacterSelectUi(){
 if(document.getElementById('characterSelect'))return;
 const root=document.createElement('section');root.id='characterSelect';root.className='character-select';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 const card=document.createElement('div');card.className='character-select-card';
 const title=document.createElement('h2');title.id='characterSelectTitle';root.setAttribute('aria-labelledby',title.id);
 const hint=document.createElement('p');hint.className='character-select-hint';
 const grid=document.createElement('div');grid.className='character-select-grid';grid.setAttribute('role','list');
 card.append(title,hint,grid);root.append(card);(document.getElementById('viewport')||document.body).append(root);
 const style=document.createElement('style');style.textContent=`
.character-select{position:absolute;inset:0;z-index:45;display:grid;place-items:center;padding:16px;background:#070912d9;color:#eef0ff;font:15px/1.35 Inter,system-ui,sans-serif;overflow:auto}
body>.character-select{position:fixed}.character-select[hidden]{display:none}
.character-select-card{width:min(980px,100%);max-height:100%;overflow:auto;background:#141831;border:1px solid #3a4170;border-radius:14px;padding:20px 22px;box-shadow:0 20px 60px #0009}
.character-select-card h2{margin:0 0 4px;font-size:clamp(20px,3vw,30px)}
.character-select-hint{margin:0 0 14px;opacity:.75}
.character-select-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px}
.character-select .character-option{all:unset;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 8px;border:2px solid #343b68;border-radius:10px;background:#1c2142;cursor:pointer;text-align:center}
.character-select .character-option:is(:hover,:focus-visible){border-color:#8f7dff;background:#262c57;outline:none}
.character-select .character-option[aria-current="true"]{border-color:#48cba9}
.character-option img{width:96px;height:96px;object-fit:contain;image-rendering:auto}
.character-option strong{font-size:14px}.character-option small{opacity:.7;font-size:12px}`;
 document.head.append(style);
 let owner=null,wasPlaying=false,asked=false;
 const key=()=>characterStorageKey(gameProject.id,gameProject.activeSceneId);
 const close=()=>{root.hidden=true;characterSelectState.open=false;state.keys?.clear?.()};
 const choose=id=>{
  const chosen=applyCharacterChoice(state.entities,owner,id);if(!chosen)return;
  if(owner.characterSelect.remember!==false)write(key(),{name:chosen.name,model:chosen.model});
  close();notify();
 };
 const open=()=>{
  const list=characterCandidates(state.entities,owner);if(!list.length)return false;
  title.textContent=String(owner.characterSelect.title||'Choisis ton personnage').slice(0,80);
  hint.textContent='Clique sur un personnage, ou Entrée sur celui qui est sélectionné.';
  grid.replaceChildren(...list.map(c=>{
   const button=document.createElement('button');button.type='button';button.className='character-option';button.setAttribute('role','listitem');button.dataset.characterId=String(c.id);
   if(owner._characterId===c.id)button.setAttribute('aria-current','true');
   const thumb=get3dAsset(c.model)?.thumbnailUrl;
   if(thumb){const img=document.createElement('img');img.alt='';button.append(img);setThumbnailSrc(img,thumb)}
   const name=document.createElement('strong');name.textContent=c.name;button.append(name);
   if(c.group){const group=document.createElement('small');group.textContent=c.group;button.append(group)}
   button.addEventListener('click',()=>choose(c.id));return button;
  }));
  root.hidden=false;characterSelectState.open=true;state.keys?.clear?.();document.exitPointerLock?.();
  requestAnimationFrame(()=>(grid.querySelector('[aria-current="true"]')||grid.firstElementChild)?.focus());
  return true;
 };
 // Game input never sees what happens on this screen.
 for(const type of ['pointerdown','pointerup','click','keydown','keyup','wheel'])root.addEventListener(type,event=>event.stopPropagation());
 root.addEventListener('keydown',event=>{
  const options=[...grid.children],index=options.indexOf(document.activeElement);
  const move=step=>{event.preventDefault();options[(index+step+options.length)%options.length]?.focus()};
  if(event.key==='ArrowRight'||event.key==='ArrowDown')move(1);else if(event.key==='ArrowLeft'||event.key==='ArrowUp')move(-1);
  else if(event.key==='Escape'&&owner?._characterId!=null){event.preventDefault();close()}
 });
 const sync=()=>{
  const playing=state.playing===true;
  if(!playing){if(wasPlaying||!root.hidden)close();wasPlaying=false;asked=false;owner=null;return}
  if(!wasPlaying){wasPlaying=true;asked=false}
  if(asked)return;
  owner=characterSelectOwner(state.entities);if(!owner){asked=true;return}
  asked=true;
  const saved=owner.characterSelect.remember!==false?rememberedCharacter(state.entities,owner,read(key())):null;
  if(saved&&applyCharacterChoice(state.entities,owner,saved.id)){notify();return}
  open();
 };
 document.addEventListener('warlike:change',sync);setInterval(sync,300);
 // In-game key to choose again (Unity projects usually bind this to a menu).
 document.addEventListener('keydown',event=>{
  if(!state.playing||!root.hidden||event.repeat||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
  const current=characterSelectOwner(state.entities),wanted=String(current?.characterSelect?.changeKey||'').trim().toLowerCase();
  if(!current||!wanted||event.key.toLowerCase()!==wanted)return;
  owner=current;if(open())event.preventDefault();
 });
}
