/* Проверки логики игры без браузера: симуляция, сохранение, настройки.
   Запуск: npm run test:unit (входит в npm test). Зависимости не нужны. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// storage.js работает с localStorage — в Node подставляем простую замену.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

// Список опасностей, которые умеет и симулировать, и рисовать игра.
// Новая опасность попадает сюда только вместе с ветками в sim.js и render.js.
const TREATS = ['mangoSticky'];
const HAZARDS = [
  'drop', 'balloon', 'cucumber', 'wind', 'rain', 'frog', 'yarn', 'bat',
  'dust', 'roomba', 'bubble', 'bird', 'bun', 'soldier', 'ember', 'steam', 'lightning',
  // третий уровень: Пхукет
  'plane', 'jet', 'drone', 'umbrella', 'jetski', 'swell', 'monkey', 'jelly', 'rip', 'crab',
  'firecracker', 'lantern', 'firework', 'swirl', 'scooter', 'coconut',
];
const { Sim } = await import('../assets/js/game/sim.js');
const { LEVELS, OPEN_LEVELS, ROUNDS, ROUNDS_PER_LEVEL, roundsOf, roundsInLevel, firstRoundOf, TOTAL_ROUNDS, SKINS, POWERUPS, WORLD, ENDLESS_THEMES, endlessParams } = await import('../assets/js/game/levels.js');
const { THEMES } = await import('../assets/js/game/themes.js');
const { CONFIG, isBirthday } = await import('../assets/js/config.js');

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (e) {
    failures.push(`✗ ${name}\n    ${String(e.message).split('\n').join('\n    ')}`);
  }
}

const DT = 1 / 120;
/** Автопилот: держится центра ближайшего просвета. */
// Длинные раунды третьего уровня длятся дольше пяти минут модельного времени — запас нужен с избытком.
function fly(sim, { maxT = 600, onStep } = {}) {
  sim.flap();
  let i = 0;
  while (sim.status !== 'won' && sim.status !== 'lost' && sim.t < maxT) {
    if (i % 15 === 0) {
      const wx = sim.dist + sim.miaX;
      const g = sim.gates.find((x) => x.x + x.w > wx - WORLD.RADIUS);
      const target = g ? g.gapY + 22 : 330;
      if (sim.mia.y + sim.mia.vy * 0.07 > target) sim.flap();
    }
    sim.step(DT);
    if (onStep) onStep(sim);
    sim.events.length = 0;
    i++;
  }
  return sim;
}

/* ---------- раунды и оформление ---------- */

test('раунды идут по порядку и ссылаются на существующие темы', () => {
  ROUNDS.forEach((l, i) => {
    assert.equal(l.id, i + 1, `id раунда №${i + 1}`);
    assert.ok(THEMES[l.theme], `нет темы «${l.theme}» для раунда ${l.id}`);
    for (const key of ['sky', 'far', 'ground', 'column']) assert.equal(typeof THEMES[l.theme][key], 'function', `${l.theme}.${key}`);
    assert.ok(l.name && l.tagline && l.story && l.tip, `у раунда ${l.id} нет названия, описания или подсказки`);
    assert.ok(l.gates >= 5 && l.gap >= 150 && l.speed > 0 && l.spacing >= 250, `странные параметры раунда ${l.id}`);
    for (const p of l.powerups) assert.ok(POWERUPS[p], `неизвестный бонус «${p}»`);
    for (const h of l.hazards) {
      assert.ok(HAZARDS.includes(h) || TREATS.includes(h), `неизвестная опасность «${h}»`);
    }
  });
  assert.equal(ROUNDS.length, TOTAL_ROUNDS, 'раундов в сюжете — сколько обещают уровни');
  assert.equal(new Set(ROUNDS.map((l) => l.theme)).size, ROUNDS.length, 'у каждого раунда свой мир');
  // Финал закрывает каждый уровень: после него приходит письмо.
  const finals = ROUNDS.filter((l) => l.finale).map((l) => l.id);
  assert.deepEqual(finals, LEVELS.map((lv) => firstRoundOf(lv.id) + roundsInLevel(lv.id) - 1), 'финал — последний раунд каждого уровня');
  // В каждом уровне финал длиннее и теснее любого своего раунда — и заметно длиннее предыдущего.
  // В длинных раундах третьего уровня разница по воротам меньше (иначе финал длился бы вечность),
  // поэтому там сравниваем ещё и время полёта: финал обязан быть длиннее по секундам.
  const flightTime = (l) => (560 + l.spacing * (l.gates - 1 + 1.2)) / l.speed;
  for (const lv of LEVELS) {
    const block = roundsOf(lv.id);
    const fin = block[block.length - 1];
    const prev = block[block.length - 2];
    assert.ok(fin.gates > prev.gates, `финал уровня ${lv.id} должен быть длиннее предыдущего раунда`);
    if (fin.gates / prev.gates < 1.4) assert.ok(flightTime(fin) / flightTime(prev) >= 1.12, `финал уровня ${lv.id} должен заметно удлинить полёт`);
    for (const l of block.slice(0, -1)) {
      assert.ok(l.gates < fin.gates, `раунд ${l.id} длиннее финала уровня ${lv.id}`);
      // финал может быть на волосок теснее любого раунда уровня, но не должен быть дырой уже него
      assert.ok(l.gap >= fin.gap - 8, `раунд ${l.id}: просвет ${l.gap} заметно шире, чем в финале ${fin.gap}`);
      assert.ok(l.speed <= fin.speed + 6, `раунд ${l.id} быстрее финала уровня ${lv.id}`);
    }
  }
});

test('уровни: у каждого своё число раундов, номера идут подряд, письмо — после последнего', () => {
  assert.equal(ROUNDS_PER_LEVEL, 10, 'по умолчанию в уровне десять раундов');
  assert.equal(ROUNDS.length, TOTAL_ROUNDS, 'раундов — сумма по уровням');
  let expectedFirst = 1;
  LEVELS.forEach((lv, i) => {
    assert.equal(lv.id, i + 1, 'уровни идут по порядку');
    assert.ok(lv.name && lv.about, `у уровня ${lv.id} нет названия или описания`);
    const count = roundsInLevel(lv.id);
    assert.ok(count >= 5 && count <= 12, `в уровне ${lv.id} странное число раундов — ${count}`);
    const rounds = roundsOf(lv.id);
    assert.equal(rounds.length, count, `в уровне ${lv.id} должно быть ${count} раундов`);
    assert.deepEqual(rounds.map((r) => r.no), [...Array(count).keys()].map((k) => k + 1), `номера раундов уровня ${lv.id}`);
    assert.deepEqual(rounds.map((r) => r.id), [...Array(count).keys()].map((k) => expectedFirst + k), 'раунды уровня идут подряд');
    assert.equal(firstRoundOf(lv.id), expectedFirst, `первый раунд уровня ${lv.id}`);
    assert.deepEqual(rounds.map((r) => !!r.finale), [...Array(count - 1).fill(false), true], `письмо — только после последнего раунда уровня ${lv.id}`);
    expectedFirst += count;
  });
  if (LEVELS.length >= 3) {
    assert.equal(roundsInLevel(3), 10, 'в третьем уровне десять раундов');
    assert.deepEqual(roundsOf(3).map((r) => r.id), [21, 22, 23, 24, 25, 26, 27, 28, 29, 30], 'третий уровень — раунды 21–30');
  }
});

test('цвета меню и подсказок заданы для каждого мира', () => {
  for (const [id, th] of Object.entries(THEMES)) {
    assert.ok(th.name && th.ambient && /^#[0-9A-F]{6}$/i.test(th.hud), `тема «${id}»: нужны name, ambient и hud`);
  }
});

test('бесконечный режим использует только существующие темы', () => {
  for (let n = 0; n < 200; n++) {
    const p = endlessParams(n);
    assert.ok(THEMES[p.theme], `нет темы «${p.theme}»`);
    assert.ok(p.gap >= 150, 'просвет слишком узкий');
  }
  for (const th of ENDLESS_THEMES) assert.ok(THEMES[th], `нет темы «${th}»`);
  assert.deepEqual(endlessParams(0).hazards, [], 'первые ворота бесконечного режима — без опасностей');
  const met = new Set();
  for (let n = 0; n < 60; n++) for (const h of endlessParams(n).hazards) met.add(h);
  for (const h of ['balloon', 'cucumber', 'wind', 'rain', 'frog', 'yarn', 'bat']) assert.ok(met.has(h), `за первый круг по мирам не встретилось: ${h}`);
  assert.deepEqual([...ENDLESS_THEMES].sort(), ROUNDS.map((l) => l.theme).sort(), 'в бесконечном режиме — миры всех раундов');
});

test('бесконечный режим: опасности каждого мира третьего уровня', () => {
  const expected = { airport: 'wind', typhoon: 'lightning', runway: 'plane', patong: 'drone', longtail: 'monkey',
    karon: 'crab', oldtown: 'firecracker', nightmarket: 'scooter', bigbuddha: 'swirl', promthep: 'firework' };
  assert.deepEqual(Object.keys(expected).sort(), roundsOf(3).map((r) => r.theme).sort());
  for (const [theme, hazard] of Object.entries(expected)) {
    assert.deepEqual(endlessParams(0, [theme]).hazards, []);
    assert.deepEqual(endlessParams(6, [theme]).hazards, ['balloon']);
    assert.deepEqual(endlessParams(12, [theme]).hazards, [hazard]);
    assert.deepEqual(endlessParams(60, [theme]).hazards, [hazard, 'cucumber']);
    if (hazard === 'wind') {
      const sim = new Sim({ mode: 'endless', seed: 7, worlds: [theme] });
      sim.worlds = [theme]; sim.passed = 12; sim.spawned = 12; sim.wind.timer = 0; sim.flap(); sim.step(DT);
      assert.ok(sim.events.some((e) => e.type === 'windWarn'), 'ветер запускается в симуляции');
    } else {
      const sim = new Sim({ mode: 'endless', seed: 7, worlds: [theme] });
      sim.worlds = [theme]; sim.spawned = 12;
      for (let i = 0; i < 100; i++) sim.spawnGate();
      assert.ok(sim.hazards.some((h) => h.type === hazard), `${theme}: не сгенерирована ${hazard}`);
    }
  }
  for (const th of ENDLESS_THEMES) for (const n of [12, 59, 60, 180]) {
    assert.ok(endlessParams(n, [th]).hazards.every((h) => typeof h === 'string' && HAZARDS.includes(h)), `${th}: отсутствует корректная опасность`);
  }
});

test('бесконечный режим: порядок миров свой у каждого забега, начинается с гостиной', () => {
  const orders = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const sim = new Sim({ mode: 'endless', viewW: 380, seed });
    assert.equal(sim.worlds[0], 'living', 'первый мир — гостиная: в ней разминка');
    assert.deepEqual([...sim.worlds].sort(), [...ENDLESS_THEMES].sort(), 'в забеге — все миры, каждый по одному разу');
    orders.add(sim.worlds.join());
  }
  assert.ok(orders.size >= 10, 'порядок миров почти не меняется от забега к забегу');
  // одинаковое зерно — одинаковый забег (иначе бот и проверки не воспроизводятся)
  assert.deepEqual(new Sim({ mode: 'endless', seed: 5 }).worlds, new Sim({ mode: 'endless', seed: 5 }).worlds);
  // игра может сузить список: пока второй уровень закрыт, его миры в бесконечном режиме не показываются
  const first = roundsOf(1).map((r) => r.theme);
  const narrow = new Sim({ mode: 'endless', seed: 3, worlds: first });
  assert.deepEqual([...narrow.worlds].sort(), [...first].sort());
  fly(narrow, { maxT: 60, onStep: (x) => assert.ok(first.includes(x.theme), `в забег попал закрытый мир «${x.theme}»`) });
  // за средний забег (36 ворот) встречаются миры второго уровня — раньше до них не долетал почти никто
  let far = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const sim = new Sim({ mode: 'endless', seed });
    if (sim.worlds.slice(1, 6).some((t) => !first.includes(t))) far++;
  }
  assert.ok(far >= 36, `миры второго уровня попали в первые шесть только в ${far} забегах из 40`);
});

