import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, parseBackup, exportUserExercises, needsBackup } from '../js/logic/backup.js';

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

test('backup with invalid workouts, dates, categories or version rejected', () => {
  const base = { app: 'gym', version: 1, exercises: [], weights: [], workouts: [], photos: [] };
  const ok = extra => parseBackup(JSON.stringify({ ...base, ...extra })).ok;
  const wo = entries => ({ workouts: [{ id: 't', date: '2026-12-01T10:00:00Z', day: 'push', entries }] });
  assert.equal(ok(wo([{ exerciseId: 'a', name: 'A', sets: [{ reps: 8, kg: 60 }, { reps: 5, kg: null }] }])), true);
  assert.equal(ok(wo([{ exerciseId: 'a', name: 'A' }])), false);
  assert.equal(ok(wo([{ exerciseId: 'a', sets: [{ reps: 8, kg: 60 }] }])), false);
  assert.equal(ok(wo([{ exerciseId: 'a', name: 'A', sets: [{ reps: '<img src=x onerror=alert(1)>', kg: 60 }] }])), false);
  assert.equal(ok(wo([{ exerciseId: 'a', name: 'A', sets: [{ reps: 8.5, kg: 60 }] }])), false);
  assert.equal(ok(wo([{ exerciseId: 'a', name: 'A', sets: [{ reps: 8, kg: -5 }] }])), false);
  assert.equal(ok({ workouts: [{ id: 't', date: 'jučer', entries: [] }] }), false);
  assert.equal(ok({ workouts: [{ id: 't', date: '2026-12-01', day: 'cardio', entries: [] }] }), false);
  assert.equal(ok({ weights: [{ id: 'w', exerciseId: 'x', kg: -5, date: '2026-01-01' }] }), false);
  assert.equal(ok({ weights: [{ id: 'w', exerciseId: 'x', kg: 50, date: 'nije datum' }] }), false);
  assert.equal(ok({ exercises: [{ id: 'e', name: 'E', category: 'cardio' }] }), false);
  assert.equal(ok({ photos: [{ id: 'p', date: '??', dataUrl: 'data:image/jpeg;base64,AAAA' }] }), false);
  assert.equal(ok({ version: 2 }), false);
  assert.equal(ok({ version: undefined }), false);
});

test('backup carries the workout in progress', () => {
  const active = { id: 'a1', date: '2026-12-21T18:00:00Z', entries: [{ exerciseId: 'x', name: 'X', category: 'push', sets: [{ reps: '8', kg: '60' }] }] };
  const r = parseBackup(buildBackup({ exercises: [], weights: [], workouts: [], photos: [], activeWorkout: active }));
  assert.deepEqual(r.data.activeWorkout, active);
  assert.equal(parseBackup(buildBackup({ exercises: [], weights: [], workouts: [], photos: [] })).data.activeWorkout, null);
  const bad = JSON.parse(buildBackup({ exercises: [], weights: [], workouts: [], photos: [], activeWorkout: { id: 'a' } }));
  assert.equal(parseBackup(JSON.stringify(bad)).ok, false);
});

test('backup carries the daily challenge', () => {
  const daily = { targets: { sklekovi: 30, plank: 90, zgibovi: 10 }, log: { '2026-12-20': ['sklekovi', 'plank', 'zgibovi'] } };
  const r = parseBackup(buildBackup({ exercises: [], weights: [], workouts: [], photos: [], daily }));
  assert.deepEqual(r.data.daily.log, daily.log);
  assert.equal(r.data.daily.targets.sklekovi, 30);
  assert.equal(r.data.daily.targets.plank, 90);
  assert.equal(parseBackup(buildBackup({ exercises: [], weights: [], workouts: [], photos: [] })).data.daily, null);
  // oštećen dnevni dio se popravi (nepoznato izbaci), ne ruši vraćanje
  const fixed = parseBackup(buildBackup({ exercises: [], weights: [], workouts: [], photos: [], daily: { targets: { sklekovi: -1 }, log: { x: ['a'] } } }));
  assert.equal(fixed.ok, true);
  assert.equal(fixed.data.daily.targets.sklekovi, 20);
  assert.deepEqual(fixed.data.daily.log, {});
});

test('backup reminder: monthly, first one after a week of data, can be postponed', () => {
  const now = new Date('2026-12-22T12:00:00Z'), ago = d => new Date(now - d * 864e5).toISOString();
  assert.equal(needsBackup({ last: null, firstData: null, snooze: null }, now), false);
  assert.equal(needsBackup({ last: null, firstData: ago(3), snooze: null }, now), false);
  assert.equal(needsBackup({ last: null, firstData: ago(8), snooze: null }, now), true);
  assert.equal(needsBackup({ last: ago(29), firstData: ago(200), snooze: null }, now), false);
  assert.equal(needsBackup({ last: ago(31), firstData: ago(200), snooze: null }, now), true);
  assert.equal(needsBackup({ last: ago(31), firstData: ago(200), snooze: ago(2) }, now), false);
  assert.equal(needsBackup({ last: ago(31), firstData: ago(200), snooze: ago(8) }, now), true);
  assert.equal(needsBackup({ last: 'smeće', firstData: ago(8), snooze: 'x' }, now), true);
});

test('backup carries notes, goals and body weight; old backups without them still work', () => {
  const base = { exercises: [], weights: [], workouts: [], photos: [] };
  const exMeta = { a: { note: 'sjedalo 4', goal: { sets: 3, reps: 10 } } }, bodyWeight = [{ date: '2026-12-22', kg: 81.5 }];
  const r = parseBackup(buildBackup({ ...base, exMeta, bodyWeight }));
  assert.deepEqual([r.data.exMeta, r.data.bodyWeight], [exMeta, bodyWeight]);
  const old = parseBackup(buildBackup(base));
  assert.deepEqual([old.ok, old.data.exMeta, old.data.bodyWeight], [true, null, null]);
});
