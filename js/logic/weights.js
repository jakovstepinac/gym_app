export const MAX_KG = 1000;

/** Kilaža kao tekst za polje: 22.5 -> '22,5'. */
export const kgText = kg => (kg == null ? '' : String(kg).replace('.', ','));

export function parseKg(text) {
  // prihvaća "60", "62,5", "60,", ",5", "60 kg"; najviše 1000 kg
  const s = String(text ?? '').trim().replace(/\s*kg$/i, '').replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const kg = Math.round(Number(s) * 100) / 100;
  return kg <= MAX_KG ? kg : null;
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
  return kg == null ? '—' : `${String(kg).replace('.', ',')} kg`;
}
