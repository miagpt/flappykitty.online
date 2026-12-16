/* Сценарии интерфейса без браузера: экраны, победа, записка, письмо, гардероб, страница записок.
   Запуск: node tools/scenarios.mjs [фильтр]

   Каждый сценарий идёт в своём процессе: в браузере новая страница — это новый набор модулей,
   а в Node модуль кэшируется на весь процесс. Отдельный процесс повторяет поведение браузера
   (заодно один упавший сценарий не тянет за собой остальные).

   Дополняет tools/e2e.mjs: тот работает в настоящем Chromium и проверяет ещё и вёрстку,
   размеры и прокрутку. Здесь — экраны и состояние сохранения, то есть всё, что ломается
   при правках логики. Работает и там, где Chromium не запускается (нет системных библиотек). */

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openPage, loadGame, wait, tap, shown, text, q, qa, stored, stop, fastForward, waitScreen } from './dom-harness.mjs';
import { LEVELS, OPEN_LEVELS, ROUNDS, firstRoundOf, roundsOf } from '../assets/js/game/levels.js';
import { CONFIG } from '../assets/js/config.js';

const argv = process.argv.slice(2);
const single = argv[0] === '--single'; // внутренний режим: ровно один сценарий в дочернем процессе
const one = single ? argv[1] : null;
const filter = single ? null : argv[0];
const results = [];
const perLevel = (id) => roundsOf(id).length;
const TOTAL = ROUNDS.length;
const FIRST_LOCKED = firstRoundOf(OPEN_LEVELS + 1);
const CARDS = CONFIG.notes.length + CONFIG.letters.length;
const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
const eyebrow = (id) => {
  const r = ROUNDS[id - 1];
  return `Уровень ${r.level} · раунд ${r.no} из ${perLevel(r.level)} · ворот: ${r.gates}`;
};

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function equal(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ожидалось ${JSON.stringify(b)}, получено ${JSON.stringify(a)}`);
}

async function test(name, fn) {
  // Родитель только собирает имена; запускать страницы можно лишь в дочернем процессе.
  if (!single || name !== one) return;
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.error(`✗ ${name}\n    ${e.message}`);
  } finally {
    stop();
  }
}

/** Страница игры с заданным сохранением; по умолчанию ждём экран меню (ссылка может открыть раунд сразу). */
async function game(save = null, query = '', screen = 'menu') {
  await openPage('play.html', { save, query });
  const fk = await loadGame(`?s=${Math.random().toString(36).slice(2)}`);
  await waitScreen(fk, screen);
  return fk;
}

const levelsDone = (from, to, stars = 3) => {
  const out = {};
  for (let i = from; i <= to; i++) out[i] = { done: true, stars, hearts: 20 };
  return out;
};

const NAMES = [];

/* ======================= меню и экраны ======================= */

NAMES.push('меню: кнопка ведёт в первый раунд, полёт начинается'); await test('меню: кнопка ведёт в первый раунд, полёт начинается', async () => {
  const fk = await game();
  equal(fk.screen, 'menu', 'стартовый экран');
  equal(text('#btnPlayLabel'), 'Играть', 'главная кнопка у нового игрока');
  tap(q('#btnPlay'));
  await waitScreen(fk, 'intro');
  equal(text('#introEyebrow'), eyebrow(1), 'строка над названием');
  equal(text('#introName'), ROUNDS[0].name, 'название раунда');
  assert(text('#introTip').length > 10, 'нет подсказки перед раундом');
  tap(q('#btnGo'));
  await waitScreen(fk, 'play');
});

NAMES.push('экраны уровней: четыре уровня, письма после последних раундов, карточки раундов'); await test('экраны уровней: четыре уровня, письма после последних раундов, карточки раундов', async () => {
  const fk = await game();
  fk.go('levels');
  await wait(40);
  equal(fk.screen, 'levels', 'экран уровней');
  equal(qa('#levelList .tier').length, LEVELS.length, 'уровней');
  equal(qa('#levelList .level').length, TOTAL, 'карточек раундов');
  equal(
    qa('#levelList .tier__letter').map((e) => e.textContent.trim()),
    LEVELS.map((l) => `Письмо — после раунда ${perLevel(l.id)}`),
    'плашки писем'
  );
  equal(
    qa('#levelList .tier').map((s) => s.classList.contains('is-locked')),
    LEVELS.map((l) => l.id > OPEN_LEVELS),
    'первые три уровня открыты сразу, четвёртый закрыт'
  );
  equal(qa('#levelList .level').filter((b) => !b.disabled).length, FIRST_LOCKED - 1, 'открыты все раунды первых трёх уровней');
  equal(text('#starTotal'), `0/${TOTAL * 3}`, 'счётчик звёзд');
});

NAMES.push('пауза и выход: собранные сердечки не теряются'); await test('пауза и выход: собранные сердечки не теряются', async () => {
  const fk = await game();
  fk.startRound(1);
  await waitScreen(fk, 'intro');
  tap(q('#btnGo'));
  await waitScreen(fk, 'play');
  fk.sim.hearts += 7;
  tap(q('#btnPause'));
  await waitScreen(fk, 'pause');
  tap(q('#btnMenu') || q('.screen[data-name="pause"] [data-go="menu"]'));
  await waitScreen(fk, 'menu');
  assert(stored().hearts >= 7, `сердечки из полёта должны попасть в кошелёк, а там ${stored().hearts}`);
});

/* ======================= финалы уровней и письма ======================= */

NAMES.push('финал первого уровня: записка № 10, конверт, письмо, дальше второй уровень'); await test('финал первого уровня: записка № 10, конверт, письмо, дальше второй уровень', async () => {
  const fk = await game({ rounds: TOTAL, levels: levelsDone(1, 9), notes: upTo(9), seenNotes: upTo(9), plays: 9 });
  fk.startRound(10);
  await waitScreen(fk, 'intro');
  tap(q('#btnGo'));
  await waitScreen(fk, 'play');
  equal(fastForward(fk, 'win').status, 'won', 'десятый раунд пройден');
  await waitScreen(fk, 'win');
  equal(text('#winEyebrow'), `Уровень 1 пройден · Дорога к ${CONFIG.her.dative}`, 'строка над победой');
  equal(text('#btnNoteLabel'), 'Открыть записку и письмо', 'кнопка ведёт к записке и письму');
  assert(!shown(q('#btnWinNext')), 'мимо письма пройти нельзя');
  tap(q('#btnNote'));
  await waitScreen(fk, 'note');
  equal(text('#noteNo'), `Записка № 10 из ${CONFIG.notes.length}`, 'номер записки');
  equal(text('#noteTitle'), CONFIG.notes[9].title, 'заголовок десятой записки');
  equal(text('#btnNoteNext'), 'Распечатать письмо', 'кнопка под запиской');
  tap(q('#btnNoteNext'));
  await wait(60);
  assert(shown(q('#envelope')), 'письмо приходит в конверте');
  assert(!shown(q('#letter')), 'текста письма до вскрытия не видно');
  tap(q('#envelope'));
  await wait(1500); // конверт раскрывается через 1,25 с
  assert(shown(q('#letter')), 'после вскрытия письмо видно');
  equal(fk.sound.theme, 'letter', 'у первого письма своя музыка');
  equal(text('#noteNo'), `Письмо № 1 из ${LEVELS.length}`, 'подпись над письмом');
  equal(text('#noteTitle'), CONFIG.letters[0].title, 'заголовок первого письма');
  equal(text('#btnNoteNext'), 'Дальше · уровень 2', 'после письма — второй уровень');
  tap(q('#btnNoteNext'));
  await waitScreen(fk, 'intro');
  equal(text('#introEyebrow'), eyebrow(11), 'первый раунд второго уровня');
  const d = stored();
  assert(d.notes.includes(10) && d.seenNotes.includes(10), 'записка и письмо отмечены прочитанными');
});

NAMES.push('финал второго уровня: письмо, дальше третий уровень'); await test('финал второго уровня: письмо, дальше третий уровень', async () => {
  const fk = await game({ rounds: TOTAL, levels: levelsDone(1, 19), notes: upTo(19), seenNotes: upTo(19), plays: 9 });
  fk.startRound(20);
  await waitScreen(fk, 'intro');
  tap(q('#btnGo'));
  await waitScreen(fk, 'play');
  equal(fastForward(fk, 'win').status, 'won', 'двадцатый раунд пройден');
  await waitScreen(fk, 'win');
  equal(text('#winEyebrow'), `Уровень 2 пройден · Дорога к ${CONFIG.her.dative} · рассвет`, 'строка над победой');
  tap(q('#btnNote'));
  await waitScreen(fk, 'note');
  equal(text('#noteNo'), `Записка № 20 из ${CONFIG.notes.length}`, 'записка второго уровня');
  tap(q('#btnNoteNext'));
  await wait(60);
  tap(q('#envelope'));
  await wait(1500); // конверт раскрывается через 1,25 с
  equal(fk.sound.theme, 'email', 'у второго письма своя музыка');
  equal(text('#noteTitle'), CONFIG.letters[1].title, 'заголовок второго письма');
  equal(text('#btnNoteNext'), 'Дальше · уровень 3', 'после письма — третий уровень');
  tap(q('#btnNoteNext'));
  await waitScreen(fk, 'intro');
  equal(text('#introEyebrow'), eyebrow(21), 'первый раунд третьего уровня');
  equal(text('#introName'), ROUNDS[20].name, 'название первого раунда Пхукета');
});

NAMES.push('финал игры: четвёртое письмо, «В меню», всё открыто'); await test('финал игры: четвёртое письмо, «В меню», всё открыто', async () => {
  const fk = await game({ rounds: TOTAL, levels: levelsDone(1, TOTAL - 1), notes: upTo(TOTAL - 1), seenNotes: upTo(TOTAL - 1), plays: 9 });
  equal(text('#btnPlayLabel'), `Уровень 4 · раунд ${perLevel(4)}`, 'главная кнопка ведёт на финал');
  tap(q('#btnPlay'));
  await waitScreen(fk, 'intro');
  equal(text('#introName'), ROUNDS[TOTAL - 1].name, 'название финального раунда');
  tap(q('#btnGo'));
  await waitScreen(fk, 'play');
  equal(fastForward(fk, 'win').status, 'won', 'финал пройден');
  await waitScreen(fk, 'win');
  equal(text('#winEyebrow'), `Уровень 4 пройден · ${ROUNDS[TOTAL - 1].name}`, 'строка над победой');
  tap(q('#btnNote'));
  await waitScreen(fk, 'note');
  equal(text('#noteNo'), `Записка № ${TOTAL} из ${CONFIG.notes.length}`, 'последняя записка');
  tap(q('#btnNoteNext'));
  await wait(60);
  tap(q('#envelope'));
  await wait(1500); // конверт раскрывается через 1,25 с
  equal(fk.sound.theme, 'letter4', 'у четвёртого письма своя музыка');
  equal(text('#noteTitle'), CONFIG.letters[3].title, 'заголовок четвёртого письма');
  equal(text('#btnNoteNext'), 'В меню', 'после последнего письма — в меню');
  tap(q('#btnNoteNext'));
  await waitScreen(fk, 'menu');
  equal(text('#btnPlayLabel'), 'Играть снова', 'главная кнопка после финала');
  equal(stored().notes, upTo(TOTAL), 'открыты все записки');
  assert(!['letter', 'email', 'letter3', 'letter4'].includes(fk.sound.theme), 'в меню обычная музыка');
  fk.go('levels');
  await wait(40);
  equal(qa('#levelList .tier__letter').map((e) => e.textContent.trim()), LEVELS.map(() => 'Письмо получено'), 'все письма получены');
  equal(qa('#levelList .tier').every((s) => !s.classList.contains('is-locked')), true, 'все уровни открыты');
});

NAMES.push('победа и потеря жизни: две звезды, записка открывается'); await test('победа и потеря жизни: две звезды, записка открывается', async () => {
  const fk = await game({ levels: levelsDone(1, 1), notes: [1], seenNotes: [1], hearts: 10, totalHearts: 10, plays: 1 });
  fk.startRound(1);
  await waitScreen(fk, 'intro');
  tap(q('#btnGo'));
  await waitScreen(fk, 'play');
  const run = fastForward(fk, 'win', { hits: 1 });
  equal(run.stars, 2, 'одна потерянная жизнь — две звезды');
  await waitScreen(fk, 'win');
  await wait(1300); // звёзды загораются по очереди, с задержкой 0,25–0,9 с
  equal(qa('#winStars .icon.on').length, 2, 'на экране две звезды');
  tap(q('#btnNote'));
  await waitScreen(fk, 'note');
  equal(text('#noteNo'), `Записка № 1 из ${CONFIG.notes.length}`, 'первая записка');
  tap(q('#btnNoteNext'));
  await waitScreen(fk, 'intro');
  equal(text('#introName'), ROUNDS[1].name, 'после записки — второй раунд');
  equal(text('#introEyebrow'), eyebrow(2), 'второй раунд первого уровня');
});

NAMES.push('звёзды и цель: точный порог 70 процентов'); await test('звёзды и цель: точный порог 70 процентов', async () => {
  const fk = await game();
  fk.freeze();
  for (const [collected, total, shownPercent, done, stars] of [[23, 33, 69, false, 2], [7, 10, 70, true, 3], [71, 100, 71, true, 3], [76, 1000, 7, false, 2], [708, 1000, 71, true, 3], [0, 0, 100, true, 3]]) {
    fk.startRound(1);
    const sim = fk.sim;
    sim.status = 'won'; sim.pathHearts = collected; sim.heartsTotal = total; sim.lostLives = 0;
    fk.showWin();
    equal(q('#winGoals li:nth-child(2)').classList.contains('done'), done, 'галочка у цели');
    equal(
      text('#winGoals li:nth-child(2)'),
      done ? 'Собрала достаточно сердечек — 70% от всех на маршруте' : `Собрала ${shownPercent}% сердечек — до цели 70%`,
      'процент'
    );
    equal(q('#winStars').getAttribute('aria-label'), `Звёзд: ${stars} из 3`, 'число звёзд');
  }
});

NAMES.push('проигрыш: сердечки остаются в кошельке, раунд не засчитан'); await test('проигрыш: сердечки остаются в кошельке, раунд не засчитан', async () => {
  const fk = await game({ hearts: 5, totalHearts: 5 });
  fk.startRound(1);
  await waitScreen(fk, 'intro');
  tap(q('#btnGo'));
  await waitScreen(fk, 'play');
  fk.sim.hearts += 4;
  equal(fastForward(fk, 'lose').status, 'lost', 'без взмахов раунд проигран');
  await waitScreen(fk, 'lose');
  equal(stored().levels, {}, 'раунд не засчитан');
  equal(stored().hearts, 9, 'сердечки из полёта в кошельке');
  tap(q('#btnRetry')); // «Ещё раз» сразу начинает раунд, без экрана вступления
  await waitScreen(fk, 'play');
  assert(fk.sim.t < 1, 'раунд начался заново');
});

/* ======================= гардероб ======================= */

NAMES.push('гардероб: шесть обликов, покупка и переодевание'); await test('гардероб: шесть обликов, покупка и переодевание', async () => {
  const fk = await game({ hearts: 100, totalHearts: 100, plays: 3 });
  fk.go('wardrobe');
  await wait(60);
  equal(qa('#skinList .skin').length, 6, 'обликов');
  const buttons = () => qa('#skinList .skin').map((li) => `${li.querySelector('.btn').textContent.trim()}${li.querySelector('.btn').disabled ? '*' : ''}`);
  equal(buttons().slice(0, 2), ['Надето*', '40'], 'кнопки при 100 сердечках');
  tap(q('#skinList .skin:nth-child(2) .btn'));
  await wait(60);
  equal(buttons().slice(0, 2), ['Надеть', 'Надето*'], 'после покупки');
  const d = stored();
  equal([d.hearts, d.skin, d.skins], [60, 'hood', ['super', 'hood']], 'покупка записана');
  equal(fk.renderer.skin.id, 'hood', 'облик надет в игре');
});

NAMES.push('пляжная полка: доступна сразу вместе с открытым третьим уровнем, но сохранение чистое до покупки'); await test('пляжная полка: доступна сразу вместе с открытым третьим уровнем, но сохранение чистое до покупки', async () => {
  const fk = await game({ hearts: 300, totalHearts: 300, plays: 3 });
  fk.go('wardrobe');
  await wait(60);
  assert(!q('#beach').hidden, 'полка «Пляж» есть в гардеробе');
  assert(q('#beachLocked').hidden, 'полка открыта сразу вместе с третьим уровнем');
  equal(qa('#beachList .beach__slot.is-locked').length, 0, 'слоты не заперты');
  equal(qa('#beachList .beach__item').length, 11, 'видны все одиннадцать вещей');
  const d = stored();
  assert(
    !d.beach || Object.values(d.beach).every((v) => v === null),
    `до покупки в сохранении пустой набор, получено ${JSON.stringify(d.beach)}`
  );
});

NAMES.push('пляжная полка: с третьим уровнем покупка, снятие и запрет снять купальник'); await test('пляжная полка: с третьим уровнем покупка, снятие и запрет снять купальник', async () => {
  const fk = await game({ rounds: 20, levels: levelsDone(1, 20), notes: upTo(20), hearts: 300, totalHearts: 300, plays: 9 });
  fk.go('wardrobe');
  await wait(60);
  assert(q('#beachLocked').hidden, 'с третьим уровнем полка открывается');
  equal(qa('#beachList .beach__item').length, 11, 'одиннадцать вещей');
  equal(qa('#beachList .beach__slot h4').map((h) => h.textContent), ['Купальник', 'Панамка', 'Очки', 'Аксессуар'], 'четыре слота');
  tap(q('#beachList .beach__item[data-item="swim-coral"] .btn'));
  await wait(60);
  let d = stored();
  equal([d.hearts, d.beach.swim, d.beachItems], [270, 'swim-coral', ['swim-coral']], 'купальник куплен и надет');
  equal(fk.renderer.beach.swim, 'swim-coral', 'купальник на Мие');
  tap(q('#beachList .beach__item[data-item="hat-straw"] .btn'));
  await wait(60);
  d = stored();
  equal([d.hearts, d.beach.hat], [235, 'hat-straw'], 'панамка надета');
  tap(q('#beachList .beach__item[data-item="hat-straw"] .btn'));
  await wait(60);
  d = stored();
  equal([d.hearts, d.beach.hat], [235, null], 'панамку сняли, сердечки не вернулись');
  const swimBtn = q('#beachList .beach__item[data-item="swim-coral"] .btn');
  equal(swimBtn.textContent.trim(), 'Надето', 'у купальника нет кнопки «Снять»');
  assert(swimBtn.disabled, 'кнопка купальника неактивна');
});

/* ======================= страница записок и альбом ======================= */

NAMES.push('страница записок: у нового гостя заперто всё'); await test('страница записок: у нового гостя заперто всё', async () => {
  await openPage('love.html');
  await wait(250);
  equal(text('#noteCount'), `Открыто 0 из ${CARDS}`, 'счётчик у нового гостя');
  equal(qa('.note--locked').length, CARDS, 'заперто всё');
  equal(qa('.note--locked a').map((a) => a.getAttribute('href')), upTo(FIRST_LOCKED - 1).map((id) => `play.html?round=${id}`), 'кнопка «Пройти раунд» у всех открытых раундов первых трёх уровней');
  equal(qa('#notes .notebook').length, LEVELS.length, 'четыре уровня на странице');
});

NAMES.push('страница записок: после второго уровня открыты записки и письма'); await test('страница записок: после второго уровня открыты записки и письма', async () => {
  const notes = upTo(20);
  await openPage('love.html', {
    save: { rounds: 20, levels: levelsDone(1, 20), notes, seenNotes: notes, plays: 9 },
  });
  await wait(300);
  equal(text('#noteCount'), `Открыто 22 из ${CARDS}`, 'двадцать записок и по письму за уровень 1 и 2');
  const books = qa('#notes .notebook').map((b) => ({
    level: +b.dataset.level,
    title: b.querySelector('h2').textContent,
    notes: b.querySelectorAll('.notes .note').length,
    letters: b.querySelectorAll('.notebook__letter .note--final').length,
    // открытое письмо подписано «Письмо № 1 из 3», запертое — тем же текстом в <strong>
    label:
      b.querySelector('.notebook__letter .note__no')?.textContent ??
      b.querySelector('.notebook__letter strong')?.textContent ??
      null,
  }));
  equal(
    books,
    LEVELS.map((l) => ({ level: l.id, title: l.name, notes: perLevel(l.id), letters: 1, label: `Письмо № ${l.id} из ${LEVELS.length}` })),
    'уровни: записки по раундам и по письму'
  );
  equal(qa('#notes .notebook').map((b) => b.querySelectorAll('.note--locked').length), [0, 0, perLevel(3) + 1, perLevel(4) + 1], 'третий и четвёртый уровни заперты целиком');
});

NAMES.push('альбом: все фото на месте, у каждого есть подпись'); await test('альбом: все фото на месте, у каждого есть подпись', async () => {
  await openPage('gallery.html');
  await wait(200);
  const photos = qa('.photo');
  equal(qa('#album .album-section h2').map((h) => h.textContent.trim()), ['Путь к Насте', 'Дорога домой', 'Миссия в Тайланде', 'Новогодняя Ёлка'], 'четыре раздела');
  equal(qa('#album .album-section').map((section) => section.querySelectorAll('.photo').length), [11, 11, 11, 11], 'карточки по разделам');
  equal(qa('.album-bonus').length, 4, 'по бонусу на уровень');
  assert(qa('.album-bonus .photo').every((p) => p.hidden), 'бонусы закрыты без пройденных уровней');
  const head = text('.page-head .lead');
  assert(head.startsWith('40 снимков по раундам'), `в заголовке должно быть 40 снимков по раундам, а там: ${head}`);
  for (const p of photos) {
    const img = p.querySelector('img');
    assert(img && img.getAttribute('src') && img.getAttribute('alt') !== null, 'у фото нет картинки или alt');
  }
});

NAMES.push('ссылка ?round=31: четвёртый уровень закрыт до финала третьего — открывается меню'); await test('ссылка ?round=31: четвёртый уровень закрыт до финала третьего — открывается меню', async () => {
  const fk = await game({ hearts: 40, totalHearts: 40, plays: 5 }, `?round=${FIRST_LOCKED}`);
  equal(fk.screen, 'menu', 'закрытый раунд не стартует');
  equal(fk.roundId, 1, 'раунд остался первым');
});

NAMES.push('бесконечный режим закрыт, пока не пройден раунд 1'); await test('бесконечный режим закрыт, пока не пройден раунд 1', async () => {
  const fk = await game({ hearts: 40, totalHearts: 40 });
  equal(fk.endlessOpen, false, 'у нового игрока режим закрыт');
  equal(q('#btnEndless').getAttribute('aria-disabled'), 'true', 'кнопка помечена закрытой');
  tap(q('#btnEndless'));
  await wait(120);
  equal(fk.screen, 'menu', 'нажатие не запускает забег');
  assert(text('#toast').includes('раунд 1'), `подсказка про раунд 1, а не «${text('#toast')}»`);
});

NAMES.push('бесконечный режим открыт после первого раунда'); await test('бесконечный режим открыт после первого раунда', async () => {
  const fk = await game({ rounds: 1, levels: levelsDone(1, 1), notes: upTo(1), plays: 2 });
  equal(fk.endlessOpen, true, 'после раунда 1 режим открыт');
  tap(q('#btnEndless'));
  await waitScreen(fk, 'play');
  equal(fk.mode, 'endless', 'забег начался');
});

NAMES.push('ссылка ?round=21 при пройденных двух уровнях: сразу третий уровень'); await test('ссылка ?round=21 при пройденных двух уровнях: сразу третий уровень', async () => {
  const fk = await game({ rounds: 20, levels: levelsDone(1, 20), notes: upTo(20), plays: 7 }, '?round=21', 'intro');
  equal(fk.screen, 'intro', 'экран вступления раунда');
  equal(fk.roundId, 21, 'стартовал двадцать первый раунд');
  equal(text('#introName'), 'Аэропорт дома', 'название первого раунда третьего уровня');
  equal(text('#introEyebrow'), eyebrow(21), `подпись вступления: уровень 3, раунд 1 из ${perLevel(3)}`);
});

NAMES.push('старая ссылка ?level=21 работает как ?round=21'); await test('старая ссылка ?level=21 работает как ?round=21', async () => {
  // ссылки прежней версии: ?level=N означал «раунд подряд»
  const fk = await game({ rounds: 20, levels: levelsDone(1, 20), notes: upTo(20), plays: 7 }, '?level=21', 'intro');
  equal(fk.roundId, 21, 'level= открывает тот же раунд, что и round=');
});

NAMES.push('в адресе ?round= главнее старого ?level='); await test('в адресе ?round= главнее старого ?level=', async () => {
  const fk = await game({ rounds: 20, levels: levelsDone(1, 20), notes: upTo(20), plays: 7 }, '?level=1&round=21', 'intro');
  equal(fk.roundId, 21, 'взяли ?round=');
});

NAMES.push('раунд четвёртого уровня, до которого не дошли, по ссылке не открывается'); await test('раунд четвёртого уровня, до которого не дошли, по ссылке не открывается', async () => {
  // после финала третьего уровня открыт только раунд 31: 32-й ждёт, пока пройдут 31-й
  const fk = await game({ rounds: FIRST_LOCKED - 1, levels: { [FIRST_LOCKED - 1]: { done: true, stars: 1, hearts: 10 } }, notes: [FIRST_LOCKED - 1], plays: 1 }, `?round=${FIRST_LOCKED + 1}`);
  equal(fk.screen, 'menu', 'ссылка на закрытый раунд ведёт в меню');
  equal(fk.roundId, 1, 'раунд не подменился');
});

NAMES.push('?dev=1 открывает четыре уровня, бесконечный режим и пляжную полку'); await test('?dev=1 открывает четыре уровня, бесконечный режим и пляжную полку', async () => {
  const fk = await game({ hearts: 10, totalHearts: 10 }, '?dev=1');
  equal(fk.screen, 'menu', 'стартовый экран');
  equal(fk.dev, true, 'режим проверки включён');
  equal(q('#btnEndless').getAttribute('aria-disabled'), 'false', 'кнопка бесконечного режима активна');
  fk.go('levels');
  await wait(60);
  equal(qa('#levelList .tier').length, 4, 'четыре уровня');
  assert(qa('#levelList .tier').every((t) => !t.classList.contains('is-locked')), 'все уровни открыты');
  fk.go('wardrobe');
  await wait(60);
  assert(q('#beachLocked').hidden, 'пляжная полка открыта');
  equal(fk.endlessOpen, true, 'бесконечный режим открыт');
});

NAMES.push('бесконечный режим: сердечки и запись рекорда'); await test('бесконечный режим: сердечки и запись рекорда', async () => {
  const fk = await game({ rounds: 10, levels: levelsDone(1, 10), notes: upTo(10), best: 5, plays: 4, hearts: 10, totalHearts: 10 });
  fk.startEndless();
  await waitScreen(fk, 'play');
  equal(fk.mode, 'endless', 'включён бесконечный режим');
  const before = stored();
  await fastForward(fk, 'lose', { seconds: 40 });
  await waitScreen(fk, 'over');
  await wait(60);
  const after = stored();
  assert(after.best >= before.best, `рекорд не уменьшился: было ${before.best}, стало ${after.best}`);
  assert(after.hearts >= before.hearts, 'сердечки за полёт начислены');
});

NAMES.push('смерть на последней жизни: экран проигрыша, прогресс, ещё раз'); await test('смерть на последней жизни: экран проигрыша, прогресс, ещё раз', async () => {
  const fk = await game({ rounds: 3, levels: levelsDone(1, 3), notes: upTo(3), plays: 4 });
  fk.startRound(4);
  await waitScreen(fk, 'intro');
  fk.beginPlay();
  await waitScreen(fk, 'play');
  await fastForward(fk, 'lose', { seconds: 5 });
  await waitScreen(fk, 'lose');
  await wait(400); // полоска прогресса доезжает следующим кадром
  assert(/^Пройдено \d+%$/.test(text('#loseProgress')), `прогресс показан: «${text('#loseProgress')}»`);
  assert(text('#loseEyebrow').includes('раунд 4'), `подпись раунда: «${text('#loseEyebrow')}»`);
  equal(stored().levels[4], undefined, 'незаконченный раунд не засчитан');
  tap(q('#btnRetry'));
  await waitScreen(fk, 'play');
  equal(fk.sim.lives, 3, 'жизни вернулись');
});

NAMES.push('повторный проигрыш и уход в меню'); await test('повторный проигрыш и уход в меню', async () => {
  const fk = await game({ rounds: 3, levels: levelsDone(1, 3), notes: upTo(3), plays: 6, hearts: 5, totalHearts: 100 });
  fk.startRound(4);
  await waitScreen(fk, 'intro');
  fk.beginPlay();
  await waitScreen(fk, 'play');
  await fastForward(fk, 'lose', { seconds: 3 });
  await waitScreen(fk, 'lose');
  tap(q('[data-name="lose"] [data-go="menu"]'));
  await waitScreen(fk, 'menu');
  equal(fk.roundId, 4, 'меню помнит, на каком раунде остановились');
  equal(q('#btnPlayLabel').textContent, 'Уровень 1 · раунд 4', 'главная кнопка предлагает этот раунд');
});

NAMES.push('повторный финал уровня: записка уже прочитана — сразу письмо-кнопка и учёт писем'); await test('повторный финал уровня: записка уже прочитана — сразу письмо-кнопка и учёт писем', async () => {
  // всё пройдено, всё прочитано: на финале игрок имеет право сразу лететь дальше
  const fk = await game({ rounds: 20, levels: levelsDone(1, 20), notes: upTo(20), seenNotes: upTo(20), plays: 9 });
  fk.startRound(20);
  await waitScreen(fk, 'intro');
  fk.beginPlay();
  await waitScreen(fk, 'play');
  await fastForward(fk, 'win');
  await waitScreen(fk, 'win');
  await wait(200);
  equal(q('#btnWinNext').hidden, false, 'кнопка «дальше» на экране');
  equal(q('#btnNote').className.includes('btn--ghost'), true, 'записка — вторичная кнопка, раз прочитана');
});

NAMES.push('страницы сайта открываются, скрипты не падают'); await test('страницы сайта открываются, скрипты не падают', async () => {
  for (const file of ['index.html', 'mia.html', 'worlds.html']) {
    const { window } = await openPage(file);
    await wait(150);
    assert(window.document.querySelector('h1, .page-head, .logo'), `${file}: нет заголовка`);
    assert(window.document.body.textContent.length > 200, `${file}: пустая страница`);
  }
});

NAMES.push('битое сохранение в браузере: игра открывается и работает'); await test('битое сохранение в браузере: игра открывается и работает', async () => {
  await openPage('play.html', { rawSave: '{"hearts": "много", "levels": 4, "notes": "все"' });
  const fk = await loadGame('?broken=1');
  await waitScreen(fk, 'menu');
  equal(text('#btnPlayLabel'), 'Играть', 'главная кнопка как у нового игрока');
  fk.go('levels');
  await wait(80);
  equal(qa('#levelList .tier').length, 4, 'уровни нарисовались');
  const d = stored();
  assert(d && d.hearts === 0, 'испорченная запись заменена чистой');
});

NAMES.push('сохранение из будущей версии не стирается'); await test('сохранение из будущей версии не стирается', async () => {
  await openPage('play.html', {
    save: {
      epoch: 99,
      hearts: 7,
      levels: { 1: { done: true, stars: 2, hearts: 9 } },
      notes: [1],
      superMia: { stage: 2 },
    },
  });
  const fk = await loadGame('?future=1');
  await waitScreen(fk, 'menu');
  const d = stored();
  equal([d.hearts, d.levels[1].stars], [7, 2], 'прогресс из будущей версии сохранён');
  equal(d.superMia, { stage: 2 }, 'незнакомые поля не потеряны');
});

NAMES.push('вступление: пробел без Element-цели запускает полёт и не падает'); await test('вступление: пробел без Element-цели запускает полёт и не падает', async () => {
  const fk = await game();
  fk.startRound(1);
  await waitScreen(fk, 'intro');
  globalThis.window.dispatchEvent(new globalThis.window.KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
  await waitScreen(fk, 'play');
});

NAMES.push('кошелёк в шапке сайта: обновляется при событии storage из другой вкладки'); await test('кошелёк в шапке сайта: обновляется при событии storage из другой вкладки', async () => {
  const { window } = await openPage('index.html', { save: { plays: 1, hearts: 12, totalHearts: 12 } });
  await wait(200);
  equal(window.document.querySelector('[data-wallet]').textContent.trim(), '12', 'начальный кошелёк в шапке');
  window.localStorage.setItem('flappykitty.save.v1', JSON.stringify({ epoch: 1, plays: 2, hearts: 45, totalHearts: 45 }));
  window.dispatchEvent(new window.StorageEvent('storage', { key: 'flappykitty.save.v1' }));
  equal(window.document.querySelector('[data-wallet]').textContent.trim(), '45', 'кошелёк обновляется после события storage');
});

NAMES.push('гардероб: сбой загрузки облика не роняет страницу и возвращает прежний выбор'); await test('гардероб: сбой загрузки облика не роняет страницу и возвращает прежний выбор', async () => {
  const fk = await game({ plays: 1, skins: ['super', 'hood'], skin: 'super' });
  const rejected = [];
  const onRej = (err) => rejected.push(err);
  process.on('unhandledRejection', onRej);
  const OrigImage = globalThis.Image;
  try {
    fk.go('wardrobe');
    await wait(40);
    globalThis.Image = class {
      set src(v) { queueMicrotask(() => this.onerror?.(new Error('boom'))); }
    };
    const btn = [...globalThis.document.querySelectorAll('#skinList button')].find((b) => !b.disabled);
    assert(btn, 'должна быть кнопка второго открытого облика');
    tap(btn);
    await wait(60);
    equal(rejected.length, 0, 'не должно быть необработанных отклонений промиса');
    equal(stored().skin, 'super', 'при сбое загрузки возвращается прежний облик');
  } finally {
    globalThis.Image = OrigImage;
    process.off('unhandledRejection', onRej);
  }
});

NAMES.push('игра: некорректный ?round=2abc игнорируется, а storage обновляет открытый гардероб'); await test('игра: некорректный ?round=2abc игнорируется, а storage обновляет открытый гардероб', async () => {
  const fk = await game({ plays: 1, hearts: 10, totalHearts: 10, levels: levelsDone(1, 3) }, '?round=2abc', 'menu');
  equal(fk.screen, 'menu', 'мусорный ?round=2abc не открывает раунд');
  fk.go('wardrobe');
  await wait(40);
  globalThis.window.localStorage.setItem('flappykitty.save.v1', JSON.stringify({ epoch: 1, plays: 2, hearts: 99, totalHearts: 99, levels: levelsDone(1, 3) }));
  globalThis.window.dispatchEvent(new globalThis.window.StorageEvent('storage', { key: 'flappykitty.save.v1' }));
  await wait(30);
  const wallet = globalThis.document.querySelector('.screen[data-name="wardrobe"] [data-wallet], #wardrobeHearts');
  equal(wallet && wallet.textContent.trim() === '99', true, `ожидался обновлённый кошелёк 99, получено ${wallet?.textContent}`);
});

NAMES.push('новый игрок сразу запускает раунд 30, а победа открывает 31-й на этом устройстве'); await test('новый игрок сразу запускает раунд 30, а победа открывает 31-й на этом устройстве', async () => {
  const fk = await game({}, `?round=${FIRST_LOCKED - 1}`, 'intro');
  equal(fk.roundId, FIRST_LOCKED - 1, 'финал 3-го уровня доступен без прохождения 1..29');
  fk.beginPlay();
  fk.sim.flap();
  fk.sim.status = 'won';
  fk.showWin();
  await waitScreen(fk, 'win');
  fk.go('levels');
  await wait(40);
  equal(q(`#levelList .level[data-round="${FIRST_LOCKED}"]`).disabled, false, 'первый раунд 4-го уровня открылся');
  equal(q(`#levelList .level[data-round="${FIRST_LOCKED + 1}"]`).disabled, true, 'второй раунд 4-го уровня ещё закрыт');
});

