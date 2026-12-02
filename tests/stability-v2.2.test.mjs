import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';

globalThis.document ??={getElementById:()=>null};
const actor=(x=100,y=100)=>({id:1,type:'character',name:'Tester',x,y,w:38,h:65,color:'#54bea8'});
const object=(id,assetId,x,y)=>({id,type:'prefab',assetId,name:assetId,x,y,w:48,h:48,color:'#6789ab',elementEnabled:true,elementValue:1,elementRadius:75});
const boot=(entities)=>{state.playing=true;state.entities=entities;state.keys=new Set();resetHousing();resetDriving();resetElements();resetRpg()};
const shutdown=()=>{state.playing=false;state.keys.clear();resetHousing();resetDriving();resetElements();resetRpg()};




