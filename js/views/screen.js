import { backStack } from '../back.js';
import { reducedMotion, haptic } from '../motion.js';

// Ekran koji izlazi zdesna preko tabova (kao "push" u native aplikacijama).
// Donja traka ostaje na mjestu; back gumb/gesta ga zatvara.
const open = [];
const IN = 'cubic-bezier(.22, 1, .36, 1)';
const OUT = 'cubic-bezier(.4, 0, 1, 1)';

/** Otvori ekran. Vraća { el, close, onClose(fn) }. */
export function openScreen() {
  const el = document.createElement('div');
  el.className = 'screen';
  document.getElementById('screens').append(el);

  let closed = false;
  const closers = [];
  const release = backStack.push(() => close(true));
  const entry = { close: () => close(false, true) };
  open.push(entry);
  document.body.classList.add('screen-open');
  haptic();
  if (!reducedMotion()) {
    el.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 420, easing: IN });
  }

  async function close(fromBack = false, all = false) { // all = zatvara se sve (promjena taba)
    if (closed) return;
    closed = true;
    if (!fromBack) release();
    open.splice(open.indexOf(entry), 1);
    if (!open.length) document.body.classList.remove('screen-open');
    closers.forEach(fn => fn(all));
    el.classList.add('closing');
    if (!reducedMotion()) {
      await el.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 280, easing: OUT, fill: 'forwards' })
        .finished.catch(() => {});
    }
    el.remove();
  }

  return { el, close: () => close(), onClose: fn => closers.push(fn) };
}

export function closeAllScreens() { [...open].reverse().forEach(e => e.close()); }
export const screenCount = () => open.length;
export const isScreenOpen = () => open.length > 0;

/** Zaglavlje ekrana: strelica natrag + naslov. */
export function screenHead(title, tag = '') {
  return `<div class="screen-head">
    <button class="back-btn glass press" data-back aria-label="Natrag"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div>${tag ? `<span class="tag">${tag}</span>` : ''}<h2>${title}</h2></div>
  </div>`;
}
