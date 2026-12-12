import test from 'node:test';
import assert from 'node:assert/strict';
import {uiNineSlicePlan,uiSliceBorders,drawUiNineSlice,uiImageTypes,uiImageStyle} from '../js/core/ui-layout-components.js';

const e={imageType:'sliced',sliceLeft:10,sliceTop:8,sliceRight:12,sliceBottom:6};
test('nine slice keeps independent corners and stretches the center',()=>{
 const p=uiNineSlicePlan(e,64,48,{x:20,y:30,width:200,height:100});
 assert.equal(p.length,9);
 assert.deepEqual(p[0],[0,0,10,8,20,30,10,8]);
 assert.deepEqual(p[4],[10,8,42,34,30,38,178,86]);
 assert.deepEqual(p[8],[52,42,12,6,208,124,12,6]);
});
test('Canvas Scaler changes destination borders only',()=>{
 const p=uiNineSlicePlan(e,64,48,{x:0,y:0,width:400,height:200},2);
 assert.deepEqual(p[0],[0,0,10,8,0,0,20,16]);
 assert.deepEqual(p[4],[10,8,42,34,20,16,356,172]);
});
test('small targets proportionally compress corners and never draw negative regions',()=>{
 const p=uiNineSlicePlan(e,64,48,{x:0,y:0,width:8,height:5});
 assert.equal(p.length,4);
 assert.ok(p.every(a=>a.every(Number.isFinite)&&a[2]>0&&a[3]>0&&a[6]>0&&a[7]>0));
 assert.ok(Math.abs(p.reduce((sum,a)=>sum+a[6]*a[7],0)-40)<1e-8);
 assert.deepEqual(uiNineSlicePlan(e,64,48,{x:0,y:0,width:0,height:5}),[]);
});
test('oversized source borders and zero borders remain bounded',()=>{
 const r={x:0,y:0,width:100,height:100};
 const p=uiNineSlicePlan({sliceLeft:100,sliceRight:100,sliceTop:50,sliceBottom:50},32,32,r);
 assert.ok(p.every(a=>a[0]>=0&&a[1]>=0&&a[0]+a[2]<=32&&a[1]+a[3]<=32));
 assert.deepEqual(uiNineSlicePlan({sliceLeft:0,sliceTop:0,sliceRight:0,sliceBottom:0},32,32,r),[[0,0,32,32,0,0,100,100]]);
 assert.deepEqual(uiSliceBorders({sliceLeft:-8,sliceTop:Infinity,sliceRight:99999}),[0,8,4096,8]);
});
test('shared renderer issues exactly the plan and keeps existing modes',()=>{
 const img={naturalWidth:64,naturalHeight:48},r={x:0,y:0,width:100,height:80},calls=[];
 assert.equal(drawUiNineSlice({drawImage:(...args)=>calls.push(args)},img,e,r),true);
 assert.deepEqual(calls,uiNineSlicePlan(e,64,48,r).map(p=>[img,...p]));
 assert.ok(uiImageTypes.includes('simple')&&uiImageTypes.includes('filled')&&uiImageTypes.includes('sliced'));
 assert.equal(uiImageStyle({imageType:'simple'},'sprite.png').maskImage,'');
 assert.ok(uiImageStyle({imageType:'filled',fillAmount:.5},'sprite.png').maskImage.includes('50%'));
});
