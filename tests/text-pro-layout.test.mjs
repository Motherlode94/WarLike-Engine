// TextMesh Pro by WarLike — TMP.01: rich text, bidirectional text, layout and component model.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRichText,parseRichColor,parseRichLength,RICH_TEXT_LIMITS} from '../js/core/text-pro-rich-text.js';
import {bidiLevels,bidiVisualOrder,bidiMirror,bidiClass,firstStrongDirection} from '../js/core/text-pro-bidi.js';
import {layoutTextPro,preferredTextProSize,textProLayoutSettings} from '../js/core/text-pro-layout.js';
import {defaultTextMeshPro,normalizeTextMeshPro,textMeshProLayout,convertTextMeshToPro,textMeshProActive} from '../js/core/text-pro-component.js';
import {defaultTextMesh} from '../js/core/text-mesh.js';
import {fakeFonts} from './text-pro-fake-fonts.mjs';

const fonts=fakeFonts();
const lay=(source,settings={})=>layoutTextPro(source,{fontSize:10,...settings},fonts);
const row=r=>r.glyphs.map(g=>g.text+'@'+(+g.x.toFixed(2))).join(' ');
const near=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-6,(message||'')+' '+a+' ≠ '+b);

test('rich text: styles nest, close and survive malformed input',()=>{
 const r=parseRichText('A <b>bold <color=#f00>red</color></b> <size=150%>big</size> <i>it<u>al</u></i>');
 assert.equal(r.plain,'A bold red big ital');
 assert.deepEqual(r.spans.map(s=>[s.text,s.style.bold,s.style.color,s.style.italic,s.style.underline]),[['A ',false,null,false,false],['bold ',true,null,false,false],['red',true,'#ff0000',false,false],[' ',false,null,false,false],['big',false,null,false,false],[' ',false,null,false,false],['it',false,null,true,false],['al',false,null,true,true]]);
 assert.deepEqual(r.spans[4].style.size,{unit:'%',value:150});
 // Unknown tags, a lone « < » and bad values stay as written; a stray closing tag is consumed.
 assert.equal(parseRichText('3 < 4 <unknown>x <color=nope>y</color> </b>z').plain,'3 < 4 <unknown>x <color=nope>y z');
 assert.equal(parseRichText('<noparse><b>raw</b></noparse> <b>B</b>').plain,'<b>raw</b> B');
 assert.equal(parseRichText('a<br>b').plain,'a\nb');
 assert.equal(parseRichText('<b>x</b>',{richText:false}).plain,'<b>x</b>');
 const link=parseRichText('go <link="shop">here</link> now');assert.deepEqual(link.links,['shop']);assert.equal(link.spans.find(s=>s.text==='here').style.link,0);
 assert.equal(parseRichText('<color=#ff000080>x</color>y').spans[0].style.colorAlpha.toFixed(2),'0.50');assert.equal(parseRichText('<color=#ff000080>x</color>y').spans[1].style.colorAlpha,null);
 assert.deepEqual(parseRichColor('#0F0'),{rgb:'#00ff00',alpha:null});assert.equal(parseRichColor('red').rgb,'#ff0000');assert.equal(parseRichColor('#12'),null);
 assert.deepEqual(parseRichLength('1.5em'),{unit:'em',value:1.5});assert.deepEqual(parseRichLength('+4',{relative:true}),{unit:'delta',value:4});assert.equal(parseRichLength('abc'),null);
 const huge=parseRichText('x'.repeat(RICH_TEXT_LIMITS.source+50));assert.ok(huge.truncated);assert.equal(huge.plain.length,RICH_TEXT_LIMITS.source);
 assert.doesNotThrow(()=>parseRichText('<'.repeat(5000)+'b>'.repeat(5000)));assert.equal(parseRichText(null).plain,'');
});

