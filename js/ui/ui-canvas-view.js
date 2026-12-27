// The Canvas seen flat inside the Scene view, in 2D and in 3D projects: its frame at a chosen screen size, with zoom
// (wheel), pan (middle or right button, Hand tool), F to frame, and pictures dropped onto its elements. It opens when an
// object of the interface is selected or created and leaves when an object of the scene is. Editor display only: the
// scene keeps its GameObjects, and nothing here is saved in the project.
import {urlFor,getAsset} from '../assets/catalog.js';
import {rawImageUrl} from '../core/ui-layout-components.js';
import {initializeEditorChildHierarchy3d} from '../core/scene-graph-v2.js';
import {uiRectPlacing} from '../core/ui-rect-edit.js';
import {defaultUiRect,defaultUiElement,visibleUiCanvases} from '../core/ui-canvas-layout.js';

export const CANVAS_SIZES=Object.freeze([['reference','Taille du Canvas'],['1920x1080','Full HD · 1920 × 1080'],['1366x768','Portable · 1366 × 768'],['2560x1080','Ultra-large · 2560 × 1080'],['1024x768','4:3 · 1024 × 768'],['1080x1920','Téléphone · 1080 × 1920'],['view','Taille de la vue Jeu']]);
const PREF='warlike.canvasView.v1',ASSET='application/x-warlike-asset';
const el=(tag,className='',text='')=>{const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n};
/** @type {any} */let current=null;
/** Size at which the interface is laid out while its flat view is open, for the Inspector. */
export const canvasEditSize=()=>current?.open?current.size():null;
export const canvasViewOpen=()=>!!current?.open;
/** F: frames the selected element, or the whole Canvas. False when the flat view is closed. */
export const frameCanvasView=()=>{if(!current?.open)return false;current.frameSelection();return true};

/** Writes in an element of the open flat view. @param {number} id */
export const writeInCanvasView=id=>current?.open?current.write(id):false;
/** Draws an element after (in front of) or before (behind) the others of its parent. @param {any[]} entities @param {any} o @param {boolean} front */
export function stackUi(entities,o,front){
 const around=entities.filter(e=>e!==o&&e.parentId===o.parentId&&e.uiRect&&!e.uiCanvas);if(!around.length)return false;const from=entities.indexOf(o),edge=entities.indexOf(front?around.at(-1):around[0]);if(front?from>edge:from<edge)return false;
 entities.splice(from,1);entities.splice(entities.indexOf(front?around.at(-1):around[0])+(front?1:0),0,o);return true;
}
/** The Canvas an object belongs to (itself included). @param {any} o @param {Map<number,any>} byId */
export function canvasOf(o,byId){for(let e=o,i=0;e&&i<64;e=e.parentId!=null?byId.get(e.parentId):null,i++)if(e.uiCanvas)return e;return null}
/** Is this object laid out by a RectTransform (its scene position means nothing)? @param {any} o */
export const isUiObject=o=>!!o&&(!!o.uiCanvas?o.uiCanvas.renderMode!=='world':!!o.uiRect);

/**
 * @param {HTMLElement} host the viewport
 * @param {{entities:()=>any[],selected:()=>number[],select:(ids:number[])=>void,changed:(label?:string)=>void,editing:()=>boolean,tool:()=>string,mode:()=>string,nextId:()=>number,refresh?:()=>void,say?:(text:string)=>void}} api
 */
