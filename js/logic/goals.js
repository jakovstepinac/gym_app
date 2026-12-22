// Bilješka i cilj uz vježbu te prijedlog veće težine (čiste funkcije).
import { fillFromLast } from './workouts.js';
import { MAX_KG } from './weights.js';

const NOTE_MAX = 200, STEP = 2.5;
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
export function suggestKg(sets, goal) {
  const top = topKg(sets ?? []);
  if (!goal || !top) return null;
  const reached = sets.filter(s => s.kg === top && s.reps >= goal.reps).length;
  const next = Math.round((top + STEP) * 100) / 100;
  return reached >= goal.sets && next <= MAX_KG ? next : null;
}

export function fillSuggested(sets, goal, kg) {
  const top = topKg(sets);
  return fillFromLast(sets.map(s => (s.kg === top ? { reps: goal.reps, kg } : s)));
}

/** { [exerciseId]: { note, goal } } – prazno i neispravno se izbacuje. */
export function normalizeMeta(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, m] of Object.entries(raw)) {
    const note = typeof m?.note === 'string' ? m.note.trim().slice(0, NOTE_MAX) : '';
    const goal = validGoal(m?.goal);
    if (note || goal) out[id] = { note, goal };
  }
  return out;
}
