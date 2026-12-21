/** Staklena ploča koja izlazi odozdo. Zatvara se dodirom izvan ili povlačenjem prema dolje. */
export function openSheet(contentEl, { onClose } = {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet glass';
  sheet.innerHTML = '<div class="grabber"></div>';
  sheet.append(contentEl);
  document.body.append(backdrop, sheet);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    sheet.style.transform = '';
    sheet.classList.add('closing');
    backdrop.classList.add('closing');
    setTimeout(() => { sheet.remove(); backdrop.remove(); onClose?.(); }, 250);
  }
  backdrop.addEventListener('click', close);

  // povlačenje prema dolje
  let startY = null, dy = 0;
  sheet.addEventListener('pointerdown', e => {
    if (e.target.closest('input, textarea, button')) return;
    startY = e.clientY; dy = 0; sheet.style.transition = 'none';
  });
  const onMove = e => {
    if (startY == null) return;
    dy = Math.max(0, e.clientY - startY);
    sheet.style.transform = `translateY(${dy}px)`;
  };
  const onUp = () => {
    if (startY == null) return;
    startY = null;
    sheet.style.transition = 'transform .35s var(--spring)';
    if (dy > 90) close(); else sheet.style.transform = '';
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  const origClose = close;
  close = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); origClose(); };
  backdrop.removeEventListener('click', origClose);
  backdrop.addEventListener('click', () => close());

  return { close, el: sheet };
}
