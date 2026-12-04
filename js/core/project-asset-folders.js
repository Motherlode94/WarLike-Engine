// Virtual catalog folders. These never write to project documents or saved scenes.
export const warlikeAssetFolder='WarLike';
export const assetInProjectFolder=(asset,folder)=>folder==='All'||
 (folder===warlikeAssetFolder?asset.collection==='WarLike Originals':asset.category===folder);
export function projectAssetFolders(mode,assets,categories2d=[]){
 if(mode!=='3d')return categories2d;
 return [...new Set(['All',...(assets.some(a=>assetInProjectFolder(a,warlikeAssetFolder))?[warlikeAssetFolder]:[]),...assets.map(a=>a.category),'Weapons'])];
}
