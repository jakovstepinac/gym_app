// Kostur stickmana: duljine kostiju su fiksne, a ruke i noge se računaju iz ciljnih točaka (inverzna kinematika).
// Frame: { hip:[x,y], t: kut trupa (°; 0 = desno, 90 = dolje, -90 = gore), lh/rh: ciljevi šaka, lf/rf: ciljevi stopala,
//          arch?: zaobljenost leđa, hd?: nagib glave, fa?: kut stopala (prsti), ha?: kut šake, s?: podizanje utega 0..1 }
export const L = { torso: 26, head: 8, upper: 14, fore: 14, thigh: 18, shin: 18, foot: 6, hand: 5 };

const rad = d => (d * Math.PI) / 180;
const along = (p, deg, len) => [p[0] + Math.cos(rad(deg)) * len, p[1] + Math.sin(rad(deg)) * len];

function ik(root, target, a, b, sign) {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(a - b) + 1e-3), a + b - 1e-6);
  const base = Math.atan2(dy, dx);
  const A = Math.acos((a * a + d * d - b * b) / (2 * a * d));
  const ang = base + sign * A;
  const joint = [root[0] + Math.cos(ang) * a, root[1] + Math.sin(ang) * a];
  const end = [root[0] + Math.cos(base) * d, root[1] + Math.sin(base) * d];
  return [joint, end];
}

/** anim.bend: smjer savijanja zglobova {la, ra, ll, rl} (+1 / -1). Zadano: laktovi +1, koljena -1. */
export function solve(anim, f) {
  const b = { la: 1, ra: 1, ll: -1, rl: -1, ...anim.bend };
  const hip = f.hip;
  const neck = along(hip, f.t, L.torso);
  const head = along(neck, f.t + (f.hd ?? 0), L.head);
  const [lElbow, lHand] = ik(neck, f.lh, L.upper, L.fore, b.la);
  const [rElbow, rHand] = ik(neck, f.rh, L.upper, L.fore, b.ra);
  const [lKnee, lFoot] = ik(hip, f.lf, L.thigh, L.shin, b.ll);
  const [rKnee, rFoot] = ik(hip, f.rf, L.thigh, L.shin, b.rl);
  const j = { hip, neck, head, lElbow, lHand, rElbow, rHand, lKnee, lFoot, rKnee, rFoot };
  if (f.fa != null) { j.lToe = along(lFoot, f.fa, L.foot); j.rToe = along(rFoot, f.fa, L.foot); }
  if (f.ha != null) { j.lFinger = along(lHand, f.ha, L.hand); j.rFinger = along(rHand, f.ha, L.hand); }
  return j;
}

const LIMBS = [
  ['neck', 'lElbow', 'lHand', 'lh'], ['neck', 'rElbow', 'rHand', 'rh'],
  ['hip', 'lKnee', 'lFoot', 'lf'], ['hip', 'rKnee', 'rFoot', 'rf'],
];
const angle = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
const lerpAngle = (x, y, t) => { let d = y - x; d = Math.atan2(Math.sin(d), Math.cos(d)); return x + d * t; };
const fromAngle = (p, a, len) => [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len];

/**
 * Položaj između dva kadra kao kod pravog pokreta: zglobovi se okreću (lakat kod curla ostaje na mjestu),
 * a ud čiji se cilj ne mijenja (stopalo na podu, šaka na ručki) ostaje točno na cilju.
 */
export function solveBetween(anim, a, b, t) {
  const f = lerpFrame(a, b, t);
  if (t <= 0) return solve(anim, a);
  if (t >= 1) return solve(anim, b);
  const j = solve(anim, f);
  const ja = solve(anim, a), jb = solve(anim, b);
  for (const [root, mid, end, key] of LIMBS) {
    const planted = Math.hypot(a[key][0] - b[key][0], a[key][1] - b[key][1]) < 0.5;
    if (planted) continue;
    const a1 = lerpAngle(angle(ja[root], ja[mid]), angle(jb[root], jb[mid]), t);
    const a2 = lerpAngle(angle(ja[mid], ja[end]), angle(jb[mid], jb[end]), t);
    const l1 = Math.hypot(ja[mid][0] - ja[root][0], ja[mid][1] - ja[root][1]);
    const l2 = Math.hypot(ja[end][0] - ja[mid][0], ja[end][1] - ja[mid][1]);
    j[mid] = fromAngle(j[root], a1, l1);
    j[end] = fromAngle(j[mid], a2, l2);
  }
  if (f.fa != null) { j.lToe = along(j.lFoot, f.fa, L.foot); j.rToe = along(j.rFoot, f.fa, L.foot); }
  if (f.ha != null) { j.lFinger = along(j.lHand, f.ha, L.hand); j.rFinger = along(j.rHand, f.ha, L.hand); }
  return j;
}

/**
 * Vrijeme jednog ponavljanja (phase 0..1) -> { from, to, t }. Dva kadra: podizanje 40 %, kratko zadržavanje,
 * sporije spuštanje, odmor na dnu – kao pravo ponavljanje. Više kadrova: redom naprijed pa natrag.
 */
export function timeline(n, phase) {
  const smooth = x => x * x * (3 - 2 * x);
  if (n === 2) {
    const p = phase % 1;
    if (p < 0.38) return { from: 0, to: 1, t: smooth(p / 0.38) };
    if (p < 0.46) return { from: 1, to: 1, t: 0 };
    if (p < 0.92) return { from: 1, to: 0, t: smooth((p - 0.46) / 0.46) };
    return { from: 0, to: 0, t: 0 };
  }
  const order = [...Array(n).keys(), ...[...Array(n).keys()].slice(1, -1).reverse()];
  const x = (phase % 1) * order.length;
  const i = Math.floor(x), local = x - i;
  const hold = 0.12; // kratko zadržavanje u svakom položaju
  const t = local < hold ? 0 : smooth((local - hold) / (1 - hold));
  return { from: order[i], to: order[(i + 1) % order.length], t };
}

export function lerpFrame(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    const x = a[k], y = b[k] ?? x;
    out[k] = Array.isArray(x) ? [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t] : x + (y - x) * t;
  }
  return out;
}

/** Točka na tijelu: 'rHand' ili { at: 'neck', dx, dy }. */
export function pointOf(j, spec) {
  if (typeof spec === 'string') return j[spec];
  const p = j[spec.at];
  return [p[0] + (spec.dx ?? 0), p[1] + (spec.dy ?? 0)];
}
