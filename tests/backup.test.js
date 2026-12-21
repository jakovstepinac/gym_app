import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, parseBackup, exportUserExercises } from '../js/logic/backup.js';

const e = { id: 'u-1', name: 'Kosi potisak', category: 'push', instructions: '', mistakes: [] };
const w = { id: 'w1', exerciseId: 'u-1', kg: 40, date: '2026-12-01T10:00:00Z' };

test('backup roundtrip', () => {
  const b = buildBackup({ exercises: [e], weights: [w], workouts: [], photos: [] });
  const r = parseBackup(b);
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.exercises, [e]);
  assert.deepEqual(r.data.weights, [w]);
});

test('invalid backups rejected', () => {
  assert.equal(parseBackup('nije json').ok, false);
  assert.equal(parseBackup('{"app":"nesto"}').error, 'Ovo nije backup ove aplikacije');
  assert.equal(parseBackup(JSON.stringify({ app: 'gym', version: 1 })).ok, false);
  assert.equal(parseBackup('null').ok, false);
});

test('backup with damaged contents rejected', () => {
  const base = { app: 'gym', version: 1, exercises: [], weights: [], workouts: [], photos: [] };
  const bad = extra => parseBackup(JSON.stringify({ ...base, ...extra })).ok;
  assert.equal(bad({ photos: [{ id: 'p', date: '2026-01-01', dataUrl: 'nije-url' }] }), false);
  assert.equal(bad({ photos: [{ id: 'p', date: '2026-01-01', dataUrl: 'data:image/jpeg;base64,AAAA' }] }), true);
  assert.equal(bad({ exercises: [{ name: 'bez id-a' }] }), false);
  assert.equal(bad({ weights: [{ id: 'w', exerciseId: 'x', kg: 'puno', date: '2026-01-01' }] }), false);
  assert.equal(bad({ workouts: [{ id: 'x', date: '2026-01-01' }] }), false);
});

test('exportUserExercises', () => {
  assert.equal(exportUserExercises([{ name: 'Kosi potisak', category: 'push', instructions: '' }]), 'Kosi potisak — PUSH');
  assert.equal(exportUserExercises([
    { name: 'A', category: 'pull', instructions: 'Polako' },
    { name: 'B', category: 'legs', instructions: '' },
  ]), 'A — PULL — Polako\nB — LEGS');
});
