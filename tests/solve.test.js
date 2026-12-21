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

import { solveBetween, timeline } from '../js/anim/solve.js';
import { POSES } from '../js/anim/poses.js';

test('in-between poses keep bone lengths, planted limbs stay put, ends match the frames', () => {
  const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  for (const [id, anim] of Object.entries(POSES)) {
    for (let i = 0; i + 1 < anim.frames.length; i++) {
      const a = anim.frames[i], b = anim.frames[i + 1];
      for (const t of [0, 0.2, 0.5, 0.8, 1]) {
        const j = solveBetween(anim, a, b, t);
        for (const [r, m, e, A, B] of [['neck', 'rElbow', 'rHand', 14, 14], ['neck', 'lElbow', 'lHand', 14, 14], ['hip', 'rKnee', 'rFoot', 18, 18], ['hip', 'lKnee', 'lFoot', 18, 18]]) {
          assert.ok(Math.abs(len(j[r], j[m]) - A) < 0.01, `${id} ${m} t=${t}`);
          assert.ok(Math.abs(len(j[m], j[e]) - B) < 0.01, `${id} ${e} t=${t}`);
        }
        for (const [key, end] of [['lf', 'lFoot'], ['rf', 'rFoot'], ['lh', 'lHand'], ['rh', 'rHand']]) {
          if (len(a[key], b[key]) < 0.5) assert.deepEqual(j[end].map(Math.round), solve(anim, a)[end].map(Math.round), `${id} ${end} planted`);
        }
      }
      assert.deepEqual(solveBetween(anim, a, b, 1).rHand, solve(anim, b).rHand);
    }
  }
});

test('curl keeps the elbow still while the forearm turns', () => {
  const anim = POSES['cable-curl'];
  const [a, b] = anim.frames;
  const e0 = solve(anim, a).rElbow;
  for (const t of [0.25, 0.5, 0.75]) {
    const e = solveBetween(anim, a, b, t).rElbow;
    assert.ok(Math.hypot(e[0] - e0[0], e[1] - e0[1]) < 2.5, `elbow moved at t=${t}`);
  }
});

test('timeline: lift, hold at top, slower lowering, rest', () => {
  assert.deepEqual(timeline(2, 0), { from: 0, to: 1, t: 0 });
  assert.equal(timeline(2, 0.4).from, 1);
  assert.equal(timeline(2, 0.4).t, 0);
  assert.equal(timeline(2, 0.7).to, 0);
  assert.deepEqual(timeline(2, 0.95), { from: 0, to: 0, t: 0 });
  const seen = new Set(Array.from({ length: 100 }, (_, i) => timeline(3, i / 100).from));
  assert.deepEqual([...seen].sort(), [0, 1, 2]);
});
