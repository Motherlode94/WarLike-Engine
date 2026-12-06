// One theme engine for the editor: the shared --wl-* tokens follow the editor palette, and the
// Unity 6 refresh of the two default presets reaches palettes that were never customised (once).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {editorThemePresets,designTokens,upgradeSavedPalette,previousPresetColors,contrastRatio,sanitizePalette} from '../js/ui/editor-palette.js';

test('every preset yields readable design tokens',()=>{
 for(const [id,palette] of Object.entries(editorThemePresets)){
  const t=designTokens(palette);
  assert.ok(contrastRatio(t['--wl-fg'],t['--wl-surface'])>=4.5,id+' text on panels');
  assert.ok(contrastRatio(t['--wl-fg-muted'],t['--wl-surface'])>=4.5,id+' muted text');
  assert.ok(contrastRatio(t['--wl-accent-contrast'],t['--wl-accent'])>=3,id+' text on accent');
  assert.equal(t['--wl-accent'],palette.accent);assert.equal(t['--wl-theme-border'],palette.border);
 }
});

test('the editor applies the tokens over warlike-palette-v2 (inline, important)',()=>{
 const js=readFileSync(new URL('../js/ui/editor-palette.js',import.meta.url),'utf8');
 assert.match(js,/for\(const \[name,value\] of Object\.entries\(designTokens\(palette\)\)\)root\.style\.setProperty\(name,value,'important'\)/);
});

test('Unity 6 defaults: neutral greys and a blue accent',()=>{
 const g=editorThemePresets.graphite,l=editorThemePresets.light;
 assert.equal(g.name,'Unity 6 · Sombre');assert.equal(l.name,'Unity 6 · Clair');
 for(const key of ['surface','panel','header','button']){const c=g[key];assert.equal(c.slice(1,3),c.slice(3,5),key);assert.equal(c.slice(3,5),c.slice(5,7),key);}
 assert.match(g.accent,/^#4a8ad8$/);
});

test('an untouched old preset moves to the refreshed one; an edited palette is kept; twice is the same',()=>{
 const keys=['accent','surface','menu','toolbar','panel','header','button','border','muted','scene','footer','text'];
 const old=Object.fromEntries(keys.map((k,i)=>[k,previousPresetColors.graphite[i]]));
 const upgraded=upgradeSavedPalette('graphite',{...old,fontSize:14});
 assert.equal(upgraded.panel,editorThemePresets.graphite.panel);assert.equal(upgraded.fontSize,14,'font settings kept');
 assert.deepEqual(upgradeSavedPalette('graphite',upgraded),upgraded,'idempotent');
 const edited={...old,accent:'#ff0000'};
 assert.deepEqual(upgradeSavedPalette('graphite',edited),edited,'a customised palette is never replaced');
 assert.deepEqual(upgradeSavedPalette('obsidian',old),old);
 assert.equal(sanitizePalette(upgradeSavedPalette('light',Object.fromEntries(keys.map((k,i)=>[k,previousPresetColors.light[i]]))),editorThemePresets.light).panel,editorThemePresets.light.panel);
});
