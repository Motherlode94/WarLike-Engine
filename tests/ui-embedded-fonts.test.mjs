import test from 'node:test';
import assert from 'node:assert/strict';
import {validateUiFontData,uiFontState,uiFontFamily,uiFontVersion,UI_FONT_MAX_BYTES,uiTextStyle} from '../js/core/ui-layout-components.js';

function fixture(size=48){
 const bytes=Buffer.alloc(size);
 bytes.write('wOF2');bytes.writeUInt32BE(size,8);
 return 'data:font/woff2;base64,'+bytes.toString('base64');
}
test('font envelope rejects remote URLs, unsafe formats, wrong signature and excessive size',()=>{
 assert.equal(validateUiFontData(fixture()),true);
 for(const value of ['https://example.com/font.woff2','data:text/html;base64,AAAA','data:font/woff2;base64,AAAA',fixture(UI_FONT_MAX_BYTES+1),null])
  assert.equal(validateUiFontData(value),false);
});
test('legacy UI style and default font remain untouched',()=>{
 assert.deepEqual(uiFontState({}),{status:'default',family:''});
 assert.equal(uiTextStyle({}).fontSize,'15px');
 assert.equal(uiFontFamily({}), '');
});
test('font cache deduplicates loads, isolates documents and invalidates raster after load',async()=>{
 const original=globalThis.FontFace;
 let loads=0,added=0;
 globalThis.FontFace=class {constructor(family){this.family=family}async load(){loads++;return this}};
 try{
  const doc={fonts:{add(){added++}}},element={fontData:fixture()};
  const version=uiFontVersion(),entry=uiFontState(element,doc);
  assert.equal(entry.status,'loading');
  assert.equal(uiFontState(element,doc),entry);
  await Promise.resolve();await Promise.resolve();
  assert.equal(entry.status,'ready');assert.match(entry.family,/^WarLikeEmbeddedUI/);
  assert.equal(loads,1);assert.equal(added,1);assert.equal(uiFontVersion(),version+1);
  assert.equal(uiFontFamily(element,doc),entry.family);
  assert.equal(uiFontState(element,{fonts:{add(){}}}).status,'loading');
  await Promise.resolve();
 }finally{if(original===undefined)delete globalThis.FontFace;else globalThis.FontFace=original}
});
