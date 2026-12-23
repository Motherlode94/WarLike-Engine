import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
test('DOCK.TABS.01: the sheet is loaded after the dock sheets and styles the bottom dock title row only',async()=>{
 const html=await readFile(new URL('index.html',root),'utf8'),css=await readFile(new URL('css/dock-tabs.css',root),'utf8');
 const sheets=[...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map(m=>m[1]);
 const at=name=>sheets.findIndex(s=>s.includes(name));
 assert.ok(at('css/dock-tabs.css')>at('css/editor-project-browser.css')&&at('css/editor-project-browser.css')>=0,'after the sheet that locked the row to one line');
 const rules=css.replace(/\/\*[\s\S]*?\*\//g,'').split('}').map(r=>r.split('{')[0].trim()).filter(Boolean);
 assert.ok(rules.length>=4);
 for(const selectors of rules)for(const selector of selectors.split(','))assert.match(selector.trim(),/#projectPanel#projectPanel>\.bottom-tabs/,'outside the dock title row: '+selector);
 assert.match(css,/flex-wrap:wrap!important/);assert.match(css,/white-space:nowrap/);
 // Presentation only: nothing hidden, nothing made unclickable, and no overflow clipping (the menus open below the row).
 assert.doesNotMatch(css,/display\s*:\s*none|visibility\s*:\s*hidden|pointer-events|overflow/);
});
