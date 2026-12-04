import {warScriptTemplate,warScriptTemplateFor} from './warscript.js';
// Standalone data model. No engine, DOM, network or executable script evaluation.
export const MAX_SOURCE=1024*1024;
export const languages={gd:'gdscript',wls:'warscript',js:'javascript',mjs:'javascript',ts:'typescript',tsx:'typescript',jsx:'javascript',cs:'csharp',py:'python',cpp:'cpp',cc:'cpp',c:'c',h:'cpp',hpp:'cpp',json:'json',html:'html',css:'css',md:'markdown',txt:'plaintext'};
export const languageFor=name=>languages[String(name).split('.').at(-1).toLowerCase()]||'plaintext';
export const newId=()=>globalThis.crypto?.randomUUID?.()||'script-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
// Folder is authoring metadata only. It never grants server authority or changes execution.
export function scriptFolder(value){
 if(value==null||value==='')return '';
 if(typeof value!=='string'||value.length>240||value.split('/').length>8||value.split('/').some(part=>!part.trim()||part!==part.trim()||part==='.'||part==='..'||/[^\p{L}\p{N} _.-]/u.test(part)))throw Error('Dossier de script invalide.');
 return value;
}
export function validateScript(value){
 if(!value||typeof value.id!=='string'||!value.id||value.id.length>100)throw Error('Identifiant de script invalide.');
 if(typeof value.name!=='string'||!value.name.trim()||value.name.length>100||/[\\/\x00-\x1f]/.test(value.name))throw Error('Nom de fichier invalide.');
 if(typeof value.source!=='string'||value.source.length>MAX_SOURCE)throw Error('Script limité à 1 Mo de texte.');
 if(!Number.isSafeInteger(value.revision)||value.revision<0)throw Error('Révision de script invalide.');
 return {id:value.id,name:value.name,language:languageFor(value.name),source:value.source,...(scriptFolder(value.folder)?{folder:scriptFolder(value.folder)}:{}),...(value.compiledFrom===value.source&&typeof value.compiledSource==='string'&&value.compiledSource.length<=MAX_SOURCE?{compiledFrom:value.compiledFrom,compiledSource:value.compiledSource}:{}),revision:value.revision,updatedAt:Number.isFinite(value.updatedAt)?value.updatedAt:0};
}
export class ScriptDocument {
 constructor(record){const r=validateScript(record);Object.assign(this,r);this.text=r.source;this.baseText=r.source;this.external=null;this.handle=null;this.saving=false}
 get dirty(){return this.text!==this.baseText}
 edit(text){if(typeof text!=='string'||text.length>MAX_SOURCE)throw Error('Script limité à 1 Mo.');this.text=text}
 externalSave(text){
  if(typeof text!=='string'||text.length>MAX_SOURCE)throw Error('Fichier externe trop volumineux.');
  if(text===this.baseText){this.external=null;return 'unchanged'}
  if(this.dirty&&text!==this.text){this.external=text;return 'conflict'}
  this.text=text;this.baseText=text;this.source=text;this.external=null;return 'reloaded';
 }
 resolve(choice){if(this.external===null)return;const text=this.external;this.external=null;this.baseText=text;this.source=text;if(choice==='reload')this.text=text;else if(choice!=='keep')throw Error('Résolution inconnue.')}
 committed(text){this.source=text;this.baseText=text;this.external=null;this.updatedAt=Date.now()}
 record(){return validateScript({id:this.id,name:this.name,folder:this.folder,source:this.source,compiledFrom:this.compiledFrom,compiledSource:this.compiledSource,revision:this.revision,updatedAt:this.updatedAt})}
}
export async function readLinkedFile(doc){
 if(!doc.handle)return 'unlinked';const file=await doc.handle.getFile();
 if(file.size>MAX_SOURCE*4)throw Error('Fichier externe trop volumineux.');
 return doc.externalSave(await file.text());
}
export async function saveLinkedFile(doc){
 if(doc.saving)throw Error('Une sauvegarde est déjà en cours.');
 if(doc.external!==null)throw Error('Résous le conflit avant de sauvegarder.');
 doc.saving=true;let stream=null;
 try{
  if(doc.handle){const status=await readLinkedFile(doc);if(status==='conflict')throw Error('Le fichier a changé ailleurs. Choisis quelle version conserver.');}
  const text=doc.text;
  if(doc.handle){stream=await doc.handle.createWritable({mode:'exclusive'});await stream.write(text);await stream.close();stream=null}
  doc.committed(text);return text;
 }catch(error){if(stream)try{await stream.abort()}catch{}throw error}
 finally{doc.saving=false}
}
function canAttachScript(entity,saved){if(['javascript','typescript'].includes(saved.language)&&entity&&!(entity.webScripts||[]).some(c=>c.scriptId===saved.id)&&(entity.webScripts?.length||0)>=8)throw Error('8 scripts JS/TS maximum par objet.');if(['warscript','gdscript'].includes(saved.language)&&entity&&!(entity.warScripts||[]).some(c=>c.scriptId===saved.id)&&(entity.warScripts?.length||0)>=8)throw Error('8 WarScripts maximum par objet.');}
// Unity's axes (centre, y up in 2D) only for a script written as a MonoBehaviour class: a script in the
// historical form keeps the historical axes wherever it is attached.
const unityStyle=source=>/\bclass\s+[A-Za-z_]\w*\s*:\s*MonoBehaviour\b/.test(String(source||''));
function attachScript(entity,saved){if(!entity)return;canAttachScript(entity,saved);if(!['javascript','typescript'].includes(saved.language)&&entity.webScripts)entity.webScripts=entity.webScripts.filter(c=>c.scriptId!==saved.id);if(saved.language!=='csharp'&&entity.csharpScript?.scriptId===saved.id)delete entity.csharpScript;if(!['warscript','gdscript'].includes(saved.language)&&entity.warScripts)entity.warScripts=entity.warScripts.filter(c=>c.scriptId!==saved.id);entity.scripts=[...new Set([...(entity.scripts||[]),saved.id])];if(['javascript','typescript'].includes(saved.language)){entity.webScripts??=[];let component=entity.webScripts.find(c=>c.scriptId===saved.id);if(!component){component={scriptId:saved.id,enabled:true,values:{}};entity.webScripts.push(component)}Object.assign(component,{name:saved.name,source:saved.source,language:saved.language,compiledSource:saved.compiledSource,compiledFrom:saved.compiledFrom});delete component.runtime;}if(['warscript','gdscript'].includes(saved.language)){entity.warScripts??=[];let component=entity.warScripts.find(c=>c.scriptId===saved.id);if(!component){if(entity.warScripts.length>=8)throw Error('8 WarScripts maximum par objet.');component={scriptId:saved.id,enabled:true,values:{},...(unityStyle(saved.source)?{unityAxes:true}:{})};entity.warScripts.push(component)}Object.assign(component,{name:saved.name,source:saved.source});delete component.runtime;}if(saved.language==='csharp')entity.csharpScript={...entity.csharpScript,name:saved.name.replace(/\.cs$/i,''),source:saved.source,scriptId:saved.id}}
export function applyScriptSave(project,payload,entity=null){
 const prior=project.scripts?.find(s=>s.id===payload.script?.id);
 const incoming=validateScript({...payload.script,folder:payload.script?.folder??prior?.folder,revision:payload.baseRevision});
 canAttachScript(entity,incoming);project.scripts??=[];const existing=project.scripts.find(s=>s.id===incoming.id);
 if(existing&&existing.source===incoming.source&&existing.name===incoming.name&&(existing.folder||'')===(incoming.folder||'')&&existing.compiledSource===incoming.compiledSource){attachScript(entity,existing);return {ok:true,script:structuredClone(existing)}};
 if((existing?.revision||0)!==payload.baseRevision)return {ok:false,conflict:true,script:structuredClone(existing)};
 if(!existing&&project.scripts.length>=64)throw Error('64 scripts maximum par projet.');
 const saved={...incoming,revision:payload.baseRevision+1,updatedAt:Date.now()};
 if(existing){if(!saved.folder)delete existing.folder;Object.assign(existing,saved);}else project.scripts.push(saved);
 attachScript(entity,saved);
 return {ok:true,script:structuredClone(saved)};
}
export const templates={warscript:warScriptTemplate,
 gdscript:'# GDScript · WarLike compatibility v0.1\nextends Node3D\n\nfunc _ready() -> void:\n    pass\n\nfunc _process(delta: float) -> void:\n    pass\n',
 javascript:'// JavaScript natif · champs propres à chaque objet\nexport const fields = {};\n\n// Start est appelé avant la première image.\nexport function Start(ctx) {\n}\n\n// Update est appelé à chaque image.\nexport function Update(ctx) {\n}\n',
 typescript:'// TypeScript · compilé en JavaScript avant Play/export\ntype ScriptContext = { fields: Record<string, unknown>; Time: { deltaTime: number }; Log(value: unknown): void; };\nexport const fields = {};\n\n// Start est appelé avant la première image.\nexport function Start(ctx: ScriptContext) {\n}\n\n// Update est appelé à chaque image.\nexport function Update(ctx: ScriptContext) {\n}\n',
 csharp:'using WarLike.Runtime;\nusing System.Numerics;\n\npublic sealed class MyBehaviour : MonoBehaviour\n{\n    // Start is called once before the first execution of Update.\n    void Start()\n    {\n    }\n\n    // Update is called once per frame.\n    void Update()\n    {\n    }\n}\n',
 python:'# Script Python\ndef update(delta_time):\n    pass\n',cpp:'// Script C++\nvoid update(float deltaTime) {\n    // Écrire votre logique ici.\n}\n',plaintext:''
};

