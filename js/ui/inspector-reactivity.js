// Inspector presentation cache. Neither snapshots nor bindings write scene data.
const sessions=new WeakMap();let current=null;
const pathKey=path=>JSON.stringify(path);
export function inspectorSnapshot(objects){
 const values=new Map(),refs=new Map(),types=new Map(),paths=new WeakMap(),seen=new Set();
 const walk=(value,path)=>{
  const key=pathKey(path);
  types.set(key,Array.isArray(value)?'array':value===null?'null':typeof value);
  if(value===null||typeof value!=='object'){values.set(key,value);return}
  if(seen.has(value)){values.set(key,value);return}seen.add(value);refs.set(key,value);paths.set(value,path);
  if(Array.isArray(value)){
   // Collections change their editor's shape; keep them atomic. Runtime fields
   // of script instances and imported animation caches are not authored values.
   try{values.set(key,JSON.stringify(value,(name,item)=>name==='runtime'||name.startsWith('_')?undefined:item))}catch{values.set(key,value)}
   return;
  }
  const keys=Object.keys(value).filter(name=>name!=='runtime'&&!name.startsWith('_'));
  if(!keys.length)values.set(key,'{}');
  for(const name of keys)walk(value[name],[...path,name]);
 };
 objects.forEach((object,index)=>walk(object,[index]));return {values,refs,types,paths};
}
export function changedInspectorPaths(before,after){
 const changed=new Map();
 for(const key of new Set([...before.values.keys(),...after.values.keys()]))if(!Object.is(before.values.get(key),after.values.get(key))||before.values.has(key)!==after.values.has(key)||before.types.get(key)!==after.types.get(key))changed.set(key,{path:JSON.parse(key),replacement:false,structural:before.types.has(key)&&after.types.has(key)&&before.types.get(key)!==after.types.get(key)});
 for(const key of new Set([...before.refs.keys(),...after.refs.keys()]))if(before.refs.get(key)!==after.refs.get(key))changed.set(key,{path:JSON.parse(key),replacement:true,structural:before.refs.has(key)!==after.refs.has(key)});
 return [...changed.values()];
}
const typing=node=>node?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea');
function saveView(root){
 const node=root.contains(document.activeElement)?document.activeElement:null;
 const card=node?.closest('.inspector-component');
 return {scroll:root.scrollTop,node,key:node?.dataset.inspectorBinding,label:node?.getAttribute('aria-label'),card:card?.dataset.inspectorKey||card?.dataset.componentTitle,
  index:card?[...card.querySelectorAll('input,select,textarea,button')].indexOf(node):-1,
  draft:typing(node)&&node.dataset.inspectorDirty==='true'?node.value:undefined,
  start:node?.selectionStart,end:node?.selectionEnd,direction:node?.selectionDirection,validity:node?.validity?.customError?node.validationMessage:''};
}
function restoreView(root,saved,{draft=true}={}){
 root.scrollTop=saved.scroll;if(!saved.node||saved.node.isConnected)return;
 const controls=[...root.querySelectorAll('input,select,textarea,button')];
 let next=saved.key?controls.find(node=>node.dataset.inspectorBinding===saved.key):null;
 if(saved.key&&!next)return; // The original property or script no longer exists.
 const card=saved.card?[...root.querySelectorAll('.inspector-component')].find(card=>(card.dataset.inspectorKey||card.dataset.componentTitle)===saved.card):null;
 const scoped=card?[...card.querySelectorAll('input,select,textarea,button')]:controls;
 if(!next&&saved.label)next=scoped.find(node=>node.getAttribute('aria-label')===saved.label);
 if(!next&&card)next=scoped[saved.index];
 if(!next)return;
 if(draft&&saved.draft!==undefined&&typing(next)){next.value=saved.draft;next.dataset.inspectorDirty='true';next.setCustomValidity(saved.validity)}
 next.focus({preventScroll:true});try{if(saved.start!=null)next.setSelectionRange(saved.start,saved.end,saved.direction)}catch{}
}
function applyView(binding,stats){
 const node=binding.node;if(!node.isConnected)return false;
 if(node===document.activeElement&&typing(node))return true;
 let view;try{view=binding.read()}catch(error){
  if(node.dataset.inspectorRefreshError===undefined)binding.originalTitle=node.title;
  node.dataset.inspectorRefreshError=String(error?.message||error);node.title='Actualisation indisponible : '+node.dataset.inspectorRefreshError;
  stats.readErrors=(stats.readErrors||0)+1;return true;
 }
 if(node.dataset.inspectorRefreshError!==undefined){delete node.dataset.inspectorRefreshError;node.title=binding.originalTitle||''}
 if(view&&typeof view==='object'){
  for(const [key,value] of Object.entries(view)){
   if(key==='mixed'){node.closest('.inspector-multi-field')?.classList.toggle('inspector-mixed',value);continue}
   if(key==='ariaChecked'){if(node.getAttribute('aria-checked')!==value)node.setAttribute('aria-checked',value);continue}
   if(node[key]!==value){node[key]=value;stats.fieldWrites++}
  }
 }else if(node.type==='checkbox'){if(node.checked!==Boolean(view)){node.checked=Boolean(view);stats.fieldWrites++}}
 else if(node.value!==String(view??'')){node.value=String(view??'');stats.fieldWrites++}
 return true;
}
export function bindInspectorValue(node,target,key,read=()=>target[key]){
 if(!current)return;
 const base=current.snapshot.paths.get(target);if(!base)return;
 bindInspectorComputed(node,[[...base,key]],read);
}
export function bindInspectorComputed(node,paths,read){
 if(!current)return;
 const keys=paths.map(path=>path==='*'?'*':pathKey(path));node.dataset.inspectorBinding=keys.join('|');
 current.bindings.add({node,keys,read});
}
export function bindInspectorTargets(node,targets,read){
 if(!current)return;
 const paths=targets.map(({object,path})=>{const base=current.snapshot.paths.get(object);return base?[...base,...path]:null}).filter(Boolean);
 if(paths.length)bindInspectorComputed(node,paths,read);
}
// Rendering functions can own one card or a small structural section. A refresh
// runs their existing authoring UI, with the original live root and current data.
export function trackInspectorSection(root,properties,build,{dependencies=null}={}){
 if(!current||current.root!==root)return build();
 const old=new Set(root.children),result=build(),nodes=[...root.children].filter(node=>!old.has(node));
 if(nodes.length)current.sections.add({nodes,properties:new Set(properties),dependencies,signature:dependencies?.(),build:()=>trackInspectorSection(root,properties,build,{dependencies})});
 return result;
}
export function registerInspectorCard(root,node,build,{dependencies=null}={}){
 if(current?.root===root)current.sections.add({nodes:[node],properties:new Set(),dependencies,signature:dependencies?.(),build});
}
const flatKeys={
 Transform:['x','y','w','h','depth3d','elevation3d','rotation','rotationX3d','rotationZ3d','parentId','socket3d'],
 'Diagnostic physique 2D':['collider2d','rigidbody2d','joint2d','effector2d','controller2d'],
 'Mesh Renderer · Matériau':['color','colorCustomized','materialRoughness','materialMetallic','materialColors'],
 'Sprite Renderer':['color','skin','spriteRenderer2d','spriteDataUrl'],
 'Animator 2D':['animation','animationSpeed','animationPreview'],
 Light:['lightType','lightEnabled','lightColor','lightIntensity','lightRange','lightAngle','lightInnerAngle','lightDirectionMode','lightShadows','lightShadowStrength'],
 'Audio Source':['audioEnabled','audioClip','audioFileName','audioGain','audioRange','audioInterval','audioSpatial','audioSpatialBlend','audioSpatialModel','audioLoop','audioMinDistance','audioDoppler','audioMixerGroup']
};
const rebuildKeys=new Set(['type','assetId','model3dId','parentId','lightType','inspectorOrder']);
export function inspectorRenderStats(root=document.querySelector('#properties')){return {...sessions.get(root)?.stats}}
export function inspectorNeedsRebind(root,objects){
 const session=sessions.get(root),active=document.activeElement;
 if(!session||!root.contains(active)||!active.matches('input,select,textarea'))return false;
 if(objects.length!==session.objects.length||objects.some((object,index)=>object!==session.objects[index]))return true;
 const changes=changedInspectorPaths(session.snapshot,inspectorSnapshot(objects));
 // Rebind replaced data before another input event can use an old closure.
 return changes.some(change=>change.replacement)||changes.length>0&&![...session.bindings].some(binding=>binding.node===active);
}
export function pollInspectorBindings(root=document.querySelector('#properties')){
 const session=sessions.get(root);if(!session)return;
 for(const binding of session.bindings)if(!applyView(binding,session.stats))session.bindings.delete(binding);
}
export function renderReactiveInspector(root,{objects,key,dependencies='',onCards=()=>{},refreshDetails=()=>{},onChange=()=>{}},build){
 let session=sessions.get(root);
 if(!session){
  session={root,key:null,objects:[],snapshot:null,bindings:new Set(),sections:new Set(),stats:{fullBuilds:0,componentBuilds:0,fieldWrites:0,skipped:0}};sessions.set(root,session);
  root.addEventListener('input',event=>{if(typing(event.target))event.target.dataset.inspectorDirty='true'});
  root.addEventListener('change',event=>{if(event.target.dataset)delete event.target.dataset.inspectorDirty},true);
  root.addEventListener('focusout',()=>requestAnimationFrame(()=>pollInspectorBindings(root)));
 }
 const after=inspectorSnapshot(objects),sameObjects=objects.length===session.objects.length&&objects.every((object,index)=>object===session.objects[index]);
 const saved=saveView(root),sameKey=session.key===key,changes=session.snapshot?changedInspectorPaths(session.snapshot,after):[];
 let full=!sameKey||!sameObjects||session.dependencies!==dependencies||!root.childElementCount,updates=new Set();
 if(!full){
  for(const section of session.sections)if(section.dependencies&&section.nodes.some(node=>node.isConnected)&&section.signature!==section.dependencies())updates.add(section);
  for(const change of changes){
   const encoded=pathKey(change.path),property=change.path[1];
   const matchingBindings=change.replacement?[]:[...session.bindings].filter(binding=>binding.node.isConnected&&(binding.keys.includes(encoded)||binding.keys.includes('*'))),bound=matchingBindings.length>0;
   // A prefab override summary depends on every property, even fields updated
   // without rebuilding their card.
   const sections=[...session.sections].filter(section=>section.nodes.some(node=>node.isConnected)&&(
    section.properties.has('*')||section.properties.has(property)||section.nodes.some(node=>node.dataset.componentKey===property||(flatKeys[node.dataset.componentTitle]||[]).includes(property)||/calibr/i.test(node.dataset.componentTitle||'')&&['w','h','depth3d'].includes(property))));
   if(change.structural||rebuildKeys.has(property)||(!bound&&!sections.length)){full=true;break}
   for(const section of sections)if(!bound||section.properties.has('*')||!matchingBindings.some(binding=>section.nodes.some(node=>node.contains(binding.node))))updates.add(section);
  }
 }
 const previous=current;current=session;
 try{
  if(full){
   session.bindings.clear();session.sections.clear();session.snapshot=after;build();session.stats.fullBuilds++;
   session.key=key;session.dependencies=dependencies;session.objects=[...objects];session.snapshot=inspectorSnapshot(objects);
   if(sameKey)restoreView(root,saved,{draft:sameObjects});else root.scrollTop=0;
  }else{
   session.snapshot=after;
   for(const section of [...updates].sort((a,b)=>b.nodes.length-a.nodes.length||b.properties.size-a.properties.size)){
    if(!section.nodes.some(node=>node.isConnected))continue;
    const first=section.nodes.find(node=>node.isConnected),anchor=document.createComment('Inspector section');root.insertBefore(anchor,first);
    const opens=section.nodes.map(node=>node.open),metadata=section.nodes.map(node=>({...node.dataset}));
    for(const binding of session.bindings)if(section.nodes.some(node=>node.contains(binding.node)))session.bindings.delete(binding);
    for(const nested of session.sections)if(nested.nodes.some(node=>section.nodes.includes(node)))session.sections.delete(nested);
    section.nodes.forEach(node=>node.remove());const old=new Set(root.children);section.build();
    const nodes=[...root.children].filter(node=>!old.has(node));
    nodes.forEach((node,index)=>{for(const key of ['componentKey','inspectorKey'])if(!node.dataset[key]&&metadata[index]?.[key])node.dataset[key]=metadata[index][key];if(opens[index]!==undefined)node.open=opens[index];root.insertBefore(node,anchor)});anchor.remove();
    onCards(nodes.filter(node=>node.matches('.inspector-component')));session.stats.componentBuilds+=nodes.length;
   }
   pollInspectorBindings(root);if(updates.size)refreshDetails();if(changes.length)onChange();
   session.snapshot=inspectorSnapshot(objects);restoreView(root,saved);
   if(!changes.length&&!updates.size)session.stats.skipped++;
  }
 }finally{current=previous}
}
