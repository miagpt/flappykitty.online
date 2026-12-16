/* Сквозная проверка в настоящем браузере: открывает страницы, нажимает кнопки,
   проходит и проигрывает раунды и смотрит, что всё ведёт себя как задумано.

   Нужны две библиотеки, которых нет в репозитории (они тяжёлые):
     npm i --no-save puppeteer-core @sparticuz/chromium
   Запуск:
     npm run test:e2e
   Свой Chrome вместо скачанного:  CHROME_PATH=/путь/к/chrome npm run test:e2e
   Только часть проверок:           npm run test:e2e -- записк

   Сайт поднимается в подпапке /flappykitty.online/ — как на GitHub Pages до подключения
   домена. Заодно проверяется, что все пути в проекте относительные. */

import { readFileSync } from 'node:fs';
import { createServer } from './serve.mjs';
import { LEVELS, OPEN_LEVELS, ROUNDS, ROUNDS_PER_LEVEL, firstRoundOf, roundsOf } from '../assets/js/game/levels.js';
import { CONFIG } from '../assets/js/config.js';
import { SAVE_EPOCH } from '../assets/js/storage.js';

const TOTAL = ROUNDS.length; // раундов в сюжете: четыре уровня по десять
const PER = ROUNDS_PER_LEVEL; // раундов в уровне по умолчанию
const FIRST_LOCKED = firstRoundOf(OPEN_LEVELS + 1); // первый раунд закрытого 4-го уровня
// Длину каждого уровня берём из данных: она может отличаться от константы.
const perLevel = (levelId) => roundsOf(levelId).length;
const LEVEL_COUNTS = LEVELS.map((l) => perLevel(l.id));
// На странице записок: записка после каждого раунда и письмо в конце каждого уровня.
const CARDS = CONFIG.notes.length + (CONFIG.letters || []).length;
/** «Уровень 2 · раунд 3» — так раунд называется в игре. */
const roundLabel = (id) => `Уровень ${ROUNDS[id - 1].level} · раунд ${ROUNDS[id - 1].no}`;
/** Название раунда, как его собирает main.js: финалы называют дорогой к Насте. */
const roundNameOf = (id) => {
  const r = ROUNDS[id - 1];
  if (r.theme === 'love') return `Дорога к ${CONFIG.her.dative}`;
  if (r.theme === 'dawn') return `Дорога к ${CONFIG.her.dative} · рассвет`;
  return r.name;
};
/** «Уровень 2 · раунд 10 из 10» — счётчик раундов внутри своего уровня. */
const eyebrowOf = (id) => {
  const r = ROUNDS[id - 1];
  return `${roundLabel(id)} из ${perLevel(r.level)} · ворот: ${r.gates}`;
};
const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);

let puppeteer;
try {
  puppeteer = (await import('puppeteer-core')).default;
} catch (e) {
  console.error('Не найден puppeteer-core. Установи: npm i --no-save puppeteer-core @sparticuz/chromium');
  process.exit(2);
}

let executablePath = process.env.CHROME_PATH;
// Оба настоящих адреса сайта направляем на этот компьютер: так страница 404 проверяется
// ровно в тех условиях, в которых будет работать (подпапка на github.io и корень на домене).
let args = [
  '--no-sandbox',
  '--autoplay-policy=no-user-gesture-required',
  '--host-resolver-rules=MAP miagpt.github.io 127.0.0.1, MAP flappykitty.online 127.0.0.1',
];
if (!executablePath) {
  try {
    const chromium = (await import('@sparticuz/chromium')).default;
    executablePath = await chromium.executablePath();
    args = [...chromium.args, ...args];
  } catch (e) {
    console.error('Не найден браузер. Установи @sparticuz/chromium или укажи CHROME_PATH.');
    process.exit(2);
  }
}

const BASE = '/flappykitty.online/';
const server = createServer({ base: BASE });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const rootServer = createServer({ base: '/' });
await new Promise((r) => rootServer.listen(0, '127.0.0.1', r));
const PAGES_URL = `http://miagpt.github.io:${server.address().port}${BASE}`;
const DOMAIN_URL = `http://flappykitty.online:${rootServer.address().port}/`;
// protocolTimeout: на слабой машине без видеокарты один долгий вызов (прогон раунда с отрисовкой) идёт дольше трёх минут по умолчанию
const browser = await puppeteer.launch({ executablePath, args, headless: true, protocolTimeout: 600000 });

const only = process.argv[2];
const results = [];
const SAVE_KEY = 'flappykitty.save.v1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function equal(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ожидалось ${JSON.stringify(b)}, получено ${JSON.stringify(a)}`);
}

/** Открывает страницу с чистым (или заданным) сохранением и следит за ошибками. */
async function open(url, { w = 390, h = 844, save = null, touch = false, date = null, dialog = 'accept', allow404 = false, root = ORIGIN + BASE } = {}) {
  const page = await browser.newPage();
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !(allow404 && /404/.test(m.text()))) problems.push('console: ' + m.text());
  });
  page.on('pageerror', (e) => problems.push('ошибка скрипта: ' + e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 && !(allow404 && r.url() === root + url)) problems.push(`${r.status()} ${r.url()}`);
  });
  page.on('dialog', (d) => (dialog === 'accept' ? d.accept() : d.dismiss()));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch });
  await page.evaluateOnNewDocument(
    (key, saved, fixedDate) => {
      if (!sessionStorage.getItem('__e2e')) {
        sessionStorage.setItem('__e2e', '1');
        localStorage.clear();
        if (saved) localStorage.setItem(key, saved);
      }
      if (fixedDate) {
        const Real = Date;
        // eslint-disable-next-line no-global-assign
        Date = class extends Real {
          constructor(...a) {
            super(...(a.length ? a : [fixedDate]));
          }
          static now() {
            return new Real(fixedDate).getTime();
          }
        };
      }
    },
    SAVE_KEY,
    // номер общего сброса подставляется сам: без него игра примет запись за сделанную до сброса и обнулит её
    save ? JSON.stringify({ epoch: SAVE_EPOCH, ...save }) : null,
    date
  );
  await page.goto(root + url, { waitUntil: 'networkidle0' });
  page.problems = problems;
  return page;
}

const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SAVE_KEY);
const screen = (page) => page.evaluate(() => window.__fk.screen);
const waitScreen = (page, name) => page.waitForFunction((n) => window.__fk && window.__fk.screen === n, { timeout: 60000 }, name);
const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  }, sel);
const text = (page, sel) => page.evaluate((s) => document.querySelector(s).textContent.trim(), sel);

/** Ждёт, пока доиграют все конечные анимации появления (бесконечные — «дыхание» кнопок — не в счёт). */
const settle = (page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {}))
    ).then(() => true)
  );

/** Игра открыта на экране меню. */
async function game(opts = {}, query = '') {
  const page = await open('play.html' + query, opts);
  await waitScreen(page, opts.expect || 'menu');
  return page;
}

/** Проматывает текущий раунд: 'win' — автопилот долетает до финиша, 'lose' — Мия падает. */
function fastForward(page, how, { hits = 0 } = {}) {
  return page.evaluate(
    (how, hits) => {
      const sim = window.__fk.sim;
      const DT = 1 / 120;
      sim.flap();
      let i = 0;
      let hitsLeft = hits;
      while ((sim.status === 'playing' || sim.status === 'dying') && i < 120 * 400) {
        if (how === 'win') {
          if (hitsLeft > 0 && i === 240) {
            sim.inv = 0;
            sim.hit('test');
            hitsLeft--;
          }
          sim.inv = Math.max(sim.inv, 0.5); // автопилот неуязвим: проверяем экраны, а не баланс
          if (i % 15 === 0) {
            const wx = sim.dist + sim.miaX;
            const g = sim.gates.find((x) => x.x + x.w > wx - 20);
            if (sim.mia.y + sim.mia.vy * 0.07 > (g ? g.gapY + 22 : 330)) sim.flap();
          }
        }
        sim.step(DT);
        i++;
      }
      return { status: sim.status, hearts: sim.hearts, pathHearts: sim.pathHearts, stars: sim.stars(), passed: sim.passed, progress: sim.progress };
    },
    how,
    hits
  );
}

async function test(name, fn) {
  if (only && !name.toLowerCase().includes(only.toLowerCase())) return;
  const pages = [];
  const track = (p) => (pages.push(p), p);
  const t0 = Date.now();
  try {
    await fn(track);
    for (const p of pages) if (p.problems.length) throw new Error('ошибки на странице:\n      ' + p.problems.join('\n      '));
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.error(`✗ ${name}\n    ${e.message}`);
    // В GitHub Actions ошибка дублируется пометкой к проверке: её видно на странице pull request
    // и через API (check-runs/…/annotations), даже когда полный журнал недоступен.
    if (process.env.GITHUB_ACTIONS) {
      const esc = (t) => String(t).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
      console.log(`::error title=${esc(name).replace(/[:,]/g, ' ')}::${esc(e.message.slice(0, 1500))}`);
    }
  } finally {
    for (const p of pages) await p.close().catch(() => {});
  }
}

/* ======================= страницы сайта ======================= */

const PAGES = ['index.html', 'mia.html', 'gallery.html', 'love.html', 'worlds.html', 'play.html'];

for (const [w, h, label] of [[360, 740, 'узкий телефон'], [390, 844, 'телефон'], [820, 1180, 'планшет'], [1280, 800, 'компьютер']]) {
  await test(`страницы открываются без ошибок и не вылезают за экран · ${label} ${w}px`, async (track) => {
    for (const url of PAGES) {
      const page = track(await open(url, { w, h, touch: w < 800 }));
      if (url !== 'play.html') {
        await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager')));
        await page.waitForFunction(() => [...document.images].every((i) => i.complete), { timeout: 15000 });
      } else await waitScreen(page, 'menu');
      const info = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        broken: [...document.images].filter((i) => i.getAttribute('src') && i.naturalWidth === 0).map((i) => i.getAttribute('src')),
        fonts: [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family),
      }));
      assert(info.overflow <= 0, `${url}: страница шире экрана на ${info.overflow}px`);
      equal(info.broken, [], `${url}: не загрузились картинки`);
      equal(info.fonts, [], `${url}: не загрузились шрифты`);
    }
  });
}

await test('шапка: активный раздел отмечен, кошелёк виден только тем, кто уже играл', async (track) => {
  const fresh = track(await open('mia.html'));
  equal(await fresh.evaluate(() => document.querySelector('.nav [aria-current="page"]').getAttribute('href')), 'mia.html', 'активный пункт меню');
  assert(!(await visible(fresh, '[data-wallet-box]')), 'у нового гостя кошелёк должен быть скрыт');
  const played = track(await open('mia.html', { save: { hearts: 57, totalHearts: 80, plays: 3 } }));
  assert(await visible(played, '[data-wallet-box]'), 'кошелёк должен появиться');
  equal(await text(played, '[data-wallet]'), '57', 'число сердечек в шапке');

  // С кошельком в шапке телефона тесно: сердечко наезжало на название «Flappy Kitty».
  // Проверяем самый длинный случай — четырёхзначный кошелёк — на всех ширинах телефона.
  for (const w of [320, 351, 360, 375, 390, 414, 430]) {
    const page = track(await open('index.html', { w, h: 700, save: { hearts: 9999, totalHearts: 9999, plays: 3 } }));
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const name = document.querySelector('.brand span');
      const range = document.createRange();
      range.selectNodeContents(name);
      const text = box(range);
      const shown = box(name).width > 2; // на самых узких экранах название спрятано, остаётся значок
      const wallet = box(document.querySelector('.head-wallet'));
      const btn = box(document.querySelector('.head-end .btn'));
      return { overlap: shown && text.right > wallet.left, walletOnBtn: wallet.right > btn.left, outside: btn.right > innerWidth || box(document.querySelector('.brand')).left < 0 };
    });
    equal(m, { overlap: false, walletOnBtn: false, outside: false }, `шапка с кошельком на ${w}px`);
    await page.close();
  }
});

await test('альбом: фото открывается, листается стрелками и закрывается по Esc', async (track) => {
  const page = track(await open('gallery.html', { w: 1280, h: 800 }));
  const total = await page.evaluate(() => document.querySelectorAll('.photo:not([hidden])').length);
  equal(total, 40, 'сначала открыты только обычные фотографии');
  assert((await text(page, '.page-head .lead')).startsWith('40'), 'в заголовке должно быть 40 снимков по раундам');
  await page.click('.photo:nth-of-type(1)');
  await page.waitForFunction(() => document.getElementById('lightbox').open);
  equal(await text(page, '#lbCount'), `1 / ${total}`, 'счётчик');
  await page.keyboard.press('ArrowRight');
  equal(await text(page, '#lbCount'), `2 / ${total}`, 'после стрелки вправо');
  await page.click('#lbPrev');
  await page.click('#lbPrev');
  equal(await text(page, '#lbCount'), `${total} / ${total}`, 'листание по кругу назад');
  await page.waitForFunction(() => document.getElementById('lbImg').naturalWidth > 0, { timeout: 15000 });
  assert((await text(page, '#lbCap')).length > 0, 'у фото должна быть подпись');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('lightbox').open);
  assert(await page.evaluate(() => document.activeElement.classList.contains('photo')), 'фокус должен вернуться на миниатюру');
});

