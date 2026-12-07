// @ts-check
// Data tables (like Unreal DataTables or Unity ScriptableObjects in a table): typed game data that the
// designer edits in Window › Données › Tables de données and scripts read at run time — item stats for an
// RPG, unit costs for a strategy game, weapon values for a shooter, level parameters for a platformer.
// A generic tool, no genre code (WL-ENGINE-001). Stored in gameProject.dataTables (saved with the project
// and the exported game); a project made before this tool has none ([]). Read-only for scripts: values
// that change during a game belong to variables or Save.
//
// WarScript:
//   DataTable.GetInt / GetFloat / GetString / GetBool (table, row, column [, default])
//   DataTable.Exists (table, row) · DataTable.RowCount (table) · DataTable.RowKey (table, index)
//   DataTable.FindRow (table, column, value)      first row whose column equals value, or ""
// A missing table, row or column gives the default (0, "", false) and never stops the game.

export const DATA_TYPES=Object.freeze(['int','float','string','bool']);
export const DATA_LIMITS=Object.freeze({tables:32,columns:48,rows:2000,text:1000});
export const DATA_SCRIPT_CALLS=Object.freeze(['DataTable.GetInt','DataTable.GetFloat','DataTable.GetString','DataTable.GetBool','DataTable.Exists','DataTable.RowCount','DataTable.RowKey','DataTable.FindRow']);
const NAME=/^[A-Za-z_][A-Za-z0-9_]{0,39}$/,KEY=/^[A-Za-z0-9_.-]{1,64}$/;
const reserved=new Set(['__proto__','constructor','prototype']);
export const validTableName=(/** @type {unknown} */v)=>typeof v==='string'&&NAME.test(v)&&!reserved.has(v);
export const validRowKey=(/** @type {unknown} */v)=>typeof v==='string'&&KEY.test(v)&&!reserved.has(v);

/** A cell value in its column type; anything else becomes the type's empty value. @param {string} type @param {unknown} value */
export function coerceCell(type,value){
 if(type==='int'){const n=typeof value==='string'?Number(value.trim()):Number(value);return Number.isFinite(n)?Math.trunc(n):0}
 if(type==='float'){const n=typeof value==='string'?Number(value.trim().replace(',','.')):Number(value);return Number.isFinite(n)?n:0}
 if(type==='bool')return value===true||(typeof value==='string'&&/^(true|vrai|oui|yes|1)$/i.test(value.trim()))||value===1;
 return value==null?'':String(value).slice(0,DATA_LIMITS.text);
}
/**
 * @typedef {{name:string,type:'int'|'float'|'string'|'bool'}} DataColumn
 * @typedef {{key:string,values:Record<string,any>}} DataRow
 * @typedef {{id:string,name:string,columns:DataColumn[],rows:DataRow[]}} DataTable
 */
/** Valid tables only, in their limits, with typed cells; unknown or damaged entries are dropped. @param {unknown} value @returns {DataTable[]} */
export function sanitizeDataTables(value){
 if(!Array.isArray(value))return [];
 /** @type {DataTable[]} */const out=[];const names=new Set();
 for(const t of value.slice(0,DATA_LIMITS.tables)){
  if(!t||typeof t!=='object'||!validTableName(t.name)||names.has(t.name))continue;names.add(t.name);
  /** @type {DataColumn[]} */const columns=[];const cols=new Set();
  for(const c of Array.isArray(t.columns)?t.columns.slice(0,DATA_LIMITS.columns):[]){if(c&&validTableName(c.name)&&c.name!=='key'&&!cols.has(c.name)&&DATA_TYPES.includes(c.type)){cols.add(c.name);columns.push({name:c.name,type:c.type})}}
  /** @type {DataRow[]} */const rows=[];const keys=new Set();
  for(const r of Array.isArray(t.rows)?t.rows.slice(0,DATA_LIMITS.rows):[]){
   if(!r||!validRowKey(r.key)||keys.has(r.key))continue;keys.add(r.key);
   const src=r.values&&typeof r.values==='object'?r.values:{};
   rows.push({key:r.key,values:Object.fromEntries(columns.map(c=>[c.name,coerceCell(c.type,src[c.name])]))});
  }
  out.push({id:typeof t.id==='string'&&KEY.test(t.id)?t.id:'table-'+t.name,name:t.name,columns,rows});
 }
 return out;
}
/** @param {any} project @param {unknown} name */
const tableOf=(project,name)=>Array.isArray(project?.dataTables)?project.dataTables.find((/** @type {DataTable} */t)=>t?.name===name)||null:null;
/** @param {any} project @param {unknown} table @param {unknown} row */
const rowOf=(project,table,row)=>tableOf(project,table)?.rows?.find((/** @type {DataRow} */r)=>r.key===row)||null;

