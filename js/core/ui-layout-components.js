// Unity UI layout and control components, computed inside uiLayoutTree().
// Layout: Horizontal / Vertical / Grid Layout Group, Layout Element,
// Content Size Fitter, Aspect Ratio Fitter, Canvas Group, Mask, Rect Mask 2D.
// Controls: Toggle, Slider, Dropdown, Input Field, Scroll Rect.
// Rects are in canvas reference units, origin top-left, y down (like the
// existing resolveUiRect output); scaling to screen happens afterwards.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const pad=c=>({left:Math.max(0,n(c.paddingLeft)),right:Math.max(0,n(c.paddingRight)),top:Math.max(0,n(c.paddingTop)),bottom:Math.max(0,n(c.paddingBottom))});
export const childAlignments=Object.freeze(['upperLeft','upperCenter','upperRight','middleLeft','middleCenter','middleRight','lowerLeft','lowerCenter','lowerRight']);
const alignment=value=>{const a=childAlignments.includes(value)?value:'upperLeft';return {x:a.endsWith('Left')?0:a.endsWith('Right')?1:.5,y:a.startsWith('upper')?0:a.startsWith('lower')?1:.5}};

export const defaultLayoutGroup=()=>({enabled:true,paddingLeft:0,paddingRight:0,paddingTop:0,paddingBottom:0,spacing:0,childAlignment:'upperLeft',childControlWidth:false,childControlHeight:false,childForceExpandWidth:false,childForceExpandHeight:false,reverseArrangement:false});
export const defaultGridLayoutGroup=()=>({enabled:true,paddingLeft:0,paddingRight:0,paddingTop:0,paddingBottom:0,cellSizeX:100,cellSizeY:100,spacingX:0,spacingY:0,startCorner:'upperLeft',startAxis:'horizontal',childAlignment:'upperLeft',constraint:'flexible',constraintCount:2});
export const defaultLayoutElement=()=>({enabled:true,ignoreLayout:false,minWidth:-1,minHeight:-1,preferredWidth:-1,preferredHeight:-1,flexibleWidth:-1,flexibleHeight:-1});
export const defaultContentSizeFitter=()=>({enabled:true,horizontalFit:'unconstrained',verticalFit:'preferredSize'});
export const defaultAspectRatioFitter=()=>({enabled:true,aspectMode:'widthControlsHeight',aspectRatio:1});
// Unity UI effects: Shadow (one offset copy) and Outline (four copies around the graphic).
export const defaultUiShadow=()=>({enabled:true,effectColor:'#000000',effectAlpha:.5,distanceX:1,distanceY:-1});
export const defaultUiOutline=()=>({enabled:true,effectColor:'#000000',effectAlpha:.5,distanceX:1,distanceY:-1});
export const defaultCanvasGroup=()=>({enabled:true,alpha:1,interactable:true,blocksRaycasts:true,ignoreParentGroups:false});
export const defaultUiMask=()=>({enabled:true,showMaskGraphic:true});
export const defaultRectMask2d=()=>({enabled:true,paddingLeft:0,paddingRight:0,paddingTop:0,paddingBottom:0});
export const defaultUiToggle=()=>({enabled:true,isOn:false,label:'Option',interactable:true,groupId:0,variable:'',eventName:'',checkColor:'#48cba9'});
// Unity Scrollbar: value 0–1, handle Size, optional Number Of Steps.
export const defaultUiScrollbar=()=>({enabled:true,value:0,size:.2,numberOfSteps:0,direction:'leftToRight',interactable:true,variable:'',eventName:'',handleColor:'#8f7dff'});
// Unity Event System: keyboard / gamepad navigation between UI controls and the first selected one.
export const defaultEventSystem=()=>({enabled:true,firstSelectedId:0,sendNavigationEvents:true});
// Unity Toggle Group: only one Toggle of the group can be on at a time.
export const defaultToggleGroup=()=>({enabled:true,allowSwitchOff:false});
export const defaultUiSlider=()=>({enabled:true,minValue:0,maxValue:1,value:.5,wholeNumbers:false,direction:'leftToRight',interactable:true,variable:'',eventName:'',fillColor:'#48cba9'});
export const defaultUiDropdown=()=>({enabled:true,options:'Option A ; Option B ; Option C',value:0,interactable:true,variable:'',eventName:''});
export const defaultUiInputField=()=>({enabled:true,text:'',placeholder:'Saisir…',characterLimit:0,contentType:'standard',interactable:true,variable:'',eventName:''});
export const defaultUiScrollRect=()=>({enabled:true,horizontal:false,vertical:true,scrollSensitivity:30,movementType:'clamped'});

