// play.html: the Engine player page used by WARLIKE ONE. Same runtime and same
// scene builder as the editor, so the game cannot drift from « Tester ».
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {playableGames,gameDefinitionFor,trustedGameOrigin,validGameData,receiveLiveGame} from '../js/play-scene.js';
import {createWarlikeOneScene} from '../js/core/warlike-one-scene.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('the player builds WARLIKE ONE from the editor scene module, unchanged',async()=>{
 const game=await playableGames['warlike-one'](),editor=createWarlikeOneScene('3d');
 assert.deepEqual(game.entities,editor.entities,'same objects as the editor');assert.equal(game.mode,'3d');
 const data=gameDefinitionFor(game,'warlike-one');
 assert.equal(data.format,'warlike.game.v1');assert.equal(data.project.title,'WARLIKE ONE');assert.ok(validGameData(data));
 const scene=data.project.scenes.find(s=>s.id===data.project.startupSceneId);
 assert.equal(scene.entities.length,editor.entities.length);
 const player=scene.entities.find(o=>o.playable3d),source=editor.entities.find(o=>o.playable3d);
 assert.deepEqual([player.model3dId,player.controller3d,player.cameraRig],[source.model3dId,source.controller3d,source.cameraRig],'same character, controller and camera as the editor');
 assert.deepEqual(data.issues.filter(i=>i.severity==='error'),[]);
});

test('only the Engine and WARLIKE ONE may hand a live scene to the player',()=>{
 for(const ok of ['https://warlike-one.pages.dev','https://abc123.warlike-one.pages.dev','https://warlike-engine.pages.dev','https://preview-1.warlike-engine.pages.dev','http://localhost:5173','http://127.0.0.1:8080'])assert.equal(trustedGameOrigin(ok),true,ok);
 for(const bad of ['https://evil.example','https://warlike-one.pages.dev.evil.example','https://warlike-one-pages.dev','http://warlike-one.pages.dev','null',''])assert.equal(trustedGameOrigin(bad),false,bad);
 assert.equal(validGameData(null),false);assert.equal(validGameData({format:'warlike.game.v1',mode:'3d',project:{scenes:[]}}),false);
 assert.equal(validGameData({format:'other',mode:'3d',project:{scenes:[{entities:[]}]}}),false);
});

test('live hand-over: accepts a valid game from the embedding page, ignores strangers, times out to the official scene',async()=>{
 const make=()=>{const listeners=new Set(),parent={posted:[],postMessage(m){this.posted.push(m)}};
  const win={parent,opener:null,addEventListener:(t,f)=>listeners.add(f),removeEventListener:(t,f)=>listeners.delete(f)};
  return {win,parent,emit:event=>{for(const f of [...listeners])f(event)},listeners}};
 const game={format:'warlike.game.v1',mode:'3d',project:{startupSceneId:'main',scenes:[{id:'main',entities:[]}]}};
 let h=make();let pending=receiveLiveGame({win:h.win,timeout:500});
 assert.deepEqual(h.parent.posted[0],{type:'warlike-player:ready'});
 h.emit({source:{},origin:'https://warlike-one.pages.dev',data:{type:'warlike-player:game',game}});            // wrong window
 h.emit({source:h.parent,origin:'https://evil.example',data:{type:'warlike-player:game',game}});               // wrong origin
 h.emit({source:h.parent,origin:'https://warlike-one.pages.dev',data:{type:'warlike-player:game',game}});
 assert.equal(await pending,game);assert.equal(h.listeners.size,0,'listener removed');
 h=make();pending=receiveLiveGame({win:h.win,timeout:500});
 h.emit({source:h.parent,origin:'https://warlike-one.pages.dev',data:{type:'warlike-player:game',game:{format:'x'}}});
 assert.equal(await pending,null,'invalid data falls back to the official scene');
 h=make();assert.equal(await receiveLiveGame({win:h.win,timeout:30}),null,'no answer: official scene');
 assert.equal(await receiveLiveGame({win:{parent:null,opener:null}}),null);
});