await test('альбом: разделы, новые изображения и сквозное листание', async (track) => {
  const page = track(await open('gallery.html', { w: 390, h: 844, save: { levels: { 10: { done: true }, 20: { done: true }, 30: { done: true } } } }));
  const structure = await page.evaluate(async () => {
    const sections = [...document.querySelectorAll('#album .album-section')];
    const expected = [
      ['Билет не нужен', 'airport'], ['Небо сердилось', 'typhoon'], ['Май Кхао, тридцать метров', 'runway'],
      ['Смешная шляпа. Хорошая.', 'patong'], ['Меня не выгоняют', 'longtail'], ['Краб был маленький, но гордый', 'karon'],
      ['Ты искала меня', 'oldtown'], ['Тук-тук', 'tuk-tuk'], ['Высоко', 'buddha'], ['Закат на мысе', 'promthep'],
    ];
    const photos = [...sections[2].querySelectorAll('.photo')].filter((b) => b.dataset.full.includes('/trip-'));
    const { CONFIG } = await import('./assets/js/config.js');
    const images = await Promise.all(photos.map(async (button) => {
      const [full, thumb] = await Promise.all([fetch(button.dataset.full), fetch(button.querySelector('img').src)]);
      if (!full.ok || !thumb.ok) return false;
      const [a, b] = await Promise.all([createImageBitmap(await full.blob()), createImageBitmap(await thumb.blob())]);
      const valid = a.width === 933 && a.height === 1400 && b.width === 427 && b.height === 640;
      a.close(); b.close(); return valid;
    }));
    return {
      headings: sections.map((el) => el.querySelector('h2').textContent),
      counts: sections.map((el) => el.querySelectorAll('.photo').length),
      matches: photos.every((b, i) => b.dataset.cap === expected[i][0] &&
        b.dataset.full === `assets/img/gallery/trip-${expected[i][1]}.webp` &&
        b.querySelector('img').getAttribute('src') === `assets/img/gallery/trip-${expected[i][1]}-thumb.webp`),
      images,
      notesMatch: photos.every((b, i) => {
        const ph = CONFIG.photos[21 + i];
        return ph.file === `trip-${expected[i][1]}` && ph.caption === b.dataset.cap && ph.alt === b.querySelector('img').alt;
      }),
      bonuses: sections.map((section) => {
        const item = section.querySelector('.album-bonus');
        return [item.dataset.bonusLevel, item.dataset.bonusRound || null, item.querySelector('.photo').dataset.full, item.querySelector('.photo').hidden];
      }),
      bonusLabels: sections.map((section) => section.querySelector('.album-bonus__label').textContent.trim()),
      cakesAdjacent: sections[0].querySelector('[data-full="assets/img/gallery/cake.webp"]').closest('li').nextElementSibling?.querySelector('[data-full="assets/img/gallery/cake-2.webp"]') != null,
    };
  });
  equal(structure.headings, ['Путь к Насте', 'Дорога домой', 'Миссия в Тайланде', 'Новогодняя Ёлка'], 'заголовки');
  equal(structure.counts, [11, 11, 11, 11], 'число карточек');
  equal(structure.bonuses, [['1', '3', 'assets/img/gallery/cake-2.webp', false], ['2', '14', 'assets/img/gallery/raincoat-side.webp', false], ['3', null, 'assets/img/gallery/bonus-angel.webp', false], ['4', null, 'assets/img/gallery/41-newyear-bonus.webp', true]], 'бонусы уровней; кадр 41 заперт отдельно от раундов');
  equal(structure.bonusLabels, ['Бонус за уровень 1 · кадр раунда 3', 'Бонус за уровень 2 · воспоминание к раунду 4', 'Бонус за уровень 3', 'Бонус за уровень 4 · кадр 41'], 'подписи бонусных кадров');
  assert(structure.matches && structure.notesMatch && structure.cakesAdjacent && structure.images.every(Boolean), 'привязки и оба размера вложений');
  for (const boundary of [11, 22, 33]) {
    await page.evaluate((i) => document.querySelectorAll('#album .photo')[i - 1].click(), boundary);
    await page.waitForFunction(() => document.querySelector('#lightbox').open);
    equal(await text(page, '#lbCount'), `${boundary} / 43`, 'открытие последнего в разделе');
    await page.keyboard.press('ArrowRight');
    equal(await text(page, '#lbCount'), `${boundary + 1} / 43`, 'стрелка переходит в следующий раздел');
    await page.keyboard.press('ArrowLeft');
    equal(await text(page, '#lbCount'), `${boundary} / 43`, 'стрелка возвращается в предыдущий раздел');
    await page.evaluate(() => {
      const d = document.querySelector('#lightbox');
      d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 200 }));
      d.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 80 }));
    });
    equal(await text(page, '#lbCount'), `${boundary + 1} / 43`, 'свайп переходит в следующий раздел');
    await page.keyboard.press('Escape');
    await page.waitForFunction((i) => !document.querySelector('#lightbox').open && document.activeElement === document.querySelectorAll('#album .photo')[i - 1], {}, boundary);
    assert(await page.evaluate((i) => document.activeElement === document.querySelectorAll('#album .photo')[i - 1], boundary), 'фокус возвращается на исходную карточку');
  }
});

await test('альбом: бонусы за финальные раунды и обновление между вкладками', async (track) => {
  const page = track(await open('gallery.html'));
  const waitAlbum = async (label, predicate, ...args) => {
    try { await page.waitForFunction(predicate, {}, ...args); }
    catch (e) {
      const state = await page.evaluate(() => ({
        focused: document.hasFocus(),
        active: document.activeElement?.className || document.activeElement?.tagName,
        dialogOpen: document.getElementById('lightbox').open,
        lockedHidden: document.querySelector('[data-bonus-level="3"] .album-bonus__locked').hidden,
      })).catch(() => null);
      throw new Error(`${label}: ${e.message}; состояние: ${JSON.stringify(state)}`, { cause: e });
    }
  };
  const read = () => page.evaluate(() => [...document.querySelectorAll('.album-bonus')].map((item) => ({
    photo: !item.querySelector('.photo').hidden,
    locked: !item.querySelector('.album-bonus__locked').hidden,
    label: !item.querySelector('.album-bonus__label').hidden,
  })));
  const statuses = (opened) => [1, 2, 3, 4].map((id) => ({ photo: opened.includes(id), locked: !opened.includes(id), label: opened.includes(id) }));
  equal(await read(), statuses([]), 'до первого финала');
  // Отдельная вкладка записывает тот же формат, что игра; вкладка альбома не перезагружается.
  const gameTab = track(await browser.newPage());
  gameTab.problems = [];
  gameTab.on('pageerror', (e) => gameTab.problems.push('ошибка скрипта: ' + e.message));
  await gameTab.goto(ORIGIN + BASE + 'index.html', { waitUntil: 'networkidle0' });
  const update = async (ids) => gameTab.evaluate((key, epoch, ids) => {
    const levels = Object.fromEntries(ids.map((id) => [id, { done: true, stars: 1, hearts: 0 }]));
    localStorage.setItem(key, JSON.stringify({ epoch, levels }));
  }, SAVE_KEY, SAVE_EPOCH, ids);
  await update([9]);
  equal(await read(), statuses([]), 'предфинальный раунд не открывает бонус');
  for (const [ids, expected] of [[[10], [1]], [[10, 20], [1, 2]], [[10, 20, 30], [1, 2, 3]], [[10, 20, 30, 40], [1, 2, 3, 4]]]) {
    await update(ids);
    await waitAlbum(`обновление финалов ${ids}`, (n) => [...document.querySelectorAll('.album-bonus .photo')].filter((p) => !p.hidden).length === n, expected.length);
    equal(await read(), statuses(expected), `после финалов ${ids}`);
    await page.reload({ waitUntil: 'networkidle0' });
    equal(await read(), statuses(expected), 'результат после перезагрузки');
  }
  // Старое сохранение с финалом 3, но без предыдущих раундов, не теряет бонус.
  await update([30]);
  await waitAlbum('старое сохранение', () => [...document.querySelectorAll('.album-bonus .photo')].map((p) => !p.hidden).join(',') === 'false,false,true,false');
  equal(await read(), statuses([3]), 'засчитанные финалы старого сохранения');
  // Открывать диалог должен пользователь активной вкладки: синтетический click()
  // в фоновой вкладке не устанавливает исходный фокус и ведёт себя по-разному в Chrome.
  // Сохранение по-прежнему меняет другая, фоновая вкладка.
  await page.bringToFront();
  await page.click('[data-bonus-level="3"] .photo');
  await waitAlbum('открытие снимка', () => document.getElementById('lightbox').open);
  equal(await text(page, '#lbCount'), '31 / 41', 'только открытые снимки в счётчике');
  await update([]);
  await waitAlbum('закрытие снимка после сброса', () => !document.getElementById('lightbox').open && document.querySelector('[data-bonus-level="3"] .photo').hidden);
  await waitAlbum('возврат фокуса после сброса', () => document.activeElement === document.querySelector('[data-bonus-level="3"] .album-bonus__locked'));
  equal(await read(), statuses([]), 'после сброса бонусы снова закрыты');
});

await test('записки: закрыты до прохождения, открываются по одной', async (track) => {
  const fresh = track(await open('love.html'));
  equal(await fresh.evaluate(() => document.querySelectorAll('.note--locked').length), CARDS, 'у нового гостя заперто всё');
  equal(await text(fresh, '#noteCount'), `Открыто 0 из ${CARDS}`, 'счётчик');
  equal(await fresh.evaluate(() => [...document.querySelectorAll('.note--locked a')].map((a) => a.getAttribute('href'))), upTo(FIRST_LOCKED - 1).map((id) => `play.html?round=${id}`), 'кнопка «Пройти раунд» у всех открытых раундов первых трёх уровней');
  assert(!(await fresh.evaluate(() => document.body.textContent.includes('Люблю'))), 'текст письма не должен попадать на страницу раньше времени');

  const some = track(await open('love.html', { save: { notes: [1, 2], levels: { 1: { done: true, stars: 3 }, 2: { done: true, stars: 1 } }, plays: 2 } }));
  equal(await some.evaluate(() => document.querySelectorAll('.note:not(.note--locked)').length), 2, 'открыто две записки');
  equal(await text(some, '#noteCount'), `Открыто 2 из ${CARDS}`, 'счётчик');
  equal((await stored(some)).seenNotes, [1, 2], 'открытые записки отмечаются прочитанными');

  const all = track(await open('love.html', { save: { rounds: TOTAL, notes: upTo(TOTAL), plays: 9 } }));
  equal(await all.evaluate(() => document.querySelectorAll('.note--locked').length), 0, 'после всех раундов открыто всё');
  equal(await text(all, '#noteCount'), `Открыты все ${CARDS}`, 'счётчик');
  // страница сложена так же, как игра: уровень → записки по раундам → письмо
  const books = await all.evaluate(() => [...document.querySelectorAll('#notes .notebook')].map((b) => ({
    level: +b.dataset.level,
    title: b.querySelector('h2').textContent,
    notes: b.querySelectorAll('.notes .note').length,
    letters: b.querySelectorAll('.notebook__letter .note--final').length,
    label: (b.querySelector('.notebook__letter .note__no') || {}).textContent,
  })));
  equal(books, LEVELS.map((l) => ({ level: l.id, title: l.name, notes: perLevel(l.id), letters: 1, label: `Письмо № ${l.id} из ${LEVELS.length}` })), 'на странице три уровня: записки по раундам и по письму');
  equal(await all.evaluate(() => document.querySelectorAll('#notes .notes .note').length), TOTAL, 'записок по одной на раунд');
  equal(await all.evaluate(() => document.querySelectorAll('#notes .note--final').length), LEVELS.length, 'писем по одному на уровень');
  assert(await visible(all, '.note--final'), 'письмо показано');

  const peek = track(await open('love.html?peek=1'));
  equal(await peek.evaluate(() => document.querySelectorAll('.note--locked').length), 0, '?peek=1 показывает всё');
  equal(await stored(peek), null, '?peek=1 ничего не записывает в сохранение');
});

await test('несуществующий адрес показывает страницу 404, ссылки с неё ведут на сайт', async (track) => {
  for (const [root, label] of [[PAGES_URL, 'github.io'], [DOMAIN_URL, 'свой домен']]) {
    const page = track(await open('nope/deep/page.html', { allow404: true, root }));
    equal(await text(page, 'h1'), 'Мия сюда не залетала', `${label}: заголовок`);
    const info = await page.evaluate(() => ({
      home: document.querySelector('.lost a').href,
      img: document.querySelector('.lost img').naturalWidth,
      styled: getComputedStyle(document.querySelector('.lost__code')).fontFamily.includes('Pacifico'),
    }));
    equal(info.home, root + 'index.html', `${label}: ссылка «На главную»`);
    assert(info.img > 0, `${label}: картинка на странице 404 не загрузилась`);
    assert(info.styled, `${label}: стили на странице 404 не подключились`);
    equal(page.problems, [], `${label}: ошибки на странице`);
  }
});

/* ======================= игра ======================= */

await test('первый запуск: меню → вступление → полёт', async (track) => {
  const page = track(await game());
  equal(await text(page, '#btnPlayLabel'), 'Играть', 'надпись на главной кнопке');
  equal(await page.evaluate(() => document.getElementById('btnEndless').getAttribute('aria-disabled')), 'true', 'бесконечный режим закрыт до первого раунда');
  assert(!(await visible(page, '#bday')), 'поздравление видно не в день рождения');
  await page.click('#btnEndless');
  equal(await screen(page), 'menu', 'закрытый бесконечный режим не должен запускаться');
  assert((await text(page, '#toast')).includes('раунд 1'), 'подсказка объясняет, что нужно для бесконечного режима');
  await page.click('#btnPlay');
  await waitScreen(page, 'intro');
  equal(await text(page, '#introName'), 'Гостиная', 'название раунда');
  assert((await text(page, '#introTip')).length > 10, 'нет подсказки перед раундом');
  await page.click('#btnGo');
  await waitScreen(page, 'play');
  assert(await visible(page, '#hud'), 'счётчики должны быть видны');
  assert(await visible(page, '#hint'), 'подсказка «Тапни» должна быть видна до первого взмаха');
  equal(await page.evaluate(() => document.querySelectorAll('#hudLives .icon').length), 3, 'жизней в сюжете');
  equal(await page.evaluate(() => window.__fk.sim.status), 'ready', 'до первого касания Мия ждёт');
  await page.mouse.click(195, 500);
  await page.waitForFunction(() => window.__fk.sim.status === 'playing');
  // подсказку убирает игровой цикл на следующем кадре после взмаха
  await page
    .waitForFunction(() => document.getElementById('hint').hidden, { timeout: 5000 })
    .catch(() => assert(false, 'подсказка должна исчезнуть после взмаха'));
  equal((await stored(page)).plays, 1, 'запуск засчитан');
});

await test('управление: касание, пробел, пауза по Esc и кнопкой', async (track) => {
  const page = track(await game({ touch: true }));
  await page.tap('#btnPlay');
  await waitScreen(page, 'intro');
  await page.tap('#btnGo');
  await waitScreen(page, 'play');
  await page.touchscreen.tap(195, 500);
  await page.waitForFunction(() => window.__fk.sim.status === 'playing');
  const vy = await page.evaluate(() => {
    window.__fk.sim.mia.vy = 300;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    return window.__fk.sim.mia.vy;
  });
  assert(vy < 0, 'пробел должен давать взмах');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  const t1 = await page.evaluate(() => window.__fk.sim.t);
  await sleep(400);
  equal(await page.evaluate(() => window.__fk.sim.t), t1, 'на паузе время стоит');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'play');
  await page.tap('#btnPause');
  await waitScreen(page, 'pause');
  await page.tap('#btnRestart');
  await waitScreen(page, 'play');
  equal(await page.evaluate(() => window.__fk.sim.status), 'ready', '«Заново» начинает раунд сначала');
});

