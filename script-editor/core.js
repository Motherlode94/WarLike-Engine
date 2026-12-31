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
// Unity's axes (centre, y up in 2D) only for a script written as a MonoBehaviour class: a script in the
// historical form keeps the historical axes wherever it is attached.
const unityStyle=source=>/\bclass\s+[A-Za-z_]\w*\s*:\s*MonoBehaviour\b/.test(String(source||''));
function attachScript(entity,saved){if(!entity)return;if(!['javascript','typescript'].includes(saved.language)&&entity.webScripts)entity.webScripts=entity.webScripts.filter(c=>c.scriptId!==saved.id);if(saved.language!=='csharp'&&entity.csharpScript?.scriptId===saved.id)delete entity.csharpScript;if(!['warscript','gdscript'].includes(saved.language)&&entity.warScripts)entity.warScripts=entity.warScripts.filter(c=>c.scriptId!==saved.id);entity.scripts=[...new Set([...(entity.scripts||[]),saved.id])];if(['javascript','typescript'].includes(saved.language)){entity.webScripts??=[];let component=entity.webScripts.find(c=>c.scriptId===saved.id);if(!component){component={scriptId:saved.id,enabled:true,values:{}};entity.webScripts.push(component)}Object.assign(component,{name:saved.name,source:saved.source,language:saved.language,compiledSource:saved.compiledSource,compiledFrom:saved.compiledFrom});delete component.runtime;}if(['warscript','gdscript'].includes(saved.language)){entity.warScripts??=[];let component=entity.warScripts.find(c=>c.scriptId===saved.id);if(!component){component={scriptId:saved.id,enabled:true,values:{},...(unityStyle(saved.source)?{unityAxes:true}:{})};entity.warScripts.push(component)}Object.assign(component,{name:saved.name,source:saved.source});delete component.runtime;}if(saved.language==='csharp')entity.csharpScript={...entity.csharpScript,name:saved.name.replace(/\.cs$/i,''),source:saved.source,scriptId:saved.id}}
const carries=(entity,id)=>!!entity&&(entity.scripts?.includes(id)||entity.warScripts?.some(c=>c?.scriptId===id)||entity.webScripts?.some(c=>c?.scriptId===id)||entity.csharpScript?.scriptId===id);
/** The objects that already use a script, in the open scene and in the others. */
export const scriptCarriers=(project,id,entities=[])=>[...new Set([...entities,...(project.scenes||[]).flatMap(s=>s.entities||[])])].filter(o=>carries(o,id));
/**
 * Editing a script is editing the file of the project: the objects that use it receive the new source, and no object
 * receives a script it did not have. Attaching is a separate, explicit action.
 */
