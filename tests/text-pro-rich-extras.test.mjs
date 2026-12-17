// TextMesh Pro by WarLike — TMP.05 (text engine part): gradients, style sheets, inline sprites, monospacing and
// the questions asked to a layout (link, character and line under a point).
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRichText,normalizeTextProGradient,normalizeTextProStyles,defaultTextProStyles,RICH_TEXT_LIMITS} from '../js/core/text-pro-rich-text.js';
import {layoutTextPro,preferredTextProSize} from '../js/core/text-pro-layout.js';
import {normalizeTextMeshPro,textMeshProLayout,defaultTextMeshPro} from '../js/core/text-pro-component.js';
import {textProLinkAt,textProCharacterAt,textProLineAt} from '../js/core/text-pro-query.js';
import {createTextProAtlas} from '../js/core/text-pro-atlas.js';
import {createTextProFonts} from '../js/core/text-pro-font-asset.js';
import {rasterizeTextPro} from '../js/core/text-pro-raster.js';
import {fakeFonts} from './text-pro-fake-fonts.mjs';
import {fakeCanvasFactory} from './text-pro-fake-canvas.mjs';

const fonts=fakeFonts();
const lay=(source,settings={},resources)=>layoutTextPro(source,{fontSize:10,...settings},fonts,resources);
const row=r=>r.glyphs.map(g=>g.text+'@'+(+g.x.toFixed(2))).join(' ');
const H={topLeft:'#ff0000',topRight:'#0000ff',bottomLeft:'#ff0000',bottomRight:'#0000ff'},V={topLeft:'#ff0000',topRight:'#ff0000',bottomLeft:'#0000ff',bottomRight:'#0000ff'};

test('gradient: tag, named gradient, component gradient; anything malformed stays text',()=>{
 assert.deepEqual(normalizeTextProGradient('#f00,#00f'),H);assert.deepEqual(normalizeTextProGradient('red, blue, vertical'),V);
 assert.deepEqual(normalizeTextProGradient({from:'#ff0000',to:'blue'}),H);assert.deepEqual(normalizeTextProGradient({topLeft:'#111',topRight:'#222',bottomLeft:'#333',bottomRight:'#444'}),{topLeft:'#111111',topRight:'#222222',bottomLeft:'#333333',bottomRight:'#444444'});
 for(const bad of ['#f00','#f00,nope','#f00,#00f,diagonal','#f00,#00f,vertical,x',null,{from:'#f00'},{topLeft:'#111'},42])assert.equal(normalizeTextProGradient(bad),null);
 const r=lay('A<gradient=#f00,#00f>B</gradient>C<gradient="fire">D</gradient><gradient=oops>E',{},{gradients:{fire:{from:'#ffff00',to:'#ff0000',direction:'vertical'}}});
 assert.deepEqual(r.glyphs.slice(0,4).map(g=>g.gradient),[null,H,null,{topLeft:'#ffff00',topRight:'#ffff00',bottomLeft:'#ff0000',bottomRight:'#ff0000'}]);
 assert.equal(r.glyphs.map(g=>g.text).join(''),'ABCD<gradient=oops>E');
 const b=r.glyphs[1];assert.deepEqual([b.cellX,b.cell,b.ascent,b.descent],[5,5,8,2],'the gradient spans the cell of the character');
 const whole=lay('A<gradient=#f00,#00f>B</gradient>',{colorGradient:{enabled:true,from:'#00ff00',to:'#ffffff',direction:'vertical'}});
 assert.deepEqual(whole.glyphs.map(g=>g.gradient.topLeft),['#00ff00','#ff0000'],'a tag wins over the gradient of the component');
 assert.equal(lay('A',{colorGradient:{enabled:false,from:'#00ff00',to:'#ffffff'}}).glyphs[0].gradient,null);
 assert.deepEqual(lay('<gradient=#f00,#00f>A B</gradient> C').glyphs.map(g=>!!g.gradient),[true,true,false]);
});