const L=(o)=>({enabled:'Actif',...o});
const padLabels={paddingLeft:'Padding Left',paddingRight:'Padding Right',paddingTop:'Padding Top',paddingBottom:'Padding Bottom'};
const signalLabels={variable:'Variable Blueprint à mettre à jour (optionnel)',eventName:'Signal à envoyer au changement (optionnel)',interactable:'Interactable'};
export const uiComponentLabels=Object.freeze({
 horizontalLayoutGroup:L({...padLabels,spacing:'Spacing',childAlignment:'Child Alignment',childControlWidth:'Control Child Size · Width',childControlHeight:'Control Child Size · Height',childForceExpandWidth:'Child Force Expand · Width',childForceExpandHeight:'Child Force Expand · Height',reverseArrangement:'Reverse Arrangement'}),
 verticalLayoutGroup:L({...padLabels,spacing:'Spacing',childAlignment:'Child Alignment',childControlWidth:'Control Child Size · Width',childControlHeight:'Control Child Size · Height',childForceExpandWidth:'Child Force Expand · Width',childForceExpandHeight:'Child Force Expand · Height',reverseArrangement:'Reverse Arrangement'}),
 gridLayoutGroup:L({...padLabels,cellSizeX:'Cell Size X',cellSizeY:'Cell Size Y',spacingX:'Spacing X',spacingY:'Spacing Y',startCorner:'Start Corner',startAxis:'Start Axis',childAlignment:'Child Alignment',constraint:'Constraint',constraintCount:'Constraint Count'}),
 layoutElement:L({ignoreLayout:'Ignore Layout',minWidth:'Min Width (-1 = aucun)',minHeight:'Min Height (-1 = aucun)',preferredWidth:'Preferred Width (-1 = taille du RectTransform)',preferredHeight:'Preferred Height (-1 = taille du RectTransform)',flexibleWidth:'Flexible Width (-1 = aucun)',flexibleHeight:'Flexible Height (-1 = aucun)'}),
 contentSizeFitter:L({horizontalFit:'Horizontal Fit',verticalFit:'Vertical Fit'}),
 aspectRatioFitter:L({aspectMode:'Aspect Mode',aspectRatio:'Aspect Ratio (largeur / hauteur)'}),
 uiShadow:L({effectColor:'Effect Color',effectAlpha:'Effect Alpha (0–1)',distanceX:'Effect Distance X',distanceY:'Effect Distance Y (négatif = vers le bas)'}),
 uiOutline:L({effectColor:'Effect Color',effectAlpha:'Effect Alpha (0–1)',distanceX:'Effect Distance X',distanceY:'Effect Distance Y'}),
 canvasGroup:L({alpha:'Alpha (0–1)',interactable:'Interactable',blocksRaycasts:'Blocks Raycasts',ignoreParentGroups:'Ignore Parent Groups'}),
 uiMask:L({showMaskGraphic:'Show Mask Graphic'}),
 rectMask2d:L({...padLabels}),
 uiToggle:L({isOn:'Is On',label:'Texte',groupId:'Group · objet portant un Toggle Group (0 = aucun)',checkColor:'Couleur de la case',...signalLabels}),
 toggleGroup:L({allowSwitchOff:'Allow Switch Off · autoriser aucune case cochée'}),
 uiScrollbar:L({value:'Value (0–1)',size:'Size · taille de la poignée (0–1)',numberOfSteps:'Number Of Steps (0 = continu)',direction:'Direction',handleColor:'Couleur de la poignée',...signalLabels}),
 eventSystem:L({firstSelectedId:'First Selected · objet UI sélectionné au départ (0 = aucun)',sendNavigationEvents:'Send Navigation Events · flèches et Tab entre les contrôles'}),
 uiSlider:L({minValue:'Min Value',maxValue:'Max Value',value:'Value',wholeNumbers:'Whole Numbers',direction:'Direction',fillColor:'Couleur de remplissage',...signalLabels}),
 uiDropdown:L({options:'Options · « A ; B ; C »',value:'Value · index sélectionné',...signalLabels}),
 uiInputField:L({text:'Text',placeholder:'Placeholder',characterLimit:'Character Limit (0 = illimité)',contentType:'Content Type',...signalLabels}),
 uiScrollRect:L({horizontal:'Horizontal',vertical:'Vertical',scrollSensitivity:'Scroll Sensitivity',movementType:'Movement Type'})
});
const alignOptions=childAlignments.map(v=>[v,v.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())]);
export const uiComponentOptions=Object.freeze({
 horizontalLayoutGroup:{childAlignment:alignOptions},verticalLayoutGroup:{childAlignment:alignOptions},
 gridLayoutGroup:{childAlignment:alignOptions,startCorner:[['upperLeft','Upper Left'],['upperRight','Upper Right'],['lowerLeft','Lower Left'],['lowerRight','Lower Right']],startAxis:[['horizontal','Horizontal'],['vertical','Vertical']],constraint:[['flexible','Flexible'],['fixedColumnCount','Fixed Column Count'],['fixedRowCount','Fixed Row Count']]},
 contentSizeFitter:{horizontalFit:[['unconstrained','Unconstrained'],['minSize','Min Size'],['preferredSize','Preferred Size']],verticalFit:[['unconstrained','Unconstrained'],['minSize','Min Size'],['preferredSize','Preferred Size']]},
 aspectRatioFitter:{aspectMode:[['none','None'],['widthControlsHeight','Width Controls Height'],['heightControlsWidth','Height Controls Width'],['fitInParent','Fit In Parent'],['envelopeParent','Envelope Parent']]},
 uiSlider:{direction:[['leftToRight','Left To Right'],['rightToLeft','Right To Left'],['bottomToTop','Bottom To Top'],['topToBottom','Top To Bottom']]},
 uiScrollbar:{direction:[['leftToRight','Left To Right'],['rightToLeft','Right To Left'],['bottomToTop','Bottom To Top'],['topToBottom','Top To Bottom']]},
 uiInputField:{contentType:[['standard','Standard'],['integerNumber','Integer Number'],['decimalNumber','Decimal Number'],['alphanumeric','Alphanumeric'],['password','Password']]},
 uiScrollRect:{movementType:[['clamped','Clamped'],['unrestricted','Unrestricted']]}
});
export const uiControlKinds=Object.freeze({uiScrollbar:'scrollbar',uiToggle:'toggle',uiSlider:'slider',uiDropdown:'dropdown',uiInputField:'inputField',uiScrollRect:'scrollRect'});
const on=c=>c&&typeof c==='object'&&c.enabled!==false;

