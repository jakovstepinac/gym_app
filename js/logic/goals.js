// Bilješka i cilj uz vježbu te prijedlog veće težine (čiste funkcije).
import { fillFromLast } from './workouts.js';
import { MAX_KG } from './weights.js';
import { STEP } from './working.js';

const NOTE_MAX = 200;
const inRange = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;
const validGoal = g => (inRange(g?.sets, 10) && inRange(g?.reps, 100) ? { sets: g.sets, reps: g.reps } : null);

/** Upis cilja: null = bez cilja, undefined = neispravno. */
export function parseGoal(setsText, repsText) {
  const a = String(setsText ?? '').trim(), b = String(repsText ?? '').trim();
  if (!a && !b) return null;
  if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) return undefined;
  return validGoal({ sets: Number(a), reps: Number(b) }) ?? undefined;
}

const topKg = sets => Math.max(0, ...sets.map(s => s.kg ?? 0));

/** Veća težina ako je na radnoj (najvećoj) težini odrađeno barem onoliko serija i ponavljanja koliko traži cilj. */
export function suggestKg(sets, goal, step = STEP) {
  const top = topKg(sets ?? []);
  if (!goal || !top) return null;
  const reached = sets.filter(s => s.kg === top && s.reps >= goal.reps).length;
  const next = step === STEP ? Math.round((top + STEP) * 100) / 100 : (Math.floor(top / step) + 1) * step; // bučice: prva sljedeća
  return reached >= goal.sets && next <= MAX_KG ? next : null;
}

export function fillSuggested(sets, goal, kg) {
  const top = topKg(sets);
  return fillFromLast(sets.map(s => (s.kg === top ? { reps: goal.reps, kg } : s)));
}

/** { [exerciseId]: { note, goal, start? } }; start = ručno upisana početna težina – prazno i neispravno se izbacuje. */
const validStart = s => (typeof s?.kg === 'number' && s.kg >= 0 && s.kg <= MAX_KG && !Number.isNaN(Date.parse(s.date)) ? { kg: s.kg, date: s.date } : null);
export function normalizeMeta(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, m] of Object.entries(raw)) {
    const note = typeof m?.note === 'string' ? m.note.trim().slice(0, NOTE_MAX) : '';
    const goal = validGoal(m?.goal);
    const start = validStart(m?.start);
    if (note || goal || start) out[id] = { note, goal, ...(start && { start }) };
  }
  return out;
}
