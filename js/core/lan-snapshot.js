// What a guest accepts as the host's world. The snapshot comes from another machine: it is checked
// like a scene of the project is (unique IDs, finite geometry, a road by its spline, a terrain by its
// heightfield), and may only hold the kinds of objects the engine itself creates.
import {validEntities} from './game-project.js';
export const MAX_LAN_ENTITIES=256;
export const LAN_ENTITY_TYPES=Object.freeze(['object','player','character','prefab','mesh3d','tilemap','terrain3d','road','road-junction']);
/** '' when the entities can be shown, otherwise the reason in a few words (shown to the guest). */
export function lanEntitiesRefusal(entities){
 if(!Array.isArray(entities))return 'aucun objet reçu';
 if(entities.length>MAX_LAN_ENTITIES)return 'plus de '+MAX_LAN_ENTITIES+' objets';
 const stranger=entities.find(o=>!o||!LAN_ENTITY_TYPES.includes(o.type));
 if(stranger!==undefined)return 'objet de type « '+String(stranger?.type??'?').slice(0,24)+' » inconnu';
 return validEntities(entities)?'':'objet sans identifiant ou sans dimensions valides';
}
