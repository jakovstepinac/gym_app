// Zvučni zapis odmora: (skoro) tišina pa tri tona točno na kraju. Dok zapis svira, Android ne uspava aplikaciju.
export const RATE = 8000, TONES = [880, 880, 1320], TONE_S = 0.18, GAP_S = 0.1;

export function pingWav(seconds) {
  const lead = Math.round(seconds * RATE), tone = Math.round(TONE_S * RATE), step = Math.round((TONE_S + GAP_S) * RATE);
  const n = lead + step * TONES.length + RATE / 4;
  const pcm = new Int16Array(22 + n); // 44 bajta zaglavlja
  const v = new DataView(pcm.buffer);
  const text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < lead; i++) pcm[22 + i] = i % 80 < 40 ? 1 : -1; // nečujno, ali nije potpuna tišina
  TONES.forEach((hz, k) => {
    for (let i = 0; i < tone; i++) {
      const fade = Math.min(1, i / 80, (tone - i) / 200);
      pcm[22 + lead + k * step + i] = Math.round(Math.sin((2 * Math.PI * hz * i) / RATE) * fade * 22000);
    }
  });
  return pcm.buffer;
}