// Preferred size of a UI element (Unity ILayoutElement, simplified):
// Layout Element overrides, else text measure, else RectTransform size.
export function preferredSize(entity,rectSize){
 const le=on(entity?.layoutElement)?entity.layoutElement:null,base={width:Math.max(0,rectSize.width),height:Math.max(0,rectSize.height)};
 const text=entity?.uiElement?.kind==='text'||entity?.uiElement?.kind==='button'?String(entity.uiElement.text||''):'';
 if(text){const lines=text.split('\n');base.width=Math.max(...lines.map(l=>l.length))*15*.56+16;base.height=lines.length*15*1.3+8}
 const pick=(key,fallback)=>n(le?.[key],-1)>=0?n(le[key]):fallback;
 return {width:Math.max(pick('minWidth',0),pick('preferredWidth',base.width)),height:Math.max(pick('minHeight',0),pick('preferredHeight',base.height)),
  flexibleWidth:Math.max(0,pick('flexibleWidth',0)),flexibleHeight:Math.max(0,pick('flexibleHeight',0)),minWidth:pick('minWidth',0),minHeight:pick('minHeight',0)};
}
export const layoutGroupOf=entity=>on(entity?.horizontalLayoutGroup)?{kind:'horizontal',c:entity.horizontalLayoutGroup}:on(entity?.verticalLayoutGroup)?{kind:'vertical',c:entity.verticalLayoutGroup}:on(entity?.gridLayoutGroup)?{kind:'grid',c:entity.gridLayoutGroup}:null;
export const layoutParticipant=child=>!(on(child?.layoutElement)&&child.layoutElement.ignoreLayout===true);