test('bidirectional text: Hebrew, Arabic, numbers and brackets come out in visual order',()=>{
 const visual=(s,direction)=>{const u=[...s],{levels,base}=bidiLevels(u,direction);return bidiVisualOrder(levels,base,i=>u[i]===' ').map(i=>bidiMirror(u[i],levels[i])).join('')};
 assert.equal(visual('abc אבג def'),'abc גבא def');
 assert.equal(visual('אבג abc 123'),'abc 123 גבא');
 assert.equal(visual('car is (שלום) 12-34'),'car is (םולש) 12-34');
 assert.equal(visual('שלום (עולם)!'),'!(םלוע) םולש');
 assert.equal(visual('مرحبا 123 abc'),'abc 123 ابحرم');
 assert.equal(visual('abc','rtl'),'abc');assert.equal(visual('plain text'),'plain text');
 assert.equal(bidiLevels([...'abc'],'rtl').base,1);assert.equal(bidiLevels([...'שלום'],'ltr').base,0);
 assert.equal(firstStrongDirection('123 שלום'),'rtl');assert.equal(firstStrongDirection('… 12'),null);
 assert.equal(bidiClass(0x05D0),'R');assert.equal(bidiClass(0x0627),'AL');assert.equal(bidiClass(0x0661),'AN');assert.equal(bidiClass(0x41),'L');assert.equal(bidiClass(0x301),'NSM');
});

test('layout: advances, kerning, spacing and Unicode clusters',()=>{
 assert.equal(row(lay('Hello world')),'H@0 e@5 l@10 l@15 o@20 w@27.5 o@32.5 r@37.5 l@42.5 d@47.5');
 assert.equal(row(lay('AV A V')),'A@0 V@4 A@11.5 V@19');
 assert.equal(row(lay('AV',{kerning:false})),'A@0 V@5');
 assert.equal(row(lay('ab c',{characterSpacing:10,wordSpacing:20})),'a@0 b@6 c@17.5');
 assert.equal(row(lay('a<cspace=2>bc</cspace>d')),'a@0 b@5 c@12 d@19');
 // An accented letter written with a combining mark, an emoji sequence and a flag are one character each.
 const r=lay('é 👨‍👩‍👧 🇫🇷');assert.equal(r.info.characterCount,5);assert.deepEqual(r.glyphs.map(g=>g.text),['é','👨‍👩‍👧','🇫🇷']);
 assert.equal(row(lay('é à ü ç ñ œ ß')).split(' ').length,7);
 assert.equal(lay('日本語のテキスト').glyphs.length,8);
 const info=lay('one two  three\nfour').info;assert.equal(info.wordCount,4);assert.equal(info.lineCount,2);assert.equal(info.spaceCount,3);assert.equal(info.characterCount,18);
});

test('layout: wrapping, alignment, justification, indent and soft hyphens',()=>{
 const r=lay('aaa bbb ccc ddd',{width:40});
 assert.equal(row(r),'a@0 a@5 a@10 b@17.5 b@22.5 b@27.5 c@0 c@5 c@10 d@17.5 d@22.5 d@27.5');
 assert.deepEqual(r.lines.map(l=>[l.width,l.baseline]),[[32.5,8],[32.5,20]]);
 assert.equal(lay('aaa bbb',{width:40,alignment:'center'}).glyphs[0].x,3.75);assert.equal(lay('aaa bbb',{width:40,alignment:'right'}).glyphs[0].x,7.5);
 assert.equal(row(lay('aaa bbb ccc ddd',{width:40,alignment:'justified'})),'a@0 a@5 a@10 b@25 b@30 b@35 c@0 c@5 c@10 d@17.5 d@22.5 d@27.5');
 assert.equal(lay('aaa bbb ccc ddd',{width:40,alignment:'flush'}).glyphs.at(-1).x,35);
 assert.equal(lay('<align=right>aaa</align>',{width:40}).glyphs[0].x,25);
 // A word longer than the line is cut between characters; a no-break space and <nobr> keep words together.
 assert.equal(lay('aaaaaaaaaa',{width:22}).lines.length,3);
 assert.equal(lay('aa bb cc',{width:30}).lines.length,2);assert.equal(lay('<nobr>aa bb</nobr> cc',{width:30}).lines.length,2);
 assert.equal(lay('aaa bbb',{width:40,wrapping:false}).lines.length,1);assert.equal(lay('aaa bbb ccc ddd eee',{width:40,wrapping:false}).info.overflowing,true);
 // A soft hyphen shows only where the line breaks.
 assert.equal(row(lay('abc­def',{width:100})),'a@0 b@5 c@10 d@15 e@20 f@25');
 assert.equal(row(lay('abc­def',{width:22})),'a@0 b@5 c@10 -@15 d@0 e@5 f@10');
 assert.equal(lay('<indent=10>aa bb cc</indent>',{width:30}).glyphs[0].x,10);
 assert.equal(lay('日本語日本語',{width:35}).lines.length,2);
 assert.equal(lay('a\tb').glyphs[1].x,15);
});

