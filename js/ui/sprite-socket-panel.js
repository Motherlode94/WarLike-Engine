// AN.2D.03 — Socket Editor in SpriteFrames (the sprite Animation Editor): list, create, rename and delete
// the sockets of a sheet, edit the picked socket on the frame shown (position, angle, visible on this frame),
// copy it to the next or to every frame, and switch the Scene view to socket editing (drag the point,
// turn its handle). Each change is one undo step.
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {socketEdit,editedSprite2d,addSpriteSocket2d,renameSpriteSocket2d,deleteSpriteSocket2d,editedSocketFrame2d,socketFrames2d,setSocketFrame2d,copySocketFrame2d,socketCell2d,MAX_SPRITE_SOCKETS_2D} from '../core/sprite-socket-editor-2d.js';

const el=(tag,props={},...children)=>{const e=document.createElement(tag);Object.assign(e,props);e.append(...children);return e};

/** @param {any} owner the selected sprite object */
export function spriteSocketPanel(owner){
 const animation=owner.spriteAnimation2d,names=Object.keys(animation.sockets||{});
 const box=el('div',{className:'sf-sockets'});box.dataset.spriteSockets='';
 const status=el('p',{className:'inspector-note'});status.setAttribute('role','status');
 const live=()=>state.entities.find(o=>o.id===state.selected.at(-1))===owner&&!state.playing;
 const run=(label,fn)=>{if(!live())return;try{fn();record('Socket 2D · '+label);notify()}catch(error){status.textContent=error.message}};
 // The socket picked in this window (also the one the Scene view edits); the first one by default.
 if(!names.includes(/** @type {string} */(socketEdit.socket)))socketEdit.socket=names[0]||null;
 const picked=socketEdit.socket;

 const head=el('div',{className:'sf-toolbar'},el('strong',{textContent:'Sockets 2D :'}));
 const editing=editedSprite2d(state.entities,state.selected)===owner;
 const toggle=el('button',{type:'button',textContent:editing?'■ Terminer l’édition':'✥ Éditer dans la Scène',disabled:state.playing});
 toggle.setAttribute('aria-pressed',String(editing));toggle.dataset.socketEditToggle='';
 toggle.onclick=()=>{if(!live())return;socketEdit.id=editing?null:owner.id;if(!editing)animation.preview=false;notify()};  // editing works on the frame picked: stop the preview
 head.append(toggle);box.append(head);

 // List, create, rename, delete.
 const list=el('div',{className:'sf-toolbar'});
 const select=el('select',{disabled:state.playing||!names.length});select.setAttribute('aria-label','Socket édité');
 for(const n of names)select.append(el('option',{value:n,textContent:n}));if(picked)select.value=picked;
 select.onchange=()=>{socketEdit.socket=select.value;notify()};
 const name=el('input',{type:'text',placeholder:'hand, head, muzzle…',maxLength:40,disabled:state.playing});name.setAttribute('aria-label','Nom du socket');
 const add=el('button',{type:'button',textContent:'＋ Socket',disabled:state.playing||names.length>=MAX_SPRITE_SOCKETS_2D});
 add.onclick=()=>run('Créer',()=>{socketEdit.socket=addSpriteSocket2d(owner,name.value)});
 const rename=el('button',{type:'button',textContent:'Renommer',disabled:state.playing||!picked});
 rename.onclick=()=>run('Renommer',()=>{if(!picked)return;const id=renameSpriteSocket2d(owner,picked,name.value,state.entities);socketEdit.socket=id});
 const remove=el('button',{type:'button',textContent:'Supprimer le socket',disabled:state.playing||!picked});
 remove.onclick=()=>run('Supprimer',()=>{if(picked)deleteSpriteSocket2d(owner,picked)});
 list.append(select,name,add,rename,remove);box.append(list);

 // The picked socket on the frame shown (frame by frame).
 const at=editedSocketFrame2d(owner);
 if(picked&&at){
  const frames=socketFrames2d(owner,picked,at.clip),point=frames[at.frame],cell=socketCell2d(owner);
  const row=el('div',{className:'sf-toolbar'},el('span',{textContent:(at.clip||'animation')+' · frame '+at.frame+' :'}));
  const visible=el('input',{type:'checkbox',checked:!!point,disabled:state.playing});visible.setAttribute('aria-label','Socket présent sur cette frame');
  visible.onchange=()=>run(visible.checked?'Afficher sur la frame':'Masquer sur la frame',()=>{
   const near=frames.slice(0,at.frame).reverse().find(Boolean)||frames.slice(at.frame+1).find(Boolean)||{x:cell.width/2,y:cell.height/2,angle:0};
   setSocketFrame2d(owner,picked,at.clip,at.frame,visible.checked?{...near}:null)});
  row.append(el('label',{},visible,' Présent'));
  for(const [key,label] of [['x','X (px)'],['y','Y (px)'],['angle','Angle (°)']]){
   const input=el('input',{type:'number',step:key==='angle'?'1':'.5',value:point?String(point[key]):'',disabled:state.playing||!point});input.setAttribute('aria-label','Socket '+label);input.dataset.socketField=key;
   input.onchange=()=>run(label,()=>{const v=Number(input.value);if(!Number.isFinite(v))throw Error('Nombre attendu.');setSocketFrame2d(owner,picked,at.clip,at.frame,{...frames[at.frame],[key]:v})});
   row.append(el('label',{},label+' ',input));
  }
  const next=el('button',{type:'button',textContent:'Copier → frame suivante',disabled:state.playing||at.frame>=frames.length-1});
  next.onclick=()=>run('Copier vers la frame suivante',()=>copySocketFrame2d(owner,picked,at.clip,at.frame,'next'));  // the frame shown (and selected in SpriteFrames) stays the same
  const all=el('button',{type:'button',textContent:'Copier → toutes les frames',disabled:state.playing});
  all.onclick=()=>run('Copier vers toutes les frames',()=>copySocketFrame2d(owner,picked,at.clip,at.frame,'all'));
  row.append(next,all);box.append(row);
 }
 if(animation.preview&&names.length)status.textContent='Aperçu en cours : les points suivent l’animation. Arrête l’aperçu (ou clique « Éditer dans la Scène ») pour modifier une frame.';
 status.textContent||=names.length?'Choisis une frame ci-dessus, puis déplace le point ou tourne sa poignée dans la Scène (Échap pour terminer).':'Aucun socket : nomme-en un et clique « ＋ Socket ».';
 box.append(status);return box;
}
