const LISTS = ['exercises', 'weights', 'workouts', 'photos'];
const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };

export function buildBackup(data) {
  return JSON.stringify({ app: 'gym', version: 1, createdAt: new Date().toISOString(), ...data });
}

export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'Datoteka nije ispravna' }; }
  if (!obj || typeof obj !== 'object' || obj.app !== 'gym') return { ok: false, error: 'Ovo nije backup ove aplikacije' };
  if (!LISTS.every(k => Array.isArray(obj[k]))) return { ok: false, error: 'Backup je nepotpun' };
  const data = Object.fromEntries(LISTS.map(k => [k, obj[k]]));
  return { ok: true, data };
}

export function exportUserExercises(user) {
  return user
    .map(e => [e.name, LABELS[e.category] ?? e.category, e.instructions].filter(Boolean).join(' — '))
    .join('\n');
}
