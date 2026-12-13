// TextMesh Pro by WarLike — TMP.02: distance fields, atlas, font files, Font Assets and the reference rasteriser.
// No browser: the canvas is tests/text-pro-fake-canvas.mjs. Real fonts are certified by scripts/test-tmp02-font-asset-browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {coverageToSdf,sdfDistance,sampleSdf} from '../js/core/text-pro-sdf.js';
import {createTextProAtlas} from '../js/core/text-pro-atlas.js';
import {inspectFontFile,fontFileFormat,coverageHas} from '../js/core/text-pro-font-file.js';
import {createTextProFontAsset,createTextProFonts} from '../js/core/text-pro-font-asset.js';
import {rasterizeTextPro,shadeTextProSample,sdfCoverage} from '../js/core/text-pro-raster.js';
import {layoutTextPro} from '../js/core/text-pro-layout.js';
import {normalizeTextProMaterial} from '../js/core/text-pro-component.js';
import {fakeCanvasFactory} from './text-pro-fake-canvas.mjs';

// ---- distance fields -------------------------------------------------------------------------------------------
const shape=(size,inside)=>{const a=new Uint8Array(size*size);for(let y=0;y<size;y++)for(let x=0;x<size;x++){let c=0;for(let sy=0;sy<8;sy++)for(let sx=0;sx<8;sx++)if(inside(x+(sx+.5)/8,y+(sy+.5)/8))c++;a[y*size+x]=Math.round(c/64*255)}return a};
const errors=(field,size,truth,band)=>{let worst=0,sum=0,n=0;for(let y=3;y<size-3;y++)for(let x=3;x<size-3;x++){const t=truth(x+.5,y+.5);if(Math.abs(t)<band){const e=Math.abs(sdfDistance(field[y*size+x],8)-t);worst=Math.max(worst,e);sum+=e;n++}}return {worst,mean:sum/n}};
test('distance field: sub-pixel accurate on curves, diagonals and corners',()=>{
 const S=64,disc=errors(coverageToSdf(shape(S,(x,y)=>(x-32)**2+(y-32)**2<=18*18),S,S,8),S,(x,y)=>18-Math.hypot(x-32,y-32),7);
 assert.ok(disc.mean<.06&&disc.worst<.3,'disc '+JSON.stringify(disc));
 const diagonal=errors(coverageToSdf(shape(S,(x,y)=>x+y<=64),S,S,8),S,(x,y)=>(64-x-y)/Math.SQRT2,6);assert.ok(diagonal.mean<.2&&diagonal.worst<.35,'diagonal '+JSON.stringify(diagonal));
 const box=(x,y)=>{const dx=Math.abs(x-32)-12,dy=Math.abs(y-32)-9;return -(Math.hypot(Math.max(dx,0),Math.max(dy,0))+Math.min(Math.max(dx,dy),0))};
 const b=errors(coverageToSdf(shape(S,(x,y)=>Math.abs(x-32)<=12&&Math.abs(y-32)<=9),S,S,8),S,box,7);assert.ok(b.mean<.08&&b.worst<.35,'box '+JSON.stringify(b));
 const field=coverageToSdf(shape(S,(x,y)=>x<=32),S,S,8);assert.equal(field[32*S+2],255);assert.equal(field[32*S+61],0);assert.ok(Math.abs(field[32*S+31]-135)<=2&&Math.abs(field[32*S+32]-120)<=2,'the edge sits between the two pixels');
 assert.ok(Math.abs(sampleSdf(field,S,0,0,S,S,32,32)-.5)<.01,'bilinear sample on the edge');
 assert.deepEqual([...coverageToSdf(new Uint8Array(16),4,4,4)],Array(16).fill(0));assert.deepEqual([...coverageToSdf(new Uint8Array(16).fill(255),4,4,4)],Array(16).fill(255));
 assert.throws(()=>coverageToSdf(new Uint8Array(4),4,4,4));assert.throws(()=>coverageToSdf(new Uint8Array(16),4,4,0));
});