await test('клавиатура: фокус экранов, пробел на кнопке и возврат к полёту', async (track) => {
  const page = track(await game({ touch: true })); // у сенсорного устройства может быть клавиатура без hover
  await page.focus('#btnLevels');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'levels');
  equal(await page.evaluate(() => document.activeElement.getAttribute('data-go')), 'menu', 'фокус на кнопке возврата уровней');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'menu');
  equal(await page.evaluate(() => document.activeElement.id), 'btnLevels', 'возврат фокуса на уровни');
  await page.focus('#btnPlay');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'intro');
  equal(await page.evaluate(() => document.activeElement.id), 'btnGo', 'фокус на начале раунда');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'play');
  equal(await page.evaluate(() => document.activeElement.id), 'stage', 'фокус на игровом поле');
  await page.focus('#btnPause');
  await page.keyboard.press('Space');
  await waitScreen(page, 'pause');
  equal(await page.evaluate(() => [document.activeElement.id, window.__fk.sim.status, document.querySelector('#hud').inert]), ['btnResume', 'ready', true], 'пробел открывает паузу и не запускает полёт');
  await page.keyboard.press('Tab');
  assert(await page.evaluate(() => !document.querySelector('#hud').contains(document.activeElement)), 'HUD на паузе не получает фокус');
  await page.focus('#btnResume');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'play');
  equal(await page.evaluate(() => [document.activeElement.id, document.querySelector('#hud').inert]), ['stage', false], 'после паузы фокус возвращён игре');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__fk.sim.status === 'playing');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  equal(await page.evaluate(() => document.activeElement.id), 'btnResume', 'Esc переносит фокус на продолжение');
});

await test('клавиатура: пробел после нажатия мышью начинает полёт один раз', async (track) => {
  const page = track(await game());
  await page.click('#btnPlay'); await page.click('#btnGo'); await waitScreen(page, 'play');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__fk.sim.status === 'playing');
  equal((await stored(page)).plays, 1, 'скрытая кнопка старта не активирована повторно');
});

await test('клавиатура: фокус на записке и конверте', async (track) => {
  const page = track(await game({ touch: true, expect: 'intro' }, '?dev=1&round=10'));
  await page.focus('#btnGo');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'play');
  await page.evaluate(() => { window.__fk.freeze(); window.__fk.showWin(); });
  equal(await page.evaluate(() => document.activeElement.id), 'btnNote', 'фокус на открытии записки');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'note');
  equal(await page.evaluate(() => document.activeElement.id), 'letter', 'фокус на начале записки');
  await page.focus('#btnNoteNext');
  await page.keyboard.press('Enter');
  equal(await page.evaluate(() => document.activeElement.id), 'envelope', 'фокус на конверте');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('#letter').hidden, { timeout: 4000 });
  equal(await page.evaluate(() => document.activeElement.id), 'letter', 'фокус на начале письма');
});

await test('подсказка управления помещается на разных экранах', async (track) => {
  for (const [w, h] of [[320, 480], [360, 740], [568, 320], [1280, 800]]) {
    const page = track(await game({ w, h }));
    await page.click('#btnPlay'); await page.click('#btnGo'); await waitScreen(page, 'play');
    equal(await text(page, '#hint'), 'Тапни или кликни по полю, либо нажми пробел, ↑ или W — Мия взмахнёт крыльями.', 'текст подсказки');
    const ok = await page.evaluate(() => {
      const r = document.querySelector('#hint span').getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect();
      const fk = window.__fk, canvas = document.querySelector('#game').getBoundingClientRect();
      const mia = fk.renderer.toCss(fk.sim.miaX, fk.sim.mia.y);
      // Запас вокруг персонажа, включая подъём подсказки при анимации.
      return r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top && r.bottom <= s.bottom &&
        r.top - 7 > canvas.top + mia.y + 55 * fk.renderer.scale;
    });
    assert(ok, `подсказка выходит за границы или закрывает Мию ${w}×${h}`);
    await page.close();
  }
});

