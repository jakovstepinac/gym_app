import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_EXERCISES } from '../js/data/builtin-exercises.js';
import { POSES } from '../js/anim/poses.js';
import { solve, L } from '../js/anim/solve.js';
import { normalizeName, CATEGORIES, GROUPS } from '../js/logic/exercises.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('43 exercises with unique ids and names', () => {
  assert.equal(BUILTIN_EXERCISES.length, 43);
  assert.equal(new Set(BUILTIN_EXERCISES.map(e => e.id)).size, 43);
  assert.equal(new Set(BUILTIN_EXERCISES.map(e => normalizeName(e.name))).size, 43);
});

test('counts per category', () => {
  const n = c => BUILTIN_EXERCISES.filter(e => e.category === c).length;
  assert.deepEqual([n('legs'), n('push'), n('pull'), n('home')], [9, 9, 15, 10]);
});

test('every exercise has valid category, group, kg and instructions', () => {
  for (const e of BUILTIN_EXERCISES) {
    assert.ok([...CATEGORIES, 'home'].includes(e.category), e.id);
    assert.ok(GROUPS[e.category].includes(e.group), `${e.id}: ${e.group}`);
    assert.ok(e.kg === null || (typeof e.kg === 'number' && e.kg > 0), e.id);
    assert.ok(e.instructions.length > 20, e.id);
    assert.ok(e.mistakes.length >= 1, e.id);
  }
});

test('weights from the user list', () => {
  const kg = Object.fromEntries(BUILTIN_EXERCISES.map(e => [e.id, e.kg]));
  assert.equal(kg['cucanj-sprava'], 110);
  assert.equal(kg['leg-extension'], 45);
  assert.equal(kg['push-masina'], 35);
  assert.equal(kg['bench-bucice'], 16);
  assert.equal(kg['shoulder-press'], 30);
  assert.equal(kg['jednorucni-pushdown'], 12.5);
  assert.equal(kg['triceps-kabel-45'], 27.5);
  assert.equal(kg['hiperekstenzija'], 15);
  assert.equal(kg['iskoraci'], null);
  assert.equal(kg['wrist-curl'], null);
});

test('every exercise has an animation whose limbs can reach their targets', () => {
  const reachArm = L.upper + L.fore + 1.5, reachLeg = L.thigh + L.shin + 1.5;
  for (const e of BUILTIN_EXERCISES) {
    const anim = POSES[e.animation];
    assert.ok(anim, `missing animation ${e.animation}`);
    assert.ok(anim.frames.length >= 2, e.id);
    for (const [i, f] of anim.frames.entries()) {
      const j = solve(anim, f);
      for (const [k, p] of Object.entries(j)) {
        assert.ok(p.every(v => Number.isFinite(v) && v > -6 && v < 106), `${e.id} f${i} ${k} out of view: ${p}`);
      }
      for (const s of ['l', 'r']) {
        assert.ok(dist(j.neck, f[s + 'h']) <= reachArm, `${e.id} f${i} ${s} hand too far`);
        assert.ok(dist(j.hip, f[s + 'f']) <= reachLeg, `${e.id} f${i} ${s} foot too far`);
      }
    }
  }
});