NAMES.push('страница записок обновляется при изменении и сбросе сохранения в другой вкладке'); await test('страница записок обновляется при изменении и сбросе сохранения в другой вкладке', async () => {
  await openPage('love.html');
  await wait(200);
  equal(text('#noteCount'), `Открыто 0 из ${CARDS}`, 'изначально всё заперто');
  // Чужой ключ localStorage не должен трогать счётчик.
  globalThis.window.dispatchEvent(new globalThis.window.StorageEvent('storage', { key: 'unrelated' }));
  equal(text('#noteCount'), `Открыто 0 из ${CARDS}`);
  // В соседней вкладке открыли 1-ю записку.
  globalThis.window.localStorage.setItem('flappykitty.save.v1', JSON.stringify({ epoch: 1, levels: levelsDone(1, 1), notes: [1], seenNotes: [], plays: 1 }));
  globalThis.window.dispatchEvent(new globalThis.window.StorageEvent('storage', { key: 'flappykitty.save.v1' }));
  equal(text('#noteCount'), `Открыто 1 из ${CARDS}`, 'открытая записка появилась без перезагрузки');
  // В соседней вкладке сбросили прогресс.
  globalThis.window.localStorage.setItem('flappykitty.save.v1', JSON.stringify({ epoch: 1, levels: {}, notes: [], seenNotes: [], plays: 0 }));
  globalThis.window.dispatchEvent(new globalThis.window.StorageEvent('storage', { key: 'flappykitty.save.v1' }));
  equal(text('#noteCount'), `Открыто 0 из ${CARDS}`, 'после сброса записки снова заперты');
});

