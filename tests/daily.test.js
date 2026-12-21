import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY, dayKey, addDays, completeDays, streak, week, parseTarget, formatTarget, normalizeDaily, toggleDone } from '../js/logic/daily.js';

const ids = DAILY.map(d => d.id);
const all = Object.fromEntries;

test('default daily exercises', () => {
  assert.deepEqual(ids, ['sklekovi', 'plank', 'zgibovi']);
  assert.equal(DAILY.find(d => d.id === 'plank').unit, 's');
});

test('dayKey uses the local calendar day', () => {
  assert.equal(dayKey(new Date(2026, 11, 21, 23, 59)), '2026-12-21');
  assert.equal(dayKey(new Date(2026, 11, 22, 0, 1)), '2026-12-22');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-03-29', 1), '2026-03-30'); // promjena sata
});

test('a day counts only when every exercise is done', () => {
  const log = { '2026-12-20': ids, '2026-12-21': ['sklekovi', 'plank'] };
  assert.deepEqual([...completeDays(log, ids)], ['2026-12-20']);
});

test('streak: today done, still alive from yesterday, broken by a gap', () => {
  const days = keys => new Set(keys);
  assert.deepEqual(streak(days(['2026-12-19', '2026-12-20', '2026-12-21']), '2026-12-21'), { current: 3, best: 3, todayDone: true });
  // danas još nije odrađeno: streak od jučer vrijedi
  assert.deepEqual(streak(days(['2026-12-19', '2026-12-20']), '2026-12-21'), { current: 2, best: 2, todayDone: false });
  // propušten jučerašnji dan
  assert.deepEqual(streak(days(['2026-12-18', '2026-12-19']), '2026-12-21'), { current: 0, best: 2, todayDone: false });
  assert.deepEqual(streak(days(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-21']), '2026-12-21'), { current: 1, best: 4, todayDone: true });
  assert.deepEqual(streak(days([]), '2026-12-21'), { current: 0, best: 0, todayDone: false });
  // preko nove godine
  assert.equal(streak(days(['2026-12-31', '2027-01-01']), '2027-01-01').current, 2);
});

test('week runs Monday to Sunday around today', () => {
  const w = week(new Set(['2026-12-21', '2026-12-22']), '2026-12-23'); // srijeda
  assert.deepEqual(w.map(d => d.label), ['P', 'U', 'S', 'Č', 'P', 'S', 'N']);
  assert.deepEqual(w.map(d => d.done), [true, true, false, false, false, false, false]);
  assert.equal(w.findIndex(d => d.isToday), 2);
  assert.equal(w[6].future, true);
  assert.equal(w[0].key, '2026-12-21');
});

test('targets', () => {
  const reps = DAILY[0], plank = DAILY[1];
  assert.equal(parseTarget(reps, '25'), 25);
  assert.equal(parseTarget(reps, '0'), null);
  assert.equal(parseTarget(reps, '2.5'), null);
  assert.equal(parseTarget(reps, '1000'), null);
  assert.equal(parseTarget(plank, '90'), 90);
  assert.equal(parseTarget(plank, '1:30'), 90);
  assert.equal(parseTarget(plank, '2'), null); // prekratko
  assert.equal(formatTarget(reps, 20), '20 ponavljanja');
  assert.equal(formatTarget(reps, 1), '1 ponavljanje');
  assert.equal(formatTarget(reps, 3), '3 ponavljanja');
  assert.equal(formatTarget(plank, 60), '1:00 min');
  assert.equal(formatTarget(plank, 45), '45 s');
});

test('normalizeDaily repairs or rejects stored data', () => {
  const d = normalizeDaily(null);
  assert.deepEqual(d.targets, all(DAILY.map(x => [x.id, x.target])));
  assert.deepEqual(d.log, {});
  const kept = normalizeDaily({ targets: { sklekovi: 30, plank: 'puno' }, log: { '2026-12-21': ['plank', 'nepoznato'], 'jučer': ['plank'] } });
  assert.equal(kept.targets.sklekovi, 30);
  assert.equal(kept.targets.plank, 60);
  assert.deepEqual(kept.log, { '2026-12-21': ['plank'] });
  assert.equal(normalizeDaily('<b>').log && true, true);
});

test('toggleDone ticks and unticks for a day', () => {
  let log = {};
  log = toggleDone(log, '2026-12-21', 'plank');
  assert.deepEqual(log, { '2026-12-21': ['plank'] });
  log = toggleDone(log, '2026-12-21', 'sklekovi');
  log = toggleDone(log, '2026-12-21', 'plank');
  assert.deepEqual(log, { '2026-12-21': ['sklekovi'] });
  log = toggleDone(log, '2026-12-21', 'sklekovi');
  assert.deepEqual(log, {});
});
