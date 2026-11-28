import {applyScriptSave,validateScript} from '../../script-editor/core.js';
import {applyGraph} from './blueprint-graph.js';
import {sequenceEvents} from './logic-sequences.js';

export function attachProjectScript(project,object,id,{confirmReplace=()=>false}={}){
 const source=project.scripts?.find(s=>s.id===id);
 if(!object||!source)throw Error('Script ou objet absent du projet actif.');
 const script=validateScript(source);
 if(!['warscript','gdscript','javascript','typescript','csharp'].includes(script.language))throw Error('Ce langage ne possède pas de composant exécutable.');
 const bound=['warscript','gdscript'].includes(script.language)?object.warScripts?.some(s=>s.scriptId===id):['javascript','typescript'].includes(script.language)?object.webScripts?.some(s=>s.scriptId===id):object.csharpScript?.scriptId===id;
 if(bound)return false;
 const next=structuredClone(object);
 if(script.language==='csharp'&&next.csharpScript){
  if(!confirmReplace())return false;
  const oldId=next.csharpScript.scriptId;
  if(!next.warScripts?.some(s=>s.scriptId===oldId)&&!next.webScripts?.some(s=>s.scriptId===oldId))next.scripts=(next.scripts||[]).filter(id=>id!==oldId);
  delete next.csharpScript;
 }
 // Reuse the script editor's canonical component binding without editing the
 // source asset or another instance. Dropping never evaluates source code.
 const result=applyScriptSave({scripts:[script]},{script,baseRevision:script.revision},next);
 if(!result.ok)throw Error('La source du script a changé.');
 for(const key of ['scripts','warScripts','webScripts','csharpScript']){
  if(Object.hasOwn(next,key))object[key]=next[key];else delete object[key];
 }
 return true;
}

export function attachSceneBlueprint(object,source,index=-1){
 if(!object||!source)throw Error('Objet source ou cible absent.');
 const original=index===-1?source.sequence:source.sequences?.[index];
 if(!original||!sequenceEvents.includes(original.event)||!Array.isArray(original.instructions))throw Error('Comportement source invalide.');
 const sequence=structuredClone(original);
 if(sequence.graph)applyGraph(sequence);
 delete sequence.runtime;
 const entries=[object.sequence,...(object.sequences||[])].filter(Boolean);
 if(entries.some(s=>JSON.stringify(s)===JSON.stringify(sequence)))return false;
 if(object.sequence&&(object.sequences?.length||0)>=32)throw Error('32 comportements supplémentaires maximum.');
 const variables=structuredClone(object.blueprintVariables||[]);
 for(const variable of source.blueprintVariables||[]){
  const current=variables.find(v=>v.name===variable.name);
  if(current&&JSON.stringify(current)!==JSON.stringify(variable))throw Error('Variable Blueprint incompatible : '+variable.name);
  if(!current)variables.push(structuredClone(variable));
 }
 if(variables.length>128)throw Error('128 variables maximum.');
 if(object.sequence)object.sequences=[...(object.sequences||[]),sequence];else object.sequence=sequence;
 if(variables.length)object.blueprintVariables=variables;
 return true;
}
