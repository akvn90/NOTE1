
const CACHE_NAME = 'ntl-btvn-shared-v3';

const APP_SHELL = [
  './',
  './index.html',
  './btvn.html',
  './Homework.html',
  './Homework_V31.html',
  './Class/class.json',

  // Header images
  './assets/header-1.png',
  './assets/header-2.png',
  './assets/header-3.png',
  './assets/header-4.png',
  './assets/header-5.png',

  // School logos
  './assets/school-logo-1.png',
  './assets/school-logo-2.png',
  './assets/school-logo-3.png',
  './assets/school-logo-4.png',
  './assets/school-logo-5.png',

  // Cambridge logos
  './assets/cambridge-logo-1.png',
  './assets/cambridge-logo-2.png',
  './assets/cambridge-logo-3.png',
  './assets/cambridge-logo-4.png',
  './assets/cambridge-logo-5.png',

  // html2canvas
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // Cache riêng từng tài nguyên; một file chưa tồn tại
    // không làm hỏng toàn bộ quá trình cài đặt.
    await Promise.all(APP_SHELL.map(async path => {
      try {
        const response = await fetch(path, {
          cache: 'reload'
        });

        if (response && (response.ok || response.type === 'opaque')) {
          await cache.put(path, response);
        }
      } catch (error) {
        // Tài nguyên sẽ được cache khi tải thành công
        // ở lần truy cập sau.
      }
    }));

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    const oldPrefixes = [
      'ntl-lesson-note-',
      'btvn-homework-note-',
      'ntl-btvn-shared-'
    ];

    // Xóa cache phiên bản cũ của các ứng dụng.
    // Không xóa cache của ứng dụng khác.
    await Promise.all(
      keys
        .filter(key =>
          oldPrefixes.some(prefix => key.startsWith(prefix)) &&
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

  const sameOrigin =
    url.origin === self.location.origin;

  const html2canvasCdn =
    url.hostname === 'cdnjs.cloudflare.com' &&
    url.pathname.includes('/html2canvas/');

  if (!sameOrigin && !html2canvasCdn) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    const cached = await cache.match(request);

    if (cached) {
      // Ưu tiên trả cache ngay để trang tải nhanh.
      // Đồng thời tải bản mới ở nền để cập nhật cache
      // cho lần truy cập tiếp theo.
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

    } catch (error) {
      // Nếu offline và người dùng mở một trang,
      // thử trả về trang đã được cache.
      if (request.mode === 'navigate') {
        const fallback =
          await cache.match('./index.html') ||
          await cache.match('./btvn.html') ||
          await cache.match('./Homework.html') ||
          await cache.match('./');

        if (fallback) return fallback;
      }

      throw error;
    }
  })());
});
