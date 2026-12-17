import test from 'node:test';
import assert from 'node:assert/strict';
import {validateNarrativeGraph as validate,createNarrativeGraphEditor,createNarrativeGraphPreview,narrativePreviewDialogue,respondToNarrativePreview,createNarrativeCommandHost} from '../js/core/narrative-graph-validator.js';
const graph=()=>({schema:'warlike.narrative.graph.v1',id:'example',entryId:'s',nodes:[{id:'s',type:'start'},{id:'d',type:'dialogue',text:'Hello'},{id:'e',type:'end'}],connections:[{from:'s',to:'d'},{from:'d',to:'e'}]});
test('valid graph is not mutated',()=>{const g=graph(),before=JSON.stringify(g);assert.equal(validate(g).valid,true);assert.equal(JSON.stringify(g),before);});
test('invalid input, duplicate nodes and orphan links are rejected',()=>{assert.equal(validate(null).valid,false);const g=graph();g.nodes.push(g.nodes[0]);g.connections.push({from:'s',to:'missing'});const r=validate(g);assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='duplicate-node'));assert.ok(r.errors.some(e=>e.code==='orphan-connection'));});
test('cycles and unreachable nodes are warnings',()=>{const g=graph();g.connections.push({from:'d',to:'s'});g.nodes.push({id:'u',type:'end'});const r=validate(g);assert.equal(r.valid,true);assert.ok(r.warnings.some(e=>e.code==='cycle'));assert.ok(r.warnings.some(e=>e.code==='unreachable-node'));});
test('unsafe variable keys and excessive choices are rejected',()=>{const g=graph();g.nodes.push({id:'v',type:'variable',key:'__proto__',value:1},{id:'c',type:'choice',choices:Array.from({length:7},()=>({label:'Choice'}))});assert.equal(validate(g).valid,false);});

test('authoring isolates document, edits nodes and supports undo redo',()=>{
 const g=graph(),before=JSON.stringify(g),editor=createNarrativeGraphEditor(g);
 assert.equal(editor.updateNode('d',{text:'Changed'}),true);
 assert.equal(editor.snapshot().nodes[1].text,'Changed');
 assert.equal(JSON.stringify(g),before);
 assert.equal(editor.undo(),true);
 assert.equal(editor.snapshot().nodes[1].text,'Hello');
 assert.equal(editor.redo(),true);
 assert.equal(editor.snapshot().nodes[1].text,'Changed');
 const snapshot=editor.snapshot();snapshot.nodes[1].text='External';
 assert.equal(editor.snapshot().nodes[1].text,'Changed');
});
test('authoring removes incident links and restores them on undo',()=>{
 const editor=createNarrativeGraphEditor(graph());
 assert.equal(editor.removeNode('s'),false);
 assert.equal(editor.removeNode('d'),true);
 assert.equal(editor.snapshot().connections.length,0);
 assert.equal(editor.undo(),true);
 assert.equal(editor.snapshot().connections.length,2);
});
test('authoring rejects duplicate ports and clears redo after new edit',()=>{
 const editor=createNarrativeGraphEditor(graph());
 assert.equal(editor.connect('s','e'),false);
 assert.equal(editor.addNode({id:'extra',type:'end'}),true);
 assert.equal(editor.undo(),true);
 assert.equal(editor.updateNode('d',{text:'New'}),true);
 assert.equal(editor.redo(),false);
 assert.equal(editor.updateNode('d',{id:'other'}),false);
});

