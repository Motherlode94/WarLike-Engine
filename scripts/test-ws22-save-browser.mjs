// WS.22 in a real browser, exported game: persistent variables, [Persist] fields,
// a profile and a game slot survive a page reload (real localStorage).
import assert from 'node:assert/strict';
import {exportScene,serve,launch,play,until,scriptFields} from './ws-export-browser.mjs';

const source=`[Persist] public int launches = 0;
public int fromPrefs = 0;
public string profile = "";
public int slots = 0;
Start() {
    launches = launches + 1;
    fromPrefs = Save.GetInt("visits", 0) + 1;
    Save.SetInt("visits", fromPrefs);
    Save.SetProfile("lea");
    profile = Save.Profile();
    Save.Game("checkpoint");
}
Update() {
    slots = Save.SlotCount();
}`;
const entities=[{id:1,name:'Saver',type:'object',x:0,y:0,w:32,h:32,color:'#6f9eaf',warScripts:[{scriptId:'saver',name:'Saver.wls',source}]}];
const folder=await exportScene({entities,mode:'2d',id:'ws22-save',title:'WS.22 Save'});
const {server,origin}=await serve(folder);
const browser=await launch(),errors=[],checks=[];
try{
 const context=await browser.newContext();
 let page=await play(context,origin,{errors});
 let first=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const r=state.entities[0]?.warScripts?.[0]?.runtime;return r?.fields?.slots>=1?r:(r?.error?{error:r.error}:null)});
 assert.equal(first.error||'','');assert.deepEqual([first.fields.launches,first.fields.fromPrefs,first.fields.profile,first.fields.slots],[1,1,'lea',1]);
 const stored=await page.evaluate(()=>Object.keys(localStorage).sort());
 assert.ok(stored.includes('warlike.prefs.v1:ws22-save'),'default profile variables');assert.ok(stored.includes('warlike.prefs.v1:ws22-save#profile'),'active profile remembered');
 assert.ok(stored.some(k=>k==='warlike.save.v1:ws22-save:lea.checkpoint'),'game slot of the profile: '+stored.join(', '));
 checks.push('first session: [Persist], Save.SetInt, profile and Save.Game written to localStorage');
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const second=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const r=state.entities[0]?.warScripts?.[0]?.runtime;return r?.fields?.launches>=1&&r.fields.slots>=1?r:null});
 // The profile chosen in the first session is active from the start: prefs are read in profile « lea ».
 assert.equal(second.fields.launches,2,'[Persist] field came back after a reload');
 assert.equal(second.fields.fromPrefs,1,'variables of profile « lea » start empty (the first visit was saved in the default profile)');
 checks.push('after a reload: [Persist] restored, active profile kept, slots listed');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'ws22-save-browser',result:'PASS',checks},null,1));
}catch(error){console.log(JSON.stringify({test:'ws22-save-browser',result:'FAIL',error:String(error?.stack||error),errors,checks}));process.exitCode=1}
finally{await browser.close();server.close()}