test('style sheet: built-in styles, project styles, nesting, limits',()=>{
 assert.equal(row(lay('<style=H1>A</style>B')),'A@0 B@11');assert.deepEqual(lay('<style="h1">A</style>B').glyphs.map(g=>[g.size,g.face]),[[20,'default-bold'],[10,'default']],'names ignore case');
 const styles={Warn:{open:'<color=#ff0000><b>',close:'</b></color>'},Loop:{open:'<style=Loop>x',close:'</style>'},H1:{open:'<size=3em>',close:'</size>'}};
 const r=lay('a<style=Warn>b<style=C1>c</style>d</style>e',{},{styles});
 assert.deepEqual(r.glyphs.map(g=>g.color+(g.face.endsWith('bold')?'B':'')),['#ffffff','#ff0000B','#ffff40B','#ff0000B','#ffffff']);
 assert.equal(lay('<style=H1>A</style>',{},{styles}).glyphs[0].size,30,'a project style replaces the built-in one');
 assert.equal(lay('<style=Loop>y</style>',{},{styles}).glyphs.map(g=>g.text).join(''),'xy','a style cannot call a style');
 assert.equal(lay('<style=Nope>A</style>').glyphs.map(g=>g.text).join(''),'<style=Nope>A</style>');
 assert.equal(lay('A</style>B').glyphs.map(g=>g.text).join(''),'A</style>B');
 assert.equal(lay('<noparse><style=H1></noparse>A').glyphs.map(g=>g.text).join(''),'<style=H1>A');
 assert.equal(lay('<style=H1>A</style>',{richText:false}).glyphs.length,19);
 assert.deepEqual(normalizeTextProStyles({' A ':{open:'<b>',close:'</b>'},'':{open:'x'},B:null,C:{open:'<style=A><i>',close:42}}),{A:{open:'<b>',close:'</b>'},C:{open:'<i>',close:'42'}});
 assert.deepEqual(normalizeTextProStyles(null),{});assert.ok(Object.isFrozen(defaultTextProStyles));
 const many=parseRichText('<style=C1>a</style>'.repeat(400));assert.equal(many.plain.replace(/<style=C1>|<\/style>/g,'').length,400,'no character is lost past the expansion budget');
 assert.ok(many.spans.filter(s=>s.style.color==='#ffff40').length>=RICH_TEXT_LIMITS.styleExpansions/2-1);
 assert.equal(preferredTextProSize('<style=Big>A</style>',{fontSize:10},fonts,{resources:{styles:{Big:{open:'<size=40>',close:'</size>'}}}}).width,20);
});

test('sprite: an inline image takes its room on the line and counts as a character',()=>{
 const sprites={metrics:s=>s.name==='coin'?{width:1.2,height:1,offsetY:-.2}:s.index===3?{width:2,height:2,advance:2.5,offsetY:0}:null};
 const r=lay('A<sprite name="coin">B<sprite=3>C',{},{sprites});
 assert.equal(row(r),'A@0 B@17 C@47');
 assert.deepEqual(r.sprites.map(s=>[s.name,s.spriteIndex,s.x,s.width,s.height,s.missing,s.index]),[['coin',null,5,12,10,false,1],[null,3,22,20,20,false,3]]);
 // The line grows to hold the taller image: its bottom sits on the baseline (offsetY 0), its top 2 em above.
 assert.equal(r.lines[0].ascent,20);assert.equal(r.sprites[1].y,r.lines[0].baseline-20);assert.equal(r.sprites[0].y,r.lines[0].baseline-8);
 assert.deepEqual([r.info.characterCount,r.info.spriteCount,r.info.wordCount],[5,2,1]);
 const unknown=lay('A<sprite name="ghost">B',{},{sprites});assert.deepEqual([unknown.sprites[0].missing,unknown.sprites[0].width,row(unknown)],[true,10,'A@0 B@15'],'an unknown sprite keeps a square of one em');
 assert.equal(lay('A<sprite name="x">B').sprites[0].missing,true,'no sprite source at all');
 const tinted=lay('<color=#00ff00><sprite name="coin" tint=1><sprite name="coin" color=#ff0000><sprite index=3>',{},{sprites});
 assert.deepEqual(tinted.sprites.map(s=>[s.tint,s.color,s.spriteIndex]),[[true,'#00ff00',null],[true,'#ff0000',null],[false,'#00ff00',3]]);
 for(const bad of ['<sprite>','<sprite name=>','<sprite=abc>','<sprite name="a" color=nope>','<sprite=12345>'])assert.equal(lay('A'+bad).characters.map(c=>c.text).join(''),'A'+bad);
 // Wrapping, progressive display, links and sizes apply to sprites as to letters.
 const wrapped=lay('AA <sprite name="coin"><sprite name="coin"> BB',{width:30},{sprites});assert.deepEqual(wrapped.sprites.map(s=>[s.line,s.x]),[[1,0],[1,12]]);
 assert.deepEqual(lay('A<sprite name="coin">B',{maxVisibleCharacters:1},{sprites}).sprites.map(s=>s.visible),[false]);
 assert.deepEqual(lay('<size=20><sprite name="coin"></size><link="shop"><sprite name="coin"></link>',{},{sprites}).sprites.map(s=>[s.width,s.link]),[[24,null],[12,0]]);
 const rtl=lay('אב<sprite name="coin">ג',{direction:'rtl',width:100},{sprites});assert.deepEqual(rtl.sprites.map(s=>s.x),[5]);assert.equal(row(rtl),'א@22 ב@17 ג@0','the image keeps its place in the reading order');
});

