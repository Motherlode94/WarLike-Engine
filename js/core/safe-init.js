// @ts-check
// Runs one step of the editor start-up. A failing step is reported (console, editor Console panel,
// startup guard) but no longer prevents the following steps from running: before, a single error
// left the toolbar and menus half built for the rest of the session.
/** @type {{name:string,error:unknown}[]} */
const failures=(globalThis.__WARLIKE_INIT_FAILURES__??=[]);
/**
 * @template T
 * @param {string} name
 * @param {() => T} step
 * @returns {T|undefined}
 */
export function safeInit(name,step){
 try{return step();}
 catch(error){
  failures.push({name,error});
  console.error('[WarLike] Échec de l’initialisation « '+name+' »',error);
  try{document.dispatchEvent(new CustomEvent('warlike:script-log',{detail:{message:'Initialisation « '+name+' » en échec : '+(/** @type {any} */(error)?.message??error),level:'error'}}));}catch{}
  return undefined;
 }
}
export const initFailures=()=>[...failures];