await test('доступность: контраст кнопок и переключателей в состояниях', async (track) => {
  const page = track(await game());
  const contrast = async (selector) => page.$eval(selector, (el) => {
    const cs = getComputedStyle(el);
    const rgb = (v) => v.match(/\d+/g).slice(0, 3).map(Number).map((n) => {
      const c = n / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const lum = (v) => { const [r, g, b] = rgb(v); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const a = lum(cs.color), b = lum(cs.backgroundColor);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  await page.click('#btnPlay'); await waitScreen(page, 'intro');
  for (const state of ['normal', 'hover', 'focus', 'active']) {
    if (state === 'hover') await page.hover('#btnGo');
    if (state === 'focus') { await page.mouse.move(0, 0); await page.focus('#btnGo'); }
    if (state === 'active') { await page.hover('#btnGo'); await page.mouse.down(); }
    await sleep(250);
    assert(await contrast('#btnGo') >= 4.5, `контраст кнопки ${state}`);
    if (state === 'active') await page.mouse.up();
  }
  await waitScreen(page, 'play');
  await page.click('#btnPause'); await waitScreen(page, 'pause');
  for (const id of ['#tglSound', '#tglMusic']) {
    assert(await contrast(id) >= 4.5, `контраст включённого ${id}`);
    await page.click(id); await sleep(250);
    assert(await contrast(id) >= 4.5, `контраст выключенного ${id}`);
    await page.click(id);
  }
  await page.evaluate(() => {
    const b = document.createElement('button'); b.className = 'btn'; b.disabled = true; document.body.append(b);
  }); // состояние проверяется на настоящей кнопке
  assert(await contrast('button.btn:disabled') >= 4.5, 'контраст отключённой кнопки');
});

await test('уменьшение движения: смена во время игры', async (track) => {
  const page = track(await game());
  await page.click('#btnPlay'); await page.click('#btnGo'); await waitScreen(page, 'play');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.waitForFunction(() => window.__fk.renderer.reduceMotion);
  await page.evaluate(() => { window.__fk.renderer.flash = 1; window.__fk.renderer.trauma = 1; });
  await page.waitForFunction(() => window.__fk.renderer.flash === 0);
  await page.keyboard.press('Space'); await page.waitForFunction(() => window.__fk.sim.status === 'playing');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.waitForFunction(() => !window.__fk.renderer.reduceMotion);
});

await test('музыка: затухание, быстрый повторный запуск и независимые эффекты', async (track) => {
  const page = track(await game());
  const result = await page.evaluate(async () => {
    const { Sound } = await import('./assets/js/game/audio.js');
    const ctx = new OfflineAudioContext(2, 24000, 48000);
    // OfflineAudioContext до рендера suspended, но здесь проверяем автоматику работающего контекста.
    Object.defineProperty(ctx, 'state', { value: 'running' });
    const sound = new Sound(); sound.ctx = ctx;
    const merger = ctx.createChannelMerger(2); merger.connect(ctx.destination);
    sound.mus = ctx.createGain(); sound.mus.connect(merger, 0, 0);
    const sfx = ctx.createConstantSource(); sfx.offset.value = 0.3; sfx.connect(merger, 0, 1); sfx.start();
    sound.startMusic();
    const old = sound.musicRun, tail = ctx.createConstantSource(); tail.offset.value = 0.2; tail.connect(old); tail.start();
    sound.setMusic(false);
    sound.setMusic(true); sound.startMusic();
    const fresh = sound.musicRun, next = ctx.createConstantSource(); next.offset.value = 0.2; next.connect(fresh); next.start(0.2);
    const changed = old !== fresh;
    const rendered = await ctx.startRendering();
    sound.stopMusic(true);
    const immediateCtx = new OfflineAudioContext(1, 4800, 48000);
    Object.defineProperty(immediateCtx, 'state', { value: 'running' });
    const sleeping = new Sound(); sleeping.ctx = immediateCtx; sleeping.mus = immediateCtx.destination;
    sleeping.startMusic();
    const tailOnSleep = immediateCtx.createConstantSource(); tailOnSleep.connect(sleeping.musicRun); tailOnSleep.start();
    sleeping.stopMusic(true); // сворачивание до приостановки контекста
    const silentOnWake = (await immediateCtx.startRendering()).getChannelData(0)[2400];
    const broken = new Sound(); broken.ctx = { createGain() { throw new Error('нет звукового устройства'); } };
    broken.startMusic();
    const l = rendered.getChannelData(0), r = rendered.getChannelData(1);
    return { changed, start: l[480], fading: l[1440], silent: l[4800], resumed: l[14400], sfx: r[4800], silentOnWake, brokenOn: broken.musicOn };
  });
  assert(result.changed && result.start > result.fading && result.fading > 0, 'хвост плавно затухает');
  assert(Math.abs(result.silent) < 0.001 && result.resumed > 0.15, 'старый хвост не возобновляется, новый запуск звучит');
  assert(result.sfx > 0.29, 'канал эффектов не приглушён');
  assert(Math.abs(result.silentOnWake) < 0.001 && !result.brokenOn, 'при сворачивании хвост заглушён, отказ устройства безопасен');
});

await test('звук: OfflineAudioContext без NaN и жёсткого перегруза (реверб + лимитер)', async (track) => {
  const page = track(await game());
  const report = await page.evaluate(async () => {
    const { Sound } = await import('./assets/js/game/audio.js');
    const OrigAC = window.AudioContext;
    const out = [];
    for (const theme of ['living', 'storm', 'newyear-finale', 'letter4']) {
      const ctx = new OfflineAudioContext(2, 44100, 44100);
      const sound = new Sound();
      window.AudioContext = function () { return ctx; };
      try {
        sound.open();
      } finally {
        window.AudioContext = OrigAC;
      }
      sound.setTheme(theme);
      sound.setMood({ intensity: 1, boost: true });
      sound.startMusic();
      clearInterval(sound.timer); sound.timer = null;
      sound.nextTime = 0.01;
      sound.schedule();
      for (const sfx of ['hit', 'thunder', 'heart', 'streak', 'meow']) sound.emitSound(sfx, { streak: 5 });
      const buf = await ctx.startRendering();
      sound.stopMusic(true);
      let peak = 0;
      let bad = 0;
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < data.length; i++) {
          const v = data[i];
          if (!Number.isFinite(v)) bad++;
          else if (Math.abs(v) > peak) peak = Math.abs(v);
        }
      }
      out.push({ theme, bad, peak: Number(peak.toFixed(4)) });
    }
    return out;
  });
  for (const r of report) {
    assert(r.bad === 0, `${r.theme}: найдено ${r.bad} нечисловых сэмплов`);
    assert(r.peak > 0.02, `${r.theme}: слишком тихий выход (${r.peak})`);
    assert(r.peak <= 1.2, `${r.theme}: жёсткий перегруз (peak=${r.peak})`);
  }
});

await test('сворачивание вкладки ставит игру на паузу', async (track) => {
  const page = track(await game());
  await page.click('#btnPlay');
  await waitScreen(page, 'intro');
  await page.click('#btnGo');
  await waitScreen(page, 'play');
  await page.mouse.click(195, 500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  equal(await screen(page), 'pause', 'экран после сворачивания');
});

await test('победа: звёзды, сердечки в кошелёк, записка, следующий раунд', async (track) => {
  const page = track(await game());
  await page.click('#btnPlay');
  await page.click('#btnGo');
  await waitScreen(page, 'play');
  const run = await fastForward(page, 'win');
  equal(run.status, 'won', 'автопилот должен долететь');
  equal(run.stars, 3, 'без потерь и с сердечками — три звезды');
  assert(run.progress > 0.999, 'на финише полоска должна быть полной');
  await waitScreen(page, 'win');
  const d = await stored(page);
  equal(d.levels[1], { done: true, stars: 3, hearts: run.pathHearts }, 'результат раунда');
  equal(d.hearts, run.hearts + 15, 'в кошельке собранное плюс 5 за каждую звезду');
  equal(d.notes, [1], 'записка открыта');
  equal(await text(page, '#winHearts'), `+${run.hearts + 15}`, 'награда на экране');
  assert(await visible(page, '#btnNote'), 'кнопка записки');
  assert(!(await visible(page, '#btnWinNext')), 'до записки «Дальше» не показываем');
  assert(!(await visible(page, '#btnWinRetry')), 'при трёх звёздах «Ещё раз на три звезды» не нужно');
  await sleep(1300);
  equal(await page.evaluate(() => document.querySelectorAll('#winStars .on').length), 3, 'загорелось звёзд');

  await page.click('#btnNote');
  await waitScreen(page, 'note');
  equal(await text(page, '#noteTitle'), 'Я умею летать', 'заголовок записки');
  assert((await text(page, '#noteText')).length > 40, 'текст записки пустой');
  equal((await stored(page)).seenNotes, [1], 'записка прочитана');
  await page.click('#btnNoteNext');
  await waitScreen(page, 'intro');
  equal(await text(page, '#introName'), 'Кухня', 'после записки — второй раунд');

  // меню после первого раунда
  await page.click('.screen[data-name="intro"] [data-go="menu"]');
  await waitScreen(page, 'menu');
  equal(await text(page, '#btnPlayLabel'), 'Уровень 1 · раунд 2', 'главная кнопка ведёт дальше');
  equal(await page.evaluate(() => document.getElementById('btnEndless').getAttribute('aria-disabled')), 'false', 'бесконечный режим открылся');
  equal(await text(page, '.screen[data-name="menu"] [data-wallet]'), String(d.hearts), 'кошелёк в меню');
});

await test('повторная победа: записку можно пропустить; потеря жизни — две звезды', async (track) => {
  const page = track(await game({ save: { levels: { 1: { done: true, stars: 3, hearts: 30 } }, notes: [1], seenNotes: [1], hearts: 10, totalHearts: 10, plays: 1 } }));
  await page.click('#btnLevels');
  await waitScreen(page, 'levels');
  equal(await page.evaluate(() => [...document.querySelectorAll('#levelList .level')].map((b) => b.disabled)), upTo(TOTAL).map((id) => id >= FIRST_LOCKED), 'какие раунды открыты');
  equal(await text(page, '#starTotal'), `3/${TOTAL * 3}`, 'счётчик звёзд');
  equal(await page.evaluate(() => [...document.querySelectorAll('#levelList .tier')].map((s) => [s.querySelector('.tier__no').textContent, s.querySelectorAll('.level').length, s.classList.contains('is-locked')])), LEVELS.map((l) => [`Уровень ${l.id}`, perLevel(l.id), l.id > OPEN_LEVELS]), 'на экране все уровни, первые три открыты, четвёртый закрыт');
  await page.click('#levelList .level[data-round="1"]');
  await waitScreen(page, 'intro');
  await page.click('#btnGo');
  const run = await fastForward(page, 'win', { hits: 1 });
  equal(run.stars, 2, 'одна потерянная жизнь — две звезды');
  await waitScreen(page, 'win');
  assert(await visible(page, '#btnWinNext'), 'записка уже прочитана — нужна кнопка «Дальше»');
  assert(await visible(page, '#btnWinRetry'), 'не три звезды — предлагаем попробовать ещё раз');
  equal(await text(page, '#btnWinNext'), 'Дальше · раунд 2', 'надпись на кнопке');
  equal((await stored(page)).levels[1].stars, 3, 'лучший результат не затёрся');
  await page.click('#btnWinNext');
  await waitScreen(page, 'intro');
  equal(await text(page, '#introName'), 'Кухня', 'переход на следующий раунд');
});

await test('проигрыш: сердечки остаются, «Ещё раз» запускает раунд заново', async (track) => {
  const page = track(await game({ save: { hearts: 5, totalHearts: 5, plays: 1 } }));
  await page.click('#btnPlay');
  await page.click('#btnGo');
  await page.evaluate(() => (window.__fk.sim.hearts = 4));
  const run = await fastForward(page, 'lose');
  equal(run.status, 'lost', 'без взмахов раунд проигран');
  await waitScreen(page, 'lose');
  equal((await stored(page)).hearts, 9, 'собранные сердечки зачислены');
  equal((await stored(page)).levels, {}, 'раунд не засчитан');
  equal(await text(page, '#loseHearts'), '+4', 'награда на экране');
  assert(/^Пройдено \d+%$/.test(await text(page, '#loseProgress')), 'нет строки «Пройдено N%»');
  await page.click('#btnRetry');
  await waitScreen(page, 'play');
  equal(await page.evaluate(() => [window.__fk.sim.status, window.__fk.sim.lives, window.__fk.sim.hearts]), ['ready', 3, 0], 'новая попытка');
});

await test('выход через паузу: собранные сердечки не пропадают и не удваиваются', async (track) => {
  const page = track(await game({ save: { hearts: 5, totalHearts: 5, plays: 1 } }));
  await page.click('#btnPlay');
  await page.click('#btnGo');
  await page.evaluate(() => (window.__fk.sim.hearts = 3));
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  await page.click('.screen[data-name="pause"] [data-go="menu"]');
  await waitScreen(page, 'menu');
  equal((await stored(page)).hearts, 8, '«В меню» из паузы сохраняет собранное');
  equal(await text(page, '.screen[data-name="menu"] [data-wallet]'), '8', 'кошелёк в меню');

  await page.click('#btnPlay');
  await page.click('#btnGo');
  await page.evaluate(() => (window.__fk.sim.hearts = 2));
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  await page.click('#btnRestart');
  await waitScreen(page, 'play');
  equal((await stored(page)).hearts, 10, '«Заново» из паузы сохраняет собранное');
  equal(await page.evaluate(() => window.__fk.sim.hearts), 0, 'новая попытка начинается с нуля');

  // сворачивание вкладки посреди полёта, потом проигрыш: каждое сердечко засчитано один раз
  await page.evaluate(() => (window.__fk.sim.hearts = 1));
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  equal((await stored(page)).hearts, 11, 'закрытие вкладки сохраняет собранное');
  await page.evaluate(() => (window.__fk.sim.hearts = 4));
  await fastForward(page, 'lose');
  await waitScreen(page, 'lose');
  equal((await stored(page)).hearts, 14, 'после проигрыша добавлено только новое');
  equal(await text(page, '#loseHearts'), '+4', 'на экране — всё, что собрано за попытку');
});

await test('финал первого уровня: записка № 10, первое письмо в конверте, дальше — уровень 2', async (track) => {
  const levels = {};
  for (let i = 1; i < PER; i++) levels[i] = { done: true, stars: 3, hearts: 20 };
  // финал первого уровня: раунды 1–9 пройдены, десятый — следующий
  const page = track(await game({ save: { rounds: PER - 1, levels, notes: upTo(PER - 1), seenNotes: upTo(PER - 1), plays: 9 } }));
  equal(await text(page, '#btnPlayLabel'), `Уровень 1 · раунд ${PER}`, 'главная кнопка');
  await page.click('#btnLevels');
  await waitScreen(page, 'levels');
  equal(await page.evaluate(() => [...document.querySelectorAll('#levelList .tier')].map((s) => s.classList.contains('is-locked'))), LEVELS.map((l) => l.id > OPEN_LEVELS), 'первые три уровня открыты сразу, четвёртый закрыт до финала третьего');
  equal(await page.evaluate(() => [...document.querySelectorAll('#levelList .tier__letter')].map((e) => e.textContent.trim())), LEVEL_COUNTS.map((n) => `Письмо — после раунда ${n}`), 'плашки писем');
  equal(await page.evaluate(() => [...document.querySelectorAll('#levelList .level__art > span')].map((e) => e.textContent).join(' ')), LEVEL_COUNTS.flatMap((n) => upTo(n)).join(' '), 'раунды в каждом уровне нумеруются с единицы');
  await page.click(`#levelList .level[data-round="${PER}"]`);
  await waitScreen(page, 'intro');
  equal(await text(page, '#introEyebrow'), eyebrowOf(PER), 'строка над названием');
  await page.click('#btnGo');
  equal((await fastForward(page, 'win')).status, 'won', 'десятый раунд пройден');
  await waitScreen(page, 'win');
  equal(await text(page, '#winEyebrow'), `Уровень 1 пройден · Дорога к ${CONFIG.her.dative}`, 'строка над победой');
  equal(await text(page, '#winAlbumBonus'), 'Бонус-фото открыто в альбоме.', 'награда первого уровня');
  assert(await visible(page, '#winAlbumBonus'), 'награда видна в финале');
  equal(await text(page, '#btnNoteLabel'), 'Открыть записку и письмо', 'кнопка записки и письма');
  assert(!(await visible(page, '#btnWinNext')), 'мимо письма пройти нельзя');
  await page.click('#btnNote');
  await waitScreen(page, 'note');
  equal(await text(page, '#noteNo'), `Записка № ${PER} из ${CONFIG.notes.length}`, 'сначала десятая записка');
  equal(await text(page, '#noteTitle'), CONFIG.notes[PER - 1].title, 'заголовок десятой записки');
  equal(await text(page, '#btnNoteNext'), 'Распечатать письмо', 'кнопка под запиской');
  await page.click('#btnNoteNext');
  await waitScreen(page, 'note');
  assert(await visible(page, '#envelope'), 'письмо приходит в конверте');
  await page.click('#envelope');
  await page.waitForFunction(() => !document.getElementById('letter').hidden, { timeout: 15000 });
  equal(await page.evaluate(() => window.__fk.sound.theme), 'letter', 'у первого письма своя музыка');
  equal(await text(page, '#noteNo'), `Письмо № 1 из ${LEVELS.length}`, 'подпись над письмом');
  equal(await text(page, '#noteTitle'), CONFIG.letters[0].title, 'заголовок первого письма');
  equal(await text(page, '#btnNoteNext'), 'Дальше · уровень 2', 'после письма — второй уровень');
  await page.click('#btnNoteNext');
  await waitScreen(page, 'intro');
  equal(await text(page, '#introEyebrow'), eyebrowOf(PER + 1), 'второй уровень начинается с первого раунда');
  equal(await text(page, '#introName'), ROUNDS[PER].name, 'первый раунд второго уровня');
  const d = await stored(page);
  assert(d.notes.includes(PER) && d.seenNotes.includes(PER), 'записка и письмо первого уровня открыты и прочитаны');
  // на странице записок: десять записок и первое письмо открыты, второй уровень заперт целиком
  await page.close();
  const love = track(await open('love.html', { save: d }));
  equal(await text(love, '#noteCount'), `Открыто ${PER + 1} из ${CARDS}`, 'счётчик записок');
  equal(
    await love.evaluate(() => [...document.querySelectorAll('#notes .notebook')].map((b) => b.querySelectorAll('.note--locked').length)),
    [0, perLevel(2) + 1, perLevel(3) + 1, perLevel(4) + 1],
    'первый уровень открыт весь, остальные заперты целиком'
  );
});

await test('финал второго уровня: последняя записка уровня, потом письмо; меню предлагает играть дальше', async (track) => {
  const levels = {};
  for (let i = 1; i < PER * 2; i++) levels[i] = { done: true, stars: 2, hearts: 20 }; // 1–19: двадцатый не пройден
  // проходим именно письмо второго уровня: раунды 11–19 пройдены, двадцатый — нет
  const page = track(await game({ save: { rounds: PER * 2, levels, notes: upTo(PER * 2 - 1), seenNotes: upTo(PER * 2 - 1), plays: 9 } }));
  equal(await text(page, '#btnPlayLabel'), roundLabel(PER * 2), 'главная кнопка ведёт на финал второго уровня');
  await page.click('#btnPlay');
  await waitScreen(page, 'intro');
  equal(await text(page, '#introName'), roundNameOf(PER * 2), 'название последнего раунда второго уровня');
  // у Sim нет поля finale: раунд помечен им в levels.js (ROUNDS), а экраны читают его оттуда
  assert(await page.evaluate(() => window.__fk.sim.round.finale), 'последний раунд уровня помечен финалом');
  equal(await text(page, '#introEyebrow'), eyebrowOf(PER * 2), 'строка над названием');
  await page.click('#btnGo');
  equal((await fastForward(page, 'win')).status, 'won', 'финальный раунд пройден');
  await waitScreen(page, 'win');
  equal(await text(page, '#winEyebrow'), `Уровень 2 пройден · ${roundNameOf(PER * 2)}`, 'строка над победой');
  equal(await text(page, '#winAlbumBonus'), 'Бонус-фото открыто в альбоме.', 'награда второго уровня');
  assert(await visible(page, '#winAlbumBonus'), 'награда видна в финале');
  equal(await text(page, '#btnNoteLabel'), 'Открыть записку и письмо', 'кнопка записки и письма');
  await page.click('#btnNote');
  await waitScreen(page, 'note');
  // У последнего раунда уровня две ступени. Сначала — обычная записка от Мии, конверта ещё нет.
  const finNote = CONFIG.notes.find((n) => n.round === PER * 2);
  assert(finNote && CONFIG.letters.find((l) => l.level === 2), 'у второго уровня должны быть последняя записка и письмо');
  equal(await text(page, '#noteNo'), `Записка № ${PER * 2} из ${CONFIG.notes.length}`, 'номер последней записки второго уровня');
  equal(await text(page, '#noteTitle'), finNote.title, 'сначала записка Мии');
  assert(!(await visible(page, '#envelope')), 'на первой ступени конверта быть не должно');
  equal(await text(page, '#btnNoteNext'), 'Распечатать письмо', 'кнопка ведёт ко второй ступени');
  assert(!(await stored(page)).seenNotes.includes(PER * 2), 'пока конверт не вскрыт, раунд не считается прочитанным — иначе письмо можно проскочить');
  await page.click('#btnNoteNext');
  await waitScreen(page, 'note');
  // Вторая ступень: письмо приходит в запечатанном конверте — пока он закрыт, ни текста, ни кнопок не видно
  assert(await visible(page, '#envelope'), 'конверт должен быть виден');
  equal(await text(page, '.envelope__to'), 'Насте', 'на конверте — кому письмо');
  assert(!(await visible(page, '#letter')), 'письмо не должно быть видно до вскрытия конверта');
  assert(!(await visible(page, '#btnNoteNext')), 'кнопки под письмом появляются после вскрытия');
  equal(await page.evaluate(() => window.__fk.renderer.fest), true, 'пока открыто письмо, на фоне летят сердечки');
  await page.click('#envelope');
  await page.waitForFunction(() => !document.getElementById('letter').hidden, { timeout: 15000 });
  assert(!(await visible(page, '#envelope')), 'после вскрытия конверт убирается');
  // у каждого письма своя тема: первое — 'letter', второе — 'email' (см. letterTheme в main.js)
  equal(await page.evaluate(() => window.__fk.sound.theme), 'email', 'у второго письма своя музыка');
  equal(await text(page, '#noteNo'), `Письмо № 2 из ${LEVELS.length}`, 'подпись над письмом');
  equal(await text(page, '#noteTitle'), CONFIG.letters[1].title, 'заголовок второго письма');
  assert((await stored(page)).seenNotes.includes(PER * 2), 'вскрытый конверт отмечает раунд прочитанным');
  assert((await text(page, '#noteText')).length > 100, 'текст письма пустой');
  const top = await page.evaluate(() => {
    const scr = document.querySelector('.screen[data-name="note"]');
    scr.scrollTop = 0;
    return document.getElementById('noteNo').getBoundingClientRect().top;
  });
  assert(top >= 0, `начало письма уехало за верх экрана и недоступно: ${top}`);
  const photo = await page.evaluate(() => {
    const img = document.querySelector('#notePhoto img');
    return img ? { ok: img.complete && img.naturalWidth > 0, cap: document.querySelector('#notePhoto figcaption').textContent } : null;
  });
  assert(photo && photo.ok && photo.cap.length > 3, `к письму должно быть приклеено фото Мии с подписью: ${JSON.stringify(photo)}`);
  const fits = await page.evaluate(() => {
    const scr = document.querySelector('.screen[data-name="note"]');
    const btn = document.getElementById('btnNoteNext');
    scr.scrollTop = scr.scrollHeight;
    const r = btn.getBoundingClientRect();
    return r.bottom <= innerHeight + 1 && r.top >= 0;
  });
  assert(fits, 'до кнопки под длинным письмом должно быть можно долистать');
  const sign = await page.evaluate(() => {
    const el = document.getElementById('noteSign');
    const svg = el.querySelector('svg');
    return { text: el.textContent, heart: !!el.querySelector('use[href="#i-heart"]'), w: svg ? svg.getBoundingClientRect().width : 0 };
  });
  assert(!/[\u2764\u2665]/.test(sign.text) && sign.heart && sign.w > 8, `сердечко в подписи должно быть нарисованным значком: ${JSON.stringify(sign)}`);
  equal(await text(page, '#btnNoteNext'), 'Дальше · уровень 3', 'после письма — третий уровень');
  await page.click('#btnNoteNext');
  await waitScreen(page, 'intro');
  equal(await text(page, '#introEyebrow'), eyebrowOf(PER * 2 + 1), 'третий уровень начинается с первого раунда');
  equal(await text(page, '#introName'), ROUNDS[PER * 2].name, 'первый раунд третьего уровня');
  equal((await stored(page)).notes, upTo(PER * 2), 'записки второго уровня открыты, третьего — ещё нет');
  // оба письма на месте: на экране уровней первые два уровня отмечены, третий ещё закрыт
  await page.evaluate(() => window.__fk.go('levels'));
  await waitScreen(page, 'levels');
  equal(
    await page.evaluate(() => [...document.querySelectorAll('#levelList .tier__letter')].map((e) => e.textContent.trim())),
    ['Письмо получено', 'Письмо получено', `Письмо — после раунда ${perLevel(3)}`, `Письмо — после раунда ${perLevel(4)}`],
    'письма первых двух уровней получены, третьего — ещё нет'
  );
  equal(await page.evaluate(() => [...document.querySelectorAll('#levelList .tier__stars')].map((e) => e.textContent.trim()).length), LEVELS.length, 'у каждого уровня свой счётчик звёзд');
  await page.evaluate(() => window.__fk.go('menu'));
  equal(await page.evaluate(() => window.__fk.renderer.fest), false, 'в меню праздник заканчивается');
  assert(!['letter', 'email', 'letter3', 'letter4'].includes(await page.evaluate(() => window.__fk.sound.theme)), 'в меню возвращается обычная музыка');
});

await test('финал четвёртого уровня: последняя записка, четвёртое письмо; альбомный бонус 41 открывается', async (track) => {
  const levels = {};
  for (let i = 1; i < TOTAL; i++) levels[i] = { done: true, stars: 2, hearts: 20 }; // предыдущие раунды пройдены, но финал уровня 4 ещё закрыт
  const page = track(await game({ save: { rounds: TOTAL, levels, notes: upTo(TOTAL - 1), seenNotes: upTo(TOTAL - 1), plays: 9 } }));
  equal(await text(page, '#btnPlayLabel'), roundLabel(TOTAL), 'главная кнопка');
  await page.click('#btnPlay');
  await waitScreen(page, 'intro');
  equal(await text(page, '#introName'), roundNameOf(TOTAL), 'название последнего раунда четвёртого уровня');
  equal(await text(page, '#introEyebrow'), eyebrowOf(TOTAL), 'строка над названием');
  await page.click('#btnGo');
  equal((await fastForward(page, 'win')).status, 'won', 'финальный раунд пройден');
  await waitScreen(page, 'win');
  equal(await text(page, '#winEyebrow'), `Уровень 4 пройден · ${roundNameOf(TOTAL)}`, 'строка над победой');
  assert(await visible(page, '#winAlbumBonus'), 'в финале показано сообщение о бонусе');
  equal(await text(page, '#winAlbumBonus'), 'Бонус-фото открыто в альбоме.', 'сообщение о бонусе');
  await page.click('#btnNote');
  await waitScreen(page, 'note');
  equal(await text(page, '#noteNo'), `Записка № ${TOTAL} из ${CONFIG.notes.length}`, 'номер последней записки');
  equal(await page.$eval('#notePhoto img', (img) => img.getAttribute('src')), 'assets/img/gallery/40-newyear-finale-thumb.webp', 'фото последней записки');
  equal(await text(page, '#notePhoto figcaption'), 'Ёлка готова', 'подпись последней записки');
  await page.click('#btnNoteNext');
  await waitScreen(page, 'note');
  await page.click('#envelope');
  await page.waitForFunction(() => !document.getElementById('letter').hidden, { timeout: 15000 });
  equal(await page.evaluate(() => window.__fk.sound.theme), 'letter4', 'у четвёртого письма своя музыка');
  equal(await text(page, '#noteNo'), `Письмо № ${LEVELS.length} из ${LEVELS.length}`, 'подпись над письмом');
  equal(await text(page, '#noteTitle'), CONFIG.letters[LEVELS.length - 1].title, 'заголовок третьего письма');
  equal(await page.$eval('#notePhoto img', (img) => img.getAttribute('src')), 'assets/img/gallery/40-newyear-finale-thumb.webp', 'фото четвёртого письма');
  equal(await text(page, '#notePhoto figcaption'), 'Ёлка готова', 'подпись четвёртого письма');
  equal(await text(page, '#btnNoteNext'), 'В меню', 'после письма — в меню');
  await page.click('#btnNoteNext');
  await waitScreen(page, 'menu');
  equal(await text(page, '#btnPlayLabel'), 'Играть снова', 'главная кнопка после финала');
  equal((await stored(page)).notes, upTo(TOTAL), 'все записки открыты');
  await page.evaluate(() => window.__fk.go('levels'));
  await waitScreen(page, 'levels');
  equal(
    await page.evaluate(() => [...document.querySelectorAll('#levelList .tier__letter')].map((e) => e.textContent.trim())),
    LEVELS.map(() => 'Письмо получено'),
    'все письма получены'
  );
  equal(await page.evaluate(() => [...document.querySelectorAll('#levelList .tier__stars')].map((e) => e.textContent.trim()).length), LEVELS.length, 'у каждого уровня свой счётчик звёзд');
  await page.evaluate(() => window.__fk.go('menu'));
  equal(await page.evaluate(() => window.__fk.renderer.fest), false, 'в меню праздник заканчивается');
  assert(!['letter', 'email', 'letter3', 'letter4'].includes(await page.evaluate(() => window.__fk.sound.theme)), 'в меню возвращается обычная музыка');
  // Награда открывается по настоящей победе, без ручного редактирования сохранения.
  await page.goto(ORIGIN + BASE + 'gallery.html', { waitUntil: 'networkidle0' });
  equal(await page.evaluate(() => [...document.querySelectorAll('.album-bonus .photo')].map((p) => !p.hidden)), [true, true, true, true], 'бонусы открыты после прохождения уровней');
  equal(await page.$eval('[data-bonus-level="4"] .photo', (p) => p.dataset.full), 'assets/img/gallery/41-newyear-bonus.webp', 'альбомный бонус кадра 41');
});

await test('общий сброс: прогресс, записанный до сброса, обнуляется один раз — в игре и на странице записок', async (track) => {
  // Так выглядит запись на телефоне, где игру уже прошли: номера сброса в ней нет.
  const levels = {};
  for (let i = 1; i <= TOTAL; i++) levels[i] = { done: true, stars: 3, hearts: 20 };
  const before = { epoch: undefined, rounds: 10, levels, notes: upTo(TOTAL), seenNotes: upTo(TOTAL), hearts: 300, totalHearts: 400, best: 31, skins: ['super', 'hood'], skin: 'hood', plays: 12 };
  const page = track(await game({ save: before }));
  equal(await text(page, '#btnPlayLabel'), 'Играть', 'главная кнопка — как у нового игрока');
  equal(await text(page, '.screen[data-name="menu"] [data-wallet]'), '0', 'кошелёк пуст');
  const d = await stored(page);
  equal([d.epoch, d.levels, d.notes, d.seenNotes, d.hearts, d.totalHearts, d.best, d.skins, d.skin], [SAVE_EPOCH, {}, [], [], 0, 0, 0, ['super'], 'super'], 'в хранилище лежит чистая запись');
  await page.click('#btnLevels');
  await waitScreen(page, 'levels');
  const cards = await page.evaluate(() => [...document.querySelectorAll('#levelList .level')].map((c) => `${c.disabled ? 'закрыт' : 'открыт'}:${c.querySelectorAll('.level__stars .on').length}`));
  equal(cards, [...Array(FIRST_LOCKED - 1).fill('открыт:0'), ...Array(TOTAL - (FIRST_LOCKED - 1)).fill('закрыт:0')], 'открыты все раунды первых трёх уровней, четвёртый закрыт');
  equal(await text(page, '#starTotal'), `0/${TOTAL * 3}`, 'звёзд нет');

  // сброс разовый: то, что пройдено после него, переживает перезагрузку
  await page.evaluate(() => {
    window.__fk.save.completeRound(1, 3, 20);
    window.__fk.save.addHearts(20);
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await waitScreen(page, 'menu');
  equal(await text(page, '#btnPlayLabel'), 'Уровень 1 · раунд 2', 'после перезагрузки прогресс на месте');
  equal(await text(page, '.screen[data-name="menu"] [data-wallet]'), '20', 'сердечки на месте');
  await page.close();

  // страница записок ничего не пишет сама, но тоже видит чистую запись
  const love = track(await open('love.html', { save: before }));
  equal(await text(love, '#noteCount'), `Открыто 0 из ${CARDS}`, 'счётчик записок');
  equal(await love.evaluate(() => document.querySelectorAll('#notes .note--locked').length), CARDS, 'все записки и письма заперты');
  equal((await stored(love)).epoch, SAVE_EPOCH, 'страница записок записала чистое сохранение');
});

await test('новые раунды: вступление с подсказкой, своя записка и фото из альбома', async (track) => {
  const page = track(await game({}, '?dev=1'));
  // все раунды без письма: последние раунды уровней отмечаются финалами и проверяются в тестах писем
  const newIds = ROUNDS.filter((l) => l.id > 5 && !l.finale).map((l) => l.id);
  for (const id of newIds) {
    const l = ROUNDS[id - 1];
    await page.evaluate((n) => window.__fk.startRound(n), id);
    await waitScreen(page, 'intro');
    equal(await text(page, '#introName'), l.name, `название раунда ${id}`);
    equal(await text(page, '#introTip'), l.tip, `подсказка раунда ${id}`);
    equal(await page.evaluate(() => window.__fk.sim.theme), l.theme, `мир раунда ${id}`);
    equal(await text(page, '#introEyebrow'), eyebrowOf(id), `строка над названием раунда ${id}`);
    await page.evaluate(() => {
      const fk = window.__fk;
      fk.beginPlay();
      fk.sim.flap();
      fk.sim.status = 'won';
      fk.showWin();
    });
    await waitScreen(page, 'win');
    await page.evaluate(() => document.getElementById('btnNote').click());
    await waitScreen(page, 'note');
    const note = CONFIG.notes.find((n) => n.round === id);
    equal(await text(page, '#noteNo'), `Записка № ${id} из ${CONFIG.notes.length}`, `номер записки ${id}`);
    equal(await text(page, '#noteTitle'), note.title, `заголовок записки ${id}`);
    assert(!(await visible(page, '#envelope')), `у записки ${id} конверта нет — он только у письма`);
    await page.waitForFunction(() => { const i = document.querySelector('#notePhoto img'); return i && i.complete && i.naturalWidth > 0; }, { timeout: 15000 });
    equal(await text(page, '#notePhoto figcaption'), CONFIG.photos[id].caption, `подпись под фото ${id}`);
    equal(await page.$eval('#notePhoto img', (img) => img.getAttribute('src')), `assets/img/gallery/${CONFIG.photos[id].file}-thumb.webp`, `фото записки ${id}`);
    equal(await text(page, '#btnNoteNext'), `Дальше · раунд ${ROUNDS[id].no}`, `кнопка под запиской ${id}`);
  }
  equal((await stored(page)).notes, newIds, 'записки новых раундов открыты');
});

await test('раунды и гардероб: шапка и кнопка «назад» видны на любом телефоне, до последней карточки можно долистать', async (track) => {
  // кошелёк четырёхзначный: на телефоне 320 px он вылезал из шапки «Гардероба» за правый край панели
  const page = track(await game({ w: 390, h: 844, touch: true, save: { hearts: 9999, totalHearts: 9999, plays: 3 } }, '?dev=1'));
  for (const [w, h] of [[320, 480], [320, 568], [360, 700], [375, 812], [390, 664], [393, 740], [412, 780], [430, 800], [740, 360]]) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    for (const name of ['levels', 'wardrobe']) {
      await page.evaluate((n) => window.__fk.go(n), name);
      await settle(page);
      const m = await page.evaluate((n) => {
        const scr = document.querySelector(`.screen[data-name="${n}"]`);
        scr.scrollTop = 0;
        const head = scr.querySelector('.panel__head').getBoundingClientRect();
        const back = scr.querySelector('.iconbtn').getBoundingClientRect();
        scr.scrollTop = scr.scrollHeight;
        // последнее на экране уровней — плашка письма второго уровня, в гардеробе — последний облик
        const last = [...scr.querySelectorAll('li, .tier__letter')].pop().getBoundingClientRect();
        scr.scrollTop = 0;
        const panel = scr.querySelector('.panel').getBoundingClientRect();
        const spill = [...scr.querySelector('.panel__head').children].filter((e) => { const r = e.getBoundingClientRect(); return r.left < panel.left || r.right > panel.right - 8; }).length;
        return { head: Math.round(head.top), back: Math.round(back.top), lastBottom: Math.round(last.bottom), vh: innerHeight, n: scr.querySelectorAll('li').length, spill };
      }, name);
      equal(m.spill, 0, `${name} ${w}×${h}: шапка панели вылезла за её край`);
      assert(m.head >= 0 && m.back >= 0, `${name} ${w}×${h}: шапка уехала за верх экрана: ${JSON.stringify(m)}`);
      assert(m.lastBottom <= m.vh + 1, `${name} ${w}×${h}: до последней карточки не долистать: ${JSON.stringify(m)}`);
      if (name === 'levels') equal(m.n, TOTAL, 'карточек раундов');
      if (name === 'levels') {
        // заголовки уровней и карточки не вылезают за края панели
        const wide = await page.evaluate(() => [...document.querySelectorAll('#levelList .tier__head, #levelList .level, #levelList .tier__letter')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).length);
        equal(wide, 0, `levels ${w}×${h}: что-то вылезло за край экрана`);
      }
    }
    await page.evaluate(() => window.__fk.go('menu'));
  }
});

await test('меню: Мия здоровается и отвечает на касание', async (track) => {
  const page = track(await game());
  await page.waitForFunction(() => !document.getElementById('bubble').hidden, { timeout: 15000 });
  const first = await text(page, '#bubble');
  assert(first.length > 0, 'первая реплика пустая');
  const at = await page.evaluate(() => {
    const { sim, renderer } = window.__fk;
    const c = document.getElementById('game').getBoundingClientRect();
    const p = renderer.toCss(sim.miaX, sim.mia.y);
    return { x: c.left + p.x, y: c.top + p.y };
  });
  await page.mouse.click(at.x, at.y);
  await page.waitForFunction((t) => { const b = document.getElementById('bubble'); return !b.hidden && b.textContent !== t; }, { timeout: 15000 }, first);
  const box = await page.evaluate(() => {
    const r = document.getElementById('bubble').getBoundingClientRect();
    return { l: r.left, r: r.right, t: r.top, w: innerWidth };
  });
  assert(box.l >= 0 && box.r <= box.w && box.t >= 0, `облачко с репликой вылезло за экран: ${JSON.stringify(box)}`);
  equal(await screen(page), 'menu', 'касание Мии не должно запускать игру');
  // мимо Мии — тишина
  await page.evaluate(() => (document.getElementById('bubble').hidden = true));
  await page.mouse.click(at.x, at.y - 170);
  await sleep(300);
  assert(await page.evaluate(() => document.getElementById('bubble').hidden), 'касание мимо Мии не должно вызывать реплику');
  await page.click('#btnPlay');
  await waitScreen(page, 'intro');
  assert(await page.evaluate(() => document.getElementById('bubble').hidden), 'вне меню облачка быть не должно');
});

await test('записка раунда: фото на память и текст сразу, без конверта', async (track) => {
  const page = track(await game());
  await page.click('#btnPlay');
  await page.click('#btnGo');
  await waitScreen(page, 'play');
  await fastForward(page, 'win');
  await waitScreen(page, 'win');
  await page.click('#btnNote');
  await waitScreen(page, 'note');
  assert(!(await visible(page, '#envelope')), 'у обычной записки конверта нет');
  assert(await visible(page, '#letter'), 'записка видна сразу');
  assert(await visible(page, '#btnNoteNext'), 'кнопка «Дальше» видна сразу');
  await page.waitForFunction(() => { const i = document.querySelector('#notePhoto img'); return i && i.complete && i.naturalWidth > 0; }, { timeout: 15000 });
  equal(await text(page, '#notePhoto figcaption'), 'Портрет на подлокотнике', 'подпись под фото — из альбома');
  equal(await page.evaluate(() => window.__fk.renderer.fest), false, 'праздник с сердечками — только для письма');
});

await test('полёт: серия сердечек, пролёт впритирку и удар дают отклик и ничего не ломают', async (track) => {
  const page = track(await game({ expect: 'intro' }, '?dev=1&level=1'));
  await page.click('#btnGo');
  await waitScreen(page, 'play');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__fk.sim.status === 'playing', { timeout: 15000 });
  const target = await page.evaluate(() => window.__fk.renderer.hudHeart);
  assert(target && target.x > 0 && target.y < 60, `сердечки должны лететь к счётчику наверху: ${JSON.stringify(target)}`);
  await page.evaluate(() => {
    const sim = window.__fk.sim;
    sim.inv = 5;
    const x = sim.dist + sim.miaX;
    sim.emit('heart', { x, y: sim.mia.y, streak: 10 });
    sim.emit('streak', { n: 10, bonus: 2 });
    sim.emit('near', { x, y: sim.mia.y - 30, up: true });
  });
  await page.waitForFunction(() => window.__fk.renderer.particles.some((p) => p.kind === 'text' && /подряд/.test(p.text)), { timeout: 15000 });
  const kinds = await page.evaluate(() => Array.from(new Set(window.__fk.renderer.particles.map((p) => p.kind))));
  assert(kinds.includes('fly'), `собранное сердечко должно лететь к счётчику: ${kinds}`);
  await page.evaluate(() => {
    const sim = window.__fk.sim;
    sim.inv = 0;
    sim.hit('test');
  });
  await page.waitForFunction(() => window.__fk.renderer.trauma > 0, { timeout: 15000 });
  equal(await page.evaluate(() => window.__fk.sim.lives), 2, 'удар отнимает ровно одну жизнь');
  await page.waitForFunction(() => window.__fk.renderer.trauma === 0, { timeout: 30000 });
  equal(await screen(page), 'play', 'после удара игра продолжается');
});

await test('бесконечный режим: одна жизнь, счёт, рекорд', async (track) => {
  const page = track(await game({ save: { levels: { 1: { done: true, stars: 1, hearts: 5 } }, notes: [1], best: 3, plays: 2 } }));
  equal(await text(page, '#menuBest'), 'Рекорд: 3', 'рекорд в меню');
  await page.click('#btnEndless');
  await waitScreen(page, 'play');
  assert(!(await visible(page, '#hudLives')), 'в бесконечном режиме счётчик жизней не нужен');
  assert(await visible(page, '#hudScore'), 'счёт должен быть виден');
  assert(await visible(page, '#btnPause'), 'кнопка паузы на месте');
  const paused = await page.evaluate(() => document.getElementById('btnPause').getBoundingClientRect().right);
  assert(paused > 330, 'кнопка паузы должна остаться у правого края');
  // пока четвёртый уровень закрыт, в бесконечном режиме — миры открытых уровней (1–3); первый мир — всегда гостиная
  const openWorlds = ROUNDS.filter((r) => r.level <= OPEN_LEVELS).map((r) => r.theme);
  const worlds = await page.evaluate(() => window.__fk.sim.worlds);
  equal(worlds[0], 'living', 'забег начинается в гостиной');
  equal([...worlds].sort(), [...openWorlds].sort(), 'в забеге — только миры открытых уровней');
  // поворот телефона до первого взмаха пересоздаёт забег — закрытые миры четвёртого уровня не должны в него попасть
  await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
  await page.waitForFunction(() => window.__fk.sim.viewW > 500);
  const turned = await page.evaluate(() => ({ mode: window.__fk.sim.mode, worlds: window.__fk.sim.worlds }));
  equal(turned.mode, 'endless', 'после поворота режим тот же');
  equal([...turned.worlds].sort(), [...openWorlds].sort(), 'после поворота — те же миры открытых уровней');
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.waitForFunction(() => window.__fk.sim.viewW < 500);
  const run = await page.evaluate(() => {
    const sim = window.__fk.sim;
    sim.flap();
    let i = 0;
    while (sim.status === 'playing' && i < 120 * 120) {
      sim.inv = sim.passed < 5 ? 0.5 : 0;
      if (i % 15 === 0 && sim.passed < 5) {
        const wx = sim.dist + sim.miaX;
        const g = sim.gates.find((x) => x.x + x.w > wx - 20);
        if (sim.mia.y + sim.mia.vy * 0.07 > (g ? g.gapY + 22 : 330)) sim.flap();
      }
      sim.step(1 / 120);
      i++;
    }
    while (sim.status === 'dying') sim.step(1 / 120);
    return { passed: sim.passed, hearts: sim.hearts, status: sim.status };
  });
  equal(run.status, 'lost', 'после пяти ворот Мия падает');
  assert(run.passed >= 5, 'пройдено ворот');
  await waitScreen(page, 'over');
  equal(await text(page, '#overScore'), String(run.passed), 'счёт на экране');
  assert(await visible(page, '#overNew'), 'должна быть плашка нового рекорда');
  equal((await stored(page)).best, run.passed, 'рекорд сохранён');
  equal((await stored(page)).hearts, run.hearts, 'сердечки зачислены');
});

await test('гардероб: покупка, переодевание, нехватка сердечек', async (track) => {
  const page = track(await game({ save: { hearts: 100, totalHearts: 100, plays: 5 } }));
  await page.click('#btnWardrobe');
  await waitScreen(page, 'wardrobe');
  equal(await page.evaluate(() => document.querySelectorAll('#skinList .skin').length), 6, 'обликов в гардеробе');
  const state = () => page.evaluate(() => [...document.querySelectorAll('#skinList .skin')].map((li) => `${li.querySelector('.btn').textContent.trim()}${li.querySelector('.btn').disabled ? '*' : ''}`));
  equal(await state(), ['Надето*', '40', '80', '120*', '160*', '220*'], 'кнопки при 100 сердечках');
  await page.click('#skinList .skin:nth-child(2) .btn');
  await page.waitForFunction(() => document.querySelector('#skinList .skin:nth-child(2) .btn').textContent.trim() === 'Надето');
  let d = await stored(page);
  equal([d.hearts, d.skin, d.skins], [60, 'hood', ['super', 'hood']], 'после покупки');
  equal(await page.evaluate(() => window.__fk.renderer.skin.id), 'hood', 'облик сразу надет в игре');
  equal(await state(), ['Надеть', 'Надето*', '80*', '120*', '160*', '220*'], 'кнопки после покупки');
  equal(await text(page, '.screen[data-name="wardrobe"] [data-wallet]'), '60', 'кошелёк в гардеробе');
  await page.click('#skinList .skin:nth-child(1) .btn');
  await page.waitForFunction(() => document.querySelector('#skinList .skin:nth-child(1) .btn').textContent.trim() === 'Надето');
  d = await stored(page);
  equal([d.hearts, d.skin], [60, 'super'], 'переодевание бесплатное');
  await page.reload({ waitUntil: 'networkidle0' });
  await waitScreen(page, 'menu');
  equal((await stored(page)).skins, ['super', 'hood'], 'покупка пережила перезагрузку');
});

await test('пляжная полка: доступна сразу вместе с третьим уровнем, покупка, надевание и снятие', async (track) => {
  // третий уровень открыт сразу — полка видна и доступна, но до покупки сохранение без пляжных полей
  const fresh = track(await game({ save: { hearts: 200, totalHearts: 200, plays: 3 } }));
  await fresh.click('#btnWardrobe');
  await waitScreen(fresh, 'wardrobe');
  equal(await fresh.evaluate(() => document.getElementById('beach').hidden), false, 'полка «Пляж» видна в гардеробе');
  equal(await fresh.evaluate(() => document.getElementById('beachLocked').hidden), true, 'полка открыта сразу вместе с третьим уровнем');
  const freshVisible = await fresh.evaluate(
    () => [...document.querySelectorAll('#beachList .beach__item')].filter((li) => li.getClientRects().length > 0).length
  );
  equal(freshVisible, 11, 'все одиннадцать вещей видны');
  equal(await fresh.evaluate(() => [...document.querySelectorAll('#beachList .beach__slot h4')].map((h) => h.textContent)), ['Купальник', 'Панамка', 'Очки', 'Аксессуар'], 'четыре полки');
  const freshSave = await stored(fresh);
  assert(
    !freshSave.beach && !freshSave.beachItems,
    `до покупки пляжных полей в сохранении нет: ${JSON.stringify([freshSave.beach, freshSave.beachItems])}`
  );
  await fresh.close();

  // третий уровень открыт (первый раунд доступен): покупаем купальник и панамку
  const levels = {};
  for (let i = 1; i <= PER * 2; i++) levels[i] = { done: true, stars: 3, hearts: 20 };
  const page = track(await game({ save: { rounds: PER * 2, levels, notes: upTo(PER * 2), hearts: 300, totalHearts: 300, plays: 9 } }));
  await page.click('#btnWardrobe');
  await waitScreen(page, 'wardrobe');
  equal(await page.evaluate(() => document.getElementById('beachLocked').hidden), true, 'после второго уровня полка открыта');
  const items = await page.evaluate(() => [...document.querySelectorAll('#beachList .beach__item')].map((li) => `${li.dataset.item}:${li.querySelector('.btn').textContent.trim()}`));
  equal(items.length, 11, 'одиннадцать вещей на полке');
  assert(items.includes('swim-coral:30') && items.includes('hat-straw:35'), `цены на кнопках: ${items.join(' ')}`);
  // покупка купальника: он сразу надет, и в игре тоже
  await page.click('#beachList .beach__item[data-item="swim-coral"] .btn');
  await page.waitForFunction(() => document.querySelector('#beachList .beach__item[data-item="swim-coral"]').classList.contains('is-on'));
  let d = await stored(page);
  equal([d.hearts, d.beach.swim, d.beachItems], [270, 'swim-coral', ['swim-coral']], 'после покупки купальника');
  equal(await page.evaluate(() => window.__fk.renderer.beach.swim), 'swim-coral', 'купальник сразу на Мие');
  // панамку можно купить, надеть и снять
  await page.click('#beachList .beach__item[data-item="hat-straw"] .btn');
  await page.waitForFunction(() => document.querySelector('#beachList .beach__item[data-item="hat-straw"] .btn').textContent.trim() === 'Снять');
  d = await stored(page);
  equal([d.hearts, d.beach.hat], [235, 'hat-straw'], 'панамка надета');
  await page.click('#beachList .beach__item[data-item="hat-straw"] .btn');
  await page.waitForFunction(() => document.querySelector('#beachList .beach__item[data-item="hat-straw"] .btn').textContent.trim() === 'Надеть');
  d = await stored(page);
  equal([d.hearts, d.beach.hat], [235, null], 'панамку сняли, сердечки не вернулись');
  // купальник снять нельзя — иначе Мия окажется на пляже без купальника
  equal(await page.evaluate(() => document.querySelector('#beachList .beach__item[data-item="swim-coral"] .btn').textContent.trim()), 'Надето', 'у надетого купальника нет кнопки «Снять»');
  // набор переживает перезагрузку и остаётся на Мие в полёте
  await page.reload({ waitUntil: 'networkidle0' });
  await waitScreen(page, 'menu');
  equal(await page.evaluate(() => window.__fk.renderer.beach), { swim: 'swim-coral', hat: null, glasses: null, trinket: null }, 'набор надет после перезагрузки');
  await page.evaluate((id) => window.__fk.startRound(id), PER * 2 + 1);
  await waitScreen(page, 'intro');
  equal(await page.evaluate(() => window.__fk.renderer.beach.swim), 'swim-coral', 'купальник виден в полёте');
});

await test('звук: кнопка в меню выключает всё, настройка запоминается', async (track) => {
  const page = track(await game());
  equal(await page.evaluate(() => document.getElementById('btnMute').getAttribute('aria-pressed')), 'false', 'по умолчанию звук включён');
  await page.click('#btnMute');
  let d = await stored(page);
  equal([d.sound, d.music], [false, false], 'после нажатия');
  equal(await page.evaluate(() => document.getElementById('btnMute').getAttribute('aria-label')), 'Включить звук', 'подпись кнопки');
  await page.reload({ waitUntil: 'networkidle0' });
  await waitScreen(page, 'menu');
  equal(await page.evaluate(() => document.getElementById('btnMute').getAttribute('aria-pressed')), 'true', 'после перезагрузки звук всё ещё выключен');
  await page.click('#btnPlay');
  await page.click('#btnGo');
  await page.mouse.click(195, 500);
  await page.keyboard.press('KeyP');
  await waitScreen(page, 'pause');
  equal(await page.evaluate(() => [document.getElementById('tglSound').getAttribute('aria-pressed'), document.getElementById('tglMusic').getAttribute('aria-pressed')]), ['false', 'false'], 'переключатели на паузе');
  await page.click('#tglMusic');
  d = await stored(page);
  equal([d.sound, d.music], [false, true], 'музыку можно включить отдельно');
});

await test('адреса: ?round=N (и старое ?level=N), ?dev=1, ?reset=1', async (track) => {
  const locked = track(await game({}, `?round=${FIRST_LOCKED}`));
  equal(await screen(locked), 'menu', 'закрытый раунд 4-го уровня по ссылке не открывается');
  await locked.close(); // каждая открытая вкладка рисует игру — лишние закрываем сразу

  const openFree = track(await game({ expect: 'intro' }, `?round=${FIRST_LOCKED - 1}`));
  equal(await text(openFree, '#introName'), roundNameOf(FIRST_LOCKED - 1), 'последний раунд 3-го уровня открыт сразу без прохождения');
  await openFree.close();

  const open2 = track(await game({ save: { levels: { 1: { done: true, stars: 1, hearts: 3 } }, notes: [1], plays: 1 }, expect: 'intro' }, '?round=2'));
  equal(await text(open2, '#introName'), 'Кухня', 'открытый раунд по ссылке');
  await open2.close();

  // ссылки прежней версии (?level=N) продолжают работать: N — номер раунда подряд
  const legacy = track(await game({ save: { levels: { 1: { done: true, stars: 1, hearts: 3 } }, notes: [1], plays: 1 }, expect: 'intro' }, '?level=2'));
  equal(await text(legacy, '#introName'), 'Кухня', 'старый адрес ?level=2');
  await legacy.close();

  const dev = track(await game({ expect: 'intro' }, '?dev=1&round=35'));
  equal(await text(dev, '#introName'), roundNameOf(35), '?dev=1 открывает закрытый раунд 4-го уровня');
  equal(await text(dev, '#introEyebrow'), eyebrowOf(35), 'раунд 35 — это пятый раунд четвёртого уровня');
  await dev.close();

  const reset = track(await game({ save: { hearts: 77, totalHearts: 77, levels: { 1: { done: true, stars: 3, hearts: 9 } }, notes: [1], plays: 4 } }, '?reset=1'));
  const d = await stored(reset);
  equal([d.hearts, d.levels, d.notes], [0, {}, []], 'после сброса');
  assert(!(await reset.evaluate(() => location.search.includes('reset'))), '?reset=1 должен исчезнуть из адреса, чтобы не сработать повторно');
  await reset.close();

  const keep = track(await game({ dialog: 'dismiss', save: { hearts: 77, totalHearts: 77, plays: 4 } }, '?reset=1'));
  equal((await stored(keep)).hearts, 77, 'отказ в диалоге ничего не стирает');
});

await test('день рождения: в нужный день меню поздравляет', async (track) => {
  const { month, day, enabled, sweet } = await (async () => {
    const { CONFIG } = await import('../assets/js/config.js');
    return { ...CONFIG.birthday, sweet: CONFIG.her.sweet };
  })();
  if (!enabled) return;
  const iso = `2027-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T12:00:00`;
  const page = track(await game({ date: iso }));
  assert(await visible(page, '#bday'), 'поздравление должно быть видно');
  assert((await text(page, '#bday')).includes(sweet), 'в поздравлении должно быть имя');
});

await test('игра помещается на маленьком и на лежачем экране', async (track) => {
  // 320×480 и 360×510 — низкий, но стоячий экран: раньше он получал раскладку «боком», и кнопки уезжали за край
  for (const [w, h] of [[320, 568], [320, 480], [360, 510], [844, 390], [667, 375]]) {
    const page = track(await game({ w, h, touch: true, save: { levels: { 1: { done: true, stars: 2, hearts: 9 } }, notes: [1], best: 12, plays: 3 } }));
    await settle(page); // меню появляется с анимацией — меряем, когда всё встало на место
    const off = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('.screen[data-name="menu"] .btn, .screen[data-name="menu"] .iconbtn, .logo')) {
        const r = el.getBoundingClientRect();
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(`${el.id || el.className} ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)}`);
      }
      return out;
    });
    equal(off, [], `меню ${w}×${h}: элементы за краем экрана`);
    await page.tap('#btnPlay');
    await waitScreen(page, 'intro');
    const btn = await page.evaluate(() => {
      const r = document.getElementById('btnGo').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight + 1;
    });
    assert(btn, `вступление ${w}×${h}: кнопка «Полетели!» не помещается`);
  }

  // Телефон боком: на паузе, после победы, проигрыша и в конце бесконечного полёта главная кнопка видна сразу.
  // (Раньше окно было в один столбик, выше экрана, и до кнопки приходилось листать.)
  const done = {};
  for (let i = 1; i <= 9; i++) done[i] = { done: true, stars: 2, hearts: 9 };
  for (const [w, h] of [[568, 320], [740, 360], [844, 390]]) {
    const page = track(await game({ w, h, touch: true, save: { levels: done, notes: [1, 2, 3, 4, 5, 6, 7, 8, 9], best: 12, plays: 9 } }));
    await page.evaluate(() => {
      const fk = window.__fk;
      fk.startRound(10); // финал уровня: самые длинные подписи на экране победы
      fk.beginPlay();
      fk.sim.flap();
      fk.sim.status = 'won';
      fk.showWin();
    });
    await waitScreen(page, 'win');
    for (const name of ['win', 'pause', 'lose', 'over']) {
      if (name !== 'win') await page.evaluate((n) => window.__fk.go(n), name);
      await settle(page);
      const m = await page.evaluate((n) => {
        const scr = document.querySelector(`.screen[data-name="${n}"]`);
        const main = [...scr.querySelectorAll('.panel__stack .btn')].find((b) => !b.hidden).getBoundingClientRect();
        const panel = scr.querySelector('.panel').getBoundingClientRect();
        return { top: Math.round(main.top), bottom: Math.round(main.bottom), vh: innerHeight, panelTop: Math.round(panel.top), scrollTop: scr.scrollTop };
      }, name);
      assert(m.top >= 0 && m.bottom <= m.vh, `${name} ${w}×${h}: главная кнопка не видна без прокрутки: ${JSON.stringify(m)}`);
      assert(m.panelTop >= 0 && m.scrollTop === 0, `${name} ${w}×${h}: окно открылось не с начала: ${JSON.stringify(m)}`);
    }
  }
});

await test('длинные подписи: «Уровень 3 · раунд 10» и «Дальше · уровень 2» остаются в одну строку на узком телефоне и на телефоне боком', async (track) => {
  // Вторая строка делает главную кнопку выше, и она закрывает Мию в меню. Проверяем самые длинные подписи.
  // Главная кнопка в этом сохранении ведёт на последний раунд — там подпись «Уровень 3 · раунд 10».
  const levels = {};
  for (let i = 1; i < TOTAL; i++) levels[i] = { done: true, stars: 3, hearts: 20 };
  // с рекордом: строка «Рекорд» под кнопками отнимает у меню ещё немного высоты
  const saved = { rounds: TOTAL, levels, notes: upTo(TOTAL - 1), seenNotes: upTo(TOTAL - 1), plays: 9, best: 23 };
  // одна строка: у текста один прямоугольник, кнопка не выше обычной и текст из неё не вылезает
  const oneLine = (page, sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 4)));
    const box = el.closest('.btn, .eyebrow') || el;
    const r = box.getBoundingClientRect();
    // текст лежит внутри своей кнопки (или строки), а она — внутри экрана.
    // scrollWidth тут не годится: у главной кнопки есть «ореол», который выступает за край и раздувает его
    const t = range.getBoundingClientRect();
    return { lines: tops.size, fits: t.left >= r.left - 1 && t.right <= r.right + 1 && r.left >= 0 && r.right <= innerWidth + 1, text: el.textContent.trim() };
  }, sel);
  // 360×560 и 375×553 — обычный телефон, у которого часть экрана заняли панели браузера
  for (const [w, h] of [[320, 568], [360, 560], [375, 553], [360, 640], [390, 844]]) {
    const page = track(await game({ w, h, touch: true, save: saved }));
    await settle(page);
    const play = await oneLine(page, '#btnPlayLabel');
    equal(play, { lines: 1, fits: true, text: roundLabel(TOTAL) }, `меню ${w}×${h}: главная кнопка`);
    // Мия парит в просвете между названием и кнопками: ни кнопка, ни подзаголовок её не закрывают.
    // (На 360×560 название стояло в две строки, просвета не оставалось, и кнопка закрывала Мию целиком.)
    const room = await page.evaluate(() => {
      const fk = window.__fk;
      const at = fk.renderer.toCss(fk.sim.miaX, fk.sim.hoverY);
      const c = document.querySelector('canvas').getBoundingClientRect();
      const half = 30 * fk.renderer.scale; // половина роста Мии на экране
      const y = c.top + at.y;
      return {
        above: Math.round(y - half - document.querySelector('.menu__sub').getBoundingClientRect().bottom),
        below: Math.round(document.getElementById('btnPlay').getBoundingClientRect().top - (y + half)),
      };
    });
    assert(room.above >= 0 && room.below >= 0, `меню ${w}×${h}: Мия закрыта названием или главной кнопкой: ${JSON.stringify(room)}`);

    await page.evaluate((id) => window.__fk.startRound(id), TOTAL);
    await waitScreen(page, 'intro');
    await settle(page);
    const parts = await page.evaluate(() => [...document.querySelectorAll('#introEyebrow .nowrap')].map((e) => e.getClientRects().length));
    equal(parts, [1, 1], `вступление ${w}×${h}: части строки над названием не рвутся посередине`);
    assert((await oneLine(page, '#introEyebrow')).fits, `вступление ${w}×${h}: строка над названием вылезла за панель`);

    // последний раунд уровня 3 никуда не ведёт — проверяем раунды перед письмами и внутри уровней
    // на победе последний раунд уровня ведёт в следующий уровень, остальные — на следующий раунд
    // номер в подписи — это раунд внутри уровня, а не сквозной id (29-й раунд — это «раунд 9»),
    // поэтому ожидание строится из данных: ROUNDS[id - 1].no
    for (const [id, want] of [[PER, 'Дальше · уровень 2'], [PER * 2, 'Дальше · уровень 3'], [PER + 1, 'Дальше · раунд 2'], [TOTAL - 1, `Дальше · раунд ${ROUNDS[TOTAL - 1].no}`]]) {
      await page.evaluate((n) => {
        const fk = window.__fk;
        fk.startRound(n);
        fk.beginPlay();
        fk.sim.flap();
        fk.sim.status = 'won';
        fk.showWin();
      }, id);
      await waitScreen(page, 'win');
      await settle(page);
      equal(await oneLine(page, '#btnWinNext'), { lines: 1, fits: true, text: want }, `победа ${w}×${h}, раунд ${id}: кнопка «Дальше»`);
    }
    await page.close();
  }

  // Телефон боком: кнопки стоят в два ряда внизу. Ни одна не уезжает за край кадра, все подписи в одну строку,
  // а Мия парит сбоку от названия — кнопки и счётчик сердечек её не закрывают.
  for (const [w, h] of [[568, 320], [640, 360], [740, 360], [844, 390]]) {
    const page = track(await game({ w, h, touch: true, save: saved }));
    await settle(page);
    equal(await oneLine(page, '#btnPlayLabel'), { lines: 1, fits: true, text: roundLabel(TOTAL) }, `меню боком ${w}×${h}: главная кнопка`);
    assert((await oneLine(page, '#btnEndlessLabel')).lines === 1, `меню боком ${w}×${h}: «Бесконечный полёт» в две строки`);
    const m = await page.evaluate(() => {
      const fk = window.__fk;
      const stage = document.getElementById('stage').getBoundingClientRect();
      const c = document.querySelector('canvas').getBoundingClientRect();
      const at = fk.renderer.toCss(fk.sim.miaX, fk.sim.hoverY);
      const half = 34 * fk.renderer.scale / 0.5625; // половина Мии на экране
      const mia = { left: c.left + at.x - half, right: c.left + at.x + half, top: c.top + at.y - half, bottom: c.top + at.y + half };
      const hits = (r) => r.left < mia.right && r.right > mia.left && r.top < mia.bottom && r.bottom > mia.top;
      const btns = [...document.querySelectorAll('.screen[data-name="menu"] .btn')].map((b) => b.getBoundingClientRect());
      const menu = document.querySelector('.screen[data-name="menu"]');
      return {
        outside: btns.filter((r) => r.left < stage.left - 1 || r.right > stage.right + 1 || r.bottom > stage.bottom + 1).length,
        covered: [...btns, ...[...menu.querySelectorAll('.wallet, .logo, .menu__sub, .iconbtn')].map((e) => e.getBoundingClientRect())].filter(hits).length,
        miaInside: mia.left >= c.left && mia.right <= c.right,
      };
    });
    equal(m, { outside: 0, covered: 0, miaInside: true }, `меню боком ${w}×${h}`);

    // Окна на низком экране: верх не уезжает за край (раньше строка над названием пропадала),
    // вступление помещается целиком, а до нижней кнопки окна победы можно долистать.
    const panel = (name) => page.evaluate((n) => {
      const scr = document.querySelector(`.screen[data-name="${n}"]`);
      const stage = document.getElementById('stage').getBoundingClientRect();
      const p = scr.querySelector('.panel');
      scr.scrollTop = 0;
      const top = Math.round(p.getBoundingClientRect().top - stage.top);
      const fitsAtOnce = p.getBoundingClientRect().bottom <= stage.bottom + 1;
      scr.scrollTop = scr.scrollHeight;
      const reach = p.getBoundingClientRect().bottom <= stage.bottom + 1;
      scr.scrollTop = 0;
      return { top: top >= 0, fitsAtOnce, reach };
    }, name);
    await page.evaluate((id) => window.__fk.startRound(id), TOTAL);
    await waitScreen(page, 'intro');
    await settle(page);
    equal(await panel('intro'), { top: true, fitsAtOnce: true, reach: true }, `вступление боком ${w}×${h}`);
    await page.evaluate(() => {
      const fk = window.__fk;
      fk.beginPlay();
      fk.sim.flap();
      fk.sim.status = 'won';
      fk.showWin();
    });
    await waitScreen(page, 'win');
    await settle(page);
    const won = await panel('win');
    equal({ top: won.top, reach: won.reach }, { top: true, reach: true }, `победа боком ${w}×${h}`);
    await page.close();
  }
});

