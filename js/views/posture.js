// Držanje: vježbe za doma, izvan Push/Pull/Legs. ✓ pamti samo zadnji dan kad je vježba odrađena.
import { groupExercises } from '../logic/exercises.js';
import { dayKey } from '../logic/daily.js';
import { daysAgo } from '../logic/posture.js';
import { loadPosture, savePosture } from './posture-store.js';
import { getExercises, exerciseCard, groupedGrid } from './exercises.js';
import { openExerciseDetail } from './exercise-detail.js';
import { openScreen, screenHead, isScreenOpen } from './screen.js';
import { haptic } from '../motion.js';

let opening = false;
export async function openPosture() {
  if (opening || isScreenOpen()) return;
  opening = true;
  let groups;
  try { groups = groupExercises(await getExercises(), 'home'); } finally { opening = false; }
  const s = openScreen();
  s.el.innerHTML = `${screenHead('Držanje', 'DOMA')}<p class="posture-note">Odaberi 3–4 vježbe, 10 minuta. Polako i bez boli.</p><div></div>`;
  s.el.querySelector('[data-back]').addEventListener('click', s.close);
  groupedGrid(s.el.lastElementChild, groups, (ex, i) => {
    const { card, pill } = exerciseCard(ex, i);
    const paint = () => {
      const last = loadPosture()[ex.id], today = last === dayKey();
      card.classList.toggle('logged', today);
      pill.className = `weight-pill glass press ${today ? 'has' : 'empty'}`;
      pill.textContent = today ? '✓ Danas' : last ? `✓ ${daysAgo(last, dayKey())}` : 'Označi ✓';
      pill.setAttribute('aria-pressed', String(today));
      pill.setAttribute('aria-label', today ? 'Odrađeno danas, dodirni za poništavanje' : 'Označi odrađeno danas');
    };
    paint();
    let before; // za poništavanje slučajnog dodira
    pill.addEventListener('click', e => {
      e.stopPropagation();
      const log = loadPosture(), today = dayKey();
      if (log[ex.id] === today) { if (before) log[ex.id] = before; else delete log[ex.id]; }
      else { before = log[ex.id]; log[ex.id] = today; }
      savePosture(log);
      haptic(12);
      paint();
    });
    card.addEventListener('click', () => openExerciseDetail(ex, { stacked: true }));
    return card;
  });
}
