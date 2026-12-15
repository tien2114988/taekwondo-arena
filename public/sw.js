/* Service Worker — PWA offline cho Đấu Trường Taekwondo 3D
   Chiến lược:
   - Lần đầu (install): tải lõi (trang chính, manifest, icon) vào cache.
   - Điều hướng (HTML): network-first, fallback cache khi offline.
   - Tài nguyên cùng nguồn (JS/CSS/ảnh/GLB/âm): cache-first, tải mới rồi cập nhật cache.
   Đường dẫn đều tương đối → hoạt động với base path của GitHub Pages. */

const CACHE = 'tkd-arena-v1';
const CORE = ['./', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Trang HTML (điều hướng) → mạng trước, mất mạng thì dùng cache
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./', copy));
          return res;
        })
        .catch(() => caches.match('./').then((r) => r || Response.error())),
    );
    return;
  }

  // Tài nguyên: cache trước, có mới thì cập nhật nền
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        fetch(req)
          .then((res) => {
            if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          })
          .catch(() => {});
        return hit;
      }
      return fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => Response.error());
    }),
  );
});