export function templateFor(name){
 const language=languageFor(name);let source=templates[language]||'';
 // A .wls is a MonoBehaviour named after its file, as in Unity (Rotation.wls → class Rotation).
 if(language==='warscript')return warScriptTemplateFor(String(name).split('/').pop());
 if(language==='csharp'){
  const parts=name.replace(/\.cs$/i,'').split('.');
  if(parts.some(part=>!/^[A-Za-z_][A-Za-z0-9_]*$/.test(part)))throw Error('Utilise un nom de classe C# valide, par exemple Player.cs.');
  source=source.replace(/\bMyBehaviour\b/g,parts.at(-1));
  if(parts.length>1)source=source.replace('public sealed class','namespace '+parts.slice(0,-1).join('.')+';\n\npublic sealed class');
 }
 return source;
}

export function detachScript(entity,id){
 if(!entity||typeof id!=='string')return false;
 let changed=false;
 for(const key of ['scripts','warScripts','webScripts']){
  if(!Array.isArray(entity[key]))continue;
  const next=entity[key].filter(s=>(key==='scripts'?s:s?.scriptId)!==id);
  if(next.length!==entity[key].length){changed=true;entity[key]=next;}
 }
 if(entity.csharpScript?.scriptId===id){delete entity.csharpScript;changed=true}
 return changed;
}
export function applyScriptDelete(project,id,entities=[],revision){
 const existing=project.scripts?.find(s=>s.id===id);
 if(!existing)return {ok:false,error:'Script introuvable.'};
 if(revision!==undefined&&existing.revision!==revision)return {ok:false,error:'Le script a changé. Actualise avant de le supprimer.'};
 project.scripts=project.scripts.filter(s=>s.id!==id);
 for(const o of [...entities,...(project.scenes||[]).flatMap(s=>s.entities||[])])detachScript(o,id);
 return {ok:true,deletedId:id};
}