// ---- atlas -----------------------------------------------------------------------------------------------------
test('atlas: packs without overlap, grows by pages, counts memory and frees unused glyphs',()=>{
 const atlas=createTextProAtlas({pageSize:64,maxPages:2});atlas.beginFrame();
 const regions=[];for(let i=0;i<40;i++){const r=atlas.add('g'+i,10,12,new Uint8Array(120).fill(i+1));assert.ok(r,'glyph '+i);regions.push({...r})}
 for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){const a=regions[i],b=regions[j];assert.ok(a.page!==b.page||a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,'overlap '+i+' '+j)}
 for(let i=0;i<40;i++)assert.deepEqual([...new Set(atlas.read('g'+i))],[i+1]);
 assert.deepEqual([atlas.stats().pages,atlas.stats().bytes,atlas.stats().glyphs,atlas.stats().usedPixels],[2,8192,40,4800]);
 assert.equal(atlas.add('g3',10,12,new Uint8Array(120)).x,regions[3].x,'adding a known key returns its region');
 assert.equal(atlas.add('too-big',80,10,new Uint8Array(800)),null);
 let full=0;while(atlas.add('fill'+full,10,12,new Uint8Array(120))&&full<200)full++;assert.equal(atlas.add('one-more',10,12,new Uint8Array(120)),null,'both pages are full');
 const revision=atlas.revision;atlas.beginFrame();atlas.beginFrame();for(let i=0;i<5;i++)atlas.get('g'+i);
 const dropped=atlas.trim({olderThan:0});assert.equal(dropped,35+full);assert.ok(atlas.revision>revision);
 assert.deepEqual([atlas.stats().pages,atlas.stats().glyphs,atlas.stats().evictions],[1,5,35+full]);
 for(let i=0;i<5;i++)assert.deepEqual([...new Set(atlas.read('g'+i))],[i+1],'kept glyphs keep their pixels after repacking');
 assert.equal(atlas.get('g9'),undefined);assert.ok(atlas.add('one-more',10,12,new Uint8Array(120)));
 assert.equal(atlas.trim({olderThan:5}),0);assert.equal(atlas.page(0).size,64);assert.equal(atlas.page(7),null);
 assert.throws(()=>atlas.add('bad',0,4,new Uint8Array(4)));atlas.clear();assert.equal(atlas.stats().bytes,0);
});

