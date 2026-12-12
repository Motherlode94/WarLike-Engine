import {scriptHost} from './script-host.js';
// Entity-scoped input bindings, shared by player and vehicle controllers.
// Bindings are data-only and serializable; legacy controls remain the default.
export const inputActionDefaults=Object.freeze({
 forward:'w,z,arrowup',backward:'s,arrowdown',left:'a,q,arrowleft',right:'d,arrowright',
 sprint:'shift',jump:'space',dodge:'control',interact:'e',handbrake:'space',crouch:'control,c',flashlight:'l'
});
const targets=Object.freeze({
 forward:'w',backward:'s',left:'a',right:'d',sprint:'shift',
 jump:'space',dodge:'control',interact:'e',handbrake:'space',crouch:'c',flashlight:'l'
});
const validKey=/^(?:[a-z0-9]|arrow(?:up|down|left|right)|space|shift|control|alt|enter|tab|escape|f[1-9]|f1[0-2])$/;
const validToken=key=>validKey.test(key)||/^gamepad[0-3]:(?:button(?:[0-9]|1[0-6])|axis[0-3](?:negative|positive))$/.test(key);
// Explicit native fields win; old custom actions keep their binding when a name becomes built-in.
const bindingFor=(config,action)=>config?.[action]??(Object.hasOwn(config?.customActions??{},action)?config.customActions[action]:inputActionDefaults[action]);
const parseKeys=value=>String(value??'').split(',').map(key=>key.trim().toLowerCase()).filter(Boolean);
const aliases=key=>key==='space'?['space',' ']:[key];
export const defaultInputActions=()=>({enabled:true,replaceDefaults:false,...inputActionDefaults});
export function inspectInputActions(config){
 if(!config||typeof config!=='object'||Array.isArray(config))return ['Input Actions : configuration invalide.'];
 const errors=[];
 for(const [action,value] of Object.entries(inputActionDefaults)){
  const keys=parseKeys(bindingFor(config,action)??value);
  if(!keys.length||keys.length>8||keys.some(key=>!validToken(key)))errors.push('Input Actions : touche invalide pour '+action);
 }
 if(config.replaceDefaults!==undefined&&typeof config.replaceDefaults!=='boolean')errors.push('Input Actions : replaceDefaults doit être booléen.');
 return errors;
}
export function resolveInputKeys(owner,rawKeys,{context='player'}={}){
 if(!owner?.inputActions||owner.inputActions.enabled===false||inspectInputActions(owner.inputActions).length)return rawKeys;
 const bindings=owner.inputActions;
 const keys=new Set(rawKeys instanceof Set?rawKeys:Array.isArray(rawKeys)?rawKeys:[]);
 const sourceKeys=new Set(keys);
 const active=context==='vehicle'?['forward','backward','left','right','handbrake','interact']:['forward','backward','left','right','sprint','jump','dodge','interact','crouch','flashlight'];
 // Replace defaults only in this controller's projected view, not globally.
 if(bindings.replaceDefaults){
  for(const action of active)for(const key of parseKeys(inputActionDefaults[action]))for(const alias of aliases(key))keys.delete(alias);
 }
 for(const action of active){
  const values=parseKeys(bindingFor(bindings,action));
  if(values.some(key=>aliases(key).some(alias=>sourceKeys.has(alias))))keys.add(targets[action]);
 }
 return keys;
}

 // Named action queries use the same bindings as native controller projection.
 // Gamepad tokens are supplied by the caller's input adapter, not polled here.
export function inputActionPressed(owner,action,rawKeys){
 if(typeof action!=='string'||!(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/).test(action))return false;
 const keys=new Set(rawKeys instanceof Set||Array.isArray(rawKeys)?rawKeys:[]);
 const config=owner?.inputActions;
 if(config?.enabled===false)return false;
 const builtin=Object.hasOwn(inputActionDefaults,action);
 const value=builtin?bindingFor(config,action):
   (Object.hasOwn(config?.customActions??{},action)?config.customActions[action]:null);
 const tokens=parseKeys(value);
 if(!tokens.length||tokens.length>8||tokens.some(k=>!validToken(k)))return false;
 return tokens.some(k=>aliases(k).some(alias=>keys.has(alias)));
}
export function inputActionState(owner,action,current,previous){
 const held=inputActionPressed(owner,action,current),wasHeld=inputActionPressed(owner,action,previous);
 return {held,pressed:held&&!wasHeld,released:!held&&wasHeld};
}