test('play.html is a player shell: build flag, runtime DOM, no editor entry point',()=>{
 const html=read('play.html'),js=read('js/play-scene.js');
 assert.match(html,/globalThis\.__WARLIKE_BUILD__=true/);assert.match(html,/class="warlike-game-build"/);
 for(const id of ['viewport','canvas','canvas3d','view3dStatus'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(html,/src="\.\/js\/play-scene\.js"/);assert.doesNotMatch(html,/js\/editor\.js/);
 assert.doesNotMatch(js,/from '\.\/ui\//,'no editor UI module');assert.doesNotMatch(js,/localStorage/);
 assert.match(read('_headers'),/\/play\.html\n\s+Content-Security-Policy: frame-ancestors 'self' https:\/\/warlike-one\.pages\.dev/);
 assert.match(read('js/editor.js'),/type:'warlike-one:scene',scene,game:definition/);
});

test('the showcases of the editor are playable from the player page, built by the same module',async()=>{
 const {showcasePlatformer2d,showcaseValley3d}=await import('../js/core/showcase-kits.js');
 const flat=await playableGames['vitrine-2d'](),deep=await playableGames['vitrine-3d']();
 assert.deepEqual(flat.entities,showcasePlatformer2d(1,{x:-360,y:-420}).entities,'the 2D showcase of « Créer → Vitrine 2D », unchanged');assert.equal(flat.mode,'2d');
 assert.deepEqual(deep.entities,showcaseValley3d(1,{x:0,y:0}).entities,'the 3D showcase, unchanged');assert.equal(deep.mode,'3d');
 for(const [id,game] of [['vitrine-2d',flat],['vitrine-3d',deep]]){
  const data=gameDefinitionFor(game,id);assert.ok(validGameData(data),id);assert.equal(data.mode,game.mode);assert.deepEqual(data.issues.filter(i=>i.severity==='error'),[],id+': nothing that stops the game');
  const scene=data.project.scenes.find(s=>s.id===data.project.startupSceneId);assert.equal(scene.entities.length,game.entities.length);
  assert.ok(scene.entities.some(o=>o.sky)&&scene.entities.some(o=>o.weather)&&scene.entities.some(o=>o.volume),id+': Sky, Weather and Volume travel with the game');
 }
 assert.equal(gameDefinitionFor(flat,'vitrine-2d').project.title,'Vitrine 2D · Plateforme');
});

test('the in-game benchmark: asked for by the address only, harmless, and not shipped with exported games',async()=>{
 const page=read('js/play-scene.js'),bench=read('play-bench.js');
 assert.match(page,/const bench=params\.get\('bench'\)==='1'\?await import\('\.\.\/play-bench\.js'\):null,handle=bench\?\.prepareBench\(data,\{clean:params\.get\('start'\)==='clean',matrix:params\.get\('start'\)==='matrix'\?[^;]+:null\}\);/,'loaded only on request, before the game starts');assert.match(page,/if\(bench\)bench\.runBench\(\{game:id,mode:data\.mode,handle\}\);/);
 for(const word of ['localStorage','sessionStorage','indexedDB','fetch(','getImageData','readPixels','toDataURL'])assert.ok(!bench.includes(word),'the benchmark does not touch '+word);
 assert.doesNotMatch(bench,/https?:\/\//,'no outside address');
 for(const list of ['js/core/player-modules.js','runtime-files.json'])assert.ok(!read(list).includes('play-bench.js'),'a tool of the site: not in '+list);
 // What a list of times between two images says.
 const {paceOf,paceText}=await import('../play-bench.js');
 assert.deepEqual(paceOf([]),{fps:0,median:0,p95:0,worst:0,images:0});assert.equal(paceText(paceOf([])),'aucune image comptée');
 const steady=paceOf(Array(60).fill(1000/60));assert.equal(Math.round(steady.fps),60);assert.ok(Math.abs(steady.median-16.7)<.05&&Math.abs(steady.p95-16.7)<.05);
 const halved=paceOf(Array(30).fill(1000/30));assert.equal(Math.round(halved.fps),30);
 const stutter=paceOf([...Array(54).fill(16.7),50,50,50,50,50,100]);assert.ok(stutter.median<17&&stutter.p95>=50&&stutter.worst===100,'a stutter shows in the 95 % and in the worst, not in the median');
 assert.match(paceText(steady),/^60 images par seconde · entre deux images : 16\.7 ms le plus souvent, 95 % sous 16\.7 ms, au pire 16\.7 ms$/);
 assert.match(read('package.json'),/"test:bench:browser": "node scripts\/test-play-bench-browser\.mjs"/);
});

test('the benchmark switches the atmosphere of a 2D game off before its first image, part by part afterwards, and gives it back',async()=>{
 const {prepareBench,setAir,BENCH_PARTS,BENCH_DROPS}=await import('../play-bench.js');
 const data=gameDefinitionFor(await playableGames['vitrine-2d'](),'vitrine-2d'),scene=data.project.scenes.find(s=>s.id===data.project.startupSceneId);
 const air=()=>scene.entities.filter(o=>o.sky||o.weather||o.volume),before=structuredClone(air());
 // By default the game starts as for a player: its atmosphere is only noted.
 {const plain=gameDefinitionFor(await playableGames['vitrine-2d'](),'vitrine-2d'),copy=structuredClone(plain),noted=prepareBench(plain);assert.deepEqual(plain,copy,'nothing is changed');assert.equal(noted.clean,false);assert.equal(noted.kept.length,3)}
 const {kept,clean}=prepareBench(data,{clean:true});assert.equal(clean,true);
 assert.deepEqual(kept.map(k=>k.key).sort(),['sky','volume','weather']);assert.ok(air().every(o=>(o.sky||o.weather||o.volume).enabled===false),'nothing of the atmosphere is drawn on the first image');
 assert.deepEqual(kept.map(k=>k.original),before.map(o=>o.sky||o.weather||o.volume),'what was there is kept');
 const entities=scene.entities,get=key=>entities.find(o=>o[key])[key];
 assert.deepEqual(BENCH_PARTS.map(p=>p.key),['sky','clouds','fog','vignette','grade','bloom']);
 const part=key=>BENCH_PARTS.find(p=>p.key===key);
 setAir(entities,kept,part('sky'));assert.deepEqual([get('sky').enabled,get('weather').enabled,get('volume').enabled],[true,false,false]);
 setAir(entities,kept,part('clouds'));assert.deepEqual([get('sky').enabled,get('weather').enabled,get('weather').type,get('weather').auto,get('volume').enabled],[false,true,'cloudy',false,false]);
 for(const [key,on] of [['fog','fog'],['vignette','vignette'],['grade','colorAdjustments'],['bloom','bloom']]){
  setAir(entities,kept,part(key));const v=get('volume');assert.equal(v.enabled,true,key);
  assert.deepEqual(['fog','vignette','colorAdjustments','bloom'].filter(name=>v[name]),[on],key+' alone');assert.deepEqual([get('sky').enabled,get('weather').enabled],[false,false]);
 }
 assert.equal(get('volume').bloomThreshold,before.find(o=>o.volume).volume.bloomThreshold,'with the values of the scene');
 // Everything but one part.
 for(const drop of BENCH_DROPS){setAir(entities,kept,drop);const v=get('volume'),sky=get('sky');
  assert.deepEqual({sky:sky.enabled,fog:v.fog,bloom:v.bloom,grade:v.colorAdjustments,vignette:v.vignette},{sky:true,fog:true,bloom:true,grade:true,vignette:true,[drop.key]:false},'the whole atmosphere '+drop.name);assert.equal(get('weather').enabled,true)}
 setAir(entities,kept,null);assert.ok(air().every(o=>(o.sky||o.weather||o.volume).enabled===false));
 get('volume').stray=1;setAir(entities,kept,'all');assert.deepEqual(air(),before,'the scene has its own settings back, nothing added');
 // A 3D game is measured as it is.
 const deep=gameDefinitionFor(await playableGames['vitrine-3d'](),'vitrine-3d'),copy=structuredClone(deep);assert.deepEqual(prepareBench(deep,{clean:true,matrix:1}),{kept:[],clean:false,matrix:null});assert.deepEqual(deep,copy);
});

test('the benchmark can try several starts of a 2D game, one page load each, carrying its lines in the address',async()=>{
 const {prepareBench,MATRIX,matrixAddress,matrixCarried}=await import('../play-bench.js'),hold=await import('../js/core/atmosphere-hold.js'),a2d=await import('../js/core/atmosphere-2d.js');
 assert.deepEqual(MATRIX.map(v=>[v.key,v.hold]),[['h45',45],['h300',300],['sky',300],['layers',45],['nopost',45],['again',45]]);
 const fresh=async()=>{const data=gameDefinitionFor(await playableGames['vitrine-2d'](),'vitrine-2d'),scene=data.project.scenes.find(s=>s.id===data.project.startupSceneId);return {data,get:key=>scene.entities.find(o=>o[key])[key]}};
 const held=()=>{let n=0;while(hold.holdAtmosphere2d(true,0))n++;return n};
 // A longer hold.
 let g=await fresh();hold.resetAtmosphereHold2d();let handle=prepareBench(g.data,{matrix:1});assert.equal(handle.matrix,1);assert.equal(held(),300);assert.equal(a2d.post2dPath(),'','no path forced');
 assert.deepEqual([g.get('sky').enabled,g.get('weather').enabled,g.get('volume').enabled],[true,true,true]);
 // The sky first: the other parts wait switched off, and what the scene had is kept.
 g=await fresh();hold.resetAtmosphereHold2d();handle=prepareBench(g.data,{matrix:2});assert.deepEqual([g.get('sky').enabled,g.get('weather').enabled,g.get('volume').enabled],[true,false,false]);assert.ok(handle.kept.every(k=>k.original.enabled===true));assert.equal(held(),300);
 // The layers of the page from the first image.
 g=await fresh();hold.resetAtmosphereHold2d();prepareBench(g.data,{matrix:3});assert.equal(a2d.post2dPath(),'layers');assert.equal(held(),45);
 // No post-processing: the scene itself is changed, and that is what « everything » means for this start.
 g=await fresh();hold.resetAtmosphereHold2d();handle=prepareBench(g.data,{matrix:4});const v=g.get('volume');assert.deepEqual([v.fog,v.bloom,v.colorAdjustments,v.vignette],[true,false,false,false]);assert.equal(handle.kept.find(k=>k.key==='volume').original.bloom,false);assert.equal(a2d.post2dPath(),'');
 // Outside the list nothing is tried.
 g=await fresh();assert.equal(prepareBench(g.data,{matrix:99}).matrix,null);
 hold.resetAtmosphereHold2d();hold.holdAtmosphere2d(false,0);a2d.usePost2dPath('auto');
 // The lines travel in the address from one page load to the next.
 const carried={lines:['Jeu : vitrine-2d · 2D','Retenue de 45 images : toute l’atmosphère 10 images/s → scène seule 48 images/s'],redone:2,spoiled:0};
 const next=matrixAddress('https://site.example/play.html?game=vitrine-2d&bench=1&start=matrix#r=old',3,carried),address=new URL(next);
 assert.equal(address.searchParams.get('step'),'3');assert.equal(address.searchParams.get('game'),'vitrine-2d');assert.deepEqual(matrixCarried(address.hash),carried);
 assert.deepEqual(matrixCarried(''),{lines:[],redone:0,spoiled:0});assert.deepEqual(matrixCarried('#r=%7Bnot json'),{lines:[],redone:0,spoiled:0});assert.deepEqual(matrixCarried('#r='+encodeURIComponent(JSON.stringify({lines:[1,'a',null],redone:'x',spoiled:1}))),{lines:['a'],redone:0,spoiled:1});
 // A tab hidden for a moment: the measurements it touched are made again, and the report says so.
 const {tabText}=await import('../play-bench.js');
 assert.equal(tabText({redone:0,spoiled:0}),'affiché du début à la fin');assert.equal(tabText({redone:2,spoiled:0}),'masqué par moments — les 2 mesure(s) touchées ont été refaites, onglet affiché');
 assert.match(tabText({redone:5,spoiled:1}),/^masqué pendant la mesure — 1 mesure\(s\) n’ont pas pu être refaites : à refaire/);
 const bench=read('play-bench.js');assert.match(bench,/const watch=async seconds=>\{for\(let attempt=0;;attempt\+\+\)\{await visible\(\);const \{dirty,\.\.\.r\}=await watchOnce\(seconds\);if\(!dirty\)return r;if\(attempt>=3\)\{tab\.spoiled\+\+;return r\}tab\.redone\+\+;await wait\(500\)\}\};/);
});