export function createCanvasView(host,api){
 const layer=el('div','warlike-canvas-view'),frame=el('div','warlike-canvas-frame'),label=el('span','warlike-canvas-label'),bar=el('div','warlike-canvas-bar'),openButton=el('button','warlike-canvas-open','▭ Canvas 2D');
 frame.append(label);layer.append(frame);layer.hidden=true;host.append(layer,bar,openButton);openButton.type='button';openButton.title='Ouvrir l’interface à plat dans la vue Scène';
 let size='reference',through=false,open=false,shown=false,x=0,y=0,zoom=.5,fitted=true,world=/** @type {number|null} */(null),seen='',box='',pan=/** @type {any} */(null);
 try{const saved=JSON.parse(localStorage.getItem(PREF)||'{}');if(CANVAS_SIZES.some(([id])=>id===saved.size))size=saved.size;through=saved.through===true}catch{}
 const keep=()=>{try{localStorage.setItem(PREF,JSON.stringify({size,through}))}catch{}};
 // ---- toolbar
 const sizes=el('select');sizes.setAttribute('aria-label','Taille d’écran du Canvas');for(const [id,text] of CANVAS_SIZES){const o=el('option','',text);o.value=id;sizes.append(o)}sizes.value=size;sizes.onchange=()=>{size=sizes.value;fitted=true;keep();api.refresh?.()};
 const button=(text,title,run)=>{const b=el('button','',text);b.type='button';b.title=title;b.onclick=run;bar.append(b);return b};
 const back=button('⬡ Vue 3D','Revenir à la scène',()=>close());bar.append(sizes);
 const percent=button('100 %','Taille réelle (1 pixel du Canvas = 1 pixel de l’écran)',()=>{zoomTo(1,host.clientWidth/2,host.clientHeight/2)});button('⌖ Cadrer','Cadrer la sélection, ou tout le Canvas (F)',()=>frameSelection());
 const see=button('👁 Scène','Voir la scène derrière le Canvas',()=>{through=!through;keep()});
 // ---- which canvas, at which size
 const map=()=>new Map(api.entities().map(e=>[e.id,e]));
 const visibleCanvases=()=>visibleUiCanvases(api.entities(),{editor:true});
 const screens=()=>visibleCanvases().filter(e=>e.uiCanvas.renderMode!=='world');
 const canvasSize=()=>{
  if(world!=null){const c=api.entities().find(e=>e.id===world),sd=c?.uiRect?.sizeDelta;return sd?.[0]>0&&sd?.[1]>0?[sd[0],sd[1]]:[...(c?.uiCanvas?.referenceResolution||[800,600])]}
  if(size==='view')return [Math.max(64,host.clientWidth),Math.max(64,host.clientHeight)];if(/^\d+x\d+$/.test(size))return size.split('x').map(Number);
  const byId=map(),chosen=canvasOf(byId.get(api.selected().at(-1)),byId),visible=screens(),c=chosen&&visible.includes(chosen)?chosen:visible[0],r=c?.uiCanvas?.referenceResolution;return Array.isArray(r)&&r[0]>=64&&r[1]>=64?[r[0],r[1]]:[1920,1080];
 };
 /** The scene as the flat view lays it out: Camera canvases like Overlay ones, World Space canvases left in the scene, or alone. */
 const entities=()=>{const list=api.entities();if(world!=null)return list.map(e=>e.uiCanvas?{...e,uiCanvas:{...e.uiCanvas,renderMode:'overlay',scaleMode:'constantPixelSize',scaleText:false,enabled:e.id===world}}:e);
  return list.some(e=>e.uiCanvas&&e.uiCanvas.renderMode!=='overlay')?list.map(e=>e.uiCanvas?.renderMode==='camera'?{...e,uiCanvas:{...e.uiCanvas,renderMode:'overlay'}}:e.uiCanvas?.renderMode==='world'?{...e,uiCanvas:{...e.uiCanvas,enabled:false}}:e):list};
 function fit(area=null,most=1.5){const w=host.clientWidth,h=host.clientHeight,[W,H]=canvasSize(),a=area||{x:0,y:0,width:W,height:H};zoom=Math.max(.05,Math.min(most,Math.min((w-60)/Math.max(1,a.width),(h-96)/Math.max(1,a.height))));x=w/2-(a.x+a.width/2)*zoom;y=(h+34)/2-(a.y+a.height/2)*zoom;fitted=!area}
 function zoomTo(next,cx,cy){next=Math.max(.05,Math.min(8,next));x=cx-(cx-x)*next/zoom;y=cy-(cy-y)*next/zoom;zoom=next;fitted=false}
 function frameSelection(){const ids=api.selected(),items=(view.items?.()||[]).filter(i=>ids.includes(i.id)&&i.local);if(!items.length){fit();return}const k=items[0].scale||1,l=Math.min(...items.map(i=>i.local.x)),t=Math.min(...items.map(i=>i.local.y)),r=Math.max(...items.map(i=>i.local.x+i.local.width)),b=Math.max(...items.map(i=>i.local.y+i.local.height));fit({x:l*k,y:t*k,width:(r-l)*k,height:(b-t)*k},2)}
 const show=()=>{if(!open){open=true;fitted=true}if(api.editing())shown=true},close=()=>{open=shown=false;world=null};
 openButton.onclick=()=>{const byId=map(),c=canvasOf(byId.get(api.selected().at(-1)),byId);const visible=visibleCanvases();world=c?.uiCanvas.renderMode==='world'&&visible.includes(c)?c.id:visible.some(e=>e.uiCanvas.renderMode!=='world')?null:visible[0]?.id??null;show();api.refresh?.()};
 /** Follows the selection: an interface object opens the flat view, an object of the scene closes it. */
 function follow(visible){
  const ids=api.selected(),byId=map(),last=byId.get(ids.at(-1)),c=canvasOf(last,byId),key=ids.join()+(c?.uiCanvas.renderMode==='world'?':world':'');if(key===seen)return;seen=key;/* Nothing selected — an element was just deleted, or a click beside it: the interface stays open. */if(!last||last.eventSystem)return;
  if(last&&c&&visible.includes(c)&&(last.uiRect||last.uiCanvas)){if(c.uiCanvas.renderMode!=='world'){if(world!=null){world=null;fitted=true}show()}else if(world!==c.id)close()}else close();
 }
 function update(){
  const editing=api.editing(),visible=editing?visibleCanvases():[],any=visible.length>0;
  // Play and the Game tab only hide it: Stop finds the Canvas as it was left.
  if(editing&&!any){close();seen=''}else if(any)follow(visible);
  if(any&&open&&world==null&&!visible.some(e=>e.uiCanvas.renderMode!=='world'))close();if(any&&open&&world!=null&&!visible.some(e=>e.id===world))close();
  shown=open&&any;layer.hidden=bar.hidden=!shown;openButton.hidden=!any||open;document.body.classList.toggle('warlike-canvas-view-open',shown);if(!shown)return;
  const now=host.clientWidth+'x'+host.clientHeight+'|'+canvasSize().join();if(now!==box){box=now;if(fitted)fit()}else if(fitted&&!pan)fit();
  const [W,H]=canvasSize(),name=(world!=null?api.entities().find(e=>e.id===world)?.name+' · World Space':'Canvas')+' · '+Math.round(W)+' × '+Math.round(H);
  layer.classList.toggle('through',through);see.classList.toggle('active',through);back.textContent=api.mode()==='3d'?'⬡ Vue 3D':'◫ Vue 2D';sizes.hidden=world!=null;percent.textContent=Math.round(zoom*100)+' %';if(label.textContent!==name)label.textContent=name;
  Object.assign(frame.style,{left:x+'px',top:y+'px',width:W*zoom+'px',height:H*zoom+'px'});
 }
 // ---- pointer: pan and zoom, before anything of the scene hears about it
 const local=e=>{const b=host.getBoundingClientRect();return {x:(e.clientX-b.left)*host.clientWidth/b.width,y:(e.clientY-b.top)*host.clientHeight/b.height}},ours=e=>shown&&!e.target.closest?.('.warlike-text-edit,.warlike-text-bar')&&!bar.contains(e.target)&&e.target!==openButton;
 host.addEventListener('pointerdown',e=>{if(!ours(e)||!(e.button===1||e.button===2||e.button===0&&api.tool()==='hand'))return;e.preventDefault();e.stopImmediatePropagation();pan={id:e.pointerId,...local(e),ox:x,oy:y,moved:false};layer.setPointerCapture?.(e.pointerId);layer.classList.add('panning')},true);
 addEventListener('pointermove',e=>{if(!pan||e.pointerId!==pan.id)return;const p=local(e);if(Math.hypot(p.x-pan.x,p.y-pan.y)>3)pan.moved=true;if(pan.moved){x=pan.ox+p.x-pan.x;y=pan.oy+p.y-pan.y;fitted=false}},true);
 for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{if(pan&&e.pointerId===pan.id){layer.classList.remove('panning');const moved=pan.moved;pan=moved?{done:true}:null;if(moved)setTimeout(()=>{pan=null},0)}},true);
 host.addEventListener('contextmenu',e=>{if(pan?.done||pan?.moved){e.preventDefault();e.stopImmediatePropagation()}},true);
 host.addEventListener('wheel',e=>{if(!ours(e))return;e.preventDefault();e.stopImmediatePropagation();const p=local(e);zoomTo(zoom*Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*.0022),p.x,p.y)},{capture:true,passive:false});
 // An empty place of the frame selects the Canvas; the scene behind is never touched.
 layer.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.button!==0)return;const p=local(e),[W,H]=canvasSize(),inside=p.x>=x&&p.y>=y&&p.x<=x+W*zoom&&p.y<=y+H*zoom;const c=world!=null?api.entities().find(o=>o.id===world):screens()[0];api.select(inside&&c?[c.id]:[])});
 for(const type of ['pointermove','pointerup','click','dblclick'])layer.addEventListener(type,e=>e.stopPropagation());
 // Right click: the element under the pointer first, so the menu speaks about it.
 host.addEventListener('contextmenu',e=>{if(!ours(e)||pan?.moved)return;const i=under(local(e));if(i&&!api.selected().includes(i.id))api.select([i.id])},true);
 // Double click: write in place. Enter or a click elsewhere keeps the text, Escape gives the old one back.
 host.addEventListener('dblclick',e=>{if(!ours(e)||e.button!==0)return;const i=under(local(e)),field=textOf(i);if(!field)return;e.preventDefault();e.stopImmediatePropagation();write(i,field)},true);
 const textOf=i=>{const el0=i?.entity?.uiElement;return el0&&['text','button'].includes(el0.kind)?[el0,'text']:i?.entity?.uiToggle?[i.entity.uiToggle,'label']:i?.entity?.uiInputField?[i.entity.uiInputField,'placeholder']:null};
 function write(i,[owner,key]){
  host.querySelector('.warlike-text-edit')?.remove();const a=i.map(i.local.x,i.local.y),b=i.map(i.local.x+i.local.width,i.local.y+i.local.height),box=/** @type {HTMLTextAreaElement} */(el('textarea','warlike-text-edit')),source=host.querySelector('[data-game-ui-id="'+i.id+'"]'),size=source?parseFloat(getComputedStyle(source).fontSize)*zoom:14,height=Math.max(26,b.y-a.y),list=api.entities();
  Object.assign(box.style,{left:a.x-2+'px',top:a.y-2+'px',width:Math.max(90,b.x-a.x)+4+'px',height:height+4+'px',font:'600 '+Math.max(11,size)+'px system-ui,sans-serif',textAlign:'center',paddingTop:Math.max(0,(height-Math.max(11,size)*1.25)/2)+'px'});box.value=String(owner[key]||'');box.setAttribute('aria-label','Écrire dans '+i.entity.name);host.append(box);box.focus();box.select();
  let closed=false;const end=keepIt=>{if(closed)return;closed=true;const value=box.value.slice(0,256);box.remove();if(keepIt&&api.editing()&&api.entities()===list&&value!==String(owner[key]||'')){owner[key]=value;api.changed('Écrire dans '+i.entity.name)}};
  box.onblur=()=>end(true);box.onkeydown=k=>{k.stopPropagation();if(k.key==='Escape')end(false);else if(k.key==='Enter'&&!k.shiftKey){k.preventDefault();end(true)}};for(const type of ['pointerdown','dblclick','wheel'])box.addEventListener(type,k=>k.stopPropagation());
 }
 // Arrow keys: one pixel of the Canvas, ten with Shift.
 document.addEventListener('keydown',e=>{
  const d=/** @type {Record<string,number[]>} */({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]})[e.key];if(!d||!shown||e.ctrlKey||e.metaKey||e.altKey||document.activeElement?.closest?.('input,textarea,select,[contenteditable],[role=menu],[role=tree],#objects'))return;
  const ids=api.selected(),list=(view.items?.()||[]).filter(i=>ids.includes(i.id)&&i.entity?.uiRect&&!i.driven);if(!list.length)return;e.preventDefault();e.stopImmediatePropagation();const k=e.shiftKey?10:1;
  for(const i of list)i.entity.uiRect={...i.entity.uiRect,anchoredPosition:[i.entity.uiRect.anchoredPosition[0]+d[0]*k,i.entity.uiRect.anchoredPosition[1]+d[1]*k]};api.changed('Déplacer l’interface')},true);
 // ---- pictures dropped from the Library or from the computer
 const types=e=>Array.from(e.dataTransfer?.types||[]),takes=e=>api.editing()&&(types(e).includes(ASSET)||types(e).includes('Files'));
 const under=p=>[...(view.items?.()||[])].reverse().find(i=>!i.empty&&view.hit?.(i,p))||null;
 host.addEventListener('dragover',e=>{if(!takes(e)||!shown)return;e.preventDefault();e.stopImmediatePropagation();e.dataTransfer.dropEffect='copy';view.hover=under(local(e))?.id??null},true);
 host.addEventListener('dragleave',()=>{view.hover=null},true);
 host.addEventListener('drop',async e=>{
  view.hover=null;if(!takes(e)||!shown)return;e.preventDefault();e.stopImmediatePropagation();const p=local(e),id=e.dataTransfer.getData(ASSET),file=e.dataTransfer.files?.[0]||null,list=api.entities();
  try{
   const picture=id?libraryPicture(id):await filePicture(file);if(api.entities()!==list||!api.editing())return;
   const target=under(p);if(target&&applyPicture(target.entity,picture)){api.select([target.id]);api.changed('Image sur '+target.entity.name);return}
   // Nothing that shows a picture there: a new Image, under what was aimed at or under the Canvas.
   const byId=map(),holder=target?.entity||(world!=null?byId.get(world):screens()[0]);if(!holder)return;const made=imageObject(api.nextId(),picture,holder.id),k=target?.scale||items0()?.scale||1,at={x:(p.x-x)/zoom/k,y:(p.y-y)/zoom/k},parent=target?.local||{x:0,y:0,width:canvasSize()[0]/k,height:canvasSize()[1]/k},[w,h]=made.uiRect.sizeDelta;
   made.uiRect=uiRectPlacing(made.uiRect,parent,{x:at.x-w/2,y:at.y-h/2,width:w,height:h});if(api.mode()==='3d')initializeEditorChildHierarchy3d(list,made);list.push(made);api.select([made.id]);api.changed('Déposer '+made.name);
  }catch(error){api.say?.(String(/** @type {any} */(error)?.message||error))}
 },true);
 const items0=()=>view.items?.()?.[0]||null;
 const view=current={layer,update,size:canvasSize,frameSelection,close,show,pick:api.select,write:id=>{const i=(view.items?.()||[]).find(i=>i.id===id),field=textOf(i);if(!field)return false;setTimeout(()=>write(i,field),0);return true},get open(){return shown},get frame(){return shown?{x,y,zoom}:null},entities,hover:/** @type {number|null} */(null),items:/** @type {null|(()=>any[])} */(null),hit:/** @type {null|((i:any,p:any)=>boolean)} */(null)};
 return view;
}