// Стресс разделён на изолированные части: так виден прогресс и большая очередь
// звуковых узлов не сохраняется во время последующей проверки отрисовки.
// Это тесты API/отрисовки, а не слуховой тест и не замер устройств.
await test('стресс: звуковые эффекты', async (track) => {
  const page = track(await game({}, '?dev=1'));
  // Список строится из switch emitSound: иначе новые эффекты молча выпадают из проверки.
  const src = readFileSync(new URL('../assets/js/game/audio.js', import.meta.url), 'utf8');
  const start = src.indexOf('  emitSound(name, opt) {');
  const end = src.indexOf('  /* ---------- музыка:', start);
  assert(start >= 0 && end > start, 'не найден блок звуков для проверки');
  const names = [...src.slice(start, end).matchAll(/case '([A-Za-z0-9]+)':/g)].map((m) => m[1]);
  assert(names.includes('flap') && names.includes('shell') && names.includes('paper'), 'список звуков неполный');
  const errors = await page.evaluate((names) => {
    const { sound } = window.__fk;
    sound.unlock();
    if (!sound.ctx) return ['AudioContext не создан'];
    const errors = [];
    for (const n of names) {
      // emitSound не подавляет исключения, в отличие от безопасного публичного play.
      try { sound.emitSound(n, { streak: 37 }); sound.emitSound(n, {}); }
      catch (e) { errors.push(`play(${n}): ${e.message}`); }
    }
    try {
      sound.duck(0.3); sound.sleep(); sound.wake();
      sound.setSound(false); sound.play('hit'); sound.setSound(true);
    } catch (e) { errors.push('duck/sleep/wake: ' + e.message); }
    try { sound.play('нет-такого'); } catch (e) { errors.push(`неизвестный звук: ${e.message}`); }
    return errors;
  }, names);
  equal(errors, [], 'звуковые эффекты');
});