test('layout: line metrics, spacing between lines and vertical alignment',()=>{
 near(lay('a\nb').lines[1].baseline,20);near(lay('a\nb',{lineSpacing:50}).lines[1].baseline,25);near(lay('a\nb',{paragraphSpacing:100}).lines[1].baseline,30);
 near(lay('aa bb',{width:12,paragraphSpacing:100}).lines[1].baseline,20,'a wrapped line is not a paragraph');
 near(lay('a<size=20>B</size>').lines[0].baseline,16);near(lay('a\n<line-height=30>b</line-height>').lines[1].height,30);near(lay('a<size=200%>B</size>').glyphs[1].size,20);near(lay('a<size=+5>B</size>').glyphs[1].size,15);
 near(lay('x<sup>2</sup>').glyphs[1].y,4.8);near(lay('x<sup>2</sup>').lines[0].baseline,8.4,'a superscript makes room above the line');near(lay('x<sup>2</sup>').glyphs[1].size,6);
 near(lay('a',{height:100,verticalAlignment:'middle'}).lines[0].y,44);near(lay('a',{height:100,verticalAlignment:'bottom'}).lines[0].y,88);near(lay('a',{height:100,verticalAlignment:'baseline'}).lines[0].baseline,50);near(lay('a',{height:100,verticalAlignment:'capline'}).lines[0].baseline,53.5);
 const m=lay('a',{width:100,height:50,margins:{left:5,top:7,right:5,bottom:0},alignment:'right'});near(m.glyphs[0].x,90);near(m.lines[0].y,7);
});

test('layout: right-to-left paragraphs, mixed text and shaped scripts',()=>{
 assert.equal(row(lay('abc אבג def')),'a@0 b@5 c@10 א@27.5 ב@22.5 ג@17.5 d@35 e@40 f@45');
 const he=lay('שלום עולם',{width:100,alignment:'right'});assert.equal(row(he),'ש@95 ל@90 ו@85 ם@80 ע@72.5 ו@67.5 ל@62.5 ם@57.5');assert.ok(he.info.rightToLeft);assert.ok(he.lines[0].rtl);
 // An Arabic word is one shaped piece: its letters are never drawn one by one. Digits keep their own order.
 const ar=lay('مرحبا بالعالم 123');assert.deepEqual(ar.glyphs.map(g=>[g.text,g.shaped]),[['مرحبا',true],['بالعالم',true],['1',false],['2',false],['3',false]]);assert.equal(row(ar),'مرحبا@55 بالعالم@17.5 1@0 2@5 3@10');
 // Brackets are mirrored: the opening bracket, first in reading order, sits on the right and is drawn « ) ».
 assert.equal(row(lay('(שלום)')),')@25 ש@20 ל@15 ו@10 ם@5 (@0');
 // Reading order drives progressive display, also right to left.
 assert.deepEqual(lay('שלום',{maxVisibleCharacters:2}).glyphs.filter(g=>g.visible).map(g=>g.text),['ש','ל']);
 assert.equal(lay('abc',{direction:'rtl',width:50}).lines[0].rtl,true);
 // Right-to-left lines wrap from the right: the first word of a wrapped paragraph ends at the right of the ink.
 const wrapped=lay('אבג דהו זחט',{width:40,alignment:'right'});assert.equal(wrapped.lines.length,2);assert.equal(wrapped.glyphs[0].x,35);
});

