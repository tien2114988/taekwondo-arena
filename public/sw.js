/* Service Worker — PWA offline cho Đấu Trường Taekwondo 3D
   Chiến lược:
   - Lần đầu (install): tải trang chính, JS/CSS, nhân vật, icon vào cache.
   - Điều hướng (HTML): network-first, fallback cache khi offline.
   - Tài nguyên cùng nguồn (JS/CSS/ảnh/GLB/âm): cache-first, tải mới rồi cập nhật cache.
   Đường dẫn đều tương đối → hoạt động với base path của GitHub Pages. */

const CACHE = 'tkd-arena-v5';
const CORE = ['./manifest.webmanifest', './icon.svg', './icon-180.png', './assets/fighter.glb'];

/** JS/CSS có mã băm trong tên nên phải đọc từ trang chính; nhờ vậy mở 1 lần là chơi offline được. */
async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch('./', { cache: 'reload' });
  if (!page.ok) throw new Error('Không tải được trang chính');
  const html = await page.clone().text();
  const built = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  await cache.addAll([...CORE, ...built].map((u) => new Request(u, { cache: 'reload' })));
  await cache.put('./', page);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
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
    caches.match(req, { ignoreVary: true }).then((hit) => {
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
