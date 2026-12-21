// Kostur stickmana: duljine kostiju su fiksne, a ruke i noge se računaju iz ciljnih točaka (inverzna kinematika).
// Frame: { hip:[x,y], t: kut trupa (°; 0 = desno, 90 = dolje, -90 = gore), lh/rh: ciljevi šaka, lf/rf: ciljevi stopala,
//          fa?: kut stopala (prsti), ha?: kut šake, s?: podizanje utega 0..1 }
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
  const head = along(neck, f.t, L.head);
  const [lElbow, lHand] = ik(neck, f.lh, L.upper, L.fore, b.la);
  const [rElbow, rHand] = ik(neck, f.rh, L.upper, L.fore, b.ra);
  const [lKnee, lFoot] = ik(hip, f.lf, L.thigh, L.shin, b.ll);
  const [rKnee, rFoot] = ik(hip, f.rf, L.thigh, L.shin, b.rl);
  const j = { hip, neck, head, lElbow, lHand, rElbow, rHand, lKnee, lFoot, rKnee, rFoot };
  if (f.fa != null) { j.lToe = along(lFoot, f.fa, L.foot); j.rToe = along(rFoot, f.fa, L.foot); }
  if (f.ha != null) { j.lFinger = along(lHand, f.ha, L.hand); j.rFinger = along(rHand, f.ha, L.hand); }
  return j;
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
