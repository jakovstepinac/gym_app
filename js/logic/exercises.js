export const CATEGORIES = ['push', 'pull', 'legs'];
export const GROUPS = {
  push: ['Prsa', 'Ramena', 'Triceps'],
  pull: ['Leđa', 'Biceps', 'Podlaktica', 'Držanje'],
  legs: ['Noge', 'Trbuh'],
  home: ['Bez opreme', 'Švedske ljestve', 'Bučice'], // držanje, za doma – nije dan treninga
};
export const OWN_GROUP = 'Moje vježbe';

export function sortExercises(list) {
  return [...list].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.name.localeCompare(b.name, 'hr'));
}

/** Vježbe jedne kategorije po podgrupama, u redoslijedu iz GROUPS; vlastite (bez grupe) na kraju. */
export function groupExercises(merged, category) {
  const inCat = sortExercises(merged.filter(e => e.category === category));
  const order = [...GROUPS[category], OWN_GROUP];
  return order
    .map(group => ({ group, items: inCat.filter(e => (GROUPS[category].includes(e.group) ? e.group : OWN_GROUP) === group) }))
    .filter(g => g.items.length);
}

/** Vježbe s istim `variant` spoji u jednu stavku { id, name, animation, variants } na mjestu prve; sama vježba ostaje kakva je. */
export function stackVariants(groups) {
  const by = new Map();
  for (const e of groups.flatMap(g => g.items)) if (e.variant) by.set(e.variant, [...(by.get(e.variant) ?? []), e]);
  const place = e => {
    const v = by.get(e.variant);
    if (!v || v.length < 2) return [e];
    return v[0] === e ? [{ id: `skup-${normalizeName(e.variant)}`, name: e.variant, animation: v.find(x => x.animation)?.animation, variants: v }] : [];
  };
  return groups.map(g => ({ ...g, items: g.items.flatMap(place) })).filter(g => g.items.length);
}

export function normalizeName(name) {
  return String(name ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Spaja vježbe iz koda s korisnikovima po imenu. Korisnikov id ostaje (na njega su vezane težine). */
export function mergeExercises(builtin, user) {
  const byName = new Map(builtin.map((b, i) => [normalizeName(b.name), { order: i, ...b, source: 'builtin' }]));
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