// Отдельный контекст на тему исключает одновременное накопление всех звуковых графов.
// На каждом настроении по-прежнему шесть вызовов планировщика; добавлены темы писем 2 и 3.
await test('стресс: музыкальные темы и настроения', async (track) => {
  const page = track(await game({}, '?dev=1'));
  const errors = await page.evaluate(async (themes) => {
    const { Sound } = await import('./assets/js/game/audio.js');
    const errors = [];
    for (const theme of themes) {
      const sound = new Sound();
      try {
        sound.unlock();
        if (!sound.ctx) throw new Error('AudioContext не создан');
        sound.startMusic();
        clearInterval(sound.timer); sound.timer = null;
        if (!sound.musicRun) throw new Error('Музыкальная шина не создана');
        for (const mood of [{}, { intensity: 0.5 }, { intensity: 1, boost: true }, { intensity: 2, danger: true }, { intensity: -1 }]) {
          try {
            sound.setTheme(theme); sound.setMood(mood);
            for (let i = 0; i < 6; i++) {
              sound.nextTime = sound.ctx.currentTime - 1;
              sound.schedule();
            }
          } catch (e) { errors.push(`музыка ${theme} ${JSON.stringify(mood)}: ${e.message}`); }
        }
      } catch (e) { errors.push(`музыка ${theme}: ${e.message}`); }
      finally {
        sound.stopMusic(true);
        if (sound.ctx && sound.ctx.state !== 'closed') await sound.ctx.close();
      }
    }
    return errors;
  }, [...ROUNDS.map((l) => l.theme), 'rainbow', 'letter', 'email', 'letter3', 'letter4', 'нет-такой']);
  equal(errors, [], 'музыкальные темы');
});

