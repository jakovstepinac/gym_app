// Dvije radne težine vježbe: početna (prva serija) i max (najteža serija). Izvode se iz zadnjeg treninga,
// pa se same mijenjaju kad se trening završi, ispravi ili obriše. Ručni upis vrijedi ako je noviji.
import { bestSet } from './records.js';

const STEP = 2.5, SHARE = 0.7;

/** Dok nema treninga: oko 70 % maksimuma, na 2,5 kg. */
export const estimateStart = max => (max ? Math.min(max, Math.max(STEP, Math.round((max * SHARE) / STEP) * STEP)) : null);

const endOf = w => Date.parse(w.date) + (w.duration > 0 ? w.duration * 1000 : 0);
const latest = list => list.reduce((a, b) => (!a || b.date > a.date ? b : a), null);

/**
 * weights: upisi maksimuma te vježbe; typedStart: { kg, date } | null.
 * Vraća { start, max, reps (uz max iz treninga), estimated (početna je samo procjena) }.
 */
export function workingWeights(exerciseId, weights, workouts, typedStart = null) {
  let last = null; // zadnji trening u kojem je vježba rađena s kilažom
  for (const w of workouts) {
    if (last && w.date <= last.w.date) continue;
    const sets = w.entries.find(e => e.exerciseId === exerciseId)?.sets?.filter(s => s.kg > 0);
    if (sets?.length) last = { w, sets };
  }
  const newer = x => x && (!last || (!String(x.id ?? '').startsWith('seed-') && Date.parse(x.date) > endOf(last.w)));
  const typed = latest(weights.filter(w => w.exerciseId === exerciseId));
  const top = last && bestSet(last.sets);
  const max = newer(typed) ? { kg: typed.kg } : top ? { kg: top.kg, reps: top.reps } : { kg: null };
  const known = newer(typedStart) ? typedStart.kg : last ? last.sets[0].kg : null;
  const start = known ?? estimateStart(max.kg);
  return {
    start: start != null && max.kg != null ? Math.min(start, max.kg) : start,
    max: max.kg, reps: max.reps ?? null, estimated: known == null && start != null,
  };
}
