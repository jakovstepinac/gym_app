import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY, dayKey, addDays, completeDays, streak, week, parseTarget, formatTarget, normalizeDaily, toggleDone, CATALOG, idsOn, setPlan, restedDays, normalizeTimer, timerLeft } from '../js/logic/daily.js';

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
  assert.deepEqual(d.targets, all(CATALOG.map(x => [x.id, x.target])));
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

test('one rest day a week keeps the streak but is not counted', () => {
  const R = { restDay: true };
  const d = (...n) => new Set(n.map(x => '2026-12-' + String(x).padStart(2, '0')));
  // 14.12. i 21.12. su ponedjeljci
  assert.deepEqual(streak(d(14, 15, 17, 18, 19, 20, 21), '2026-12-21', R), { current: 7, best: 7, todayDone: true });
  assert.equal(streak(d(14, 15, 18, 19), '2026-12-19', R).current, 2); // dva slobodna u istom tjednu
  assert.equal(streak(d(14, 15, 16, 17, 18, 19, 22), '2026-12-22', R).current, 7); // nedjelja i ponedjeljak: dva tjedna
  assert.equal(streak(d(21), '2026-12-23', R).current, 1); // jučer slobodno, danas još traje
  assert.equal(streak(d(21), '2026-12-24', R).current, 0);
  assert.equal(streak(d(14, 15, 17), '2026-12-17').current, 1); // isključeno
  assert.deepEqual(streak(d(1, 3, 5, 21), '2026-12-21', R), { current: 1, best: 2, todayDone: true });
  assert.deepEqual([...restedDays(d(14, 15, 17), '2026-12-17')], ['2026-12-16']);
  assert.deepEqual([...restedDays(d(17), '2026-12-17')], []); // prije početka nema odmora
});

test('changing the exercises never changes past days', () => {
  let data = normalizeDaily({ log: { '2026-12-20': ['sklekovi', 'plank', 'zgibovi'], '2026-12-21': ['sklekovi', 'plank'] } });
  assert.equal(data.restDay, true);
  data = setPlan(data, '2026-12-22', ['sklekovi', 'cucnjevi']);
  data.log['2026-12-22'] = ['sklekovi', 'cucnjevi'];
  assert.deepEqual(idsOn(data, '2026-12-21'), ['sklekovi', 'plank', 'zgibovi']);
  assert.deepEqual([...completeDays(data.log, k => idsOn(data, k))], ['2026-12-20', '2026-12-22']);
  data = setPlan(data, '2026-12-22', ['plank']); // isti dan: zamijeni
  assert.equal(data.plan.length, 2);
  assert.deepEqual(idsOn(normalizeDaily(JSON.parse(JSON.stringify(data))), '2027-01-01'), ['plank']);
  assert.deepEqual(idsOn(normalizeDaily({ plan: [{ from: 'x', ids: [] }, { from: '2026-12-01', ids: ['nema'] }] }), '2026-12-22'), ids);
});

test('plank timer survives closing', () => {
  const T = 1_800_000_000_000, base = { id: 'plank', day: '2026-12-22', total: 60, left: 60_000 };
  const run = normalizeTimer({ ...base, startedAt: T }, '2026-12-22');
  assert.equal(timerLeft(run, T + 20_000), 40_000);
  assert.equal(timerLeft(run, T + 90_000), 0);
  assert.equal(timerLeft(normalizeTimer({ ...base, left: 15_000, startedAt: null }, '2026-12-22'), T), 15_000); // pauza
  assert.equal(normalizeTimer({ ...base, startedAt: T }, '2026-12-23'), null);
  for (const bad of [null, {}, { ...base, id: 'sklekovi', startedAt: T }, { ...base, left: 99_000, startedAt: T }, { ...base, startedAt: 'x' }]) assert.equal(normalizeTimer(bad, '2026-12-22'), null);
});

import { gymDays, dailyAsExercises } from '../js/logic/daily.js';
import { cleanEntries, formatSets, setProblem } from '../js/logic/workouts.js';
test('a gym day keeps the streak going', () => {
  const done = new Set(['2026-12-20', '2026-12-22', ...gymDays([{ date: '2026-12-21T12:00:00' }])]);
  assert.equal(streak(done, '2026-12-22').current, 3);
});

test('chosen daily exercises become workout exercises of their category', () => {
  const list = dailyAsExercises(normalizeDaily(null), '2026-12-22');
  assert.deepEqual(list.map(e => [e.id, e.category]), [['daily-sklekovi', 'push'], ['daily-plank', 'legs'], ['daily-zgibovi', 'pull']]);
  assert.equal(list[1].target, 60);
});

test('timed sets keep their unit and allow more than 200 seconds', () => {
  const s = { reps: '240', kg: '', unit: 's' };
  assert.equal(setProblem(s), null);
  assert.equal(setProblem({ reps: '1000', kg: '' }), 'reps');
  const [e] = cleanEntries([{ exerciseId: 'daily-plank', name: 'Plank', sets: [s] }]);
  assert.deepEqual(e.sets, [{ reps: 240, kg: null, unit: 's' }]);
  assert.equal(formatSets(e.sets), '1×240 s');
});

test('every goal the challenge accepts can be logged in a workout', () => {
  for (const ex of CATALOG) for (const t of ['1', '5', '201', '999', '3600']) {
    if (parseTarget(ex, t) != null) assert.equal(setProblem({ reps: t, kg: '', unit: ex.unit }), null, `${ex.id} ${t}`);
  }
});
