// Rekordi i povijest kilaže iz stvarno odrađenih serija (čiste funkcije).

/** Je li serija a bolja od b: veća kilaža, a kod iste više ponavljanja. Bez prijašnje serije nema rekorda. */
export function beats(a, b) {
  if (!a || !b) return false;
  const ka = a.kg ?? 0, kb = b.kg ?? 0;
  return ka !== kb ? ka > kb : a.reps > b.reps;
}

export const bestSet = sets => (sets ?? []).reduce((best, s) => (!best || beats(s, best) ? s : best), null);

export const bestFromWorkouts = (workouts, exerciseId) =>
  bestSet(workouts.flatMap(w => w.entries.filter(e => e.exerciseId === exerciseId).flatMap(e => e.sets)));

/** Vježbe u kojima je ovaj trening bolji od svih prijašnjih. */
export function newRecords(entries, earlier) {
  return entries
    .map(e => ({ exerciseId: e.exerciseId, name: e.name, set: bestSet(e.sets) }))
    .filter(r => beats(r.set, bestFromWorkouts(earlier, r.exerciseId)));
}

/** Broj rekorda u svakom treningu: Map(id treninga -> broj). */
export function recordsByWorkout(workouts) {
  const best = new Map(), out = new Map();
  for (const w of [...workouts].sort((a, b) => a.date.localeCompare(b.date))) {
    let n = 0;
    for (const e of w.entries) {
      const top = bestSet(e.sets), old = best.get(e.exerciseId);
      if (beats(top, old)) n++;
      if (top && (!old || beats(top, old))) best.set(e.exerciseId, top);
    }
    out.set(w.id, n);
  }
  return out;
}

const day = iso => new Date(iso).toDateString();

/**
 * Povijest vježbe po datumu: [{ date, kg, sets? }]. Ručno upisane težine + najteža serija svakog treninga;
 * na dan treninga vrijedi ono što je stvarno odrađeno.
 */
export function exerciseHistory(exerciseId, weights, workouts) {
  const done = workouts.flatMap(w => w.entries
    .filter(e => e.exerciseId === exerciseId && e.sets?.length)
    .map(e => ({ exerciseId, date: w.date, kg: bestSet(e.sets).kg ?? null, sets: e.sets })));
  const trained = new Set(done.filter(p => p.kg != null).map(p => day(p.date)));
  const typed = weights
    .filter(w => w.exerciseId === exerciseId && !trained.has(day(w.date)))
    .map(w => ({ exerciseId, date: w.date, kg: w.kg, weightId: w.id }));
  return [...typed, ...done].sort((a, b) => a.date.localeCompare(b.date));
}

/** Povijest svih vježbi u obliku koji traži weightGains. */
export function trainedWeights(weights, workouts) {
  const ids = new Set([...weights.map(w => w.exerciseId), ...workouts.flatMap(w => w.entries.map(e => e.exerciseId))]);
  return [...ids].flatMap(id => exerciseHistory(id, weights, workouts)).filter(p => p.kg != null);
}
