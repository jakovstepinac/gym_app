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

export function formatKg(kg) {
  return kg == null ? '—' : `${kg} kg`;
}
