// @ts-check
// Animation sets: clips shared by every humanoid, kept in one library instead of being copied in each character.
// `owner.animationSet = {library,set}`: `library` is a catalogue model whose record has `animationSets`; a set says which
// of its clips replaces which clip of the character (Unity: Animator Override Controller). The Animator is not changed:
// its states keep asking for `Aim` or `Walk_Rifle`, and get the clip of the pistol, of the launcher… Generic: nothing here
// knows what a weapon is. Clips are fitted to a skeleton the first time they are needed, once for all its users.
import {getModelGeometry,model3dById} from '../assets/real-models-3d.js';
import {createHumanoidAvatar,retargetHumanoidClip} from './humanoid-avatar.js';

/** @type {Map<string,{rig:any,avatar:any}|null>} null: being loaded, or not available */
const libraries=new Map();
/** Clips already fitted: skeleton → library + clip → clip. @type {WeakMap<any,Map<string,any>>} */
let fitted=new WeakMap();
/** @type {WeakMap<any,{key:string,rig:any,base:any[],ready:boolean,clips:any[]}>} */
let resolved=new WeakMap();

/** Makes a library available without loading it (tests, tools). @param {string} id @param {any} rig */
export function registerAnimationLibrary(id,rig){libraries.set(id,{rig,avatar:createHumanoidAvatar(rig)});resolved=new WeakMap();fitted=new WeakMap()}
/** Loads a library once. @param {string} id @returns {Promise<void>} */
export async function loadAnimationLibrary(id){
 if(libraries.has(id))return;libraries.set(id,null);
 try{const geometry=await getModelGeometry(id);registerAnimationLibrary(id,geometry.rig)}catch(error){console.warn('[WarLike Animation]',id,error)}
}
/** The sets of a library, for menus: [name,label]. @param {string} id @returns {[string,string][]} */
export const animationSetsOf=id=>Object.entries(/** @type {any} */(model3dById(id))?.animationSets||{}).map(([name,set])=>[name,/** @type {any} */(set).label||name]);
/** Clips of `base` with those of the owner's set in their place. Same list as `base` without a set or before it is loaded.
 * @param {any} owner @param {any} rig @param {any[]} base @param {any} [ownAvatar] @param {(rig:any,clip:any)=>any} [compile] */
export function withAnimationSet(owner,rig,base,ownAvatar,compile=(_,clip)=>clip){
 const choice=owner.animationSet;if(!choice||choice.enabled===false||typeof choice.library!=='string'||typeof choice.set!=='string')return base;
 const source=libraries.get(choice.library),key=choice.library+'|'+choice.set,known=resolved.get(owner);
 if(known&&known.key===key&&known.rig===rig&&known.base===base&&known.ready===!!source)return known.clips;
 let clips=base;const set=/** @type {any} */(model3dById(choice.library))?.animationSets?.[choice.set];
 if(source===undefined)void loadAnimationLibrary(choice.library);
 else if(source&&set){
  let own=fitted.get(rig);if(!own){own=new Map();fitted.set(rig,own)}clips=[...base];
  try{
   const avatar=ownAvatar||createHumanoidAvatar(rig);
   // A character that has no `Walk_Rifle` of its own walks with `Walk`: that one is replaced (`aliases` of the library).
   const aliases=/** @type {any} */(model3dById(choice.library)).animationAliases||{},has=/** @param {string} n */n=>base.some(c=>c.name===n);
   for(const [asked,from] of Object.entries(set.clips)){
    const name=!has(asked)&&aliases[asked]&&has(aliases[asked])?aliases[asked]:asked;
    let clip=own.get(choice.library+'|'+name+'|'+from);
    if(!clip){const original=source.rig.animations.find(/** @param {any} c */c=>c.name===from);if(!original)continue;clip=compile(rig,retargetHumanoidClip(source.rig,rig,original,source.avatar,avatar,{name,fps:20}));own.set(choice.library+'|'+name+'|'+from,clip)}
    const index=clips.findIndex(c=>c.name===name);if(index>=0)clips[index]=clip;else clips.push(clip);
   }
  }catch(error){if(!owner._animationSetWarning){console.warn('[WarLike Animation]',owner.name,error);owner._animationSetWarning=true}clips=base}
 }
 resolved.set(owner,{key,rig,base,ready:!!source,clips});return clips;
}
