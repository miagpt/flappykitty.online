/* Настоящие вкладки Chromium: ошибка записи, событие storage и изоляция прогресса. */
import assert from 'node:assert/strict';
import http from 'node:http';
import puppeteer from 'puppeteer-core';
import { createServer } from './serve.mjs';

let executablePath = process.env.CHROME_PATH;
let args = ['--no-sandbox'];
if (!executablePath) {
  const chromium = (await import('@sparticuz/chromium')).default;
  executablePath = await chromium.executablePath();
  args = [...chromium.args, ...args];
}
const browser = await puppeteer.launch({ executablePath, args, headless: true });
const site = createServer({ base: '/' });
const server = http.createServer((req, res) => {
  if (req.url === '/storage-test.html') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>storage test</title>');
  site.emit('request', req, res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const context = await browser.createBrowserContext();
try {
  const page = await context.newPage();
  const other = await context.newPage();
  const url = `http://127.0.0.1:${server.address().port}/storage-test.html`;
  await page.goto(url);
  await other.goto(url);
  await page.evaluate(async () => {
    localStorage.setItem('flappykitty.save.v1', JSON.stringify({ epoch: 1, hearts: 10 }));
    window.save = (await import('/assets/js/storage.js')).save;
    window.save.data;
    window.eventsSeen = 0;
    window.addEventListener('storage', (e) => { if (e.key === 'flappykitty.save.v1') window.eventsSeen++; });
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      if (args[0] === 'flappykitty.save.v1') throw new DOMException('quota', 'QuotaExceededError');
      return original.apply(this, args);
    };
    window.save.addHearts(20);
  });
  await other.evaluate(() => localStorage.setItem('flappykitty.save.v1', JSON.stringify({ epoch: 1, hearts: 12 })));
  await page.waitForFunction('window.eventsSeen > 0');
  assert.equal(await page.evaluate(() => window.save.data.hearts), 30);
  assert.equal(await other.evaluate(() => JSON.parse(localStorage.getItem('flappykitty.save.v1')).hearts), 12);
  await page.evaluate(() => window.save.completeRound(1, 3, 4));
  assert.equal(await page.evaluate(() => window.save.isRoundOpen(2)), true);
  console.log('✓ Chromium: событие второй вкладки не стирает несохранённый прогресс.');
  const gameURL = `http://127.0.0.1:${server.address().port}/play.html`;
  for (const [width, height] of [[320, 480], [360, 740], [568, 320], [1280, 800]]) {
    const ctx = await browser.createBrowserContext();
    const game = await ctx.newPage();
    await game.setViewport({ width, height });
    await game.evaluateOnNewDocument(() => {
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (key === 'flappykitty.save.v1') throw new DOMException('denied', 'SecurityError');
        return read.apply(this, arguments);
      };
    });
    await game.goto(gameURL);
    await game.waitForFunction(() => window.__fk?.screen === 'menu');
    const info = await game.evaluate(() => {
      const warn = document.querySelector('#saveWarning');
      const menu = document.querySelector('[data-name="menu"]');
      const btn = document.querySelector('#btnPlay');
      const r = warn.getBoundingClientRect(), m = menu.getBoundingClientRect();
      return { shown: !warn.hidden, text: warn.textContent.trim(), horizontal: r.left >= m.left && r.right <= m.right, compact: r.height <= 120,
        canScroll: menu.scrollHeight >= menu.clientHeight, button: !!btn };
    });
    assert.deepEqual(info, { shown: true, text: 'Сейчас браузер не может сохранить прогресс. Пока эта вкладка открыта, можно играть, но после закрытия или обновления всё исчезнет.', horizontal: true, compact: true, canScroll: true, button: true });
    await game.click('#btnPlay');
    await game.waitForFunction(() => window.__fk.screen === 'intro');
    await game.click('[data-name="intro"] [data-go="menu"]');
    await game.waitForFunction(() => window.__fk.screen === 'menu');
    assert.equal(await game.$eval('#saveWarning', (e) => e.hidden), false);
    await ctx.close();
  }
  {
    const ctx = await browser.createBrowserContext();
    const game = await ctx.newPage();
    await game.goto(gameURL);
    await game.waitForFunction(() => window.__fk?.screen === 'menu');
    assert.equal(await game.$eval('#saveWarning', (e) => e.hidden), true);
    await game.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key) {
        if (key === 'flappykitty.save.v1') throw new DOMException('quota', 'QuotaExceededError');
        return write.apply(this, arguments);
      };
      window.__fk.save.addHearts(1);
    });
    assert.equal(await game.$eval('#saveWarning', (e) => e.hidden), false, 'ошибка записи в меню сразу показывает предупреждение');
    await ctx.close();
  }
  {
    const ctx = await browser.createBrowserContext();
    const game = await ctx.newPage();
    await game.goto(gameURL);
    await game.waitForFunction(() => window.__fk?.screen === 'menu');
    await game.click('#btnPlay');
    await game.waitForFunction(() => window.__fk.screen === 'intro');
    await game.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key) {
        if (key === 'flappykitty.save.v1') throw new DOMException('quota', 'QuotaExceededError');
        return write.apply(this, arguments);
      };
      window.__fk.save.addHearts(1);
    });
    await game.click('[data-name="intro"] [data-go="menu"]');
    await game.waitForFunction(() => window.__fk.screen === 'menu');
    assert.equal(await game.$eval('#saveWarning', (e) => e.hidden), false, 'ошибка вне меню видна при возвращении');
    await ctx.close();
  }
  {
    const ctx = await browser.createBrowserContext();
    const game = await ctx.newPage();
    await game.goto(gameURL);
    await game.waitForFunction(() => window.__fk?.screen === 'menu');
    await game.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key) {
        if (key === 'flappykitty.save.v1') throw new DOMException('quota', 'QuotaExceededError');
        return write.apply(this, arguments);
      };
      const fk = window.__fk;
      fk.startRound(10);
      fk.beginPlay();
      fk.sim.flap();
      fk.sim.status = 'won';
      fk.showWin();
    });
    await game.waitForFunction(() => window.__fk.screen === 'win');
    assert.equal(await game.$eval('#winAlbumBonus', (e) => !e.hidden && e.textContent.trim()), 'Бонус-фото не сохранено: хранилище недоступно.');
    await ctx.close();
  }
  console.log('✓ Chromium: предупреждение при ошибке чтения и записи, переходы и размеры меню, несохранённый бонус.');

} finally {
  await context.close();
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
