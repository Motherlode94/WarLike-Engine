import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import {gameRuntimeFiles} from '../js/core/game-build.js';
import {survivalTools} from '../js/core/survival-tools.js';
import {get3dAsset} from '../js/assets/catalog-3d.js';
import {resolveThumbnailUrl,thumbnailAtlasFiles} from '../js/assets/thumbnail-atlas.js';
const root=path.resolve(import.meta.dirname,'..');
const previewDirs=[];for(const vendor of readdirSync(path.join(root,'assets/free'),{withFileTypes:true}))if(vendor.isDirectory())for(const pack of readdirSync(path.join(root,'assets/free',vendor.name),{withFileTypes:true}))if(pack.isDirectory()&&existsSync(path.join(root,'assets/free',vendor.name,pack.name,'previews')))previewDirs.push(path.join('assets/free',vendor.name,pack.name,'previews'));

test('every previews folder holds only its atlas: no loose thumbnails to blow the Pages file limit',()=>{
 assert.ok(previewDirs.length>=100);
 for(const dir of previewDirs){
  const files=readdirSync(path.join(root,dir)),index=JSON.parse(readFileSync(path.join(root,dir,'atlas.json'),'utf8'));
  assert.deepEqual(files.filter(f=>f!=='atlas.json'&&!/^atlas-\d+\.webp$/.test(f)),[],dir+' has loose thumbnails: run scripts/assets/build-thumbnail-atlases.py');
  assert.deepEqual([...files].filter(f=>f.endsWith('.webp')).sort(),[...index.sheets].sort(),dir);
  for(const [name,[sheet,x,y,w,h]] of Object.entries(index.items))assert.ok(index.sheets[sheet]&&w>0&&h>0&&x>=0&&y>=0,dir+'/'+name);
 }
});
test('URLs outside a sheet are returned unchanged (remote, imported and user thumbnails)',async()=>{
 const saved=globalThis.fetch;globalThis.fetch=async()=>({ok:false});
 try{
  assert.equal(await resolveThumbnailUrl('https://example.com/a.png'),'https://example.com/a.png');
  assert.equal(await resolveThumbnailUrl('./assets/free/kenney/none/previews/missing.png'),'./assets/free/kenney/none/previews/missing.png');
  assert.equal(await resolveThumbnailUrl(''),'');
 }finally{globalThis.fetch=saved}
});
test('game export ships the sheet and index of survival tool thumbnails, not the whole library',()=>{
 const tool=Object.values(survivalTools).map(t=>get3dAsset(t.modelId)).find(a=>a?.thumbnailUrl?.startsWith('./assets/free/'));
 assert.ok(tool,'a survival tool with a packed thumbnail');
 const dir=tool.thumbnailUrl.slice(2,tool.thumbnailUrl.lastIndexOf('/')+1),index=JSON.parse(readFileSync(path.join(root,dir,'atlas.json'),'utf8'));
 const [indexFile,sheetFile]=thumbnailAtlasFiles(tool.thumbnailUrl.slice(2),index);
 const other=previewDirs.map(d=>d+'/').find(d=>d!==dir);
 const files=['index.html',indexFile,sheetFile,other+'atlas.json',other+'atlas-0.webp'];
 const selected=gameRuntimeFiles(files,{project:{scenes:[{entities:[{survival:{}}]}]}});
 assert.ok(selected.includes(indexFile));assert.ok(selected.includes(sheetFile));
 assert.ok(!selected.includes(other+'atlas.json'));assert.ok(!selected.includes(other+'atlas-0.webp'));
});
