// Kotačić za kilažu: cijeli kilogrami + polovice, okreće se prstom kao na satu.
import { parseKg } from '../logic/weights.js';
import { haptic } from '../motion.js';

const ITEM = 40, TOP = 400;
export const kgText = kg => (kg == null ? '' : String(kg).replace('.', ','));

function column(labels, name, onIndex) {
  const el = document.createElement('div');
  el.className = 'wheel-col';
  el.tabIndex = -1;
  el.setAttribute('role', 'listbox');
  el.setAttribute('aria-label', name);
  el.innerHTML = labels.map((t, i) => `<div data-i="${i}">${t}</div>`).join('');
  let cur = 0;
  const paint = i => { el.children[cur]?.classList.remove('on'); cur = i; el.children[cur].classList.add('on'); };
  el.addEventListener('scroll', () => {
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(el.scrollTop / ITEM)));
    if (i === cur) return;
    paint(i); haptic(4); onIndex();
  }, { passive: true });
  el.addEventListener('click', e => {
    const i = Number(e.target.dataset?.i);
    if (!Number.isInteger(i)) return;
    if (i === cur) onIndex(); else el.scrollTo({ top: i * ITEM, behavior: 'smooth' });
  });
  return { el, get: () => cur, set: i => { paint(i); el.scrollTop = i * ITEM; } };
}

/** onChange(kg) samo kad ga korisnik okrene. set(kg) zovi tek kad je u dokumentu. */
export function kgWheel(onChange) {
  const el = document.createElement('div');
  el.className = 'wheel no-swipe';
  const emit = () => onChange(whole.get() + half.get() / 2);
  const whole = column(Array.from({ length: TOP + 1 }, (_, i) => i), 'Kilogrami', emit);
  const half = column([',0', ',5'], 'Pola kilograma', emit);
  el.append(whole.el, half.el);
  return {
    el,
    set(kg) {
      const n = Math.min(TOP * 2 + 1, Math.max(0, Math.floor((kg ?? 0) * 2)));
      whole.set(n >> 1); half.set(n % 2);
    },
  };
}

/**
 * Polje kilaže: prvi dodir otvori kotačić ispod elementa `after`, drugi dodir tipkovnicu.
 * fallback() = odakle kreće kad je polje prazno.
 */
export function bindWheel(input, after, fallback) {
  input.readOnly = true;
  input.addEventListener('blur', () => { input.readOnly = true; });
  input.addEventListener('click', () => {
    const scope = after.parentElement;
    if (after.nextElementSibling?.classList.contains('wheel')) { input.readOnly = false; input.focus(); input.select(); return; }
    document.activeElement?.blur?.();
    scope.querySelectorAll('.wheel').forEach(w => w.remove());
    scope.querySelectorAll('.wheel-open').forEach(i => i.classList.remove('wheel-open'));
    const wheel = kgWheel(kg => {
      input.value = kg ? kgText(kg) : '';
      input.dispatchEvent(new Event('input'));
    });
    after.after(wheel.el);
    input.classList.add('wheel-open');
    wheel.set(parseKg(input.value) ?? fallback?.() ?? 0);
    wheel.el.scrollIntoView({ block: 'nearest' });
  });
}
