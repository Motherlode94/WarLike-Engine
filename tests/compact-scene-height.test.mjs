// Below 1100 px the editor shows one panel at a time. The Scene lives in #scenePanel (docking.js), which has to take the
// height of the centre column: otherwise #viewport is 0 px high and the Scene is empty. Measured in a browser by
// scripts/test-gaia-terrain-browser.mjs; this keeps the rule that makes it work.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../css/responsive-editor.css',import.meta.url),'utf8');
test('compact workspace: the Scene panel fills the height left by its header',()=>{
 const rule=css.match(/body\.compact-workspace\[data-compact-panel=scene\] #scenePanel\{([^}]*)\}/)?.[1]||'';
 assert.match(rule,/flex:1 1 0%/);assert.match(rule,/min-height:0/);
});