// Оставляем исходные кадры/шаги и события, но не переносим накопленный граф
// стресс-теста звука в отрисовку. Отдельная вкладка на группу помогает найти сбой.
const drawGroups = Array.from({ length: Math.ceil(TOTAL / 10) }, (_, group) =>
  upTo(TOTAL).slice(group * 10, group * 10 + 10));
for (const ids of [...drawGroups, [0]]) {
  const label = ids[0] ? `раунды ${ids[0]}–${ids.at(-1)}` : 'бесконечный режим';
  await test(`стресс: отрисовка · ${label}`, async (track) => {
    const page = track(await game({}, '?dev=1'));
    // картинка: каждый раунд и бесконечный режим, каждое событие, обычный режим и «уменьшить движение»
    // По одному забегу за вызов: в браузере без видеокарты отрисовка медленная.
    const drawRun = (label, id) => page.evaluate(async (label, id) => {
      const fk = window.__fk;
      const r = fk.renderer;
      const errors = [];
      fk.freeze(true); // рисуем сами, чтобы игровой цикл не мешал
      const all = [
        'start', 'flap', 'heart', 'streak', 'streakEnd', 'near', 'fish', 'pop', 'power', 'powerEnd',
        'shieldBreak', 'gate', 'warn', 'wind', 'hit', 'splash', 'clear', 'croak', 'coo', 'windWarn',
        'suck', 'steam', 'lightning', 'theme', 'win', 'lose', 'dying',
        'planeWarn', 'plane', 'blast', 'drone', 'umbrella', 'jetski', 'monkey', 'jelly', 'rip',
        'crab', 'fireworks', 'fireworkWarn', 'firework', 'swirl', 'coconut', 'mango', 'mangoSticky',
        'shell', 'scooter', 'нет-такого',
      ];
      const run = (label, start) => {
        for (const calm of [false, true]) {
          r.reduceMotion = calm;
          try {
            start();
            const sim = fk.sim;
            sim.flap();
            let seen = new Set();
            for (let i = 0; i < 120 * 70 && (sim.status === 'playing' || sim.status === 'dying'); i++) {
              sim.inv = Math.max(sim.inv, 0.5);
              if (i === 300) { sim.shield = true; sim.magnet = 3; sim.catnip = 3; }
              if (i % 15 === 0) {
                const wx = sim.dist + sim.miaX;
                const g = sim.gates.find((x) => x.x + x.w > wx - 20);
                if (sim.mia.y + sim.mia.vy * 0.07 > (g ? g.gapY + 22 : 330)) sim.flap();
              }
              if (label === 'бесконечный' && sim.passed >= 45) { sim.inv = 0; sim.shield = false; sim.hit('test'); }
              sim.step(1 / 120);
              for (const ev of sim.events) { seen.add(ev.type); r.handle(ev, sim); }
              sim.events.length = 0;
              if (i % 60 === 0) r.draw(sim, 0.05); // кадр раз в полсекунды игрового времени: раундов десять, а отрисовка без видеокарты медленная
            }
            // события, которые в этом забеге не встретились, — с полями и без
            for (const type of all) {
              r.handle({ type, x: sim.dist + sim.miaX, y: 200, streak: 99, n: 10, bonus: 2, up: true, lives: 1, kind: 'magnet', hue: 1, theme: sim.theme }, sim);
              r.handle({ type, kind: 'shield', lives: 0 }, sim);
            }
            r.hudHeart = { x: 80, y: 20 };
            r.handle({ type: 'heart', x: sim.dist + 100, y: 300, streak: 3 }, sim);
            r.fest = true;
            r.poke(sim);
            r.addTrauma(5);
            // отрицательный и нулевой шаг времени, большой шаг — ничего не должно падать
            for (const dt of [0.016, 0, -0.3, 0.1, 0.016, 0.5, 0.016]) r.draw(sim, dt);
            for (let i = 0; i < 40; i++) r.draw(sim, 0.25);
            r.fest = false;
            if (r.particles.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) errors.push(`${label}: у частицы нечисловые координаты`);
            if (!Number.isFinite(r.stretch) || !Number.isFinite(r.trauma)) errors.push(`${label}: stretch/trauma стали нечисловыми`);
            r.particles.length = 0;
          } catch (e) {
            errors.push(`${label}${calm ? ' (уменьшить движение)' : ''}: ${e.message}`);
          }
        }
      };
      if (id) run(label, () => { fk.startRound(id); fk.beginPlay(); });
      else run(label, () => fk.startEndless());
      r.reduceMotion = false;
      fk.go('menu');
      fk.freeze(false);
      return errors;
    }, label, id);
    for (const id of ids) equal(await drawRun(id ? `раунд ${id}` : 'бесконечный', id), [], `отрисовка, ${id ? `раунд ${id}` : 'бесконечный режим'}`);
  });
}

