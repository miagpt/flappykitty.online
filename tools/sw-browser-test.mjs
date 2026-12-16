/* Реальный Chromium: неудачное обновление service worker не удаляет рабочий кеш. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from './serve.mjs';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
let executablePath = process.env.CHROME_PATH;
let args = ['--no-sandbox'];
if (!executablePath) {
  const chromium = (await import('@sparticuz/chromium')).default;
  executablePath = await chromium.executablePath();
  args = [...chromium.args, ...args];
}
const browser = await puppeteer.launch({ executablePath, args, headless: true });
try {
  for (const base of ['/', '/flappykitty.online/']) {
    let revision = 'fk-browser-test-old';
    let failPlay = false;
    const stalled = [];
    const site = createServer({ base });
    const server = http.createServer((req, res) => {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      if (pathname === base + 'stall-cached.html' || pathname === base + 'stall-missing.html') {
        stalled.push(res);
        return;
      }
      if (pathname === base + 'sw.js') {
        res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
        return res.end(source.replace(/const VERSION = '[^']+'/, `const VERSION = '${revision}'`));
      }
      if (pathname === base + 'sw-test.html') {
        res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
        return res.end('<!doctype html><title>SW test</title>');
      }
      if (failPlay && pathname === base + 'play.html') {
        res.writeHead(503, { 'Cache-Control': 'no-store' });
        return res.end('unavailable');
      }
      site.emit('request', req, res);
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      const root = `http://127.0.0.1:${server.address().port}${base}`;
      await page.goto(root + 'sw-test.html');
      await page.evaluate(async () => {
        await navigator.serviceWorker.register('sw.js');
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      });
      const oldCache = 'flappykitty-fk-browser-test-old';
      assert.ok((await page.evaluate(() => caches.keys())).includes(oldCache));
      const noteThumbs = [
        ...['airport', 'typhoon', 'runway', 'patong', 'longtail', 'karon', 'oldtown', 'tuk-tuk', 'buddha', 'promthep']
          .map((name) => `assets/img/gallery/trip-${name}-thumb.webp`),
        ...['31-newyear-bags', '32-newyear-treebox', '33-newyear-ornaments', '34-newyear-snow', '35-newyear-lights', '36-newyear-gifts', '37-newyear-plush', '38-newyear-candy', '39-newyear-branch', '40-newyear-finale']
          .map((name) => `assets/img/gallery/${name}-thumb.webp`),
      ];
      const bonusPaths = ['cake-2', 'raincoat-side', 'bonus-angel', '41-newyear-bonus'].flatMap((name) => [
        `assets/img/gallery/${name}.webp`, `assets/img/gallery/${name}-thumb.webp`,
      ]);
      const precached = await page.evaluate(async (name, paths) => {
        const cache = await caches.open(name);
        return Promise.all(paths.map(async (p) => !!(await cache.match(p))));
      }, oldCache, noteThumbs);
      assert.ok(precached.every(Boolean), 'новые миниатюры записок сохранены при установке');
      const bonusCached = await page.evaluate(async (name, paths) => {
        const cache = await caches.open(name);
        return Promise.all(paths.map(async (p) => !!(await cache.match(p))));
      }, oldCache, bonusPaths);
      assert.ok(bonusCached.every(Boolean), 'все размеры бонусных изображений сохранены при установке');
      await page.setOfflineMode(true);
      assert.ok((await page.evaluate(async (paths) => Promise.all(paths.map(async (p) => (await fetch(p)).ok)), noteThumbs)).every(Boolean), 'миниатюры записок доступны offline до просмотра альбома');
      assert.ok((await page.evaluate(async (paths) => Promise.all(paths.map(async (p) => (await fetch(p)).ok)), bonusPaths)).every(Boolean), 'все бонусы доступны offline до просмотра');
      await page.setOfflineMode(false);
      // Реальная зависшая сеть: тайм-аут возвращает кеш или отвергает fetch, а не висит.
      const stalls = await page.evaluate(async (cacheName) => {
        const cache = await caches.open(cacheName);
        await cache.put('stall-cached.html', new Response('saved-copy', { status: 200 }));
        const run = async (url) => {
          const started = performance.now();
          try { const res = await fetch(url); return { body: await res.text(), elapsed: performance.now() - started }; }
          catch { return { error: true, elapsed: performance.now() - started }; }
        };
        return Promise.all([run('stall-cached.html'), run('stall-missing.html')]);
      }, oldCache);
      assert.equal(stalls[0].body, 'saved-copy');
      assert.equal(stalls[1].error, true);
      assert.ok(stalls.every((r) => r.elapsed >= 2500 && r.elapsed < 8000), `тайм-аут SW: ${JSON.stringify(stalls)}`);
      for (const res of stalled.splice(0)) res.end('late network');
      // Новые фото альбома кешируются по мере просмотра, а не при первой установке.
      const albumPaths = await page.evaluate(async () => {
        const html = await (await fetch('gallery.html')).text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return [...doc.querySelectorAll('.photo')].filter((b) => b.dataset.full.includes('/trip-'))
          .flatMap((b) => [b.dataset.full, b.querySelector('img').getAttribute('src')]);
      });
      assert.equal(albumPaths.length, 20);
      const fetched = await page.evaluate(async (paths) => Promise.all(paths.map(async (p) => (await fetch(p)).ok)), albumPaths);
      assert.ok(fetched.every(Boolean), 'все новые варианты изображений загрузились');
      await page.waitForFunction(async (name, paths) => {
        const cache = await caches.open(name);
        return (await Promise.all(paths.map((p) => cache.match(p)))).every(Boolean);
      }, { timeout: 30000 }, oldCache, albumPaths);
      await page.setOfflineMode(true);
      const albumOffline = await page.evaluate(async (paths) => Promise.all(paths.map(async (p) => (await fetch(p)).ok)), albumPaths);
      assert.ok(albumOffline.every(Boolean), 'просмотренные изображения доступны без сети');
      await page.setOfflineMode(false);
      revision = 'fk-browser-test-new';
      failPlay = true;
      const state = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        const finished = new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('обновление не завершилось')), 30000);
          registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'redundant' || worker.state === 'activated') {
                clearTimeout(timer);
                resolve(worker.state);
              }
            });
          }, { once: true });
        });
        await registration.update();
        return finished;
      });
      assert.equal(state, 'redundant', 'неполная версия не должна активироваться');
      const keys = await page.evaluate(() => caches.keys());
      assert.ok(keys.includes(oldCache), 'рабочий кеш должен остаться');
      assert.ok(!keys.includes('flappykitty-fk-browser-test-new'), 'неполный кеш должен быть удалён');
      await page.setOfflineMode(true);
      const offline = await page.evaluate(async () => {
        const response = await fetch('play.html');
        return { status: response.status, body: await response.text() };
      });
      assert.equal(offline.status, 200);
      assert.match(offline.body, /Flappy Kitty/);
      console.log(`✓ Chromium: неудачное обновление не ломает offline (${base}).`);
    } finally {
      for (const res of stalled.splice(0)) res.destroy();
      await context.close();
      await new Promise((resolve) => server.close(resolve));
    }
  }
} finally {
  await browser.close();
}
