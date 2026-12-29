// Dvije radne težine vježbe: max (najteža serija zadnjeg treninga) i početna, koja se računa iz najbolje serije.
// Izvode se iz treninga, pa se same mijenjaju kad se trening završi, ispravi ili obriše. Ručni upis vrijedi ako je noviji.
import { bestSet } from './records.js';

export const STEP = 2.5; // korak kilaže; bučice imaju svoj (ex.step)
const SHARE = 0.7, REPS = 10, SPARE = 3, MAX_REPS = 15; // cilj: 10 ponavljanja i još 3 u rezervi

const round = (kg, step) => Math.max(step, Math.round(kg / step) * step);

/** Dok nema treninga: oko 70 % maksimuma. */
export const estimateStart = (max, step = STEP) => (max ? Math.min(max, round(max * SHARE, step)) : null);

/** Procjena najveće kilaže za jedno ponavljanje (Epley); iznad 15 ponavljanja formula više nije pouzdana. */
const oneRep = s => s.kg * (1 + Math.min(s.reps, MAX_REPS) / 30);
const comfortable = sets => Math.max(...sets.map(oneRep)) / (1 + (REPS + SPARE) / 30);

const endOf = w => Date.parse(w.date) + (w.duration > 0 ? w.duration * 1000 : 0);
const latest = list => list.reduce((a, b) => (!a || b.date > a.date ? b : a), null);

/**
 * weights: upisi maksimuma te vježbe; typedStart: { kg, date } | null.
 * Vraća { start, max, reps (uz max iz treninga), estimated (nema treninga, gruba procjena), typed (početna upisana ručno) }.
 */
export function workingWeights(exerciseId, weights, workouts, typedStart = null, step = STEP) {
  let last = null; // zadnji trening u kojem je vježba rađena s kilažom
  for (const w of workouts) {
    if (last && w.date <= last.w.date) continue;
    const sets = w.entries.find(e => e.exerciseId === exerciseId)?.sets?.filter(s => s.kg > 0);
    if (sets?.length) last = { w, sets };
  }
  const newer = x => x && (!last || (!String(x.id ?? '').startsWith('seed-') && Date.parse(x.date) > endOf(last.w)));
  const entry = latest(weights.filter(w => w.exerciseId === exerciseId));
  const top = last && bestSet(last.sets);
  const max = newer(entry) ? { kg: entry.kg } : top ? { kg: top.kg, reps: top.reps } : { kg: null };
  const typed = !!newer(typedStart);
  // ručno promijenjen max povuče i izračunatu početnu u istom omjeru
  const start = typed ? typedStart.kg
    : last && max.kg ? round(comfortable(last.sets) * (max.kg / top.kg), step)
      : estimateStart(max.kg, step);
  return {
    start: start != null && max.kg != null ? Math.min(start, max.kg) : start,
    max: max.kg, reps: max.reps ?? null, estimated: !typed && !last && start != null, typed,
  };
}
