// Shared editor creation transaction. Runtime spawning is deliberately separate.
export function planEditorCreation(entities,nextId,created,rootId){
 if(!Array.isArray(created)||!created.length)throw Error('Aucun objet à créer.');
 if(entities.length+created.length>10000)throw Error('La scène est limitée à 10 000 objets.');
 const ids=new Set(entities.map(o=>o.id));
 let maximum=0;
 for(const object of created){
  if(!Number.isSafeInteger(object.id)||object.id<=0||ids.has(object.id))throw Error('Identifiants de la scène incompatibles.');
  ids.add(object.id);maximum=Math.max(maximum,object.id);
 }
 if(!created.some(o=>o.id===rootId))throw Error('Racine de création absente.');
 if(!Number.isSafeInteger(nextId)||nextId<=maximum)throw Error('Compteur de création invalide.');
 return {entities:[...entities,...created],nextId,selected:[rootId]};
}
