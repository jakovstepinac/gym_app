// Klizni prijelazi (Web Animations API, samo transform/opacity – glatko i na slabijem mobitelu).
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const OUT = 'cubic-bezier(.4, 0, 1, 1)';
const IN = 'cubic-bezier(.16, 1, .3, 1)';

/**
 * Zamijeni sadržaj elementa: stari izlazi u smjeru dir, novi ulazi s druge strane.
 * dir: 1 = naprijed (novo dolazi zdesna), -1 = natrag. fromPx: gdje je prst ostavio sadržaj (swipe).
 */
export async function slideSwap(el, dir, update, fromPx = 0) {
  if (reducedMotion() || !el.animate) { el.style.transform = ''; await update(); return; }
  const w = el.clientWidth || innerWidth;
  const outTo = -dir * Math.max(w * 0.35, Math.abs(fromPx) + 40);
  await el.animate(
    [{ transform: `translateX(${fromPx}px)`, opacity: 1 }, { transform: `translateX(${outTo}px)`, opacity: 0 }],
    { duration: fromPx ? 140 : 170, easing: OUT, fill: 'forwards' },
  ).finished.catch(() => {});
  await update();
  el.getAnimations().forEach(a => a.cancel());
  el.style.transform = '';
  await el.animate(
    [{ transform: `translateX(${dir * w * 0.28}px) scale(.985)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 380, easing: IN },
  ).finished.catch(() => {});
}

/** Kratka vibracija kao u native aplikacijama (Android; drugdje ne radi ništa). */
export function haptic(ms = 8) {
  // preglednik dopušta vibraciju tek nakon prvog pravog dodira
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate?.(ms); } catch {}
}

/** Vrati povučeni sadržaj na mjesto (opruga). */
export function springBack(el, fromPx) {
  el.style.transform = '';
  if (reducedMotion() || !el.animate) return;
  el.animate([{ transform: `translateX(${fromPx}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.34, 1.4, .64, 1)' });
}
