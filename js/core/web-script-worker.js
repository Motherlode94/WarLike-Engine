// Runs ONLY inside a Worker created by the opaque-origin sandbox document.
// No editor objects, credentials, storage or network capabilities cross this boundary.
export function scriptWorkerMain(){
 const send=postMessage.bind(self),listen=addEventListener.bind(self),clone=structuredClone.bind(self),importCode=async source=>{const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));try{return await import(url)}finally{URL.revokeObjectURL(url)}};
 const readonly=value=>{if(value&&typeof value==='object'){for(const item of Object.values(value))readonly(item);Object.freeze(value)}return value};
 const callbacks={Awake:['Awake','awake'],Start:['Start','start'],OnEnable:['OnEnable','onEnable'],OnDisable:['OnDisable','onDisable'],FixedUpdate:['FixedUpdate','fixedUpdate'],Update:['Update','update'],LateUpdate:['LateUpdate','lateUpdate'],OnDestroy:['OnDestroy','onDestroy']};
 let entries=[],elapsed=0,fixed=0,commands=[],ctx,readonlyEntities;
 const safe=value=>{const text=JSON.stringify(value);if(text?.length>16384)throw Error('Champs limités à 16 Ko.');return JSON.parse(text)};
 const command=(entry,op,name,args)=>{if(commands.length>=1024)throw Error('1024 commandes maximum par image.');commands.push({index:entry.index,op,name,args:safe(args)})};
 const invoke=(entry,hook,cleanup=false)=>{
  if(entry.failed&&!cleanup)return;
  try{const method=callbacks[hook].map(k=>entry.module[k]).find(f=>typeof f==='function');if(method){const result=method(entry.binding);if(result?.then)throw Error('Callbacks synchrones requis.');}entry.fields=safe(entry.binding.fields)}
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
 const run=(entry,hook)=>{start(entry);if(entry.active){invoke(entry,hook);activation(entry)}};
 const dispose=entry=>{if(entry.destroyed)return;entry.destroyed=true;if(entry.active){entry.active=false;invoke(entry,'OnDisable',true)}if(entry.awakened)invoke(entry,'OnDestroy',true)};
 function bind(entry){
  const e=entry.entity,c=entry.component,three=ctx.mode==='3d';
  const position=()=>({x:(e.x||0)/64,y:three?e.elevation3d||0:(e.y||0)/64,z:three?(e.y||0)/64:0});
  const writePosition=value=>{if(!value||!['x','y','z'].every(k=>Number.isFinite(value[k])))throw Error('Position finie requise.');e.x=value.x*64;if(three){e.elevation3d=value.y;e.y=value.z*64}else e.y=value.y*64;command(entry,'write','transform.position',[value])};
  const action=(name,field)=>{if(typeof name!=='string')throw Error('Input action attend un nom entre guillemets.');return ctx.actionStates?.[e.id]?.[name]?.[field]===true};
  const b={entity:new Proxy(e,{get(target,key){const value=target[key];return value&&typeof value==='object'?readonly(clone(value)):value},set(target,key,value){command(entry,'entity',String(key),[value]);target[key]=value;return true},deleteProperty(){throw Error('Suppression de propriété interdite.')},defineProperty(){throw Error('Définition de propriété interdite.')}}),entities:readonlyEntities,fields:entry.fields,Time:{get deltaTime(){return entry.delta},get time(){return elapsed},fixedDeltaTime:.02},
   Input:{GetKey:key=>ctx.keys.includes(String(key).toLowerCase()),GetKeyDown:key=>ctx.pressedKeys.includes(String(key).toLowerCase()),GetAction:name=>action(name,'held'),GetActionDown:name=>action(name,'pressed'),GetActionUp:name=>action(name,'released')},
   Move:(x,y,z)=>{command(entry,'call','Move',[x,y,z]);e.x+=x*64;if(three){e.y+=z*64;e.elevation3d=(e.elevation3d||0)+y}else e.y+=y*64},
   Rotate:(...args)=>{command(entry,'call','Rotate',args);if(args.length===1)e.rotation=(e.rotation||0)+args[0];else{e.rotationX3d=(e.rotationX3d||0)+args[0];e[three?'rotation':'rotationY3d']=(e[three?'rotation':'rotationY3d']||0)+args[1];e[three?'rotationZ3d':'rotation']=(e[three?'rotationZ3d':'rotation']||0)+args[2]}},
   Log:value=>command(entry,'call','Log',[String(value).slice(0,4096)]),Get:key=>ctx.globals[key]??0,Set:(key,value)=>{ctx.globals[key]=value;command(entry,'call','Set',[key,value])},Signal:key=>command(entry,'call','Signal',[key]),
   GetComponent:key=>e[key]===undefined?undefined:readonly(clone(e[key])),get enabled(){return c.enabled!==false},set enabled(value){c.enabled=value;command(entry,'write','enabled',[value])},get isActiveAndEnabled(){return c.enabled!==false&&e.enabled!==false}};
  b.AI=Object.fromEntries(['Set','Faction','Target','Follow','Patrol','Stop'].map(method=>[method,(...args)=>command(entry,'call','AI.'+method,args)]));
  b.AI.Get=key=>{if(!ctx.aiReadableKeys.includes(key))throw Error('AI.Get : état inconnu.');const ai=e.ai||{},values={...ctx.aiDefaults,...ai,faction:ai.faction??'neutral',enabled:ai.enabled===true,state:ai.state||'idle',targetId:ai.targetId??0,followTargetId:ai.followTargetId??0,visible:ai.visible===true,detected:ai.detected===true,awareness:Number(ai.awareness)||0};return values[key]};
  b.Combat=Object.fromEntries(['Set','AimAt','Melee','Fire','Cast','Reload'].map(method=>[method,(...args)=>command(entry,'call','Combat.'+method,args)]));
  b.Combat.Get=key=>{const p=e.combatScriptProfiles?.[e.combatScriptMode]||e.combat||{},s=e.combatState||{},values={ammo:s.ammo??p.initialAmmo??12,reserve:s.reserve??p.initialReserve??48,mana:s.mana??p.initialMana??100,cooldown:s.cooldown??0,reloadRemaining:s.reloadRemaining??0,lastDamage:s.lastDamage??0,lastHitId:s.lastHitId??0,accepted:s.lastAccepted===true?1:0};if(!Object.hasOwn(values,key))throw Error('Combat.Get : état inconnu.');return values[key]};
  b.Animator=Object.fromEntries(['Play','CrossFade','SetSpeed','SetFloat','SetInteger','SetBool','SetTrigger','ResetTrigger'].map(method=>[method,(...args)=>command(entry,'call','Animator.'+method,args)]));
  // RTS extension: orders and economy are commands; reads come from this frame's snapshot.
  {const clean=text=>String(text??'').trim().replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,24)||'x',team=()=>String(e.aiFaction||(e.team??(e.ai?.enabled?'enemy':'player'))),key=resource=>'rts_'+clean(team())+'_'+clean(resource),stock=resource=>Math.max(0,Number(ctx.globals[key(resource)])||0);
   const teamOf=o=>String(o.aiFaction||(o.team??(o.ai?.enabled?'enemy':'player'))),techOf=(method,name)=>{if(typeof name!=='string'||!name.trim()||name.length>60)throw Error('RTS.'+method+' attend le nom d’une technologie entre guillemets.');const wanted=clean(name).toLowerCase(),tech=ctx.entities.find(o=>o.rtsTech&&o.rtsTech.enabled!==false&&clean(o.rtsTech.name).toLowerCase()===wanted&&teamOf(o)===team());if(!tech)throw Error('RTS.'+method+' : technologie « '+name+' » introuvable dans l’équipe '+team()+'.');return tech};
   b.RTS=Object.fromEntries(['AddResource','Train','CancelTraining','MoveTo','AttackMoveTo','Attack','Follow','Hold','Stop','Research','Build'].map(method=>[method,(...args)=>{
    // A wrong call is refused here, in the script that made it, before it is sent.
    if(method==='Research'){if(args.length!==1)throw Error('RTS.Research attend le nom d’une technologie.');techOf(method,args[0])}
    if(method==='Build'){if(!e.rtsBuilder||e.rtsBuilder.enabled===false)throw Error('RTS.Build : composant « RTS · Bâtisseur » requis.');if(args.length!==3||!Number.isInteger(args[0])||!Number.isFinite(args[1])||!Number.isFinite(args[2]))throw Error('RTS.Build attend l’ID du modèle, x et y.');const model=ctx.entities.find(o=>o.id===args[0]);if(!model?.rtsBuildable||model.rtsConstruction||teamOf(model)!==team())throw Error('RTS.Build : modèle constructible introuvable dans l’équipe '+team()+'.')}
    command(entry,'call','RTS.'+method,args);return null}]));
   Object.assign(b.RTS,{Team:team,Stock:resource=>stock(resource),Supply:()=>Number(ctx.globals[key('supply')])||0,SupplyCap:()=>Number(ctx.globals[key('supplyCap')])||0,Queue:()=>Math.max(0,Math.round(Number(e.rtsProduction?.queue)||0)),Progress:()=>Number(e.rtsProduction?.progress)||0,
    Pay:(resource,amount)=>{amount=Number(amount);if(!Number.isFinite(amount)||amount<0||stock(resource)<amount)return false;ctx.globals[key(resource)]=stock(resource)-amount;command(entry,'call','RTS.Pay',[resource,amount]);return true},
    // Technologies and construction: reads of this frame (Research and Build are commands above).
    HasTech:name=>!String(name??'').trim()||Number(ctx.globals['rts_'+clean(team())+'_tech_'+clean(name).toLowerCase()])>0,
    ResearchProgress:name=>{const tech=techOf('ResearchProgress',name);return tech.rtsTech.status==='done'?1:tech.rtsTech.status==='researching'?Math.max(0,Math.min(1,Number(tech.rtsTech.progress)||0)):0},
    IsBuilding:()=>Math.trunc(Number(e.rtsBuilder?.siteId)||0)>0,BuildProgress:()=>e.rtsConstruction?Math.max(0,Math.min(1,Number(e.rtsConstruction.progress)||0)):1});}
  // FPS extension: reads come from the `fps_*` variables of this frame's snapshot; the rest are commands.
  // A wrong command is refused here, in the script that made it, before it is sent.
  {const g=key=>ctx.globals[key],num=key=>Math.round(Number(g(key))||0),weapons=['assaultRifle','smg','pistol','shotgun','sniper'];
   const checks={AddAmmo:a=>a.length===1&&typeof a[0]==='number'&&Number.isFinite(a[0])&&Math.abs(a[0])<=9999||'attend un nombre de balles entre -9999 et 9999.',GiveWeapon:a=>a.length===1&&weapons.includes(a[0])||'attend une arme entre guillemets : '+weapons.join(', ')+'.',SwitchWeapon:a=>a.length===1&&Number.isInteger(a[0])&&a[0]>=1&&a[0]<=9||'attend le numéro de l’arme, de 1 à 9.',Reload:a=>!a.length||'n’attend aucun argument.',AddGrenades:a=>a.length===1&&Number.isInteger(a[0])&&Math.abs(a[0])<=99||'attend un nombre entier de grenades entre -99 et 99.',StartWaves:a=>!a.length||'n’attend aucun argument.'};
   b.FPS=Object.fromEntries(['AddAmmo','GiveWeapon','SwitchWeapon','Reload','AddGrenades','StartWaves'].map(method=>[method,(...args)=>{
    const valid=checks[method](args);if(valid!==true)throw Error('FPS.'+method+' '+valid);
    if(method==='StartWaves'){if(!ctx.entities.some(o=>o.fpsWaveSpawner))throw Error('FPS.StartWaves : aucun composant « FPS · Vagues d’ennemis » dans la scène.')}
    else if(method==='AddGrenades'&&g('fps_grenades')===undefined)throw Error('FPS.AddGrenades : le joueur n’a pas le composant « FPS · Grenades ».');
    else if(!(Number(g('fps_slots'))>0))throw Error('FPS.'+method+' : le joueur ne porte pas d’arme (composant « FPS · Arme » ou « FPS · Arsenal »).');
    command(entry,'call','FPS.'+method,args);if(method==='AddAmmo')ctx.globals.fps_reserve=Math.max(0,Math.min(9999,num('fps_reserve')+Math.round(args[0])));return null}]));
   Object.assign(b.FPS,{Ammo:()=>num('fps_ammo'),Reserve:()=>num('fps_reserve'),Magazine:()=>num('fps_magazine'),Weapon:()=>String(g('fps_weapon')||''),Slot:()=>num('fps_slot'),Weapons:()=>num('fps_slots'),Grenades:()=>num('fps_grenades'),
    HasWeapon:name=>{if(!weapons.includes(name))throw Error('FPS.HasWeapon attend une arme entre guillemets : '+weapons.join(', ')+'.');return String(g('fps_weapons')||'').split(';').includes(name)},Wave:()=>num('fps_wave'),Waves:()=>num('fps_waves'),EnemiesLeft:()=>num('fps_enemies'),Kills:()=>num('fps_kills'),WaveCountdown:()=>num('fps_wave_countdown')});}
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
  b.Particles=Object.fromEntries(['Play','Stop','Emit'].map(method=>[method,(...args)=>{command(entry,'call','Particles.'+method,args);return null}]));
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
    else if(type==='late')for(const e of live)run(e,'LateUpdate');
    else{
     for(const e of live)activation(e);for(const e of live)start(e);
     while(fixed>=.02-1e-8){fixed-=.02;for(const e of live){e.delta=.02;run(e,'FixedUpdate')}}
     for(const e of live){e.delta=payload.dt;run(e,'Update')}
    }
   }
   send({id,ok:true,commands,states:entries.map(e=>({index:e.index,fields:safe(e.fields),started:!!e.started,awakened:!!e.awakened,active:e.active===true&&!e.destroyed,error:e.error||''}))});
  }catch(error){send({id,ok:false,error:String(error.message||error).slice(0,1000)})}
 });
 send({ready:true});
}
