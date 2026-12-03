import test from 'node:test';
import assert from 'node:assert/strict';
import {componentChoices} from '../js/core/component-definitions.js';

// The generic Inspector builds a list from fieldOptions as [value, label] pairs. One component that
// declared {value,label} objects made the whole Inspector stop rendering after its card (Nav Mesh Agent).
test('every component list option is a [value, label] pair the Inspector can render', () => {
 for(const mode of ['2d','3d'])for(const definition of componentChoices(mode)){
  for(const [field,options] of Object.entries(definition.fieldOptions||{})){
   if(!Array.isArray(options))continue;
   for(const option of options)assert.ok(Array.isArray(option)&&option.length>=2&&typeof option[1]==='string',`${definition.id}.${field}: ${JSON.stringify(option)}`);
   const defaults=definition.create?.();
   if(defaults&&typeof defaults==='object'&&!Array.isArray(defaults)&&Object.hasOwn(defaults,field))
    assert.ok(options.some(([value])=>value===defaults[field]),`${definition.id}.${field}: the default ${JSON.stringify(defaults[field])} is one of the options`);
  }
 }
});

test('Nav Mesh Agent and FX Emitter have Inspector lists for their modes', () => {
 const byId=id=>componentChoices('3d').find(d=>d.id===id);
 assert.deepEqual(byId('navMeshAgent').fieldOptions.travelMode.map(([v])=>v),['land','amphibious','aquatic']);
 assert.deepEqual(byId('fxEmitter').fieldOptions.kind.map(([v])=>v),['energy','fire','electric','smoke','heal','portal']);
 assert.deepEqual(byId('fxEmitter').fieldOptions.shape.map(([v])=>v),['burst','cone']);
});
