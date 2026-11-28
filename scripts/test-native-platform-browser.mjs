import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultPlatformMotion,defaultCollider2d,defaultRigidbody2d} from '../js/core/physics-2d.js';
await runNativeAcceptance('platform',mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);
 const platform={id:20,name:'Plateforme mobile',type:'object',x:0,y:mode==='2d'?100:0,w:160,h:16,...(mode==='3d'?{depth3d:160}:{}),elevation3d:mode==='3d'?.5:0,color:'#68a9cf',collision3d:true,collider2d:defaultCollider2d(),rigidbody2d:{...defaultRigidbody2d(),bodyType:'kinematic'},rigidbody3d:{enabled:true,kinematic:true},platformMotion:{...defaultPlatformMotion(),duration:4}};
 p.x=30;if(mode==='2d'){p.y=36;p.controller2d={mode:'platformer'};p.rigidbody2d=defaultRigidbody2d();p.collider2d=defaultCollider2d();}else{p.y=30;p.elevation3d=.75;}
 f.entities.push(platform);return f;
},async(page,mode)=>{
 await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===20).x>25);
 const data=await page.evaluate(()=>{const p=window.__nativeState.entities.find(o=>o.id===10),platform=window.__nativeState.entities.find(o=>o.id===20);return {x:p.x,px:platform.x,y:p.y,py:platform.y,e:p.elevation3d,pe:platform.elevation3d}});
 assert(Math.abs(data.x-data.px-30)<1,JSON.stringify(data));if(mode==='2d')assert(Math.abs(data.y+64-data.py)<1);else assert(Math.abs(data.e-data.pe-.25)<.05);
});
