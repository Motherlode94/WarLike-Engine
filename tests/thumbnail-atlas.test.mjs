import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import {gameRuntimeFiles} from '../js/core/game-build.js';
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