test('картинки обликов лежат на месте, первый облик бесплатный', () => {
  assert.equal(SKINS[0].price, 0);
  const ids = new Set();
  for (const s of SKINS) {
    assert.ok(!ids.has(s.id), `повтор id облика «${s.id}»`);
    ids.add(s.id);
    assert.ok(fs.existsSync(path.join(ROOT, s.src)), `нет файла ${s.src}`);
  }
});

test('серия сердечек: премия каждые десять подряд, пропуск и удар обнуляют серию', () => {
  const sim = new Sim({ roundId: 1, viewW: 380, seed: 5 });
  sim.flap();
  for (let i = 1; i <= 10; i++) sim.collect({ type: 'heart', x: 0, y: 0 });
  assert.equal(sim.streak, 10);
  assert.equal(sim.pathHearts, 10, 'премия не считается собранным сердечком — на звёзды она не влияет');
  assert.equal(sim.hearts, 12, 'десять сердечек подряд дают +2');
  assert.equal(sim.events.filter((e) => e.type === 'streak').length, 1);
  assert.deepEqual(sim.events.filter((e) => e.type === 'heart').map((e) => e.streak), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  sim.hit('test');
  assert.equal(sim.streak, 0, 'удар обнуляет серию');
  assert.equal(sim.bestStreak, 10);
  assert.equal(sim.events.filter((e) => e.type === 'streakEnd').length, 1);
});

test('пропущенное сердечко обнуляет серию, пролёт впритирку — только событие', () => {
  for (const l of ROUNDS) {
    const sim = new Sim({ roundId: l.id, viewW: 380, seed: 99 });
    let near = 0;
    let maxStreak = 0;
    const flown = fly(sim, {
      onStep(s) {
        near += s.events.filter((e) => e.type === 'near').length;
        maxStreak = Math.max(maxStreak, s.streak);
        s.events.length = 0;
      },
    });
    assert.equal(near, flown.nearMisses, `раунд ${l.id}: счётчик пролётов впритирку расходится с событиями`);
    assert.equal(maxStreak, flown.bestStreak);
    assert.ok(flown.bestStreak <= flown.pathHearts);
    // премии за серии — единственное, чем кошелёк отличается от собранного: рыбки и шарики считаются отдельно
    assert.ok(flown.hearts >= flown.pathHearts);
  }
  // сердечко осталось позади — серия прерывается
  const sim = new Sim({ roundId: 1, viewW: 380, seed: 3 });
  sim.flap();
  sim.streak = 6;
  sim.items = [{ type: 'heart', x: sim.dist + sim.miaX - 200, y: 100 }];
  sim.step(1 / 120);
  assert.equal(sim.streak, 0);
  assert.ok(sim.events.some((e) => e.type === 'streakEnd'));
});

/* ---------- настройки ---------- */

test('config.js: реплики Мии и фото к запискам указывают на существующие файлы', () => {
  assert.ok(Array.isArray(CONFIG.miaLines), 'miaLines должен быть списком (можно пустым)');
  for (const line of CONFIG.miaLines) assert.ok(typeof line === 'string' && line.trim() && line.length <= 44, `реплика не помещается в облачко: «${line}»`);
  for (const [id, ph] of Object.entries(CONFIG.photos || {})) {
    assert.ok(+id >= 1 && +id <= ROUNDS.length, `фото привязано к несуществующему раунду ${id}`);
    assert.ok(fs.existsSync(path.join(ROOT, `assets/img/gallery/${ph.file}-thumb.webp`)), `нет файла assets/img/gallery/${ph.file}-thumb.webp`);
    assert.ok(ph.caption && ph.alt, `фото раунда ${id}: нужны подпись и описание`);
  }
});

test('config.js: записка после каждого раунда, письмо в конце каждого уровня', () => {
  assert.equal(CONFIG.notes.length, ROUNDS.length, 'записка — после каждого раунда');
  assert.equal(CONFIG.letters.length, LEVELS.length, 'письмо — в конце каждого уровня');
  assert.deepEqual(CONFIG.notes.map((n) => n.round), ROUNDS.map((r) => r.id), 'записки идут по порядку раундов, по одной на раунд');
  for (const n of CONFIG.notes) {
    assert.ok(n.title && n.title.trim() && n.text && n.text.trim(), `пустая записка раунда ${n.round}`);
    assert.equal(n.level, undefined, `записка раунда ${n.round}: поле называется round, а не level`);
  }
  assert.deepEqual(CONFIG.letters.map((l) => l.level), LEVELS.map((l) => l.id), 'письма — по одному на уровень, по порядку');
  for (const letter of CONFIG.letters) {
    assert.ok(letter.title.trim() && letter.text.trim(), `пустое письмо уровня ${letter.level}`);
    assert.equal(letter.note, undefined, 'записка Мии перед письмом лежит в notes, а не внутри письма');
    const last = roundsOf(letter.level).at(-1);
    assert.ok(last.finale, `письмо уровня ${letter.level} приходит после раунда без пометки finale`);
    // записку перед письмом Мия подписывает сама
    assert.equal(CONFIG.notes.find((n) => n.round === last.id).from, CONFIG.cat.name, `записка № ${last.id} — от Мии`);
  }
  assert.ok(CONFIG.her.name && CONFIG.her.sweet && CONFIG.her.dative && CONFIG.cat.name && CONFIG.from);
  // Прощание стоит один раз — в подписи. Если оно же осталось последней строкой письма, на листке выходит повтор.
  const bye = CONFIG.from.replace(/[\u2764\u2665]\uFE0F?/g, '').trim().toLowerCase();
  for (const l of CONFIG.letters) {
    const last = l.text.trim().split('\n').pop().toLowerCase();
    assert.ok(!bye || !last.includes(bye), `письмо № ${l.level} заканчивается теми же словами, что и подпись: «${last}»`);
    assert.equal(l.text, l.text.trim(), `в письме № ${l.level} лишние пробелы или пустые строки по краям`);
  }
});

test('config.js: день рождения — настоящая дата, режим включается только в этот день', () => {
  const b = CONFIG.birthday;
  assert.ok(b.month >= 1 && b.month <= 12 && b.day >= 1 && b.day <= 31);
  assert.equal(isBirthday(new Date(2027, b.month - 1, b.day, 12)), !!b.enabled);
  assert.equal(isBirthday(new Date(2027, b.month % 12, b.day === 1 ? 2 : 1, 12)), false);
});

/* ---------- симуляция ---------- */

test('одинаковое зерно даёт одинаковый раунд', () => {
  const a = new Sim({ roundId: 3, viewW: 380, seed: 42 });
  const b = new Sim({ roundId: 3, viewW: 380, seed: 42 });
  assert.deepEqual(a.gates.map((g) => [g.x, g.baseY]), b.gates.map((g) => [g.x, g.baseY]));
});

test('просветы всегда в пределах экрана и достижимы от предыдущих', () => {
  for (const l of ROUNDS) {
    for (let seed = 1; seed <= 25; seed++) {
      const sim = new Sim({ roundId: l.id, viewW: 4000 + l.gates * l.spacing, seed });
      assert.equal(sim.gates.length, l.gates, `раунд ${l.id}: число ворот`);
      let prev = null;
      for (const g of sim.gates) {
        assert.ok(g.baseY - g.amp - g.gap / 2 >= 40, `раунд ${l.id}: просвет упирается в потолок`);
        assert.ok(g.baseY + g.amp + g.gap / 2 <= WORLD.GROUND - 40, `раунд ${l.id}: просвет упирается в пол`);
        if (prev) assert.ok(Math.abs(g.baseY - prev.baseY) <= 185.001, `раунд ${l.id}: слишком резкий перепад между воротами`);
        prev = g;
      }
    }
  }
});

test('каждый раунд проходится автопилотом, прогресс растёт от 0 до 1 без скачков', () => {
  for (const l of ROUNDS) {
    let won = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let last = 0;
      const sim = fly(new Sim({ roundId: l.id, viewW: 380, seed: seed * 7919 }), {
        onStep(s) {
          const p = s.progress;
          assert.ok(p >= last - 1e-9, `раунд ${l.id}: прогресс пошёл назад`);
          assert.ok(p - last < 0.02, `раунд ${l.id}: прогресс прыгнул с ${last.toFixed(3)} до ${p.toFixed(3)}`);
          last = p;
        },
      });
      if (sim.status === 'won') {
        won++;
        assert.ok(sim.progress > 0.999, `раунд ${l.id}: на финише прогресс ${sim.progress}`);
        assert.equal(sim.passed, l.gates, `раунд ${l.id}: пройдено ворот`);
        assert.ok(sim.stars() >= 1 && sim.stars() <= 3);
        assert.ok(sim.pathHearts <= sim.heartsTotal);
      }
    }
    assert.ok(won >= 7, `раунд ${l.id}: автопилот прошёл только ${won} из 12`);
  }
});

test('без взмахов Мия теряет три жизни и проигрывает', () => {
  const sim = new Sim({ roundId: 1, viewW: 380, seed: 5 });
  const hits = [];
  sim.flap();
  for (let i = 0; i < 120 * 30 && sim.status !== 'lost'; i++) {
    sim.step(DT);
    for (const e of sim.events) if (e.type === 'hit') hits.push(e.lives);
    sim.events.length = 0;
  }
  assert.equal(sim.status, 'lost');
  assert.deepEqual(hits, [2, 1, 0]);
  assert.equal(sim.lives, 0);
  assert.equal(sim.stars(), 0);
});