test('preview advances dialogue and isolates authoring data',()=>{
 const g=graph(),before=JSON.stringify(g),preview=createNarrativeGraphPreview(g);
 assert.equal(preview.start().status,'dialogue');
 assert.equal(preview.advance().status,'ended');
 assert.equal(JSON.stringify(g),before);
 assert.equal(preview.reset().status,'dialogue');
});
test('preview choice applies variable, evaluates condition and records signal locally',()=>{
 const g=graph();
 g.nodes=[{id:'s',type:'start'},{id:'c',type:'choice',choices:[{label:'Yes'},{label:'No'}]},{id:'v',type:'variable',key:'accepted',value:true},{id:'q',type:'condition',condition:{type:'flag',key:'accepted',value:true}},{id:'sig',type:'signal',signal:'accepted'},{id:'e',type:'end'}];
 g.connections=[{from:'s',to:'c'},{from:'c',to:'v',port:'choice:0'},{from:'c',to:'e',port:'choice:1'},{from:'v',to:'q'},{from:'q',to:'sig',port:'true'},{from:'q',to:'e',port:'false'},{from:'sig',to:'e'}];
 const flags={},p=createNarrativeGraphPreview(g,{flags});
 assert.equal(p.start().status,'choice');assert.equal(p.choose(9).status,'choice');
 const result=p.choose(0);assert.equal(result.status,'ended');assert.equal(result.state.flags.accepted,true);assert.deepEqual(result.signals,['accepted']);assert.deepEqual(flags,{});
 p.reset();assert.deepEqual(p.choose(1).signals,[]);
});
test('preview rejects ambiguous ports and reports missing output',()=>{
 const g=graph();g.connections.push({from:'s',to:'e'});
 assert.throws(()=>createNarrativeGraphPreview(g),/Ambiguous/);
 const incomplete=graph();incomplete.connections.pop();
 const p=createNarrativeGraphPreview(incomplete);p.start();assert.equal(p.advance().status,'error');
});
test('preview stops automatic cycles without recursion',()=>{
 const g=graph();g.nodes=[{id:'s',type:'start'},{id:'v',type:'variable',key:'x',value:1}];g.connections=[{from:'s',to:'v'},{from:'v',to:'v'}];
 const result=createNarrativeGraphPreview(g).start();assert.equal(result.status,'error');assert.equal(result.error,'automatic-transition-limit');assert.equal(result.steps,256);
});

test('preview dialogue payload is compatible with existing dialogue normalization',async()=>{
 const {makeGameDialogue,validGameDialogue}=await import('../js/core/game-dialogue.js');
 const p=createNarrativeGraphPreview(graph()),state=p.start(),payload=narrativePreviewDialogue(state);
 assert.equal(payload.text,'Hello');
 assert.equal(validGameDialogue(makeGameDialogue(payload)),true);
 assert.equal(respondToNarrativePreview(p,'old-node').accepted,false);
 assert.equal(respondToNarrativePreview(p,'d',0).accepted,false);
 const result=respondToNarrativePreview(p,'d');
 assert.equal(result.accepted,true);
 assert.equal(result.snapshot.status,'ended');
 assert.equal(narrativePreviewDialogue(result.snapshot),null);
});
test('preview choice payload preserves index mapping and rejects invalid responses',()=>{
 const g=graph();
 g.nodes[1]={id:'d',type:'choice',choices:[{label:'Continue'},{label:'Leave'}]};
 g.connections=[{from:'s',to:'d'},{from:'d',to:'e',port:'choice:0'},{from:'d',to:'e',port:'choice:1'}];
 const p=createNarrativeGraphPreview(g),payload=narrativePreviewDialogue(p.start());
 assert.deepEqual(payload.choices.map(c=>c.signal),['narrative:choice:0','narrative:choice:1']);
 assert.equal(respondToNarrativePreview(p,'d',-1).accepted,false);
 assert.equal(respondToNarrativePreview(p,'d',2).accepted,false);
 assert.equal(respondToNarrativePreview(p,'d',1).snapshot.status,'ended');
});

test('narrative command hosts isolate sessions and validate arguments',()=>{
 const g=graph(),a=createNarrativeCommandHost(name=>name==='example'?g:null),b=createNarrativeCommandHost(()=>g);
 assert.equal(a.call('Narrative.IsActive'),false);
 assert.equal(a.call('Narrative.Start',['example']),'dialogue');
 assert.equal(a.call('Narrative.IsActive'),true);
 assert.equal(b.call('Narrative.IsActive'),false);
 assert.equal(a.call('Narrative.GetFlag',['missing']),null);
 assert.equal(a.call('Narrative.GetRelationship',['missing']),0);
 assert.throws(()=>a.call('Narrative.GetFlag',['__proto__']));
 assert.throws(()=>a.call('Narrative.Start',['missing']));
 assert.equal(a.call('Narrative.Advance'),'ended');
 assert.equal(a.call('Narrative.IsActive'),false);
 a.call('Narrative.Stop');assert.equal(a.snapshot(),null);
});
