import { MAX_KG } from './weights.js';
import { maxReps } from './workouts.js';
import { normalizeDaily } from './daily.js';
import { normalizeMeta } from './goals.js';
import { normalizePosture } from './posture.js';
import { normalizeBody } from './body.js';

export const BACKUP_VERSION = 1;
const LISTS = ['exercises', 'weights', 'workouts', 'photos'];
const CATS = ['push', 'pull', 'legs'];
const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };
const str = v => typeof v === 'string' && v.length > 0;
const date = v => str(v) && !Number.isNaN(Date.parse(v));
const kg = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_KG;
const set = s => Number.isInteger(s?.reps) && s.reps >= 1 && s.reps <= maxReps(s.unit) && (s.kg === null || kg(s.kg));
const entry = e => str(e?.name) && Array.isArray(e.sets) && e.sets.every(set);
const VALID = {
  exercises: e => str(e?.id) && str(e.name) && CATS.includes(e.category),
  weights: w => str(w?.id) && str(w.exerciseId) && kg(w.kg) && date(w.date),
  workouts: w => str(w?.id) && date(w.date) && (w.day == null || CATS.includes(w.day)) && Array.isArray(w.entries) && w.entries.every(entry),
  photos: p => str(p?.id) && date(p.date) && typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:image/'),
};
// trening u tijeku: serije su još tekst iz polja
const validActive = a => str(a?.id) && date(a.date) && Array.isArray(a.entries) &&
  a.entries.every(e => str(e?.exerciseId) && str(e.name) && Array.isArray(e.sets) && e.sets.every(s => s && typeof s === 'object'));

export function buildBackup(data) {
  return JSON.stringify({ app: 'gym', version: BACKUP_VERSION, createdAt: new Date().toISOString(), ...data });
}

export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'Datoteka nije ispravna' }; }
  if (!obj || typeof obj !== 'object' || obj.app !== 'gym') return { ok: false, error: 'Ovo nije backup ove aplikacije' };
  if (obj.version !== BACKUP_VERSION) return { ok: false, error: 'Nepoznata verzija backupa – ažuriraj aplikaciju' };
  if (!LISTS.every(k => Array.isArray(obj[k]))) return { ok: false, error: 'Backup je nepotpun' };
  const active = obj.activeWorkout ?? null;
  if (!LISTS.every(k => obj[k].every(VALID[k])) || (active && !validActive(active))) {
    return { ok: false, error: 'Backup je oštećen – ništa nije promijenjeno' };
  }
  const data = Object.fromEntries(LISTS.map(k => [k, obj[k]]));
  data.activeWorkout = active;
  data.daily = obj.daily ? normalizeDaily(obj.daily) : null;
  data.exMeta = obj.exMeta ? normalizeMeta(obj.exMeta) : null;
  data.posture = obj.posture ? normalizePosture(obj.posture) : null;
  data.bodyWeight = obj.bodyWeight ? normalizeBody(obj.bodyWeight) : null;
  return { ok: true, data };
}

export function exportUserExercises(user) {
  return user
    .map(e => [e.name, LABELS[e.category] ?? e.category, e.instructions].filter(Boolean).join(' — '))
    .join('\n');
}

const DAY = 24 * 60 * 60 * 1000;
/** Treba li podsjetiti na backup: 30 dana od zadnjeg (prvi put: tjedan dana od prvog podatka); "Kasnije" odgađa 7 dana. */
export function needsBackup({ last, firstData, snooze }, now = new Date()) {
  const age = iso => (date(iso) ? (now - new Date(iso)) / DAY : null);
  const data = age(firstData), done = age(last), later = age(snooze);
  if (data == null || (later != null && later < 7)) return false;
  return done == null ? data >= 7 : done >= 30;
}
