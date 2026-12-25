/* Service Worker — PWA offline cho Taekwondo Tournament
   Chiến lược:
   - Lần đầu (install): tải trang chính, JS/CSS, nhân vật, icon vào cache.
   - Điều hướng (HTML): network-first, fallback cache khi offline.
   - Tài nguyên cùng nguồn (JS/CSS/ảnh/GLB/âm): cache-first, tải mới rồi cập nhật cache.
   Tăng số ở CACHE mỗi lần đưa bản mới lên. */

const CACHE = 'tkd-arena-v37';
const CORE = ['./manifest.webmanifest', './icon.svg', './icon-180.png'];

/** JS/CSS/GLB/WebP có mã băm trong tên nên phải đọc từ trang chính; nhờ vậy mở 1 lần là chơi offline được. */
async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch('./', { cache: 'reload' });
  if (!page.ok) throw new Error('Không tải được trang chính');
  const html = await page.clone().text();
  const built = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|glb|webp))"/g)].map((m) => m[1]);
  await cache.addAll([...CORE, ...built].map((u) => new Request(u, { cache: 'reload' })));
  for (const u of built.filter((x) => x.endsWith('.js'))) { // các thứ tiếng nằm ở file riêng, tên chỉ có trong JS chính
    const js = await (await cache.match(u)).text(), dir = new URL(u, self.location.href);
    await cache.addAll([...js.matchAll(/import\([`"']\.\/([\w-]+\.js)[`"']\)/g)].map((m) => new Request(new URL(m[1], dir), { cache: 'reload' })));
  }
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
          if (url.pathname === '/') caches.open(CACHE).then((c) => c.put('./', copy)); // trang chữ (điều khoản…) không được đè lên trang game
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
