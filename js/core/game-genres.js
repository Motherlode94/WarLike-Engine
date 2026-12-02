// Shared project metadata. This module has no engine, DOM or scene-factory imports.
// WarLike creates blank projects only, as Unity does: there is no game genre to choose.
// Older projects may still carry a genre name; it is kept as written and has no effect.
export const genreTemplates={
 sandbox:{label:'Projet vierge',description:'Une scène minimale à construire librement',modes:['2d','3d'],stage:'blank',features:['Une scène minimale à construire librement']}
};
const legacyName=value=>typeof value==='string'&&/^[a-z0-9-]{1,40}$/.test(value);
export const normalizeGenre=value=>legacyName(value)?value:'sandbox';
export const genreCompatible=(genre,mode)=>legacyName(genre)&&['2d','3d'].includes(mode);
export const compatibleGenres=mode=>Object.entries(genreTemplates).filter(([,template])=>template.modes.includes(mode));
export const genreForMode=genre=>normalizeGenre(genre);
export const genreLabel=()=>genreTemplates.sandbox.label;
export const genreStage=()=>'Projet libre';
export const resolveGameGenre=value=>normalizeGenre(value);
