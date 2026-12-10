// WarScript C# lot 2 in a real browser.
//  1. Editor, new 2D project: a MonoBehaviour that declares an enum is shown in the Inspector with a list of the
//     enum's values; choosing another value is saved on the component. In Play the script uses that enum,
//     string methods and formats, LINQ, try/catch, a computed property, an interface, a struct, an event
//     (delegate), a static helper class, optional arguments, a local function and a switch expression.
//     Stop restores the scene.
//  2. Exported 2D game: the same script runs from the exported files.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/warscript-csharp-lot2');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'warscript-csharp-lot2-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;

const SCRIPT=`using UnityEngine;
using System;
using System.Linq;
using System.Collections.Generic;

public class Inventory : MonoBehaviour
{
    public enum Rarity { Common, Rare, Epic = 5 }
    public Rarity rarity = Rarity.Common;
    public string summary = "";
    public string grade = "";
    public string caught = "";
    public int total;
    public int hits;
    public int area;
    public event Action<int> OnHit;

    int _gold = 10;
    public int Gold { get { return _gold; } set { _gold = Mathf.Clamp(value, 0, 100); } }

    interface IPriced { int Price(); }
    struct Slot { public int count; }
    class Sword : IPriced { public int Price() => 30; }
    static class Bonus { public const int Base = 2; public static int For(Rarity r) => r == Rarity.Epic ? 10 : Base; }

    int Add(int a, int b = 1) { return a + b; }

    void Start()
    {
        List<string> items = new List<string> { "épée", "arc", "potion", "arc" };
        int Weight(string s) => s.Length;
        summary = string.Join(",", items.Distinct().Select(s => s.ToUpper()).ToList()) + $" | {items.Where(s => s.StartsWith("a")).Count()} | {3.14159f:F2}";
        total = items.Sum(s => Weight(s)) + Add(1) + Bonus.For(rarity);
        grade = rarity switch { Rarity.Epic => "violet", Rarity.Rare => "bleu", _ => "gris" };
        try { int[] slots = new int[2]; slots[3] = 1; }
        catch (IndexOutOfRangeException e) { caught = "index"; }
        finally { caught += "!"; }
        Gold += 500;
        IPriced p = new Sword();
        Slot a = new Slot(); Slot b = a; b.count = 7;
        area = p.Price() + a.count + b.count;
        OnHit += v => hits += v;
        OnHit?.Invoke(4);
    }
}`;
const o=(id,name,props={})=>({id,name,type:'object',x:0,y:0,w:32,h:32,rotation:0,color:'#8d99a6',...props});
const scene=()=>[o(1,'Coffre',{x:0,y:100,w:48,h:48,color:'#e5ab68',warScripts:[{scriptId:'inv',name:'Inventory.wls',enabled:true,values:{},unityAxes:true}]})];
const scripts=[{id:'inv',name:'Inventory.wls',language:'warscript',source:SCRIPT,revision:1}];
const fields=`(async()=>{const {state}=await ${load('state.js')};const e=state.entities.find(o=>o.id===1);const r=e?.warScripts?.[0]?.runtime;return {playing:state.playing,fields:r?.fields,error:r?.error,values:e?.warScripts?.[0]?.values}})()`;

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function('arg',`const {entities,scripts}=arg;return (async()=>{
  const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  createProject('WarScript C# lot 2','2d');state.entities.push(...entities);state.nextId=20;gameProject.scripts=[...(gameProject.scripts||[]),...scripts];state.camera.x=0;state.camera.y=0;state.camera.zoom=1;
  state.selected=[1];notify();if(!saveProject())throw Error('save');return true})()`),{entities:scene(),scripts});
 await page.locator('#hubClose').click().catch(()=>{});
 await page.waitForTimeout(400);
 // Inspector: the enum field is a list of the enum's values.
 const select=page.locator('select[aria-label="WarScript rarity"]');
 await select.waitFor({state:'attached',timeout:5000});
 // The component card may be folded: open it as a user would.
 await page.evaluate(()=>{for(const el=document.querySelector('select[aria-label="WarScript rarity"]');;){let d=el.closest('details:not([open])');if(!d)break;d.open=true}});
 await select.scrollIntoViewIfNeeded();await select.waitFor({timeout:5000});
 const options=await select.evaluate(s=>({value:s.options[s.selectedIndex]?.textContent,options:[...s.options].map(x=>x.textContent)}));
 assert.deepEqual(options,{value:'Common',options:['Common','Rare','Epic']},JSON.stringify(options));
 checks.push('Inspector: public Rarity rarity is a list Common / Rare / Epic (Common selected)');
 await select.selectOption({label:'Epic'});await page.waitForTimeout(200);
 const saved=await page.evaluate(new Function('return '+fields));
 assert.deepEqual(saved.values.rarity,{$enum:'Rarity',value:'Epic',index:5},JSON.stringify(saved.values));
 checks.push('choosing Epic stores {$enum:"Rarity", value:"Epic", index:5} on the component');
 await page.screenshot({path:path.join(output,'editor-inspector.png')});
 const authored=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const ran=await until(page,new Function(`return (async()=>{const s=await ${fields};return s.fields&&s.fields.hits>0?s:null})()`),null,{timeout:20000}).catch(async error=>{console.log('STATE',JSON.stringify(await page.evaluate(new Function('return '+fields))));throw error});
 const f=ran.fields;
 assert.equal(ran.error,'');
 assert.equal(f.summary,'ÉPÉE,ARC,POTION | 2 | 3.14');
 checks.push('string.Join + LINQ Distinct/Select/Where + ToUpper + $"{x:F2}" → '+f.summary);
 assert.equal(f.total,4+3+6+3+2+10,'Sum with a local function + optional argument + static class with the Epic value');
 assert.equal(f.grade,'violet');assert.equal(f.caught,'index!');assert.equal(f.hits,4);assert.equal(f.area,37);
 checks.push('Play: total '+f.total+' (Sum, local function, Add(1), Bonus.For(Epic)); switch expression → '+f.grade+'; try/catch/finally → '+f.caught+'; event += / ?.Invoke → hits '+f.hits+'; interface + struct copy → '+f.area);
 const gold=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('state.js')};const r=state.entities[0].warScripts[0].runtime;return r.fields._gold})()`));
 assert.equal(gold,100,'Gold setter clamps');checks.push('computed property Gold += 500 went through set { Mathf.Clamp } → '+gold);
 await page.screenshot({path:path.join(output,'editor-play.png')});
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
 const stopped=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 assert.deepEqual(stopped.map(e=>[e.id,e.x,e.y,e.warScripts[0].values]),authored.map(e=>[e.id,e.x,e.y,e.warScripts[0].values]));
 checks.push('Stop restores the scene and keeps the Inspector value (Epic)');
 await context.close();
 // ---- Exported game -------------------------------------------------------------------------------
 const exported=scene();exported[0].warScripts[0].values={rarity:{$enum:'Rarity',value:'Rare',index:1}};
 const folder=await exportScene({entities:exported,mode:'2d',id:'warscript-csharp-lot2',title:'WarScript C# lot 2',camera:{x:0,y:0,zoom:1},project:{scripts}});
 const {server,origin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,origin,{errors});
  const result=await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const r=state.entities.find(o=>o.id===1)?.warScripts?.[0]?.runtime;return r?.fields?.hits>0?{fields:r.fields,error:r.error}:null},null,{timeout:20000});
  assert.equal(result.error,'');assert.equal(result.fields.grade,'bleu');assert.equal(result.fields.total,4+3+6+3+2+2);
  checks.push('exported game: the script runs with the saved enum value Rare → grade '+result.fields.grade+', total '+result.fields.total);
  await game.screenshot({path:path.join(output,'game-play.png')});
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}
