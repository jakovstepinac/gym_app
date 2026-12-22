import { normalizePosture } from '../logic/posture.js';

export const POSTURE_KEY = 'posture';
export function loadPosture() {
  try { return normalizePosture(JSON.parse(localStorage.getItem(POSTURE_KEY) ?? 'null')); } catch { return {}; }
}
export const savePosture = log => localStorage.setItem(POSTURE_KEY, JSON.stringify(log));
