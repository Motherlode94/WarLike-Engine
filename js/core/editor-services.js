// Optional authoring adapters. The exported player never installs these.
const unavailable=()=>{throw Error('Cette commande nécessite WarLike Editor.');};
export const editorServices={enabled:false,record(){},syncFootprintGizmos(/** @type {any[]} */_entities,/** @type {any[]} */_selected,/** @type {string} */_mode,/** @type {boolean} */_editorView){},renderHistory(){},drawOverlay2d(){},initSceneGizmo3d:()=>()=>{},makeWindowResizable(){},csharpConversionHint:()=>'',loadAdventureCampaign:unavailable,loadSurvivalScene:unavailable,createHeroForgeScene:unavailable};
export function installEditorServices(services){Object.assign(editorServices,services,{enabled:true});}