test('mspace: every character takes the same room',()=>{
 const r=lay('<mspace=8>AV 1</mspace>AV');
 assert.equal(row(r),'A@1.5 V@9.5 1@25.5 A@32 V@36','centred in cells of 8, no kerning inside, kerning back after');
 assert.deepEqual(r.glyphs.slice(0,3).map(g=>[g.cellX,g.cell]),[[0,8],[8,8],[24,8]]);assert.equal(r.characters[2].advance,8,'the space too');
 assert.equal(row(lay('<mspace=1em>AB</mspace>',{fontSize:20})),'A@5 B@25');
 assert.equal(lay('<mspace=50%>A').glyphs.length,13);assert.equal(lay('<mspace=-2>A').glyphs.length,12);
});

test('questions: link, line and character under a point',()=>{
 const r=lay('AB <link="door">CD\nEF</link> GH',{margins:{left:10,top:5}});
 assert.deepEqual(r.links[0].rects.map(q=>[q.x,q.y,q.width,q.height]),[[22.5,5,10,12],[10,17,10,12]]);
 assert.deepEqual([textProLinkAt(r,25,10)?.id,textProLinkAt(r,12,20)?.index,textProLinkAt(r,12,10),textProLinkAt(r,25,20),textProLinkAt(null,0,0)],['door',0,null,null,null]);
 assert.deepEqual([textProLineAt(r,6),textProLineAt(r,28),textProLineAt(r,-50),textProLineAt(r,500)],[{line:0,inside:true},{line:1,inside:true},{line:0,inside:false},{line:1,inside:false}]);
 const hit=(x,y,o)=>{const c=textProCharacterAt(r,x,y,o);return c&&[c.character.text,c.index,c.inside,c.after]};
 assert.deepEqual(hit(11,10),['A',0,true,false]);assert.deepEqual(hit(14,10),['A',0,true,true]);
 assert.deepEqual(hit(500,10),['D',4,false,true],'past the end of the line: its last character');assert.deepEqual(hit(-9,25),['E',5,false,false]);
 const typing=lay('ABCD',{maxVisibleCharacters:2});assert.equal(textProCharacterAt(typing,19,5,{visibleOnly:true}).index,1);assert.equal(textProCharacterAt(typing,19,5).index,3);
 const rtl=lay('אבג',{direction:'rtl',width:50});assert.deepEqual([textProCharacterAt(rtl,14,5).index,textProCharacterAt(rtl,14,5).after,textProCharacterAt(rtl,11,5).after,textProCharacterAt(rtl,1,5).index],[0,false,true,2],'reading order runs leftwards');
 assert.equal(textProCharacterAt(lay(''),0,0),null);
 const masked=lay('<link=a>ABCDEFGH</link>',{width:20,height:12,wrapping:false,overflow:'masking'});assert.equal(textProLinkAt(masked,10,5)?.id,'a');assert.equal(textProLinkAt(masked,30,5),null,'a link hidden by the mask is not clickable');
});

