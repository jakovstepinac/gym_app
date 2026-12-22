// Tjelesna težina: jedan upis po danu, [{ date: 'YYYY-MM-DD', kg }] poredano po datumu.
import { parseKg } from './weights.js';

const valid = kg => typeof kg === 'number' && kg >= 20 && kg <= 400;
export function parseBodyKg(text) { const kg = parseKg(text); return valid(kg) ? kg : null; }

export const setBody = (list, date, kg) =>
  [...list.filter(x => x.date !== date), { date, kg }].sort((a, b) => a.date.localeCompare(b.date));

export function normalizeBody(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x?.date) && valid(x.kg))
    .reduce((list, x) => setBody(list, x.date, x.kg), []);
}