// ---- font files ------------------------------------------------------------------------------------------------
const u16=n=>[n>>8&255,n&255],u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255],i16=n=>u16(n<0?n+65536:n),pad=(a,n)=>[...a,...Array(n-a.length).fill(0)];
function fontTables({format12=false}={}){
 const head=pad([...u32(0x00010000),...u32(0),...u32(0),...u32(0x5F0F3CF5),...u16(0),...u16(1000)],54);
 const hhea=pad([...u32(0x00010000),...i16(800),...i16(-200),...i16(90)],36);
 const os2=pad([...u16(4),...i16(500),...u16(700)],96);os2.splice(26,4,...i16(50),...i16(260));os2.splice(62,2,...u16(1));os2.splice(68,6,...i16(750),...i16(-250),...i16(100));os2.splice(86,4,...i16(480),...i16(700));
 const post=pad([...u32(0x00030000),...u32(0),...i16(-120),...i16(60)],32),maxp=pad([...u32(0x00005000),...u16(321)],6);
 const names=[[1,'Test Sans'],[2,'Bold Italic'],[4,'Test Sans Bold Italic']],strings=names.map(([,s])=>[...s].flatMap(ch=>u16(ch.charCodeAt(0))));let offset=0;
 const name=[...u16(0),...u16(names.length),...u16(6+names.length*12),...names.flatMap(([id],i)=>{const r=[...u16(3),...u16(1),...u16(0x409),...u16(id),...u16(strings[i].length),...u16(offset)];offset+=strings[i].length;return r}),...strings.flat()];
 // Segments: A–Z (delta), a–c through a glyph array where « b » maps to glyph 0 (absent), then the terminator.
 const segs=[[0x41,0x5A,-0x40,0],[0x61,0x63,0,4],[0xFFFF,0xFFFF,1,0]],count=segs.length;
 const sub4=[...u16(4),...u16(0),...u16(0),...u16(count*2),...u16(0),...u16(0),...u16(0),...segs.flatMap(s=>u16(s[1])),...u16(0),...segs.flatMap(s=>u16(s[0])),...segs.flatMap(s=>i16(s[2])),...segs.flatMap(s=>u16(s[3])),...u16(30),...u16(0),...u16(32)];
 sub4.splice(2,2,...u16(sub4.length));
 const sub12=[...u16(12),...u16(0),...u32(16+2*12),...u32(0),...u32(2),...u32(0x41),...u32(0x5A),...u32(1),...u32(0x1F600),...u32(0x1F64F),...u32(100)];
 const cmap=format12?[...u16(0),...u16(2),...u16(3),...u16(1),...u32(20),...u16(3),...u16(10),...u32(20+sub4.length),...sub4,...sub12]:[...u16(0),...u16(1),...u16(3),...u16(1),...u32(12),...sub4];
 return {head,hhea,'OS/2':os2,name,cmap,maxp,post};
}
function sfnt(tables,flavor=0x00010000){
 const names=Object.keys(tables);let offset=12+names.length*16;const dir=[],body=[];
 for(const n of names){const data=tables[n],padded=pad(data,Math.ceil(data.length/4)*4);dir.push(...[...n.padEnd(4)].map(c=>c.charCodeAt(0)),...u32(0),...u32(offset),...u32(data.length));body.push(...padded);offset+=padded.length}
 return Uint8Array.from([...u32(flavor),...u16(names.length),...u16(0),...u16(0),...u16(0),...dir,...body]);
}
function woff(tables){
 const names=Object.keys(tables);let offset=44+names.length*20;const dir=[],body=[];
 for(const n of names){const data=Uint8Array.from(tables[n]),packed=deflateSync(data),use=packed.length<data.length?packed:data,padded=pad([...use],Math.ceil(use.length/4)*4);
  dir.push(...[...n.padEnd(4)].map(c=>c.charCodeAt(0)),...u32(offset),...u32(use.length),...u32(data.length),...u32(0));body.push(...padded);offset+=padded.length}
 return Uint8Array.from([...u32(0x774F4646),...u32(0x00010000),...u32(offset),...u16(names.length),...Array(30).fill(0),...dir,...body]);
}
test('font file: TTF and OTF give names, metrics and the exact list of characters',async()=>{
 const r=await inspectFontFile(sfnt(fontTables()));
 assert.deepEqual([r.valid,r.format,r.flavor,r.family,r.style,r.fullName,r.unitsPerEm,r.glyphCount,r.weight,r.italic],[true,'ttf','ttf','Test Sans','Bold Italic','Test Sans Bold Italic',1000,321,700,true]);
 assert.deepEqual(r.metrics,{ascent:.8,descent:.2,lineGap:.09,capHeight:.7,xHeight:.48,underlineOffset:-.12,underlineThickness:.06,strikeOffset:.26});
 assert.deepEqual(r.coverage,[[0x41,0x5A],[0x61,0x61],[0x63,0x63]]);assert.equal(r.characterCount,28);
 assert.deepEqual([coverageHas(r.coverage,0x41),coverageHas(r.coverage,0x62),coverageHas(r.coverage,0x63),coverageHas(r.coverage,0xE9),coverageHas(null,0x41)],[true,false,true,false,null]);
 const otf=await inspectFontFile(sfnt(fontTables({format12:true}),0x4F54544F));assert.deepEqual([otf.valid,otf.format,otf.flavor],[true,'otf','otf']);assert.deepEqual(otf.coverage,[[0x41,0x5A],[0x1F600,0x1F64F]],'the full Unicode table wins over the 16-bit one');
 const buffer=sfnt(fontTables()).buffer;assert.equal((await inspectFontFile(buffer)).valid,true,'an ArrayBuffer is accepted');
});
test('font file: WOFF is decompressed, WOFF2 is accepted without its tables, anything else is refused with a reason',async()=>{
 const w=await inspectFontFile(woff(fontTables()));assert.deepEqual([w.valid,w.format,w.family,w.characterCount],[true,'woff','Test Sans',28]);assert.deepEqual(w.metrics.ascent,.8);
 const w2=Uint8Array.from([...u32(0x774F4632),...u32(0x00010000),...u32(60),...u16(5),...u16(0),...u32(4000),...u32(12),...Array(36).fill(0)]),r2=await inspectFontFile(w2);
 assert.deepEqual([r2.valid,r2.format,r2.flavor,r2.coverage,r2.metrics],[true,'woff2','ttf',null,null]);
 assert.equal((await inspectFontFile(Uint8Array.from([...u32(0x774F4632),...u32(0),...u32(999),...Array(36).fill(0)]))).valid,false,'a WOFF2 whose length does not match is refused');
 assert.equal(fontFileFormat(sfnt(fontTables())),'ttf');assert.equal(fontFileFormat(Uint8Array.from([...u32(0x74746366),...Array(8).fill(0)])),'ttc');assert.equal(fontFileFormat(new Uint8Array(3)),null);
 for(const bad of [null,new Uint8Array(0),new TextEncoder().encode('<html>not a font</html>'),sfnt(fontTables()).subarray(0,90),sfnt({head:fontTables().head}),sfnt({...fontTables(),cmap:[0,0,0,0]})]){const r=await inspectFontFile(/** @type {any} */(bad));assert.equal(r.valid,false);assert.ok(r.reason.length>5)}
 const zeroEm=fontTables();zeroEm.head.splice(18,2,0,0);assert.match((await inspectFontFile(sfnt(zeroEm))).reason,/em/);
});