export function refreshAttachedScript(project,saved,entities=[]){const list=scriptCarriers(project,saved.id,entities);for(const o of list)attachScript(o,saved);return list}
export function applyScriptSave(project,payload,entity=null){
 const prior=project.scripts?.find(s=>s.id===payload.script?.id);
 const incoming=validateScript({...payload.script,folder:payload.script?.folder??prior?.folder,revision:payload.baseRevision});
 project.scripts??=[];const existing=project.scripts.find(s=>s.id===incoming.id);
 if(existing&&existing.source===incoming.source&&existing.name===incoming.name&&(existing.folder||'')===(incoming.folder||'')&&existing.compiledSource===incoming.compiledSource){attachScript(entity,existing);return {ok:true,script:structuredClone(existing)}};
 if((existing?.revision||0)!==payload.baseRevision)return {ok:false,conflict:true,script:structuredClone(existing)};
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

// ---- file management (Script Studio explorer) -----------------------------------------------------------------------
/**
 * Selection after a click in the file list, as in a file explorer. `order` is the list as displayed.
 * Plain click: that file alone. Ctrl/Cmd: add or remove it. Shift: everything from the anchor to it (Ctrl+Shift adds
 * the range to what is selected). Returns the new selection in display order and the new anchor.
 * @param {{order:string[],selected:Iterable<string>,anchor:string|null,id:string,ctrl?:boolean,shift?:boolean}} o
 */
export function selectionAfterClick({order,selected,anchor,id,ctrl=false,shift=false}){
 if(!order.includes(id))return {selected:order.filter(x=>new Set(selected).has(x)),anchor:order.includes(anchor)?anchor:null};
 const current=new Set([...selected].filter(x=>order.includes(x)));
 if(shift){
  const from=order.includes(anchor)?anchor:id,a=order.indexOf(from),b=order.indexOf(id),range=order.slice(Math.min(a,b),Math.max(a,b)+1);
  const next=ctrl?new Set([...current,...range]):new Set(range);
  return {selected:order.filter(x=>next.has(x)),anchor:from};
 }
 if(ctrl){if(current.has(id))current.delete(id);else current.add(id);return {selected:order.filter(x=>current.has(x)),anchor:id}}
 return {selected:[id],anchor:id};
}
/** The name a script takes when renamed: trimmed, same extension when none is typed, validated like any script name. */
export function renamedScript(name,wanted){
 let next=String(wanted??'').trim();
 if(!next)throw Error('Nom de fichier invalide.');
 const extension=/\.[A-Za-z0-9]+$/.exec(name)?.[0]||'';
 if(!/\.[A-Za-z0-9]+$/.test(next))next+=extension;
 validateScript({id:'rename',name:next,source:'',revision:0});
 return next;
}
/** A free name for a copy: « Player copie.wls », then « Player copie 2.wls »… among `taken` (compared without case). */
export function duplicateScriptName(name,taken){
 const used=new Set([...taken].map(n=>String(n).toLowerCase())),dot=name.lastIndexOf('.'),stem=dot>0?name.slice(0,dot):name,extension=dot>0?name.slice(dot):'';
 const base=stem.replace(/ copie(?: \d+)?$/,'');
 for(let i=1;i<1000;i++){const candidate=(base+' copie'+(i>1?' '+i:'')).slice(0,100-extension.length)+extension;if(!used.has(candidate.toLowerCase()))return candidate}
 throw Error('Trop de copies de ce script.');
}
/**
 * Delete several scripts at once, all or nothing: if one is missing or was changed meanwhile, nothing is deleted.
 * @param {{scripts?:any[],scenes?:any[]}} project @param {{id:string,revision?:number}[]} items @param {any[]} [entities]
 */
export function applyScriptDeleteMany(project,items,entities=[]){
 if(!Array.isArray(items)||!items.length||items.length>500)return {ok:false,error:'Aucun script à supprimer.'};
 const ids=[...new Set(items.map(i=>i?.id))];
 if(ids.length!==items.length||ids.some(id=>typeof id!=='string'||!id))return {ok:false,error:'Liste de scripts invalide.'};
 for(const item of items){
  const existing=project.scripts?.find(s=>s.id===item.id);
  if(!existing)return {ok:false,error:'Script introuvable : il a déjà été supprimé.',missingId:item.id};
  if(item.revision!==undefined&&existing.revision!==item.revision)return {ok:false,error:'« '+existing.name+' » a changé. Actualise avant de le supprimer.',changedId:item.id};
 }
 const gone=new Set(ids);
 project.scripts=project.scripts.filter(s=>!gone.has(s.id));
 for(const o of [...entities,...(project.scenes||[]).flatMap(s=>s.entities||[])])for(const id of ids)detachScript(o,id);
 return {ok:true,deletedIds:ids};
}
/**
 * What to do with the scripts the editor kept locally once the project says which scripts it has.
 * A local script the project once had (revision > 0) and no longer has was deleted there: without unsaved changes it
 * is removed from the editor; with unsaved changes it is kept as a new, never-saved file so that nothing typed is lost.
 * @param {{id:string,revision:number,dirty:boolean}[]} local @param {{id:string}[]} hostScripts
 */
export function reconcileWithProject(local,hostScripts){
 const host=new Set((hostScripts||[]).map(s=>s.id)),remove=[],orphan=[];
 for(const d of local)if(!host.has(d.id)&&d.revision>0)(d.dirty?orphan:remove).push(d.id);
 return {remove,orphan};
}
/**
 * Search a text in every script. `docs` are {id,name,folder,text}. Results are in the order of the files given, line by
 * line; `preview` is the line trimmed around the match, `at` the position of the match inside it.
 * @param {{id:string,name:string,folder?:string,text:string}[]} docs @param {string} query
 * @param {{caseSensitive?:boolean,limit?:number}} [options]
 */
export function searchScripts(docs,query,{caseSensitive=false,limit=500}={}){
 const needle=String(query??'');if(!needle)return {results:[],files:0,truncated:false};
 const find=caseSensitive?needle:needle.toLowerCase(),results=[],files=new Set();let truncated=false;
 outer:for(const d of docs){
  const lines=String(d.text??'').split('\n');
  for(let i=0;i<lines.length;i++){
   const line=lines[i],hay=caseSensitive?line:line.toLowerCase();let from=0;
   for(;;){
    const column=hay.indexOf(find,from);if(column<0)break;
    if(results.length>=limit){truncated=true;break outer}
    const start=Math.max(0,column-30),preview=(start>0?'…':'')+line.slice(start,column+needle.length+60).replace(/\t/g,' ');
    results.push({id:d.id,name:d.name,folder:d.folder||'',line:i+1,column:column+1,length:needle.length,preview,at:column-start+(start>0?1:0)});files.add(d.id);
    from=column+Math.max(1,needle.length);
   }
  }
 }
 return {results,files:files.size,truncated};
}


/**
 * Scripts matching what is typed in « open by name »: name starting with it, then name containing it, then path
 * containing it, then letters in order (« plc » finds PlayerController). Case is ignored; an empty query lists everything.
 * @param {{id:string,name:string,folder?:string}[]} docs @param {string} query @returns {{id:string,name:string,folder:string}[]}
 */
export function quickOpenMatches(docs,query,limit=50){
 const q=String(query||'').trim().toLowerCase(),ranked=[];
 for(const d of docs){
  const name=String(d.name).toLowerCase(),full=((d.folder?d.folder+'/':'')+d.name).toLowerCase();let rank=-1;
  if(!q)rank=0;else if(name.startsWith(q))rank=0;else if(name.includes(q))rank=1;else if(full.includes(q))rank=2;
  else{let at=0;for(const ch of full)if(ch===q[at])at++;if(at===q.length)rank=3}
  if(rank>=0)ranked.push({rank,full,item:{id:d.id,name:d.name,folder:d.folder||''}});
 }
 return ranked.sort((a,b)=>a.rank-b.rank||a.full.localeCompare(b.full)).slice(0,limit).map(r=>r.item);
}

// Explorer-only metadata: legacy scripts keep the existing folder field and IDs.
// Explicit empty folders and layout preferences are independent of project data.
export function scriptExplorerFolders(docs,explicit=[]){
 const folders=new Set(['']);
 for(const path of [...explicit,...docs.map(d=>d.folder||'')]){
  let valid;try{valid=scriptFolder(path)}catch{continue}
  while(valid){folders.add(valid);const at=valid.lastIndexOf('/');valid=at<0?'':valid.slice(0,at)}
 }
 return [...folders].sort((a,b)=>a.localeCompare(b));
}
export function scriptExplorerRows(docs,explicit=[],collapsed=new Set()){
 const folders=scriptExplorerFolders(docs,explicit),items=new Map(folders.map(f=>[f,[]])),children=new Map(folders.map(f=>[f,[]]));
 for(const f of folders)if(f){const at=f.lastIndexOf('/');children.get(at<0?'':f.slice(0,at)).push(f)}
 for(const d of docs)items.get(d.folder||'')?.push(d);
 const rows=[];
 function visit(folder,depth){
  const count=docs.filter(d=>(d.folder||'')===folder||!folder||(d.folder||'').startsWith(folder+'/')).length;
  rows.push({kind:'folder',folder,depth,count});
  if(collapsed.has(folder))return;
  for(const d of items.get(folder).sort((a,b)=>a.name.localeCompare(b.name)))rows.push({kind:'file',folder,depth:depth+1,doc:d});
  for(const child of children.get(folder))visit(child,depth+1);
 }
 visit('',0);return rows;
}
export function scriptExplorerPreferences(value){
 const v=value?.version===1?value:{};
 const folders=Array.isArray(v.folders)?[...new Set(v.folders.flatMap(path=>{try{const f=scriptFolder(path);return f?[f]:[]}catch{return []}}))].slice(0,1000):[];
 const bounded=(n,fallback,min,max)=>typeof n==='number'&&Number.isFinite(n)?Math.round(Math.max(min,Math.min(max,n))):fallback;
 return {version:1,folders,width:bounded(v.width,230,140,600),detailsHeight:bounded(v.detailsHeight,260,64,600),linkedOpen:v.linkedOpen===true,keysOpen:v.keysOpen===true,hidden:v.hidden===true};
}
export function validateExplorerMoves(docs,moves){
 const destinations=new Map(moves.map(({doc,folder})=>[doc.id,scriptFolder(folder)])),seen=new Map();
 for(const d of docs){const folder=destinations.get(d.id)??d.folder??'',key=folder+'\0'+d.name.toLowerCase();
  if(seen.has(key)&&(destinations.has(d.id)||destinations.has(seen.get(key))))throw Error('Un script porte déjà ce nom dans le dossier « '+(folder||'Scripts')+' ».');
  seen.set(key,d.id);
 }
 return destinations;
}