NAMES.push('игра: повторный showWin не удваивает бонус, storage синхронизирует звук, WakeLock не утекает'); await test('игра: повторный showWin не удваивает бонус, storage синхронизирует звук, WakeLock не утекает', async () => {
  const fk = await game({ hearts: 0, totalHearts: 0, sound: true, music: true }, '', 'menu');
  // Гонка WakeLock: выходим из полёта до разрешения request('screen').
  let resolveLock;
  let released = 0;
  Object.defineProperty(globalThis.navigator, 'wakeLock', {
    configurable: true,
    value: { request: () => new Promise((r) => { resolveLock = r; }) },
  });
  fk.startRound(1);
  fk.beginPlay();
  fk.go('menu');
  resolveLock({ release: async () => { released++; }, addEventListener() {} });
  await wait(20);
  equal(released, 1, 'устаревший WakeLock должен освободиться сразу после разрешения');

  // Повторный showWin на том же sim не начисляет бонус дважды.
  fk.startRound(1);
  fk.beginPlay();
  fk.sim.status = 'won';
  fk.sim.hearts = 10; fk.sim.pathHearts = 10; fk.sim.heartsTotal = 10; fk.sim.lostLives = 0;
  fk.showWin();
  const afterFirst = fk.save.data.hearts;
  fk.showWin();
  equal(fk.save.data.hearts, afterFirst, 'бонус за победу не удваивается');

  // Событие storage отключает звук и музыку в текущей вкладке.
  const next = { ...fk.save.data, sound: false, music: false };
  globalThis.window.localStorage.setItem('flappykitty.save.v1', JSON.stringify(next));
  globalThis.window.dispatchEvent(new globalThis.window.StorageEvent('storage', { key: 'flappykitty.save.v1' }));
  equal(fk.sound.sound, false, 'sound выключен по storage');
  equal(fk.sound.music, false, 'music выключена по storage');
  equal(fk.sound.musicOn, false, 'воспроизведение музыки остановлено');
});

