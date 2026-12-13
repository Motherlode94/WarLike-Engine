// Runs ONLY inside a Worker created by the opaque-origin sandbox document.
// No editor objects, credentials, storage or network capabilities cross this boundary.
export function scriptWorkerMain(){
 const send=postMessage.bind(self),listen=addEventListener.bind(self),clone=structuredClone.bind(self),importCode=async source=>{const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));try{return await import(url)}finally{URL.revokeObjectURL(url)}};
 const readonly=value=>{if(value&&typeof value==='object'){for(const item of Object.values(value))readonly(item);Object.freeze(value)}return value};
 const callbacks={Awake:['Awake','awake'],Start:['Start','start'],OnEnable:['OnEnable','onEnable'],OnDisable:['OnDisable','onDisable'],FixedUpdate:['FixedUpdate','fixedUpdate'],Update:['Update','update'],LateUpdate:['LateUpdate','lateUpdate'],OnAnimatorMove:['OnAnimatorMove','onAnimatorMove'],OnAnimatorIK:['OnAnimatorIK','onAnimatorIK'],OnDestroy:['OnDestroy','onDestroy']};
 let entries=[],elapsed=0,fixed=0,commands=[],ctx,readonlyEntities;
 const safe=value=>{const text=JSON.stringify(value);if(text?.length>16384)throw Error('Champs limités à 16 Ko.');return JSON.parse(text)};
 const command=(entry,op,name,args)=>{if(commands.length>=1024)throw Error('1024 commandes maximum par image.');commands.push({index:entry.index,op,name,args:safe(args)})};
 const invoke=(entry,hook,cleanup=false,args=[])=>{
  if(entry.failed&&!cleanup)return;
  try{const method=callbacks[hook].map(k=>entry.module[k]).find(f=>typeof f==='function');if(method){const result=method(entry.binding,...args);if(result?.then)throw Error('Callbacks synchrones requis.');}entry.fields=safe(entry.binding.fields)}
  catch(error){entry.failed=true;entry.error=String(error.message||error).slice(0,1000)}
 };
 const activation=entry=>{
  if(entry.destroyed)return;
  const e=entry.entity,c=entry.component;
  if(!entry.awakened&&!entry.failed&&e.enabled!==false&&c.enabled!==false){entry.awakened=true;invoke(entry,'Awake')}
  for(let i=0;i<8;i++){const active=entry.awakened&&!entry.failed&&e.enabled!==false&&c.enabled!==false;if(active===entry.active)return;entry.active=active;invoke(entry,active?'OnEnable':'OnDisable',!active)}
  entry.failed=true;entry.error='OnEnable/OnDisable changent l’activation en boucle.';
 };
 const start=entry=>{activation(entry);if(entry.active&&!entry.started){entry.started=true;invoke(entry,'Start');activation(entry)}};
 const movesAnimator=entry=>typeof entry.module?.OnAnimatorMove==='function'||typeof entry.module?.onAnimatorMove==='function';
