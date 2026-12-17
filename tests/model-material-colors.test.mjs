import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {applyMaterialPalette,assetMaterialPalettes,callMaterialsScript,clearMaterialColors,hexToLinear,linearToHex,materialColorOverride,materialScriptMethods,modelMaterials,normalizeMaterialColors,setMaterialColor,MAX_MATERIAL_COLORS} from '../js/core/model-material-colors.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';
import {warScriptCalls} from '../script-editor/warscript.js';
import {viewport3dSource} from './viewport-3d-source.mjs';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const glb=async path=>{const b=readFileSync(new URL('../'+path,import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};

test('a loaded model keeps the names of its materials, one editable entry per name',async()=>{
 const g=await glb('assets/free/warlike/characters/soldier.glb');
 assert.ok(g.parts.every(p=>typeof p.materialName==='string'&&p.materialName),'every part knows its material');
 const materials=modelMaterials(g),names=materials.map(m=>m.name);
 assert.equal(new Set(names).size,names.length);for(const name of ['Skin','Uniform','Vest','Helmet','Boots'])assert.ok(names.includes(name),name);
 assert.equal(materials.find(m=>m.name==='Uniform').color,'#5d6639','the row shows the model\'s own colour');
 // A file that names nothing still gets stable names by material index.
 const kit=await glb('assets/free/warlike/modular-starter/guard-tower.glb');assert.ok(modelMaterials(kit).length>0);
});

test('an override changes only the parts of that material; nothing set means nothing changes',()=>{
 const uniform={materialName:'Uniform',color:[.1,.2,.3,1]},skin={materialName:'Skin',color:[.5,.4,.3,1]},glass={materialName:'Glass',color:[1,1,1,.4]};
 const soldier={};
 assert.equal(materialColorOverride(soldier,uniform),null,'existing projects: no field, no change');
 assert.equal(materialColorOverride({materialColors:{}},uniform),null);
 assert.ok(setMaterialColor(soldier,'Uniform','#C0A777'));assert.deepEqual(soldier.materialColors,{Uniform:'#c0a777'});
 const color=materialColorOverride(soldier,uniform);assert.deepEqual(color.map(v=>+v.toFixed(4)),hexToLinear('#c0a777').map(v=>+v.toFixed(4)));
 assert.equal(linearToHex(color),'#c0a777','the hex a person picks is the colour on screen (sRGB), like the model\'s own colours');
 assert.equal(materialColorOverride(soldier,skin),null,'other materials keep the model colour');
 assert.equal(materialColorOverride(soldier,uniform),color,'no allocation per frame');
 setMaterialColor(soldier,'Glass','#ff0000');assert.equal(materialColorOverride(soldier,glass)[3],.4,'transparency of the material is kept');
 assert.equal(materialColorOverride(soldier,{color:[1,1,1,1]}),null,'a part from an old cache without a name is left alone');
 clearMaterialColors(soldier,'Uniform');assert.deepEqual(soldier.materialColors,{Glass:'#ff0000'});
 clearMaterialColors(soldier);assert.equal('materialColors' in soldier,false);
});

test('invalid names and colours are refused, and a damaged save is cleaned instead of breaking the render',()=>{
 const o={};
 for(const [name,color] of [['','#ffffff'],['__proto__','#ffffff'],['constructor','#ffffff'],['Paint','red'],['Paint','#fff'],['Paint',12],[null,'#ffffff']])assert.equal(setMaterialColor(o,name,color),false,String(name)+' '+String(color));
 assert.equal('materialColors' in o,false);
 assert.deepEqual(normalizeMaterialColors({Paint:'#AABBCC',Bad:'blue',__proto__:'#000000',' Trim ':'#010203'}),{Paint:'#aabbcc',Trim:'#010203'});
 for(const bad of [null,undefined,'x',5,[],{}])assert.equal(normalizeMaterialColors(bad),null);
 assert.equal(materialColorOverride({materialColors:{Paint:'zzz'}},{materialName:'Paint',color:[1,1,1,1]}),null);
 assert.equal(materialColorOverride({materialColors:'#ffffff'},{materialName:'Paint',color:[1,1,1,1]}),null);
 const many={};for(let i=0;i<MAX_MATERIAL_COLORS+10;i++)setMaterialColor(many,'M'+i,'#000000');assert.equal(Object.keys(many.materialColors).length,MAX_MATERIAL_COLORS);
});

test('palettes: a catalogue entry offers named sets, applied on top of the current colours',()=>{
 const asset={materialPalettes:{desert:{Camo1:'#c0a777',Camo2:'#9b7f55'},winter:{Camo1:'#e4e7e6'},broken:{Camo1:'nope'},__proto__:{Camo1:'#000000'}}};
 assert.deepEqual(Object.keys(assetMaterialPalettes(asset)),['desert','winter']);assert.deepEqual(assetMaterialPalettes({}),{});assert.deepEqual(assetMaterialPalettes(null),{});
 const o={materialColors:{Insignia:'#ff0000',Camo1:'#000000'}};
 assert.equal(applyMaterialPalette(o,assetMaterialPalettes(asset).desert),2);assert.deepEqual(o.materialColors,{Insignia:'#ff0000',Camo1:'#c0a777',Camo2:'#9b7f55'});
 assert.equal(applyMaterialPalette(o,null),0);
});

test('scripts: Materials.SetColor, Clear and ApplyPalette, the same in WarScript, JavaScript and TypeScript',()=>{
 const o={assetId:'x'},asset={materialPalettes:{red:{Team:'#cc2222'}}},call=(m,...a)=>callMaterialsScript(o,m,a,()=>asset);
 assert.equal(call('SetColor','Team','#2255cc'),null);assert.deepEqual(o.materialColors,{Team:'#2255cc'});
 assert.equal(call('ApplyPalette','red'),null);assert.deepEqual(o.materialColors,{Team:'#cc2222'});
 assert.equal(call('Clear','Team'),null);assert.equal('materialColors' in o,false);
 call('SetColor','A','#000000');assert.equal(call('Clear'),null);assert.equal('materialColors' in o,false);
 assert.throws(()=>call('SetColor','Team','blue'),/nom de matériau et une couleur/);assert.throws(()=>call('SetColor','Team'),/nom de matériau/);
 assert.throws(()=>call('ApplyPalette','nope'),/Palette inconnue/);assert.throws(()=>call('Explode'),/n’existe pas/);
 assert.deepEqual([...materialScriptMethods],['SetColor','Clear','ApplyPalette']);
 for(const method of materialScriptMethods){assert.ok(warScriptCalls.includes('Materials.'+method),'WarScript accepts Materials.'+method);
  assert.ok(source('js/core/web-script-sandbox.js').includes("'Materials."+method+"'"),'the JS/TS sandbox lets Materials.'+method+' through')}
 assert.match(source('js/core/web-script-runtime.js'),/binding\.Materials=/);assert.match(source('js/core/web-script-worker.js'),/b\.Materials=/);
 assert.match(source('js/core/war-script-runtime.js'),/name\.startsWith\('Materials\.'\)/);
});

test('the colours survive the scene document and a scene import, and old scenes come back unchanged (WL-COMPAT-001)',()=>{
 const tank={id:1,name:'Char',type:'object',x:0,y:0,w:64,h:64,color:'#ffffff',assetId:'x',materialColors:{Paint:'#3a5f2a',Stripe:'#ffffff'}},old={id:2,name:'Ancien',type:'object',x:0,y:0,w:64,h:64,color:'#ffffff',assetId:'x'};
 const back=runtimeEntities(canonicalScene([tank,old]));
 assert.deepEqual(back.find(e=>e.id===1).materialColors,{Paint:'#3a5f2a',Stripe:'#ffffff'});assert.equal('materialColors' in back.find(e=>e.id===2),false);
 assert.match(source('js/core/scene.js'),/normalizeMaterialColors\(o\.materialColors\)\?\{materialColors:/,'scene import keeps valid colours only');
});

test('the renderer asks for the material override before the tint, and the Inspector edits it',()=>{
 const renderer=viewport3dSource();
 assert.match(renderer,/materialColorOverride\(o,renderModel\.geometry\.parts\[partIndex\]\)\|\|\(o\.colorCustomized\?color:part\.color\)/);
 const inspector=source('js/ui/inspector.js');
 assert.match(inspector,/function materialColorsEditor/);assert.match(inspector,/if\(isGlb\)materialColorsEditor\(/);assert.match(inspector,/Rétablir les couleurs du modèle/);
});

// The real worker code and the real main-thread API, with only the transport replaced (as in script-tags-js-ts.test.mjs).
test('a sandboxed JavaScript script recolours its own model; a wrong call stops that script only',async()=>{
 const {scriptWorkerMain}=await import('../js/core/web-script-worker.js'),{IsolatedWebScripts,validateScriptReply}=await import('../js/core/web-script-sandbox.js');
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=message=>replies.push(message);globalThis.addEventListener=(type,listener)=>{if(type==='message')handler=listener};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 try{
  const thing=(id,name)=>({id,name,type:'object',x:0,y:0,w:32,h:32,assetId:'none'}),tank=thing(1,'Char'),jeep=thing(2,'Jeep'),bad=thing(3,'Faux');
  const ctx={mode:'3d',playing:true,entities:[tank,jeep,bad],globals:{},keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
  scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
  const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
  const scripts=[[tank,'export function Start(ctx){ctx.Materials.SetColor("Paint","#3A5F2A");ctx.Materials.SetColor("Stripe","#ffffff")}'],
   [jeep,'export function Start(ctx){ctx.Materials.SetColor("Paint","#111111");ctx.Materials.Clear("Paint")}'],[bad,'export function Start(ctx){ctx.Materials.SetColor("Paint","rouge")}']];
  sandbox.entries=scripts.map(([entity,source])=>{const component={scriptId:'s'+entity.id,language:'javascript',source,enabled:true,values:{}};entity.webScripts=[component];return {entity,component,entityIndex:ctx.entities.indexOf(entity),source}});
  let id=0;const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);return reply};
  const payload=sandbox.snapshot();payload.scripts=sandbox.entries.map((e,index)=>({index,entityIndex:e.entityIndex,source:e.source,enabled:true,values:{},fields:{},started:false,awakened:false}));
  sandbox.apply(await send('prepare',payload));
  for(let i=0;i<2;i++){const reply=await send('update',sandbox.snapshot(.05));validateScriptReply(reply,sandbox.entries);sandbox.dt=.05;sandbox.apply(reply)}
  assert.deepEqual(tank.materialColors,{Paint:'#3a5f2a',Stripe:'#ffffff'});assert.equal('materialColors' in jeep,false);assert.equal('materialColors' in bad,false);
  const errors=sandbox.entries.map(e=>e.component.runtime?.error||'');assert.equal(errors[0],'');assert.equal(errors[1],'');assert.match(errors[2],/Materials\.SetColor attend/);
 }finally{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke}
});
