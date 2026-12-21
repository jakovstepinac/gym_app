export const CATEGORIES = ['push', 'pull', 'legs'];

export function normalizeName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Spaja vježbe iz koda s korisnikovima po imenu. Korisnikov id ostaje (na njega su vezane težine). */
export function mergeExercises(builtin, user) {
  const byName = new Map(builtin.map(b => [normalizeName(b.name), { ...b, source: 'builtin' }]));
  for (const u of user) {
    const key = normalizeName(u.name);
    const b = byName.get(key);
    byName.set(key, {
      instructions: '', mistakes: [],
      ...(b ?? {}),
      ...u,
      mistakes: u.mistakes?.length ? u.mistakes : (b?.mistakes ?? []),
      instructions: u.instructions || b?.instructions || '',
      animation: b?.animation ?? null,
      source: 'user',
    });
  }
  return [...byName.values()];
}

export function validateNewExercise(input, existing, editingId) {
  const name = normalizeName(input.name);
  if (!name) return 'Upiši ime vježbe';
  if (!CATEGORIES.includes(input.category)) return 'Odaberi Push, Pull ili Legs';
  const clash = existing.find(e => normalizeName(e.name) === name && e.id !== editingId);
  if (clash) return 'Vježba s tim imenom već postoji';
  return null;
}
