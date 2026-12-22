import { backStack } from '../back.js';

const open = new Set();
/** Dok jedan poziv traje, novi se preskače (brzi dvostruki dodir = jedna ploča, jedno spremanje). */
export function single(fn) {
  let busy = false;
  return async (...args) => {
    if (busy) return undefined;
    busy = true;
    try { return await fn(...args); } finally { busy = false; }
  };
}
/** Zatvori sve otvorene ploče (npr. pri promjeni taba). */
export function closeAllSheets() { [...open].forEach(close => close()); }

/** Staklena ploča koja izlazi odozdo. Zatvara se dodirom izvan, povlačenjem prema dolje ili back gumbom. */
export function openSheet(contentEl, { onClosing, onClose } = {}) { // onClosing odmah, onClose nakon animacije
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet glass';
  sheet.innerHTML = '<div class="grabber"></div>';
  sheet.append(contentEl);
  document.body.append(backdrop, sheet);

  let closed = false;
  const release = backStack.push(() => close(true));
  const closeFromUi = () => close();
  open.add(closeFromUi);

  function close(fromBack = false) {
    if (closed) return;
    closed = true;
    open.delete(closeFromUi);
    if (!fromBack) release();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (sheet.contains(document.activeElement)) document.activeElement.blur();
    onClosing?.();
    sheet.style.transform = '';
    sheet.classList.add('closing');
    backdrop.classList.add('closing');
    setTimeout(() => { sheet.remove(); backdrop.remove(); onClose?.(); }, 250);
  }
  backdrop.addEventListener('click', () => close());

  // povlačenje prema dolje
  let startY = null, dy = 0;
  sheet.addEventListener('pointerdown', e => {
    if (e.target.closest('input, textarea, button, label, .set-grid, .sheet-scroll')) return;
    startY = e.clientY; dy = 0; sheet.style.transition = 'none';
  });
  function onMove(e) {
    if (startY == null) return;
    dy = Math.max(0, e.clientY - startY);
    sheet.style.transform = `translateY(${dy}px)`;
  }
  function onUp() {
    if (startY == null) return;
    startY = null;
    sheet.style.transition = 'transform .35s var(--spring)';
    if (dy > 90) close(); else sheet.style.transform = '';
  }
  window.addEventListener('pointermove', onMove);
  const onCancel = () => { dy = 0; onUp(); }; // sustav je preuzeo gestu – vrati ploču na mjesto
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  return { close: () => close(), el: sheet };
}
