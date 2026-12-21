/* เก็บหน้าแอปไว้ในเครื่อง: เปิดเร็วและเปิดได้แม้เน็ตไม่ดี
   หน้า index โหลดใหม่จากเว็บก่อนเสมอ (ได้เวอร์ชันล่าสุด) ถ้าเน็ตไม่ได้ค่อยใช้ของที่เก็บไว้
   ไม่เก็บการคุยกับชีต (script.google.com) */
const C = 'omr-v6', FILES = ['./', 'index.html', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
