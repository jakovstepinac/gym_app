export function parseKg(text) {
  const s = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 100) / 100;
}

export function stepKg(kg, delta) {
  return Math.max(0, Math.round(((kg ?? 0) + delta) * 100) / 100);
}

export function currentKg(entries) {
  if (!entries?.length) return null;
  return [...entries].sort((a, b) => b.date.localeCompare(a.date))[0].kg;
}

/** Početne težine iz popisa vježbi – samo za vježbe koje još nemaju nijednu težinu. */
export function seedWeights(exercises, existing, date) {
  const has = new Set(existing.map(w => w.exerciseId));
  return exercises
    .filter(e => e.kg != null && !has.has(e.id))
    .map(e => ({ id: `seed-${e.id}`, exerciseId: e.id, kg: e.kg, date }));
}

export function formatKg(kg) {
  return kg == null ? '—' : `${kg} kg`;
}
