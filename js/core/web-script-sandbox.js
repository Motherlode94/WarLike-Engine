import {scriptWorkerMain} from './web-script-worker.js';
import {animatorScriptView,setAnimatorMoveHandler} from './animator-api.js';
import {authorizeScripts} from './script-trust.js';
import {pointerSnapshot,screenPositionOf,callPreviewFromJs} from './script-pointer-snapshot.js';
import {createScriptApi,scriptActionStates} from './war-script-runtime.js';
import {socketPoseSnapshot2d} from './script-api-sockets-2d.js';
import {tagsOf,cleanTag,MAX_TAGS_PER_OBJECT} from './object-tags.js';
import {assetStateView} from './script-api-prefab.js';

const scalars=['x','y','elevation3d','rotation','rotationX3d','rotationY3d','rotationZ3d','lightIntensity','enabled','visible','lightEnabled'];
const forbidden=new Set(['__proto__','constructor','prototype']);
// Calls that take a fourth argument (Unity's SetFloat damping, CrossFade layer and offset).
const FOUR_ARGUMENTS=new Set(['Socket.Attach','Animator.SetFloat','Animator.CrossFade','Animator.CrossFadeInFixedTime']);
export function boundedScriptData(value,limit=65536,{maxNodes=8192,maxKeys=2048}={}){
 let count=0;const seen=new Set();
 function visit(v,depth){if(++count>maxNodes||depth>10)throw Error('Données JS/TS trop complexes.');if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e8||typeof v==='string'&&v.length<=4096)return;if(!v||typeof v!=='object'||seen.has(v)||Object.keys(v).length>maxKeys)throw Error('Données JS/TS invalides.');seen.add(v);for(const [k,item] of Object.entries(v)){if(forbidden.has(k))throw Error('Champ JS/TS réservé.');visit(item,depth+1)}seen.delete(v)}
 visit(value,0);if(JSON.stringify(value).length>limit)throw Error('Données JS/TS trop volumineuses.');return value;
}
// Deliberately excludes asset blobs, project settings, credentials and source records.
function entitySnapshot(e,variantMode=null){const value={id:e.id,name:String(e.name||'').slice(0,200),type:String(e.type||'').slice(0,80)};for(const k of scalars)if(e[k]!==undefined)value[k]=e[k];for(const k of ['w','h','depth3d','rigidbody3d'])if(e[k]!==undefined)try{value[k]=structuredClone(boundedScriptData(e[k],8192))}catch{}if(e.animatorGraph&&Array.isArray(e.webScripts)&&e.webScripts.length)try{const view=animatorScriptView(e);if(view)value.animator=structuredClone(boundedScriptData(view,65536))}catch{}
 // Tags (Tags.Has, Tags.Count… read them in the worker): short cleaned names only, and whether the object is out of play.
 const tags=[...new Set(tagsOf(e).map(cleanTag).filter(Boolean))].slice(0,MAX_TAGS_PER_OBJECT);if(tags.length)value.tags=tags;if(e._sequenceDestroyed)value.destroyed=true;
 if(variantMode){const view=assetStateView(e,variantMode);if(view.states.length)value.assetStates=view}
 // Sprite Socket 2D (Socket.AttachedTo reads it in the worker): enabled and target only.
 if(e.socket2d&&typeof e.socket2d==='object')value.socket2d={enabled:e.socket2d.enabled!==false,targetId:Number.isSafeInteger(e.socket2d.targetId)?e.socket2d.targetId:null};return value}