/** @typedef {{sprite?:string,texture?:string,name:string,width?:number,height?:number}} Picture */
/** @param {string} id @returns {Picture} */
export function libraryPicture(id){const asset=getAsset(id);if(!asset)throw Error('Ce modèle 3D ne peut pas servir d’image. Choisis un sprite, ou dépose un fichier PNG, JPG ou WebP.');return {sprite:id,name:asset.name||'Image'}}
/** A picture of the computer, embedded in the project: reduced until it fits. @param {File|null} file @returns {Promise<Picture>} */
export async function filePicture(file){
 if(!file||!/^image\/(png|jpeg|webp|gif)$/.test(file.type))throw Error('Dépose une image PNG, JPG ou WebP.');if(file.size>30*1024*1024)throw Error('Image trop lourde (30 Mo au plus).');
 const bitmap=await createImageBitmap(file),name=file.name.replace(/\.[^.]+$/,'').slice(0,60)||'Image';
 for(const side of [1024,768,512,384,256,128])for(const quality of [.92,.75]){const k=Math.min(1,side/Math.max(bitmap.width,bitmap.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*k));c.height=Math.max(1,Math.round(bitmap.height*k));c.getContext('2d')?.drawImage(bitmap,0,0,c.width,c.height);const texture=c.toDataURL('image/webp',quality);if(rawImageUrl(texture))return {texture,name,width:bitmap.width,height:bitmap.height}}
 throw Error('Image impossible à réduire suffisamment.');
}
/** Puts a picture on an element that can show one. @param {any} o @param {Picture} p */
export function applyPicture(o,p){
 const e=o?.uiElement,kind=e?.kind;if(!e)return false;
 if(p.sprite){if(['image','button','minimap'].includes(kind)){e.sprite=p.sprite;if(kind==='button'&&!e.transition)e.color='#ffffff';return true}if(kind==='panel'&&!o.uiCanvas){e.sprite=p.sprite;e.imageType='sliced';return true}if(kind==='rawImage'){const url=urlFor(p.sprite);if(rawImageUrl(url)){e.texture=url;return true}e.kind='image';e.sprite=p.sprite;return true}return false}
 if(['image','rawImage'].includes(kind)){e.kind='rawImage';e.texture=p.texture;return true}return false;
}
/** @param {number} id @param {Picture} p @param {number} parentId */
export function imageObject(id,p,parentId){const k=p.width&&p.height?Math.min(1,320/Math.max(p.width,p.height)):0;return {id,name:p.name,type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,parentId,uiRect:{...defaultUiRect(),sizeDelta:k?[Math.round(/** @type {number} */(p.width)*k),Math.round(/** @type {number} */(p.height)*k)]:[128,128]},uiElement:{...defaultUiElement(),kind:p.sprite?'image':'rawImage',color:'#ffffff',...(p.sprite?{sprite:p.sprite,preserveAspect:true}:{texture:p.texture})}}}
