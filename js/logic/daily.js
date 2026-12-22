// Dnevni izazov za doma: dan se računa kad su odrađene sve vježbe; streak = dani zaredom.
import { plural } from './workouts.js';

export const DAILY = [
  { id: 'sklekovi', name: 'Sklekovi', unit: 'reps', target: 20, anim: 'sklekovi', category: 'push' },
  { id: 'plank', name: 'Plank', unit: 's', target: 60, anim: 'plank', category: 'legs' },
  { id: 'zgibovi', name: 'Zgibovi', unit: 'reps', target: 8, anim: 'zgibovi', category: 'pull' },
];
/** Sve što se može odabrati; zadano su prve tri. */
export const CATALOG = [...DAILY,
  { id: 'trbusnjaci', name: 'Trbušnjaci', unit: 'reps', target: 20, anim: 'trbusnjaci', category: 'legs' },
  { id: 'cucnjevi', name: 'Čučnjevi', unit: 'reps', target: 25, anim: 'cucnjevi', category: 'legs' },
  { id: 'iskoraci', name: 'Iskoraci', unit: 'reps', target: 20, anim: 'iskoraci-doma', category: 'legs' },
];
const DEFAULT_IDS = DAILY.map(d => d.id);
const IDS = CATALOG.map(d => d.id);
const FIRST = '2000-01-01';
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const pad = n => String(n).padStart(2, '0');
/** Lokalni kalendarski dan 'YYYY-MM-DD' (ne UTC – inače bi se dan mijenjao u 1 ujutro). */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Dan +/- n (računa u UTC-u pa promjena sata ne smeta). */
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Dani u kojima je odrađeno sve. ids: popis ili funkcija (dan) => popis koji je tada vrijedio. */
export function completeDays(log, ids = DEFAULT_IDS) {
  const on = typeof ids === 'function' ? ids : () => ids;
  return new Set(Object.keys(log).filter(k => on(k).every(id => log[k].includes(id))).sort());
}

/** Dani s treningom u teretani: izazov se tada preskače, a dan se računa u streak. */
export const gymDays = workouts => new Set(workouts.map(w => dayKey(new Date(w.date))));

/** Odabrane vježbe izazova kao vježbe za trening (sklekovi uz Push, zgibovi uz Pull...). */
export const dailyAsExercises = (data, today) => idsOn(data, today).map(id => CATALOG.find(e => e.id === id))
  .map(e => ({ id: `daily-${e.id}`, name: e.name, category: e.category, animation: e.anim, unit: e.unit, target: data.targets[e.id] }));
export const dailyCategory = id => CATALOG.find(e => `daily-${e.id}` === id)?.category;

/** Vježbe koje su vrijedile na taj dan. */
export const idsOn = (data, key) => data.plan.findLast(p => p.from <= key)?.ids ?? DEFAULT_IDS;

/** Novi izbor vježbi vrijedi od danas; prošli dani ostaju kakvi su bili. */
export function setPlan(data, today, ids) {
  const plan = data.plan.filter(p => p.from < today);
  if (String(plan.at(-1)?.ids) !== String(ids)) plan.push({ from: today, ids });
  return { ...data, plan };
}

