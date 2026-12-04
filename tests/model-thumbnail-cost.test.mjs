import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('the GLB preview draws on a CPU-backed canvas (no GPU readback stall when it becomes an image)',async()=>{
 const {renderGlbPreview}=await import('../js/ui/glb-preview.js');
 const asked=[];const canvas={width:160,height:160,getContext(type,options){asked.push([type,options]);return null}};
 await renderGlbPreview(canvas,'any');
 assert.deepEqual(asked,[['2d',{willReadFrequently:true}]]);
});

test('thumbnail sheets are cropped on a CPU-backed canvas, cards wait until they come near the view, previews run one at a time',()=>{
 const atlas=readFileSync(new URL('../js/assets/thumbnail-atlas.js',import.meta.url),'utf8');
 assert.match(atlas,/getContext\('2d',\{willReadFrequently:true\}\)\.drawImage/);
 const thumbs=readFileSync(new URL('../js/ui/real-model-thumbnail.js',import.meta.url),'utf8');
 assert.match(thumbs,/new IntersectionObserver/);
 assert.match(thumbs,/queueGeometryPreview\(\(\)=>current\(\)&&image\.isConnected/);
});
