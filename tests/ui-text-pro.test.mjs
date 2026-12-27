import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultUiTextPro,uiTextProComponent,uiTextProOf,uiFontStyleOf,uiTextFlags} from '../js/core/ui-text-pro.js';
import {uiLayoutTree} from '../js/core/ui-canvas-layout.js';

test('WarTextMesh takes the text, size, colour, style and alignment of its element, and only adds the effects',()=>{
 const pro={...defaultUiTextPro(),underline:true,gradient:{enabled:true,top:'#ffe08a',bottom:'#b5541c'}},e={kind:'text',text:'Titre',fontSize:90,fontStyle:'boldItalic',textColor:'#ff0000',alignment:'upperRight'},c=uiTextProComponent(pro,e,'Titre',400,120);
 assert.equal(c.text,'Titre');assert.equal(c.fontSize,90);assert.equal(c.color,'#ff0000');assert.deepEqual([c.fontStyle.bold,c.fontStyle.italic,c.fontStyle.underline],[true,true,true]);assert.equal(c.alignment,'right');assert.equal(c.verticalAlignment,'top');assert.deepEqual([c.width,c.height],[400,120]);assert.deepEqual([c.colorGradient.topLeft,c.colorGradient.bottomRight],['#ffe08a','#b5541c']);
 for(const [b,i] of [[true,true],[true,false],[false,true],[false,false]])assert.deepEqual(uiTextFlags({fontStyle:uiFontStyleOf(b,i)}),{bold:b,italic:i});
});
test('unreadable settings fall back, a disabled one leaves the plain text, other elements ignore it',()=>{
 const c=uiTextProComponent({material:'?',gradient:null,font:5},{kind:'text',fontSize:'x',alignment:'?'},'a',0,0);assert.equal(c.fontSize,15);assert.equal(c.alignment,'center');assert.equal(uiTextProOf({uiTextPro:{enabled:false}}),null);assert.equal(uiTextProOf({}),null);
 const o=(id,kind,extra)=>({id,parentId:1,uiRect:{},uiElement:{kind,text:'x'},...extra}),items=uiLayoutTree([{id:1,uiCanvas:{}},o(2,'text',{uiTextPro:defaultUiTextPro()}),o(3,'text',{uiTextPro:{enabled:false}}),o(4,'image',{uiTextPro:defaultUiTextPro()}),o(5,'button',{})],800,600);
 assert.deepEqual(items.map(i=>!!i.textPro),[true,false,false,false]);
});
