// The editor's CSS is layered with !important overrides; each new one makes the next fix harder.
// This budget may only go down. When you remove some, lower BUDGET to the new count.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),BUDGET=1984;
const skip=new Set(['node_modules','.git','.validation-tools','vendor','docs']);
function count(dir,out){for(const entry of readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);
 if(entry.isDirectory()){if(!skip.has(entry.name))count(file,out)}
 else if(entry.name.endsWith('.css')){const n=(readFileSync(file,'utf8').match(/!\s*important/g)||[]).length;if(n)out[path.relative(root,file)]=n}}return out}
test('CSS !important count never grows past its budget',()=>{
 const per=count(root,{}),total=Object.values(per).reduce((a,b)=>a+b,0);
 const top=Object.entries(per).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([f,n])=>f+': '+n).join(', ');
 assert.ok(total<=BUDGET,`${total} !important declarations, budget is ${BUDGET}. Fix specificity instead of adding overrides. Largest: ${top}`);
});
