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
const validToken=key=>validKey.test(key)||/^gamepad[0-3]:button(?:[0-9]|1[0-6])$/.test(key);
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

// Presets are ordinary Input Actions components: editable and serialized with actors.
export const gameInputProfiles=Object.freeze({
 azerty:Object.freeze({forward:'z,arrowup',backward:'s,arrowdown',left:'q,arrowleft',right:'d,arrowright'}),
 qwerty:Object.freeze({forward:'w,arrowup',backward:'s,arrowdown',left:'a,arrowleft',right:'d,arrowright'})
});
export function createGameInputProfile(game,layout='azerty'){
 if(!['slime','racing','horror'].includes(game)||!Object.hasOwn(gameInputProfiles,layout))throw Error('Profil de commandes inconnu');
 return {...defaultInputActions(),...gameInputProfiles[layout],replaceDefaults:true,interact:'e',sprint:'shift',jump:'space',dodge:game==='horror'?'alt':'control',handbrake:'space'};
}
