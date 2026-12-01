// The diagnostic page: a hand-opened page that checks the browser-dependent parts of the engine.
// It must stay harmless: no storage, no project, nothing outside the site, not shipped with games.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('diagnostic page: harmless, self-contained, and absent from exported games',()=>{
 const page=read('diagnostic.html'),code=read('diagnostic.js');
 assert.match(page,/<script type="module" src="diagnostic\.js"><\/script>/);assert.match(page,/<div id="diagnostic">/);
 assert.doesNotMatch(page,/https?:\/\//,'no outside address in the page');assert.match(page,/href="play\.html\?game=vitrine-2d&amp;bench=1"/,'and a link to the in-game benchmark, on the same site');assert.doesNotMatch(code,/https?:\/\//,'no outside address in the script');
 for(const word of ['localStorage','sessionStorage','indexedDB','fetch(','XMLHttpRequest','project-hub','workspaces.js','state.js'])assert.ok(!code.includes(word),'the script does not touch '+word);
 for(const module of [...code.matchAll(/from '\.\/js\/core\/([a-z0-9-]+\.js)'/g)].map(m=>m[1]))assert.ok(read('js/core/'+module).length>0,'engine module present: '+module);
 for(const part of ['Carte graphique','Canvas 2D','Jeu','Vitesse','Cadence','Opérations','Copier le rapport'])assert.ok(code.includes(part),part);
 for(const list of ['js/core/player-modules.js','runtime-files.json'])for(const file of ['diagnostic.js"','diagnostic.html"'])assert.ok(!read(list).includes(file),'a tool of the site, not a part of exported games: '+file+' in '+list);
 // The pace is measured on a canvas that is shown and never read back: no pixel read inside those parts.
 const pace=code.slice(code.indexOf('async function cadence('),code.indexOf('const frames=()=>'));assert.ok(pace.includes('async function operations('),'the cost of each canvas operation is measured the same way');assert.ok(pace.length>500);assert.doesNotMatch(pace,/getImageData|readPixels|toDataURL/,'the pace measurement reads nothing back');
 for(const path of ["usePost2dPath('auto')","usePost2dPath('canvas')","usePost2dPath('gpu')","usePost2dPath('layers')"])assert.ok(pace.includes(path),'measured: '+path);assert.match(code,/function preview\(root\)/,'two still pictures to compare by eye');
 assert.match(read('package.json'),/"test:diagnostic:browser": "node scripts\/test-diagnostic-browser\.mjs"/);
});
