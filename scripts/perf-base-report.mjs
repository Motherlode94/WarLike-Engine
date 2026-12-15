import {writeFile} from 'node:fs/promises';
import {cpus,totalmem,platform,arch} from 'node:os';
import {runPhysicsStress} from './physics-stress-report.mjs';
import {ENGINE_VERSION} from '../js/core/engine-version.js';
const budgets=[20,50,100,250,500];
const steps=Number(process.env.WARLIKE_PERF_STEPS??600);
const report={schema:'warlike.perf-base.v1',version:ENGINE_VERSION,createdAt:new Date().toISOString(),environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,systemMemoryBytes:totalmem()},steps,results:[],limitations:['Physics WASM only; not RTS units, browser FPS, GPU or VRAM.','1000 bodies exceed current fixture limit of 512; browser scenarios require separate certification.','No performance threshold or hardware-independent claim.']};
for(const bodies of budgets){
 const before=process.memoryUsage();
 const start=performance.now();
 const result=await runPhysicsStress({bodies,steps});
 const after=process.memoryUsage();
 report.results.push({...result,wallMs:performance.now()-start,memoryBefore:before,memoryAfter:after});
}
report.passed=report.results.every(r=>r.passed);
const json=JSON.stringify(report,null,2)+'\n';
if(process.argv[2])await writeFile(process.argv[2],json);
process.stdout.write(json);
if(!report.passed)process.exitCode=1;
