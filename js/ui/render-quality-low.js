// « Bas » 3D graphics level in the existing Qualité 3D control, and its render resolution. A display preference of
// this browser (warlike.render.quality.v1), never written in a project; it applies at once, without reloading.
import {renderQuality,loadRenderQuality,setRenderQuality,saveRenderQuality,LOW_RESOLUTIONS_3D} from '../core/render-quality.js';

export function initLowGraphicsLevel3d(doc=globalThis.document){
 const level=doc?.getElementById('render3dLevel');if(!level||level.querySelector('option[value="low"]'))return false;
 loadRenderQuality();
 const low=doc.createElement('option');low.value='low';low.textContent='Bas (ordinateurs modestes)';
 level.insertBefore(low,level.querySelector('option[value="legacy"]')||null);
 const label=doc.createElement('label');label.className='render-low-resolution';label.title='Résolution de l’image 3D au niveau Bas (agrandie ensuite à la taille de la vue). Les textures sont gardées.';
 const select=doc.createElement('select');select.id='render3dLowResolution';select.setAttribute('aria-label','Résolution 3D au niveau Bas');
 for(const v of LOW_RESOLUTIONS_3D){const o=doc.createElement('option');o.value=String(v);o.textContent=Math.round(v*100)+' %';select.append(o)}
 select.value=String(renderQuality.lowResolution3d);
 label.append('Résolution (Bas) ',select);(level.closest('label')||level).after(label);
 // The select's own value: this listener may run before the one that stores the level.
 const sync=()=>{label.hidden=level.value!=='low'};
 select.addEventListener('change',()=>{setRenderQuality({lowResolution3d:Number(select.value)});saveRenderQuality()});
 level.addEventListener('change',sync);sync();
 return true;
}
initLowGraphicsLevel3d();

/**
 * Window › Rendering › Qualité graphique: the existing « Rendu » panel (2D lighting, Qualité 3D with « Bas »,
 * shadows, HDRI, exposure, fog…) in a floating window. The panel is moved, not copied: same controls, same
 * listeners, same preference. Non-modal: the Scene and Game views update while it is open.
 */
export function openGraphicsQualityWindow(doc=globalThis.document){
 const panel=doc.querySelector('.render-quality-panel');if(!panel)return null;
 let dialog=/** @type {HTMLDialogElement|null} */(doc.getElementById('graphicsQualityWindow'));
 if(!dialog){
  dialog=doc.createElement('dialog');dialog.id='graphicsQualityWindow';dialog.className='lighting-window graphics-quality-window';dialog.setAttribute('aria-label','Qualité graphique');
  const head=doc.createElement('header'),title=doc.createElement('strong'),close=doc.createElement('button');title.textContent='Qualité graphique';
  close.type='button';close.textContent='✕';close.title='Fermer (Échap)';const d=dialog;close.onclick=()=>d.close();head.append(title,close);
  dialog.append(head);doc.body.append(dialog);
  // Keys typed in the window stay in it (Suppr, Ctrl+Z… must not edit the scene behind).
  dialog.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();d.close()}});
  for(const type of ['keyup','keypress','copy','cut','paste'])dialog.addEventListener(type,event=>event.stopPropagation());
 }
 if(panel.parentElement!==dialog)dialog.append(panel);
 if(!dialog.open)dialog.show?.()??dialog.setAttribute('open','');
 return dialog;
}