test('layout: overflow modes, pages and automatic size',()=>{
 const long='aaaa bbbb cccc dddd';
 assert.equal(lay(long,{width:30,height:25}).info.overflowing,true);assert.equal(lay(long,{width:30,height:25}).lines.length,4);
 const cut=lay(long,{width:30,height:25,overflow:'truncate'});assert.equal(cut.lines.length,2);assert.equal(cut.glyphs.length,8);assert.ok(cut.info.truncated);
 const dots=lay(long,{width:30,height:25,overflow:'ellipsis'});assert.equal(row(dots),'a@0 a@5 a@10 a@15 b@0 b@5 b@10 b@15 …@20');
 assert.equal(row(lay('aaaaaaaa',{width:22,wrapping:false,overflow:'ellipsis'})),'a@0 a@5 a@10 …@15');assert.equal(row(lay('aaaaaaaa',{width:22,wrapping:false,overflow:'truncate'})),'a@0 a@5 a@10 a@15');
 const mask=lay(long,{width:30,height:25,overflow:'masking'});assert.deepEqual(mask.clip,{x:0,y:0,width:30,height:25});assert.equal(mask.glyphs.length,16);
 const p1=lay(long,{width:30,height:25,overflow:'page'}),p2=lay(long,{width:30,height:25,overflow:'page',pageToDisplay:2});
 assert.equal(p1.info.pageCount,2);assert.equal(row(p1),'a@0 a@5 a@10 a@15 b@0 b@5 b@10 b@15');assert.equal(row(p2),'c@0 c@5 c@10 c@15 d@0 d@5 d@10 d@15');near(p2.lines[0].y,0);
 const auto=lay('aaaa bbbb cccc',{width:50,height:14,autoSize:{enabled:true,min:2,max:40}});assert.ok(auto.fontSize>7.6&&auto.fontSize<=50/6.5);assert.equal(auto.info.overflowing,false);
 assert.equal(lay('aa',{width:500,height:500,autoSize:{enabled:true,min:2,max:40}}).fontSize,40);assert.equal(lay('a'.repeat(400),{width:20,height:20,autoSize:{enabled:true,min:8,max:40}}).fontSize,8);
 const relative=lay('a<size=200%>b</size>',{width:15,height:100,wrapping:false,autoSize:{enabled:true,min:1,max:40}}).fontSize;assert.ok(relative>9.95&&relative<=10,'relative sizes scale with the automatic size: '+relative);
});

test('layout: progressive display, decorations, links and text information',()=>{
 const typed=lay('one two three',{maxVisibleCharacters:5});assert.equal(typed.glyphs.map(g=>g.text+(g.visible?'':'*')).join(''),'onetw*o*t*h*r*e*e*');assert.equal(typed.info.visibleCharacterCount,4);assert.equal(typed.info.characterCount,13);
 assert.equal(row(typed),row(lay('one two three')),'hidden characters keep their place');
 assert.equal(lay('one two three',{maxVisibleWords:2}).glyphs.filter(g=>g.visible).length,6);assert.equal(lay('a\nb\nc',{maxVisibleLines:2}).glyphs.filter(g=>g.visible).length,2);assert.equal(lay('abc',{maxVisibleCharacters:0}).glyphs.filter(g=>g.visible).length,0);
 const d=lay('a <u>bc d</u> <s>e</s> <mark=#ff0>f</mark>').decorations;
 assert.deepEqual(d.map(x=>[x.type,x.x,x.width]),[['mark',35,5],['strike',27.5,5],['underline',7.5,17.5]]);near(d[2].y,9);near(d[2].height,.5);
 assert.equal(lay('<u>ab</u>',{maxVisibleCharacters:1}).decorations[0].width,5,'decorations follow the visible characters');
 const linked=lay('go <link="shop">to the shop</link> now',{width:60});assert.equal(linked.links[0].id,'shop');assert.equal(linked.links[0].rects.length,2);assert.equal(linked.glyphs.find(g=>g.text==='t').link,0);
 const colours=lay('<color=#ff0000>r</color><alpha=#80>h</alpha>',{color:'#00ff00',alpha:.5}).glyphs;assert.deepEqual(colours.map(g=>[g.color,+g.alpha.toFixed(3)]),[['#ff0000',.5],['#00ff00',.251]]);
 assert.equal(lay('<uppercase>straße</uppercase>').glyphs.map(g=>g.text).join(''),'STRASSE');const caps=lay('<smallcaps>Ab</smallcaps>').glyphs;assert.deepEqual(caps.map(g=>[g.text,g.size]),[['A',10],['B',8]]);
 assert.deepEqual(preferredTextProSize('aaa bbb ccc',{fontSize:10},fonts),{width:50,height:12});assert.deepEqual(preferredTextProSize('aaa bbb ccc',{fontSize:10},fonts,{width:20}),{width:15,height:36});
 const empty=lay('');assert.deepEqual([empty.glyphs.length,empty.lines.length,empty.info.characterCount,empty.bounds.width,empty.bounds.height],[0,0,0,0,0]);assert.deepEqual(preferredTextProSize('',{fontSize:10},fonts),{width:0,height:0});
});

