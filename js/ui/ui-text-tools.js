// Shaping the text of the interface: the bar above the selected Text or Button (font, size, bold, italic, underline,
// alignment, colours) and the WarTextMesh card of the Inspector (gradient, outline, shadow, glow, spacing, auto size).
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {defaultUiTextPro,uiTextProOf,uiTextProFonts,uiTextFlags,uiFontStyleOf} from '../core/ui-text-pro.js';
import {defaultUiElement} from '../core/ui-canvas-layout.js';
import {normalizeTextProMaterial} from '../core/text-pro-component.js';

const el=(tag,text='',attrs={})=>{const n=/** @type {any} */(document.createElement(tag));if(text)n.textContent=text;for(const [k,v] of Object.entries(attrs))k in n?n[k]=v:n.setAttribute(k,v);return n};
const shapes=o=>['text','button'].includes(o?.uiElement?.kind),hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
const pro=o=>o.uiTextPro=uiTextProOf(o)?o.uiTextPro:{...defaultUiTextPro(),...(o.uiTextPro||{}),enabled:true};
const selectedTexts=()=>state.entities.filter(o=>state.selected.includes(o.id)&&shapes(o));
const setBackground=(o,value)=>{if(o.uiElement.kind==='text')o.uiElement.backColor=value;else o.uiElement.color=value};
const ALIGN={left:'Left',center:'Center',right:'Right'};

/** The bar. `where()` gives the selected element's box in the viewport (pixels), or null to hide it. @param {HTMLElement} host @param {{where:()=>{x:number,y:number,width:number,height:number}|null}} api */
export function createTextBar(host,{where}){
 const bar=el('div');bar.className='warlike-text-bar';bar.hidden=true;bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Mise en forme du texte');host.append(bar);
 for(const type of ['pointerdown','dblclick','wheel','contextmenu'])bar.addEventListener(type,e=>e.stopPropagation());
 const each=(label,change)=>{const list=selectedTexts();if(!list.length||state.playing)return;for(const o of list)change(o);record('Texte · '+label);notify();shown='';update()};
 const button=(text,title,run,style='')=>{const b=el('button',text,{type:'button',title});b.setAttribute('aria-label',title);b.style.cssText=style;b.onclick=run;bar.append(b);return b};
 const font=el('select','',{title:'Police'});font.setAttribute('aria-label','Police');for(const [id,name] of uiTextProFonts)font.append(el('option',name,{value:id}));font.onchange=()=>each('police',o=>{pro(o).font=font.value;delete o.uiElement.fontAssetId});bar.append(font);
 const step=d=>each('taille',o=>{o.uiElement.fontSize=Math.max(1,Math.min(300,Math.round((Number(o.uiElement.fontSize)||15)+d)))});
 button('−','Texte plus petit',()=>step(-2));const size=el('input','',{type:'number',min:'1',max:'300',title:'Taille'});size.setAttribute('aria-label','Taille du texte');size.onchange=()=>{const v=Number(size.value);if(v>=1&&v<=300)each('taille',o=>{o.uiElement.fontSize=v})};bar.append(size);button('+','Texte plus grand',()=>step(2));
 const flag=key=>()=>{const now=uiTextFlags(selectedTexts().at(-1)?.uiElement),next=!now[key];each(key==='bold'?'gras':'italique',o=>{const f={...uiTextFlags(o.uiElement),[key]:next};o.uiElement.fontStyle=uiFontStyleOf(f.bold,f.italic)})},extra=(key,label)=>()=>{const next=!uiTextProOf(selectedTexts().at(-1))?.[key];each(label,o=>{pro(o)[key]=next})};
 const bold=button('G','Gras',flag('bold'),'font-weight:800'),italic=button('I','Italique',flag('italic'),'font-style:italic;font-family:Georgia,serif'),under=button('S','Souligné',extra('underline','souligné'),'text-decoration:underline'),strike=button('ab','Barré',extra('strike','barré'),'text-decoration:line-through');
 const align=Object.fromEntries([['left','⯇','Aligner à gauche'],['center','≡','Centrer'],['right','⯈','Aligner à droite']].map(([k,t,title])=>[k,button(t,title,()=>each('alignement',o=>{const v=/^(upper|lower)/.exec(o.uiElement.alignment||'')?.[0]||'middle';o.uiElement.alignment=v+ALIGN[k]}))]));
 const colour=(text,title,run)=>{const l=el('label','',{title}),i=el('input','',{type:'color'});i.setAttribute('aria-label',title);i.onchange=()=>run(i.value);l.append(el('span',text),i);bar.append(l);return i};
 const ink=colour('A','Couleur du texte',v=>each('couleur',o=>{o.uiElement.textColor=v})),back=colour('▩','Couleur du fond',v=>each('fond',o=>setBackground(o,v)));const clear=button('⌫','Sans fond',()=>each('sans fond',o=>{if(o.uiElement.kind==='text')delete o.uiElement.backColor}));
 let shown='';
 function update(){
  const list=selectedTexts(),o=list.at(-1),box=o&&!state.playing?where():null;if(!box||host.querySelector('.warlike-text-edit')){bar.hidden=true;return}bar.hidden=false;
  const e=o.uiElement,p=uiTextProOf(o),key=JSON.stringify([o.id,e,p]);
  if(key!==shown&&!bar.contains(document.activeElement)||key!==shown&&document.activeElement?.tagName==='BUTTON'){shown=key;const f=uiTextFlags(e),a=String(e.alignment||'middleCenter');font.value=p?.font||'default';size.value=String(Number(e.fontSize)||15);
   for(const [b,on] of [[bold,f.bold],[italic,f.italic],[under,p?.underline],[strike,p?.strike],...Object.entries(ALIGN).map(([k,v])=>[align[k],a.endsWith(v)])]){b.classList.toggle('active',!!on);b.setAttribute('aria-pressed',String(!!on));/* the editor's theme restyles every button: an inline priority wins */if(on)b.style.setProperty('background','#2f74b0','important');else b.style.removeProperty('background')}
   ink.value=hex(e.textColor,'#ffffff');back.value=hex(e.kind==='text'?e.backColor:e.color,'#283e50');clear.hidden=e.kind!=='text'||!e.backColor}
  const w=bar.offsetWidth,h=bar.offsetHeight,above=box.y-46-h,y=above>=46?above:Math.min(host.clientHeight-h-6,box.y+box.height+14);bar.style.left=Math.max(6,Math.min(host.clientWidth-w-6,box.x+box.width/2-w/2))+'px';bar.style.top=y+'px';
 }
 return {bar,update};
}

