// @ts-check
// Which fields of an attached script hold a scene object. In the scene file an object field is a plain number (the id chosen
// in the Inspector), exactly like an `int`: only the type declared in the script tells them apart. Every copy of objects
// (duplicate, paste, Instantiate, additive scene) needs it, so that `identity = 258` follows the copy and `capacity = 258`
// does not. The answer comes from the compiled script, never from the name of the field or of the game.
import {UNITY_ENUMS} from './script-api-unity.js';

const PLAIN=new Set(['Vector2','Vector3','Vector2Int','Vector3Int','Quaternion','Color','String']);
/** @type {WeakMap<object,Set<string>>} fields of a compiled script (its list is shared by every use of the same text) */
const known=new WeakMap();
const none=/** @type {Set<string>} */(new Set());
/** Same rule as the runtime (`objectField`): a capitalised type that is neither a value, an enum nor a class of the script.
 * @param {any} program @returns {Set<string>} */
export function referenceFieldsOf(program){
 if(!program?.ok||!Array.isArray(program.fields))return none;
 const kept=known.get(program.fields);if(kept)return kept;
 const names=new Set(/** @type {string[]} */(program.fields.filter((/** @type {any} */f)=>/^[A-Z]\w*$/.test(f.type)&&!PLAIN.has(f.type)&&!Object.hasOwn(UNITY_ENUMS,f.type)&&!Object.hasOwn(program.enums||{},f.type)&&!Object.hasOwn(program.classes||{},f.type)).map((/** @type {any} */f)=>f.name)));
 known.set(program.fields,names);return names;
}