/** WarScript DataTable.* calls. @param {any} ctx @param {string} name @param {any[]} args */
export function callDataScript(ctx,name,args){
 const project=ctx?.project,[table,row,column]=args;
 const get=(/** @type {'int'|'float'|'string'|'bool'} */type,/** @type {any} */empty)=>{
  if(args.length<3||args.length>4)throw Error(name+' attend (table, ligne, colonne [, défaut]).');
  const fallback=args.length===4?coerceCell(type,args[3]):empty,t=tableOf(project,table),r=rowOf(project,table,row);
  const c=t?.columns.find((/** @type {DataColumn} */c)=>c.name===column);if(!r||!c||!Object.hasOwn(r.values,c.name))return fallback;
  return coerceCell(type,r.values[c.name]);
 };
 switch(name){
  case 'DataTable.GetInt':return get('int',0);
  case 'DataTable.GetFloat':return get('float',0);
  case 'DataTable.GetString':return get('string','');
  case 'DataTable.GetBool':return get('bool',false);
  case 'DataTable.Exists':if(args.length!==2)throw Error('DataTable.Exists attend (table, ligne).');return !!rowOf(project,table,row);
  case 'DataTable.RowCount':if(args.length!==1)throw Error('DataTable.RowCount attend (table).');return tableOf(project,table)?.rows.length||0;
  case 'DataTable.RowKey':{if(args.length!==2)throw Error('DataTable.RowKey attend (table, index).');const i=Number(row);return Number.isInteger(i)?tableOf(project,table)?.rows[i]?.key??'':''}
  case 'DataTable.FindRow':{if(args.length!==3)throw Error('DataTable.FindRow attend (table, colonne, valeur).');const t=tableOf(project,table),c=t?.columns.find((/** @type {DataColumn} */c)=>c.name===row);if(!c)return '';const wanted=coerceCell(c.type,column);return t.rows.find((/** @type {DataRow} */r)=>r.values[c.name]===wanted)?.key??''}
 }
 throw Error('Méthode DataTable inconnue : '+name);
}

// CSV (spreadsheet copy-paste): header « key,colonne:type,… » (type optional, inferred from the values);
// separators , ; or tab; quotes "…" with "" escapes.
/** @param {string} text @returns {string[][]} */
export function parseCsv(text){
 const lines=String(text||'').replace(/^﻿/,'').split(/\r?\n/).filter(l=>l.trim()!=='');if(!lines.length)return [];
 const sep=lines[0].includes('\t')?'\t':lines[0].includes(';')&&!lines[0].includes(',')?';':',';
 return lines.map(line=>{const cells=[];let cur='',quoted=false;for(let i=0;i<line.length;i++){const ch=line[i];
  if(quoted){if(ch==='"'&&line[i+1]==='"'){cur+='"';i++}else if(ch==='"')quoted=false;else cur+=ch}
  else if(ch==='"'&&cur==='')quoted=true;else if(ch===sep){cells.push(cur);cur=''}else cur+=ch}
  cells.push(cur);return cells.map(c=>c.trim())});
}
/** A table from CSV text. @param {string} name @param {string} text @returns {DataTable} */
export function tableFromCsv(name,text){
 const grid=parseCsv(text);if(grid.length<1)throw Error('CSV vide.');
 const [head,...body]=grid;if(!head.length||!/^key$/i.test(head[0]))throw Error('La première colonne du CSV doit s’appeler « key ».');
 const columns=head.slice(1).map((h,i)=>{const [col,typed]=h.split(':').map(s=>s.trim());const values=body.map(r=>r[i+1]??'').filter(v=>v!=='');
  const type=DATA_TYPES.includes(/** @type {any} */(typed))?typed:values.length&&values.every(v=>/^-?\d+$/.test(v))?'int':values.length&&values.every(v=>/^-?\d+([.,]\d+)?$/.test(v))?'float':values.length&&values.every(v=>/^(true|false|vrai|faux|oui|non|yes|no)$/i.test(v))?'bool':'string';
  return {name:col,type}});
 const table=sanitizeDataTables([{name,columns,rows:body.map(r=>({key:r[0],values:Object.fromEntries(columns.map((c,i)=>[c.name,r[i+1]]))}))}])[0];
 if(!table)throw Error('Nom de table invalide : lettres, chiffres et _, 40 caractères, sans commencer par un chiffre.');
 const dropped=columns.length-table.columns.length;if(dropped)throw Error('Nom de colonne invalide ou en double dans l’en-tête (lettres, chiffres et _).');
 return table;
}
/** @param {DataTable} table */
export function tableToCsv(table){
 const esc=(/** @type {any} */v)=>{const s=String(v);return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
 return [['key',...table.columns.map(c=>c.name+':'+c.type)].join(','),...table.rows.map(r=>[r.key,...table.columns.map(c=>r.values[c.name])].map(esc).join(','))].join('\n');
}
