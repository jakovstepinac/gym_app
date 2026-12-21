const LISTS = ['exercises', 'weights', 'workouts', 'photos'];
const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };
const str = v => typeof v === 'string' && v.length > 0;
const VALID = {
  exercises: e => str(e?.id) && str(e.name) && str(e.category),
  weights: w => str(w?.id) && str(w.exerciseId) && typeof w.kg === 'number' && str(w.date),
  workouts: w => str(w?.id) && str(w.date) && Array.isArray(w.entries),
  photos: p => str(p?.id) && str(p.date) && typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:image/'),
};

export function buildBackup(data) {
  return JSON.stringify({ app: 'gym', version: 1, createdAt: new Date().toISOString(), ...data });
}

export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'Datoteka nije ispravna' }; }
  if (!obj || typeof obj !== 'object' || obj.app !== 'gym') return { ok: false, error: 'Ovo nije backup ove aplikacije' };
  if (!LISTS.every(k => Array.isArray(obj[k]))) return { ok: false, error: 'Backup je nepotpun' };
  if (!LISTS.every(k => obj[k].every(VALID[k]))) return { ok: false, error: 'Backup je oštećen – ništa nije promijenjeno' };
  const data = Object.fromEntries(LISTS.map(k => [k, obj[k]]));
  return { ok: true, data };
}

export function exportUserExercises(user) {
  return user
    .map(e => [e.name, LABELS[e.category] ?? e.category, e.instructions].filter(Boolean).join(' — '))
    .join('\n');
}