// ---- Font Asset ------------------------------------------------------------------------------------------------
const registry=(options={})=>{const log=[],atlas=createTextProAtlas({pageSize:512,maxPages:4,...options.atlas}),fonts=createTextProFonts({atlas,createCanvas:fakeCanvasFactory({log}),samplingSize:32,spread:4});return {log,atlas,fonts}};
test('Font Asset: measures with the canvas, draws each piece once and stores its distance field',()=>{
 const {log,atlas,fonts}=registry();fonts.add('default',{regular:{family:'WorldTest'}});fonts.beginFrame();
 const face=fonts.face({font:'default',text:'A'}),asset=face.asset;
 assert.equal(face.key,'default');assert.deepEqual([asset.advance('A'),asset.advance(' '),asset.advance('AV')],[.5,.25,.9]);assert.ok(Math.abs(asset.kerning('A','V')+.1)<1e-9);assert.equal(asset.kerning('V','A'),0);
 assert.deepEqual([asset.metrics.ascent,asset.metrics.descent,asset.metrics.capHeight,asset.metrics.lineGap],[.8,.2,.7,0]);
 const g=asset.glyph('A');assert.deepEqual([g.width,g.height,g.scale,g.spread],[26,33,32,4]);assert.ok(Math.abs(g.left+5/32)<1e-9&&Math.abs(g.top-28/32)<1e-9,'the image starts a margin before the pen and above the ink');
 const page=atlas.page(g.page),at=(x,y)=>page.data[(g.y+y)*page.size+g.x+x];
 assert.equal(at(13,16),255,'deep inside the ink');assert.equal(at(0,0),0,'far outside');assert.ok(at(13,3)<128&&at(13,7)>128,'the outline crosses the top margin');
 const draws=log.length;assert.deepEqual(asset.glyph('A'),g);assert.equal(log.length,draws,'the second request reuses the atlas');
 assert.equal(asset.glyph(' '),null);assert.equal(asset.glyph('g').height,40,'a descender makes a taller image');
 assert.deepEqual([asset.stats().glyphs,asset.stats().generated,atlas.stats().glyphs],[2,2,2]);
 // After the atlas dropped a glyph, asking for it again regenerates it.
 atlas.beginFrame();atlas.beginFrame();asset.glyph('g');assert.equal(atlas.trim({olderThan:0}),1);const again=asset.glyph('A');assert.ok(again&&atlas.has('default\u0000A'));assert.equal(asset.stats().generated,3);
 assert.throws(()=>createTextProFontAsset({id:'',family:'x',atlas,createCanvas:()=>({})}));
});
test('Font Asset: coverage from the file, or measured; fallback fonts; real and synthetic faces',async()=>{
 const {fonts}=registry();const file=await inspectFontFile(sfnt(fontTables()));
 fonts.add('default',{regular:{family:'LatinTest'},bold:{family:'LatinTest'}}).add('exact',{regular:{family:'WorldTest',file}}).add('world',{regular:{family:'WorldTest'}}).setFallbacks(['missing-name','world']);fonts.beginFrame();
 assert.deepEqual(fonts.names(),['default','exact','world']);
 const latin=fonts.face({font:'default',text:'A'}).asset;assert.deepEqual([latin.has('A'),latin.has('é'),latin.has('ש')],[true,false,false],'measured: outside ASCII the width follows the generic family');
 assert.deepEqual([latin.has('日'),fonts.face({font:'world',text:'A'}).asset.has('日')],[false,true],'same width in every generic family: the ink tells who drew it');
 const exact=fonts.face({font:'exact',text:'A'}).asset;assert.deepEqual([exact.has('A'),exact.has('b'),exact.has('é'),exact.has('A‍')],[true,false,false,true],'from the character list of the file');
 assert.equal(exact.metrics.ascent,.8);assert.equal(exact.metrics.underlineOffset,-.12);
 assert.deepEqual([fonts.face({font:'default',text:'A'}).key,fonts.face({font:'default',text:'é'}).key,fonts.face({font:'exact',text:'b'}).key,fonts.face({font:'nowhere',text:'A'}).key],['default','world','world','default']);
 assert.deepEqual([fonts.face({font:'default',bold:true,text:'A'}).key,fonts.face({font:'default',italic:true,text:'A'}).key,fonts.face({font:'default',bold:true,italic:true,text:'A'}).key,fonts.face({font:'world',bold:true,text:'A'}).key],['default/bold','default|italic','default/bold|italic','world|bold']);
 const synthetic=fonts.face({font:'world',bold:true,text:'A'});assert.deepEqual([synthetic.syntheticBold,synthetic.syntheticItalic],[true,false]);assert.ok(Math.abs(synthetic.advance('AB')-1.04)<1e-9);
 assert.equal(fonts.faceByKey('world|bold'),synthetic);assert.equal(fonts.faceByKey('nope'),null);
 const laid=layoutTextPro('AV é <b>B</b>',{fontSize:20},fonts);assert.equal(laid.glyphs.map(g=>g.text+'@'+g.x.toFixed(1)+':'+g.face).join(' '),'A@0.0:default V@8.0:default é@23.0:world B@38.0:default/bold');
 assert.throws(()=>createTextProFonts({atlas:createTextProAtlas(),createCanvas:fakeCanvasFactory()}).face({font:'x'}));assert.throws(()=>fonts.add('x',{}));
});
test('Font Asset: a piece wider than a page is drawn smaller, and a full atlas reports the failure',()=>{
 const {fonts,atlas}=registry({atlas:{pageSize:128,maxPages:1}});fonts.add('default',{regular:{family:'WorldTest'}});fonts.beginFrame();
 const asset=fonts.face({font:'default',text:'A'}).asset,wide=asset.glyph('AAAAAAAAAAAAAAAA');assert.ok(wide.width<=126&&wide.scale<32,'scaled down to fit: '+wide.width+' at '+wide.scale);
 let made=0;for(const ch of 'BCDEFGHIJKLMNOPQRSTUVWXYZ')if(asset.glyph(ch))made++;
 assert.ok(made>0&&made<25);assert.ok(asset.stats().failed>0);assert.equal(atlas.stats().pages,1);
});