NAMES.push('игра: в меню на широком экране нет опасностей, а сворачивание после победы сохраняет раунд без музыки'); await test('игра: в меню на широком экране нет опасностей, а сворачивание после победы сохраняет раунд без музыки', async () => {
  const fk = await game({ levels: { 1: { done: true, stars: 3, hearts: 10 } } }, '', 'menu');
  // Расширяем холст до 1080 (раунд 2 — кухня, раньше там оставался кран в emitters).
  fk.renderer.viewW = 1080;
  fk.go('menu');
  equal(fk.sim.hazards.length, 0, 'в меню не остаются hazards');
  equal(fk.sim.emitters.length, 0, 'в меню не остаются emitters');

  // Сворачивание вкладки во время 1.5с паузы после победы фиксирует победу и не запускает музыку.
  fk.startRound(2);
  fk.beginPlay();
  fk.sim.status = 'won';
  fk.sim.hearts = 8; fk.sim.pathHearts = 8; fk.sim.heartsTotal = 8; fk.sim.lostLives = 0;
  Object.defineProperty(globalThis.document, 'hidden', { configurable: true, get: () => true });
  globalThis.document.dispatchEvent(new globalThis.window.Event('visibilitychange'));
  equal(fk.screen, 'win', 'при сворачивании открылся экран победы');
  equal(fk.save.data.levels[2]?.done, true, 'победа сохранена при сворачивании');
  equal(fk.sound.musicOn, false, 'музыка не запущена в свёрнутой вкладке');
});

