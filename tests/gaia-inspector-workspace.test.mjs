import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGaiaInspectorPanel,createGaiaNaturePanel,gaiaCategoriesFor,registerGaiaInspector,mountGaiaInspector} from '../js/core/gaia-nature-panel.js';
import {initializeEditableTerrain,prepareTerrainForDigging,applyTerrainBrush} from '../js/core/gaia-terrain-sculpt.js';
import {validTerrainHeightfield,heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';

// Lightweight DOM of the actual panel construction; real CSS/layout and pointer
// integration are covered by scripts/test-gaia-terrain-browser.mjs.
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.hidden=false;this.textContent='';this.parentNode=null;this.value=''}
 append(...children){for(const node of children){if(typeof node==='string'){this.children.push(node);continue}if(node.parentNode)node.parentNode.children=node.parentNode.children.filter(c=>c!==node);node.parentNode=this;this.children.push(node);if(this.tagName==='select'&&this.children.length===1)this.value=node.value}}
 setAttribute(name,value){this.attributes[name]=String(value)}
 getAttribute(name){return this.attributes[name]}
}
const within=node=>[node,...(node.children||[]).filter(n=>typeof n!=='string').flatMap(within)];
const terrain=()=>({id:42,name:'Terrain',type:'terrain3d',x:-640,y:-640,w:1280,depth3d:1280,extraLegacy:{value:23}});
function ui(t){
 globalThis.document={createElement:tag=>new Element(tag)};
 const changes=[],records=[];
 const workspace=createGaiaInspectorPanel({onCategoryChange:(id,previous)=>changes.push([id,previous])});
 const nature=createGaiaNaturePanel({selectedTerrain:()=>t,record:label=>records.push(label),notify:()=>{},isPlaying:()=>false,pages:workspace.pages,status:workspace.status});
 workspace.setContext('terrain',t.name);nature.sync(true);
 return {workspace,nature,changes,records};
}

test('terrain Inspector has six distinct categories, with precisely one visible page and keyboard-accessible buttons',()=>{
 const t=terrain(),before=structuredClone(t),{workspace,changes}=ui(t);
 assert.deepEqual(gaiaCategoriesFor('terrain'),['relief','sculpt','surface','vegetation','water','roads']);
 for(const id of gaiaCategoriesFor('terrain')){
  const button=within(workspace.panel).find(n=>n.dataset.gaiaCategory===id);button.onclick();
  assert.equal(button.getAttribute('aria-pressed'),'true');
  assert.deepEqual(Object.keys(workspace.pages).filter(key=>!workspace.pages[key].hidden),[id]);
 }
 assert.deepEqual(t,before);
 assert.equal(changes.length,6);
});

test('road and water objects expose only their own tools, and no unrelated object gets Gaia controls',()=>{
 const {workspace}=ui(terrain());
 for(const kind of ['road','water',null]){
  workspace.setContext(kind,'selection');
  assert.deepEqual(within(workspace.panel).filter(n=>n.dataset.gaiaCategory&&!n.hidden).map(n=>n.dataset.gaiaCategory),gaiaCategoriesFor(kind));
  assert.deepEqual(Object.keys(workspace.pages).filter(key=>!workspace.pages[key].hidden),gaiaCategoriesFor(kind));
 }
});

test('authored nature controls live in relevant pages and use saved dimensions without regenerating',()=>{
 const t=terrain();initializeEditableTerrain(t);t.terrainHeightfield.paint[0]='rock';t.terrainNature3d={enabled:false};
 const before=structuredClone(t),{workspace,records}=ui(t);
 const get=(page,key)=>within(workspace.pages[page]).find(node=>node.dataset.gaiaNature===key);
 assert.equal(get('relief','size').value,'20');assert.equal(get('relief','height').value,'8');
 assert.equal(get('surface','look').checked,false);
 assert.equal(get('vegetation','density').value,'6');
 assert.equal(get('relief','density'),undefined);
 assert.equal(get('vegetation','rockSlope'),undefined);
 assert.equal(get('surface','size'),undefined);
 assert.deepEqual(records,[]);assert.deepEqual(t,before);
});

