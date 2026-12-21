// Dnevni izazov za doma: dan se računa kad su odrađene sve vježbe; streak = dani zaredom.
import { plural } from './workouts.js';

export const DAILY = [
  { id: 'sklekovi', name: 'Sklekovi', unit: 'reps', target: 20, anim: 'sklekovi' },
  { id: 'plank', name: 'Plank', unit: 's', target: 60, anim: 'plank' },
  { id: 'zgibovi', name: 'Zgibovi', unit: 'reps', target: 8, anim: 'zgibovi' },
];
const IDS = DAILY.map(d => d.id);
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

/** Dani u kojima je odrađeno sve. */
export function completeDays(log, ids = IDS) {
  return new Set(Object.keys(log).filter(k => ids.every(id => log[k].includes(id))).sort());
}

export function streak(done, today) {
  const todayDone = done.has(today);
  let current = 0;
  for (let k = todayDone ? today : addDays(today, -1); done.has(k); k = addDays(k, -1)) current++;
  let best = 0, run = 0, prev = null;
  for (const k of [...done].sort()) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return { current, best, todayDone };
}

/** Tjedan (pon–ned) u kojem je danas. */
export function week(done, today) {
  const [y, m, d] = today.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 0 = ponedjeljak
  const monday = addDays(today, -dow);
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
  for (const ex of DAILY) {
    const t = obj.targets?.[ex.id];
    targets[ex.id] = Number.isInteger(t) && parseTarget(ex, String(t)) === t ? t : ex.target;
  }
  const log = {};
  for (const [k, v] of Object.entries(obj.log && typeof obj.log === 'object' ? obj.log : {})) {
    if (!KEY_RE.test(k) || !Array.isArray(v)) continue;
    const ok = [...new Set(v.filter(id => IDS.includes(id)))];
    if (ok.length) log[k] = ok;
  }
  return { targets, log };
}

export function toggleDone(log, key, id) {
  const cur = log[key] ?? [];
  const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
  const out = { ...log };
  if (next.length) out[key] = next; else delete out[key];
  return out;
}
