/* เก็บหน้าแอปแบบฝนไว้เปิดตอนเน็ตไม่ดี โหลดจากเว็บก่อนเสมอ ไม่เก็บการคุยกับชีต
   ใช้แคชชื่อ fon- เท่านั้น ไม่แตะแคช omr- ของแอปกระดาษเขียวในโฟลเดอร์แม่  แก้ไฟล์ในโฟลเดอร์นี้แล้วให้เพิ่มเลข */
const C = 'fon-v3', FILES = ['./', 'index.html', 'engine.js', 'logo-rn.png', 'icon-180.png', 'icon-192.png', 'manifest.json'].concat(['thai-400', 'thai-700', 'latin-400', 'latin-700'].map(f => 'fonts/sarabun-' + f + '-normal.woff2'));
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fon-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.open(C).then(c => c.match(e.request).then(r => r || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error())))));
});