function mondayOf(key) {
  const [y, m, d] = key.split('-').map(Number);
  return addDays(key, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
}

/** Unatrag od danas: odrađeni dani, uz (opcionalno) jedan slobodan dan po tjednu pon–ned. */
function walkBack(done, today, restDay) {
  const first = [...done].reduce((a, b) => (a < b ? a : b), today);
  const rested = [];
  let current = 0, pending = [], usedWeek = null;
  for (let k = done.has(today) ? today : addDays(today, -1); k >= first; k = addDays(k, -1)) {
    if (done.has(k)) { current++; rested.push(...pending); pending = []; continue; }
    const wk = mondayOf(k);
    if (!restDay || wk === usedWeek) break;
    usedWeek = wk;
    pending.push(k);
  }
  return { current, rested };
}

/** Slobodni dani koji su "sačuvali" trenutačni streak. */
export const restedDays = (done, today) => new Set(walkBack(done, today, true).rested);

export function streak(done, today, { restDay = false } = {}) {
  const keys = [...done].sort();
  let best = 0;
  if (keys.length) {
    // klizni prozor: najviše jedan propušten dan po tjednu
    let run = [], miss = null;
    for (let k = keys[0]; k <= keys.at(-1); k = addDays(k, 1)) {
      if (done.has(k)) { run.push(k); best = Math.max(best, run.length); continue; }
      const wk = mondayOf(k);
      if (!restDay) run = [];
      else if (miss?.wk === wk) { const from = miss.k; run = run.filter(x => x > from); }
      miss = { wk, k };
    }
  }
  return { current: walkBack(done, today, restDay).current, best, todayDone: done.has(today) };
}

/** Tjedan (pon–ned) u kojem je danas. */
export function week(done, today) {
  const monday = mondayOf(today);
  return ['P', 'U', 'S', 'Č', 'P', 'S', 'N'].map((label, i) => {
    const key = addDays(monday, i);
    return { key, label, done: done.has(key), isToday: key === today, future: key > today };
  });
}

const LIMITS = { reps: [1, 999], s: [5, 3600] };

/** Cilj iz upisa: ponavljanja = cijeli broj; plank = sekunde ili "1:30". */
export function parseTarget(ex, text) {
  const s = String(text ?? '').trim();
  let n = null;
  if (/^\d+$/.test(s)) n = Number(s);
  else if (ex.unit === 's' && /^\d+:\d{2}$/.test(s)) { const [mm, ss] = s.split(':').map(Number); if (ss < 60) n = mm * 60 + ss; }
  const [lo, hi] = LIMITS[ex.unit];
  return n != null && n >= lo && n <= hi ? n : null;
}

export const formatSeconds = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;

export function formatTarget(ex, n) {
  if (ex.unit === 's') return n >= 60 ? `${formatSeconds(n)} min` : `${n} s`;
  return `${n} ${plural(n, 'ponavljanje', 'ponavljanja', 'ponavljanja')}`;
}

/** Spremljeni podaci -> ispravan oblik (nepoznato i oštećeno se izbacuje). */
export function normalizeDaily(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const targets = {};
  for (const ex of CATALOG) {
    const t = obj.targets?.[ex.id];
    targets[ex.id] = Number.isInteger(t) && parseTarget(ex, String(t)) === t ? t : ex.target;
  }
  const log = {};
  for (const [k, v] of Object.entries(obj.log && typeof obj.log === 'object' ? obj.log : {})) {
    if (!KEY_RE.test(k) || !Array.isArray(v)) continue;
    const ok = [...new Set(v.filter(id => IDS.includes(id)))];
    if (ok.length) log[k] = ok;
  }
  const plan = (Array.isArray(obj.plan) ? obj.plan : [])
    .map(p => ({ from: p?.from, ids: Array.isArray(p?.ids) ? IDS.filter(id => p.ids.includes(id)) : [] }))
    .filter(p => KEY_RE.test(p.from) && p.ids.length)
    .sort((a, b) => a.from.localeCompare(b.from));
  if (plan[0]?.from !== FIRST) plan.unshift({ from: FIRST, ids: DEFAULT_IDS });
  return { targets, log, plan, restDay: obj.restDay !== false };
}

export function toggleDone(log, key, id) {
  const cur = log[key] ?? [];
  const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
  const out = { ...log };
  if (next.length) out[key] = next; else delete out[key];
  return out;
}

/** Štoperica: { id, day, total (s), left (ms), startedAt | null = pauza }; startedAt čuva vrijeme i kad je aplikacija zatvorena. */
export function normalizeTimer(t, today) {
  const ex = CATALOG.find(e => e.id === t?.id && e.unit === 's');
  if (!ex || t.day !== today || !(t.total > 0) || !(t.left >= 0) || t.left > t.total * 1000) return null;
  if (t.startedAt !== null && !Number.isFinite(t.startedAt)) return null;
  return { id: t.id, day: t.day, total: t.total, left: t.left, startedAt: t.startedAt };
}
export const timerLeft = (t, now = Date.now()) =>
  Math.min(t.left, Math.max(0, t.startedAt ? t.left - (now - t.startedAt) : t.left));