NAMES.push('игра: pagehide во время слоу-мо после победы фиксирует раунд один раз'); await test('игра: pagehide во время слоу-мо после победы фиксирует раунд один раз', async () => {
  const fk = await game({ levels: { 1: { done: true, stars: 3, hearts: 10 } }, hearts: 5 }, '', 'menu');
  fk.startRound(2);
  fk.beginPlay();
  fk.sim.status = 'won';
  fk.sim.hearts = 6; fk.sim.pathHearts = 6; fk.sim.heartsTotal = 6; fk.sim.lostLives = 0;
  globalThis.window.dispatchEvent(new globalThis.window.Event('pagehide'));
  equal(fk.screen, 'win', 'pagehide открыл экран победы');
  equal(fk.save.data.levels[2]?.done, true, 'победа сохранена при pagehide');
  const heartsAfterFirst = fk.save.data.hearts;
  globalThis.window.dispatchEvent(new globalThis.window.Event('pagehide'));
  equal(fk.save.data.hearts, heartsAfterFirst, 'повторный pagehide не дублирует награду');
});

/* ---------- итог ---------- */

const failed = results.filter((r) => !r.ok);
if (single) {
  if (results.length !== 1) {
    console.error(`✗ Сценарий не найден: ${one}`);
    process.exit(1);
  }
  process.exit(failed.length ? 1 : 0);
}

const SELF = fileURLToPath(import.meta.url);
const selected = filter ? NAMES.filter((name) => name.startsWith(filter)) : NAMES;
if (!selected.length) {
  console.error(`✗ Не найдено сценариев по «${filter}»`);
  process.exit(1);
}
console.log(`Сценариев: ${selected.length} (каждый — в своём процессе)\n`);
const bad = [];
for (const name of selected) {
  const r = spawnSync(process.execPath, [SELF, '--single', name], { encoding: 'utf8' });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status !== 0) {
    bad.push(name);
    if (!r.stderr) console.error(`✗ ${name}\n    процесс завершился с кодом ${r.status}${r.error ? ': ' + r.error.message : ''}`);
  }
}
console.log(`\n${bad.length ? '✗' : '✓'} Сценарии интерфейса: ${selected.length - bad.length} из ${selected.length}.`);
if (bad.length) {
  for (const name of bad) console.error('  ✗ ' + name);
  process.exit(1);
}
