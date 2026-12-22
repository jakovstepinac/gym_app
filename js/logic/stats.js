// Statistika treninga i težina (čiste funkcije, sve po lokalnom vremenu).
import { recordsByWorkout } from './records.js';
import { plural } from './workouts.js';

export function weekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
const weekKey = date => weekStart(date).getTime();
// ponedjeljak prethodnog tjedna (3 dana unatrag pa na ponedjeljak – sigurno i preko promjene ljetnog vremena)
const prevWeek = monday => weekStart(new Date(monday.getTime() - 3 * 24 * 3600e3));
const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

export const monthCount = (workouts, now = new Date()) =>
  workouts.filter(w => sameMonth(new Date(w.date), now)).length;

/** Broj uzastopnih tjedana s barem jednim treningom; tekući tjedan smije biti prazan (još traje). */
export function weekStreak(workouts, now = new Date()) {
  const weeks = new Set(workouts.map(w => weekKey(w.date)));
  let cur = weekStart(now);
  if (!weeks.has(cur.getTime())) cur = prevWeek(cur);
  let n = 0;
  while (weeks.has(cur.getTime())) { n++; cur = prevWeek(cur); }
  return n;
}

/** Zadnjih n tjedana (najstariji prvi): [{ start: Date, count }] */
export function weeklyCounts(workouts, now = new Date(), n = 8) {
  const counts = new Map();
  for (const w of workouts) { const k = weekKey(w.date); counts.set(k, (counts.get(k) ?? 0) + 1); }
  const out = [];
  let start = weekStart(now);
  for (let i = 0; i < n; i++) {
    out.unshift({ start, count: counts.get(start.getTime()) ?? 0 });
    start = prevWeek(start);
  }
  return out;
}

export function splitCounts(workouts) {
  const out = { push: 0, pull: 0, legs: 0 };
  for (const w of workouts) if (w.day in out) out[w.day]++;
  return out;
}

export const setsInMonth = (workouts, now = new Date()) =>
  workouts.filter(w => sameMonth(new Date(w.date), now))
    .reduce((s, w) => s + w.entries.reduce((t, e) => t + e.sets.length, 0), 0);

/** Napredak težine po vježbi: prvi -> zadnji upis, samo promijenjene, najveći porast prvi. */
export function weightGains(exercises, weights) {
  const byEx = new Map();
  for (const w of weights) {
    if (w.kg == null) continue;
    (byEx.get(w.exerciseId) ?? byEx.set(w.exerciseId, []).get(w.exerciseId)).push(w);
  }
  const out = [];
  for (const ex of exercises) {
    const list = byEx.get(ex.id);
    if (!list || list.length < 2) continue;
    list.sort((a, b) => a.date.localeCompare(b.date));
    const from = list[0].kg, to = list.at(-1).kg;
    if (from === to) continue;
    const diff = Math.round((to - from) * 100) / 100;
    out.push({ id: ex.id, name: ex.name, from, to, diff, pct: from ? Math.round((diff / from) * 1000) / 10 : null });
  }
  return out.sort((a, b) => b.pct - a.pct || b.diff - a.diff);
}

/** Najviše max točaka za graf (prva i zadnja uvijek ostaju). */
export function thinPoints(list, max = 60) {
  if (list.length <= max) return list;
  const step = (list.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => list[Math.round(i * step)]);
}

/** Pregled jednog mjeseca (month 0–11); toDay = samo do tog dana u mjesecu, za poštenu usporedbu. */
export function monthSummary(workouts, dailyDays, year, month, toDay = 31) {
  const inMonth = d => d.getFullYear() === year && d.getMonth() === month && d.getDate() <= toDay;
  const list = workouts.filter(w => inMonth(new Date(w.date)));
  const records = recordsByWorkout(workouts);
  const times = list.map(w => w.duration).filter(n => Number.isFinite(n) && n > 0);
  const sum = a => a.reduce((x, y) => x + y, 0);
  return {
    workouts: list.length,
    sets: sum(list.flatMap(w => w.entries.map(e => e.sets.length))),
    records: sum(list.map(w => records.get(w.id))),
    avgSeconds: times.length ? Math.round(sum(times) / times.length) : null,
    dailyDays: [...dailyDays].filter(k => { const [y, m, d] = k.split('-').map(Number); return inMonth(new Date(y, m - 1, d)); }).length,
  };
}

/** Prije koliko dana je rađena koja skupina (null = nikad). categoryOf(exerciseId) -> kategorija. */
export function lastTrained(workouts, categoryOf, now = new Date()) {
  const midnight = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const out = { push: null, pull: null, legs: null };
  for (const w of workouts) {
    const days = Math.max(0, Math.round((midnight(now) - midnight(new Date(w.date))) / 864e5));
    for (const cat of new Set(w.entries.map(e => categoryOf(e.exerciseId) ?? w.day))) {
      if (cat in out && (out[cat] == null || days < out[cat])) out[cat] = days;
    }
  }
  return out;
}

export const agoText = n => (n == null ? 'još nije' : n === 0 ? 'danas' : n === 1 ? 'jučer' : `prije ${n} ${plural(n, 'dan', 'dana', 'dana')}`);
