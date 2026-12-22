import { solve, solveBetween, timeline, lerpFrame, pointOf } from './solve.js';

const NS = 'http://www.w3.org/2000/svg';
const BONES = [
  ['lFoot', 'lToe', 1], ['lKnee', 'lFoot', 1], ['hip', 'lKnee', 1],
  ['lHand', 'lFinger', 1], ['lElbow', 'lHand', 1], ['neck', 'lElbow', 1],
  ['neck', 'hip', 0],
  ['hip', 'rKnee', 0], ['rKnee', 'rFoot', 0], ['rFoot', 'rToe', 0],
  ['neck', 'rElbow', 0], ['rElbow', 'rHand', 0], ['rHand', 'rFinger', 0],
];

function el(name, attrs = {}) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}
const setLine = (l, a, b) => { l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]); };
/** Trup; arch > 0 = zaobljen (iznad crte kuk–vrat). */
const setSpine = (p, [x1, y1], [x2, y2], arch) => {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, k = (2 * arch) / len;
  p.setAttribute('d', `M${x1} ${y1}Q${(x1 + x2) / 2 - (y2 - y1) * k * -1} ${(y1 + y2) / 2 + (x2 - x1) * k} ${x2} ${y2}`);
};
const setCircle = (c, p) => { c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); };
const list = at => (Array.isArray(at) ? at : [at]);

function drawShape([kind, ...rest]) {
  if (kind === 'line') {
    const [x1, y1, x2, y2, c, w] = rest;
    return el('line', { x1, y1, x2, y2, class: `sm-${c}`, ...(w ? { 'stroke-width': w } : {}) });
  }
  if (kind === 'rect') {
    const [x, y, width, height, c] = rest;
    return el('rect', { x, y, width, height, rx: Math.min(2, height / 2), class: `sm-${c}` });
  }
  const [cx, cy, r, c] = rest;
  return el('circle', { cx, cy, r, class: `sm-${c}` });
}

/** Pokretni dio sprave: vraća { node, update(joints, frame) }. */
function makePart(p) {
  if (p.type === 'stack') {
    const g = el('g', { class: 'sm-stack' });
    const n = 8, gap = p.h / n;
    g.append(el('line', { x1: p.x + p.w / 2, y1: p.y - p.lift - 4, x2: p.x + p.w / 2, y2: p.y + p.h, class: 'sm-rod' }));
    for (let i = 3; i < n; i++) g.append(el('rect', { x: p.x, y: p.y + i * gap, width: p.w, height: gap - 0.8, rx: 0.6, class: 'sm-plate-s' }));
    const moving = el('g');
    for (let i = 0; i < 3; i++) moving.append(el('rect', { x: p.x, y: p.y + i * gap, width: p.w, height: gap - 0.8, rx: 0.6, class: 'sm-plate-m' }));
    g.append(moving);
    return { node: g, update: (j, f) => moving.setAttribute('transform', `translate(0 ${-(f.s ?? 0) * p.lift})`) };
  }
  if (p.type === 'lever') {
    const g = el('g');
    const l = el('line', { class: 'sm-lever', ...(p.width ? { 'stroke-width': p.width } : {}) });
    const pad = p.pad ? el('circle', { r: 3.2, class: 'sm-roller' }) : null;
    g.append(l); if (pad) g.append(pad);
    return { node: g, update: j => { const t = pointOf(j, p.to); setLine(l, p.pivot, t); if (pad) setCircle(pad, t); } };
  }
  if (p.type === 'hang') {
    const l = el('polyline', { class: 'sm-lever sm-hang' });
    return { node: l, update: j => { const [x, y] = pointOf(j, p.to); l.setAttribute('points', `${p.pivot} ${x},${p.pivot[1]} ${x},${y + 4}`); } };
  }
  if (p.type === 'cable') {
    const g = el('g');
    const ls = list(p.to).map(() => el('line', { class: 'sm-cable' }));
    g.append(...ls);
    return { node: g, update: j => list(p.to).forEach((t, i) => setLine(ls[i], p.from, pointOf(j, t))) };
  }
  if (p.type === 'pad') {
    const r = el('rect', { width: p.w, height: p.h, rx: Math.min(p.w, p.h) / 2, class: 'sm-pad' });
    return { node: r, update: j => { const c = pointOf(j, p.at); r.setAttribute('x', c[0] - p.w / 2); r.setAttribute('y', c[1] - p.h / 2); } };
  }
  // plate | db | grip: krug na točki/točkama
  const cls = { plate: 'sm-weight', db: 'sm-db', grip: 'sm-grip' }[p.type];
  const r = p.r ?? { plate: 6, db: 3.4, grip: 2.2 }[p.type];
  const g = el('g');
  const cs = list(p.at).map(() => el('circle', { r, class: cls }));
  g.append(...cs);
  return { node: g, update: j => list(p.at).forEach((a, i) => setCircle(cs[i], pointOf(j, a))) };
}

function setup(svg, anim) {
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.replaceChildren();
  svg.append(el('rect', { x: 4, y: 94, width: 92, height: 1.5, rx: 0.75, class: 'sm-floor' }));
  const machine = el('g', { class: 'sm-machine' });
  (anim.machine ?? []).forEach(s => machine.append(drawShape(s)));
  svg.append(machine);

  const parts = (anim.parts ?? []).map(p => ({ ...makePart(p), front: p.front }));
  parts.filter(p => !p.front).forEach(p => svg.append(p.node));

  const bones = BONES.map(([a, b, back]) => {
    const l = el(a === 'neck' && b === 'hip' ? 'path' : 'line', { class: back && !anim.front ? 'sm-bone sm-back' : 'sm-bone' });
    svg.append(l);
    return { a, b, l };
  });
  // trup i glava iznad stražnjih udova, prednji udovi iznad trupa – redoslijed iz BONES
  const head = el('circle', { class: 'sm-head', r: 5.5 });
  svg.insertBefore(head, bones.find(x => x.a === 'hip' && x.b === 'rKnee').l);
  parts.filter(p => p.front).forEach(p => svg.append(p.node));

  return (f, to, t) => {
    const j = to ? solveBetween(anim, f, to, t) : solve(anim, f);
    if (to) f = lerpFrame(f, to, t);
    for (const { a, b, l } of bones) {
      if (l.tagName === 'path') setSpine(l, j.neck, j.hip, f.arch ?? 0);
      else if (j[a] && j[b]) { setLine(l, j[a], j[b]); l.style.display = ''; } else l.style.display = 'none';
    }
    setCircle(head, j.head);
    parts.forEach(p => p.update(j, f));
  };
}

export function drawStickman(svg, anim, frameIndex = 0) {
  setup(svg, anim)(anim.frames[frameIndex]);
}

/** Crtež u trenutku phase (0..1) jednog ponavljanja – za pregled i testove. */
export function drawStickmanAt(svg, anim, phase) {
  const { from, to, t } = timeline(anim.frames.length, phase);
  setup(svg, anim)(anim.frames[from], anim.frames[to], t);
}

/** Animira ponavljanja u petlji. Vraća stop funkciju. */
export function animateStickman(svg, anim, durationMs = 2600) {
  const draw = setup(svg, anim);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(anim.frames[0]); return () => {}; }
  const n = anim.frames.length;
  const total = durationMs * (n > 2 ? n - 1 : 1);
  let raf, start;
  const tick = now => {
    start ??= now;
    const { from, to, t } = timeline(n, ((now - start) % total) / total);
    draw(anim.frames[from], anim.frames[to], t);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
