import test from 'node:test';
import assert from 'node:assert/strict';
import {ScriptDocument,applyScriptSave,validateScript} from '../script-editor/core.js';
import {restoreGameProject,gameProject} from '../js/core/game-project.js';
const base={id:'folder-probe',name:'Probe.wls',source:'Update(){}',revision:0};
test('folders survive save, rename, old clients and project restore',()=>{const p={scripts:[]};let r=applyScriptSave(p,{script:{...base,folder:'Client/Camera'},baseRevision:0});assert.equal(r.script.folder,'Client/Camera');r=applyScriptSave(p,{script:{...base,folder:'Shared/Math'},baseRevision:1});assert.equal(r.script.revision,2);assert.equal(new ScriptDocument(r.script).record().folder,'Shared/Math');r=applyScriptSave(p,{script:{...base,source:'Start(){}'},baseRevision:2});assert.equal(r.script.folder,'Shared/Math');try{restoreGameProject({scripts:p.scripts});assert.equal(gameProject.scripts[0].folder,'Shared/Math')}finally{restoreGameProject({})}r=applyScriptSave(p,{script:{...base,folder:''},baseRevision:3});assert.equal(r.script.folder,undefined);});
test('legacy records unchanged and paths cannot traverse',()=>{assert.equal(validateScript(base).folder,undefined);for(const folder of ['../Server','Client//Camera','/Server','Client/..','C:\\bad'])assert.throws(()=>validateScript({...base,folder}),/Dossier/)});
