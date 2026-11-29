// uGUI parity: Text style, Selectable Color Tint, Toggle Group, Image (Simple / Filled).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {uiTextStyle,selectableTint,selectableState,applyToggleChange,uiImageStyle,defaultUiToggle,defaultToggleGroup,uiComponentLabels} from '../js/core/ui-layout-components.js';
import {gameUiElements} from '../js/core/ui-game-overlay.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from '../js/core/ui-canvas-layout.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('Text: an element without the new fields renders exactly as before',()=>{
 assert.deepEqual(uiTextStyle(defaultUiElement()),{fontSize:'15px',fontWeight:'600',fontStyle:'normal',textAlign:'center',justifyContent:'center',alignItems:'center',whiteSpace:'pre-wrap',overflow:'hidden',textOverflow:'clip'});
 assert.deepEqual(uiTextStyle({fontSize:'abc',fontStyle:'weird',alignment:'nowhere',overflow:'?'}),uiTextStyle({}),'invalid values fall back, never throw');
});
test('Text: Font Size, Font Style, Alignment and Overflow',()=>{
 const s=uiTextStyle({fontSize:32,fontStyle:'boldItalic',alignment:'lowerRight',overflow:'truncate'});
 assert.deepEqual([s.fontSize,s.fontWeight,s.fontStyle,s.textAlign,s.justifyContent,s.alignItems,s.textOverflow,s.whiteSpace],['32px','700','italic','right','flex-end','flex-end','ellipsis','pre']);
 assert.equal(uiTextStyle({fontStyle:'normal'}).fontWeight,'400');assert.equal(uiTextStyle({overflow:'overflow'}).overflow,'visible');
 assert.equal(uiTextStyle({fontSize:9999}).fontSize,'300px');assert.equal(uiTextStyle({alignment:'upperLeft'}).alignItems,'flex-start');
});
test('Selectable Color Tint: one colour per state, None keeps the old rendering',()=>{
 assert.equal(selectableTint({color:'#ffffff'},'pressed'),null,'Transition None / absent');
 const button={transition:'colorTint',color:'#ffffff',highlightedColor:'#f5f5f5',pressedColor:'#c8c8c8',disabledColor:'#808080',fadeDuration:.2};
 assert.deepEqual(['normal','highlighted','pressed','disabled'].map(s=>selectableTint(button,s).color),['#ffffff','#f5f5f5','#c8c8c8','#808080']);
 assert.equal(selectableTint(button,'normal').fadeDuration,.2);
 const derived=selectableTint({transition:'colorTint',color:'#336699'},'highlighted').color;assert.match(derived,/^#[0-9a-f]{6}$/);assert.notEqual(derived,'#336699','missing colours are derived from Normal');
 assert.equal(selectableTint({transition:'colorTint',color:'#336699',pressedColor:'red'},'pressed').color.length,7,'invalid colour ignored');
 assert.equal(selectableState({disabled:true,pressed:true,hovered:true}),'disabled');assert.equal(selectableState({pressed:true,hovered:true}),'pressed');assert.equal(selectableState({hovered:true}),'highlighted');assert.equal(selectableState(),'normal');
});
test('Toggle Group: one toggle on at a time, Allow Switch Off, toggles without group unchanged',()=>{
 const toggle=(id,isOn,groupId=10)=>({id,uiToggle:{...defaultUiToggle(),isOn,groupId}});
 const scene=()=>[{id:10,toggleGroup:defaultToggleGroup()},toggle(1,true),toggle(2,false),toggle(3,false),toggle(4,true,0)];
 let s=scene();let changed=applyToggleChange(s,s[2],true);
 assert.deepEqual(changed.map(c=>[c.entity.id,c.value]),[[1,false],[2,true]]);assert.deepEqual(s.slice(1).map(o=>o.uiToggle.isOn),[false,true,false,true],'the ungrouped toggle is untouched');
 assert.deepEqual(applyToggleChange(s,s[2],false),[],'cannot switch the last one off');assert.equal(s[2].uiToggle.isOn,true);
 s[0].toggleGroup.allowSwitchOff=true;assert.equal(applyToggleChange(s,s[2],false).length,1);assert.equal(s[2].uiToggle.isOn,false);
 s=scene();assert.equal(applyToggleChange(s,s[4],false).length,1,'no group: plain toggle');assert.equal(s[4].uiToggle.isOn,false);
 s=scene();s[0].toggleGroup.enabled=false;applyToggleChange(s,s[2],true);assert.deepEqual(s.slice(1,3).map(o=>o.uiToggle.isOn),[true,true],'a disabled group does nothing');
 const legacy={id:7,uiToggle:{enabled:true,isOn:false,label:'Old'}};assert.equal(applyToggleChange([legacy],legacy,true).length,1,'toggles saved before groupId existed still work');
 assert.ok(componentChoices('2d').some(d=>d.id==='toggleGroup')&&componentChoices('3d').some(d=>d.id==='toggleGroup'));
 assert.deepEqual(Object.keys(defaultUiToggle()).sort(),Object.keys(uiComponentLabels.uiToggle).sort());
});
test('Image: Simple and Filled, sprite URL sanitised',()=>{
 assert.equal(uiImageStyle({},'').backgroundImage,'');assert.equal(uiImageStyle({},'').maskImage,'');
 const simple=uiImageStyle({preserveAspect:true},'sprite.png');assert.equal(simple.backgroundImage,'url("sprite.png")');assert.equal(simple.backgroundSize,'contain');
 assert.equal(uiImageStyle({imageType:'filled',fillAmount:.25},'a.png').maskImage,'linear-gradient(to right,#000 25%,transparent 25%)');
 assert.equal(uiImageStyle({imageType:'filled',fillAmount:5,fillMethod:'vertical',fillOrigin:'end'},'a.png').maskImage,'linear-gradient(to bottom,#000 100%,transparent 100%)');
 assert.ok(!uiImageStyle({},'a");x:url("b').backgroundImage.includes('");x'),'no CSS injection through the URL');
 const canvas={id:1,uiCanvas:defaultUiCanvas(),uiRect:defaultUiRect()},image={id:2,parentId:1,uiRect:defaultUiRect(),uiElement:{...defaultUiElement(),kind:'image'}};
 assert.ok(gameUiElements([canvas,image],1280,720).some(n=>n.id===2&&n.element.kind==='image'),'Image is part of the runtime UI');
});
test('Inspector never writes defaults into the scene while rendering',()=>{
 const js=read('js/ui/ui-components-inspector.js');
 assert.doesNotMatch(js,/uiElement\.(fontSize|fadeDuration|fillAmount)\?\?=/);
 for(const label of ['Font Size','Font Style','Alignment','Overflow','Transition','Highlighted Color','Pressed Color','Disabled Color','Fade Duration','Image Type','Fill Amount','Preserve Aspect'])assert.ok(js.includes(label),label);
});
