import {durableStorage} from '../core/durable-storage.js';
import {readPrefabs,prefabMode,savePrefabHierarchy,instantiatePrefabHierarchy} from '../core/prefab-library.js';
import {prefabPropertyOverrides,revertInspectorPrefab,applyInspectorPrefab,createInspectorPrefabVariant} from '../core/inspector-prefabs.js';
import {prefabStructureOverrides,applyPrefabStructure,restoreRemovedPrefabNodes,unpackPrefabInstance,isPrefabInstanceRoot,outerPrefabLink} from '../core/prefab-structure.js';
import {state,notify,replaceEntities} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {record} from '../core/history.js';

const button=(label,action)=>{const node=document.createElement('button');node.type='button';node.textContent=label;node.disabled=state.playing;node.onclick=action;return node};
// The source can change in the library while the inspected instance stays the
// same object. Include that external dependency in the Inspector invalidation.
export const inspectorPrefabSignature=owner=>owner?.prefabSourceId?JSON.stringify(readPrefabs().find(prefab=>prefab.id===owner.prefabSourceId)||null):'';
// Unity: saving a GameObject as a prefab turns the original (and its children)
// into an instance of the new prefab. Shared by the Inspector button and by a
// drag from the Hierarchy to the Project window. Throws when the prefab is invalid.
export function createLinkedPrefab(owner){
 if(state.playing)throw Error('Arrêter Play avant de créer un prefab.');
 const prefab=savePrefabHierarchy(owner,state.entities,durableStorage,{mode:workspace.mode});
 const keys=new Set(prefab.nodes.map(node=>node.key));
 for(const entity of state.entities)if(keys.has('node-'+entity.id)&&(!entity.prefabSourceId||entity.id===owner.id)){
  entity.prefabSourceId=prefab.id;entity.prefabNodeKey='node-'+entity.id;entity.prefabInstanceRootId=owner.id;entity.prefabLinks=[{prefabId:prefab.id,nodeKey:entity.prefabNodeKey,rootId:owner.id}];entity.prefabOverrides=[];
 }
 return prefab;
}
export function renderInspectorPrefab(root,owner){
 const children=state.entities.some(o=>o.parentId===owner.id);
 if(!owner.prefabSourceId){
  // Only display the authoring action on objects with an actual child tree.
  if(!children)return;
  const panel=document.createElement('details');panel.className='inspector-prefab';
  const title=document.createElement('summary');title.textContent='◇ Prefab hiérarchique';panel.append(title);
  const note=document.createElement('p');note.textContent='Enregistrer cet objet et tous ses enfants dans un prefab réutilisable.';panel.append(note);
  panel.append(button('Créer un prefab avec ses enfants',()=>{
   if(state.playing)return;
   try{
    const prefab=createLinkedPrefab(owner);
    record('Créer le prefab hiérarchique '+prefab.name);notify();
   }catch(error){console.error('[WarLike prefab]',error);globalThis.alert?.('Prefab impossible : '+error.message)}
  }));
  root.append(panel);return;
 }
 const prefab=readPrefabs().find(p=>p.id===owner.prefabSourceId);
 const panel=document.createElement('details');panel.className='inspector-prefab';
 const title=document.createElement('summary');title.textContent='◇ Prefab · '+(prefab?.name||'Source absente');panel.append(title);
 if(!prefab){
  const note=document.createElement('p');note.textContent='La source de ce prefab n’est plus dans les prefabs enregistrés de ce navigateur.';panel.append(note);root.append(panel);return;
 }
 const saveComposition=()=>{try{const saved=savePrefabHierarchy(owner,state.entities,durableStorage,{mode:workspace.mode});globalThis.alert?.('Composition enregistrée : '+saved.name+' · '+saved.id);notify()}catch(error){globalThis.alert?.('Composition impossible : '+error.message)}};
 panel.append(button('Enregistrer cette hiérarchie comme nouveau prefab',saveComposition));
 const nested=document.createElement('select');nested.setAttribute('aria-label','Prefab enfant à insérer');for(const source of readPrefabs().filter(p=>!p.invalidVariant&&prefabMode(p)===workspace.mode)){const option=document.createElement('option');option.value=source.id;option.textContent=source.name;nested.append(option)}nested.disabled=state.playing;panel.append(nested,button('Insérer le prefab enfant lié',()=>{if(state.playing)return;try{const source=readPrefabs().find(p=>p.id===nested.value);if(!source)throw Error('Choisir une source.');const result=instantiatePrefabHierarchy(source,state.nextId,(owner.x||0)+80,(owner.y||0)+80);result.entities.find(e=>e.id===result.rootId).parentId=owner.id;state.entities.push(...result.entities);state.nextId=result.nextId;record('Insérer un prefab enfant lié');notify()}catch(error){globalThis.alert?.('Insertion impossible : '+error.message)}}));
 const overrides=prefabPropertyOverrides(prefab,owner,state.entities),info=document.createElement('p');
 info.textContent=overrides.length?overrides.length+' propriétés différentes : '+overrides.join(', '):'Cette instance utilise les propriétés du prefab source.';
 const revert=button('Rétablir les propriétés du prefab',()=>{
  if(state.playing)return;
  if(revertInspectorPrefab(prefab,owner,state.entities)){record('Rétablir le prefab '+prefab.name);notify()}
 });
 revert.disabled=state.playing||!overrides.length;
 panel.append(info,revert);
 panel.append(button('Appliquer ces propriétés à la source',()=>{if(state.playing)return;try{replaceEntities(applyInspectorPrefab(prefab,owner,state.entities),'inspector-prefabs');record('Appliquer les propriétés du prefab');notify()}catch(error){globalThis.alert?.('Application impossible : '+error.message)}}));
 if(prefab.nodes)panel.append(button('Créer et instancier une variante',()=>{if(state.playing)return;try{const variant=createInspectorPrefabVariant(prefab,owner,state.entities),result=instantiatePrefabHierarchy(variant,state.nextId,(owner.x||0)+120,(owner.y||0)+120);state.entities.push(...result.entities);state.nextId=result.nextId;state.selected=[result.rootId];record('Créer une variante du prefab');notify()}catch(error){globalThis.alert?.('Variante impossible : '+error.message)}}));

 renderPrefabStructure(panel,owner);
 panel.append(button('Ajouter une instance du prefab',()=>{
  if(state.playing)return;
  try{
   const result=instantiatePrefabHierarchy(prefab,state.nextId,(owner.x||0)+80,(owner.y||0)+80);
   state.entities.push(...result.entities);state.nextId=result.nextId;state.selected=[result.rootId];
   record('Instancier le prefab '+prefab.name);notify();
  }catch(error){console.error('[WarLike prefab]',error);globalThis.alert?.('Prefab impossible : '+error.message)}
 }));
 root.append(panel);
}

