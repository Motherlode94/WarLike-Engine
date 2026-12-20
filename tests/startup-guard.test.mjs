import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('a failing start-up step is reported and the next steps still run',async()=>{
  globalThis.document??={dispatchEvent(){}};
  const {safeInit,initFailures}=await import('../js/core/safe-init.js');
  const ran=[];
  safeInit('ok-1',()=>ran.push(1));
  assert.equal(safeInit('broken',()=>{throw Error('boom')}),undefined);
  safeInit('ok-2',()=>ran.push(2));
  assert.deepEqual(ran,[1,2]);assert.equal(initFailures().at(-1).name,'broken');
  assert.equal(safeInit('value',()=>42),42);
});
test('the editor guards its presentation steps and loads the startup guard before itself',()=>{
  const editor=read('js/editor.js'),html=read('index.html');
  assert.match(editor.split('\n')[0],/safe-storage\.js/,'safe-storage stays the first import');
  for(const step of ['initReferenceWorkspace();initSceneViewToolbar();initPlacementTool();','initStudioMenus();','initTimelineWindow('])
    assert.match(editor,new RegExp("safeInit\\('[^']+',\\(\\)=>\\{[^\\n]*"+step.replace(/[()]/g,'\\$&')),step);
  const guard=html.indexOf('js/ui/startup-guard.js'),editorScript=html.indexOf('js/editor.js?');
  assert.ok(guard>0&&guard<editorScript,'guard loaded before the editor graph');
  const css=read('css/unity-workspace-regression-fix.css');
  assert.match(css,/\n\.scene-view-options:not\(\[open\]\)>\.scene-view-options-menu\{display:none\}/,'Affichage stays a drop-down without the reference layout');
  const g=read('js/ui/startup-guard.js');assert.doesNotMatch(g,/localStorage|indexedDB|setItem/,'presentation only (WL-COMPAT-001)');
});
