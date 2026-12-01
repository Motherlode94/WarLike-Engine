// Lot « petits écarts » (29 Nov 2026): inactive objects hidden in the Scene view,
// playSound, Scrollbar / Raw Image / Sprite Swap / Event System, component
// reordering, material drop, prefab replacement.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {editorHiddenInactiveIds} from '../js/core/active-hierarchy.js';
import {soundNames,knownSound} from '../js/core/audio.js';
import {sequenceInstructions} from '../js/core/logic-sequences.js';
import {controlValue,defaultUiScrollbar,defaultEventSystem,uiComponentLabels,selectableSprite,rawImageUrl,navigateUi,navigationDirections,activeEventSystem,uiControlKinds} from '../js/core/ui-layout-components.js';
import {gameUiElements} from '../js/core/ui-game-overlay.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from '../js/core/ui-canvas-layout.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {reorderKeys,materialPatch,applyMaterialToEntity} from '../js/core/inspector-order.js';
import {createWarlikeOneScene} from '../js/core/warlike-one-scene.js';
import {inspectBlueprintGame} from '../js/core/blueprint-validation.js';
import {viewport3dSource} from './viewport-3d-source.mjs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('Scene view hides inactive objects and their children, except the selection',()=>{
 const scene=[{id:1,enabled:false},{id:2,parentId:1},{id:3,parentId:2},{id:4},{id:5,enabled:false}];
 assert.deepEqual([...editorHiddenInactiveIds(scene)].sort(),[1,2,3,5]);
 assert.deepEqual([...editorHiddenInactiveIds(scene,[2,5])].sort(),[1,3],'selected objects stay visible');
 assert.equal(editorHiddenInactiveIds([{id:1},{id:2}]).size,0);
 const before=JSON.stringify(scene);editorHiddenInactiveIds(scene,[1]);assert.equal(JSON.stringify(scene),before,'scene data untouched');
 assert.match(viewport3dSource(),/!o\.editorHidden&&!inactiveHidden\.has\(o\.id\)/);
 assert.match(read('js/core/renderer.js'),/if\(inactiveHidden\?\.has\(o\.id\)\)continue;/);
});

test('playSound: declared instruction, known names only, horn wired in WARLIKE ONE',()=>{
 assert.ok(sequenceInstructions.includes('playSound'));
 for(const name of ['horn','alarm','click','pickup','victory'])assert.ok(knownSound(name),name);
 assert.equal(knownSound('nope'),false);assert.equal(knownSound(null),false);assert.ok(soundNames().includes('horn'));
 const scene=createWarlikeOneScene('3d').entities,horn=scene.find(o=>o.name==='Contrôle · circulation').sequence.instructions;
 assert.deepEqual(horn[0],{type:'playSound',value:'horn'});
 assert.deepEqual(inspectBlueprintGame(scene,{requirePlayer:false}).filter(i=>i.severity==='error'),[]);
});

test('Scrollbar: value 0–1 with steps; component registered with labels',()=>{
 assert.equal(controlValue('scrollbar',{numberOfSteps:0},1.7),1);assert.equal(controlValue('scrollbar',{numberOfSteps:0},-3),0);
 assert.equal(controlValue('scrollbar',{numberOfSteps:5},.6),.5);assert.equal(controlValue('scrollbar',{numberOfSteps:3},.8),1);
 assert.equal(uiControlKinds.uiScrollbar,'scrollbar');
 for(const [id,create] of [['uiScrollbar',defaultUiScrollbar],['eventSystem',defaultEventSystem]]){
  for(const mode of ['2d','3d'])assert.ok(componentChoices(mode).some(d=>d.id===id),id+' '+mode);
  assert.deepEqual(Object.keys(create()).sort(),Object.keys(uiComponentLabels[id]).sort());
 }
 const canvas={id:1,uiCanvas:defaultUiCanvas(),uiRect:defaultUiRect()},bar={id:2,parentId:1,uiRect:defaultUiRect(),uiElement:defaultUiElement(),uiScrollbar:defaultUiScrollbar()},raw={id:3,parentId:1,uiRect:defaultUiRect(),uiElement:{...defaultUiElement(),kind:'rawImage'}};
 const kinds=gameUiElements([canvas,bar,raw],1280,720).map(n=>n.element.kind);assert.ok(kinds.includes('scrollbar')&&kinds.includes('rawImage'));
});