test('пузырь спасает от одного удара и не отнимает жизнь', () => {
  const sim = new Sim({ roundId: 1, viewW: 380, seed: 5 });
  sim.flap();
  sim.shield = true;
  sim.hit('test');
  assert.equal(sim.shield, false);
  assert.equal(sim.lives, 3);
  assert.equal(sim.lostLives, 0);
  assert.ok(sim.inv > 0, 'после пузыря должна быть короткая неуязвимость');
});

test('одновременные столкновения не снимают несколько жизней и не обходят щит', () => {
  const make = () => {
    const sim = new Sim({ roundId: 1, viewW: 380, seed: 1 });
    sim.flap();
    sim.gates = []; sim.items = []; sim.emitters = []; sim.hazards = []; sim.nextGateX = 1e9; sim.events = [];
    return sim;
  };
  const drop = (sim) => ({ type: 'drop', x: sim.miaX + sim.speed * DT, y: sim.mia.y, vy: 0, r: 9 });
  let sim = make();
  sim.hazards = [drop(sim), drop(sim)]; sim.step(DT);
  assert.equal(sim.lives, 2);
  assert.equal(sim.events.filter((e) => e.type === 'hit').length, 1);
  sim = make();
  sim.shield = true; sim.hazards = [drop(sim), drop(sim)]; sim.step(DT);
  assert.equal(sim.lives, 3); assert.equal(sim.shield, false);
  assert.equal(sim.events.filter((e) => e.type === 'shieldBreak').length, 1);
  assert.equal(sim.events.filter((e) => e.type === 'hit').length, 0);
  sim = make();
  sim.catnip = 1; sim.hazards = [drop(sim), drop(sim)]; sim.step(DT);
  assert.equal(sim.lives, 3);
  sim = make();
  sim.gates = [{ x: sim.miaX - 20, w: 78, gapY: 100, baseY: 100, gap: 100, amp: 0, passed: false }];
  sim.hazards = [drop(sim)]; sim.step(DT);
  assert.equal(sim.lives, 2, 'ворота и опасность в одном шаге — один удар');
  assert.equal(sim.events.filter((e) => e.type === 'hit').length, 1);
  sim = make();
  sim.mia.y = WORLD.GROUND - WORLD.RADIUS + 1;
  sim.hazards = [drop(sim)]; sim.step(DT);
  assert.equal(sim.lives, 2, 'пол и опасность — один удар');
});

test('в бесконечном режиме одна жизнь, раунд не кончается', () => {
  const sim = new Sim({ mode: 'endless', viewW: 380, seed: 9 });
  assert.equal(sim.maxLives, 1);
  assert.equal(sim.progress, 0);
  fly(sim, { maxT: 40 });
  assert.notEqual(sim.status, 'won');
  assert.equal(sim.finishX, null);
});

test('звёзды: по одной за каждую цель — долетела, 70% сердечек, без потерь', () => {
  const sim = new Sim({ roundId: 1, viewW: 380, seed: 1 });
  sim.status = 'won';
  sim.heartsTotal = 10;
  sim.pathHearts = 6;
  assert.equal(sim.stars(), 2, 'долетела без потерь, но сердечек мало');
  sim.pathHearts = 7;
  assert.equal(sim.stars(), 3);
  sim.lostLives = 1;
  assert.equal(sim.stars(), 2, 'сердечки собраны, но жизнь потеряна');
  sim.pathHearts = 6;
  assert.equal(sim.stars(), 1, 'только долетела');
});

/* ---------- новые раунды ---------- */

/** Прогоняет раунд автопилотом и считает, что в нём встретилось. */
function watch(roundId, seed) {
  const seen = { types: new Set(), events: new Set(), maxFrogY: 0, batSpan: 0, clearAt: null, sim: null, gateX: {}, emitterX: new Set(), cloudsOnly: true };
  const sim = new Sim({ roundId, viewW: 380, seed });
  seen.sim = sim;
  sim.flap();
  let i = 0;
  let batMin = Infinity;
  let batMax = -Infinity;
  while (sim.status !== 'won' && sim.status !== 'lost' && sim.t < 300) {
    if (i % 15 === 0) {
      const wx = sim.dist + sim.miaX;
      const g = sim.gates.find((x) => x.x + x.w > wx - WORLD.RADIUS);
      if (sim.mia.y + sim.mia.vy * 0.07 > (g ? g.gapY + 22 : 330)) sim.flap();
    }
    sim.step(DT);
    for (const ev of sim.events) {
      seen.events.add(ev.type + (ev.kind ? ':' + ev.kind : ''));
      if (ev.type === 'clear') seen.clearAt = sim.passed;
    }
    for (const h of sim.hazards) {
      seen.types.add(h.type);
      if (h.type === 'frog') seen.maxFrogY = Math.max(seen.maxFrogY, WORLD.GROUND - h.y);
      if (h.type === 'bat') {
        batMin = Math.min(batMin, h.y - h.y0);
        batMax = Math.max(batMax, h.y - h.y0);
      }
    }
    for (const g of sim.gates) seen.gateX[g.idx] = g.x;
    for (const e of sim.emitters) {
      seen.emitterX.add(e.x);
      if (e.kind !== 'cloud') seen.cloudsOnly = false;
    }
    sim.events.length = 0;
    i++;
  }
  seen.batSpan = batMax - batMin;
  return seen;
}
const roundBy = (theme) => ROUNDS.find((l) => l.theme === theme);

test('под дождём: капли падают из тучек, во второй половине дождь кончается', () => {
  const l = roundBy('rain');
  const s = watch(l.id, 4242);
  assert.ok(s.emitterX.size > 2 && s.cloudsOnly, 'капли падают только из тучек, и тучек больше двух');
  assert.ok(s.types.has('drop'), 'за раунд не упало ни одной капли');
  assert.ok(s.events.has('clear'), 'дождь не кончился');
  assert.equal(s.clearAt, s.sim.calmGate, 'дождь кончается на отмеченных воротах');
  assert.ok(s.sim.calmGate > l.gates * 0.4 && s.sim.calmGate < l.gates, 'дождь кончается во второй половине раунда');
  assert.equal(s.sim.clear, 1, 'небо прояснилось полностью');
  // после нужных ворот тучек больше нет
  const calmX = s.gateX[s.sim.calmGate];
  assert.ok(calmX > 0 && [...s.emitterX].every((x) => x < calmX), 'после дождя остались тучки');
  assert.equal(new Sim({ roundId: 1, viewW: 380, seed: 1 }).calmGate, Infinity, 'в остальных раундах «прояснения» нет');
});

test('лягушачий пруд: лягушонок предупреждает «ква», прыгает и возвращается на воду', () => {
  const s = watch(roundBy('pond').id, 77);
  assert.ok(s.types.has('frog'), 'нет ни одного лягушонка');
  assert.ok(s.events.has('croak'), 'лягушонок не предупредил о прыжке');
  assert.ok(s.events.has('splash:frog'), 'лягушонок не вернулся на воду');
  assert.ok(s.maxFrogY > 180 && s.maxFrogY < 290, `высота прыжка ${Math.round(s.maxFrogY)} — должна быть ниже середины экрана`);
});

test('плюшевый совет: опасностей нет, клубок даёт два сердечка', () => {
  const l = roundBy('plush');
  assert.deepEqual(l.hazards, ['yarn'], 'в передышке только клубки');
  const s = watch(l.id, 5);
  assert.ok(s.types.has('yarn'), 'нет ни одного клубка');
  assert.equal(s.sim.lostLives, 0, 'в передышке автопилот не должен терять жизни');
  // клубок: +2 сердечка и событие «pop» с пометкой
  const sim = new Sim({ roundId: l.id, viewW: 380, seed: 9 });
  sim.flap();
  sim.hazards.length = 0;
  sim.hazards.push({ type: 'yarn', x: sim.dist + sim.miaX, y: sim.mia.y, y0: sim.mia.y, r: 20, vx: 0, phase: 0, hue: 1 });
  const before = sim.hearts;
  sim.step(DT);
  assert.ok(sim.events.some((e) => e.type === 'pop' && e.kind === 'yarn'), 'нет события «клубок размотан»');
  assert.equal(sim.hearts - before, 2);
  assert.equal(sim.lives, 3, 'клубок не отнимает жизнь');
  assert.equal(sim.hazards.length, 0, 'клубок исчезает');
});

test('поцелуй или кусь: летучая мышь прилетает после предупреждения и летит волной', () => {
  const s = watch(roundBy('gothic').id, 31337);
  assert.ok(s.events.has('warn:bat'), 'нет предупреждения о летучей мыши');
  assert.ok(s.types.has('bat'), 'нет ни одной летучей мыши');
  assert.ok(s.batSpan > 50 && s.batSpan <= 77, `размах волны ${Math.round(s.batSpan)}`);
});

/* ---------- опасности второго уровня ---------- */

/** Раунд в полёте без случайных опасностей: в него подкладывается ровно одна — та, что проверяется. */
function lab(theme, hazard) {
  const sim = new Sim({ roundId: roundBy(theme).id, viewW: 380, seed: 4 });
  sim.flap();
  sim.nextGateX = 1e9; // ворота не появятся: в лаборатории только Мия и одна опасность
  sim.gates.length = 0;
  sim.hazards.length = 0;
  sim.events.length = 0;
  if (hazard) sim.hazards.push(hazard(sim));
  return sim;
}
/** Шаг симуляции, в котором Мия держится на заданной высоте (чтобы проверять опасность, а не полёт). */
function hold(sim, y, steps, each) {
  const seen = [];
  for (let i = 0; i < steps && sim.status === 'playing'; i++) {
    sim.mia.y = y;
    sim.mia.vy = 0;
    sim.step(DT);
    for (const e of sim.events.splice(0)) seen.push(e);
    if (each) each(sim);
  }
  return seen;
}