// Horizontal / Vertical Layout Group (Unity HorizontalOrVerticalLayoutGroup).
function linear(group,rect,children,horizontal){
 const c=group,p=pad(c),spacing=n(c.spacing);
 const list=c.reverseArrangement?[...children].reverse():children;
 const inner={width:Math.max(0,rect.width-p.left-p.right),height:Math.max(0,rect.height-p.top-p.bottom)};
 const main=horizontal?'width':'height',cross=horizontal?'height':'width';
 const control=horizontal?{main:c.childControlWidth,cross:c.childControlHeight}:{main:c.childControlHeight,cross:c.childControlWidth};
 const expand=horizontal?{main:c.childForceExpandWidth,cross:c.childForceExpandHeight}:{main:c.childForceExpandHeight,cross:c.childForceExpandWidth};
 const flexKey=horizontal?'flexibleWidth':'flexibleHeight';
 // Controlled axes use the preferred size; uncontrolled ones keep the child's own RectTransform size (Unity).
 const sizes=list.map(child=>{const own=child.rectSize||child.preferred;return {...child.preferred,[main]:control.main?child.preferred[main]:own[main],[cross]:control.cross?child.preferred[cross]:own[cross]}});
 const total=sizes.reduce((t,s)=>t+s[main],0)+spacing*Math.max(0,list.length-1),free=inner[main]-total;
 if(control.main&&free>0){
  const flex=sizes.map(s=>expand.main?Math.max(1,s[flexKey]):s[flexKey]),sum=flex.reduce((a,b)=>a+b,0);
  if(sum>0)sizes.forEach((s,i)=>{s[main]+=free*flex[i]/sum});
 }else if(!control.main&&expand.main&&free>0&&list.length){
  // Force expand without control: spread the free space, sizes unchanged.
 }
 const used=sizes.reduce((t,s)=>t+s[main],0)+spacing*Math.max(0,list.length-1);
 const a=alignment(c.childAlignment),gap=!control.main&&expand.main&&list.length?Math.max(0,inner[main]-used)/list.length:0;
 let cursor=(horizontal?p.left:p.top)+(gap?gap/2:Math.max(0,inner[main]-used)*(horizontal?a.x:a.y));
 return list.map((child,i)=>{
  const s=sizes[i];
  // Control + Force Expand on the cross axis fills the group; control alone uses the preferred size.
  if(control.cross&&expand.cross)s[cross]=inner[cross];
  const crossOffset=(horizontal?p.top:p.left)+(inner[cross]-s[cross])*(horizontal?a.y:a.x);
  const out=horizontal?{x:rect.x+cursor,y:rect.y+crossOffset,width:s.width,height:s.height}:{x:rect.x+crossOffset,y:rect.y+cursor,width:s.width,height:s.height};
  cursor+=s[main]+spacing+gap;return {id:child.id,rect:{...out,rotation:0}};
 });
}
// Grid Layout Group.
function grid(c,rect,children){
 const p=pad(c),cw=Math.max(0,n(c.cellSizeX,100)),ch=Math.max(0,n(c.cellSizeY,100)),sx=n(c.spacingX),sy=n(c.spacingY);
 const innerW=Math.max(0,rect.width-p.left-p.right),innerH=Math.max(0,rect.height-p.top-p.bottom),count=children.length;
 let cols,rows;const k=Math.max(1,Math.round(n(c.constraintCount,2)));
 if(c.constraint==='fixedColumnCount'){cols=k;rows=Math.ceil(count/cols)}
 else if(c.constraint==='fixedRowCount'){rows=k;cols=Math.ceil(count/rows)}
 else if(c.startAxis==='vertical'){rows=Math.max(1,Math.floor((innerH+sy+.001)/(ch+sy)));cols=Math.ceil(count/rows)}
 else{cols=Math.max(1,Math.floor((innerW+sx+.001)/(cw+sx)));rows=Math.ceil(count/cols)}
 cols=Math.max(1,Math.min(cols,count||1));rows=Math.max(1,Math.ceil((count||1)/cols));
 if(c.startAxis==='vertical'&&c.constraint!=='fixedColumnCount'){rows=Math.max(1,Math.min(rows,count||1));cols=Math.ceil((count||1)/rows)}
 const usedW=cols*cw+(cols-1)*sx,usedH=rows*ch+(rows-1)*sy,a=alignment(c.childAlignment);
 const ox=rect.x+p.left+(innerW-usedW)*a.x,oy=rect.y+p.top+(innerH-usedH)*a.y;
 const right=String(c.startCorner).endsWith('Right'),lower=String(c.startCorner).startsWith('lower');
 return children.map((child,i)=>{
  let col=c.startAxis==='vertical'?Math.floor(i/rows):i%cols,row=c.startAxis==='vertical'?i%rows:Math.floor(i/cols);
  if(right)col=cols-1-col;if(lower)row=rows-1-row;
  return {id:child.id,rect:{x:ox+col*(cw+sx),y:oy+row*(ch+sy),width:cw,height:ch,rotation:0}};
 });
}
export function layoutChildren(group,rect,children){
 if(!group||!children.length)return [];
 return group.kind==='grid'?grid(group.c,rect,children):linear(group.c,rect,children,group.kind==='horizontal');
}
// Size needed by a layout group for its children (for Content Size Fitter).
export function groupContentSize(group,children){
 const c=group.c,p=pad(c);
 if(group.kind==='grid'){
  const placed=grid({...c,paddingLeft:0,paddingTop:0,paddingRight:0,paddingBottom:0,childAlignment:'upperLeft',startCorner:'upperLeft'},{x:0,y:0,width:c.constraint==='fixedColumnCount'?Infinity:1e9,height:1e9},children);
  const w=Math.max(0,...placed.map(r=>r.rect.x+r.rect.width)),h=Math.max(0,...placed.map(r=>r.rect.y+r.rect.height));
  return {width:w+p.left+p.right,height:h+p.top+p.bottom};
 }
 const horizontal=group.kind==='horizontal',spacing=n(c.spacing)*Math.max(0,children.length-1);
 const main=horizontal?'width':'height',cross=horizontal?'height':'width',ctrlMain=horizontal?c.childControlWidth:c.childControlHeight,ctrlCross=horizontal?c.childControlHeight:c.childControlWidth;
 const size=(ch,axis,ctrl)=>ctrl?ch.preferred[axis]:(ch.rectSize||ch.preferred)[axis];
 const mainSum=children.reduce((t,ch)=>t+size(ch,main,ctrlMain),0)+spacing,crossMax=Math.max(0,...children.map(ch=>size(ch,cross,ctrlCross)));
 return horizontal?{width:mainSum+p.left+p.right,height:crossMax+p.top+p.bottom}:{width:crossMax+p.left+p.right,height:mainSum+p.top+p.bottom};
}
// Content Size Fitter: resize around the pivot.
export function applyContentSizeFitter(entity,rect,content,pivot=[.5,.5]){
 const c=entity?.contentSizeFitter;if(!on(c)||!content)return rect;
 const next={...rect};
 if(c.horizontalFit==='preferredSize'||c.horizontalFit==='minSize'){const w=c.horizontalFit==='minSize'?content.minWidth??content.width:content.width;next.x=rect.x+(rect.width-w)*pivot[0];next.width=w}
 if(c.verticalFit==='preferredSize'||c.verticalFit==='minSize'){const h=c.verticalFit==='minSize'?content.minHeight??content.height:content.height;next.y=rect.y+(rect.height-h)*(1-pivot[1]);next.height=h}
 return next;
}
// Aspect Ratio Fitter (Unity modes).
export function applyAspectRatioFitter(entity,rect,parent){
 const c=entity?.aspectRatioFitter;if(!on(c)||c.aspectMode==='none')return rect;
 const ratio=Math.max(.001,n(c.aspectRatio,1)),cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;let w=rect.width,h=rect.height;
 if(c.aspectMode==='widthControlsHeight')h=w/ratio;
 else if(c.aspectMode==='heightControlsWidth')w=h*ratio;
 else if(parent&&(c.aspectMode==='fitInParent'||c.aspectMode==='envelopeParent')){
  const fit=c.aspectMode==='fitInParent'?Math.min:Math.max;h=fit(parent.height,parent.width/ratio);w=h*ratio;
  return {...rect,x:parent.x+(parent.width-w)/2,y:parent.y+(parent.height-h)/2,width:w,height:h};
 }
 return {...rect,x:cx-w/2,y:cy-h/2,width:w,height:h};
}
export function intersectRect(a,b){
 if(!a)return b;if(!b)return a;const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y);
 return {x,y,width:Math.max(0,Math.min(a.x+a.width,b.x+b.width)-x),height:Math.max(0,Math.min(a.y+a.height,b.y+b.height)-y)};
}
// Canvas Group inheritance (alpha multiplies; interactable / raycasts AND).
export function inheritGroup(parent,entity){
 const g=entity?.canvasGroup,base=on(g)&&g.ignoreParentGroups?{alpha:1,interactable:true,blocksRaycasts:true}:parent;
 if(!on(g))return base;
 return {alpha:base.alpha*clamp(g.alpha??1,0,1),interactable:base.interactable&&g.interactable!==false,blocksRaycasts:base.blocksRaycasts&&g.blocksRaycasts!==false};
}
export function maskRectFor(entity,rect){
 if(on(entity?.rectMask2d)){const p=pad(entity.rectMask2d);return {x:rect.x+p.left,y:rect.y+p.top,width:Math.max(0,rect.width-p.left-p.right),height:Math.max(0,rect.height-p.top-p.bottom)}}
 if(on(entity?.uiMask)||on(entity?.uiScrollRect))return {x:rect.x,y:rect.y,width:rect.width,height:rect.height};
 return null;
}
// Scroll Rect offsets (runtime only, never serialized).
export const uiScrollState=new Map();
export function scrollOffsetFor(entity){return uiScrollState.get(entity?.id)||{x:0,y:0}}
export function scrollBy(entity,dx,dy,content,viewport){
 const c=entity?.uiScrollRect;if(!on(c))return false;const s={...scrollOffsetFor(entity)};
 const k=Math.max(0,n(c.scrollSensitivity,30))/30;
 if(c.horizontal!==false&&c.horizontal)s.x+=dx*k;if(c.vertical!==false)s.y+=dy*k;
 if(c.movementType!=='unrestricted'&&content&&viewport){s.x=clamp(s.x,0,Math.max(0,content.width-viewport.width));s.y=clamp(s.y,0,Math.max(0,content.height-viewport.height))}
 uiScrollState.set(entity.id,s);return true;
}
export const parseDropdownOptions=text=>String(text??'').split(';').map(s=>s.trim()).filter(Boolean).slice(0,64);
// Value written by a control (respecting Whole Numbers, ranges, content type).
export function controlValue(kind,c,raw){
 if(kind==='toggle')return raw===true||raw==='true';
 if(kind==='slider'){const min=n(c.minValue,0),max=Math.max(min,n(c.maxValue,1));let v=clamp(raw,min,max);if(c.wholeNumbers)v=Math.round(v);return v}
 if(kind==='scrollbar'){let v=clamp(raw,0,1);const steps=Math.trunc(n(c.numberOfSteps));if(steps>1)v=Math.round(v*(steps-1))/(steps-1);return v}
 if(kind==='dropdown'){const count=parseDropdownOptions(c.options).length;return Math.max(0,Math.min(count-1,Math.trunc(n(raw,0))))}
 if(kind==='inputField'){let t=String(raw??'');if(c.contentType==='integerNumber')t=t.replace(/[^0-9-]/g,'');else if(c.contentType==='decimalNumber')t=t.replace(/[^0-9.,-]/g,'');else if(c.contentType==='alphanumeric')t=t.replace(/[^\p{L}\p{N}]/gu,'');const limit=Math.max(0,Math.trunc(n(c.characterLimit)));return limit?t.slice(0,limit):t.slice(0,1024)}
 return raw;
}

