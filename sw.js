// Povećaj CACHE_VERSION pri svakom ažuriranju aplikacije.
// SW kešira samo datoteke aplikacije; podaci (IndexedDB) se nikad ne diraju.
const CACHE_VERSION = 'gym-v15';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/theme.css', 'css/components.css',
  'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/db.js', 'js/back.js', 'js/motion.js', 'js/sound.js',
  'js/data/builtin-exercises.js',
  'js/anim/poses.js', 'js/anim/solve.js', 'js/anim/stickman.js',
  'js/logic/exercises.js', 'js/logic/weights.js', 'js/logic/workouts.js', 'js/logic/progress.js', 'js/logic/backup.js', 'js/logic/stats.js', 'js/logic/daily.js', 'js/logic/rest.js', 'js/logic/records.js', 'js/logic/goals.js', 'js/logic/body.js', 'js/logic/working.js', 'js/logic/posture.js',
  'js/views/exercises.js', 'js/views/exercise-detail.js', 'js/views/exercise-form.js', 'js/views/sheet.js', 'js/views/screen.js', 'js/views/dialog.js', 'js/views/daily.js', 'js/views/rest.js', 'js/views/meta.js', 'js/views/body.js', 'js/views/workout-detail.js',
  'js/views/weight-sheet.js', 'js/views/posture.js', 'js/views/posture-store.js', 'js/views/workout.js', 'js/views/progress.js', 'js/views/settings.js',
];

self.addEventListener('install', e => {
  // cache: 'reload' = mimo HTTP predmemorije preglednika, inače nova verzija može spremiti stare datoteke
  e.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('gym-') && k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit ?? fetch(e.request)),
  );
});
