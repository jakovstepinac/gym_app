// Birač brojeva: uvijek na istom mjestu, svaki broj ima jedan stupac za okretanje i tipke − / +.
import { parseKg } from '../logic/weights.js';
import { haptic } from '../motion.js';

const ITEM = 44;
export const kgText = kg => (kg == null ? '' : String(kg).replace('.', ','));

// text(i) = što se upisuje, index(text) = najbliži položaj, jump = korak tipki
const KINDS = {
  reps: { count: 100, jump: 1, start: 9, text: i => String(i + 1), index: t => Math.round(Number(t)) - 1 },
  s: { count: 120, jump: 1, start: 5, text: i => String((i + 1) * 5), index: t => Math.round(Number(t) / 5) - 1 },
  kg: { count: 601, jump: 5, start: 0, text: i => (i ? kgText(i / 2) : ''), index: t => Math.round((parseKg(t) ?? 0) * 2) },
};
/** Vrijednost koju birač pokaže za zadani broj (npr. sekunde idu po 5). */
export const snapReps = (n, unit) => { const k = KINDS[unit === 's' ? 's' : 'reps']; return k.text(clamp(k, k.index(n))); };
const clamp = (k, i) => Math.max(0, Math.min(k.count - 1, Number.isFinite(i) ? i : k.start));

function column(label, onPick) {
  const el = document.createElement('div');
  el.className = 'num';
  el.innerHTML = `<small></small><div class="num-row"><button class="num-btn press" data-by="-1">−</button><div class="num-col" role="slider" tabindex="0"></div><button class="num-btn press" data-by="1">+</button></div>`;
  const list = el.querySelector('.num-col');
  let kind = null, cur = 0, target = null; // target = kamo vodi pomak tipkom; dotad se ne javlja međubroj
  const paint = i => {
    list.children[cur]?.classList.remove('on');
    cur = i;
    list.children[cur].classList.add('on');
    list.setAttribute('aria-valuenow', kind.text(i) || '0');
  };
  const go = i => {
    i = clamp(kind, i);
    if (i === (target ?? cur)) return;
    target = i;
    haptic(6);
    onPick(kind.text(i));
    list.scrollTo({ top: i * ITEM, behavior: 'smooth' });
  };
  list.addEventListener('scroll', () => {
    const i = clamp(kind, Math.round(list.scrollTop / ITEM));
    if (i !== cur) {
      paint(i);
      if (target === null) { haptic(4); onPick(kind.text(i)); }
    }
    if (i === target) target = null;
  }, { passive: true });
  list.addEventListener('pointerdown', () => {
    if (target !== null) { target = null; onPick(kind.text(cur)); } // prst je zaustavio pomak
  });
  list.addEventListener('click', e => { const i = [...list.children].indexOf(e.target); if (i >= 0) go(i); });
  list.addEventListener('keydown', e => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (by) { e.preventDefault(); go((target ?? cur) + by); }
  });
  el.querySelectorAll('[data-by]').forEach(b => b.addEventListener('click', () => go((target ?? cur) + b.dataset.by * kind.jump)));
  return {
    el,
    /** Postavi bez javljanja; element mora biti u dokumentu. */
    set(value, name, title = label) {
      if (kind !== KINDS[name]) {
        kind = KINDS[name];
        cur = 0;
        list.innerHTML = Array.from({ length: kind.count }, (_, i) => `<div>${kind.text(i) || '—'}</div>`).join('');
        const by = { reps: '1', s: '5', kg: '2,5' }[name];
        el.querySelectorAll('[data-by]').forEach(b => b.setAttribute('aria-label', `${title} ${b.dataset.by < 0 ? 'manje' : 'više'} za ${by}`));
        list.setAttribute('aria-label', title);
      }
      el.querySelector('small').textContent = title;
      target = null;
      const i = clamp(kind, String(value).trim() === '' ? NaN : kind.index(value));
      paint(i);
      list.scrollTo({ top: i * ITEM, behavior: 'instant' });
    },
  };
}

/** Ponavljanja (ili sekunde) i kilaža jedne serije. onPick('reps' | 'kg', tekst) */
export function setPicker(onPick) {
  const el = document.createElement('div');
  el.className = 'picker';
  const reps = column('Ponavljanja', t => onPick('reps', t)), kg = column('Kilaža', t => onPick('kg', t));
  el.append(reps.el, kg.el);
  return {
    el,
    show(s, no) {
      reps.set(s.reps, s.unit === 's' ? 's' : 'reps', `${no}. serija · ${s.unit === 's' ? 'sekunde' : 'pon.'}`);
      kg.set(s.kg, 'kg', `${no}. serija · kg`);
    },
  };
}

/** Dvije kilaže jedna do druge (Početna i Max). */
export function pairPicker(onPick) {
  const el = document.createElement('div');
  el.className = 'picker even';
  const cols = { start: column('Početna', t => onPick('start', t)), max: column('Max', t => onPick('max', t)) };
  el.append(cols.start.el, cols.max.el);
  return { el, set: (k, value) => cols[k].set(value, 'kg') };
}

/** Polje serije: prvi dodir ga odabere za birač, drugi otvori tipkovnicu. */
export function bindCell(input, onSelect) {
  input.readOnly = true;
  input.addEventListener('blur', () => { input.readOnly = true; });
  input.addEventListener('click', () => {
    if (input.classList.contains('cell')) { input.readOnly = false; input.focus(); input.select(); return; }
    document.activeElement?.blur?.();
    onSelect();
    input.closest('.sheet').querySelectorAll('.cell').forEach(i => i.classList.remove('cell'));
    input.classList.add('cell');
  });
}
