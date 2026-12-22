import { sortExercises } from './exercises.js';
import { parseKg } from './weights.js';

const fmtKg = kg => (kg == null ? '' : ` @ ${String(kg).replace('.', ',')} kg`);

/** Hrvatski oblik riječi uz broj: plural(n, 'vježba', 'vježbe', 'vježbi'). */
export function plural(n, one, few, many) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

/** Sve vježbe odabranog dana kao prazni unosi; serije se dodaju tek kad korisnik otvori vježbu. */
export function planEntries(exercises, day, workouts) {
  return sortExercises(exercises.filter(e => e.category === day)).map(e => entryFor(e, workouts));
}

export function entryFor(e, workouts) {
  const last = lastResult(workouts, e.id);
  return { exerciseId: e.id, name: e.name, group: e.group ?? null, sets: [], last: last ? formatSets(last.sets) : null };
}

/** Dan treninga = kategorija s najviše odrađenih vježbi (kod izjednačenja: ona prva odrađena). */
export function workoutDay(entries) {
  const count = new Map();
  for (const e of entries) count.set(e.category, (count.get(e.category) ?? 0) + 1);
  let best = null;
  for (const [cat, n] of count) if (best === null || n > count.get(best)) best = cat;
  return best;
}

export function formatDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

const IDLE = 30 * 60e3, MAX_WORKOUT = 12 * 3600e3;
/** Trajanje u sekundama. Ako je "Završi" zaboravljen, računa se do zadnjeg upisa; besmisleno = null. */
export function workoutSeconds(active, now = Date.now()) {
  const end = Number.isFinite(active.lastAt) && now - active.lastAt > IDLE ? active.lastAt : now;
  const ms = end - Date.parse(active.date);
  return ms > 0 && ms <= MAX_WORKOUT ? Math.round(ms / 1000) : null;
}

export function formatMinutes(seconds) {
  const min = Math.max(1, Math.round(seconds / 60)), h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

export const sameSets = (a, b) => {
  const key = list => JSON.stringify(list.map(e => [e.exerciseId, e.sets.map(s => [s.reps, s.kg ?? null])]));
  return key(a) === key(b);
};

/** Upisani tekst -> spremljive serije; vježbe bez ijedne ispravne serije otpadaju. */
export function cleanEntries(entries) {
  return entries
    .map(e => ({
      exerciseId: e.exerciseId,
      name: e.name,
      sets: e.sets
        .filter(s => !s.planned && filled(s.reps) && !setProblem(s))
        .map(s => ({ reps: parseReps(s.reps, s.unit), kg: parseKg(s.kg), ...(s.unit === 's' && { unit: 's' }) })),
    }))
    .filter(e => e.sets.length);
}

export const MAX_REPS = 999, MAX_SECONDS = 3600;
export const maxReps = unit => (unit === 's' ? MAX_SECONDS : MAX_REPS);

/** Ponavljanja: samo cijeli broj 1–999 ("8-10" i "8.7" nisu ispravni); unit 's' = sekunde. */
export function parseReps(text, unit) {
  const s = String(text ?? '').trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= maxReps(unit) ? n : null;
}

const filled = v => String(v ?? '').trim() !== '';

/** Što u seriji ne valja: 'reps', 'kg' ili null. Serija bez ponavljanja još nije upisana i ne smeta. */
export function setProblem(s) {
  if (!filled(s.reps)) return null;
  if (parseReps(s.reps, s.unit) == null) return 'reps';
  if (filled(s.kg) && parseKg(s.kg) == null) return 'kg';
  return null;
}

/** Broj serija koje se ne mogu spremiti (prije cleanEntries). */
export const invalidSets = entries => entries.reduce((n, e) => n + e.sets.filter(s => !s.planned && setProblem(s)).length, 0);

/** Serije od prošlog puta kao tekst za polja; `planned` = još nije odrađena (ne broji se dok nema ✓). */
export const fillFromLast = sets =>
  sets.map(s => ({ reps: String(s.reps), kg: s.kg == null ? '' : String(s.kg).replace('.', ','), ...(s.unit && { unit: s.unit }), planned: true }));

export const countDone = sets => sets.filter(s => !s.planned && parseInt(s.reps, 10) > 0).length;
export const countPlanned = entries => entries.reduce((n, e) => n + e.sets.filter(s => s.planned && filled(s.reps)).length, 0);

export function formatSets(sets) {
  if (!sets?.length) return '';
  const n = s => `${s.reps}${s.unit === 's' ? ' s' : ''}`;
  const same = sets.every(s => s.reps === sets[0].reps && s.kg === sets[0].kg);
  if (same) return `${sets.length}×${n(sets[0])}${fmtKg(sets[0].kg)}`;
  return sets.map(s => `${n(s)}${fmtKg(s.kg)}`).join(', ');
}

/** Najnoviji trening u kojem je vježba imala barem jednu seriju. */
export function lastResult(workouts, exerciseId) {
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  for (const w of sorted) {
    const entry = w.entries.find(e => e.exerciseId === exerciseId && e.sets?.length);
    if (entry) return { date: w.date, sets: entry.sets };
  }
  return null;
}