// ---- Unity UI: Text, Selectable transition, Toggle Group, Image -------------
const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
export const uiFontStyles=Object.freeze(['normal','bold','italic','boldItalic']);
export const uiTextOverflows=Object.freeze(['wrap','overflow','truncate']);
// Text component → CSS. Absent fields keep the historical look (15 px, semi-bold,
// centred, wrapped) so existing projects render exactly as before.
// UI.01a: embedded WOFF2 face, optional on a UI element. No network URL or CSS
// supplied by project data is interpreted. The document owns its face cache.
export const UI_FONT_MAX_BYTES=512*1024;
const fontCaches=new WeakMap();
let fontVersion=0;
export function uiFontVersion(){return fontVersion}
const fontPrefixes=['data:font/woff2;base64,','data:font/ttf;base64,','data:font/otf;base64,'];
function fontBytes(value){
 if(typeof value!=='string'||value.length>Math.ceil(UI_FONT_MAX_BYTES/3)*4+32)return null;
 const prefix=fontPrefixes.find(p=>value.startsWith(p));if(!prefix)return null;
 const encoded=value.slice(prefix.length);
 if(!encoded||encoded.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))return null;
 try{
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  if(bytes.length>UI_FONT_MAX_BYTES||bytes.length<12)return null;
  const view=new DataView(bytes.buffer),magic=view.getUint32(0);
  if(prefix===fontPrefixes[0]&&(magic!==0x774f4632||bytes.length<48||view.getUint32(8)!==bytes.length))return null;
  if(prefix===fontPrefixes[1]&&magic!==0x00010000)return null;
  if(prefix===fontPrefixes[2]&&magic!==0x4f54544f)return null;
  return bytes;
 }catch{return null}
}
export function validateUiFontData(value){return !!fontBytes(value)}
export function fontAssetData(project,element){
 if(!element?.fontAssetId)return element?.fontData;
 const asset=project?.fontAssets?.find?.(a=>a?.id===element.fontAssetId);
 return asset?.data||element.fontData;
}
export function uiFontElement(project,element){return element?.fontAssetId?{...element,fontData:fontAssetData(project,element)}:element}
export function registerUiFont(project,{name,data,variant='Regular'}){
 if(!validateUiFontData(data))throw Error('Police invalide');
 if(typeof name!=='string'||!name.trim()||name.length>120)throw Error('Nom de police invalide');
 if(!['Regular','Bold','Italic','Bold Italic'].includes(variant))throw Error('Variante invalide');
 const assets=Array.isArray(project.fontAssets)?project.fontAssets:(project.fontAssets=[]);
 const existing=assets.find(a=>a?.data===data);
 if(existing)return existing;
 if(assets.length>=64)throw Error('Maximum 64 polices par projet');
 if(assets.reduce((n,a)=>n+(typeof a?.data==='string'?a.data.length:0),0)+data.length>4*1024*1024)throw Error('Budget de polices du projet dépassé (4 Mio encodés)');
 let id;do{id='font-'+globalThis.crypto.randomUUID()}while(assets.some(a=>a?.id===id));
 const asset={schema:'warlike.font.v1',id,name:name.trim(),variant,data};
 assets.push(asset);return asset;
}
export async function readUiFontFile(file){
 if(!file||file.size>UI_FONT_MAX_BYTES)throw Error('Police : maximum 512 Kio');
 const ext=file.name.split('.').pop()?.toLowerCase();
 if(!['woff2','ttf','otf'].includes(ext))throw Error('Format WOFF2, TTF ou OTF requis');
 const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
 for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 const data='data:font/'+ext+';base64,'+btoa(binary);
 if(!validateUiFontData(data))throw Error('Fichier de police invalide');
 const face=new FontFace('WarLikeFontImportCheck',bytes.buffer);await face.load();
 return {name:file.name,data};
}
export function uiFontState(element={},doc=globalThis.document){
 const source=element.fontData;
 if(!source)return {status:'default',family:''};
 if(!doc?.fonts||typeof globalThis.FontFace!=='function')return {status:'unavailable',family:''};
 let cache=fontCaches.get(doc);
 if(!cache){cache=new Map();fontCaches.set(doc,cache)}
 let entry=cache.get(source);
 if(entry)return entry;
 if(!validateUiFontData(source))return {status:'invalid',family:''};
 if(cache.size>=64)return {status:'limit',family:''};
 const family='WarLikeEmbeddedUI'+(cache.size+1);
 entry={status:'loading',family:''};cache.set(source,entry);
 try{
  const bytes=fontBytes(source);
  const face=new FontFace(family,bytes.buffer);
  face.load().then(loaded=>{doc.fonts.add(loaded);entry.status='ready';entry.family=family;fontVersion++})
   .catch(()=>{entry.status='failed';fontVersion++;console.warn('WarLike: embedded UI font failed to load')});
 }catch{entry.status='failed';fontVersion++}
 return entry;
}
export function uiFontFamily(element,doc){return uiFontState(element,doc).family}