test('rebuilding an Inspector uses the registered mount and retains the same live controls',()=>{
 const {workspace}=ui(terrain()),first=new Element('root'),second=new Element('root');
 const t=terrain();registerGaiaInspector((root,object)=>{if(root&&object)root.append(workspace.panel)});
 mountGaiaInspector(first,t);workspace.select('vegetation');mountGaiaInspector(second,t);
 assert.equal(first.children.length,0);assert.equal(second.children[0],workspace.panel);
 assert.equal(workspace.category(),'vegetation');
 registerGaiaInspector(null);
});

test('preparing a zero-height terrain provides real excavation depth without changing its size or material',()=>{
 const t=terrain();const h=initializeEditableTerrain(t);h.paint[0]='rock';const previous={size:h.size,resolution:h.resolution,offsetX:h.offsetX,offsetZ:h.offsetZ,paint:h.paint.slice()};
 assert.equal(applyTerrainBrush(t,{mode:'lower',x:0,z:0}),0);
 assert.equal(prepareTerrainForDigging(t,4),4);
 assert.ok(validTerrainHeightfield(h));assert.equal(heightfieldAt3d(h,0,0),4);
 assert.ok(applyTerrainBrush(t,{mode:'lower',x:0,z:0,radius:2,strength:.8})>0);
 assert.ok(heightfieldAt3d(h,0,0)<4);
 assert.deepEqual({size:h.size,resolution:h.resolution,offsetX:h.offsetX,offsetZ:h.offsetZ,paint:h.paint},previous);
 assert.deepEqual(t.extraLegacy,{value:23});
 assert.ok(validTerrainHeightfield(JSON.parse(JSON.stringify(t)).terrainHeightfield));
});

test('preparation rejects a pre-existing slope or bad input without modifying a project',()=>{
 const t=terrain();initializeEditableTerrain(t);applyTerrainBrush(t,{mode:'raise',x:0,z:0});
 const before=structuredClone(t);assert.throws(()=>prepareTerrainForDigging(t,4),/déjà un relief/);assert.deepEqual(t,before);
 const flat=terrain(),old=structuredClone(flat);for(const n of [0,21,NaN])assert.throws(()=>prepareTerrainForDigging(flat,n));
 assert.deepEqual(flat,old);
 assert.equal(prepareTerrainForDigging(flat,12),12);assert.equal(heightfieldAt3d(flat.terrainHeightfield,0,0),12);
});

test('Inspector authoring controls are not attached to the viewport',()=>{
 const gizmos=readFileSync(new URL('../js/core/gizmos-3d.js',import.meta.url),'utf8'),inspector=readFileSync(new URL('../js/ui/inspector.js',import.meta.url),'utf8');
 assert.doesNotMatch(gizmos,/host\.append\((terrainTools|nature\.panel)\)/);
 assert.match(gizmos,/root\.append\(terrainTools\)/);
 assert.match(inspector,/mountGaiaInspector\(root,o\)/);
 assert.match(inspector,/mountGaiaInspector\(null,null\)/);
});

test('Gaia range readouts follow input and saved look without editing the terrain',()=>{
 const t=terrain();
 t.terrainNature3d={enabled:true,variation:.25,strata:.85};
 const before=structuredClone(t),{workspace,records}=ui(t);
 for(const [key,expected] of Object.entries({detail:55,erosion:40,variation:25,strata:85})){
  const input=within(workspace.panel).find(n=>n.dataset.gaiaNature===key);
  const readout=input.parentNode.children.find(n=>n.className==='gaia-range-value');
  assert.equal(readout.textContent,expected+' %');
  input.value='0.3';
  input.oninput();
  assert.equal(readout.textContent,'30 %');
  assert.equal(input.getAttribute('aria-valuetext'),'30 %');
 }
 assert.deepEqual(t,before);
 assert.deepEqual(records,[]);
});
