const NS = 'http://www.w3.org/2000/svg';
const BONES = [
  ['neck', 'hip'],
  ['neck', 'lElbow'], ['lElbow', 'lHand'],
  ['neck', 'rElbow'], ['rElbow', 'rHand'],
  ['hip', 'lKnee'], ['lKnee', 'lFoot'],
  ['hip', 'rKnee'], ['rKnee', 'rFoot'],
];
const BACK = new Set([1, 2, 5, 6]); // lijeva strana malo tamnija (dubina)

function el(name, attrs) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function drawProps(svg, props) {
  const g = el('g', { class: 'sm-props' });
  if (props === 'bench') {
    g.append(el('rect', { x: 12, y: 63, width: 52, height: 5, rx: 2 }));
    g.append(el('rect', { x: 18, y: 68, width: 3, height: 26 }), el('rect', { x: 55, y: 68, width: 3, height: 26 }));
  } else if (props === 'pullbar') {
    g.append(el('rect', { x: 20, y: 10, width: 60, height: 3, rx: 1.5 }));
  }
  if (props) g.append(el('rect', { x: 5, y: 95, width: 90, height: 1.5, rx: 0.75 }));
  svg.append(g);
}

/** Pripremi SVG i vrati funkciju koja crta zadani položaj. */
function setup(svg, anim) {
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.replaceChildren();
  drawProps(svg, anim.props);
  const lines = BONES.map((_, i) => el('line', { class: BACK.has(i) ? 'sm-bone sm-back' : 'sm-bone' }));
  const head = el('circle', { class: 'sm-head', r: 5.5 });
  const plate = el('circle', { class: 'sm-plate', r: 6 });
  svg.append(...lines, head);
  if (anim.frames[0].plate) svg.append(plate);
  return pose => {
    BONES.forEach(([a, b], i) => {
      lines[i].setAttribute('x1', pose[a][0]); lines[i].setAttribute('y1', pose[a][1]);
      lines[i].setAttribute('x2', pose[b][0]); lines[i].setAttribute('y2', pose[b][1]);
    });
    head.setAttribute('cx', pose.head[0]); head.setAttribute('cy', pose.head[1]);
    if (pose.plate) { plate.setAttribute('cx', pose.plate[0]); plate.setAttribute('cy', pose.plate[1]); }
  };
}

export function drawStickman(svg, anim, frameIndex = 0) {
  setup(svg, anim)(anim.frames[frameIndex]);
}

const ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function lerpPose(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) out[k] = [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t];
  return out;
}

/** Animira naprijed-natrag kroz frames. Vraća stop funkciju. */
export function animateStickman(svg, anim, durationMs = 2400) {
  const draw = setup(svg, anim);
  const frames = [...anim.frames, ...anim.frames.slice(1, -1).reverse()];
  const seg = durationMs / frames.length;
  let raf, start;
  const tick = now => {
    start ??= now;
    const t = ((now - start) % durationMs) / seg;
    const i = Math.floor(t);
    draw(lerpPose(frames[i], frames[(i + 1) % frames.length], ease(t - i)));
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
