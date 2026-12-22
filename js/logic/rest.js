// Odmor između serija. Sprema se VRIJEME ZAVRŠETKA, pa odbrojavanje preživi zatvaranje aplikacije.
export const REST_OPTIONS = [0, 60, 90, 120, 150, 180]; // sekunde; 0 = isključeno
const DEFAULT = 90;
const KEEP_MS = 10 * 60 * 1000; // koliko dugo nakon isteka još ima smisla javiti "gotovo"

export const startRest = (secs, now = Date.now()) => ({ endsAt: now + secs * 1000, total: secs });

/** Preostale sekunde (0 = gotovo). */
export const restLeft = (rest, now = Date.now()) => Math.max(0, Math.ceil((rest.endsAt - now) / 1000));

export const extendRest = (rest, secs, now = Date.now()) =>
  ({ endsAt: Math.max(rest.endsAt, now) + secs * 1000, total: rest.total + secs });

/** Spremljeni odmor -> ispravan ili null (oštećen, prestar, ili je sat mobitela pomaknut unatrag). */
export function normalizeRest(raw, now = Date.now()) {
  if (!raw || !Number.isFinite(raw.endsAt) || !Number.isFinite(raw.total) || raw.total <= 0) return null;
  const left = raw.endsAt - now;
  if (left > raw.total * 1000 + 1000 || left < -KEEP_MS) return null;
  return { endsAt: raw.endsAt, total: raw.total };
}

export function normalizeRestSecs(raw) {
  const n = raw == null ? NaN : Number(raw);
  return REST_OPTIONS.includes(n) ? n : DEFAULT;
}