export function validateScriptReply(reply,entries){
 if(!reply||!Array.isArray(reply.commands)||reply.commands.length>1024||!Array.isArray(reply.states)||reply.states.length>entries.length)throw Error('Réponse du sandbox invalide.');
 boundedScriptData(reply,Math.max(256*1024,entries.length*512),{maxNodes:8192+entries.length*16,maxKeys:Math.max(2048,entries.length)});const seen=new Set();
 for(const s of reply.states){if(!Number.isInteger(s.index)||!entries[s.index]||seen.has(s.index)||typeof s.error!=='string'||typeof s.started!=='boolean'||typeof s.awakened!=='boolean'||s.active!==undefined&&typeof s.active!=='boolean'||s.animatorMove!==undefined&&typeof s.animatorMove!=='boolean')throw Error('État du sandbox invalide.');seen.add(s.index);boundedScriptData(s.fields,16384)}
 const calls=new Set(['Move','Rotate','Log','Get','Set','Signal','gameObject.SetActive','Animator.Play','Animator.PlayInFixedTime','Animator.CrossFadeInFixedTime','Animator.SetLayerWeight','Animator.Rebind','Animator.SetFloat','Animator.SetInteger','Animator.SetBool','Animator.SetTrigger','Animator.ResetTrigger','Animator.CrossFade','Animator.SetSpeed','Animator.SetEnabled','Animator.SetApplyRootMotion','Animator.SetUpdateMode','Animator.SetCullingMode','Animator.SetKeepStateOnDisable','Animator.Update','Animator.SetIKPosition','Animator.SetIKPositionWeight','Animator.SetIKRotation','Animator.SetIKRotationWeight','Animator.SetIKHintPosition','Animator.SetIKHintPositionWeight','Animator.SetLookAtPosition','Animator.SetLookAtWeight','Animator.ApplyBuiltinRootMotion','Particles.Play','Particles.Stop','Particles.Emit','Tags.Add','Tags.Remove','Tags.SetActive','Materials.SetColor','Materials.Clear','Materials.ApplyPalette','AssetState.Set','Socket.Attach','Socket.Detach','Navigation.PreviewGroupDestination','Navigation.ConfirmGroupDestination','Navigation.CancelGroupDestination','Markers.Rings','Markers.Clear','Placement.Preview','Placement.Confirm','Placement.Cancel']);
 for(const c of reply.commands){if(!Number.isInteger(c.index)||!entries[c.index]||!Array.isArray(c.args)||c.args.length>(FOUR_ARGUMENTS.has(c.name)?4:3))throw Error('Commande JS/TS invalide.');if(c.op==='entity'){if(!scalars.includes(c.name)||c.args.length!==1)throw Error('Propriété JS/TS interdite : '+c.name);const value=c.args[0];if(['enabled','visible','lightEnabled'].includes(c.name)?typeof value!=='boolean':typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1e8)throw Error('Valeur JS/TS invalide.');}else if(c.op==='write'){if(!['enabled','transform.position'].includes(c.name)||c.args.length!==1)throw Error('Écriture JS/TS interdite.');}else if(c.op!=='call'||!calls.has(c.name))throw Error('Capacité JS/TS interdite.');}
 return reply;
}
/**
 * The executable sources the scripts question covers: those of the scene being prepared, and those of
 * every other scene of the game — so that it is asked once, at the start, not in the middle of the game
 * when a scene brings a script the first one did not have. A script of another scene that cannot be read
 * (TypeScript not compiled, missing source) is left out here; it is refused when its scene is prepared.
 */
