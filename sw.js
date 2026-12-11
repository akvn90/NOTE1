const CACHE_NAME = 'ntl-lesson-note-v1';

const APP_SHELL = [
  './',
  './index.html',
  './assets/header-1.png',
  './assets/header-2.png',
  './assets/header-3.png',
  './assets/header-4.png',
  './assets/header-5.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // Cache các tài nguyên chính của website.
    // Nếu một file chưa tồn tại hoặc tải lỗi thì bỏ qua file đó.
    await Promise.all(APP_SHELL.map(async url => {
      try {
        const response = await fetch(url, { cache: 'reload' });

        if (response.ok || response.type === 'opaque') {
          await cache.put(url, response);
        }
      } catch (err) {
        // Tài nguyên sẽ được cache khi tải thành công ở lần sau.
      }
    }));

    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    // Xóa cache phiên bản cũ của website này.
    await Promise.all(
      keys
        .filter(key =>
          key.startsWith('ntl-lesson-note-') &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  const isSameOrigin =
    url.origin === self.location.origin;

  const isHtml2Canvas =
    url.hostname === 'cdnjs.cloudflare.com' &&
    url.pathname.includes('/html2canvas/');

  // Cache-first cho tài nguyên website và html2canvas.
  if (isSameOrigin || isHtml2Canvas) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      const cached = await cache.match(request, {
        ignoreSearch: false
      });

      if (cached) {
        // Trả về cache ngay, đồng thời cập nhật bản mới từ mạng.
        fetch(request).then(response => {
          if (response && (response.ok || response.type === 'opaque')) {
            cache.put(request, response.clone());
          }
        }).catch(() => {});

        return cached;
      }

      // Nếu chưa có cache thì tải từ mạng.
      try {
        const response = await fetch(request);

        if (response && (response.ok || response.type === 'opaque')) {
          await cache.put(request, response.clone());
        }

        return response;

      } catch (err) {
        // Nếu offline, thử trả về trang index đã cache.
        if (request.mode === 'navigate') {
          const fallback =
            await cache.match('./index.html') ||
            await cache.match('./');

          if (fallback) return fallback;
        }

        throw err;
      }
    })());
  }
});