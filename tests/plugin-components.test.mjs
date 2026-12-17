import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateCommunityPack,loadCommunityPacks,installCommunityPack,uninstallCommunityPack,previewCommunityPack} from '../js/core/community-plugins.js';
import {syncPluginComponents,initPluginComponents} from '../js/core/plugin-components.js';
import {componentChoices,addObjectComponent,removeObjectComponent} from '../js/core/component-definitions.js';
import {missingPluginComponents,componentSource} from '../js/core/component-registry.js';
const notes=JSON.parse(readFileSync(new URL('./fixtures/community/editor-notes.json',import.meta.url),'utf8'));
const store=()=>{const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,String(value))}};

test('PLUG.01: API 1.1 packs declare validated data components; 1.0 packs cannot',()=>{
 const pack=validateCommunityPack(notes);
 assert.equal(pack.components.length,1);assert.equal(pack.components[0].id,'editorNote');assert.equal(pack.recipes.length,0);
 assert.throws(()=>validateCommunityPack({...notes,apiVersion:'1.0'}),/API 1.1/);
 assert.throws(()=>validateCommunityPack({...notes,components:[...notes.components,notes.components[0]]}),/dupliqué/);
 assert.throws(()=>validateCommunityPack({...notes,components:[{...notes.components[0],properties:{run:{type:'function'}},defaults:{run:''}}]}),/Composant invalide/);
 assert.throws(()=>validateCommunityPack({...notes,modes:['2d']}),/Modes de composant/);
 assert.throws(()=>validateCommunityPack({...notes,components:[],recipes:[]}),/recettes/);
 const preview=previewCommunityPack(notes);
 assert.equal(preview.components[0].name,'Editor Note');assert.ok(preview.permissions.some(p=>/composants de données/.test(p)));
});

test('PLUG.01: installed → in Add Component with its pack; uninstalled → data kept, pack named; reinstalled → back',()=>{
 const storage=store();loadCommunityPacks(storage);initPluginComponents();
 installCommunityPack(notes,storage);
 const choice=componentChoices('3d').find(d=>d.id==='editorNote');
 assert.ok(choice,'in Add Component');assert.deepEqual(choice.source,{pack:'editor-notes',version:'1.0.0',name:'Editor Notes'});
 assert.deepEqual(componentSource('editorNote'),{pack:'editor-notes',version:'1.0.0',name:'Editor Notes'});
 const object={id:7,type:'object'};
 assert.equal(addObjectComponent(object,'editorNote','3d'),true);
 assert.deepEqual(object.editorNote,{text:'À vérifier',color:'#ffd166',priority:'normale',reviewed:false});
 assert.deepEqual(object.pluginComponents,{editorNote:{pack:'editor-notes',version:'1.0.0'}});
 object.editorNote.text='Porte du niveau 2';
 assert.deepEqual(missingPluginComponents(object),[]);
 uninstallCommunityPack('editor-notes',storage);
 assert.equal(componentChoices('3d').some(d=>d.id==='editorNote'),false,'left Add Component');
 assert.equal(object.editorNote.text,'Porte du niveau 2','data kept');
 assert.deepEqual(missingPluginComponents(object),[{id:'editorNote',pack:'editor-notes',version:'1.0.0'}]);
 installCommunityPack(notes,storage);
 assert.deepEqual(missingPluginComponents(object),[]);
 assert.equal(removeObjectComponent(object,'editorNote'),true);
 assert.equal(object.pluginComponents,undefined,'removing the component forgets its pack');
 // An update registers the new version.
 installCommunityPack({...notes,version:'1.1.0'},storage);
 assert.equal(componentSource('editorNote').version,'1.1.0');
 uninstallCommunityPack('editor-notes',storage);
});

test('PLUG.01: a component ID belongs to one pack; an engine ID is refused',()=>{
 const storage=store();loadCommunityPacks(storage);
 installCommunityPack(notes,storage);
 assert.throws(()=>installCommunityPack({...notes,id:'other-notes'},storage),/appartient déjà/);
 uninstallCommunityPack('editor-notes',storage);
 const clash={...notes,id:'clash-pack',components:[{...notes.components[0],id:'rigidbody3d'}]};
 installCommunityPack(clash,storage);
 const result=syncPluginComponents();
 assert.ok(result.errors.some(e=>/rigidbody3d/.test(e)),'engine component kept: '+JSON.stringify(result));
 assert.equal(componentChoices('3d').filter(d=>d.id==='rigidbody3d').length,1);
 uninstallCommunityPack('clash-pack',storage);
});
