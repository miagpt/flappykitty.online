/* Flappy Kitty · работа без сети.
   После первого открытия игра и сайт запускаются и без связи (метро, самолёт, дача).
   Правила простые:
   - страницы, стили и скрипты — сначала из сети (чтобы правки владельца были видны сразу),
     а если сети нет или она не ответила за три секунды — из сохранённой копии;
   - картинки и шрифты — сразу из копии, а в фоне копия обновляется.
   Файл лежит в корне сайта: так он обслуживает все страницы. Пути только относительные —
   сайт работает и в подпапке GitHub Pages, и в корне домена.
   ⚠ Поменял список CORE — увеличь номер в VERSION. */

const VERSION = 'fk-19'; // волна 3 аудита: mod() для i<0 в темах, karst hash, контраст иконки покупки, attract(), sleep/won
const CACHE = `flappykitty-${VERSION}`;

// Всё, без чего игра не запустится, и страницы сайта, на которые из неё ведут ссылки.
// Картинки сайта и альбома сохраняются по мере просмотра.
const CORE = [
  'play.html',
  'index.html',
  'love.html',
  'mia.html',
  'gallery.html',
  'worlds.html',
  'assets/css/site.css',
  'assets/js/site.js',
  'assets/js/love.js',
  'site.webmanifest',
  'assets/css/base.css',
  'assets/css/game.css',
  'assets/js/config.js',
  'assets/js/storage.js',
  'assets/js/game/main.js',
  'assets/js/game/levels.js',
  'assets/js/game/sim.js',
  'assets/js/game/render.js',
  'assets/js/game/audio.js',
  'assets/js/game/themes.js',
  'assets/js/game/newyear-obstacles.js',
  'assets/js/game/themes-phuket.js',
  'assets/js/game/beach.js',
  'assets/js/game/beach-layers.js',
  'assets/fonts/nunito-cyrillic-wght-normal.woff2',
  'assets/fonts/nunito-latin-wght-normal.woff2',
  'assets/fonts/pacifico-latin-400-normal.woff2',
  'assets/fonts/pacifico-cyrillic-400-normal.woff2',
  'assets/fonts/caveat-cyrillic-wght-normal.woff2',
  'assets/fonts/caveat-latin-wght-normal.woff2',
  'assets/img/skins/super.webp',
  'assets/img/skins/hood.webp',
  'assets/img/skins/eyes.webp',
  'assets/img/skins/frog.webp',
  'assets/img/skins/face.webp',
  'assets/img/skins/wink.webp',
  'assets/img/icons/favicon-32.png',
  'assets/img/icons/apple-touch-icon.png',
  'assets/img/icons/icon-192.png',
  'assets/img/gallery/armrest-thumb.webp',
  'assets/img/gallery/faucet-thumb.webp',
  'assets/img/gallery/cake-thumb.webp',
  'assets/img/gallery/night-thumb.webp',
  'assets/img/gallery/sweater-thumb.webp',
  'assets/img/gallery/raincoat-eyes-thumb.webp',
  'assets/img/gallery/raincoat-side-thumb.webp',
  'assets/img/gallery/raincoat-side.webp',
  'assets/img/gallery/cake-2-thumb.webp',
  'assets/img/gallery/cake-2.webp',
  'assets/img/gallery/bonus-angel-thumb.webp',
  'assets/img/gallery/bonus-angel.webp',
  'assets/img/gallery/frog-thumb.webp',
  'assets/img/gallery/council-thumb.webp',
  'assets/img/gallery/art-kiss-or-bite-thumb.webp',
  'assets/img/gallery/roses-thumb.webp',
  // фото к запискам второго уровня
  'assets/img/gallery/window-thumb.webp',
  'assets/img/gallery/floor-thumb.webp',
  'assets/img/gallery/funko-thumb.webp',
  'assets/img/gallery/cooktop-up-thumb.webp',
  'assets/img/gallery/bag-thumb.webp',
  'assets/img/gallery/loaf-thumb.webp',
  'assets/img/gallery/paw-selfie-thumb.webp',
  'assets/img/gallery/bed-thumb.webp',
  'assets/img/gallery/wink-thumb.webp',
  'assets/img/gallery/selfie-thumb.webp',
  // третий уровень — десять кадров поездки
  'assets/img/gallery/trip-airport-thumb.webp',
  'assets/img/gallery/trip-typhoon-thumb.webp',
  'assets/img/gallery/trip-runway-thumb.webp',
  'assets/img/gallery/trip-patong-thumb.webp',
  'assets/img/gallery/trip-longtail-thumb.webp',
  'assets/img/gallery/trip-karon-thumb.webp',
  'assets/img/gallery/trip-oldtown-thumb.webp',
  'assets/img/gallery/trip-tuk-tuk-thumb.webp',
  'assets/img/gallery/trip-buddha-thumb.webp',
  'assets/img/gallery/trip-promthep-thumb.webp',
  // новогодний уровень — выбранные кадры раундов 31–40
  'assets/img/gallery/31-newyear-bags-thumb.webp',
  'assets/img/gallery/32-newyear-treebox-thumb.webp',
  'assets/img/gallery/33-newyear-ornaments-thumb.webp',
  'assets/img/gallery/34-newyear-snow-thumb.webp',
  'assets/img/gallery/35-newyear-lights-thumb.webp',
  'assets/img/gallery/36-newyear-gifts-thumb.webp',
  'assets/img/gallery/37-newyear-plush-thumb.webp',
  'assets/img/gallery/38-newyear-candy-thumb.webp',
  'assets/img/gallery/39-newyear-branch-thumb.webp',
  'assets/img/gallery/40-newyear-finale-thumb.webp',
  'assets/img/gallery/41-newyear-bonus-thumb.webp',
  'assets/img/gallery/41-newyear-bonus.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // Не удаляем уже существующий кеш той же версии: он может обслуживать открытые вкладки.
    const existed = (await caches.keys()).includes(CACHE);
    const cache = await caches.open(CACHE);
    // Фотографии, значки и шрифты необязательны; все облики обязательны:
    // без запасного облика super игра не завершит запуск без сети.
    const optional = (url) => /\.(webp|png|jpe?g|svg|woff2)$/.test(url) && !url.startsWith('assets/img/skins/');
    const results = await Promise.allSettled(CORE.map((url) => cache.add(new Request(url, { cache: 'reload' }))));
    const missing = CORE.filter((url, i) => !optional(url) && results[i].status === 'rejected');
    if (missing.length) {
      // Старый worker ищет по всем кешам: не оставляем ему неполную новую копию.
      if (!existed) await caches.delete(CACHE).catch(() => {});
      throw new Error(`Не удалось сохранить обязательные файлы: ${missing.join(', ')}`);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('flappykitty-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheKey(request) {
  if (!request || !request.url) return request;
  const base = self.location.href || `${self.location.origin}/`;
  const url = new URL(request.url, base);
  return url.origin + url.pathname;
}

function store(request, response, waitUntil) {
  if (response && response.ok && (response.status === undefined || response.status === 200) && response.type === 'basic') {
    const copy = response.clone();
    const key = cacheKey(request);
    const write = caches.open(CACHE).then((cache) => cache.put(key, copy)).catch(() => {});
    if (waitUntil) waitUntil(write);
  }
  return response;
}

// play.html?round=3 и play.html — одна и та же страница; корень папки без сети отдаёт index.html.
// Отказ Cache API не должен подвесить ответ или скрыть доступный сетевой ресурс.
const fromCache = (request) =>
  caches
    .open(CACHE)
    .then(async (cache) => {
      const hit = await cache.match(request, { ignoreSearch: true });
      if (hit) return hit;
      if (request && request.mode === 'navigate' && request.url) {
        const base = self.location.href || `${self.location.origin}/`;
        const reqPath = new URL(request.url, base).pathname.replace(/\/$/, '');
        const rootPath = new URL('./', base).pathname.replace(/\/$/, '');
        if (reqPath === rootPath) {
          return cache.match('index.html', { ignoreSearch: true });
        }
      }
      return undefined;
    })
    .catch(() => undefined);

function networkFirst(request, waitUntil) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (r) => {
      if (!settled && r) {
        settled = true;
        resolve(r);
      }
    };
    // Сеть молчит три секунды — отдаём копию или завершаем сетевой ошибкой.
    const timer = setTimeout(() => fromCache(request).then((c) => done(c || Response.error())), 3000);
    fetch(request)
      .then((response) => {
        clearTimeout(timer);
        if (response.ok) done(store(request, response, waitUntil));
        else fromCache(request).then((c) => done(c || response));
      })
      .catch(() => {
        clearTimeout(timer);
        fromCache(request).then((c) => done(c || Response.error()));
      });
  });
}

function cacheFirst(request, waitUntil) {
  return fromCache(request).then((cached) => {
    const fresh = fetch(request)
      .then((response) => store(request, response, waitUntil))
      .catch(() => cached || Response.error());
    if (cached && waitUntil) waitUntil(fresh);
    return cached || fresh;
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isMedia = /\.(webp|png|jpe?g|svg|woff2)$/.test(url.pathname);
  const waitUntil = (p) => { try { event.waitUntil(p); } catch (e) { /* поздний ответ после завершения fetch */ } };
  event.respondWith(isMedia ? cacheFirst(request, waitUntil) : networkFirst(request, waitUntil));
});
