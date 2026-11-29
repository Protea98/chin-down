/* Offline cache: the app works without signal once opened. */
const V = 'chindown-v1';
const CORE = ['./', 'index.html', 'js/app.js', 'js/data.js', 'js/motion.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'mediapipe/pose.js', 'mediapipe/pose_solution_packed_assets_loader.js', 'mediapipe/pose_solution_packed_assets.data',
  'mediapipe/pose_solution_simd_wasm_bin.js', 'mediapipe/pose_solution_simd_wasm_bin.wasm', 'mediapipe/pose_web.binarypb', 'mediapipe/pose_landmark_lite.tflite'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
    return r;
  })));
});