test('гроза: молния предупреждает, бьёт сверху до светящейся точки и не достаёт того, кто летит ниже', () => {
  const bolt = (sim) => ({ type: 'lightning', x: sim.dist + sim.miaX + 260, y: 300, r: 15, state: 'idle', timer: 0, phase: 0 });
  // выше точки — удар
  let sim = lab('storm', bolt);
  let seen = hold(sim, 200, 600);
  const order = seen.map((e) => (e.type === 'warn' ? `warn:${e.kind}` : e.type)).filter((t) => /warn|lightning|hit/.test(t));
  assert.deepEqual(order.slice(0, 3), ['warn:lightning', 'lightning', 'hit'], 'порядок: предупреждение → разряд → удар');
  assert.equal(seen.find((e) => e.type === 'hit').cause, 'lightning', 'причина удара — молния');
  assert.equal(sim.lives, 2);
  // между предупреждением и разрядом — не меньше 0.7 с: игрок успевает нырнуть
  sim = lab('storm', bolt);
  let warnAt = null;
  let strikeAt = null;
  hold(sim, 200, 600, (x) => {
    const h = x.hazards[0];
    if (h && h.state === 'warn' && warnAt === null) warnAt = x.t;
    if (h && h.state === 'strike' && strikeAt === null) strikeAt = x.t;
  });
  assert.ok(strikeAt - warnAt >= 0.7, `от предупреждения до разряда ${(strikeAt - warnAt).toFixed(2)} с`);
  // ниже точки — мимо
  sim = lab('storm', bolt);
  seen = hold(sim, 380, 600);
  assert.ok(seen.some((e) => e.type === 'lightning'), 'разряда не было');
  assert.equal(sim.lives, 3, 'молния достала Мию ниже светящейся точки');
  assert.equal(sim.hazards.length, 0, 'отработавшая молния исчезает');
});

test('робот-пылесос: тянет Мию вниз, пока она над ним, и ранит, если его коснуться', () => {
  const robot = (sim) => ({ type: 'roomba', x: sim.dist + sim.miaX + 200, mx: sim.dist + sim.miaX + 200, y: 568, r: 24, phase: 0, pull: 0 });
  // свободный полёт без взмахов: с роботом Мия опускается быстрее, чем без него
  const drop = (hazard) => {
    const sim = lab('vacuum', hazard);
    sim.mia.y = 120;
    sim.mia.vy = 0;
    let seen = false;
    for (let i = 0; i < 120 * 0.5; i++) {
      sim.step(DT);
      if (sim.events.some((e) => e.type === 'suck')) seen = true;
      sim.events.length = 0;
    }
    return { y: sim.mia.y, seen };
  };
  const near = (sim) => ({ ...robot(sim), x: sim.dist + sim.miaX + 60, mx: sim.dist + sim.miaX + 60 });
  const withRobot = drop(near);
  const without = drop(null);
  assert.ok(withRobot.seen, 'нет события «пылесос тянет»');
  assert.ok(withRobot.y > without.y + 25, `пылесос почти не тянет: ${Math.round(withRobot.y)} против ${Math.round(without.y)}`);
  // высоко над роботом — тянет, но не ранит
  let sim = lab('vacuum', robot);
  hold(sim, 250, 400);
  assert.equal(sim.lives, 3, 'пылесос ранит на расстоянии');
  // у самого пола — ранит
  sim = lab('vacuum', robot);
  const seen = hold(sim, 560, 400);
  assert.equal(sim.lives, 2, 'пылесос не ранит при касании');
  assert.equal(seen.find((e) => e.type === 'hit').cause, 'roomba');
});

test('пекарня: пар не ранит, а подбрасывает вверх', () => {
  const jet = (sim) => ({ type: 'steam', x: sim.dist + sim.miaX + 50, y: 580, r: 34, phase: 0, on: false });
  const fall = (hazard) => {
    const sim = lab('bakery', hazard);
    sim.mia.y = 150;
    sim.mia.vy = 0;
    let seen = false;
    for (let i = 0; i < 120 * 0.5 && sim.status === 'playing'; i++) {
      sim.step(DT);
      if (sim.events.some((e) => e.type === 'steam')) seen = true;
      sim.events.length = 0;
    }
    return { sim, seen };
  };
  const a = fall(jet);
  const b = fall(null);
  assert.ok(a.seen, 'нет события «пар»');
  assert.equal(a.sim.lives, 3, 'пар не должен отнимать жизнь');
  assert.ok(a.sim.mia.y < b.sim.mia.y - 20, `пар почти не подбрасывает: ${Math.round(a.sim.mia.y)} против ${Math.round(b.sim.mia.y)}`);
});

test('второй уровень: каждая опасность появляется в своём раунде, в финале бьют молнии', () => {
  const expect = { attic: 'dust', vacuum: 'roomba', bath: 'bubble', street: 'bird', bakery: 'bun', toybox: 'soldier', fireplace: 'ember', storm: 'lightning', dawn: 'lightning' };
  for (const [theme, type] of Object.entries(expect)) {
    const id = roundBy(theme).id;
    let met = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = watch(id, seed);
      if (s.types.has(type)) met++;
    }
    assert.ok(met >= 5, `«${type}» в раунде ${id} встретилась только в ${met} забегах из 6`);
  }
  // финал второго уровня больше не пустой: молнии бьют по-настоящему
  let strikes = 0;
  for (let seed = 1; seed <= 6; seed++) if (watch(roundBy('dawn').id, seed).events.has('lightning')) strikes++;
  assert.ok(strikes >= 5, `в финале второго уровня молния ударила только в ${strikes} забегах из 6`);
});

/* ---------- сохранение ---------- */

const { save, SAVE_EPOCH } = await import('../assets/js/storage.js');
const beachMod = await import('../assets/js/game/beach.js');

test('сохранение: первые три уровня открыты сразу, четвёртый — по очереди после прохождения', () => {
  save.reset();
  const firstLocked = firstRoundOf(OPEN_LEVELS + 1);
  for (let i = 1; i < firstLocked; i++) assert.equal(save.isRoundOpen(i), true, `раунд ${i} должен быть открыт сразу`);
  for (let i = firstLocked; i <= ROUNDS.length; i++) assert.equal(save.isRoundOpen(i), false, `раунд ${i} должен быть закрыт до прохождения`);
  assert.equal(save.isRoundOpen(0), false, 'неположительный номер не открыт');
  assert.equal(save.isRoundOpen(-1), false, 'отрицательный номер не открыт');
  assert.equal(save.nextRound(ROUNDS.length), 1);
  assert.equal(save.completeRound(1, 2, 20), true, 'первое прохождение');
  assert.equal(save.completeRound(1, 1, 5), false, 'повторное прохождение');
  assert.equal(save.data.levels[1].stars, 2, 'лучший результат не затирается худшим');
  assert.equal(save.isRoundOpen(firstLocked), false, 'прохождение 1-го раунда не открывает 4-й уровень');
  assert.equal(save.nextRound(ROUNDS.length), 2);
  assert.deepEqual(save.data.notes, [1]);
  assert.equal(save.totalStars(), 2);
  // прохождение последнего раунда 3-го уровня открывает первый раунд 4-го (не требуя прохождения 2..29)
  save.completeRound(firstLocked - 1, 1, 10);
  assert.equal(save.isRoundOpen(firstLocked), true, 'после финала 3-го уровня открывается первый раунд 4-го');
  assert.equal(save.isRoundOpen(firstLocked + 1), false, 'второй раунд 4-го уровня ещё закрыт');
  save.completeRound(firstLocked, 3, 25);
  assert.equal(save.isRoundOpen(firstLocked + 1), true, 'после первого раунда 4-го уровня открывается второй');
});

test('сохранение: сердечки нельзя потратить в минус', () => {
  save.reset();
  save.addHearts(30);
  assert.equal(save.spendHearts(40), false);
  assert.equal(save.data.hearts, 30);
  assert.equal(save.spendHearts(30), true);
  assert.equal(save.data.hearts, 0);
  assert.equal(save.data.totalHearts, 30);
});

test('сохранение переживает перезагрузку страницы', () => {
  save.reset();
  save.addHearts(12);
  save.completeRound(1, 3, 20);
  save.unlockSkin('hood');
  const raw = JSON.parse(store.get('flappykitty.save.v1'));
  assert.equal(raw.hearts, 12);
  assert.equal(raw.levels[1].stars, 3);
  assert.ok(raw.skins.includes('hood') && raw.skins.includes('super'));
});

test('пляжный гардероб: купить, надеть, снять; купальник не снимается', () => {
  save.reset();
  save.addHearts(200);
  const { BEACH_ITEMS } = beachMod;
  // купить купальник — он сразу надет
  assert.equal(save.buyBeachItem('swim-coral', 30), true);
  assert.equal(save.data.beach.swim, 'swim-coral');
  assert.equal(save.data.hearts, 170);
  // повторная покупка не списывает сердечки второй раз
  assert.equal(save.buyBeachItem('swim-coral', 30), false);
  assert.equal(save.data.hearts, 170);
  // панамку можно надеть и снять
  assert.equal(save.buyBeachItem('hat-straw', 35), true);
  assert.equal(save.data.beach.hat, 'hat-straw');
  assert.equal(save.wearBeachItem('hat', null), true);
  assert.equal(save.data.beach.hat, null);
  // купальник снять нельзя: иначе Мия осталась бы без купальника на пляже
  assert.equal(save.wearBeachItem('swim', null), false);
  assert.equal(save.data.beach.swim, 'swim-coral');
  // надеть можно только купленное и только в свой слот
  assert.equal(save.wearBeachItem('glasses', 'glasses-cat'), false);
  assert.equal(save.wearBeachItem('hat', 'swim-lime'), false);
  assert.equal(save.data.beach.glasses, null);
  // у каждой вещи свой слот, цена — целое число, id не повторяются
  assert.equal(new Set(BEACH_ITEMS.map((i) => i.id)).size, BEACH_ITEMS.length, 'id вещей повторяются');
  for (const it of BEACH_ITEMS) assert.ok(it.slot && it.price > 0 && it.name, `у вещи ${it.id} что-то не заполнено`);
  for (const slot of ['swim', 'hat', 'glasses', 'trinket']) assert.ok(BEACH_ITEMS.some((i) => i.slot === slot), `слот ${slot} пуст`);
});

// Свежая копия модуля читает хранилище заново — так проверяется «следующий запуск».
let copy = 0;
const freshSave = async () => (await import(`../assets/js/storage.js?copy=${++copy}`)).save;

