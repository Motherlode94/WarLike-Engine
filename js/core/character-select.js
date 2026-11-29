// Character Select: at the start of Play the player picks one of the scene's
// characters (GameObjects carrying a tag) and plays with that model. The chosen
// character is taken out of the scene so the player never meets a twin.
// Engine component: plain JSON on the player, runtime state never serialized.
export const characterSelectState={open:false};
export const defaultCharacterSelect=()=>({enabled:true,title:'Choisis ton personnage',candidateTag:'playable-character',hideChosen:true,remember:true,changeKey:'p'});
export const characterSelectLabels=Object.freeze({enabled:'Actif',title:'Titre de l’écran',candidateTag:'Tag des personnages proposés',hideChosen:'Retirer de la scène le personnage choisi',remember:'Mémoriser le choix dans ce navigateur',changeKey:'Touche pour rechoisir en jeu (vide = aucune)'});
const text=(value,max=80)=>typeof value==='string'?value.trim().slice(0,max):'';
const modelOf=o=>text(o?.model3dId||o?.assetId,160);
export const characterSelectOwner=entities=>(entities||[]).find(o=>o&&o.enabled!==false&&o.characterSelect&&o.characterSelect.enabled!==false&&(o.playable3d||o.type==='player'||o.controller3d||o.controller2d))||null;
// Characters offered to the player, in scene order. A character hidden because
// it was chosen stays in the list so the choice can be changed.
export function characterCandidates(entities,owner){
 const tag=text(owner?.characterSelect?.candidateTag);if(!tag)return [];
 return (entities||[]).filter(o=>o&&o!==owner&&Array.isArray(o.tags)&&o.tags.includes(tag)&&modelOf(o)&&(o.enabled!==false||o._chosenCharacter===true)&&!o._sequenceDestroyed)
  .slice(0,64).map(o=>({id:o.id,name:text(o.name,100)||'Personnage',model:modelOf(o),group:text(String(o.hierarchyGroup||'').split('/').at(-1),60)}));
}
// Fields that define how a character looks. Size, collider, controller, stats
// and scripts of the player are kept.
const LOOK=['assetId','model3dId','meshShape','color','colorCustomized','materialRoughness','materialMetallic','skin','flipX'];
export function applyCharacterChoice(entities,owner,candidateId){
 if(!owner||!Array.isArray(entities))return null;
 const candidate=entities.find(o=>o&&o.id===candidateId&&o!==owner);
 if(!candidate||!characterCandidates(entities,owner).some(c=>c.id===candidateId))return null;
 // Hand back the previous choice before taking the new one.
 owner._characterOriginal??=Object.fromEntries(LOOK.map(key=>[key,owner[key]]));
 for(const o of entities)if(o&&o._chosenCharacter===true&&o!==candidate){delete o._chosenCharacter;delete o.enabled}
 for(const key of LOOK){if(candidate[key]===undefined)delete owner[key];else owner[key]=structuredClone(candidate[key])}
 owner._characterId=candidate.id;owner._characterName=text(candidate.name,100);
 if(owner.characterSelect.hideChosen!==false){candidate.enabled=false;candidate._chosenCharacter=true}
 return {id:candidate.id,name:owner._characterName,model:modelOf(candidate)};
}
export const characterStorageKey=(projectId,sceneId)=>'warlike.character-select.v1:'+text(String(projectId||'project'),80)+':'+text(String(sceneId||'main'),80);
// Remembered choice: by name first (survives renumbered objects), then by ID.
export function rememberedCharacter(entities,owner,saved){
 if(!saved||typeof saved!=='object')return null;
 const list=characterCandidates(entities,owner);
 return list.find(c=>c.name===saved.name&&c.model===saved.model)||list.find(c=>c.name===saved.name)||null;
}
