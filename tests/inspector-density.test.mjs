import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
test('INSPECTOR.DENSITY.01: the sheet is the last one of the editor page and styles the Inspector only',async()=>{
 const html=await readFile(new URL('index.html',root),'utf8'),css=await readFile(new URL('css/inspector-density.css',root),'utf8');
 const sheets=[...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(sheets.at(-1),'css/inspector-density.css','loaded last: it must win over the older Inspector sheets');
 assert.ok(sheets.some(s=>s.includes('css/inspector.css')),'the historical sheet is still loaded');
 const rules=css.replace(/\/\*[\s\S]*?\*\//g,'').split('}').map(r=>r.split('{')[0].trim()).filter(Boolean);
 assert.ok(rules.length>10);
 for(const selectors of rules)for(const selector of selectors.split(','))assert.match(selector.trim(),/^html body #properties#properties(\s|$|\{)/,'outside the Inspector: '+selector);
 // Presentation only: nothing is hidden, nothing is made unclickable.
 assert.doesNotMatch(css,/display\s*:\s*none|visibility\s*:\s*hidden|pointer-events|content\s*:/);
 assert.match(css,/border-radius:0!important/);
});
