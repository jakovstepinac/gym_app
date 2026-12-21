const DAY = 24 * 60 * 60 * 1000;

export function needsPhotoReminder(photos, now = new Date()) {
  if (!photos.length) return true;
  const newest = Math.max(...photos.map(p => new Date(p.date).getTime()));
  return now.getTime() - newest > 30 * DAY;
}

export function fitWithin(w, h, max = 1080) {
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}
