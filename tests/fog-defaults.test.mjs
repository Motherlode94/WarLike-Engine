import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultSky,skyEffects,setLegacyHazeDefault,legacyHazeEnabled,LEGACY_HAZE} from '../js/core/atmosphere.js';
import {freshGameProject,restoreGameProject,gameProject,explicitFogDefaults} from '../js/core/game-project.js';
import {defaultRenderSettings,renderSettingsFog} from '../js/core/render-settings.js';

const skyObj=(sky={})=>({id:1,name:'Ciel',type:'object',sky:{...defaultSky(),...sky}});
const oldSky={id:1,name:'Ciel',type:'object',sky:{enabled:true,hour:10,cycle:false,dayMinutes:24,sun:true,sunSize:1,moon:true,stars:true,glow:.6,eventName:''}};

test('new project: no fog by default, every fog source is a voluntary choice',()=>{
 assert.equal(freshGameProject().environmentDefaults,'explicit-fog-v1');
 restoreGameProject(freshGameProject());
 assert.equal(explicitFogDefaults(),true);assert.equal(legacyHazeEnabled(),false);
 // Empty new scene, and a Sky created now: no haze in Play/export.
 assert.equal(skyEffects([]).haze.density,0);
 assert.equal(defaultSky().haze,'off');
 assert.equal(skyEffects([skyObj()]).haze.density,0);
 // Lighting fog stays opt-in (already the case) and works when ticked.
 assert.equal(renderSettingsFog(defaultRenderSettings()),null);
 assert.ok(renderSettingsFog({...defaultRenderSettings(),fog:true}));
 // Voluntary Sky choices still give fog: historical 'auto', authored 'custom'.
 assert.equal(skyEffects([skyObj({haze:'auto'})]).haze.density,LEGACY_HAZE.density);
 assert.equal(skyEffects([skyObj({haze:'custom',hazeDensity:.3})]).haze.density,.3);
});

test('existing project without the marker: historical haze unchanged, nothing rewritten',()=>{
 restoreGameProject({id:'old',title:'Ancien',scenes:[]});
 assert.equal(gameProject.environmentDefaults,'legacy');
 assert.equal(explicitFogDefaults(),false);assert.equal(legacyHazeEnabled(),true);
 assert.deepEqual(skyEffects([]).haze,{...LEGACY_HAZE,color:[...LEGACY_HAZE.color]});
 assert.deepEqual(skyEffects([oldSky]).haze,{...LEGACY_HAZE,color:[...LEGACY_HAZE.color]});
 // Explicit settings of an existing scene are preserved as authored.
 assert.equal(skyEffects([skyObj({haze:'off'})]).haze.density,0);
 assert.equal(skyEffects([skyObj({haze:'custom',hazeDensity:.5})]).haze.density,.5);
 // Unknown marker values fall back to the historical behaviour, never to a silent change.
 restoreGameProject({id:'x',environmentDefaults:'something-else',scenes:[]});
 assert.equal(legacyHazeEnabled(),true);
});

test('explicit option overrides the project default both ways (editor preview stays separate)',()=>{
 assert.equal(skyEffects([],null,{legacyHaze:false}).haze.density,0);
 assert.equal(skyEffects([],null,{legacyHaze:true}).haze.density,LEGACY_HAZE.density);
 assert.equal(skyEffects([skyObj({haze:'auto'})],null,{legacyHaze:false}).haze.density,LEGACY_HAZE.density,'authored auto survives');
 setLegacyHazeDefault(true);
});

test('scene preview toggle is editor-only: it never writes project or level fog',()=>{
 // The Brouillard button (FIX.VISIBILITY) flips a local preference + toolsState only;
 // Play/export read the authored settings, so toggling the preview cannot change them.
 const toolbar=readFileSync(new URL('../js/ui/scene-view-toolbar.js',import.meta.url),'utf8');
 const fogToggle=toolbar.match(/const fog=toggle\('sceneFogToggle'[\s\S]*?\}\);/);
 assert.ok(fogToggle,'Brouillard Scene toggle exists');
 assert.doesNotMatch(fogToggle[0],/gameProject|saveProject|lighting|entities/);
 assert.match(toolbar,/PREF_FOG='warlike\.sceneView\.fog3d\.v1'/);
 // Unchecked by default (Hardi: fog is opt-in); a stored local preference still wins,
 // because readPref only falls back when no preference was ever stored.
 assert.match(fogToggle[0],/\},false\);$/);
 assert.match(toolbar,/readPref\(key,defaultOn\)/);
 const viewOptions=readFileSync(new URL('../js/core/view-options.js',import.meta.url),'utf8');
 assert.match(viewOptions,/sceneFog3d:false/);
});

test('scene fog preference: absent is off, stored on/off are both kept',()=>{
 // Exercise the toolbar's own readPref with the fog default (false) in the three
 // local-preference states Hardi asked for. Play/export never read this preference:
 // the authored settings above are untouched in every case.
 const toolbar=readFileSync(new URL('../js/ui/scene-view-toolbar.js',import.meta.url),'utf8');
 const readPrefSource=toolbar.match(/const readPref=\(key,fallback\)=>\{[\s\S]*?\};/);
 assert.ok(readPrefSource,'readPref helper exists');
 const withStored=(stored)=>{
  const localStorage={getItem:()=>stored};
  const readPref=new Function('localStorage',`${readPrefSource[0]};return readPref;`)(localStorage);
  return readPref('warlike.sceneView.fog3d.v1',false);
 };
 assert.equal(withStored(null),false,'no stored preference: unchecked');
 assert.equal(withStored('true'),true,'stored enabled preference: kept');
 assert.equal(withStored('false'),false,'stored disabled preference: kept');
});