{
  // Проверка синхронная: test() не ждёт промисов, поэтому «следующий запуск» делаем явным импортом
  // и проверяем в том же тике, пока другие тесты не переписали хранилище.
  save.reset();
  save.addHearts(300);
  save.buyBeachItem('swim-lime', 30);
  save.buyBeachItem('glasses-sport', 50);
  const raw = JSON.parse(store.get('flappykitty.save.v1'));
  test('пляжный гардероб: покупки лежат в сохранении', () => {
    assert.deepEqual(raw.beach, { swim: 'swim-lime', hat: null, glasses: 'glasses-sport', trinket: null });
    assert.deepEqual(raw.beachItems.sort(), ['glasses-sport', 'swim-lime']);
  });

  // чужие id, вещь не из своего слота и некупленная вещь в записи не оживают
  store.set('flappykitty.save.v1', JSON.stringify({
    epoch: SAVE_EPOCH,
    levels: { 1: { done: true, stars: 3 } }, // прогресс есть: запись не выглядит пустой
    beachItems: ['hat-bucket', 'нет-такой', 42],
    beach: { swim: 'hat-bucket', hat: 'hat-bucket', glasses: null, trinket: 'trinket-krathong' },
  }));
  const next = await freshSave();
  test('пляжный гардероб: мусор из записи выбрасывается', () => {
    assert.deepEqual(next.data.beach, { swim: null, hat: 'hat-bucket', glasses: null, trinket: null }, 'надето только купленное и только в свой слот');
    assert.deepEqual(next.data.beachItems, ['hat-bucket'], 'незнакомые вещи выброшены');
  });
}
{
  store.set('flappykitty.save.v1', '{"hearts": 12, "lev');
  const s = await freshSave();
  test('испорченное сохранение не ломает игру и перезаписывается', () => {
    assert.equal(s.data.hearts, 0);
    assert.deepEqual(s.data.skins, ['super']);
    s.addHearts(3);
    assert.equal(JSON.parse(store.get('flappykitty.save.v1')).hearts, 3);
  });
}
{
  store.set('flappykitty.save.v1', JSON.stringify({ epoch: SAVE_EPOCH, hearts: -5, totalHearts: 'много', best: 2.9, levels: { 1: { done: 1, stars: 9 }, x: 4 }, notes: [1, 1, 'a', 2], skins: 'hood', skin: 'ghost', sound: false, future: { kart: 1 } }));
  const s = await freshSave();
  test('странные значения в сохранении приводятся к нормальным', () => {
    const d = s.data;
    assert.equal(d.hearts, 0);
    assert.equal(d.totalHearts, 0);
    assert.equal(d.best, 2);
    assert.deepEqual(d.levels, { 1: { done: true, stars: 3, hearts: 0 } });
    assert.deepEqual(d.notes, [1, 2]);
    assert.deepEqual(d.skins, ['super']);
    assert.equal(d.skin, 'super');
    assert.equal(d.sound, false);
    assert.equal(d.music, true);
    assert.deepEqual(d.future, { kart: 1 }, 'поля будущих игр не теряются');
  });
}
{
  // Общий сброс: запись, сделанная до него (без номера сброса), заменяется чистой при первом же чтении.
  const done = {};
  for (let i = 1; i <= 20; i++) done[i] = { done: true, stars: 3, hearts: 20 + i };
  const before = { v: 1, rounds: 10, hearts: 300, totalHearts: 450, best: 17, levels: done, notes: [1, 2, 3, 10, 20], seenNotes: [1, 2, 10], skins: ['super', 'hood'], skin: 'hood', sound: false, music: false, plays: 12, future: { kart: 1 } };
  store.set('flappykitty.save.v1', JSON.stringify(before));
  const s = await freshSave();
  test('общий сброс: запись, сделанная до сброса, обнуляется целиком при первом открытии', () => {
    const d = s.data;
    assert.equal(d.epoch, SAVE_EPOCH);
    assert.deepEqual(d.levels, {}, 'пройденных раундов нет');
    assert.deepEqual([d.hearts, d.totalHearts, d.best, d.plays], [0, 0, 0, 0], 'сердечки, рекорд и счётчик запусков обнулены');
    assert.deepEqual([d.notes, d.seenNotes], [[], []], 'записки и письма снова закрыты');
    assert.deepEqual([d.skins, d.skin], [['super'], 'super'], 'облики сброшены');
    assert.deepEqual([d.sound, d.music], [true, true], 'звук и музыка включены, как у нового игрока');
    assert.equal(d.future, undefined, 'незнакомые поля старой записи тоже стёрты');
    assert.equal(s.nextRound(ROUNDS.length), 1);
    assert.equal(s.isRoundOpen(firstRoundOf(OPEN_LEVELS + 1) - 1), true);
    assert.equal(s.isRoundOpen(firstRoundOf(OPEN_LEVELS + 1)), false);
    assert.equal(s.totalStars(), 0);
    // чистая запись уже лежит в хранилище — её увидят страницы сайта, которые ничего не пишут
    const raw = JSON.parse(store.get('flappykitty.save.v1'));
    assert.equal(raw.epoch, SAVE_EPOCH);
    assert.deepEqual(raw.levels, {});
    assert.equal(raw.hearts, 0);
    // после сброса прогресс копится как обычно
    s.completeRound(1, 3, 30);
    s.addHearts(30);
    s.set({ superMia: { stage: 2 } });
  });
  const again = await freshSave();
  test('общий сброс делается один раз: то, что пройдено после него, остаётся', () => {
    assert.deepEqual(again.data.levels, { 1: { done: true, stars: 3, hearts: 30 } });
    assert.equal(again.data.hearts, 30);
    assert.deepEqual(again.data.notes, [1]);
    assert.deepEqual(again.data.superMia, { stage: 2 }, 'поля будущих игр после сброса живут как раньше');
    assert.equal(again.isRoundOpen(2), true);
  });
  // запись с прежним номером сброса не трогается, с бо́льшим (из более новой версии) — тоже
  store.set('flappykitty.save.v1', JSON.stringify({ epoch: SAVE_EPOCH + 1, hearts: 7, levels: { 1: { done: true, stars: 2, hearts: 9 } } }));
  const newer = await freshSave();
  test('общий сброс не трогает запись, сделанную после него', () => {
    assert.equal(newer.data.hearts, 7);
    assert.equal(newer.data.levels[1].stars, 2);
    newer.addHearts(1);
    assert.equal(JSON.parse(store.get('flappykitty.save.v1')).epoch, SAVE_EPOCH + 1, 'номер сброса из более новой версии не понижается');
  });
  test('общий сброс: номер — целое число не меньше единицы, в чистой записи он есть', () => {
    assert.ok(Number.isInteger(SAVE_EPOCH) && SAVE_EPOCH >= 1);
    newer.reset();
    assert.ok(JSON.parse(store.get('flappykitty.save.v1')).epoch >= SAVE_EPOCH);
  });
}
{
  const real = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error('запрещено'); }, setItem() { throw new Error('запрещено'); } };
  const s = await freshSave();
  test('если браузер запрещает хранилище, игра работает без сохранения', () => {
    s.addHearts(5);
    assert.equal(s.data.hearts, 5);
    assert.equal(s.completeRound(1, 3, 10), true);
    assert.equal(s.isRoundOpen(2), true);
  });
  globalThis.localStorage = real;
}

/* ---------- звук и музыка ---------- */

