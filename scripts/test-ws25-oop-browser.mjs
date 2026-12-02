// WS.25 in a real browser, exported game: abstract classes, inheritance and override,
// encapsulated state behind properties, objects kept between frames, and a [Persist]
// object with a cycle that survives a page reload (real localStorage).
import assert from 'node:assert/strict';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const source=`abstract class Ennemi {
    private int pv;
    public string Nom { get; private set; }
    public Ennemi(string nom, int vie) { Nom = nom; pv = vie; }
    public abstract int Score();
    public virtual void Toucher(int d) { pv = pv - d; }
    public bool Mort { get { return pv <= 0; } }
}
class Gobelin : Ennemi {
    public Gobelin() : base("Gobelin", 3) { }
    public override int Score() { return 5; }
}
class Dragon : Ennemi {
    private int armure = 2;
    public Dragon() : base("Dragon", 6) { }
    public override int Score() { return 100; }
    public override void Toucher(int d) { if (armure > 0) { armure--; return; } base.Toucher(d); }
}
class Partie { public int score; public int lancements; public Partie moi; }
[Persist] Partie partie;
public int score = 0;
public int lancements = 0;
public bool cycle = false;
public string tues = "";
Ennemi a;
Ennemi b;
Start() {
    if (partie == null) { partie = new Partie(); partie.moi = partie; }
    partie.lancements++;
    partie.score = 0;
    a = new Gobelin();
    b = new Dragon();
}
Update() {
    if (!a.Mort) { a.Toucher(1); if (a.Mort) { partie.score += a.Score(); tues = tues + a.Nom + " "; } }
    if (!b.Mort) { b.Toucher(1); if (b.Mort) { partie.score += b.Score(); tues = tues + b.Nom; } }
    score = partie.score;
    lancements = partie.lancements;
    cycle = partie.moi == partie;
}`;
const entities=[{id:1,name:'Arena',type:'object',x:0,y:0,w:32,h:32,color:'#6f9eaf',warScripts:[{scriptId:'arena',name:'Arena.wls',source}]}];
const folder=await exportScene({entities,mode:'2d',id:'ws25-oop',title:'WS.25 OOP'});
const {server,origin}=await serve(folder);
const browser=await launch(),errors=[],checks=[];
const runtime=page=>until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const r=state.entities[0]?.warScripts?.[0]?.runtime;return r?.error?{error:r.error}:r?.fields?.score===105?r:null});
try{
 const context=await browser.newContext();
 let page=await play(context,origin,{errors});
 const first=await runtime(page);
 assert.equal(first.error||'','');
 assert.equal(first.fields.tues,'Gobelin Dragon','the goblin dies first, the dragon\'s armour (override + base call) delays it');
 assert.deepEqual([first.fields.score,first.fields.lancements,first.fields.cycle],[105,1,true]);
 checks.push('abstract Ennemi, Gobelin and Dragon (override + base.Toucher), private state behind properties: score 105');
 const stored=await page.evaluate(()=>localStorage.getItem('warlike.prefs.v1:ws25-oop'));
 assert.match(stored||'',/"\$class":"Partie"/,'the [Persist] object is stored with its class');
 checks.push('[Persist] Partie object written to localStorage with $class/$ref');
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const second=await runtime(page);
 assert.equal(second.error||'','');assert.equal(second.fields.lancements,2,'the object came back after a reload');assert.equal(second.fields.cycle,true,'its self-reference too');
 checks.push('after a reload: the persisted object is restored with its cycle (lancements 2)');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'ws25-oop-browser',result:'PASS',checks},null,1));
}catch(error){console.log(JSON.stringify({test:'ws25-oop-browser',result:'FAIL',error:String(error?.stack||error),errors,checks}));process.exitCode=1}
finally{await browser.close();server.close()}
