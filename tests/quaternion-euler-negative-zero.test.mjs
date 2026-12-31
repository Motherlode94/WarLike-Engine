// The angles read back from a quaternion never hold a negative zero: JSON saves -0 as 0, so a scene
// holding one differs from its own history step, saved project and Play snapshot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {rotationQuaternion3d, quaternionEuler3d} from '../js/core/collider-3d.js';

const turns = [
  {rotationX3d: -41.97, rotation: 0, rotationZ3d: 0},
  {rotationX3d: 30, rotation: 0, rotationZ3d: 0},
  {rotationX3d: 0, rotation: 0, rotationZ3d: 25},
  {rotationX3d: 0, rotation: 60, rotationZ3d: 0},
  {rotationX3d: 0, rotation: 0, rotationZ3d: 0},
  {rotationX3d: 12, rotation: -35, rotationZ3d: 50},
];

test('no angle is a negative zero, and the angles survive a JSON round trip unchanged', () => {
  for (const turn of turns) {
    const euler = quaternionEuler3d(rotationQuaternion3d(turn));
    for (const [key, value] of Object.entries(euler)) assert.ok(!Object.is(value, -0), `${key} is -0 for ${JSON.stringify(turn)}`);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(euler)), euler);
  }
});

test('the angles are still the ones that were asked for', () => {
  for (const turn of turns) {
    const euler = quaternionEuler3d(rotationQuaternion3d(turn));
    for (const key of Object.keys(turn)) assert.ok(Math.abs(euler[key] - turn[key]) < 1e-9, `${key}: ${euler[key]} for ${JSON.stringify(turn)}`);
  }
});