{
  // Ошибки, которые видно только в браузере: тема музыки, названная не так, как в audio.js,
  // молча играла «по умолчанию» — второе письмо из-за этого осталось без своей мелодии.
  const { Sound, unknownThemes } = await import('../assets/js/game/audio.js');
  test('каждая тема игры есть в таблице музыки', () => {
    const s = new Sound();
    for (const k of Object.keys(THEMES)) s.setTheme(k);
    s.setTheme('letter');
    s.setTheme('email'); // музыка второго письма
    s.setTheme('letter3'); // музыка третьего письма
    s.setTheme('letter4'); // музыка четвёртого письма
    assert.deepEqual([...unknownThemes], [], `незнакомые темы музыки: ${[...unknownThemes].join(', ')}`);
  });
  test('сердечки и серии попадают в гамму аккордов во всех темах (включая минорные)', () => {
    const audioSrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/audio.js'), 'utf8');
    const roots = Function(`return (${audioSrc.match(/const ROOTS = (\{[\s\S]*?\});/)[1]});`)();
    const style = Function(`return (${audioSrc.match(/const STYLE = (\{[\s\S]*?\});/)[1]});`)();
    const played = [];
    const param = () => ({ value: 0, setValueAtTime(v) { return v; }, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} });
    const ctx = {
      currentTime: 0, sampleRate: 44100, state: 'running',
      createOscillator() {
        const freq = {
          setValueAtTime(v) { played.push(v); },
          exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {},
        };
        return { type: 'sine', frequency: freq, connect(n) { return n; }, disconnect() {}, start() {}, stop() {} };
      },
      createGain: () => ({ gain: param(), connect(n) { return n; }, disconnect() {} }),
      createBiquadFilter: () => ({ type: 'lowpass', frequency: param(), Q: param(), connect(n) { return n; }, disconnect() {} }),
      createBuffer: (ch, len) => ({ duration: len / 44100, getChannelData: () => new Float32Array(len) }),
      createBufferSource: () => ({ buffer: null, loop: false, connect(n) { return n; }, disconnect() {}, start() {}, stop() {} }),
    };
    const s = new Sound();
    s.ctx = ctx; s.sfx = ctx.createGain(); s.mus = ctx.createGain();
    for (const [theme, root] of Object.entries(roots)) {
      const minor = !!(style[theme] && style[theme].minor);
      // PROG.major и PROG.minor (параллельный минор от root - 3) делят одну диатоническую гамму.
      const allowed = new Set([0, 2, 4, 5, 7, 9, 11].map((x) => ((root + x) % 12 + 12) % 12));
      const tonic = ((root - (minor ? 3 : 0)) % 12 + 12) % 12;
      s.setTheme(theme);
      for (let streak = 1; streak <= 10; streak++) {
        played.length = 0;
        s.emitSound('heart', { streak });
        assert.ok(played.length >= 1, `${theme}: heart streak=${streak} не сыграл ноту`);
        const firstMidi = Math.round(69 + 12 * Math.log2(played[0] / 440));
        if (streak === 1) assert.equal(firstMidi % 12, tonic, `${theme}: первая нота должна быть тоникой`);
        for (const hz of played) {
          const pc = ((Math.round(69 + 12 * Math.log2(hz / 440)) % 12) + 12) % 12;
          assert.ok(allowed.has(pc), `${theme} (minor=${minor}) heart streak=${streak}: нота ${hz.toFixed(1)} Гц мимо гаммы`);
        }
      }
      played.length = 0;
      s.lastPlayed.delete('streak');
      s.emitSound('streak', {});
      for (const hz of played) {
        const pc = ((Math.round(69 + 12 * Math.log2(hz / 440)) % 12) + 12) % 12;
        assert.ok(allowed.has(pc), `${theme} (minor=${minor}) streak: нота ${hz.toFixed(1)} Гц мимо гаммы`);
      }
    }
  });
  test('Sound устойчив к NaN/Infinity и отклоняет ключи прототипа в setTheme', () => {
    const checkFinite = (v) => assert.ok(Number.isFinite(v), `ожидалось конечное число, получено ${v}`);
    const param = () => ({
      value: 0,
      setValueAtTime: (v, t) => { checkFinite(v); checkFinite(t); },
      exponentialRampToValueAtTime: (v, t) => { checkFinite(v); checkFinite(t); assert.ok(v > 0); },
      linearRampToValueAtTime: (v, t) => { checkFinite(v); checkFinite(t); },
      cancelScheduledValues: (t) => checkFinite(t),
      setTargetAtTime: (v, t, c) => { checkFinite(v); checkFinite(t); checkFinite(c); },
    });
    const ctx = {
      currentTime: 0, sampleRate: 44100, state: 'running',
      createOscillator: () => ({ type: 'sine', frequency: param(), connect(n) { return n; }, disconnect() {}, start: checkFinite, stop: checkFinite }),
      createGain: () => ({ gain: param(), connect(n) { return n; }, disconnect() {} }),
      createBiquadFilter: () => ({ type: 'lowpass', frequency: param(), Q: param(), connect(n) { return n; }, disconnect() {} }),
      createBuffer: (ch, len) => ({ duration: len / 44100, getChannelData: () => new Float32Array(len) }),
      createBufferSource: () => ({ buffer: null, loop: false, connect(n) { return n; }, disconnect() {}, start: checkFinite, stop: checkFinite }),
    };
    const s = new Sound();
    s.ctx = ctx; s.sfx = ctx.createGain(); s.mus = ctx.createGain(); s.musFilter = ctx.createBiquadFilter();
    s.tone(440, 0.2, { delay: NaN, vol: NaN, attack: NaN, cutoff: NaN, to: Infinity, wet: NaN });
    s.tone(NaN, 0.2);
    s.tone(440, NaN);
    s.noise(0.2, { delay: Infinity, vol: NaN, freq: NaN, q: -1, attack: NaN, to: NaN, wet: NaN });
    s.meow(NaN, -2, NaN);
    s.duck(NaN);
    s.duck(-5);
    s.setMood({ intensity: NaN });
    assert.equal(s.intensity, 0);
    s.setTheme('constructor');
    assert.ok(unknownThemes.has('constructor'), 'constructor не должен считаться известной темой');
    s.emitSound('heart', { streak: 1 });
    unknownThemes.delete('constructor');

    // В режиме sleep() ни музыка, ни SFX не запускаются; startMusic(theme) валидирует тему.
    let oscCount = 0;
    ctx.createOscillator = () => { oscCount++; return { type: 'sine', frequency: param(), connect(n) { return n; }, disconnect() {}, start() {}, stop() {} }; };
    ctx.suspend = async () => {};
    ctx.resume = async () => {};
    s.sleep();
    s.startMusic('constructor');
    assert.ok(unknownThemes.has('constructor'), 'startMusic проверяет тему через setTheme');
    assert.equal(s.musicOn, false, 'startMusic не запускает планировщик в sleep()');
    s.lastPlayed.clear();
    s.emitSound('flap', {});
    assert.equal(oscCount, 0, 'emitSound не ставит ноты в sleep()');
    s.wake();
    unknownThemes.delete('constructor');
  });
  test('Sound защищён от нестроковой темы, отрицательного streak и ошибки disconnect() в stopMusic', () => {
    const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
    let oscCount = 0;
    const ctx = {
      currentTime: 1, state: 'running', sampleRate: 44100,
      createGain: () => ({ gain: param(), connect(n) { return n; }, disconnect() {} }),
      createBiquadFilter: () => ({ type: 'lowpass', frequency: param(), Q: param(), connect(n) { return n; }, disconnect() {} }),
      createOscillator: () => { oscCount++; return { type: 'sine', frequency: param(), connect(n) { return n; }, disconnect() {}, start() {}, stop() {} }; },
    };
    const s = new Sound();
    s.ctx = ctx; s.sfx = ctx.createGain(); s.mus = ctx.createGain(); s.musFilter = ctx.createBiquadFilter();
    s.setTheme('living');
    s.setTheme(null);
    assert.equal(s.theme, 'living', 'нестроковая тема не перезаписывает this.theme');
    assert.ok(unknownThemes.has(null), 'нестроковая тема попадает в unknownThemes');
    unknownThemes.delete(null);
    s.emitSound('heart', { streak: -3 });
    assert.ok(s.combo >= 0 && Number.isInteger(s.combo), `combo=${s.combo}`);
    assert.ok(oscCount > 0, 'heart с отрицательным streak не глушит ноту');
    s.musicRun = {
      gain: { cancelScheduledValues() { throw new Error('boom'); } },
      disconnect() { throw new Error('already disconnected'); },
    };
    s.stopMusic();
    assert.equal(s.musicRun, null, 'stopMusic сбрасывает musicRun даже при ошибке disconnect()');
  });
  test('все звуки, которые зовёт игра, есть в audio.js', () => {
    const src = fs.readFileSync(path.join(ROOT, 'assets/js/game/audio.js'), 'utf8');
    const defined = new Set([...src.matchAll(/case '([A-Za-z0-9]+)':/g)].map((m) => m[1]));
    const called = new Set();
    for (const f of ['assets/js/game/main.js', 'assets/js/love.js', 'assets/js/site.js']) {
      for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\.play\('([A-Za-z0-9]+)'/g)) called.add(m[1]);
    }
    const missing = [...called].filter((c) => !defined.has(c));
    assert.deepEqual(missing, [], `звуки без ветки в audio.js: ${missing.join(', ')}`);
  });
  test('у всех 10 тем 4-го уровня есть свой стиль в audio.js, а noise/tone/letters/sleep безопасны', () => {
    const src = fs.readFileSync(path.join(ROOT, 'assets/js/game/audio.js'), 'utf8');
    for (const r of roundsOf(4)) {
      assert.ok(src.includes(`'${r.theme}':`), `в audio.js STYLE нет темы ${r.theme}`);
    }
    for (const lt of ['letter', 'email', 'letter3', 'letter4']) {
      assert.ok(src.includes(`'${lt}'`), `тема письма ${lt} отсутствует в audio.js`);
    }
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v) { assert.ok(v > 0, `exponentialRamp <= 0: ${v}`); }, setTargetAtTime() {}, cancelScheduledValues() {} });
    let buffers = 0;
    let oscs = 0;
    const node = () => ({ gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect(x) { return x; }, disconnect() {}, start() {}, stop() {} });
    const fakeCtx = {
      state: 'running', currentTime: 1, sampleRate: 44100, destination: node(),
      createGain: node, createBiquadFilter: node, createDynamicsCompressor: node,
      createOscillator() { oscs++; return node(); },
      createBufferSource: node,
      createBuffer(ch, len, sr) { buffers++; return { duration: len / sr, getChannelData: () => new Float32Array(Math.min(len, 32)) }; },
      resume() { return Promise.resolve(); }, suspend() { return Promise.resolve(); },
    };
    const prevWin = globalThis.window;
    globalThis.window = { AudioContext: class { constructor() { return fakeCtx; } } };
    try {
      const s = new Sound();
      s.unlock();
      assert.equal(s.reverbSend, null, 'без createConvolver реверб безопасно отключён');
      // некорректные аргументы не бросают исключений
      s.tone(0, 0.2); s.tone(440, 0); s.tone(440, 0.01, { vol: 0, attack: 0.5, delay: -1 });
      s.noise(0); s.noise(0.1, { vol: -1, delay: -0.5 });
      // все 60 SFX, которые находит e2e.mjs в emitSound, отрабатывают без ошибок с обоими вариантами opt
      const start = src.indexOf('  emitSound(name, opt) {');
      const end = src.indexOf('  /* ---------- музыка:', start);
      assert.ok(start >= 0 && end > start, 'блок emitSound должен находиться парсером e2e.mjs');
      const sfxNames = [...src.slice(start, end).matchAll(/case '([A-Za-z0-9]+)':/g)].map((m) => m[1]);
      assert.ok(sfxNames.length >= 60, `ожидалось >= 60 SFX, найдено ${sfxNames.length}`);
      for (const n of sfxNames) {
        s.lastPlayed.clear();
        s.emitSound(n, { streak: 37 });
        s.lastPlayed.clear();
        s.emitSound(n, {});
      }
      const bAfterFirst = buffers;
      s.noise(0.1); s.noise(0.1); s.noise(0.1);
      assert.equal(buffers, bAfterFirst, 'буфер шума кэшируется, а не пересоздаётся на каждый вызов');
      // все 4 письма при высокой intensity не падают и планируются в нежной ветке
      s.startMusic();
      clearInterval(s.timer); s.timer = null;
      s.setMood({ intensity: 1 });
      for (const lt of ['letter', 'email', 'letter3', 'letter4']) {
        const before = oscs;
        s.setTheme(lt);
        s.step = 0;
        s.nextTime = fakeCtx.currentTime;
        s.schedule();
        assert.ok(oscs > before, `письмо ${lt} должно планировать ноты`);
      }
      // во сне планировщик не плодит ноты
      s.sleep();
      const beforeSleep = oscs;
      s.nextTime = fakeCtx.currentTime - 1;
      s.schedule();
      assert.equal(oscs, beforeSleep, 'в sleep() планировщик не должен создавать осцилляторы');
      s.stopMusic(true);
    } finally {
      globalThis.window = prevWin;
    }
  });
}

test('согласованные подсказки раундов 23 и 25', () => {
  assert.equal(ROUNDS[22].tip, 'Перед самолётом появляются огни. Самолёт идёт на посадку по диагонали и тянет Мию вниз — маши чаще.');
  assert.equal(ROUNDS[24].tip, 'Просветы движутся вверх-вниз. Обезьяна прыгает навстречу, медуза всплывает снизу.');
});

/* ---------- события симуляции ---------- */