export function uiTextStyle(element={}){
 const size=Number.isFinite(Number(element.fontSize))&&element.fontSize!==null&&element.fontSize!==''?clamp(element.fontSize,1,300):15;
 const style=uiFontStyles.includes(element.fontStyle)?element.fontStyle:null;
 const alignment=childAlignments.includes(element.alignment)?element.alignment:'middleCenter';
 const horizontal=alignment.endsWith('Left')?'left':alignment.endsWith('Right')?'right':'center';
 const vertical=alignment.startsWith('upper')?'flex-start':alignment.startsWith('lower')?'flex-end':'center';
 const overflow=uiTextOverflows.includes(element.overflow)?element.overflow:'wrap';
 return {
  fontSize:size+'px',fontWeight:style===null?'600':style.startsWith('bold')?'700':'400',fontStyle:style==='italic'||style==='boldItalic'?'italic':'normal',
  textAlign:horizontal,justifyContent:horizontal==='left'?'flex-start':horizontal==='right'?'flex-end':'center',alignItems:vertical,
  whiteSpace:overflow==='wrap'?'pre-wrap':'pre',overflow:overflow==='overflow'?'visible':'hidden',textOverflow:overflow==='truncate'?'ellipsis':'clip'
 };
}
// Selectable · Transition = Color Tint (uGUI manual: Transition Options).
// Returns null for Transition None / absent: the historical rendering applies.
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
export const selectableStates=Object.freeze(['normal','highlighted','pressed','disabled']);
export function selectableTint(element={},stateName='normal'){
 if(element.transition!=='colorTint')return null;
 const normal=hex(element.color)?element.color:'#ffffff';
 const colors={normal,highlighted:hex(element.highlightedColor)?element.highlightedColor:mix(normal,'#ffffff',.25),pressed:hex(element.pressedColor)?element.pressedColor:mix(normal,'#000000',.22),disabled:hex(element.disabledColor)?element.disabledColor:mix(normal,'#808080',.6)};
 return {color:colors[selectableStates.includes(stateName)?stateName:'normal'],fadeDuration:clamp(element.fadeDuration??.1,0,5)};
}
export const selectableState=({disabled=false,pressed=false,hovered=false}={})=>disabled?'disabled':pressed?'pressed':hovered?'highlighted':'normal';
// Toggle Group: applies a toggle change and returns every toggle whose value
// changed as [{entity,value}], or [] when the group refuses the change.
export function applyToggleChange(entities,entity,value){
 const toggle=entity?.uiToggle;if(!toggle)return [];
 const next=value===true,groupId=Math.trunc(n(toggle.groupId));
 const owner=groupId>0?(entities||[]).find(o=>o?.id===groupId&&on(o.toggleGroup)&&o.enabled!==false):null;
 if(!owner){if(toggle.isOn===next)return [];toggle.isOn=next;return [{entity,value:next}]}
 const members=(entities||[]).filter(o=>o?.uiToggle&&o.uiToggle.enabled!==false&&Math.trunc(n(o.uiToggle.groupId))===groupId);
 if(!next){
  // Without Allow Switch Off the last active toggle cannot be switched off.
  if(owner.toggleGroup.allowSwitchOff!==true&&!members.some(o=>o!==entity&&o.uiToggle.isOn===true))return [];
  if(toggle.isOn!==true)return [];toggle.isOn=false;return [{entity,value:false}];
 }
 const changed=[];
 for(const other of members)if(other!==entity&&other.uiToggle.isOn===true){other.uiToggle.isOn=false;changed.push({entity:other,value:false})}
 if(toggle.isOn!==true){toggle.isOn=true;changed.push({entity,value:true})}
 return changed;
}
// Image: Simple or Filled (Fill Method horizontal / vertical, Fill Amount 0–1).
export const uiImageTypes=Object.freeze(['simple','filled','sliced']);
export function uiSliceBorders(e={}){
 return [e.sliceLeft,e.sliceTop,e.sliceRight,e.sliceBottom].map(v=>Math.max(0,Math.min(4096,Math.round(n(v,8)))));
}
// Source borders are pixels, destination borders are canvas units multiplied by the Canvas Scaler.
// Overlapping borders shrink proportionally, leaving a non-negative center.
export function uiNineSlicePlan(e,sw,sh,r,scale=1){
 if(![sw,sh,r?.x,r?.y,r?.width,r?.height,scale].every(Number.isFinite)||sw<=0||sh<=0||r.width<=0||r.height<=0||scale<=0)return [];
 const [l,t,bR,b]=uiSliceBorders(e);
 const axis=(source,dest,start,end,offset)=>{
  const ratio=start+end>source?source/(start+end):1;
  const a=start*ratio,b=end*ratio,k=a+b>0?Math.min(scale,dest/(a+b)):scale;
  return {s:[0,a,source-b,source],d:[offset,offset+a*k,offset+dest-b*k,offset+dest]};
 };
 const x=axis(sw,r.width,l,bR,r.x),y=axis(sh,r.height,t,b,r.y),out=[];
 for(let row=0;row<3;row++)for(let col=0;col<3;col++){
  const srcW=x.s[col+1]-x.s[col],srcH=y.s[row+1]-y.s[row],dstW=x.d[col+1]-x.d[col],dstH=y.d[row+1]-y.d[row];
  if(srcW>1e-8&&srcH>1e-8&&dstW>1e-8&&dstH>1e-8)out.push([x.s[col],y.s[row],srcW,srcH,x.d[col],y.d[row],dstW,dstH]);
 }
 return out;
}
export function drawUiNineSlice(ctx,img,e,r,scale=1){
 const plan=uiNineSlicePlan(e,img.naturalWidth,img.naturalHeight,r,scale);
 for(const p of plan)ctx.drawImage(img,...p);
 return plan.length>0;
}