/** Inspector card of the effects. @param {HTMLElement} root @param {any} o */
export function renderWarTextMeshInspector(root,o){
 if(!o.uiTextPro&&(!shapes(o)||o.uiCanvas))return;const card=el('details');card.className='inspector-component';card.dataset.componentTitle='WarTextMesh';card.dataset.componentKey='uiTextPro';card.open=!!uiTextProOf(o);card.append(el('summary','WarTextMesh · effets du texte'));const body=el('div');body.className='component-content';card.append(body);root.append(card);
 if(!shapes(o)){
  // Added to something that is not a text: said plainly, with the way out.
  card.open=true;const note=el('p','WarTextMesh habille un Text ou un Button de l’interface. Cet objet n’en est pas un : ses réglages sont gardés, mais rien ne s’affiche.');note.className='inspector-note';body.append(note);
  if(o.uiRect&&!o.uiCanvas){const b=el('button','En faire un Text',{type:'button',disabled:state.playing});b.onclick=()=>{o.uiElement={...defaultUiElement(),...o.uiElement,kind:'text',text:o.uiElement?.text||'New Text',fontSize:36};record('WarTextMesh · en faire un texte');notify()};body.append(b)}return}
 const on=uiTextProOf(o),off=state.playing,save=(label,change)=>{change(pro(o));record('WarTextMesh · '+label);notify()};
 const row=(label,input,box=body)=>{const r=el('label'),s=el('span',label);r.className='property-row';input.disabled=off;input.setAttribute('aria-label','WarTextMesh · '+label);r.append(s,input);box.append(r);return input};
 const check=(label,value,change,box=body)=>{const i=el('input','',{type:'checkbox',checked:!!value}),r=el('label');r.className='logic-flag';i.disabled=off;i.setAttribute('aria-label','WarTextMesh · '+label);i.onchange=()=>save(label,p=>change(p,i.checked));r.append(i,document.createTextNode(label));box.append(r)};
 if(!on){const b=el('button','✨ Activer WarTextMesh',{type:'button',disabled:off,title:'Contour, dégradé, ombre, lueur, texte riche'});b.onclick=()=>save('activer',()=>{});body.append(b);return}
 const d=defaultUiTextPro(),c={...d,...on,gradient:{...d.gradient,...on.gradient}},m=normalizeTextProMaterial(on.material);
 const number=(label,value,min,max,step,change,box=body)=>{const i=row(label,el('input','',{type:'number',min:String(min),max:String(max),step:String(step),value:String(value)}),box);i.onchange=()=>{const v=Number(i.value);if(!i.value.trim()||!Number.isFinite(v)||v<min||v>max){i.setCustomValidity('Entre '+min+' et '+max+'.');i.reportValidity();return}save(label,p=>change(p,v))};i.oninput=()=>i.setCustomValidity('')};
 const colour=(label,value,change,box=body)=>{const i=row(label,el('input','',{type:'color',value}),box);i.onchange=()=>save(label,p=>change(p,i.value))},select=(label,value,list,change)=>{const i=row(label,el('select'));for(const [v,t] of list)i.append(el('option',t,{value:v}));i.value=value;i.onchange=()=>save(label,p=>change(p,i.value))};
 const group=(title,open)=>{const g=el('details');g.open=open;g.className='warlike-rect-more';g.append(el('summary',title));body.append(g);return g},material=(p,part,change)=>{const n=normalizeTextProMaterial(p.material);Object.assign(n[part],change);p.material=n};
 select('Police',c.font,uiTextProFonts,(p,v)=>{p.font=v;delete o.uiElement.fontAssetId});
 select('Majuscules',c.textCase,[['none','Comme écrit'],['upper','MAJUSCULES'],['lower','minuscules'],['small','Petites capitales']],(p,v)=>{p.textCase=v});
 check('Taille automatique',c.autoSize,(p,v)=>{p.autoSize=v});if(c.autoSize){number('Taille minimale',c.minSize,1,300,1,(p,v)=>{p.minSize=v});number('Taille maximale',c.maxSize,1,300,1,(p,v)=>{p.maxSize=v})}
 const g=group('Dégradé',c.gradient.enabled);check('Dégradé',c.gradient.enabled,(p,v)=>{p.gradient={...c.gradient,enabled:v}},g);colour('Couleur du haut',hex(c.gradient.top,'#ffffff'),(p,v)=>{p.gradient={...c.gradient,enabled:true,top:v}},g);colour('Couleur du bas',hex(c.gradient.bottom,'#8fa6b8'),(p,v)=>{p.gradient={...c.gradient,enabled:true,bottom:v}},g);
 const outline=group('Contour',m.outline.enabled);check('Contour',m.outline.enabled,(p,v)=>material(p,'outline',{enabled:v}),outline);colour('Couleur du contour',m.outline.color,(p,v)=>material(p,'outline',{enabled:true,color:v}),outline);number('Épaisseur (0 à 1)',m.outline.width,0,1,.05,(p,v)=>material(p,'outline',{enabled:true,width:v}),outline);
 const shadow=group('Ombre',m.underlay.enabled);check('Ombre',m.underlay.enabled,(p,v)=>material(p,'underlay',{enabled:v}),shadow);colour('Couleur de l’ombre',m.underlay.color,(p,v)=>material(p,'underlay',{enabled:true,color:v}),shadow);number('Décalage horizontal',m.underlay.offsetX,-1,1,.01,(p,v)=>material(p,'underlay',{enabled:true,offsetX:v}),shadow);number('Décalage vertical',m.underlay.offsetY,-1,1,.01,(p,v)=>material(p,'underlay',{enabled:true,offsetY:v}),shadow);number('Flou (0 à 1)',m.underlay.softness,0,1,.05,(p,v)=>material(p,'underlay',{enabled:true,softness:v}),shadow);
 const glow=group('Lueur',m.glow.enabled);check('Lueur',m.glow.enabled,(p,v)=>material(p,'glow',{enabled:v}),glow);colour('Couleur de la lueur',m.glow.color,(p,v)=>material(p,'glow',{enabled:true,color:v}),glow);number('Étendue (0 à 1)',m.glow.outer,0,1,.05,(p,v)=>material(p,'glow',{enabled:true,outer:v}),glow);
 const space=group('Espacement',!!(c.characterSpacing||c.lineSpacing||c.wordSpacing));number('Entre les lettres',c.characterSpacing,-100,500,1,(p,v)=>{p.characterSpacing=v},space);number('Entre les mots',c.wordSpacing,-100,500,1,(p,v)=>{p.wordSpacing=v},space);number('Entre les lignes',c.lineSpacing,-100,500,1,(p,v)=>{p.lineSpacing=v},space);
 check('Texte riche',c.richText,(p,v)=>{p.richText=v});const help=el('p','Dans le texte : <b>gras</b>, <i>italique</i>, <u>souligné</u>, <color=#ffcc00>couleur</color>, <size=150%>taille</size>.');help.className='inspector-note';body.append(help);
 const plain=el('button','Revenir au texte simple',{type:'button',disabled:off});plain.onclick=()=>{o.uiTextPro={...o.uiTextPro,enabled:false};record('WarTextMesh · désactiver');notify()};body.append(plain);
}