test('layout: fonts — bold and italic faces, synthetic styles and fallback per character',()=>{
 const r=lay('a<b>b</b><i>c</i>');assert.deepEqual(r.glyphs.map(g=>g.face),['default','default-bold','default-italic']);near(r.glyphs[2].x,10.5);
 assert.equal(lay('<i>a</i>',{font:'noitalic'}).glyphs[0].italic,true,'a face without italics asks the renderer to slant');assert.equal(lay('<i>a</i>').glyphs[0].italic,false);
 const fb=layoutTextPro('aZb',{fontSize:10},fakeFonts({missing:'Z'}));assert.deepEqual(fb.glyphs.map(g=>g.face),['default','fallback','default']);
 assert.equal(lay('<font="Title">T</font>t').glyphs[0].face,'Title');
});

test('layout and component: bad input never throws and settings are clamped',()=>{
 for(const bad of [undefined,null,42,{},'<b><i><u>'.repeat(300),'\n'.repeat(3000),'‮‭‏‎'])assert.doesNotThrow(()=>layoutTextPro(/** @type {any} */(bad),{fontSize:NaN,width:-5,margins:null,autoSize:{enabled:true,min:90,max:1}},fonts));
 const s=textProLayoutSettings({fontSize:-3,width:'x',alignment:'diag',overflow:7,characterSpacing:1e9,maxVisibleCharacters:-2});
 assert.deepEqual([s.fontSize,s.width,s.alignment,s.overflow,s.characterSpacing,s.maxVisibleCharacters],[.01,Infinity,'left','overflow',1000,0]);
 const d=defaultTextMeshPro();assert.deepEqual(normalizeTextMeshPro(d),d);assert.deepEqual(normalizeTextMeshPro(normalizeTextMeshPro({fontSize:'x',material:{outline:{enabled:true,width:9}}})),normalizeTextMeshPro({fontSize:'x',material:{outline:{enabled:true,width:9}}}));
 assert.equal(normalizeTextMeshPro({material:{outline:{width:9}}}).material.outline.width,1);const input={text:'t',material:{face:{color:'#123456'}}},copy=structuredClone(input);normalizeTextMeshPro(input);assert.deepEqual(input,copy);
 assert.equal(textMeshProLayout({width:0,height:0}).width,null);assert.equal(textMeshProLayout({width:120}).width,120);
 assert.equal(textMeshProActive({textMeshPro:d}),true);assert.equal(textMeshProActive({textMeshPro:{...d,enabled:false}}),false);assert.equal(textMeshProActive({textMesh:defaultTextMesh()}),false);
});

test('conversion from Text Mesh is explicit, pure and keeps the look',()=>{
 const old={...defaultTextMesh(),text:'Ligne 1\\nLigne <b>2</b>',characterSize:48,color:'#ffcc00',anchor:'upperRight',alignment:'right',fontStyle:'boldItalic',lineSpacing:1.5,opacity:.5},copy=structuredClone(old);
 const pro=convertTextMeshToPro(old);assert.deepEqual(old,copy,'the Text Mesh is untouched');
 assert.deepEqual([pro.text,pro.richText,pro.fontSize,pro.color,pro.alpha,pro.alignment,pro.verticalAlignment,pro.fontStyle.bold,pro.fontStyle.italic,pro.lineSpacing,pro.wrapping],['Ligne 1\nLigne <b>2</b>',false,48,'#ffcc00',.5,'right','top',true,true,50,false]);
 assert.equal(lay(pro.text,textMeshProLayout(pro)).glyphs.map(g=>g.text).join(''),'Ligne1Ligne<b>2</b>','Text Mesh never had rich text: its tags stay visible');
 assert.deepEqual(normalizeTextMeshPro(convertTextMeshToPro(undefined)).text,'');
});
