const fmtKg = kg => (kg == null ? '' : ` @ ${kg} kg`);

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