const run=(entry,hook,args=[])=>{start(entry);if(entry.active){invoke(entry,hook,false,args);activation(entry)}};
 const dispose=entry=>{if(entry.destroyed)return;entry.destroyed=true;if(entry.active){entry.active=false;invoke(entry,'OnDisable',true)}if(entry.awakened)invoke(entry,'OnDestroy',true)};
 /** Ids from objects or ids (scripts pass what FindObjectsWithTag gave them). */
 const ids=list=>{if(!Array.isArray(list))throw Error('Liste d’objets attendue.');return list.slice(0,128).map(o=>typeof o==='object'&&o?o.id:o).filter(Number.isSafeInteger)};
 function bind(entry){
  const e=entry.entity,c=entry.component,three=ctx.mode==='3d';
  const position=()=>({x:(e.x||0)/64,y:three?e.elevation3d||0:(e.y||0)/64,z:three?(e.y||0)/64:0});
  const writePosition=value=>{if(!value||!['x','y','z'].every(k=>Number.isFinite(value[k])))throw Error('Position finie requise.');e.x=value.x*64;if(three){e.elevation3d=value.y;e.y=value.z*64}else e.y=value.y*64;command(entry,'write','transform.position',[value])};
  const action=(name,field)=>{if(typeof name!=='string')throw Error('Input action attend un nom entre guillemets.');return ctx.actionStates?.[e.id]?.[name]?.[field]===true};
  const b={entity:new Proxy(e,{get(target,key){const value=target[key];return value&&typeof value==='object'?readonly(clone(value)):value},set(target,key,value){command(entry,'entity',String(key),[value]);target[key]=value;return true},deleteProperty(){throw Error('Suppression de propriété interdite.')},defineProperty(){throw Error('Définition de propriété interdite.')}}),entities:readonlyEntities,fields:entry.fields,Time:{get deltaTime(){return entry.delta},get time(){return elapsed},fixedDeltaTime:.02},
   Input:{GetKey:key=>ctx.keys.includes(String(key).toLowerCase()),GetKeyDown:key=>ctx.pressedKeys.includes(String(key).toLowerCase()),GetAction:name=>action(name,'held'),GetActionDown:name=>action(name,'pressed'),GetActionUp:name=>action(name,'released'),
    // The mouse (Unity numbers: 0 left, 1 right, 2 middle; screen pixels from the bottom-left) and the world point
    // under it — what C# gets from Camera.ScreenPointToRay + Physics.Raycast (null: nothing there).
    get mousePosition(){return {...(ctx.pointer?.position||{x:0,y:0,z:0})}},
    GetMouseButton:b=>!!ctx.pointer?.buttons.includes(Math.trunc(b)),GetMouseButtonDown:b=>!!ctx.pointer?.pressed.includes(Math.trunc(b)),GetMouseButtonUp:b=>!!ctx.pointer?.released.includes(Math.trunc(b)),
    GetMouseButtonDownPosition:b=>({...(ctx.pointer?.pressedAt?.[Math.trunc(b)]||{x:0,y:0,z:0})}),
    MouseGround:()=>ctx.pointer?.ground?{...ctx.pointer.ground}:null,MouseGroundAtPress:b=>{const q=ctx.pointer?.groundAt?.[Math.trunc(b)];return q?{...q}:null}},
   // Objects by tag (read-only snapshots) and their place on screen (a selection rectangle): Camera.WorldToScreenPoint.
   FindObjectsWithTag:tag=>ctx.entities.filter(o=>!o.destroyed&&Array.isArray(o.tags)&&o.tags.includes(String(tag))).map(o=>readonly(clone(o))),
   Camera:{ScreenPositionOf:target=>{const id=typeof target==='object'&&target?target.id:target,q=ctx.screens?.[id];return q?{...q}:null}},
   // FP.04 Destination Ghost Preview: the same calls as C#; run by the engine after this frame (one preview per object).
   Navigation:{PreviewGroupDestination:(units,center,shape='grid',spacing=1.5,forward={x:0,y:0,z:0})=>{command(entry,'call','Navigation.PreviewGroupDestination',[ids(units),{center,shape,spacing,forward}]);return null},
    ConfirmGroupDestination:()=>{command(entry,'call','Navigation.ConfirmGroupDestination',[]);return null},CancelGroupDestination:()=>{command(entry,'call','Navigation.CancelGroupDestination',[]);return null}},
   // FP.06 Placement Ghost Preview: a ghost of `source` at a point (green fits / red blocked), confirmed by the engine.
   Placement:{Preview:(source,position,rotation=null,grid=0,allowed=true)=>{const id=typeof source==='object'&&source?source.id:source;command(entry,'call','Placement.Preview',[id,{position,rotation,grid,allowed}]);return null},
    Confirm:()=>{command(entry,'call','Placement.Confirm',[]);return null},Cancel:()=>{command(entry,'call','Placement.Cancel',[]);return null}},
   Markers:{Rings:(units,color='#f2e3a0')=>{command(entry,'call','Markers.Rings',[ids(units),String(color)]);return null},Clear:()=>{command(entry,'call','Markers.Clear',[]);return null}},
   Move:(x,y,z)=>{command(entry,'call','Move',[x,y,z]);e.x+=x*64;if(three){e.y+=z*64;e.elevation3d=(e.elevation3d||0)+y}else e.y+=y*64},
   Rotate:(...args)=>{command(entry,'call','Rotate',args);if(args.length===1)e.rotation=(e.rotation||0)+args[0];else{e.rotationX3d=(e.rotationX3d||0)+args[0];e[three?'rotation':'rotationY3d']=(e[three?'rotation':'rotationY3d']||0)+args[1];e[three?'rotationZ3d':'rotation']=(e[three?'rotationZ3d':'rotation']||0)+args[2]}},
   Log:value=>command(entry,'call','Log',[String(value).slice(0,4096)]),Get:key=>ctx.globals[key]??0,Set:(key,value)=>{ctx.globals[key]=value;command(entry,'call','Set',[key,value])},Signal:key=>command(entry,'call','Signal',[key]),
   GetComponent:key=>e[key]===undefined?undefined:readonly(clone(e[key])),get enabled(){return c.enabled!==false},set enabled(value){c.enabled=value;command(entry,'write','enabled',[value])},get isActiveAndEnabled(){return c.enabled!==false&&e.enabled!==false}};
  // Animator: the same calls as C# and WarScript. Writes are commands run by the engine's single Animator dispatcher
  // (animator-api.js); reads answer from the view the engine computes each frame with that same module (e.animator).
  // A write that changes a readable value is mirrored at once, so it reads back in the same frame.
  {const view=()=>{if(!e.animator)throw Error('Composant Animator absent.');return e.animator};
   const crc=(()=>{const t=new Int32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c}return t})();
   const hash=text=>{let c=-1;for(const byte of new TextEncoder().encode(String(text??'')))c=crc[(c^byte)&255]^(c>>>8);return (c^-1)>>>6};
   const layer=(method,value)=>{const v=view(),i=value===undefined?0:Math.trunc(Number(value));if(!Number.isFinite(i)||!v.layers[i])throw Error('Animator.'+method+' : couche '+value+' absente.');return v.layers[i]};
   const param=(method,key)=>{const v=view();if(typeof key==='number'){const name=v.parameterHashes[String(key|0)];if(!name)throw Error('Paramètre Animator absent pour ce hash.');return name}if(typeof key!=='string'||!key||key.length>80||['__proto__','prototype','constructor'].includes(key))throw Error('Nom de variable ou de signal invalide.');return key};
   const send=(method,args)=>{command(entry,'call','Animator.'+method,args);return null};
   const damped=(name,target,time,delta)=>{const v=view(),current=Number(v.parameters[name])||0,velocity=Number(v.damp[name])||0,omega=2/time,x=omega*delta,exp=1/(1+x+.48*x*x+.235*x*x*x),change=current-target,temp=(velocity+omega*change)*delta;let next=target+(change+temp)*exp;v.damp[name]=(velocity-omega*temp)*exp;if((target-current>0)===(next>target)){next=target;v.damp[name]=0}return next};
   const copy=value=>JSON.parse(JSON.stringify(value));const ikMirror={};
   b.Animator={
    StringToHash:text=>hash(text),
    Play:(...args)=>send('Play',args),CrossFade:(...args)=>send('CrossFade',args),PlayInFixedTime:(...args)=>send('PlayInFixedTime',args),CrossFadeInFixedTime:(...args)=>send('CrossFadeInFixedTime',args),Rebind:()=>send('Rebind',[]),
    SetFloat:(...args)=>{const name=param('SetFloat',args[0]);if(typeof args[1]==='number'&&Number.isFinite(args[1]))view().parameters[name]=args.length===4&&args[2]>0&&args[3]>0?damped(name,args[1],args[2],args[3]):args[1];return send('SetFloat',args)},
    SetInteger:(...args)=>{const name=param('SetInteger',args[0]);if(Number.isInteger(args[1]))view().parameters[name]=args[1];return send('SetInteger',args)},
    SetBool:(...args)=>{const name=param('SetBool',args[0]);if(typeof args[1]==='boolean')view().parameters[name]=args[1];return send('SetBool',args)},
    SetTrigger:(...args)=>{view().parameters[param('SetTrigger',args[0])]=true;return send('SetTrigger',args)},
    ResetTrigger:(...args)=>{view().parameters[param('ResetTrigger',args[0])]=false;return send('ResetTrigger',args)},
    GetFloat:key=>Number(view().parameters[param('GetFloat',key)])||0,
    GetInteger:key=>Math.trunc(Number(view().parameters[param('GetInteger',key)])||0),
    GetBool:key=>view().parameters[param('GetBool',key)]===true,
    GetParameterCount:()=>view().parameterCount,
    GetParameter:i=>{const info=view().parametersInfo[Math.trunc(Number(i))];if(!info)throw Error('Animator.GetParameter : paramètre '+i+' absent.');return copy(info)},
    GetParameters:()=>copy(view().parametersInfo),
    GetCurrentClipInfo:l=>copy(layer('GetCurrentClipInfo',l).currentClips),GetNextClipInfo:l=>copy(layer('GetNextClipInfo',l).nextClips),
    GetCurrentClipInfoCount:l=>layer('GetCurrentClipInfoCount',l).currentClips.length,GetNextClipInfoCount:l=>layer('GetNextClipInfoCount',l).nextClips.length,
    HasState:(l,key)=>{const L=view().layers[Math.trunc(Number(l))];return !!L&&L.stateHashes.includes(typeof key==='number'?key|0:hash(key))},
    GetCurrentStateInfo:l=>copy(layer('GetCurrentStateInfo',l).current),
    GetNextStateInfo:l=>copy(layer('GetNextStateInfo',l).next),
    GetTransitionInfo:l=>copy(layer('GetTransitionInfo',l).transition),
    IsInTransition:l=>layer('IsInTransition',l).inTransition,
    IsName:name=>{const v=view();if(typeof name!=='string')throw Error('Animator.IsName attend un nom d’état.');return !!v.stateId&&(v.stateId===name||v.stateName===name)},
    GetNormalizedTime:()=>view().normalizedTime,
    GetLayerCount:()=>view().layers.length,
    GetLayerName:i=>view().layers[Math.trunc(Number(i))]?.name??'',
    GetLayerIndex:name=>view().layers.findIndex(L=>L.name===String(name)),
    GetLayerWeight:i=>{const i0=Math.trunc(Number(i));return i0===0?1:view().layers[i0]?.weight??0},
    SetLayerWeight:(i,w)=>{const L=view().layers[Math.trunc(Number(i))];if(L&&Math.trunc(Number(i))>0&&Number.isFinite(w))L.weight=Math.max(0,Math.min(1,w));return send('SetLayerWeight',[i,w])},
    GetSpeed:()=>view().speed,
    // IK (in OnAnimatorIK): commands for the engine, mirrored here so the script reads back what it set this frame.
    ...Object.fromEntries(['SetIKPosition','SetIKPositionWeight','SetIKRotation','SetIKRotationWeight','SetIKHintPosition','SetIKHintPositionWeight'].map(m=>[m,(goal,value)=>{(ikMirror[m.replace('Set','')]??={})[typeof goal==='object'&&goal?goal.value:goal]=copy(value);return send(m,[goal,value])}])),
    ...Object.fromEntries([['GetIKPosition',{x:0,y:0,z:0}],['GetIKPositionWeight',0],['GetIKRotation',{x:0,y:0,z:0,w:1}],['GetIKRotationWeight',0],['GetIKHintPosition',{x:0,y:0,z:0}],['GetIKHintPositionWeight',0]].map(([m,zero])=>[m,goal=>copy(ikMirror[m.replace('Get','')]?.[typeof goal==='object'&&goal?goal.value:goal]??zero)])),
    SetLookAtPosition:p=>send('SetLookAtPosition',[p]),SetLookAtWeight:(...args)=>send('SetLookAtWeight',args),
    GetDeltaPosition:()=>copy(view().rootMotion.deltaPosition),GetDeltaRotation:()=>copy(view().rootMotion.deltaRotation),
    GetVelocity:()=>copy(view().rootMotion.velocity),GetAngularVelocity:()=>copy(view().rootMotion.angularVelocity),
    ApplyBuiltinRootMotion:()=>send('ApplyBuiltinRootMotion',[]),
    GetEnabled:()=>view().enabled,SetEnabled:value=>{if(typeof value==='boolean')view().enabled=value;return send('SetEnabled',[value])},
    GetApplyRootMotion:()=>view().applyRootMotion,SetApplyRootMotion:value=>send('SetApplyRootMotion',[value]),
    GetUpdateMode:()=>view().updateMode,SetUpdateMode:value=>{if(value==='Normal'||value==='AnimatePhysics'||value==='UnscaledTime')view().updateMode=value;return send('SetUpdateMode',[value])},
    GetCullingMode:()=>view().cullingMode,SetCullingMode:value=>{if(['AlwaysAnimate','CullUpdateTransforms','CullCompletely'].includes(value))view().cullingMode=value;return send('SetCullingMode',[value])},
    GetKeepStateOnDisable:()=>view().keepStateOnDisable,SetKeepStateOnDisable:value=>{if(typeof value==='boolean')view().keepStateOnDisable=value;return send('SetKeepStateOnDisable',[value])},
    Update:dt=>send('Update',[dt]),
    SetSpeed:(...args)=>{if(Number.isFinite(args[0])&&args[0]>=0&&args[0]<=10)view().speed=args[0];return send('SetSpeed',args)}};}
  // Tags as groups: reads come from this frame's snapshot; Add, Remove and SetActive are commands,
  // mirrored on the snapshot so the rest of the frame sees them. A wrong call is refused here.
  {const reserved=['__proto__','prototype','constructor'],tagsOf=o=>Array.isArray(o?.tags)?o.tags:[];
   const tagName=(method,value)=>{const tag=typeof value==='string'?value.trim().slice(0,60):'';if(!tag||reserved.includes(tag))throw Error('Tags.'+method+' attend un nom de tag entre guillemets.');return tag};
   const one=(method,args)=>{if(args.length!==1)throw Error('Tags.'+method+' attend un tag.');return tagName(method,args[0])};
   b.Tags={Has:(...args)=>tagsOf(e).includes(one('Has',args)),
    Count:(...args)=>{const tag=one('Count',args);return ctx.entities.filter(o=>tagsOf(o).includes(tag)&&o.enabled!==false&&!o.destroyed).length},
    Add:(...args)=>{const tag=one('Add',args),tags=tagsOf(e);if(!tags.includes(tag)&&tags.length<16)e.tags=[...tags,tag];command(entry,'call','Tags.Add',[tag]);return null},
    Remove:(...args)=>{const tag=one('Remove',args);if(tagsOf(e).includes(tag))e.tags=tagsOf(e).filter(t=>t!==tag);command(entry,'call','Tags.Remove',[tag]);return null},
    SetActive:(...args)=>{if(args.length!==2||typeof args[1]!=='boolean')throw Error('Tags.SetActive attend un tag et true ou false.');const tag=tagName('SetActive',args[0]);for(const o of ctx.entities.filter(o=>tagsOf(o).includes(tag)&&!o.destroyed).slice(0,256))o.enabled=args[1];command(entry,'call','Tags.SetActive',[tag,args[1]]);return null}};}
  {const obj=id=>{if(!Number.isSafeInteger(id)||id<1)throw Error('Identifiant d’objet attendu.');const o=ctx.entities.find(x=>x.id===id&&!x.destroyed);if(!o)throw Error('Objet introuvable.');return o};
   b.AssetState={Get:(...args)=>{if(args.length!==1)throw Error('AssetState.Get(id) attendu.');return obj(args[0]).assetStates?.current||''},
    Has:(...args)=>{if(args.length!==2||typeof args[1]!=='string')throw Error('AssetState.Has(id, état) attendu.');return obj(args[0]).assetStates?.states.includes(args[1])??false},
    Set:(...args)=>{if(args.length!==2||!['master','damagedLight','damaged'].includes(args[1]))throw Error('AssetState.Set(id, état) attendu.');const o=obj(args[0]),view=o.assetStates;if(!view?.states.includes(args[1]))throw Error('Variante visuelle non déclarée.');if(view.current===args[1])return null;if(!view.writable)throw Error('Un enfant visuel indépendant est requis.');view.current=args[1];command(entry,'call','AssetState.Set',args);return null}};}
  b.Particles=Object.fromEntries(['Play','Stop','Emit'].map(method=>[method,(...args)=>{command(entry,'call','Particles.'+method,args);return null}]));
  // Colours per material of this object's model: commands, checked again by the engine.
  b.Materials=Object.fromEntries(['SetColor','Clear','ApplyPalette'].map(method=>[method,(...args)=>{if(args.length>2||args.some(a=>typeof a!=='string'||a.length>80))throw Error('Materials.'+method+' attend des textes courts (nom de matériau, couleur "#rrggbb").');command(entry,'call','Materials.'+method,args);return null}]));
  // Sprite Sockets 2D: poses read from this frame's snapshot (ctx.sockets), Attach / Detach sent as commands
  // (the engine checks them again) and mirrored on the snapshot. Same calls and errors as WarScript.
  {const id=v=>{if(!Number.isSafeInteger(v)||v<1)throw Error('Identifiant d’objet attendu (entier positif).');return v};
   const nm=v=>{if(typeof v!=='string'||!v.trim()||v.length>40)throw Error('Nom de socket attendu (texte, 40 caractères au plus).');return v.trim()};
   const obj=v=>{const o=ctx.entities.find(x=>x.id===id(v));if(!o||o.destroyed)throw Error('Objet '+v+' introuvable ou détruit.');return o};
   const two=(m,a)=>{if(ctx.mode!=='2d')throw Error('Les sockets de sprite sont un outil 2D (pour la 3D : Bone Socket).');if(a.length!==2)throw Error('Socket.'+m+' attend (targetId, nom).');obj(a[0]);return ctx.sockets?.[a[0]]?.[nm(a[1])]??null};
   const pose=(m,a)=>{const p=two(m,a);if(!p)throw Error('Socket « '+a[1]+' » absent de l’image affichée de l’objet '+a[0]+' (Socket.Exists le vérifie).');return p};
   const attached=new Map();
   b.Socket={Exists:(...a)=>two('Exists',a)!==null,Position:(...a)=>{const p=pose('Position',a);return {x:p.x/64,y:p.y/64,z:0}},X:(...a)=>pose('X',a).x/64,Y:(...a)=>pose('Y',a).y/64,Rotation:(...a)=>pose('Rotation',a).angle,
    Names:(...a)=>{if(a.length!==1)throw Error('Socket.Names attend (targetId).');obj(a[0]);return Object.keys(ctx.sockets?.[a[0]]||{})},
    Attach:(...a)=>{if(a.length!==3&&a.length!==4)throw Error('Socket.Attach attend (objectId, targetId, nom) ou (objectId, targetId, nom, rotationOffset).');obj(a[0]);obj(a[1]);const n=nm(a[2]);
     if(a[0]===a[1])throw Error('Un objet ne peut pas suivre son propre socket.');if(!Object.hasOwn(ctx.sockets?.[a[1]]||{},n))throw Error('La feuille de sprites de l’objet '+a[1]+' n’a pas de socket « '+n+' ».');
     if(a.length===4&&!Number.isFinite(a[3]))throw Error('rotationOffset : nombre attendu.');attached.set(a[0],a[1]);command(entry,'call','Socket.Attach',a.map(v=>typeof v==='string'?n:v));return null},
    Detach:(...a)=>{if(a.length!==1)throw Error('Socket.Detach attend (objectId).');obj(a[0]);attached.set(a[0],0);command(entry,'call','Socket.Detach',[a[0]]);return null},
    AttachedTo:(...a)=>{if(a.length!==1)throw Error('Socket.AttachedTo attend (objectId).');const o=obj(a[0]);if(attached.has(a[0]))return attached.get(a[0]);const c=o.socket2d;return c&&c.enabled!==false&&Number.isSafeInteger(c.targetId)?c.targetId:0}};}
  b.gameObject={get name(){return String(e.name||'')},get activeSelf(){return e.enabled!==false||e._inactiveByParent===true},get activeInHierarchy(){return e.enabled!==false},SetActive:value=>{e.enabled=value;command(entry,'call','gameObject.SetActive',[value])}};
  b.transform={get position(){return position()},set position(value){writePosition(value)},Translate:b.Move,Rotate:b.Rotate};
  entry.binding=b;
 }
 listen('message',async event=>{
  const {id,type,payload}=event.data;
  try{
   commands=[];
   if(type==='prepare'){
    // The clock goes on when the scripts are prepared again in the middle of a game (a change of scene).
    ctx=payload;readonlyEntities=readonly(clone(ctx.entities));entries=[];elapsed=Number.isFinite(payload.elapsed)&&payload.elapsed>0?payload.elapsed:0;fixed=0;const modules=new Map();
    for(const item of ctx.scripts){
     if(!modules.has(item.source))modules.set(item.source,importCode(item.source));const module=await modules.get(item.source);
     if(!Object.values(callbacks).flat().some(k=>typeof module[k]==='function'))throw Error('Exporte au moins un callback du cycle de vie.');
     for(const names of Object.values(callbacks))for(const k of names)if(module[k]!=null&&(typeof module[k]!=='function'||module[k].constructor.name==='AsyncFunction'))throw Error(k+' doit être une fonction synchrone.');
     const entry={...item,module,entity:ctx.entities[item.entityIndex],component:{enabled:item.enabled},fields:safe(item.awakened||item.started?item.fields:{...(module.fields||{}),...item.values}),
      // A script that was already running (a persistent object arriving in a new scene) is not enabled a second time.
      active:item.active===true&&item.awakened===true,failed:false,delta:0};bind(entry);entries.push(entry);
    }
   }else{
    ctx=payload;readonlyEntities=readonly(clone(ctx.entities));elapsed+=type==='update'?payload.dt:0;fixed+=type==='update'?payload.dt:0;
    // The game says which object each script is on, by its place in this frame's list: an ID is not enough,
    // an object may change ID (a persistent object arriving in a scene where its ID is taken).
    for(const entry of entries){const info=ctx.enabled[entry.index],incoming=!info?null:Number.isInteger(info.entity)?ctx.entities[info.entity]:ctx.entities.find(e=>e.id===entry.entity.id);if(!incoming){dispose(entry);continue}entry.entity=incoming;entry.component.enabled=info.enabled;entry.delta=payload.dt;bind(entry)}
    const live=entries.filter(e=>!e.destroyed);
    if(type==='stop')for(const e of live)dispose(e);
    // OnAnimatorMove after the animation step (this frame's root motion is in the view), every script's before any LateUpdate.
    // Then OnAnimatorIK(layerIndex) for the base layer and the « IK Pass » layers, before LateUpdate (Unity's order).
    else if(type==='late'){for(const e of live)if(e.entity?.animator&&movesAnimator(e))run(e,'OnAnimatorMove');for(const e of live)if(e.entity?.animator&&(typeof e.module?.OnAnimatorIK==='function'||typeof e.module?.onAnimatorIK==='function'))for(const layer of e.entity.animator.ikLayers||[0])run(e,'OnAnimatorIK',[layer]);for(const e of live)run(e,'LateUpdate')}
    else{
     for(const e of live)activation(e);for(const e of live)start(e);
     while(fixed>=.02-1e-8){fixed-=.02;for(const e of live){e.delta=.02;run(e,'FixedUpdate')}}
     for(const e of live){e.delta=payload.dt;run(e,'Update')}
    }
   }
   send({id,ok:true,commands,states:entries.map(e=>({index:e.index,fields:safe(e.fields),started:!!e.started,awakened:!!e.awakened,active:e.active===true&&!e.destroyed,animatorMove:movesAnimator(e),error:e.error||''}))});
  }catch(error){send({id,ok:false,error:String(error.message||error).slice(0,1000)})}
 });
 send({ready:true});
}
