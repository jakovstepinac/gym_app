// Zadnji dan po vježbi za držanje: { [id]: 'YYYY-MM-DD' }.
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizePosture(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([, d]) => typeof d === 'string' && KEY_RE.test(d) && !Number.isNaN(Date.parse(d))));
}

export function daysAgo(day, today) {
  const n = Math.round((Date.parse(today) - Date.parse(day)) / 86400e3);
  return n <= 0 ? 'danas' : n === 1 ? 'jučer' : `prije ${n} d`;
}
