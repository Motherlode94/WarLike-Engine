// Regression: in Climb the elbows bent the wrong way (forearms hanging down in front, "zombie" arms).
// On a ladder each hand stays above its elbow, the elbow crease faces up, and the hands stay apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CLIMB} from '../scripts/assets/warlike-characters/military-clips.mjs';
import {forward} from '../scripts/assets/warlike-characters/rifle-grip.mjs';
import {skeleton} from '../scripts/assets/warlike-characters/skeleton.mjs';

test('Climb: each hand stays above its elbow, hands stay apart', () => {
  const sk = skeleton('male');
  for (let i = 0; i < CLIMB.frames; i++) {
    const p = i / CLIMB.frames, fk = forward(CLIMB.at(p), sk);
    for (const side of ['Left', 'Right']) {
      const elbow = fk[side + 'ForeArm'].p, hand = fk[side + 'Hand'].p;
      assert.ok(hand[1] > elbow[1] + 0.1, `${side} hand under its elbow at phase ${p.toFixed(2)}`);
      assert.ok(hand[2] > -0.05, `${side} hand behind the body at phase ${p.toFixed(2)}`);
    }
    const gap = fk.LeftHand.p[0] - fk.RightHand.p[0];
    assert.ok(gap > 0.1, `hands crossed or merged at phase ${p.toFixed(2)} (gap ${gap.toFixed(2)})`);
  }
});