test('Sprite Swap picks one sprite per state; Raw Image accepts only safe texture addresses',()=>{
 const button={sprite:'base',transition:'spriteSwap',highlightedSprite:'hi',pressedSprite:'down'};
 assert.deepEqual(['normal','highlighted','pressed','disabled'].map(s=>selectableSprite(button,s)),['base','hi','down','base']);
 assert.equal(selectableSprite({sprite:'base',highlightedSprite:'hi'},'highlighted'),'base','no swap without the transition');
 assert.equal(selectableSprite({},'pressed'),'');
 assert.equal(rawImageUrl('./assets/free/textures/wall.png'),'./assets/free/textures/wall.png');
 assert.equal(rawImageUrl('https://example.com/a.jpg'),'https://example.com/a.jpg');
 assert.ok(rawImageUrl('data:image/png;base64,iVBORw0KGgo=').startsWith('data:image/png'));
 for(const bad of ['javascript:alert(1)','http://example.com/a.png','./../secret.png','data:text/html;base64,AAAA','file:///etc/passwd','',null,'./a.png");x:url("b'])assert.equal(rawImageUrl(bad),'',String(bad));
});

test('Event System navigation moves to the closest control in the pressed direction',()=>{
 const r=(id,x,y)=>({id,rect:{x,y,width:100,height:30}}),menu=[r(1,100,100),r(2,100,150),r(3,100,200),r(4,300,150)];
 assert.equal(navigateUi(menu,1,navigationDirections.ArrowDown),2);assert.equal(navigateUi(menu,2,navigationDirections.ArrowDown),3);
 assert.equal(navigateUi(menu,3,navigationDirections.ArrowDown),3,'nothing below: selection stays');
 assert.equal(navigateUi(menu,2,navigationDirections.ArrowRight),4);assert.equal(navigateUi(menu,4,navigationDirections.ArrowLeft),2);
 assert.equal(navigateUi(menu,3,navigationDirections.ArrowUp),2);assert.equal(navigateUi(menu,99,navigationDirections.ArrowUp),1,'unknown current: first control');
 assert.equal(navigateUi([],1,[0,1]),null);
 assert.equal(activeEventSystem([{id:1,eventSystem:{enabled:false}}]),null);assert.ok(activeEventSystem([{id:1,eventSystem:defaultEventSystem()}]));
 assert.equal(activeEventSystem([{id:1,enabled:false,eventSystem:defaultEventSystem()}]),null,'an inactive GameObject has no Event System');
 // Without an Event System the overlay never handles arrows: existing games keep their input.
 assert.match(read('js/core/ui-game-overlay.js'),/const events=activeEventSystem\(entitiesRef\);if\(!events\|\|events\.sendNavigationEvents===false\)return;/);
});

test('component order: drag before / after, unknown keys ignored',()=>{
 const keys=['a','b','c','d'];
 assert.deepEqual(reorderKeys(keys,'d','b','before'),['a','d','b','c']);assert.deepEqual(reorderKeys(keys,'a','c','after'),['b','c','a','d']);
 assert.deepEqual(reorderKeys(keys,'a','a'),keys);assert.deepEqual(reorderKeys(keys,'x','b'),keys);assert.deepEqual(keys,['a','b','c','d'],'input not mutated');
 assert.match(read('js/ui/inspector-components.js'),/owner\.inspectorOrder=next;record\('Ordre Inspector : glisser-déposer'\)/);
});

test('material dropped on an object sets colour, roughness and metallic only',()=>{
 const o={id:1,name:'Mur',color:'#111111',w:10,collider3d:{shape:'box'},unknown:{keep:1}};
 assert.equal(applyMaterialToEntity(o,{shader:'standard',color:'#AABBCC',metallic:.4,roughness:.2}),true);
 assert.deepEqual([o.color,o.colorCustomized,o.materialMetallic,o.materialRoughness],['#aabbcc',true,.4,.2]);
 assert.deepEqual([o.w,o.collider3d,o.unknown],[10,{shape:'box'},{keep:1}]);
 assert.equal(applyMaterialToEntity(o,{color:'#AABBCC',metallic:.4,roughness:.2}),false,'already applied: no history entry');
 assert.equal(materialPatch({color:'red'}),null);assert.equal(materialPatch(null),null);assert.equal(materialPatch({color:'#ffffff',roughness:0}).materialRoughness,.04);
 assert.equal(applyMaterialToEntity(o,{color:'nope'}),false);
});

test('editor wiring: material drag source, prefab replacement asks first',()=>{
 const drop=read('js/ui/asset-hierarchy-drop.js'),browser=read('js/ui/project-create-browser.js');
 assert.match(browser,/asset\.type==='material'/);assert.match(drop,/materialDragType='application\/x-warlike-material'/);
 assert.match(drop,/window\.confirm\('Remplacer le prefab/);assert.match(drop,/export function replacePrefabWith/);
 assert.ok(drop.indexOf("window.confirm('Remplacer le prefab")<drop.indexOf('const replaced=replacePrefabWith('),'confirmation comes before the replacement');
 const menu=read('js/ui/unity-menubar.js');for(const entry of ['Scrollbar','Raw Image','Event System'])assert.ok(menu.includes("'"+entry+"'"),entry);
});
