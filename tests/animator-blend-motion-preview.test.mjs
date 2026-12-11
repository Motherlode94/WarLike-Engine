import test from 'node:test';
import assert from 'node:assert/strict';
import {blendPreviewFrame,dominantPreviewClip} from '../js/ui/animator-blend-motion-preview.js';
import {animatorBlendSamples} from '../js/core/animator-graph.js';
test('isolated blend preview samples the runtime weights without mutation',()=>{
 const selected={clip:'idle',blend:[{clip:'idle',threshold:0},{clip:'walk',threshold:2}],parameter:'speed',duration:2,speed:2,cycleOffset:.25};
 const p={speed:1},before=JSON.stringify({selected,p});const frame=blendPreviewFrame(selected,p,.5);
 assert.deepEqual(frame.samples,animatorBlendSamples(selected,p));assert.equal(frame.time,1.5);assert.equal(dominantPreviewClip(frame.samples),'walk');assert.equal(JSON.stringify({selected,p}),before);
});
test('2D tree and motion time use the selected parameter snapshot',()=>{
 const selected={clip:'idle',blend2d:[{clip:'idle',x:0,y:0},{clip:'walk',x:1,y:0},{clip:'run',x:0,y:1}],parameterX:'x',parameterY:'y',duration:4,timeParameter:'phase',loop:false,mirrorParameter:'flip'};
 const p={x:.25,y:.25,phase:.5,flip:true};const frame=blendPreviewFrame(selected,p,100);
 assert.deepEqual(frame.samples,animatorBlendSamples(selected,p));assert.equal(frame.time,2);assert.equal(frame.mirror,true);assert.equal(frame.loop,false);assert.equal(frame.layers.length,0);
});
