import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Every thumbnail sheet named by an atlas.json exists and is a real WebP: an interrupted
// build once left two sheets empty, and nothing noticed.
const root=fileURLToPath(new URL('../assets/free',import.meta.url));
test('every thumbnail sheet of every pack exists and is a non-empty WebP image',()=>{
 let packs=0;
 for(const provider of readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()))for(const pack of readdirSync(join(root,provider.name),{withFileTypes:true}).filter(d=>d.isDirectory())){
  const dir=join(root,provider.name,pack.name,'previews'),index=join(dir,'atlas.json');if(!existsSync(index))continue;packs++;
  const atlas=JSON.parse(readFileSync(index,'utf8'));assert.ok(atlas.sheets.length>0,index);
  for(const sheet of atlas.sheets){const file=join(dir,sheet);assert.ok(existsSync(file),file+' is missing');assert.ok(statSync(file).size>100,file+' is empty');
   const head=readFileSync(file).subarray(0,12);assert.equal(head.toString('latin1',0,4),'RIFF',file);assert.equal(head.toString('latin1',8,12),'WEBP',file)}
  for(const [name,[sheet]] of Object.entries(atlas.items))assert.ok(sheet<atlas.sheets.length,index+' '+name)}
 assert.ok(packs>50,'packs checked: '+packs);
});
