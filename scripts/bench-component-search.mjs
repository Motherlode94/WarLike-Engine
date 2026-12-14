import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createSearchMatcher as prototype} from '../tests/fixtures/ed-ui04-component-search-prototype.mjs';
import {createSearchMatcher as integrated} from '../js/core/component-search.js';
import {componentChoices} from '../js/core/component-definitions.js';
const out=path.resolve(import.meta.dirname,'../docs/validation/ed-ui04');await mkdir(out,{recursive:true});
const definitions=componentChoices('3d').map(({id,name})=>({id,name})),query='c:rigidbody t:enemy l:units p:mass=1',report={prototype:'db467810c679f8923a1b8ff31238b01e9641484c',prototypeBlob:'97abf1f10f9eafbcd05c98be38f55dac65bfde92',query,definitions:definitions.length,environment:{node:process.version,platform:process.platform,arch:process.arch},measurements:[]};
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
for(const count of [100,500,1000,5000,10000]){
 const objects=Array.from({length:count},(_,i)=>({id:i+1,name:'Object '+(i+1),tags:i%7===0?['Enemy']:[],layer:i%3===0?'Units':'Default',...(i%5===0?{rigidbody3d:{mass:i%11+1,enabled:false}}:{})})),before=JSON.stringify(objects),expected=objects.filter((o,i)=>i%5===0&&i%7===0&&i%3===0&&i%11===0).map(o=>o.id);
 for(const [variant,compile] of [['prototype',prototype],['integrated',integrated]]){
  const samples=[];for(let repeat=0;repeat<5;repeat++){let start=performance.now();const matcher=compile(query,definitions),cold=objects.filter(matcher).map(o=>o.id),coldMs=performance.now()-start;start=performance.now();const warm=objects.filter(matcher).map(o=>o.id),warmMs=performance.now()-start;assert.deepEqual(cold,expected);assert.deepEqual(warm,expected);samples.push({coldMs,warmMs})}
  assert.equal(JSON.stringify(objects),before);report.measurements.push({variant,count,matches:expected.length,coldMs:median(samples.map(s=>s.coldMs)),warmMs:median(samples.map(s=>s.warmMs)),samples});
 }
}
report.status='PASS';await writeFile(path.join(out,'predicate-benchmark.json'),JSON.stringify(report,null,2)+'\n');for(const r of report.measurements)console.log(r.variant,r.count,r.coldMs.toFixed(2),r.warmMs.toFixed(2),r.matches);
