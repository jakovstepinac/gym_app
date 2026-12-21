import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solve, lerpFrame, L } from '../js/anim/solve.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const frame = { hip: [50, 58], t: -90, lh: [44, 58], rh: [56, 58], lf: [46, 92], rf: [55, 92] };

test('solve keeps bone lengths', () => {
  const j = solve({}, frame);
  assert.ok(Math.abs(dist(j.hip, j.neck) - L.torso) < 1e-6);
  assert.ok(Math.abs(dist(j.neck, j.rElbow) - L.upper) < 1e-6);
  assert.ok(Math.abs(dist(j.rElbow, j.rHand) - L.fore) < 1e-6);
  assert.ok(Math.abs(dist(j.hip, j.lKnee) - L.thigh) < 1e-6);
  assert.ok(Math.abs(dist(j.lKnee, j.lFoot) - L.shin) < 1e-6);
});

test('solve reaches reachable targets', () => {
  const j = solve({}, frame);
  assert.ok(dist(j.rHand, frame.rh) < 1e-6);
  assert.ok(dist(j.lFoot, frame.lf) < 1e-6);
});

test('unreachable target gives straight limb toward it', () => {
  const j = solve({}, { ...frame, rh: [50, -100] });
  assert.ok(Math.abs(dist(j.neck, j.rHand) - (L.upper + L.fore)) < 0.01);
  assert.ok(j.rHand[1] < j.neck[1]);
});

test('knee bends forward (+x) by default when leg points down', () => {
  const j = solve({}, { ...frame, hip: [50, 66], rf: [50, 94] });
  assert.ok(j.rKnee[0] > 50);
});

test('toes and fingers only when angles given', () => {
  assert.equal(solve({}, frame).rToe, undefined);
  const j = solve({}, { ...frame, fa: 0, ha: 90 });
  assert.ok(Math.abs(j.rToe[0] - (j.rFoot[0] + L.foot)) < 1e-6);
  assert.ok(Math.abs(j.rFinger[1] - (j.rHand[1] + L.hand)) < 1e-6);
});

test('lerpFrame interpolates numbers and points', () => {
  const f = lerpFrame({ hip: [0, 0], t: 0, s: 0 }, { hip: [10, 20], t: -90, s: 1 }, 0.5);
  assert.deepEqual(f.hip, [5, 10]);
  assert.equal(f.t, -45);
  assert.equal(f.s, 0.5);
});