export function scriptSourcesToAuthorize(ctx,entries,records){
 const project=ctx.project?.id||'',sources=entries.map(e=>({project,id:e.component.scriptId,source:e.source}));
 for(const scene of Array.isArray(ctx.project?.scenes)?ctx.project.scenes.slice(0,40):[])for(const entity of Array.isArray(scene?.entities)?scene.entities:[])for(const component of Array.isArray(entity?.webScripts)?entity.webScripts:[]){
  if(!component||component.enabled===false||entity.enabled===false)continue;
  try{const source=records(component,ctx.project);if(typeof source==='string'&&source.length<=1024*1024)sources.push({project,id:component.scriptId,source})}catch{}
 }
 return sources;
}
// The iframe has an opaque origin (NO allow-same-origin). Its Worker inherits a
// deny-by-default CSP. Only the private MessagePort reaches the editor.
function sandboxDocumentMain(){
 addEventListener('message',event=>{
  if(event.source!==parent||!event.ports[0])return;
  const port=event.ports[0],worker=new Worker(URL.createObjectURL(new Blob([event.data],{type:'text/javascript'})));let expected=null,ready=false,entryCount=0;
  const fail=()=>{worker.terminate();port.postMessage({fatal:'Message du Worker hors limites.'})};
  worker.onmessage=event=>{
   const data=event.data;if(data?.ready===true&&!ready){ready=true;port.postMessage({ready:true});return}
   if(expected===null||data?.id!==expected)return;
   // Bound the data BEFORE forwarding it across the editor boundary. Walk
   // incrementally; do not stringify an unbounded user-generated object.
   let count=0,total=0;const maxNodes=8192+entryCount*16,maxBytes=Math.max(262144,entryCount*512),maxKeys=Math.max(2048,entryCount);
   function valid(value,depth=0){
    if(++count>maxNodes||depth>10)return false;
    if(typeof value==='string'){total+=value.length+2;return value.length<=4096&&total<=maxBytes}
    if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)){total+=24;return total<=maxBytes}
    if(!value||typeof value!=='object'||Array.isArray(value)&&value.length>maxKeys||!Array.isArray(value)&&Object.getPrototypeOf(value)!==Object.prototype)return false;
    const keys=Object.keys(value);if(keys.length>maxKeys)return false;
    for(const key of keys){total+=key.length+4;if(total>maxBytes||['__proto__','constructor','prototype'].includes(key)||!valid(value[key],depth+1))return false}return true;
   }
   if(!valid(data)||JSON.stringify(data).length>maxBytes){fail();return}
   expected=null;port.postMessage(data);
  };
  worker.onerror=fail;
  port.onmessage=event=>{if(event.data.terminate){worker.terminate();port.close()}else{expected=event.data.id;if(event.data.type==='prepare')entryCount=Array.isArray(event.data.payload?.scripts)?event.data.payload.scripts.length:0;worker.postMessage(event.data)}};port.start();
 },{once:true});
}
const bootstrap='('+sandboxDocumentMain.toString()+')()';

