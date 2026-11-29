// Scene commands: the only supported ways to replace the scene's object list.
//   replaceEntities(list, reason) · keepEntities(predicate, reason) · sceneWrites()
// They live next to the state they guard; this module is the public name.
export {replaceEntities,keepEntities,sceneWrites} from './state.js';