test('component: gradient, style sheet and sprite asset are kept clean and reach the layout',()=>{
 const d=defaultTextMeshPro();assert.deepEqual([d.colorGradient.enabled,d.styleSheet,d.spriteAsset],[false,{},'']);
 const n=normalizeTextMeshPro({colorGradient:{enabled:true,topLeft:'#f00',bottomRight:'nope'},styleSheet:{Big:{open:'<size=40>',close:'</size>'}},spriteAsset:42});
 assert.deepEqual(n.colorGradient,{enabled:true,topLeft:'#ffffff',topRight:'#ffffff',bottomLeft:'#ffffff',bottomRight:'#ffffff'},'one bad corner: the whole gradient falls back to white');
 assert.deepEqual(normalizeTextMeshPro({colorGradient:{enabled:true,topLeft:'#f00'}}).colorGradient,{enabled:true,topLeft:'#ff0000',topRight:'#ffffff',bottomLeft:'#ffffff',bottomRight:'#ffffff'});
 assert.deepEqual([n.styleSheet,n.spriteAsset],[{Big:{open:'<size=40>',close:'</size>'}},'']);
 assert.deepEqual(normalizeTextMeshPro(normalizeTextMeshPro({colorGradient:{enabled:true,topRight:'#00f'},styleSheet:{A:{open:'<b>',close:'</b>'}}})),normalizeTextMeshPro({colorGradient:{enabled:true,topRight:'#00f'},styleSheet:{A:{open:'<b>',close:'</b>'}}}));
 const c=normalizeTextMeshPro({text:'<style=Big>A</style>',fontSize:10,colorGradient:{enabled:true,topLeft:'#ff0000',topRight:'#ff0000',bottomLeft:'#0000ff',bottomRight:'#0000ff'},styleSheet:{Big:{open:'<size=40>',close:'</size>'}}});
 const g=layoutTextPro(c.text,textMeshProLayout(c),fonts,{styles:c.styleSheet}).glyphs[0];assert.deepEqual([g.size,g.gradient],[40,V]);
 assert.equal(normalizeTextMeshPro({text:'x'}).colorGradient.enabled,false,'a component saved before TMP.05 gets the defaults');
});

test('rasteriser: gradients across the character and sprites in their box',()=>{
 const atlas=createTextProAtlas({pageSize:512}),real=createTextProFonts({atlas,createCanvas:fakeCanvasFactory(),samplingSize:32,spread:4});real.add('default',{regular:{family:'WorldTest'}});real.beginFrame();
 const px=(image,x,y)=>[...image.data.slice((y*image.width+x)*4,(y*image.width+x)*4+4)];
 // The fake « A » at 40 px: ink from x 2 to 18, y 4 to 32; its cell is 20 wide, from the ascent (y 0) to the descent (y 40).
 const h=rasterizeTextPro(layoutTextPro('<gradient=#ff0000,#0000ff>A',{fontSize:40},real),real,{width:24,height:44});
 const left=px(h,3,18),right=px(h,16,18);assert.ok(left[0]>200&&left[2]<50&&right[2]>190&&right[0]<60,'horizontal: '+left+' / '+right);assert.deepEqual(px(h,3,6),px(h,3,30));
 const v=rasterizeTextPro(layoutTextPro('<gradient=#ff0000,#0000ff,vertical>A',{fontSize:40},real),real,{width:24,height:44});
 const top=px(v,10,6),bottom=px(v,10,30);assert.ok(top[0]>200&&bottom[2]>180&&bottom[0]<70,'vertical: '+top+' / '+bottom);assert.deepEqual(px(v,4,18),px(v,15,18));
 const coin={width:2,height:2,data:Uint8ClampedArray.from([255,255,0,255, 0,0,0,0, 255,255,255,255, 0,0,255,128])},sprites={metrics:()=>({width:1,height:1,offsetY:0}),image:s=>s.name==='coin'?coin:null};
 const layout=layoutTextPro('<sprite name="coin"><sprite name="coin" color=#ff0000><sprite name="nope">',{fontSize:10},real,{sprites}),s=rasterizeTextPro(layout,real,{width:32,height:12,sprites});
 assert.deepEqual([s.sprites,s.missing],[2,1]);assert.deepEqual(layout.sprites.map(q=>[q.x,q.y,q.width]),[[0,0,10],[10,0,10],[20,0,10]]);
 assert.deepEqual([px(s,2,2),px(s,7,2),px(s,2,7),px(s,7,7)],[[255,255,0,255],[0,0,0,0],[255,255,255,255],[0,0,255,128]]);
 assert.deepEqual([px(s,12,2),px(s,12,7),px(s,22,5)],[[255,0,0,255],[255,0,0,255],[0,0,0,0]],'tint multiplies the image; an unknown sprite draws nothing');
 assert.deepEqual(rasterizeTextPro(layout,real,{width:32,height:12}).sprites,0,'without images nothing is drawn');
});