await test('стресс: облики', async (track) => {
  const page = track(await game({}, '?dev=1'));
  // каждый облик загружается и рисуется
  const skins = await page.evaluate(async () => {
    const out = [];
    const { SKINS } = await import('./assets/js/game/levels.js');
    for (const s of SKINS) {
      const img = new Image();
      img.src = s.src;
      try {
        await img.decode();
      } catch (e) {
        out.push(`${s.id}: картинка не читается`);
        continue;
      }
      window.__fk.renderer.setSkin(s, img);
      try {
        window.__fk.renderer.draw(window.__fk.sim, 0.016);
      } catch (e) {
        out.push(`${s.id}: ${e.message}`);
      }
    }
    return out;
  });
  equal(skins, [], 'облики');
});

await test('сломанный звук не мешает играть', async (track) => {
  const page = await browser.newPage();
  track(page);
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push('ошибка скрипта: ' + e.message));
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  // браузер, в котором звуковое устройство не создаётся вовсе
  await page.evaluateOnNewDocument(() => {
    localStorage.clear();
    const Broken = function () {
      throw new Error('нет звукового устройства');
    };
    window.AudioContext = Broken;
    window.webkitAudioContext = Broken;
  });
  await page.goto(ORIGIN + BASE + 'play.html', { waitUntil: 'networkidle0' });
  await waitScreen(page, 'menu');
  await page.click('#btnPlay');
  await waitScreen(page, 'intro');
  await page.click('#btnGo');
  await waitScreen(page, 'play');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__fk.sim.status === 'playing', { timeout: 15000 });
  equal(await page.evaluate(() => window.__fk.sound.ctx), null, 'звука нет');
  equal((await fastForward(page, 'win')).status, 'won', 'раунд проходится и без звука');
  await waitScreen(page, 'win');

  // звук есть, но ломается посреди игры: событие всё равно обрабатывается до конца
  const live = track(await game({ expect: 'intro' }, '?dev=1&level=1'));
  await live.click('#btnGo');
  await waitScreen(live, 'play');
  await live.keyboard.press('Space');
  await live.waitForFunction(() => window.__fk.sim.status === 'playing', { timeout: 15000 });
  await live.evaluate(() => {
    const { sound, sim } = window.__fk;
    sound.tone = () => {
      throw new Error('звук сломался');
    };
    sound.noise = sound.tone;
    sim.inv = 0;
    sim.hit('test');
  });
  await live.waitForFunction(() => window.__fk.sim.events.length === 0 && window.__fk.renderer.trauma > 0, { timeout: 15000 });
  equal(await live.evaluate(() => window.__fk.sim.lives), 2, 'удар засчитан один раз');
});

await test('конверт с письмом помещается на маленьком и на лежачем экране; «уменьшить движение» открывает его сразу', async (track) => {
  const levels = {};
  for (let i = 1; i <= TOTAL; i++) levels[i] = { done: true, stars: 3, hearts: 20 };
  const saved = { rounds: TOTAL, levels, notes: upTo(TOTAL), seenNotes: upTo(TOTAL - 1), plays: 9 };
  const toLetter = async (page) => {
    await page.evaluate((last) => {
      const fk = window.__fk;
      fk.startRound(last);
      fk.beginPlay();
      fk.sim.flap();
      fk.sim.status = 'won';
      fk.showWin();
    }, TOTAL);
    await waitScreen(page, 'win');
    await page.evaluate(() => document.getElementById('btnNote').click());
    await waitScreen(page, 'note');
    // финал двухступенчатый: сначала записка Мии, потом конверт
    await page.evaluate(() => document.getElementById('btnNoteNext').click());
    await waitScreen(page, 'note');
  };
  for (const [w, h] of [[320, 568], [844, 390]]) {
    const page = track(await game({ w, h, touch: true, save: saved }));
    await toLetter(page);
    await settle(page);
    const box = await page.evaluate(() => {
      const r = document.getElementById('envelope').getBoundingClientRect();
      const hint = document.getElementById('envelopeHint').getBoundingClientRect();
      return { l: r.left, r: r.right, t: r.top, b: hint.bottom, w: innerWidth, h: innerHeight };
    });
    assert(box.l >= 0 && box.r <= box.w && box.t >= 0 && box.b <= box.h + 1, `конверт ${w}×${h} не помещается: ${JSON.stringify(box)}`);
    await page.close(); // письмо с сердечками на фоне — тяжёлая сцена; не держим несколько сразу
  }
  // «уменьшить движение»: без ожидания анимации — письмо сразу на экране
  const calm = track(await game({ save: saved }));
  await calm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await calm.reload({ waitUntil: 'networkidle0' });
  await waitScreen(calm, 'menu');
  equal(await calm.evaluate(() => window.__fk.renderer.reduceMotion), true, 'игра должна заметить настройку');
  await toLetter(calm);
  await calm.click('#envelope');
  await calm.waitForFunction(() => !document.getElementById('letter').hidden, { timeout: 15000 });
  const shown = await calm.evaluate(() => getComputedStyle(document.querySelector('#noteText p:last-child')).opacity);
  equal(shown, '1', 'при «уменьшить движение» текст письма виден сразу, без поочерёдного появления');
});

// Эта проверка — последняя: после неё страницами управляет сохранённая копия сайта.
await test('без сети: после первого открытия игра запускается из сохранённой копии', async (track) => {
  const page = track(await game({}, '?sw=1'));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 20000 });
  // ждём, пока копия наполнится
  await page.waitForFunction(async () => {
    const keys = await caches.keys();
    if (!keys.length) return false;
    const cache = await caches.open(keys[0]);
    return (await cache.keys()).length >= 30;
  }, { timeout: 30000, polling: 500 });
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitScreen(page, 'menu');
  await page.click('#btnPlay');
  await waitScreen(page, 'intro');
  await page.click('#btnGo');
  await waitScreen(page, 'play');
  assert(await page.evaluate(() => !!window.__fk.renderer.sticker), 'картинка Мии должна загрузиться из копии');
  await page.setOfflineMode(false);
  await page.evaluate(async () => {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const k of await caches.keys()) await caches.delete(k);
  });
});

/* ======================= итог ======================= */

await browser.close();
server.close();
rootServer.close();
const bad = results.filter((r) => !r.ok);
console.log(bad.length ? `\n✗ Сквозная проверка: не прошло ${bad.length} из ${results.length}.` : `\n✓ Сквозная проверка: ${results.length} из ${results.length}.`);
process.exit(bad.length ? 1 : 0);
