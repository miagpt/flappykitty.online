/* Целевые эмуляции размеров и ввода: iPhone/iPad и два профиля ноутбука.
   Важно: это Chromium, не iOS/iPadOS/macOS/Windows и не настоящие устройства.
   Для настоящего Safari, звука, производительности и жестов нужны физические проверки. */
import assert from 'node:assert/strict';
import puppeteer, { KnownDevices } from 'puppeteer-core';
import { createServer } from './serve.mjs';
import { LEVELS, ROUNDS, roundsOf } from '../assets/js/game/levels.js';

const profiles = [
  { name: 'iPhone 13 · вертикально', device: 'iPhone 13' },
  { name: 'iPhone 13 · горизонтально', device: 'iPhone 13 landscape' },
  { name: 'iPhone 17 · вертикально (профиль Puppeteer)', device: 'iPhone 17' },
  { name: 'iPhone 17 · горизонтально (профиль Puppeteer)', device: 'iPhone 17 landscape' },
  // В линейке 2026 года вышли iPhone 17e, iPhone 18 Pro, iPhone 18 Pro Max и iPhone Duo.
  // Готового профиля Puppeteer для них нет: ниже только гипотетическая область, не спецификация устройства.
  { name: 'iPhone 18 Pro · гипотетическая область 402×874', device: 'iPhone 13', dimensions: [402, 874] },
  { name: 'iPhone 18 Pro · гипотетическая область 874×402', device: 'iPhone 13 landscape', dimensions: [874, 402] },
  { name: 'iPad Pro 11 · вертикально', device: 'iPad Pro 11' },
  { name: 'iPad Pro 11 · горизонтально', device: 'iPad Pro 11 landscape' },
  // Только предполагаемая рабочая область, а не установленная модель или размер дисплея владельца.
  { name: 'MacBook · предполагаемая область 1440×900', viewport: { width: 1440, height: 900 } },
  { name: 'MacBook · предполагаемая область 1280×800', viewport: { width: 1280, height: 800 } },
  { name: 'Lenovo IdeaPad L340 · предполагаемая область 1366×768', viewport: { width: 1366, height: 768 } },
  { name: 'Lenovo IdeaPad L340 · предполагаемая область 1536×864', viewport: { width: 1536, height: 864 } },
];

// Фильтр нужен для диагностики конкретного профиля; без него выполняются все профили.
const only = process.argv[2]?.toLowerCase();
const selected = only ? profiles.filter((p) => p.name.toLowerCase().includes(only)) : profiles;
if (!selected.length) {
  console.error(`Профиль не найден: ${process.argv[2]}`);
  process.exit(2);
}

