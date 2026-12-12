import test from 'node:test';
import assert from 'node:assert/strict';
import {registerUiFont,validateUiFontData,fontAssetData,uiFontElement,UI_FONT_MAX_BYTES} from '../js/core/ui-layout-components.js';
import {freshGameProject,restoreGameProject} from '../js/core/game-project.js';

function fixture(format='woff2',size=48,marker=1){
 const bytes=Buffer.alloc(size);
 if(format==='woff2'){bytes.write('wOF2');bytes.writeUInt32BE(size,8)}
 else if(format==='ttf')bytes.writeUInt32BE(0x00010000);
 else bytes.write('OTTO');
 bytes[size-1]=marker;
 return 'data:font/'+format+';base64,'+bytes.toString('base64');
}
test('font registry accepts bounded envelopes and deduplicates identical source bytes',()=>{
 const p=freshGameProject();
 for(const format of ['woff2','ttf','otf']){
  const data=fixture(format);
  assert.equal(validateUiFontData(data),true);
  const a=registerUiFont(p,{name:format,data,variant:'Bold'});
  assert.equal(a.schema,'warlike.font.v1');
  assert.equal(a.variant,'Bold');
  assert.strictEqual(registerUiFont(p,{name:'duplicate',data}),a);
 }
 assert.equal(p.fontAssets.length,3);
 assert.throws(()=>registerUiFont(p,{name:'bad',data:'https://example.com/font.ttf'}),/invalide/);
 assert.throws(()=>registerUiFont(p,{name:'bad',data:fixture(),variant:'unknown'}),/invalide/);
 assert.equal(p.fontAssets.length,3);
});
test('shared reference resolves without mutating elements; missing references preserve old fallback',()=>{
 const p=freshGameProject(),data=fixture('ttf');
 const a=registerUiFont(p,{name:'Shared',data});
 const legacy=fixture(),element={fontAssetId:a.id,fontData:legacy};
 assert.equal(uiFontElement(p,element).fontData,data);
 assert.equal(element.fontData,legacy);
 assert.equal(fontAssetData(p,{fontAssetId:'missing',fontData:legacy}),legacy);
 assert.equal(fontAssetData(p,{fontAssetId:'missing'}),undefined);
 assert.equal(fontAssetData(p,{fontData:legacy}),legacy);
});
test('project roundtrip preserves registered and unknown font records and legacy defaults',()=>{
 const p=freshGameProject();
 const a=registerUiFont(p,{name:'Roundtrip',data:fixture('otf')});
 p.fontAssets.push({schema:'future.font.v2',id:'unknown',extra:42});
 const restored=restoreGameProject(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(restored.fontAssets,p.fontAssets);
 assert.equal(fontAssetData(restored,{fontAssetId:a.id}),a.data);
 assert.notStrictEqual(restored.fontAssets,p.fontAssets);
 assert.deepEqual(restoreGameProject({version:1}).fontAssets,[]);
});
test('registry enforces entry and encoded project limits',()=>{
 const p=freshGameProject();
 for(let i=0;i<64;i++)registerUiFont(p,{name:'Font '+i,data:fixture('woff2',48,i)});
 assert.throws(()=>registerUiFont(p,{name:'Overflow',data:fixture('woff2',48,100)}),/64/);
 const large=freshGameProject();
 for(let i=0;i<5;i++)registerUiFont(large,{name:'Large '+i,data:fixture('woff2',UI_FONT_MAX_BYTES,i)});
 assert.throws(()=>registerUiFont(large,{name:'Overflow',data:fixture('woff2',UI_FONT_MAX_BYTES,99)}),/Budget/);
});
