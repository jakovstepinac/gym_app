import { sortExercises } from './exercises.js';
import { parseKg } from './weights.js';

const fmtKg = kg => (kg == null ? '' : ` @ ${kg} kg`);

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

/** Upisani tekst -> spremljive serije; vježbe bez ijedne ispravne serije otpadaju. */
export function cleanEntries(entries) {
  return entries
    .map(e => ({
      exerciseId: e.exerciseId,
      name: e.name,
      sets: e.sets
        .map(s => ({ reps: parseInt(s.reps, 10), kg: parseKg(s.kg) }))
        .filter(s => Number.isInteger(s.reps) && s.reps > 0),
    }))
    .filter(e => e.sets.length);
}

export function formatSets(sets) {
  if (!sets?.length) return '';
  const same = sets.every(s => s.reps === sets[0].reps && s.kg === sets[0].kg);
  if (same) return `${sets.length}×${sets[0].reps}${fmtKg(sets[0].kg)}`;
  return sets.map(s => `${s.reps}${fmtKg(s.kg)}`).join(', ');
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