let executablePath = process.env.CHROME_PATH;
let args = ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'];
if (!executablePath) {
  const chromium = (await import('@sparticuz/chromium')).default;
  executablePath = await chromium.executablePath();
  args = [...chromium.args, ...args];
}
const server = createServer({ base: '/' });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}/`;
const browser = await puppeteer.launch({ executablePath, args, headless: true });
const waitScreen = (page, name) => page.waitForFunction((n) => window.__fk?.screen === n, { timeout: 30000 }, name);
// Геометрия начала и конца окна после завершения CSS-анимации; scrollTop возвращаем обратно.
// Эта проверка не моделирует системные вырезы и безопасные области устройства.
async function checkPanel(page, name) {
  const panel = `.screen[data-name="${name}"] .panel`;
  await page.$eval(panel, async (el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))));
  const geometry = await page.evaluate((n) => {
    const screen = document.querySelector(`.screen[data-name="${n}"]`);
    const panel = screen.querySelector('.panel');
    const stage = document.getElementById('stage').getBoundingClientRect();
    screen.scrollTop = 0;
    const first = panel.getBoundingClientRect();
    const top = first.top >= stage.top - 1;
    const horizontal = first.left >= stage.left - 1 && first.right <= stage.right + 1;
    screen.scrollTop = screen.scrollHeight;
    const bottom = panel.getBoundingClientRect().bottom <= stage.bottom + 1;
    screen.scrollTop = 0;
    return { top, bottom, horizontal };
  }, name);
  assert.deepEqual(geometry, { top: true, bottom: true, horizontal: true }, `${name}: окно недоступно целиком при прокрутке`);
}

const failures = [];
console.log(`Движок: ${await browser.version()}. Только эмуляция, не тест на устройствах.`);
try {
  for (const profile of selected) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    const errors = [];
    const pending = new Set();
    page.on('request', (request) => pending.add(request));
    page.on('requestfinished', (request) => pending.delete(request));
    page.on('requestfailed', (request) => pending.delete(request));
    let phase = 'страницы';
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      if (profile.device) {
        const base = KnownDevices[profile.device];
        assert.ok(base, `нет профиля Puppeteer: ${profile.device}`);
        const viewport = profile.dimensions ? { ...base.viewport, width: profile.dimensions[0], height: profile.dimensions[1] } : base.viewport;
        await page.emulate({ ...base, viewport });
      } else await page.setViewport(profile.viewport);
      const tap = (selector) => profile.device ? page.tap(selector) : page.click(selector);
      const navigate = async (file, options) => {
        try { return await page.goto(origin + file, options); }
        catch (error) { throw new Error(`навигация ${file}, этап ${phase}: ${error.message}; незавершённых запросов страницы: ${pending.size} (${[...pending].slice(0, 8).map((r) => new URL(r.url()).pathname).join(', ')})`, { cause: error }); }
      };
      let dimensions;
      for (const file of ['index.html', 'mia.html', 'gallery.html', 'love.html', 'worlds.html']) {
        const response = await navigate(file, { waitUntil: 'networkidle0' });
        assert.equal(response.status(), 200, `${file}: статус`);
        const geometry = await page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth }));
        assert.ok(geometry.content <= geometry.width + 1, `${file}: горизонтальное переполнение ${JSON.stringify(geometry)}`);
      }
      await navigate('gallery.html', { waitUntil: 'networkidle0' });
      assert.deepEqual(
        await page.$$eval('.album-section', (secs) => secs.map((s) => s.querySelectorAll('.photo').length)),
        LEVELS.map((l) => roundsOf(l.id).length + 1)
      );
      assert.equal(await page.$$eval('.album-bonus .photo[hidden]', (els) => els.length), LEVELS.length);
      await tap('.album-section .photo:not([hidden])');
      await page.waitForFunction(() => document.getElementById('lightbox').open);
      assert.equal(await page.$eval('#lbCount', (e) => e.textContent.trim()), `1 / ${ROUNDS.length}`);
      await tap('#lbNext');
      assert.equal(await page.$eval('#lbCount', (e) => e.textContent.trim()), `2 / ${ROUNDS.length}`);
      await tap('#lbClose');
      await page.waitForFunction(() => !document.getElementById('lightbox').open);

      phase = 'первая загрузка игры';
      await navigate('play.html?sw=1', { waitUntil: 'networkidle0' });
      await waitScreen(page, 'menu');
      await tap('#btnPlay');
      await waitScreen(page, 'intro');
      await checkPanel(page, 'intro');
      await tap('#btnGo');
      await waitScreen(page, 'play');
      dimensions = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
      if (profile.device) await page.touchscreen.tap(Math.round(dimensions.width / 2), Math.round(dimensions.height / 2));
      else await page.keyboard.press('Space');
      await page.waitForFunction(() => window.__fk.sim.status === 'playing', { timeout: 5000 });
      await tap('#btnPause');
      await waitScreen(page, 'pause');
      await checkPanel(page, 'pause');
      await tap('#btnResume');
      await waitScreen(page, 'play');
      // Синтетическое событие: проверка обработчика, а не реального фонового режима ОС.
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await waitScreen(page, 'pause');
      await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      assert.equal(await page.evaluate(() => window.__fk.screen), 'pause', 'возврат не снимает паузу автоматически');
      await tap('#btnResume');
      await waitScreen(page, 'play');
      // Изменение viewport — не физический поворот и не проверка вырезов/safe-area.
      if (profile.device) {
        const oldViewport = page.viewport();
        await page.setViewport({ ...oldViewport, width: oldViewport.height, height: oldViewport.width, isLandscape: !oldViewport.isLandscape });
        await page.waitForFunction((w) => innerWidth === w, {}, oldViewport.height);
        assert.equal(await page.evaluate(() => window.__fk.screen), 'play', 'экран после изменения размера');
        // Проверяем доступность управления после смены размера, а не просто название экрана.
        await tap('#btnPause');
        await waitScreen(page, 'pause');
        await checkPanel(page, 'pause');
        await tap('#btnResume');
        await waitScreen(page, 'play');
        await page.setViewport(oldViewport);
        await page.waitForFunction((w) => innerWidth === w, {}, oldViewport.width);
      }
      // Контролируемый финал: проверяем связку победа → сохранение → альбом, не полное прохождение человеком.
      await page.evaluate(() => {
        const fk = window.__fk;
        fk.startRound(10); fk.beginPlay(); fk.sim.flap(); fk.sim.status = 'won'; fk.showWin();
      });
      await waitScreen(page, 'win');
      await checkPanel(page, 'win');
      assert.equal(await page.$eval('#winAlbumBonus', (e) => !e.hidden && e.textContent.trim()), 'Бонус-фото открыто в альбоме.');
      await navigate('gallery.html', { waitUntil: 'networkidle0' });
      assert.deepEqual(await page.$$eval('.album-bonus .photo', (els) => els.map((e) => !e.hidden)), LEVELS.map((_, i) => i === 0));

      // Service worker в локальном защищённом контексте: оболочка доступна без сети после первой загрузки.
      phase = 'повторная загрузка перед offline';
      // networkidle0 может не наступить при фоновых запросах SW; проверяем конкретную
      // готовность игры и контролирующий worker ниже, не ожидая тишины всей сети.
      await navigate('play.html?sw=1', { waitUntil: 'domcontentloaded' });
      await waitScreen(page, 'menu');
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 30000 });
      await page.setOfflineMode(true);
      try { await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }); }
      catch (error) { throw new Error(`offline-перезагрузка play.html: ${error.message}; незавершённых запросов страницы: ${pending.size} (${[...pending].slice(0, 8).map((r) => new URL(r.url()).pathname).join(', ')})`, { cause: error }); }
      await waitScreen(page, 'menu');
      assert.equal(await page.evaluate(() => !!window.__fk.renderer.sticker), true, 'облик Мии загружен offline');
      phase = 'offline-галерея';
      await navigate('gallery.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction(() => !document.querySelector('[data-bonus-level="1"] .photo').hidden);
      await tap('[data-bonus-level="1"] .photo');
      await page.waitForFunction(() => document.getElementById('lightbox').open && document.getElementById('lbImg').naturalWidth > 0, { timeout: 15000 });
      assert.equal(await page.$eval('#lbCap', (e) => e.textContent.trim()), 'Это точно мне?', 'открытый бонус доступен offline');
      await page.setOfflineMode(false);
      assert.deepEqual(errors, [], 'ошибки JavaScript');
      console.log(`✓ ${profile.name} (профиль ${dimensions.width}×${dimensions.height}): страницы, панели${profile.device ? ', изменение размера' : ''}, управление, синтетический фон, бонус, offline`);
    } catch (e) {
      failures.push(`${profile.name}: ${e.message}`);
      console.error(`✗ ${profile.name}: ${e.message}`);
    } finally {
      await page.setOfflineMode(false).catch(() => {});
      await context.close();
    }
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
console.log(`\nЦелевые эмуляции: ${selected.length - failures.length}/${selected.length}; реальных устройств и Safari здесь нет.`);
if (failures.length) process.exitCode = 1;
