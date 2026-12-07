// WarLike Studio unified theme engine. Single owner of preset and manual palette state.
// Hub styling and per-project scene assets are intentionally independent.
const KEY='warlike.editor.theme.v2';
const COLOR=/^#[0-9a-f]{6}$/i;
const P=(name,accent,surface,menu,toolbar,panel,header,button,border,muted,scene,footer,text)=>({
 name,accent,surface,menu,toolbar,panel,header,button,border,muted,scene,footer,text,font:'default',fontSize:12,fontWeight:'500'
});
export const editorThemePresets={
 // Unity 6 dark: near-black app frame, graphite panels, dark separators, blue accent for selection and focus.
 graphite:P('Unity 6 · Sombre','#4a8ad8','#191919','#1e1e1e','#262626','#2c2c2c','#232323','#3b3b3b','#151515','#a3a3a3','#303030','#1e1e1e','#d6d6d6'),
 scifi:P('Science-fiction','#50dce9','#0c1720','#09121b','#12232f','#152936','#1c3a4b','#244554','#316375','#a8c6cf','#071119','#09121b','#e2f7fa'),
 fantasy:P('Fantastique','#d3b579','#201b18','#211a18','#302923','#383027','#463a2c','#50412f','#786448','#c6b899','#17140f','#211a18','#f1e6cd'),
 nature:P('Nature','#8aba82','#18221d','#15201a','#223129','#2a3a2f','#354b3b','#3c5541','#56755b','#b2c5ae','#101c14','#15201a','#e4eee0'),
 obsidian:P('WarLike Obsidian','#48cba9','#101316','#101316','#1c2228','#1c2228','#303a43','#303a43','#45535b','#9fadaf','#0c1115','#101316','#f1f5f9'),
 midnight:P('Midnight Blue','#4ca9d9','#101827','#101827','#192638','#192638','#283e57','#283e57','#3f5973','#a4c3d5','#0b1421','#101827','#e2f0ff'),
 violet:P('Cyber Violet','#a784f7','#171322','#171322','#261f37','#261f37','#37304d','#37304d','#574969','#baabd9','#100e1b','#171322','#f0e8ff'),
 light:P('Unity 6 · Clair','#2f6fbe','#b9b9b9','#cbcbcb','#c4c4c4','#d6d6d6','#c2c2c2','#e6e6e6','#9a9a9a','#4a4a4a','#c8c8c8','#c4c4c4','#111111'),
 tactical:P('Military Tactical','#98b67a','#191d1b','#191d1b','#2a302b','#2a302b','#444c3c','#444c3c','#606f57','#abb9a5','#121714','#191d1b','#e1e7d8'),
 racing:P('Racing Carbon','#ff923b','#151719','#151719','#26292d','#26292d','#3d4248','#3d4248','#5b6269','#b6bcc3','#101215','#151719','#edeff2'),
 crimson:P('Crimson Developer','#d15d6a','#171719','#171719','#262528','#262528','#403137','#403137','#63525a','#c5afb5','#110f12','#171719','#f1e7e9')
};
export const defaultPalette={...editorThemePresets.graphite};
// Values of the two presets before the Unity 6 refresh (6 Dec 2026). A saved palette still equal to one
// of them was never customised: it moves to the refreshed preset once; edited palettes are kept as they are.
export const previousPresetColors=Object.freeze({
 graphite:['#c5c5a9','#292929','#222222','#303030','#383838','#303030','#484848','#242424','#b8b8b8','#242424','#292929','#dedede'],
 light:['#437db9','#f2f4f7','#e3e8ef','#edf1f5','#ffffff','#d8dfe7','#e9edf2','#b3beca','#536579','#e2e8ef','#e3e8ef','#253347']
});
const COLOR_KEYS=['accent','surface','menu','toolbar','panel','header','button','border','muted','scene','footer','text'];
export function upgradeSavedPalette(theme,palette){
 const previous=previousPresetColors[theme];
 if(!previous||!palette)return palette;
 return COLOR_KEYS.every((key,i)=>String(palette[key]).toLowerCase()===previous[i])?{...palette,...Object.fromEntries(COLOR_KEYS.map(key=>[key,editorThemePresets[theme][key]]))}:palette;
}
export function isLightPalette(surface){
 if(typeof surface!=='string'||!COLOR.test(surface))return false;
 const components=[1,3,5].map(i=>parseInt(surface.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return components[0]*.2126+components[1]*.7152+components[2]*.0722>.4;
}

export function relativeLuminance(color){
 if(!COLOR.test(String(color)))return 0;
 const linear=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
}
export function contrastRatio(a,b){const x=relativeLuminance(a),y=relativeLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
export function readableText(requested,backgrounds){
 const surfaces=Array.isArray(backgrounds)?backgrounds:[backgrounds];
 const score=color=>Math.min(...surfaces.map(bg=>contrastRatio(color,bg)));
 if(COLOR.test(String(requested))&&score(requested)>=4.5)return requested;
 return ['#f1f5f9','#17202d','#ffffff','#000000'].sort((a,b)=>score(b)-score(a))[0];
}
export function mixColor(a,b,weight){
 const channel=i=>Math.round(parseInt(a.slice(i,i+2),16)*weight+parseInt(b.slice(i,i+2),16)*(1-weight)).toString(16).padStart(2,'0');
 return '#'+[1,3,5].map(channel).join('');
}
export function editorButtonStates(palette){
 const backgrounds={normal:palette.button,hover:mixColor(palette.accent,palette.button,.12),selected:mixColor(palette.accent,palette.panel,.19),pressed:mixColor(palette.accent,palette.button,.25),disabled:mixColor(palette.button,palette.panel,.5)};
 return Object.fromEntries(Object.entries(backgrounds).map(([key,bg])=>[key,{bg,fg:readableText(key==='disabled'?palette.muted:palette.text,bg)}]));
}
// One theme for the whole editor: the shared design-system tokens (--wl-*, used by the Hub, the
// Project browser, dialogs…) and the older --wl-theme-* aliases are derived from the editor palette,
// so no part of the interface keeps the WarLike olive defaults of warlike-palette-v2.css.
export function designTokens(palette){
 const light=isLightPalette(palette.panel),text=readableText(palette.text,palette.panel),muted=readableText(palette.muted,palette.panel);
 const accentText=contrastRatio('#ffffff',palette.accent)>=contrastRatio('#111111',palette.accent)?'#ffffff':'#111111';
 const input=light?mixColor('#ffffff',palette.panel,.7):mixColor(palette.surface,palette.panel,.55);
 const selected=mixColor(palette.accent,palette.panel,light?.28:.32);
 const tokens={
  bg:palette.surface,surface:palette.panel,'surface-raised':palette.button,'surface-alt':palette.button,
  'surface-hover':mixColor(palette.accent,palette.button,.14),sidebar:palette.header,input,
  fg:text,'fg-muted':muted,text,'text-muted':muted,border:palette.border,
  accent:palette.accent,'accent-contrast':accentText,primary:palette.accent,'primary-text':accentText,
  selected,focus:palette.accent,
  'theme-bg':palette.surface,'theme-panel':palette.panel,'theme-header':palette.header,'theme-button':palette.button,
  'theme-border':palette.border,'theme-fg':text,'theme-text':text,
  'control-bg':palette.button,'control-fg':readableText(palette.text,palette.button),
  'editor-selected-bg':selected,'editor-hover-bg':mixColor(palette.accent,palette.panel,.12)
 };
 return Object.fromEntries(Object.entries(tokens).map(([key,value])=>['--wl-'+key,value]));
}
export function paletteContrast(palette){
 const result={};
 for(const key of ['surface','menu','toolbar','panel','header','button','footer'])result[key]=readableText(palette.text,palette[key]);
 result.muted=readableText(palette.muted,palette.panel);
 result.selected=readableText(palette.text,[.15,.18,.22].map(weight=>mixColor(palette.accent,palette.panel,weight)));
 result.primary=readableText(palette.text,mixColor(palette.accent,'#d9ecff',.78));
 result.play=readableText(palette.text,mixColor(palette.accent,palette.panel,.25));
 return result;
}

const fields={
 menu:'editorMenuColor',toolbar:'editorToolbarColor',panel:'editorPanelColor',
 header:'editorHeaderColor',button:'editorButtonColor',border:'editorBorderColor',
 muted:'editorMutedColor',scene:'editorSceneColor',footer:'editorFooterColor',
 surface:'editorSurfaceColor',text:'editorTextColor',accent:'editorAccentColor',
 font:'editorFontChoice',fontSize:'editorFontSize',fontWeight:'editorFontWeight'
};
export function sanitizePalette(value,fallback=defaultPalette){
 const source=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 const result={...fallback};
 for(const key of Object.keys(fields)){
  const v=source[key];
  if(key==='fontSize')result[key]=Number.isFinite(Number(v))&&v!==undefined&&v!==null?Math.max(10,Math.min(18,Math.round(Number(v)))):fallback[key];
  else if(key==='fontWeight')result[key]=['400','500','600','700'].includes(String(v))?String(v):fallback[key];
  else if(key==='font')result[key]=['default','compact','mono'].includes(v)?v:fallback[key];
  else if(typeof v==='string'&&COLOR.test(v))result[key]=v.toLowerCase();
 }
 return result;
}
let switching=0;
export function initEditorPalette(){
 const select=document.getElementById('editorThemePreset');
 const inputs=Object.fromEntries(Object.entries(fields).map(([key,id])=>[key,document.getElementById(id)]));
 if(!select||Object.values(inputs).some(value=>!value))return;
 for(const [id,preset] of Object.entries(editorThemePresets))if(![...select.options].some(o=>o.value===id)){const option=document.createElement('option');option.value=id;option.textContent=preset.name;select.append(option)}
 const preview=document.getElementById('editorThemePreview');
 const root=document.documentElement;
 let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
 let theme=saved&&Object.prototype.hasOwnProperty.call(editorThemePresets,saved.theme)?saved.theme:'graphite';
 let design='classic';try{const value=localStorage.getItem('warlike.editor.design.v1');if(['classic','scifi','fantasy','nature'].includes(value))design=value}catch{}
 if(['scifi','fantasy','nature'].includes(theme))design=theme;
 let palette=sanitizePalette(editorThemePresets[theme]);
 if(saved?.palette&&saved.theme==='custom'){
  theme='custom';palette=sanitizePalette(saved.palette);
 }else if(saved?.palette&&saved.theme===theme){
  palette=sanitizePalette(upgradeSavedPalette(theme,saved.palette),editorThemePresets[theme]);
 }
 // Fresh installs always start with Unity 6 · Sombre (id graphite). Old v1 manual colors must not
 // silently override the default; only explicit v2 selections are restored.
 const apply=()=>{
  // A theme change lands at once: colours fading through transitions would show unreadable mixes
  // of the old and new themes for a moment (e.g. the light text of the new theme on the old background).
  root.classList.add('wl-theme-switching');clearTimeout(switching);switching=setTimeout(()=>root.classList.remove('wl-theme-switching'),250);
  for(const [key,input] of Object.entries(inputs)){
   input.value=String(palette[key]);
   if(input.type==='color'){input.dataset.color=input.value;input.title=key+' : '+input.value;}
   if(key!=='font')root.style.setProperty('--warlike-palette-'+key,palette[key]+(key==='fontSize'?'px':''));
  }
  const readable=paletteContrast(palette);
  for(const [key,{bg,fg}] of Object.entries(editorButtonStates(palette))){root.style.setProperty('--wl-button-'+key+'-bg',bg);root.style.setProperty('--wl-button-'+key+'-fg',fg)}
  const sceneActiveBackground=mixColor(palette.accent,palette.header,.24);
  const sceneActiveText=readableText(palette.text,sceneActiveBackground);
  root.style.setProperty('--wl-editor-scene-active-bg',sceneActiveBackground);
  root.style.setProperty('--wl-editor-scene-active-fg',sceneActiveText);
  for(const [key,color] of Object.entries(readable))root.style.setProperty('--wl-text-'+key,color);
  root.style.setProperty('--warlike-palette-text',readable.panel);
  root.style.setProperty('--warlike-palette-muted',readable.muted);
  root.style.setProperty('--warlike-custom-surface',palette.surface);
  root.style.setProperty('--warlike-custom-text',readable.panel);
  root.style.setProperty('--editor-accent',palette.accent);
  for(const [name,value] of Object.entries(designTokens(palette)))root.style.setProperty(name,value,'important');
  root.dataset.warlikeFont=palette.font;
  root.dataset.warlikeTheme=theme;root.dataset.warlikeDesign=design;
  root.style.colorScheme=isLightPalette(palette.panel)?'light':'dark';
  root.dataset.warlikeContrast=isLightPalette(palette.panel)?'light':'dark';
  select.value=theme;
  document.dispatchEvent(new CustomEvent('warlike:editor-theme-applied',{detail:{theme,accent:palette.accent}}));
  const out=document.getElementById('editorFontSizeValue');if(out)out.textContent=palette.fontSize+' px';
  if(preview){
   preview.replaceChildren();
   for(const key of ['surface','panel','header','button','accent','text']){
    const swatch=document.createElement('span');swatch.dataset.paletteKey=key;swatch.dataset.color=palette[key];swatch.style.setProperty('background-color',palette[key],'important');
    swatch.title=key+' : '+palette[key];preview.append(swatch);
   }
   let notice=document.getElementById('editorThemeReadability');
   if(!notice){notice=document.createElement('small');notice.id='editorThemeReadability';notice.setAttribute('role','status');preview.parentElement?.append(notice)}
   notice.hidden=Object.entries(readable).every(([key,color])=>color===(key==='muted'?palette.muted:palette.text));
   notice.textContent='Le texte est ajusté automatiquement pour rester lisible.';
  }
  document.querySelectorAll('#editorSwatches button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.color===palette.accent)));
 };
 document.addEventListener('warlike:editor-design-change',event=>{const next=event.detail?.design;if(!['classic','scifi','fantasy','nature'].includes(next))return;design=next;root.dataset.warlikeDesign=design;try{localStorage.setItem('warlike.editor.design.v1',design)}catch{}});
 const save=()=>{apply();try{localStorage.setItem(KEY,JSON.stringify({theme,palette}))}catch{}};
 const manual=(key,value)=>{const next=sanitizePalette({...palette,[key]:value},palette);if(next[key]===palette[key])return;palette=next;theme='custom';save()};
 select.addEventListener('change',()=>{
  if(!Object.prototype.hasOwnProperty.call(editorThemePresets,select.value)){select.value=theme;return}
  theme=select.value;design=['scifi','fantasy','nature'].includes(theme)?theme:'classic';try{localStorage.setItem('warlike.editor.design.v1',design)}catch{}palette=sanitizePalette(editorThemePresets[theme]);save();
 });
 for(const [key,input] of Object.entries(inputs)){
  if(key==='accent')continue; // Owned by editor-appearance; listen for its custom event.
  input.addEventListener(['font','fontWeight'].includes(key)?'change':'input',()=>manual(key,input.value));
 }
 document.addEventListener('warlike:editor-accent-change',event=>{
  if(event.detail?.color&&COLOR.test(event.detail.color))manual('accent',event.detail.color);
 });
 document.getElementById('editorPaletteReset')?.addEventListener('click',()=>{
  const preset=editorThemePresets[theme]||defaultPalette;
  const keys=['menu','toolbar','panel','header','button','border','muted','scene','footer','surface','text'];
  palette=sanitizePalette({...palette,...Object.fromEntries(keys.map(key=>[key,preset[key]]))},palette);save();
 });
 document.getElementById('editorFontReset')?.addEventListener('click',()=>{manual('fontSize',12);manual('fontWeight','500')});
 document.getElementById('editorAdvancedReset')?.addEventListener('click',()=>{
  palette=sanitizePalette({...palette,surface:defaultPalette.surface,text:defaultPalette.text,font:'default'},palette);
  theme='custom';save();
 });
 document.getElementById('editorThemeDefault')?.addEventListener('click',()=>{
  theme='graphite';design='classic';try{localStorage.setItem('warlike.editor.design.v1',design)}catch{}
  palette=sanitizePalette(editorThemePresets.graphite);
  save();
 });
 document.getElementById('editorAppearanceReset')?.addEventListener('click',()=>{
  theme='graphite';design='classic';try{localStorage.setItem('warlike.editor.design.v1',design)}catch{}palette=sanitizePalette(editorThemePresets.graphite);save();
 });
 apply();
}