// ---- reference rasteriser ----------------------------------------------------------------------------------------
test('look: face, outline, underlay and glow follow the distance',()=>{
 assert.deepEqual([sdfCoverage(0,.1),sdfCoverage(.1,.1),sdfCoverage(-.1,.1),sdfCoverage(5,.1)],[.5,1,0,1]);
 const white=[255,255,255],range=.125,pixel=.001,shade=(d,material,du=null)=>shadeTextProSample(d,du,normalizeTextProMaterial(material),white,1,pixel,range);
 assert.equal(shade(.05,{}).face[3],1);assert.equal(shade(-.05,{}).face[3],0);assert.ok(Math.abs(shade(0,{}).face[3]-.5)<1e-9);assert.equal(shade(.05,{}).under,null);
 assert.deepEqual(shadeTextProSample(.05,null,normalizeTextProMaterial({face:{color:'#ff8000',alpha:.5}}),[255,128,0],.5,pixel,range).face.map(v=>+v.toFixed(2)),[255,64.25,0,.25],'vertex colour multiplies the face colour');
 // Outline of thickness 0.4: 0.05 em wide, centred on the edge.
 const outline={outline:{enabled:true,width:.4,color:'#ff0000'}};
 assert.deepEqual(shade(.01,outline).face,[255,0,0,1],'just inside: outline colour');assert.deepEqual(shade(-.02,outline).face,[255,0,0,1],'just outside: still outline');
 assert.deepEqual(shade(.04,outline).face,[255,255,255,1],'deeper: face');assert.equal(shade(-.04,outline).face[3],0,'beyond the outline: nothing');
 assert.equal(shade(.01,{face:{dilate:-.5}}).face[3],0,'a negative dilate thins the letter');assert.equal(shade(-.01,{face:{dilate:.5}}).face[3],1);
 assert.ok(shade(-.02,{face:{softness:1}}).face[3]>.2,'softness spreads the edge');assert.equal(shadeTextProSample(-.01,null,normalizeTextProMaterial({}),white,1,pixel,range,true).face[3],1,'synthetic bold thickens');
 const glow={glow:{enabled:true,color:'#00ff00',alpha:1,outer:1,power:1}};
 assert.deepEqual(shade(-.0625,glow).under,[0,255,0,.5]);assert.equal(shade(-.2,glow).under,null);assert.deepEqual(shade(.05,glow).under,[0,255,0,1]);
 const shadow={underlay:{enabled:true,color:'#0000ff',alpha:.5,softness:0}};assert.deepEqual(shade(-.1,shadow,.05).under,[0,0,255,.5]);assert.equal(shade(-.1,shadow,-.05).under,null);
});
test('rasteriser: draws the laid-out text from the atlas, at any scale, with clipping and decorations',()=>{
 const {fonts}=registry();fonts.add('default',{regular:{family:'WorldTest'}});fonts.beginFrame();
 const layout=layoutTextPro('AB',{fontSize:20,margins:{left:4,top:4}},fonts);
 const ink=image=>{let n=0,box=[1e9,1e9,-1,-1];for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++)if(image.data[(y*image.width+x)*4+3]>127){n++;box=[Math.min(box[0],x),Math.min(box[1],y),Math.max(box[2],x),Math.max(box[3],y)]}return {n,box}};
 const one=rasterizeTextPro(layout,fonts,{width:40,height:32}),a=ink(one);assert.deepEqual([one.glyphs,one.missing],[2,0]);
 // The fake glyph is a box 0.4 em wide and 0.7 em tall: « A » spans x 5–13, « B » 15–23, y 6–20 at 20 px.
 assert.deepEqual(a.box,[5,6,22,19]);assert.ok(Math.abs(a.n-2*8*14)<=12,'ink area '+a.n);
 const four=rasterizeTextPro(layout,fonts,{scale:4,width:160,height:128}),b=ink(four);assert.deepEqual(b.box,[21,25,90,79]);assert.ok(Math.abs(b.n-16*a.n)<1.6*a.n,'area scales with the square of the scale (corners are slightly rounded): '+b.n);
 let soft=0;for(let x=0;x<160;x++){const v=four.data[(50*160+x)*4+3];if(v>25&&v<230)soft++}assert.ok(soft<=8,'edges stay about one pixel wide when enlarged: '+soft);
 assert.equal(ink(rasterizeTextPro(layoutTextPro('AB',{fontSize:20,margins:{left:4,top:4},maxVisibleCharacters:1},fonts),fonts,{width:40,height:32})).box[2],12,'hidden characters are not drawn');
 const outlined=rasterizeTextPro(layout,fonts,{width:40,height:32,material:{outline:{enabled:true,width:1,color:'#ff0000'}}});assert.ok(ink(outlined).n>a.n,'the outline adds ink outside');assert.deepEqual([...outlined.data.slice((12*40+5)*4,(12*40+5)*4+3)],[255,0,0]);
 const under=rasterizeTextPro(layoutTextPro('<u>AB</u>',{fontSize:20,margins:{left:4,top:4}},fonts),fonts,{width:40,height:32}),uy=Math.round(4+16+2);assert.ok(under.data[(uy*40+10)*4+3]>200,'underline below the baseline');
 const marked=rasterizeTextPro(layoutTextPro('<mark=#ff000080>A</mark>',{fontSize:20},fonts),fonts,{width:30,height:30});assert.deepEqual([...marked.data.slice((18*30+5)*4,(18*30+5)*4+4)],[255,0,0,128],'the highlight fills the line behind the letter');assert.equal(marked.data[(8*30+5)*4+1],255,'and the letter is drawn over it');
 const clipped=rasterizeTextPro(layoutTextPro('AB',{fontSize:20,width:12,height:30,wrapping:false,overflow:'masking'},fonts),fonts,{width:40,height:32});assert.ok(ink(clipped).box[2]<12);
 const filled=rasterizeTextPro(layout,fonts,{width:40,height:32,background:'#102030'});assert.deepEqual([...filled.data.slice(0,4)],[16,32,48,255]);
 const tinted=rasterizeTextPro(layoutTextPro('<color=#ff0000>A</color>',{fontSize:20,margins:{left:4,top:4}},fonts),fonts,{width:40,height:32});assert.deepEqual([...tinted.data.slice((12*40+9)*4,(12*40+9)*4+4)],[255,0,0,255]);
});
