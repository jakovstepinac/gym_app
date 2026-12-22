// Ping na kraju odmora i štoperice. Dva načina: kratki ton dok je aplikacija otvorena (Web Audio)
// ili cijeli zapis odmora koji svira i s ugašenim ekranom (proba, uključuje se u Postavkama).
import { pingWav, TONES, TONE_S, GAP_S } from './logic/ping.js';

let ctx = null;
/** Zovi na dodir korisnika – preglednik tek tada dopušta zvuk. */
export function primeSound() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {}
}
export function ping() {
  if (!ctx || ctx.state !== 'running') return;
  TONES.forEach((hz, i) => {
    const t = ctx.currentTime + 0.02 + i * (TONE_S + GAP_S);
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.6, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + TONE_S);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + TONE_S + 0.02);
  });
}

const BG_KEY = 'pingScreenOff';
export const screenOffPing = () => localStorage.getItem(BG_KEY) === '1';
export const setScreenOffPing = on => localStorage.setItem(BG_KEY, on ? '1' : '0');

let track = null;
/** Pokreni zapis koji zapišti za `seconds` sekundi. Vraća true ako stvarno svira. */
export async function startTrack(seconds) {
  stopTrack();
  const url = URL.createObjectURL(new Blob([pingWav(seconds)], { type: 'audio/wav' }));
  const audio = new Audio(url);
  const mine = track = { audio, url };
  try {
    await audio.play();
    if (track !== mine) return false; // u međuvremenu zaustavljen
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Odmor između serija', artist: 'Gym' });
    return true;
  } catch {
    if (track === mine) stopTrack();
    return false;
  }
}
export function stopTrack() {
  if (!track) return;
  track.audio.pause();
  URL.revokeObjectURL(track.url);
  track = null;
}
/** Svira li još (ako ga je npr. poziv prekinuo, ping treba drugim putem). */
export const trackPlaying = () => !!track && !track.audio.paused;