// Unity · Overrides (added / removed GameObjects) and Prefab > Unpack. Shown on
// the root of an instance, where Unity shows its Overrides dropdown.
function renderPrefabStructure(panel,owner){
 if(!isPrefabInstanceRoot(owner))return;
 const prefabs=readPrefabs(),info=prefabStructureOverrides(owner,state.entities,prefabs);
 if(info){
  const box=document.createElement('div');box.className='inspector-prefab-structure';box.dataset.prefabStructure=outerPrefabLink(owner).prefabId;
  const text=document.createElement('p'),names=keys=>keys.map(key=>info.prefab.nodes.find(n=>n.key===key)?.name||key).join(', ');
  text.textContent=info.incompatible?'Structure : cette instance date d’avant le remplacement du prefab.'
   :!info.added.length&&!info.removed.length&&!info.nested.length?'Structure : identique au prefab « '+info.prefab.name+' ».'
   :'Structure · '+[info.added.length?'ajoutés : '+info.added.map(e=>e.name).join(', '):'',info.removed.length?'supprimés : '+names(info.removed):'',info.nested.length?'prefabs placés dessous : '+info.nested.filter(e=>isPrefabInstanceRoot(e)).map(e=>e.name).join(', '):''].filter(Boolean).join(' · ');
  const apply=button('Appliquer la structure au prefab',()=>{
   if(state.playing)return;
   try{
    const result=applyPrefabStructure(owner,state.entities,state.nextId);if(!result.changed)return;
    replaceEntities(result.entities,'inspector-prefabs');state.nextId=result.nextId;record('Appliquer la structure du prefab '+info.prefab.name);notify();
    if(result.skipped.length)globalThis.alert?.(result.skipped.length+' instance(s) antérieure(s) au remplacement du prefab n’ont pas été modifiées.');
   }catch(error){console.error('[WarLike prefab]',error);globalThis.alert?.('Application impossible : '+error.message)}
  });
  apply.dataset.prefabAction='apply-structure';apply.disabled=state.playing||info.incompatible||(!info.added.length&&!info.removed.length);
  const restore=button('Restaurer les enfants supprimés',()=>{
   if(state.playing)return;
   const result=restoreRemovedPrefabNodes(owner,state.entities,readPrefabs(),state.nextId);if(!result.restored)return;
   replaceEntities(result.entities,'inspector-prefabs');state.nextId=result.nextId;record('Restaurer les enfants du prefab '+info.prefab.name);notify();
  });
  restore.dataset.prefabAction='restore-removed';restore.disabled=state.playing||info.incompatible||!info.removed.length;
  box.append(text,apply,restore);panel.append(box);
 }
 const unpack=completely=>()=>{
  if(state.playing)return;
  const result=unpackPrefabInstance(owner,state.entities,{completely});if(!result.unpacked)return;
  replaceEntities(result.entities,'inspector-prefabs');record(completely?'Dissocier complètement le prefab':'Dissocier le prefab');notify();
 };
 const one=button('Dissocier (Unpack)',unpack(false)),all=button('Dissocier complètement',unpack(true));
 one.dataset.prefabAction='unpack';all.dataset.prefabAction='unpack-completely';one.title='Les prefabs imbriqués restent liés.';all.title='Tous les liens de prefab sont retirés, y compris ceux des prefabs imbriqués.';
 panel.append(one,all);
}
