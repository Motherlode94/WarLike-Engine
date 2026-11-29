import test from 'node:test';
import assert from 'node:assert/strict';
import {tickParanormalActors,paranormalActorState,resetParanormalActors} from '../js/core/runtime-session.js';
test('PH.15 opt-in runtime contract',()=>{resetParanormalActors();const o={id:1,paranormalManifestation:{enabled:true,interval:.1},paranormalAtmosphere:{enabled:true}};tickParanormalActors([o],.1);assert.equal(paranormalActorState(o).atmosphere.cue,'door');resetParanormalActors();});
