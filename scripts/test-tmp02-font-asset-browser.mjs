// TMP.02 — real-browser certification of the Text Pro Font Assets (dynamic SDF atlas, import, fallback, shaping).
//   node scripts/test-tmp02-font-asset-browser.mjs
// Needs Playwright's Chromium and font files on the machine. Paths can be given with TEXT_PRO_FONT_OTF,
// TEXT_PRO_FONT_OTF_BOLD, TEXT_PRO_FONT_TTF and TEXT_PRO_FONT_CJK; otherwise fontconfig is asked. A WOFF and a WOFF2
// copy of the TTF are built with Python fontTools when it is installed (the WOFF2 one also needs brotli); a format
// that cannot be built is reported as not run, never as passed.
// Writes screenshots and report.json under .validation-tools/tmp02/. Nothing of the engine is loaded except the
// text-pro modules, through tests/fixtures/text-pro-harness.html.
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {serve,launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/tmp02');
await mkdir(out,{recursive:true});
const report={result:'FAIL',checks:[],notRun:[],errors:[],fonts:{},numbers:{}};
const check=message=>{report.checks.push(message);console.log('✓ '+message)};
const skip=message=>{report.notRun.push(message);console.log('– non exécuté : '+message)};
const fc=pattern=>{try{return execFileSync('fc-match',['-f','%{file}',pattern],{encoding:'utf8'}).trim()}catch{return ''}};
const pick=(env,pattern,extension)=>{const given=process.env[env];if(given&&existsSync(given))return given;const found=fc(pattern);return found&&existsSync(found)&&(!extension||found.toLowerCase().endsWith(extension))?found:''};
const files={otf:pick('TEXT_PRO_FONT_OTF','Inter:style=Regular','.otf'),otfBold:pick('TEXT_PRO_FONT_OTF_BOLD','Inter:style=Bold','.otf'),ttf:pick('TEXT_PRO_FONT_TTF','DejaVu Sans:style=Book','.ttf'),cjk:pick('TEXT_PRO_FONT_CJK',':lang=ja','')};
if(!files.otf||!files.ttf){console.error('Polices de test introuvables (OTF latine et TTF avec hébreu et arabe).');report.failure='fonts not found';await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));process.exit(1)}
const temp=await mkdtemp(path.join(tmpdir(),'tmp02-'));
const convert=flavor=>{const target=path.join(temp,'font.'+flavor);try{execFileSync('python3',['-c','import sys\nfrom fontTools.ttLib import TTFont\nf=TTFont(sys.argv[1]);f.flavor=sys.argv[3];f.save(sys.argv[2])',files.ttf,target,flavor],{stdio:'pipe'});return target}catch{return ''}};
files.woff=convert('woff');files.woff2=convert('woff2');
report.fonts=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,v?path.basename(v):null]));
const b64=async f=>f?(await readFile(f)).toString('base64'):null;
const payload={otf:await b64(files.otf),otfBold:await b64(files.otfBold),ttf:await b64(files.ttf),woff:await b64(files.woff),woff2:await b64(files.woff2),cjk:files.cjk&&(await readFile(files.cjk)).length<20e6?await b64(files.cjk):null};
let server,browser;
try{
 server=await serve(root);browser=await launch();
 const context=await browser.newContext({viewport:{width:1500,height:1000},deviceScaleFactor:1}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push('console: '+m.text())});
 page.on('response',r=>{if(r.status()>=400)report.errors.push('HTTP '+r.status()+' '+r.url())});
 await page.goto(server.origin+'/tests/fixtures/text-pro-harness.html',{waitUntil:'load'});await page.waitForFunction(()=>globalThis.textPro?.ready);
 report.browser=browser.version();
 const r=await page.evaluate(async payload=>{
  const T=globalThis.textPro,result={inspect:{},numbers:{}};
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const load=async(key,family)=>{if(!payload[key])return null;const data=bytes(payload[key]),info=await T.fontFile.inspectFontFile(data);result.inspect[key]={valid:info.valid,format:info.format,flavor:info.flavor,family:info.family,style:info.style,characters:info.characterCount,glyphs:info.glyphCount,hasMetrics:!!info.metrics,hasCoverage:!!info.coverage,reason:info.reason};
   if(!info.valid)return null;const face=new FontFace(family,data.buffer);await face.load();document.fonts.add(face);return info};
  const otf=await load('otf','TP Latin'),bold=await load('otfBold','TP Latin Bold'),ttf=await load('ttf','TP World'),woff=await load('woff','TP Woff'),woff2=await load('woff2','TP Woff2'),cjk=await load('cjk','TP CJK');
  const bad=await T.fontFile.inspectFontFile(new TextEncoder().encode('this is not a font file at all'));result.inspect.notAFont={valid:bad.valid,reason:bad.reason};
  const atlas=T.atlas.createTextProAtlas({pageSize:1024,maxPages:8}),fonts=T.fontAsset.createTextProFonts({atlas,createCanvas:T.createCanvas,samplingSize:64,spread:8});
  fonts.add('default',{regular:{family:'TP Latin',file:otf},...(bold?{bold:{family:'TP Latin Bold',file:bold}}:{})});
  fonts.add('world',{regular:{family:'TP World',file:ttf}});
  if(woff)fonts.add('woff',{regular:{family:'TP Woff',file:woff}});
  if(woff2)fonts.add('woff2',{regular:{family:'TP Woff2'}});
  if(cjk)fonts.add('cjk',{regular:{family:'TP CJK',file:cjk}});
  fonts.setFallbacks(['world',...(cjk?['cjk']:[])]);fonts.beginFrame();
  const L=(text,s)=>T.layout.layoutTextPro(text,s,fonts);
  const native=(family,weight,size,text)=>{const c=T.createCanvas(8,8).getContext('2d');c.font=`${weight} ${size}px "${family}"`;return c.measureText(text).width};
  // 1. Kerning and advances agree with the browser's own measure of the whole string.
  const kernText='AVATAR To. WAVE Ty';const withKern=L(kernText,{fontSize:100}),without=L(kernText,{fontSize:100,kerning:false});
  result.numbers.kerning={layout:withKern.lines[0].width,native:native('TP Latin',400,100,kernText),withoutKerning:without.lines[0].width};
  // 2. Accents and international text: every character has ink, from the right face.
  const accents=L('Écoute : l’été, où naît la forêt ? ÀÉÎÕÜ çñßœæ ¿Qué? Żółć Þórr',{fontSize:40});
  result.numbers.accents={glyphs:accents.glyphs.length,faces:[...new Set(accents.glyphs.map(g=>g.face))],missing:accents.glyphs.filter(g=>!fonts.glyph(g.face,g.text)).map(g=>g.text)};
  // 3. Right to left: Hebrew letters go leftwards and come from the fallback font; Arabic words are shaped as one piece.
  const hebrew=L('שלום עולם',{fontSize:40});result.numbers.hebrew={faces:[...new Set(hebrew.glyphs.map(g=>g.face))],xs:hebrew.glyphs.map(g=>Math.round(g.x)),rtl:hebrew.info.rightToLeft};
  const word='مرحبا',arabic=L(word+' بالعالم',{fontSize:100});const isolated=[...word].reduce((s,ch)=>s+native('TP World',400,100,ch),0);
  result.numbers.arabic={pieces:arabic.glyphs.map(g=>g.text),shaped:arabic.glyphs.map(g=>g.shaped),advance:arabic.glyphs[0].advance,native:native('TP World',400,100,word),isolatedLetters:isolated,face:arabic.glyphs[0].face};
  const mixed=L('Score: 1 250 pts — שלום (abc) مرحبا!',{fontSize:40});result.numbers.mixed={faces:[...new Set(mixed.glyphs.map(g=>g.face))],glyphs:mixed.glyphs.length};
  if(cjk){const j=L('日本語のテキスト、漢字とかな。',{fontSize:40,width:260});result.numbers.cjk={faces:[...new Set(j.glyphs.map(g=>g.face))],lines:j.lines.length,glyphs:j.glyphs.length}}
  // 4. Imported formats: each one produces glyphs; the WOFF2 one has no character list, so coverage is measured.
  result.numbers.formats={};for(const name of ['default','world','woff','woff2']){if(!fonts.has(name))continue;const l=L('Format Ag',{fontSize:40,font:name}),g=l.glyphs[0],img=fonts.glyph(g.face,g.text);result.numbers.formats[name]={face:g.face,image:!!img,width:Math.round(l.lines[0].width)}}
  if(fonts.has('woff2')){const f=fonts.face({font:'woff2',text:'A'}).asset;result.numbers.woff2Coverage={latin:f.has('A'),accent:f.has('é'),hebrew:f.has('ש'),cjk:f.has('日'),privateUse:f.has('')}}
  result.numbers.fallbackOfLatin={hebrew:fonts.face({font:'default',text:'ש'}).key,latin:fonts.face({font:'default',text:'A'}).key,bold:fonts.face({font:'default',bold:true,text:'A'}).key,italic:fonts.face({font:'default',italic:true,text:'A'}).key,syntheticItalic:fonts.face({font:'default',italic:true,text:'A'}).syntheticItalic};
  // 5. Fidelity at the sampling size, sharpness when enlarged.
  const alphaOf=(image,x0,y0,w,h)=>{const a=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)a[y*w+x]=image.data[((y0+y)*image.width+x0+x)*4+3]/255;return a};
  {const text='Rag&8',l=L(text,{fontSize:64,margins:{left:10,top:10}}),W=260,H=110,sdf=T.raster.rasterizeTextPro(l,fonts,{width:W,height:H});
   const c=T.createCanvas(W,H),ctx=c.getContext('2d');ctx.font='400 64px "TP Latin"';ctx.fillStyle='#fff';ctx.textBaseline='alphabetic';ctx.fillText(text,10,l.lines[0].baseline);
   const ref=ctx.getImageData(0,0,W,H);let diff=0,ink=0;for(let i=3;i<ref.data.length;i+=4){diff+=Math.abs(ref.data[i]-sdf.data[i])/255;if(ref.data[i]>0||sdf.data[i]>0)ink++}
   result.numbers.fidelity={meanDifferenceOverInk:diff/ink,inkPixels:ink}}
  {const l=L('H',{fontSize:64,margins:{left:8,top:8}}),scale=8,W=64*scale,H=90*scale,big=T.raster.rasterizeTextPro(l,fonts,{scale,width:W,height:H});
   const small=T.createCanvas(64,90),sctx=small.getContext('2d');sctx.font='400 64px "TP Latin"';sctx.fillStyle='#fff';sctx.fillText('H',8,l.lines[0].baseline);
   const up=T.createCanvas(W,H),uctx=up.getContext('2d');uctx.imageSmoothingEnabled=true;uctx.drawImage(small,0,0,W,H);const bitmap=uctx.getImageData(0,0,W,H);
   const g=l.glyphs[0],row=Math.round((l.lines[0].baseline-g.size*.35)*scale);
   const transition=image=>{let first=-1,last=-1;for(let x=0;x<W;x++){const a=image.data[(row*image.width+x)*4+3]/255;if(a>.1&&first<0)first=x;if(a>=.9){last=x;break}}return last-first};
   result.numbers.sharpness={scale,sdfEdgePixels:transition(big),bitmapEdgePixels:transition(bitmap)}}
  // 6. Panels (visual evidence).
  const P=T.panel;
  P('1 · Texte riche, accents, justification','Inter importée en OTF · 22 px · justifié','<b>TextMesh Pro by WarLike</b> — l’été, où <i>naît</i> la <color=#ffcc33>forêt</color> ? <u>Souligné</u>, <s>barré</s>, H<sub>2</sub>O, E = mc<sup>2</sup>, <mark=#39d0ff55>surligné</mark>, <size=150%>grand</size> et <smallcaps>Petites Capitales</smallcaps>. Le texte est coupé aux espaces et justifié, avec crénage : AVATAR, Ty, WAVE.',{fontSize:22,width:640,alignment:'justified',lineSpacing:10,margins:{left:8,top:6,right:8,bottom:6}},fonts,{width:660});
  for(const [caption,material] of [['face seule',{}],['contour',{outline:{enabled:true,width:.35,color:'#101010'},face:{color:'#ffd24a'}}],['ombre portée',{underlay:{enabled:true,offsetX:.05,offsetY:-.05,softness:.25,alpha:.8}}],['lueur',{glow:{enabled:true,color:'#39d0ff',outer:.9,alpha:.9},face:{color:'#e9fbff'}}],['contour + ombre + lueur',{outline:{enabled:true,width:.3,color:'#2a0a4a'},underlay:{enabled:true,offsetX:.04,offsetY:-.06,alpha:.9},glow:{enabled:true,color:'#ff4fd8',outer:.8,alpha:.7},face:{color:'#ffffff'}}]])
   P('2 · Matériau',caption,'<b>Victoire</b>',{fontSize:64,margins:{left:14,top:10,right:14,bottom:14}},fonts,{material,background:'#39424f'});
  {// TMP.05 — gradients, style sheet, inline sprites, monospacing, clickable links.
   const coin=(()=>{const n=48,data=new Uint8ClampedArray(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const d=Math.hypot(x+.5-n/2,y+.5-n/2),i=(y*n+x)*4,a=Math.max(0,Math.min(1,n/2-1-d));const rim=d>n/2-6;data.set([rim?214:255,rim?150:206,rim?20:64,a*255],i)}return {width:n,height:n,data}})();
   const resources={styles:{Alerte:{open:'<color=#ff5a4f><b>',close:'</b></color>'}},gradients:{feu:{from:'#fff04a',to:'#ff3b1f',direction:'vertical'}},sprites:{metrics:s=>s.name==='piece'?{width:.9,height:.9,advance:1,offsetY:-.12}:null,image:s=>s.name==='piece'?coin:null}};
   const box={fontSize:30,margins:{left:10,top:8,right:10,bottom:10}};
   P('2b · Texte riche complet (TMP.05)','dégradé horizontal, vertical, nommé','<gradient=#39d0ff,#b46bff><b>Dégradé</b></gradient> <gradient=#ffffff,#3aa0ff,vertical>vertical</gradient> <gradient="feu"><b>FEU</b></gradient>',{...box,fontSize:44},fonts,{resources,background:'#39424f'});
   P('2b · Texte riche complet (TMP.05)','feuille de styles','<style=H2>Titre H2</style>\n<style=Alerte>Alerte du projet</style> · <style=Quote>citation</style> · <style=Link>lien</style>',box,fonts,{resources});
   P('2b · Texte riche complet (TMP.05)','images en ligne','Prix : 250 <sprite name="piece"> · <size=150%>x3 <sprite name="piece"></size> · teintée <sprite name="piece" color=#6fd0ff>',box,fonts,{resources});
   P('2b · Texte riche complet (TMP.05)','chasse fixe','<mspace=.62em>00:41:07\n11:11:11</mspace>',box,fonts,{resources});
   const l=T.layout.layoutTextPro('Ouvrir la <link="porte"><u>porte nord</u></link> ou <link="carte"><u>la carte</u></link>.',{...box,width:260},fonts),hits=l.links.map(k=>k.rects.map(q=>T.query.textProLinkAt(l,q.x+q.width/2,q.y+q.height/2)?.id));
   result.numbers.links={ids:l.links.map(k=>k.id),rects:l.links.map(k=>k.rects.length),hits,outside:T.query.textProLinkAt(l,box.margins.left+2,box.margins.top+4)};
   const g=T.panel('2b · Texte riche complet (TMP.05)','liens : zones cliquables calculées','Ouvrir la <link="porte"><u>porte nord</u></link> ou <link="carte"><u>la carte</u></link>.',{...box,width:260},fonts,{resources});
   const ctx=g.canvas.getContext('2d');ctx.strokeStyle='#ffcc33';for(const k of g.layout.links)for(const q of k.rects)ctx.strokeRect(q.x+.5,q.y+.5,q.width,q.height);
   const px=(image,x,y)=>[...image.data.slice((Math.round(y)*image.width+Math.round(x))*4,(Math.round(y)*image.width+Math.round(x))*4+3)];
   const v=T.panel('2b · Texte riche complet (TMP.05)','mesure du dégradé','<gradient=#ff0000,#0000ff>I</gradient><gradient=#ff0000,#0000ff,vertical>I</gradient>',{fontSize:120,font:'default',margins:{left:6,top:6}},fonts,{resources}),gl=v.layout.glyphs;
   const ink=(glyph,fy)=>{const y=glyph.y-glyph.size*fy;for(let x=Math.floor(glyph.cellX);x<glyph.cellX+glyph.cell;x++)if(Math.max(v.image.data[(Math.round(y)*v.image.width+x)*4],v.image.data[(Math.round(y)*v.image.width+x)*4+2])>150)return px(v.image,x+2,y);return null};
   result.numbers.gradient={verticalTop:ink(gl[1],.66),verticalBottom:ink(gl[1],.06),horizontalTop:ink(gl[0],.66),horizontalBottom:ink(gl[0],.06)};
   const sp=T.layout.layoutTextPro('A<sprite name="piece">B',{fontSize:40},fonts,resources),drawn=T.raster.rasterizeTextPro(sp,fonts,{width:120,height:60,sprites:resources.sprites});
   result.numbers.sprite={box:sp.sprites.map(q=>[q.x,q.width,q.height,q.missing]),drawn:drawn.sprites,missing:drawn.missing,centre:px(drawn,sp.sprites[0].x+sp.sprites[0].width/2,sp.sprites[0].y+sp.sprites[0].height/2),next:sp.glyphs[1].x-sp.sprites[0].x}}
  for(const size of [10,16,32,72,160])P('3 · Une seule image par lettre, toutes les tailles',size+' px','Ragé&8',{fontSize:size,margins:{left:4,top:4}},fonts,{});
  {const l=L('R',{fontSize:64,margins:{left:6,top:6}}),W=420,H=560;const s=P('4 · Agrandi 8 fois','Text Pro (champ de distance)','R',{fontSize:64,margins:{left:6,top:6}},fonts,{scale:8,width:W,height:H});
   const small=T.createCanvas(Math.ceil(W/8),Math.ceil(H/8)),sctx=small.getContext('2d');sctx.font='400 64px "TP Latin"';sctx.fillStyle='#fff';sctx.fillText('R',6,l.lines[0].baseline);
   const c=T.createCanvas(W,H),ctx=c.getContext('2d');ctx.fillStyle='#0f1218';ctx.fillRect(0,0,W,H);ctx.imageSmoothingEnabled=true;ctx.drawImage(small,0,0,small.width*8,small.height*8);
   const figure=document.createElement('figure');figure.append(c);const cap=document.createElement('figcaption');cap.textContent='Même lettre dessinée à 64 px puis agrandie (texture classique)';figure.append(cap);s.canvas.closest('.row').append(figure)}
  P('5 · Droite à gauche et écritures liées','hébreu (police de repli)','שלום עולם! (abc) 123',{fontSize:36,width:420,alignment:'right',margins:{left:6,top:4,right:6}},fonts,{width:432});
  P('5 · Droite à gauche et écritures liées','arabe : chaque mot est composé par la police','مرحبا بالعالم، هذا نص عربي 2026',{fontSize:36,width:520,alignment:'right',margins:{left:6,top:4,right:6}},fonts,{width:532});
  P('5 · Droite à gauche et écritures liées','mélange','Score : 1 250 pts — שלום (abc) مرحبا !',{fontSize:30,margins:{left:6,top:4}},fonts,{});
  if(cjk)P('5 · Droite à gauche et écritures liées','japonais (police de repli), coupé entre idéogrammes','日本語のテキスト、漢字とかな。Latin 混在',{fontSize:30,width:300,margins:{left:6,top:4}},fonts,{width:312});
  for(const n of [0,6,14,23,999])P('6 · Affichage progressif (dialogue)',n===999?'tout':n+' caractères','« Tenez la ligne, capitaine. »',{fontSize:28,maxVisibleCharacters:n,margins:{left:6,top:4}},fonts,{width:420,height:46});
  P('7 · Débordement','points de suspension','Un texte trop long pour sa boîte, sur plusieurs lignes, qui finit par des points de suspension.',{fontSize:22,width:300,height:60,overflow:'ellipsis',margins:{left:4,top:2}},fonts,{width:308,height:66});
  P('7 · Débordement','taille automatique (8 à 60 px)','Taille automatique',{fontSize:60,width:300,height:60,wrapping:false,autoSize:{enabled:true,min:8,max:60},verticalAlignment:'middle'},fonts,{width:308,height:66});
  // 7. Atlas: one page image, memory, trimming.
  const before=atlas.stats();
  {const p=atlas.page(0),c=T.createCanvas(p.size,p.size),ctx=c.getContext('2d'),img=ctx.createImageData(p.size,p.size);for(let i=0;i<p.size*p.size;i++){img.data[i*4]=img.data[i*4+1]=img.data[i*4+2]=p.data[i];img.data[i*4+3]=255}ctx.putImageData(img,0,0);c.style.width='512px';
   const host=document.createElement('section');host.innerHTML='<h2>8 · Page d’atlas n° 1 (champ de distance, '+p.size+' × '+p.size+')</h2><div class="row"></div>';host.querySelector('.row').append(c);document.body.append(host)}
  fonts.beginFrame();fonts.beginFrame();const keep=L('Garde',{fontSize:40});for(const g of keep.glyphs)fonts.glyph(g.face,g.text);
  const dropped=atlas.trim({olderThan:0});const after=atlas.stats();const again=L('Garde Rag',{fontSize:40});const regenerated=again.glyphs.every(g=>!!fonts.glyph(g.face,g.text));
  result.numbers.atlas={before,after,dropped,regenerated,assets:fonts.stats().assets};
  return result;
 },payload);
 Object.assign(report.numbers,r.numbers);report.inspect=r.inspect;
 const n=r.numbers,i=r.inspect;
 assert.deepEqual([i.otf.valid,i.otf.format,i.otf.hasCoverage,i.otf.hasMetrics],[true,'otf',true,true]);assert.deepEqual([i.ttf.valid,i.ttf.format,i.ttf.hasCoverage],[true,'ttf',true]);assert.equal(i.notAFont.valid,false);
 check(`Import OTF (${i.otf.family}, ${i.otf.characters} caractères) et TTF (${i.ttf.family}, ${i.ttf.characters} caractères) : noms, métriques et liste des caractères lus ; un fichier quelconque est refusé`);
 if(i.woff){assert.deepEqual([i.woff.valid,i.woff.format,i.woff.hasCoverage,i.woff.characters],[true,'woff',true,i.ttf.characters]);assert.ok(n.formats.woff.image);check('Import WOFF : tables décompressées, même liste de caractères que le TTF d’origine, glyphes produits')}else skip('import WOFF (fontTools absent)');
 if(i.woff2){assert.deepEqual([i.woff2.valid,i.woff2.format,i.woff2.hasCoverage],[true,'woff2',false]);assert.ok(n.formats.woff2.image);assert.equal(n.formats.woff2.width,n.formats.world.width);
  assert.deepEqual([n.woff2Coverage.latin,n.woff2Coverage.accent,n.woff2Coverage.hebrew,n.woff2Coverage.cjk],[true,true,true,false]);
  check('Import WOFF2 : accepté, glyphes produits, même largeur que le TTF ; couverture mesurée dans le navigateur (latin, accents, hébreu présents ; idéogrammes absents)')}else skip('import WOFF2 (fontTools ou brotli absent)');
 const k=n.kerning;assert.ok(Math.abs(k.layout-k.native)/k.native<.005,'kerning '+JSON.stringify(k));assert.ok(k.withoutKerning-k.layout>1,'the font kerns this text');
 check(`Crénage : largeur mise en page ${k.layout.toFixed(1)} = mesure du navigateur ${k.native.toFixed(1)} (sans crénage : ${k.withoutKerning.toFixed(1)})`);
 assert.deepEqual(n.accents.missing,[]);check(`Accents et caractères internationaux : ${n.accents.glyphs} glyphes, aucun manquant, polices ${n.accents.faces.join(' + ')}`);
 assert.deepEqual(n.hebrew.faces,['world']);assert.ok(n.hebrew.rtl);assert.ok(n.hebrew.xs.every((x,j)=>j===0||x<n.hebrew.xs[j-1]),'hebrew goes leftwards');
 assert.deepEqual([n.fallbackOfLatin.hebrew,n.fallbackOfLatin.latin],['world','default']);check('Polices de repli : l’hébreu absent de la police latine vient de la police de repli, lettre par lettre de droite à gauche');
 assert.deepEqual(n.arabic.shaped,[true,true]);assert.ok(Math.abs(n.arabic.advance-n.arabic.native)<.5);assert.ok(n.arabic.advance<n.arabic.isolatedLetters*.97,'joined letters are narrower than isolated ones: '+JSON.stringify(n.arabic));
 check(`Arabe : mot composé d’un bloc, largeur ${n.arabic.advance.toFixed(1)} = navigateur ${n.arabic.native.toFixed(1)}, contre ${n.arabic.isolatedLetters.toFixed(1)} pour ses lettres isolées (les liaisons sont faites par la police)`);
 if(n.cjk){assert.ok(n.cjk.faces.includes('cjk'));assert.ok(n.cjk.lines>1);check(`Idéogrammes : police de repli, ${n.cjk.lines} lignes coupées entre caractères`)}else skip('idéogrammes (aucune police CJK trouvée, ou trop volumineuse)');
 if(i.otfBold){assert.equal(n.fallbackOfLatin.bold,'default/bold');check('Graisse : la vraie face grasse est utilisée ; l’italique absent est signalé au rendu ('+n.fallbackOfLatin.italic+')')}
 assert.equal(n.fallbackOfLatin.syntheticItalic,true);
 assert.ok(n.fidelity.meanDifferenceOverInk<.06,'fidelity '+JSON.stringify(n.fidelity));check(`Fidélité à 64 px : écart moyen de ${(n.fidelity.meanDifferenceOverInk*100).toFixed(1)} % d’opacité avec le dessin direct du navigateur, sur ${n.fidelity.inkPixels} pixels`);
 assert.ok(n.sharpness.sdfEdgePixels<=2&&n.sharpness.bitmapEdgePixels>=5,'sharpness '+JSON.stringify(n.sharpness));check(`Netteté agrandi ${n.sharpness.scale} fois : bord de ${n.sharpness.sdfEdgePixels} pixel(s) en champ de distance, ${n.sharpness.bitmapEdgePixels} pixels pour la même lettre en texture`);
 const a=n.atlas;assert.ok(a.before.pages>=1&&a.before.glyphs>100);assert.ok(a.dropped>0&&a.after.glyphs<a.before.glyphs&&a.after.bytes<=a.before.bytes);assert.ok(a.regenerated);
 {const k=n.links,g=n.gradient,sp=n.sprite;
  assert.deepEqual([k.ids,k.outside,k.rects],[['porte','carte'],null,[2,1]]);assert.ok(k.hits.every((h,i)=>h.length>=1&&h.every(id=>id===k.ids[i])),'each link zone answers its own link');
  check(`Liens : ${k.ids.length} liens, ${k.rects.reduce((a,b)=>a+b,0)} zones (une par ligne pour le lien coupé en fin de ligne), chaque zone répond à son lien, rien hors des zones`);
  assert.ok(g.verticalTop&&g.verticalBottom&&g.verticalTop[0]>g.verticalBottom[0]+90&&g.verticalBottom[2]>g.verticalTop[2]+90,'vertical gradient '+JSON.stringify(g));assert.ok(Math.abs(g.horizontalTop[0]-g.horizontalBottom[0])<12,'horizontal gradient does not vary with height');
  check(`Dégradé : vertical du rouge ${g.verticalTop} au bleu ${g.verticalBottom} sur la hauteur d’une lettre ; horizontal constant sur la hauteur`);
  assert.deepEqual([sp.drawn,sp.missing,sp.box[0][3]],[1,0,false]);assert.ok(sp.centre[0]>240&&sp.centre[2]<90&&Math.abs(sp.next-40)<1e-6,'sprite '+JSON.stringify(sp));
  check(`Image en ligne : dessinée dans sa boîte de ${sp.box[0][1].toFixed(0)}×${sp.box[0][2].toFixed(0)} à 40 px, la lettre suivante avance de ${sp.next.toFixed(0)}`)}
 check(`Atlas : ${a.before.glyphs} images sur ${a.before.pages} page(s), ${(a.before.bytes/1048576).toFixed(1)} Mio ; après nettoyage ${a.after.glyphs} images, ${(a.after.bytes/1048576).toFixed(1)} Mio ; les glyphes retirés se régénèrent à la demande`);
 report.numbers.generationMsPerGlyph=a.assets.reduce((s,x)=>s+x.generationMs,0)/Math.max(1,a.assets.reduce((s,x)=>s+x.generated,0));
 await page.screenshot({path:path.join(out,'panels.png'),fullPage:true});
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(error){report.failure=String(error.stack||error);process.exitCode=1}
finally{await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r))}await rm(temp,{recursive:true,force:true});
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(report.result,report.failure||'')}