export function uiImageStyle(element={},url=''){
 const filled=element.imageType==='filled',amount=clamp(element.fillAmount??1,0,1)*100,vertical=element.fillMethod==='vertical';
 const reverse=element.fillOrigin==='end';
 const direction=vertical?(reverse?'to bottom':'to top'):(reverse?'to left':'to right');
 const mask=filled?'linear-gradient('+direction+',#000 '+amount+'%,transparent '+amount+'%)':'';
 return {backgroundImage:url?'url("'+String(url).replace(/["\\\n\r]/g,'')+'")':'',backgroundSize:element.preserveAspect===true?'contain':'100% 100%',backgroundRepeat:'no-repeat',backgroundPosition:'center',maskImage:mask};
}

// Selectable · Transition = Sprite Swap: one sprite per state, the Source Image otherwise.
export function selectableSprite(element={},stateName='normal'){
 const base=typeof element.sprite==='string'?element.sprite.trim():'';
 if(element.transition!=='spriteSwap')return base;
 const pick={highlighted:element.highlightedSprite,pressed:element.pressedSprite,disabled:element.disabledSprite}[stateName];
 return typeof pick==='string'&&pick.trim()?pick.trim():base;
}
// Raw Image: any texture address the page may load. Relative project files,
// embedded PNG / JPEG / WebP data and https only.
export function rawImageUrl(value){
 const text=typeof value==='string'?value.trim():'';if(!text||text.length>200000)return '';
 if(/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(text))return text;
 if(/^\.\/[a-z0-9_\-./ %()]+\.(png|jpe?g|webp|gif|svg)$/i.test(text)&&!text.includes('..'))return text;
 try{const url=new URL(text);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}
}
// Event System navigation: the closest control in the pressed direction
// (Unity's automatic navigation). items: [{id,rect:{x,y,width,height}}].
export const navigationDirections=Object.freeze({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]});
export function navigateUi(items,currentId,direction){
 const list=(items||[]).filter(i=>i&&i.rect&&Number.isFinite(i.rect.x)&&Number.isFinite(i.rect.y));if(!list.length)return null;
 const centre=i=>[i.rect.x+i.rect.width/2,i.rect.y+i.rect.height/2],current=list.find(i=>i.id===currentId);
 if(!current)return list[0].id;
 const [dx,dy]=direction||[0,0],[cx,cy]=centre(current);let best=null,score=Infinity;
 for(const item of list){
  if(item===current)continue;const [x,y]=centre(item),along=(x-cx)*dx+(y-cy)*dy,across=Math.abs((x-cx)*dy-(y-cy)*dx);
  if(along<=1e-6)continue;
  const s=along+across*2.5;if(s<score){score=s;best=item}
 }
 return best?best.id:currentId;
}
export const activeEventSystem=entities=>(entities||[]).find(o=>o&&o.enabled!==false&&on(o.eventSystem))?.eventSystem||null;

// Shadow / Outline → CSS. Text gets text-shadow (the glyphs cast it); every other
// graphic gets drop-shadow, which follows sprites and rounded shapes. Returns
// empty strings when the object carries neither effect: nothing changes for it.
export function uiEffectStyle(entity,kind,scale=1){
 const rgba=c=>{const m=/^#([0-9a-f]{6})$/i.exec(String(c.effectColor||''))?.[1]||'000000';return 'rgba('+[0,2,4].map(i=>parseInt(m.slice(i,i+2),16)).join(',')+','+clamp(c.effectAlpha??.5,0,1)+')'};
 // Distances are in Canvas units: they follow the Canvas Scaler like the rest of the UI.
 const factor=Number.isFinite(scale)&&scale>0?scale:1,px=v=>Math.round(clamp(v,-64,64)*factor*100)/100+'px',offsets=[];
 // Unity's Y axis points up, the screen's points down.
 const shadow=entity?.uiShadow,outline=entity?.uiOutline;
 if(on(shadow))offsets.push([n(shadow.distanceX,1),-n(shadow.distanceY,-1),rgba(shadow)]);
 if(on(outline)){const x=Math.abs(n(outline.distanceX,1)),y=Math.abs(n(outline.distanceY,-1)),c=rgba(outline);offsets.push([x,y,c],[x,-y,c],[-x,y,c],[-x,-y,c])}
 if(!offsets.length)return {textShadow:'',filter:''};
 return kind==='text'?{textShadow:offsets.map(([x,y,c])=>px(x)+' '+px(y)+' 0 '+c).join(', '),filter:''}
  :{textShadow:'',filter:offsets.map(([x,y,c])=>'drop-shadow('+px(x)+' '+px(y)+' 0 '+c+')').join(' ')};
}

// Generic, north-up map in scene ground-plane metres (64 scene units per metre).
// Only explicitly selected entities appear; there is no genre, team or gameplay policy.
export function uiMinimapBounds(e={}){
 const x=n(e.mapMinX,-20),y=n(e.mapMinY,-20),right=n(e.mapMaxX,20),bottom=n(e.mapMaxY,20);
 return right>x&&bottom>y&&Number.isFinite(right-x)&&Number.isFinite(bottom-y)?{x,y,width:right-x,height:bottom-y}:null;
}
export function uiMinimapProject(e,x,y){
 const b=uiMinimapBounds(e);
 if(!b||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const u=(x-b.x)/b.width,v=(y-b.y)/b.height;
 return u>=0&&u<=1&&v>=0&&v<=1?{u,v}:null;
}
export function uiMinimapUnproject(e,u,v){
 const b=uiMinimapBounds(e);
 if(!b||![u,v].every(Number.isFinite)||u<0||u>1||v<0||v>1)return null;
 return {x:b.x+u*b.width,y:b.y+v*b.height};
}
export function uiMinimapTargetIds(e={}){
 const raw=typeof e.mapTargets==='string'?e.mapTargets.slice(0,2048).split(/[\s,;]+/):[];
 return [...new Set(raw.map(Number).filter(v=>Number.isSafeInteger(v)&&v>0))].slice(0,128);
}
export function uiMinimapMarkers(e,entities=[]){
 const ids=new Set(uiMinimapTargetIds(e));
 if(!ids.size)return [];
 const fallback=typeof e.mapMarkerColor==='string'&&/^#[0-9a-f]{6}$/i.test(e.mapMarkerColor)?e.mapMarkerColor:'#48cba9',out=[];
 for(const o of entities){
  if(!ids.has(o?.id)||o.enabled===false||o._sequenceDestroyed||o.visible===false)continue;
  const depth=e.mapPlane==='xz'?n(o.depth3d,n(o.h)):n(o.h);
  if(!Number.isFinite(o.x)||!Number.isFinite(o.y))continue;
  const p=uiMinimapProject(e,(o.x+n(o.w)/2)/64,(o.y+depth/2)/64);
  if(p)out.push({id:o.id,...p,color:fallback});
 }
 return out;
}
export function drawUiMinimapMarkers(ctx,e,r,markers){
 if(!(r.width>0&&r.height>0))return;
 const size=clamp(e.mapMarkerSize??6,2,24);
 ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.width,r.height);ctx.clip();
 for(const marker of markers){
  ctx.fillStyle=marker.color;ctx.beginPath();ctx.arc(r.x+marker.u*r.width,r.y+marker.v*r.height,size/2,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}

// A screen-space map click is converted through the inverse RectTransform rotation.
// World-space perspective picking is deliberately not inferred from a bounding box.
export function uiMinimapClickPoint(item,x,y){
 const e=item?.element,r=item?.rect;
 if(!e||e.kind!=='minimap'||e.mapInteractive!==true||e.interactable===false||item.interactable===false||item.blocksRaycasts===false||item.hiddenGraphic||item.world!=null||!r)return null;
 if(![x,y,r.x,r.y,r.width,r.height].every(Number.isFinite)||r.width<=0||r.height<=0)return null;
 const clip=item.clip;
 if(clip&&(clip.width<=0||clip.height<=0||x<clip.x||y<clip.y||x>clip.x+clip.width||y>clip.y+clip.height))return null;
 const cx=r.x+r.width/2,cy=r.y+r.height/2,angle=-n(r.rotation)*Math.PI/180;
 const dx=x-cx,dy=y-cy,cos=Math.cos(angle),sin=Math.sin(angle);
 const u=(dx*cos-dy*sin)/r.width+.5,v=(dx*sin+dy*cos)/r.height+.5;
 // Tolerate only floating-point roundoff at rotated edges.
 if(u< -1e-8||u>1+1e-8||v< -1e-8||v>1+1e-8)return null;
 return uiMinimapUnproject(e,clamp(u,0,1),clamp(v,0,1));
}