{
  const { Sim } = await import('../assets/js/game/sim.js');
  test('каждое событие симуляции кто-то обрабатывает', () => {
    const simSrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/sim.js'), 'utf8');
    const mainSrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/main.js'), 'utf8');
    const emitted = new Set([...simSrc.matchAll(/this\.emit\('([A-Za-z0-9]+)'/g)].map((m) => m[1]));
    const handled = new Set([...mainSrc.matchAll(/case '([A-Za-z0-9]+)':/g)].map((m) => m[1]));
    // 'dying' — сигнал для отрисовки (пауза кадра), а не для экранов
    const missing = [...emitted].filter((e) => !handled.has(e) && e !== 'dying');
    assert.deepEqual(missing, [], `события без обработки в main.js: ${missing.join(', ')}`);
  });
  test('у каждого письма своя тема музыки, и она существует', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/main.js'), 'utf8');
    const audioSrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/audio.js'), 'utf8');
    const roots = audioSrc.slice(audioSrc.indexOf('const ROOTS'), audioSrc.indexOf('};', audioSrc.indexOf('const ROOTS')));
    const known = new Set([...roots.matchAll(/([a-z0-9]+):\s*-?\d/g)].map((m) => m[1]));
    // Проверяем не только объявление letterTheme, но и место вызова: сломать можно и там.
    // следующий function после openEnvelope — чтобы нарезка не зависела от порядка функций в файле
    const start = mainSrc.indexOf('function openEnvelope');
    assert.ok(start > 0, 'нет функции openEnvelope');
    const after = mainSrc.slice(start + 10);
    const next = after.search(/\n\s*(async )?function /);
    const openEnv = next > 0 ? after.slice(0, next) : after;
    const call = openEnv.match(/sound\.setTheme\(([^;]+)\)/);
    assert.ok(call, 'конверт должен задавать тему музыки письма');
    assert.match(call[1], /letterTheme\(/, 'тему письма выбирает letterTheme(), а не строка на месте');
    const fn = mainSrc.slice(mainSrc.indexOf('function letterTheme'), mainSrc.indexOf('/** Наполняет листок'));
    const names = [...fn.matchAll(/'([a-z0-9]+)'/g)].map((m) => m[1]).filter((n) => n !== 'letter');
    assert.ok(names.length >= 2, 'в letterTheme должно быть по теме на каждое письмо');
    for (const n of names) assert.ok(known.has(n), `тема письма «${n}» не описана в audio.js`);
    // и у каждого письма тема своя, иначе у второго письма музыки не будет вовсе
    assert.equal(new Set(names).size, names.length, 'у писем должны быть разные темы музыки');
    assert.equal((CONFIG.letters || []).length, LEVELS.length, 'писем — по одному на уровень');
  });
  test('раунд с ветром предупреждает о нём до порыва', () => {
    const windy = ROUNDS.find((l) => (l.hazards || []).includes('wind'));
    assert.ok(windy, 'нет раунда с ветром');
    const sim = new Sim({ mode: 'story', roundId: windy.id, seed: 3 });
    sim.status = 'playing';
    const seen = new Set();
    for (let i = 0; i < 120 * 40; i++) {
      sim.flap();
      sim.step(1 / 120);
      for (const e of sim.events.splice(0)) {
        seen.add(e.type);
        if (e.type === 'wind') assert.ok(seen.has('windWarn'), 'порыв случился без предупреждения');
      }
    }
    assert.ok(seen.has('windWarn'), 'ветер ни разу не предупредил о себе');
  });
}

/* ---------- регрессии глубокого аудита ---------- */

{
  const { drawBeachWear } = await import('../assets/js/game/beach-layers.js');
  const { BEACH_ITEMS } = await import('../assets/js/game/beach.js');
  const { NEWYEAR_HAZARD, drawNewYearObstacle } = await import('../assets/js/game/newyear-obstacles.js');
  const { Renderer } = await import('../assets/js/game/render.js');

  test('setViewW в полёте сдвигает miaX и сохраняет мировую позицию Мии', () => {
    const sim = new Sim({ mode: 'story', roundId: 1, viewW: 960, seed: 1 });
    sim.flap();
    sim.dist = 300;
    const wx = sim.dist + sim.miaX;
    sim.setViewW(380);
    assert.equal(sim.viewW, 380);
    assert.ok(sim.miaX >= 96 && sim.miaX <= 120, `на узком экране miaX должен сдвинуться влево, а не ${sim.miaX}`);
    assert.ok(Math.abs(sim.dist + sim.miaX - wx) < 1e-6, 'мировая позиция Мии не должна скакать');
    // В самом начале полёта (dist = 0) dist не уходит ниже нуля при расширении экрана.
    const start = new Sim({ mode: 'story', roundId: 1, viewW: 380, seed: 1 });
    start.flap();
    const wx0 = start.dist + start.miaX;
    start.setViewW(960);
    assert.ok(start.dist >= 0, 'dist не должен стать отрицательным');
    assert.ok(Math.abs(start.dist + start.miaX - wx0) < 1e-6, 'позиция в мире сохраняется и при dist = 0');
  });

  test('подарки Пхукета не появляются в других уровнях и не накладываются на рыбку', () => {
    const treats = new Set(['mango', 'shell', 'coconut', 'mangoSticky']);
    for (const roundId of [1, 11, 20, 31, 40]) {
      for (let seed = 1; seed <= 40; seed++) {
        const sim = new Sim({ mode: 'story', roundId, viewW: 4000, seed });
        const leaked = sim.items.filter((i) => treats.has(i.type));
        assert.equal(leaked.length, 0, `раунд ${roundId}, seed ${seed}: попали подарки Пхукета`);
      }
    }
    let found = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const sim = new Sim({ mode: 'story', roundId: 24, viewW: 4000, seed });
      const tr = sim.items.filter((i) => treats.has(i.type));
      const fish = sim.items.filter((i) => i.type === 'fish');
      found += tr.length;
      for (const t of tr) {
        for (const f of fish) assert.ok(Math.abs(t.x - f.x) > 10, `подарок ${t.type} наложился на рыбку`);
      }
    }
    assert.ok(found > 0, 'в третьем уровне подарки Пхукета должны появляться');
  });

  test('пляжный зонт движется навстречу Мие', () => {
    let checked = 0;
    for (let seed = 1; seed <= 50 && !checked; seed++) {
      const sim = new Sim({ mode: 'story', roundId: 24, viewW: 2500, seed });
      const u = sim.hazards.find((h) => h.type === 'umbrella');
      if (!u) continue;
      checked++;
      sim.flap();
      sim.inv = 5;
      sim.step(1 / 60);
      const x1 = u.x; // после первого шага oncoming встаёт справа на дистанции h.mx + k*(h.mx - wx)
      for (let i = 0; i < 60; i++) {
        sim.mia.y = 300;
        sim.mia.vy = 0;
        sim.step(1 / 60);
      }
      assert.ok(u.x < x1 - 50, `зонт должен двигаться навстречу: было ${x1}, стало ${u.x}`);
    }
    assert.ok(checked > 0, 'не удалось найти зонт в раунде 24');
  });

  test('градиент фонарика trinket-krathong задан в масштабе 0..1 (r0 < r1)', () => {
    const grads = [];
    const ctx = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? (...a) => { grads.push(a); return { addColorStop() {} }; } : () => {}) });
    drawBeachWear(ctx, { swim: null, hat: null, glasses: null, trinket: 'trinket-krathong' }, BEACH_ITEMS);
    assert.ok(grads.length > 0, 'должен создаваться радиальный градиент свечения');
    for (const [, , r0, , , r1] of grads) assert.ok(r0 > 0 && r0 < r1 && r1 <= 1, `неверный радиус градиента: ${r0} → ${r1}`);
  });

  test('пляжные вещи без купальника рисуются поверх Мии', () => {
    let wearDrawn = false;
    const makeCtx = (onDraw) => new Proxy({}, {
      get: (_, k) => {
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        if (k === 'fill' || k === 'stroke' || k === 'drawImage') return (...a) => { if (onDraw) onDraw(k, a); };
        return () => {};
      },
    });
    const fakeCanvas = (w, h, onDraw) => ({ width: w, height: h, clientWidth: w, clientHeight: h, getContext: () => makeCtx(onDraw) });
    const prevDoc = globalThis.document;
    globalThis.document = {
      createElement: () => fakeCanvas(10, 10, (k) => { if (k === 'fill' || k === 'stroke') wearDrawn = true; }),
    };
    try {
      const r = new Renderer(fakeCanvas(380, 720));
      r.skin = SKINS[0];
      r.sticker = { canvas: { width: 100, height: 100 }, ratio: 1, pad: 0.04 };
      r.setBeach({ swim: null, hat: 'hat-straw', glasses: null, trinket: null });
      const sim = new Sim({ mode: 'story', roundId: 24, viewW: 380, seed: 1 });
      r.mia(sim, 0, THEMES.patong);
      assert.equal(wearDrawn, true, 'надетая панамка должна рисоваться и без купальника');
    } finally {
      globalThis.document = prevDoc;
    }
  });

  test('новогодние препятствия: карта обитателей совпадает с уровнями, idle не рисует луч', () => {
    for (const r of ROUNDS.filter((x) => x.level === 4)) {
      assert.ok(r.hazards.includes(NEWYEAR_HAZARD[r.theme]), `${r.theme}: обитатель в NEWYEAR_HAZARD не совпадает с levels.js`);
    }
    assert.notEqual(NEWYEAR_HAZARD['newyear-bags'], 'cucumber', 'огурец не должен маскироваться под ленты');
    for (const theme of ['newyear-lights', 'newyear-finale']) {
      let ops = 0;
      const ctx = new Proxy({}, { get: () => () => { ops++; } });
      drawNewYearObstacle(ctx, theme, 120, 220, { type: theme === 'newyear-lights' ? 'lightning' : 'firework', state: 'idle', timer: 0 }, 0.5);
      assert.equal(ops, 0, `${theme} в состоянии idle не должен рисовать опасность`);
      let drawn = 0;
      const ctxWarn = new Proxy({}, { get: (_, k) => () => { if (k === 'fillRect' || k === 'stroke') drawn++; } });
      drawNewYearObstacle(ctxWarn, theme, 120, 220, { type: theme === 'newyear-lights' ? 'lightning' : 'firework', state: 'warn', timer: 0.4 }, 0.5);
      assert.ok(drawn > 0, `${theme} в состоянии warn должен показывать предупреждение`);
    }
  });

  test('дальний план новогодних сцен не прыгает по вертикали на границе плитки', () => {
    const sample = (scroll) => {
      const ys = [];
      const ctx = new Proxy({}, {
        get: (_, k) => {
          if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
          if (k === 'arc') return (x, y) => ys.push([Math.round(x), Math.round(y)]);
          return () => {};
        },
      });
      THEMES['newyear-ornaments'].far(ctx, 400, scroll);
      return ys.filter(([, y]) => y >= 220 && y <= 380);
    };
    // step = 190, shift = scroll * 0.22; граница 190 / 0.22 ≈ 863.636
    const before = sample(863);
    const after = sample(864);
    const matched = before.filter(([bx, by]) => after.some(([ax, ay]) => Math.abs(ax - bx) <= 2 && ay === by));
    assert.ok(matched.length >= 6, 'высота шаров дальнего плана не должна меняться при пересечении границы плитки');
  });

  test('у каждой темы игры есть градиент карточки на экране уровней', () => {
    const css = fs.readFileSync(path.join(ROOT, 'assets/css/game.css'), 'utf8');
    const styled = new Set([...css.matchAll(/\.level\[data-theme='([^']+)'\]/g)].map((m) => m[1]));
    const missing = Object.keys(THEMES).filter((k) => !styled.has(k));
    assert.deepEqual(missing, [], `в game.css нет стиля карточки для тем: ${missing.join(', ')}`);
  });

  test('все бонус-фото из альбома (включая полное) включены в CORE service worker', () => {
    const gallery = fs.readFileSync(path.join(ROOT, 'gallery.html'), 'utf8');
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const fulls = [...gallery.matchAll(/class="album-bonus"[\s\S]*?data-full="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(fulls.length, LEVELS.length, 'по одному бонус-фото на уровень');
    for (const file of fulls) assert.ok(sw.includes(`'${file}'`), `в sw.js CORE нет ${file}`);
  });

  test('404.html валидирует сегмент репозитория перед записью <base href>', () => {
    const html = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    const run = (hostname, pathname) => {
      let out = '';
      new Function('location', 'document', script)({ hostname, pathname }, { write: (s) => { out += s; } });
      return out.match(/<base href="([^"]*)">/)?.[1];
    };
    assert.equal(run('flappykitty.online', '/nope/deep'), '/');
    assert.equal(run('miagpt.github.io', '/flappykitty.online/nope/deep'), '/flappykitty.online/');
    assert.equal(run('miagpt.github.io', '//evil.example/x'), '/');
    assert.equal(run('miagpt.github.io', '/bad"><svg>/x'), '/');
    assert.equal(run('miagpt.github.io', '/./x'), '/');
    assert.equal(run('miagpt.github.io', '/../x'), '/');
    assert.equal(run('miagpt.github.io', '/'), '/');
  });

  test('plane рисуется носом влево и центрируется на хитбоксе x', () => {
    const calls = [];
    const ctx = new Proxy({}, { get: (_, k) => (...a) => { calls.push([k, ...a]); if (k.startsWith('create')) return { addColorStop() {} }; } });
    const r = new Renderer({ getContext: () => ctx, width: 400, height: 720, style: {} });
    r.viewW = 400;
    r.plane(200, { state: 'fly', y: 180 }, 0);
    assert.ok(calls.some((c) => c[0] === 'scale' && c[1] === -1 && c[2] === 1), 'борт должен быть отражён носом влево');
    const shadow = calls.find((c) => c[0] === 'ellipse');
    assert.ok(shadow && Math.abs(shadow[1] - 200) < 0.01, `тень должна быть по центру x=200, получено ${shadow?.[1]}`);
    const flipAt = calls.findIndex((c) => c[0] === 'scale' && c[1] === -1 && c[2] === 1);
    const tr = calls[flipAt - 1];
    assert.ok(tr && tr[0] === 'translate' && Math.abs(tr[1] - 200) < 0.01 && Math.abs(tr[2] - 180) < 0.01, 'корпус должен центрироваться на (x, h.y)');
  });

  test('Renderer.handle принимает все события из sim.js без координат и без падений', () => {
    const simSrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/sim.js'), 'utf8');
    const types = [...new Set([...simSrc.matchAll(/emit\('([^']+)'/g)].map((m) => m[1]))];
    assert.ok(types.length >= 35, 'в sim.js ожидается полный набор игровых событий');
    const ctx = new Proxy({}, { get: (_, k) => (...a) => (k.startsWith('create') ? { addColorStop() {} } : undefined) });
    const r = new Renderer({ getContext: () => ctx, width: 400, height: 720, style: {} });
    const sim = { dist: 100, miaX: 120, mia: { y: 300 }, theme: 'phuket' };
    for (const type of types) {
      assert.doesNotThrow(() => r.handle({ type, kind: 'shield', lives: 0 }, sim), `ошибка в handle для события ${type}`);
    }
  });

  test('Sim и endlessParams устойчивы к невалидным viewW, dt и пустому списку миров', () => {
    const s = new Sim({ mode: 'story', roundId: 1, viewW: 0, seed: 1 });
    assert.ok(s.viewW > 0 && Number.isFinite(s.miaX));
    const sNan = new Sim({ mode: 'story', roundId: 1, viewW: NaN, seed: 1 });
    assert.ok(sNan.viewW > 0 && Number.isFinite(sNan.miaX));
    s.flap();
    const t0 = s.t, d0 = s.dist;
    s.step(0); s.step(-0.5); s.step(NaN); s.step(Infinity);
    assert.equal(s.t, t0); assert.equal(s.dist, d0);
    s.setViewW(0); s.setViewW(NaN); s.setViewW(-100);
    assert.ok(s.viewW > 0 && Number.isFinite(s.dist));
    const gatesBefore = s.gates.length;
    s.setViewW(1400);
    assert.ok(s.gates.length >= gatesBefore && Number.isFinite(s.dist) && s.dist >= 0);

    const ep = endlessParams(24, []);
    assert.ok(ENDLESS_THEMES.includes(ep.theme), 'пустой worlds падает обратно на ENDLESS_THEMES');
    assert.ok(ep.hazards.every((h) => typeof h === 'string' && h.length > 0), 'в hazards не попадает undefined');
  });

  test('новогодний фейерверк: время предупреждения совпадает с FIREWORK_WARN в sim.js', () => {
    const simSrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/sim.js'), 'utf8');
    const nySrc = fs.readFileSync(path.join(ROOT, 'assets/js/game/newyear-obstacles.js'), 'utf8');
    const simWarn = Number(simSrc.match(/const FIREWORK_WARN = ([0-9.]+)/)?.[1]);
    const nyWarn = Number(nySrc.match(/const warnMax = isFinale \? ([0-9.]+)/)?.[1]);
    assert.equal(nyWarn, simWarn, `warnMax (${nyWarn}) должен совпадать с FIREWORK_WARN (${simWarn})`);
  });

  test('Renderer.setSkin и новогодние шары устойчивы к пустому изображению и большому hue', () => {
    const ctx = new Proxy({ fillStyle: '' }, {
      set(t, k, v) { if (k === 'fillStyle') assert.ok(typeof v === 'string' && v.length > 0, `пустой fillStyle: ${v}`); t[k] = v; return true; },
      get: (t, k) => (k in t ? t[k] : () => {}),
    });
    const r = new Renderer({ getContext: () => ctx, width: 400, height: 720, style: {} });
    r.setSkin(SKINS[0], { naturalWidth: 0, naturalHeight: 0 });
    assert.equal(r.sticker, null, 'пустая картинка не даёт NaN-стикер');
    drawNewYearObstacle(ctx, 'newyear-ornaments', 100, 200, { hue: 9, phase: 0 }, 0);
    drawNewYearObstacle(ctx, 'newyear-ornaments', 100, 200, { hue: -3, phase: 0 }, 0);
    r.balloon(100, 100, undefined, 0);
    r.balloon(100, 100, -5, 0);
    r.yarn(100, 100, undefined, 0);
    r.yarn(100, 100, -2, 0);
    // Сбой getContext('2d') в оффскрин-холсте не роняет makeSticker.
    const prevDoc = globalThis.document;
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => null }) };
    try {
      r.setSkin(SKINS[0], { naturalWidth: 100, naturalHeight: 100 });
      assert.equal(r.sticker, null, 'makeSticker возвращает null при getContext === null');
    } finally {
      globalThis.document = prevDoc;
    }
  });

  test('все темы при scroll=0 не дают undefined в fillStyle/fillText, а karst стабилен при скролле', () => {
    const grad = () => ({ addColorStop() {} });
    const makeCtx = () => {
      let depth = 0;
      const arcs = [];
      const proxy = new Proxy({ fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, font: '12px sans-serif' }, {
        set(t, k, v) {
          if ((k === 'fillStyle' || k === 'strokeStyle') && (v == null || (typeof v === 'string' && v.includes('undefined')))) {
            assert.fail(`${k}=${v}`);
          }
          t[k] = v; return true;
        },
        get(t, k) {
          if (k === '__depth') return depth;
          if (k === '__arcs') return arcs;
          if (k === 'save') return () => { depth++; };
          if (k === 'restore') return () => { depth--; assert.ok(depth >= 0, 'лишний restore()'); };
          if (k === 'fillText' || k === 'strokeText') return (txt) => assert.ok(txt != null && !String(txt).includes('undefined'), `${k}(${txt})`);
          if (k === 'arc') return (...a) => { arcs.push(a); assert.ok(Number.isFinite(a[2]) && a[2] >= 0, `bad arc r=${a[2]}`); };
          if (k === 'createLinearGradient' || k === 'createRadialGradient') return grad;
          if (k === 'measureText') return () => ({ width: 30 });
          return k in t ? t[k] : () => {};
        },
      });
      return proxy;
    };
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: makeCtx }) };
    globalThis.window = { devicePixelRatio: 1 };
    try {
      for (const theme of Object.keys(THEMES)) {
        const ctx = makeCtx();
        const r = new Renderer({ getContext: () => ctx, width: 390, height: 844, clientWidth: 390, clientHeight: 844, style: {} });
        r.resize();
        const s = new Sim({ mode: 'story', roundId: 1, viewW: r.viewW, seed: 42 });
        s.theme = theme; s.scroll = 0; s.dist = 0; s.status = 'playing';
        s.gates = [{ idx: 0, x: 260, w: 68, gap: 200, baseY: 320, gapY: 320, amp: 0, phase: 0, freq: 1, passed: false, theme }];
        r.draw(s, 0.016);
        assert.equal(ctx.__depth, 0, `${theme}: незакрытый save()`);
      }
      // Кусты на скалах Пхи-Пхи в longtail не должны смещаться при изменении scroll (помимо самого сдвига тайла).
      const c1 = makeCtx(); const c2 = makeCtx();
      THEMES.longtail.far(c1, 400, 1000, 0, 0);
      THEMES.longtail.far(c2, 400, 1001, 0, 0);
      assert.equal(c1.__arcs.length, c2.__arcs.length);
      for (let i = 0; i < c1.__arcs.length; i++) {
        const dx = Math.abs(c1.__arcs[i][0] - c2.__arcs[i][0]);
        assert.ok(dx <= 1, `longtail arc[${i}] прыгнул на ${dx.toFixed(2)} px при scroll +1`);
      }
    } finally {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
    }
  });

  test('Sim.setViewW не уводит dist в отрицательный ноль из-за IEEE-754 ни на одном из 40 раундов', () => {
    for (const rd of ROUNDS) {
      const s = new Sim({ mode: 'story', roundId: rd.id, viewW: 280, seed: rd.id });
      s.flap();
      for (let i = 0; i < 30; i++) { s.inv = 1; s.step(1 / 60); }
      s.setViewW(1920);
      assert.ok(s.dist >= 0 && Number.isFinite(s.dist), `round ${rd.id}: dist=${s.dist}`);
    }
  });
}

if (failures.length) {
  console.error(failures.join('\n'));
  console.error(`\n✗ Проверки логики: ${failures.length} не прошло, ${passed} прошло.`);
  process.exit(1);
}
console.log(`✓ Проверки логики: ${passed} из ${passed}.`);
