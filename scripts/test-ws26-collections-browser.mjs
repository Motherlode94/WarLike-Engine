// WS.26 in a real browser, exported game: a List of objects updated every frame,
// arrays, foreach over a Dictionary, and a [Persist] Dictionary that survives a page reload.
import assert from 'node:assert/strict';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const source=`class Ennemi { public string nom; public int pv; public Ennemi(string n, int v){ nom = n; pv = v; } }
[Persist] Dictionary<string, int> tableau = new Dictionary<string, int>();
List<Ennemi> vague = new List<Ennemi>();
int[] degats = { 1, 2, 3 };
public int restants = -1;
public int frame = 0;
public string tues = "";
public string bilan = "";
public int parties = 0;
Start() {
    string[] noms = { "Gobelin", "Orc", "Troll" };
    for (int i = 0; i < noms.Length; i++) { vague.Add(new Ennemi(noms[i], (i + 1) * 3)); }
    tableau["parties"] = tableau.GetValueOrDefault("parties", 0) + 1;
    parties = tableau["parties"];
}
Update() {
    frame++;
    List<Ennemi> morts = new List<Ennemi>();
    foreach (Ennemi e in vague) {
        e.pv = e.pv - degats[frame % degats.Length];
        if (e.pv <= 0) { morts.Add(e); }
    }
    foreach (Ennemi m in morts) {
        vague.Remove(m);
        tues = tues + m.nom + " ";
        if (!tableau.ContainsKey(m.nom)) { tableau[m.nom] = 0; }
        tableau[m.nom] += 1;
    }
    restants = vague.Count;
    bilan = "";
    foreach (var p in tableau) { bilan = bilan + p.Key + ":" + p.Value + " "; }
}`;
const entities=[{id:1,name:'Wave',type:'object',x:0,y:0,w:32,h:32,color:'#6f9eaf',warScripts:[{scriptId:'wave',name:'Wave.wls',source}]}];
const folder=await exportScene({entities,mode:'2d',id:'ws26-collections',title:'WS.26 Collections'});
const {server,origin}=await serve(folder);
const browser=await launch(),errors=[],checks=[];
const finished=page=>until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const r=state.entities[0]?.warScripts?.[0]?.runtime;return r?.error?{error:r.error}:r?.fields?.restants===0?r:null});
try{
 const context=await browser.newContext();
 let page=await play(context,origin,{errors});
 const first=await finished(page);
 assert.equal(first.error||'','');
 assert.equal(first.fields.tues.trim().split(' ').length,3,'the three enemies died: '+first.fields.tues);
 assert.equal(first.fields.bilan.trim(),'parties:1 '+first.fields.tues.trim().split(' ').map(n=>n+':1').join(' '),'foreach over the dictionary, in insertion order');
 checks.push('List<Ennemi> emptied by foreach + Remove, array of damage, Dictionary tally: '+first.fields.bilan.trim());
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const second=await finished(page);
 assert.equal(second.error||'','');assert.equal(second.fields.parties,2,'the [Persist] dictionary came back');
 assert.match(second.fields.bilan,/Gobelin:2/,'its counts kept growing');
 checks.push('after a reload: [Persist] Dictionary restored and updated ('+second.fields.bilan.trim()+')');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'ws26-collections-browser',result:'PASS',checks},null,1));
}catch(error){console.log(JSON.stringify({test:'ws26-collections-browser',result:'FAIL',error:String(error?.stack||error),errors,checks}));process.exitCode=1}
finally{await browser.close();server.close()}