// Authored actions take priority over legacy global I/J menu shortcuts.
export function authoredInputKey(owner,key){
 const config=owner?.inputActions;if(!config||config.enabled===false||inspectInputActions(config).length)return false;
 return [...Object.keys(inputActionDefaults),...Object.keys(config.customActions||{})].some(name=>inputActionPressed(owner,name,[String(key).toLowerCase()]));
}
export function inputActionHint(owner,action){
 const config=owner?.inputActions,valid=config&&config.enabled!==false&&!inspectInputActions(config).length;
 const key=parseKeys(valid?bindingFor(config,action):inputActionDefaults[action])[0];
 if(!key)return '—';
 const labels={space:'Espace',shift:'Maj',control:'Ctrl',alt:'Alt',enter:'Entrée',escape:'Échap',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→'};
 const pad=key.match(/^gamepad([0-3]):(button([0-9]+)|axis([0-3])(negative|positive))$/);
 if(pad)return 'Manette '+(Number(pad[1])+1)+' · '+(pad[3]!=null?'bouton '+(Number(pad[3])+1):'axe '+(Number(pad[4])+1)+(pad[5]==='negative'?'−':'+'));
 return labels[key]||key.toUpperCase();
}

// Presets are ordinary Input Actions components: editable and serialized with actors.
export const gameInputProfiles=Object.freeze({
 azerty:Object.freeze({forward:'z,arrowup',backward:'s,arrowdown',left:'q,arrowleft',right:'d,arrowright'}),
 gamepad:Object.freeze({forward:'w,z,arrowup,gamepad0:axis1negative',backward:'s,arrowdown,gamepad0:axis1positive',left:'a,q,arrowleft,gamepad0:axis0negative',right:'d,arrowright,gamepad0:axis0positive'}),
 qwerty:Object.freeze({forward:'w,arrowup',backward:'s,arrowdown',left:'a,arrowleft',right:'d,arrowright'})
});
export function createGameInputProfile(game,layout='azerty'){
 if(!['slime','racing','horror'].includes(game)||!Object.hasOwn(gameInputProfiles,layout))throw Error('Profil de commandes inconnu');
 const profile={...defaultInputActions(),...gameInputProfiles[layout],replaceDefaults:true,interact:'e',sprint:'shift',jump:'space',dodge:game==='horror'?'alt':'control',handbrake:'space'};
 return layout==='gamepad'?{...profile,interact:'e,gamepad0:button2',sprint:'shift,gamepad0:button10',jump:'space,gamepad0:button0',dodge:(game==='horror'?'alt':'control')+',gamepad0:button1',handbrake:'space,gamepad0:button1',crouch:'control,c,gamepad0:button11',flashlight:'l,gamepad0:button3'}:profile;
}

// Runtime-only device state. No browser handles or calibration data enter project JSON.
const gamepadSessions=new WeakMap();
export function resetGamepadInput(input){
 const session=gamepadSessions.get(input);if(session)for(const token of session.owned){input.keys?.delete(token);input.keyPresses?.delete(token);}gamepadSessions.delete(input);scriptHost.gamepadAxes={};
}
// Blur can stop the render loop before another poll. Keep this latch until
// the first resumed device sample, including buttons pressed while hidden.
export function suspendGamepadInput(input){
 if(!(input?.keys instanceof Set)||!(input.keyPresses instanceof Set))return;
 const session=gamepadSessions.get(input)||{held:new Set(),owned:new Set(),muted:new Set()};
 for(const token of session.owned){input.keys.delete(token);input.keyPresses.delete(token)}
 scriptHost.gamepadAxes={};
 session.held=new Set();session.resumeNeutral=true;gamepadSessions.set(input,session);
}
export function pollGamepadInput(input,{enabled=true,pads=null,deadZone=.25}={}){
 if(!(input?.keys instanceof Set)||!(input.keyPresses instanceof Set))return {connected:0,available:false};
 const session=gamepadSessions.get(input)||{held:new Set(),owned:new Set(),muted:new Set()};gamepadSessions.set(input,session);
 let available=true;
 try{if(pads===null){available=typeof globalThis.navigator?.getGamepads==='function';pads=available?globalThis.navigator.getGamepads():[];}}catch{available=false;pads=[];}
 const next=new Set(),connected=new Set();
 for(const pad of Array.from(pads||[])){
  if(!pad||pad.connected===false||!Number.isInteger(pad.index)||pad.index<0||pad.index>3)continue;connected.add(pad.index);
  for(let i=0;i<Math.min(17,pad.buttons?.length||0);i++){const b=pad.buttons[i];if(b?.pressed===true||Number.isFinite(b?.value)&&b.value>=.5)next.add('gamepad'+pad.index+':button'+i);}
  for(let i=0;i<Math.min(4,pad.axes?.length||0);i++){const value=pad.axes[i];if(Number.isFinite(value)&&Math.abs(value)>Math.max(.05,Math.min(.9,Number.isFinite(deadZone)?deadZone:.25)))next.add('gamepad'+pad.index+':axis'+i+(value<0?'negative':'positive'));}
 }
 const active=enabled&&globalThis.document?.hidden!==true&&globalThis.document?.hasFocus?.()!==false;
 if(!active||session.resumeNeutral)for(const token of next)session.muted.add(token);
 if(active)session.resumeNeutral=false;
 for(const token of [...session.muted])if(!next.has(token))session.muted.delete(token);
 // Scripts also read the analog value of the sticks (Input.GetAxis), under the same rules as the digital tokens:
 // nothing while the window is hidden or unfocused, nothing for a stick held since before the game resumed.
 const axes={},limit=Math.max(.05,Math.min(.9,Number.isFinite(deadZone)?deadZone:.25));
 if(active&&!session.resumeNeutral)for(const pad of Array.from(pads||[])){
  if(!pad||pad.connected===false||!Number.isInteger(pad.index)||pad.index<0||pad.index>3)continue;
  axes[pad.index]=[0,1,2,3].map(i=>{const v=pad.axes?.[i];if(!Number.isFinite(v)||Math.abs(v)<=limit||session.muted.has('gamepad'+pad.index+':axis'+i+(v<0?'negative':'positive')))return 0;return Math.max(-1,Math.min(1,v))});
 }
 scriptHost.gamepadAxes=axes;
 const held=new Set([...next].filter(token=>active&&!session.muted.has(token)));
 for(const token of session.owned)if(!held.has(token)){input.keys.delete(token);if(!active||!connected.has(Number(token[7])))input.keyPresses.delete(token);}
 for(const token of held){input.keys.add(token);session.owned.add(token);if(!session.held.has(token))input.keyPresses.add(token);}
 session.held=held;return {connected:connected.size,available};
}
