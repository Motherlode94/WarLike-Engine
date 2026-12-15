// Editor keyboard shortcuts: the reference table shown by Aide > Raccourcis clavier (and « ? »),
// plus the Scene-view shortcuts that are not menu commands (nudging the selection with the arrows).
// The menu commands themselves are handled in unity-menubar.js.
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {snapshotPose2d,propagatePose2d} from '../core/local-transform-editor.js';
import {isTypingTarget} from '../core/editor-clipboard.js';

/** Every editor shortcut, grouped as in Unity's Shortcuts Manager. One source for the window and the docs. */
export const EDITOR_SHORTCUTS=[
 ['Outils de la scène',[
  ['Q','Main (déplacer la vue)'],['W','Déplacer'],['E','Rotation'],['R','Échelle'],['T','Rectangle'],['Y','Transformer'],
  ['Z','Poignée Pivot / Center'],['X','Repère Local / Global (3D)'],['F','Cadrer la sélection'],
  ['Flèches','Décaler la sélection de 1 px (2D)'],['Shift+Flèches','Décaler de 10 px (2D)'],
  ['Shift+Espace','Agrandir / restaurer la vue Scène'],['Échap','Tout désélectionner']]],
 ['Édition',[
  ['Ctrl+Z','Annuler'],['Ctrl+Y · Ctrl+Shift+Z','Rétablir'],['Ctrl+X','Couper'],['Ctrl+C','Copier'],['Ctrl+V','Coller'],
  ['Ctrl+Shift+V','Coller comme enfant'],['Ctrl+D','Dupliquer'],['F2','Renommer'],['Suppr','Supprimer'],
  ['Ctrl+A','Tout sélectionner'],['Shift+D','Désélectionner tout'],['Shift+P','Sélectionner le parent'],['Shift+C','Sélectionner les enfants'],['Ctrl+I','Inverser la sélection']]],
 ['GameObject',[
  ['Ctrl+Shift+N','Créer un objet vide'],['Alt+Shift+N','Créer un objet vide enfant'],['Ctrl+Shift+G','Créer un parent vide'],
  ['Alt+Shift+A','Activer / désactiver'],['Ctrl+Shift+A','Ajouter un composant'],['Ctrl+Alt+F','Déplacer vers la vue (3D)'],['Ctrl+Shift+F','Aligner avec la vue (3D)']]],
 ['Jeu',[['Ctrl+P','Play / Stop'],['Ctrl+Shift+P','Pause'],['Ctrl+Alt+P','Image suivante (Step)']]],
 ['Fichier',[['Ctrl+N','Nouvelle scène'],['Ctrl+S','Enregistrer le projet'],['Ctrl+Shift+S','Enregistrer la scène sous…'],['Ctrl+B','Exporter le jeu Web']]],
 ['Fenêtres',[['Alt+1','Scene'],['Alt+2','Game'],['Alt+3','Inspector'],['Alt+4','Hierarchy'],['Alt+5','Project'],['Alt+6','Animation'],['Alt+7','Console'],['?','Cette liste']]]
];

/** Opens (or focuses) the shortcuts window, with a filter field. */
export function openShortcutsWindow(){
 let dialog=document.getElementById('editorShortcutsWindow');
 if(!dialog){
  dialog=document.createElement('dialog');dialog.id='editorShortcutsWindow';dialog.className='editor-shortcuts-window';dialog.setAttribute('aria-label','Raccourcis clavier');
  const head=document.createElement('header'),title=document.createElement('strong'),filter=document.createElement('input'),close=document.createElement('button');
  title.textContent='Raccourcis clavier';filter.type='search';filter.placeholder='Filtrer (ex. : copier, Ctrl+Shift)';filter.setAttribute('aria-label','Filtrer les raccourcis');
  close.type='button';close.textContent='✕';close.title='Fermer (Échap)';close.onclick=()=>dialog.close();
  head.append(title,filter,close);
  const body=document.createElement('div');body.className='editor-shortcuts-list';
  for(const [group,items] of EDITOR_SHORTCUTS){
   const section=document.createElement('section'),h=document.createElement('h4');h.textContent=group;section.append(h);
   for(const [keys,label] of items){const row=document.createElement('div');row.className='editor-shortcut';row.dataset.search=(keys+' '+label+' '+group).toLowerCase();const k=document.createElement('kbd');k.textContent=keys;const l=document.createElement('span');l.textContent=label;row.append(k,l);section.append(row)}
   body.append(section);
  }
  filter.addEventListener('input',()=>{const q=filter.value.trim().toLowerCase();for(const row of body.querySelectorAll('.editor-shortcut'))row.hidden=!!q&&!row.dataset.search.includes(q);for(const s of body.querySelectorAll('section'))s.hidden=![...s.querySelectorAll('.editor-shortcut')].some(r=>!r.hidden)});
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  // Escape closes at once, even from the filter field (where it would only clear the text).
  // Keys pressed in the window stay in the window: Suppr, Ctrl+D, Ctrl+Z… must not edit the scene behind
  // it. Typing in the filter and Tab navigation keep their normal behaviour (only propagation stops).
  dialog.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();dialog.close()}});
  for(const type of ['keyup','keypress','copy','cut','paste'])dialog.addEventListener(type,event=>event.stopPropagation());
  dialog.append(head,body);document.body.append(dialog);
 }
 if(!dialog.open)dialog.showModal?.()??dialog.setAttribute('open','');
 dialog.querySelector('input')?.focus();
 return dialog;
}

/** Moves the 2D selection by (dx, dy) scene pixels, children with their parent; one undo step. */
export function nudgeSelection2d(dx,dy){
 if(state.playing||workspace.mode==='3d'||!state.selected.length)return false;
 const picked=state.entities.filter(o=>state.selected.includes(o.id)&&o.locked!==true);
 if(!picked.length)return false;
 // A selected child already moves with its selected parent.
 const ids=new Set(picked.map(o=>o.id)),roots=picked.filter(o=>{let p=o.parentId;const seen=new Set();while(p!=null&&!seen.has(p)){if(ids.has(p))return false;seen.add(p);p=state.entities.find(e=>e.id===p)?.parentId}return true});
 for(const o of roots){const before=snapshotPose2d(o);o.x=(Number(o.x)||0)+dx;o.y=(Number(o.y)||0)+dy;propagatePose2d(state.entities,o,before)}
 record('Décaler la sélection');notify();return true;
}

const ARROWS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
export function initEditorShortcuts(){
 if(document.body.dataset.editorShortcuts)return;document.body.dataset.editorShortcuts='true';
 document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||state.playing||event.ctrlKey||event.metaKey||event.altKey)return;
  if(isTypingTarget(event.target)||isTypingTarget(document.activeElement)||document.body.classList.contains('hub-open'))return;
  if(document.querySelector('#blueprintDialog:not([hidden]),dialog[open]'))return;
  if(event.key==='?'){event.preventDefault();openShortcutsWindow();return}
  const arrow=ARROWS[event.key];if(!arrow)return;
  // Arrows keep their meaning in lists, menus and trees that have the focus (Hierarchy, menus…).
  // The event target, not activeElement: a tree may re-render and drop the focus while handling the key.
  const target=event.target;if(target&&target!==document.body&&target!==document.documentElement&&!target.closest?.('#viewport,canvas'))return;
  const step=event.shiftKey?10:1;
  if(nudgeSelection2d(arrow[0]*step,arrow[1]*step))event.preventDefault();
 });
}
