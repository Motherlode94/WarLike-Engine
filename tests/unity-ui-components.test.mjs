import test from 'node:test';
import assert from 'node:assert/strict';
import {uiLayoutTree} from '../js/core/ui-canvas-layout.js';
import {controlValue,scrollBy,uiScrollState,defaultLayoutGroup,defaultGridLayoutGroup} from '../js/core/ui-layout-components.js';
import {gameUiElements} from '../js/core/ui-game-overlay.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {unityComponentCategory} from '../js/ui/component-browser.js';

const canvas={id:1,uiCanvas:{enabled:true,referenceResolution:[1000,1000],scaleMode:'constantPixelSize'}};
const box=(id,parentId,extra={})=>({id,parentId,uiRect:{anchorMin:[0,1],anchorMax:[0,1],pivot:[0,1],anchoredPosition:[0,0],sizeDelta:[100,40],...(extra.rect||{})},uiElement:{kind:'panel'},...extra});
const rects=(entities,w=1000,h=1000)=>Object.fromEntries(uiLayoutTree(entities,w,h).map(r=>[r.id,r]));

test('14 Unity UI / Layout components are registered in Layout and UI',()=>{
 const layout=['horizontalLayoutGroup','verticalLayoutGroup','gridLayoutGroup','layoutElement','contentSizeFitter','aspectRatioFitter','canvasGroup'];
 const ui=['uiToggle','uiSlider','uiDropdown','uiInputField','uiScrollRect','uiMask','rectMask2d'];
 for(const id of layout)assert.equal(unityComponentCategory(componentChoices('2d').find(d=>d.id===id)),'Layout',id);
 for(const id of ui)assert.equal(unityComponentCategory(componentChoices('3d').find(d=>d.id===id)),'UI',id);
});

test('Horizontal Layout Group: padding, spacing, alignment, control + force expand',()=>{
 const group=box(2,1,{rect:{sizeDelta:[500,100]},horizontalLayoutGroup:{...defaultLayoutGroup(),paddingLeft:10,paddingTop:10,spacing:20,childAlignment:'middleCenter'}});
 const a=box(3,2),b=box(4,2);
 let r=rects([canvas,group,a,b]);
 // 100+20+100=220 centred in 490 (padding left 10) → 10+135; height 40 centred in 90.
 assert.deepEqual([r[3].rect.x,r[3].rect.y,r[4].rect.x],[145,35,265]);
 Object.assign(group.horizontalLayoutGroup,{childControlWidth:true,childForceExpandWidth:true,childControlHeight:true,childForceExpandHeight:true,childAlignment:'upperLeft',paddingRight:10,paddingBottom:10});
 r=rects([canvas,group,a,b]);
 assert.deepEqual([r[3].rect.width,r[4].rect.x,r[3].rect.height],[230,260,80],'(480-20)/2 each, full height');
 a.layoutElement={enabled:true,ignoreLayout:true};r=rects([canvas,group,a,b]);
 assert.equal(r[4].rect.width,480,'ignored child leaves the layout: the other fills the 480 inner width');
});

test('Vertical Layout Group with Content Size Fitter grows to its children',()=>{
 const list=box(2,1,{rect:{sizeDelta:[200,10]},verticalLayoutGroup:{...defaultLayoutGroup(),spacing:5,paddingTop:4,paddingBottom:4},contentSizeFitter:{enabled:true,horizontalFit:'unconstrained',verticalFit:'preferredSize'}});
 const items=[3,4,5].map(id=>box(id,2,{rect:{sizeDelta:[200,30]}}));
 const r=rects([canvas,list,...items]);
 assert.equal(r[2].rect.height,4+30*3+5*2+4);
 assert.deepEqual(items.map(i=>r[i.id].rect.y),[4,39,74]);
});

test('Grid Layout Group: cells, spacing, fixed column count, start corner',()=>{
 const grid=box(2,1,{rect:{sizeDelta:[400,400]},gridLayoutGroup:{...defaultGridLayoutGroup(),cellSizeX:50,cellSizeY:60,spacingX:10,spacingY:5,constraint:'fixedColumnCount',constraintCount:3}});
 const cells=[3,4,5,6].map(id=>box(id,2));
 let r=rects([canvas,grid,...cells]);
 assert.deepEqual(cells.map(c=>[r[c.id].rect.x,r[c.id].rect.y,r[c.id].rect.width]),[[0,0,50],[60,0,50],[120,0,50],[0,65,50]]);
 grid.gridLayoutGroup.startCorner='upperRight';r=rects([canvas,grid,...cells]);
 assert.equal(r[3].rect.x,120,'first cell on the right');
});

test('Aspect Ratio Fitter, Canvas Group and masks',()=>{
 const img=box(2,1,{rect:{sizeDelta:[300,10]},aspectRatioFitter:{enabled:true,aspectMode:'widthControlsHeight',aspectRatio:1.5}});
 assert.equal(rects([canvas,img])[2].rect.height,200);
 const panel=box(3,1,{rect:{sizeDelta:[200,100]},canvasGroup:{enabled:true,alpha:.5,interactable:false,blocksRaycasts:true},rectMask2d:{enabled:true,paddingLeft:10}});
 const inner=box(4,3,{rect:{sizeDelta:[400,50]},canvasGroup:{enabled:true,alpha:.5}});
 const r=rects([canvas,panel,inner]);
 assert.deepEqual([r[4].alpha,r[4].interactable],[.25,false],'alpha multiplies, interactable inherits');
 assert.deepEqual(r[4].clip,{x:10,y:0,width:190,height:100});
 assert.equal(r[3].clip,null,'the mask clips its children, not itself');
});

test('Scroll Rect offsets its content and clamps to it',()=>{
 uiScrollState.clear();
 const view=box(2,1,{rect:{sizeDelta:[200,100]},uiScrollRect:{enabled:true,horizontal:false,vertical:true,scrollSensitivity:30,movementType:'clamped'},verticalLayoutGroup:{...defaultLayoutGroup()}});
 const rows=[3,4,5,6].map(id=>box(id,2,{rect:{sizeDelta:[200,50]}}));
 let r=rects([canvas,view,...rows]);assert.deepEqual(r[2].scrollContent,{x:0,y:0,width:200,height:200});
 scrollBy(view,0,500,r[2].scrollContent,r[2].scrollViewport);
 r=rects([canvas,view,...rows]);assert.equal(r[3].rect.y,-100,'clamped at content height - viewport');
 assert.deepEqual(r[6].clip,{x:0,y:0,width:200,height:100});
 assert.equal(r[2].element.kind,'scrollRect');
});

test('controls: value rules of Toggle, Slider, Dropdown and Input Field',()=>{
 assert.equal(controlValue('toggle',{},'true'),true);
 assert.equal(controlValue('slider',{minValue:0,maxValue:10,wholeNumbers:true},7.6),8);
 assert.equal(controlValue('slider',{minValue:0,maxValue:1},5),1);
 assert.equal(controlValue('dropdown',{options:'A;B;C'},9),2);
 assert.equal(controlValue('inputField',{contentType:'integerNumber',characterLimit:3},'a12345'),'123');
 const slider=box(2,1,{uiSlider:{enabled:true,minValue:0,maxValue:1,value:.5}});
 assert.equal(gameUiElements([canvas,slider],800,600)[0].element.kind,'slider');
});