export class IsolatedWebScripts{
 constructor(){this.entries=[];this.sequence=0;this.pending=null;this.generation=0;this.errors=[];this.active=false}
 // wasActive(component): the script was already running before this preparation (the game changed scene
 // and its object travelled). elapsed: the time already shown to the scripts by Time.time.
 async prepare(ctx,records,{wasActive=()=>false,elapsed=0}={}){
  this.stop();const generation=this.generation;this.ctx=ctx;this.elapsed=Number.isFinite(elapsed)&&elapsed>0?elapsed:0;
  const entries=[];
  for(const [entityIndex,e] of ctx.entities.entries())for(const c of e.webScripts||[])if(c.enabled!==false&&e.enabled!==false){entries.push({entity:e,component:c,entityIndex,source:records(c,ctx.project)})}
  if(!entries.length)return;
  for(const e of entries)if(typeof e.source!=='string'||e.source.length>1024*1024)throw Error('Script limité à 1 Mo.');
  await authorizeScripts(scriptSourcesToAuthorize(ctx,entries,records));
  if(generation!==this.generation)return;
  this.entries=entries;this.iframe=document.createElement('iframe');this.iframe.hidden=true;this.iframe.sandbox='allow-scripts';this.iframe.title='Scripts du jeu isolés';
  this.iframe.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"><script>${bootstrap}<\/script>`;
  const channel=new MessageChannel();this.port=channel.port1;
  const ready=new Promise((resolve,reject)=>{
   this.readyReject=reject;this.readyTimer=setTimeout(()=>reject(Error('Initialisation du sandbox expirée.')),5000);
   this.port.onmessage=event=>{const data=event.data;if(data?.ready){clearTimeout(this.readyTimer);this.readyReject=null;resolve();return}if(data?.fatal){this.fail(Error(data.fatal));return}const p=this.pending;if(!p||data?.id!==p.id)return;this.pending=null;clearTimeout(p.timer);if(data.ok!==true)p.reject(Error(String(data.error||'Script isolé interrompu.')));else p.resolve(data)};
  });
  this.iframe.onload=()=>this.iframe?.contentWindow.postMessage('('+scriptWorkerMain.toString()+')()','*',[channel.port2]);document.body.append(this.iframe);
  try{await ready;if(generation!==this.generation)return;const payload=this.snapshot();payload.scripts=entries.map((e,index)=>({index,entityIndex:e.entityIndex,source:e.source,enabled:e.component.enabled!==false,values:e.component.values||{},fields:e.component.runtime?.fields||{},started:e.component.runtime?.started===true,awakened:e.component.runtime?.awakened===true,active:wasActive(e.component)===true}));payload.elapsed=this.elapsed;const result=await this.request('prepare',payload,5000);if(generation===this.generation){this.apply(result);this.active=true}}catch(error){this.stop();throw error}
 }
 snapshot(dt=0){
  const variantMode=this.entries.some(s=>s.source.includes('AssetState'))?this.ctx.mode:null;
  return {actionStates:boundedScriptData(Object.fromEntries(this.entries.map(e=>[e.entity.id,scriptActionStates(e.entity,this.ctx)]))),mode:this.ctx.mode,dt,entities:this.ctx.entities.map(e=>entitySnapshot(e,variantMode)),sockets:socketPoseSnapshot2d(this.ctx.entities,this.ctx.mode),globals:structuredClone(boundedScriptData(this.ctx.globals||{},16384)),keys:[...(this.ctx.keys||[])],
   // The mouse and the screen position of tagged objects (script-pointer-snapshot.js): the Worker cannot read the page.
   pointer:pointerSnapshot(this.ctx),screens:Object.fromEntries(this.ctx.entities.filter(o=>Array.isArray(o.tags)&&o.tags.length).slice(0,2048).map(o=>[o.id,screenPositionOf(this.ctx,o)]).filter(([,q])=>q)),pressedKeys:[...(this.ctx.pressedKeys||[])],enabled:this.entries.map(e=>{const entity=this.ctx.entities.indexOf(e.entity);return entity>=0&&e.entity.webScripts?.includes(e.component)?{enabled:e.component.enabled!==false,entity}:null})}}
 // When the page itself was busy past the deadline (models loading at Play, a slow CI machine),
 // the timer fires late and the worker's answer may already be waiting behind it: the deadline is
 // then extended (3 times at most) instead of stopping a script that answered in time.
 // A real infinite loop is still stopped: its timer fires on time.
 request(type,payload,timeout=2000){if(this.pending)return Promise.reject(Error('Une image JS/TS est déjà en cours.'));return new Promise((resolve,reject)=>{const id=++this.sequence;let deadline=performance.now()+timeout,extensions=0;const pending={id,resolve,reject,timer:/** @type {any} */(0)};const check=()=>{const now=performance.now();if(now-deadline>250&&extensions<3){extensions++;deadline=now+timeout;pending.timer=setTimeout(check,timeout);return}if(this.pending===pending)this.pending=null;reject(Error('Délai JS/TS dépassé : Worker arrêté.'))};pending.timer=setTimeout(check,timeout);this.pending=pending;this.port.postMessage({id,type,payload})})}
 apply(reply){
  validateScriptReply(reply,this.entries);
  // A command the game refuses (dead target, missing component…) is the error of the script
  // that sent it, as in direct execution; it must not stop every other sandboxed script.
  const refused=new Map();
  for(const c of reply.commands){const e=this.entries[c.index];if((!this.ctx.entities.includes(e.entity)||!e.entity.webScripts?.includes(e.component))&&!(c.op==='call'&&['Set','Signal','Log'].includes(c.name)))continue;const api=createScriptApi(e.entity,this.ctx,{delta:this.dt||0,elapsed:0},e.component);if(c.op==='entity')e.entity[c.name]=c.args[0];else try{if(c.op==='write')api.write(c.name,c.args[0]);else if(c.name.startsWith('Navigation.')||c.name.startsWith('Markers.')||c.name.startsWith('Placement.'))callPreviewFromJs(e.entity,this.ctx,c.name,c.args);else api.call(c.name,c.args)}catch(error){if(!refused.has(c.index))refused.set(c.index,String(error?.message||error).slice(0,300))}}
  // Reported once per new message, then kept on the script (the worker reports no error for it).
  for(const [index,message] of refused){const entry=this.entries[index];if(entry.refused!==message){this.errors.push(message);if(this.errors.length>64)this.errors.shift();this.ctx.log?.(message,'error',entry.entity)}entry.refused=message;entry.component.runtime={...entry.component.runtime,error:message}}
  for(const state of reply.states){const kept=this.entries[state.index].refused,s=!state.error&&kept?{...state,error:kept}:state,c=this.entries[s.index].component;c.runtime={...c.runtime,fields:s.fields,started:s.started,awakened:s.awakened,error:s.error};this.entries[s.index].active=s.active===true;this.entries[s.index].animatorMove=s.active===true&&s.animatorMove===true;if(state.error){if(this.errors.at(-1)!==s.error){this.errors.push(s.error);if(this.errors.length>64)this.errors.shift();this.ctx.log?.(s.error,'error',this.entries[s.index].entity)}}}
  // Objects whose active JavaScript has OnAnimatorMove: their root motion is left to the script (read next frame).
  {const movers=new Set(this.entries.filter(e=>e.animatorMove).map(e=>e.entity));for(const o of this.animatorMovers||[])if(!movers.has(o))setAnimatorMoveHandler(o,'javascript',false);for(const o of movers)setAnimatorMoveHandler(o,'javascript',true);this.animatorMovers=movers;}
 }
 async phase(type,dt,ctx,{canApply=()=>true}={}){
  if(!this.active)return null;this.ctx=ctx;
  if(this.held){if(!canApply())return null;const ready=this.held;this.held=null;this.dt=ready.dt;this.apply(ready.reply);if(ready.type===type)return {dt:ready.dt,reused:true}}
  this.dt=Math.min(.1,Math.max(0,Number(dt)||0));const generation=this.generation;
  // The worker counts this time as soon as it receives the frame, applied or not.
  if(type==='update')this.elapsed=(this.elapsed||0)+this.dt;
  try{const reply=await this.request(type,this.snapshot(this.dt));if(generation!==this.generation)return null;validateScriptReply(reply,this.entries);if(!canApply()){this.held={type,dt:this.dt,reply,input:{keys:new Set(this.ctx.keys||[]),pressedKeys:new Set(this.ctx.pressedKeys||[]),previousKeys:new Set(this.ctx.previousKeys||[])}};return null}this.apply(reply);return {dt:this.dt,reused:false}}
  catch(error){if(generation===this.generation){this.fail(error);throw error}if(this.failure)throw this.failure;return null}
 }

 fail(error){this.failure=error;this.errors.push(error.message);for(const e of this.entries){e.component.runtime??={};e.component.runtime.error=error.message}this.stop()}
 stop(){for(const o of this.animatorMovers||[])setAnimatorMoveHandler(o,'javascript',false);this.animatorMovers=new Set();this.generation++;this.active=false;this.held=null;clearTimeout(this.readyTimer);this.readyReject?.(Error('Initialisation JS/TS annulée.'));this.readyReject=null;if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(Error('Image JS/TS annulée.'));this.pending=null}this.port?.postMessage({terminate:true});this.port?.close();this.iframe?.remove();this.port=null;this.iframe=null;this.entries=[];}
}
