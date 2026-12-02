// WS.23 in a real browser, exported game: a cannon instantiates bullets from a hidden
// model (with a child), each bullet moves with its own script and is destroyed after a
// delay; destroyed copies leave the scene; the pool reuses objects.
import assert from 'node:assert/strict';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const cannon=`public int fired = 0;
public int pooledReuse = 0;
private float wait = 0;
Start() {
    Prefab.Preload("Orb", 2);
    int a = Instantiate("Orb");
    Prefab.Release(a);
    int b = Instantiate("Orb");
    if (a == b) { pooledReuse = 1; }
    Destroy(b);
}
Update() {
    wait = wait - Time.deltaTime;
    if (wait <= 0 && fired < 6) {
        wait = .1;
        fired = fired + 1;
        int bullet = Instantiate("Bullet", Vector3(fired, 2, 0), 0);
        Destroy(bullet, .4);
    }
}`;
const bullet=`public float speed = 3;
Update() {
    transform.Translate(speed * Time.deltaTime, 0, 0);
}`;
const entities=[
 {id:1,name:'Cannon',type:'object',x:0,y:0,w:32,h:32,color:'#6f9eaf',warScripts:[{scriptId:'cannon',name:'Cannon.wls',source:cannon}]},
 {id:2,name:'Bullet',type:'object',x:0,y:0,w:8,h:8,color:'#ffcc00',visible:false,enabled:false,warScripts:[{scriptId:'bullet',name:'Bullet.wls',source:bullet}]},
 {id:3,name:'Glow',type:'object',x:2,y:2,w:4,h:4,color:'#ffffff',parentId:2},
 {id:4,name:'Orb',type:'object',x:0,y:0,w:8,h:8,color:'#88ccff',visible:false,enabled:false}
];
const folder=await exportScene({entities,mode:'2d',id:'ws23-prefab',title:'WS.23 Prefab'});
const {server,origin}=await serve(folder);
const browser=await launch(),errors=[],checks=[];
try{
 const page=await play(await browser.newContext(),origin,{errors});
 const look=()=>page.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const cannon=state.entities.find(o=>o.id===1).warScripts[0].runtime;const bullets=state.entities.filter(o=>o._spawned&&o.name==='Bullet (copie)');return {fired:cannon?.fields?.fired??0,reuse:cannon?.fields?.pooledReuse,error:cannon?.error||'',bullets:bullets.map(b=>({id:b.id,x:b.x,destroyed:!!b._sequenceDestroyed,children:state.entities.filter(o=>o.parentId===b.id).length,moved:b.warScripts?.[0]?.runtime?.error===''})),total:state.entities.length}});
 const during=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.filter(o=>o._spawned&&o.name==='Bullet (copie)'&&!o._sequenceDestroyed).length>=2}).then(look);
 assert.equal(during.error,'');assert.equal(during.reuse,1,'the pool gave back the released Orb');
 assert.ok(during.bullets.every(b=>b.children===1),'each bullet has its own copy of the child');
 const first=during.bullets[0];await page.waitForTimeout(150);
 const later=await look();const same=later.bullets.find(b=>b.id===first.id);assert.ok(!same||same.x>first.x,'the bullet\'s own script moves it');
 checks.push('bullets instantiated from a hidden model, with their child, moved by their own script; pool reused');
 const after=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const cannon=state.entities.find(o=>o.id===1).warScripts[0].runtime;return cannon?.fields?.fired===6&&!state.entities.some(o=>o._spawned&&o.name==='Bullet (copie)')}).then(look);
 assert.equal(after.bullets.length,0,'destroyed copies left the scene');
 checks.push('6 bullets destroyed after 0.4 s and removed from the scene ('+after.total+' objects left)');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'ws23-prefab-browser',result:'PASS',checks},null,1));
}catch(error){console.log(JSON.stringify({test:'ws23-prefab-browser',result:'FAIL',error:String(error?.stack||error),errors,checks}));process.exitCode=1}
finally{await browser.close();server.close()}
