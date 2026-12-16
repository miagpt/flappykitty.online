/* Flappy Kitty · симуляция.
   Чистая логика без DOM и canvas: её можно гонять в Node (см. tools/bot-test.mjs).
   Рендер и звук подписываются на sim.events. */

import { WORLD, ROUNDS, ENDLESS_THEMES, endlessParams, POWERUPS } from './levels.js';

const PHUKET_THEMES = new Set(ROUNDS.filter((r) => r.level === 3).map((r) => r.theme));

const { H, GROUND, GRAVITY, FLAP, MAX_FALL, RADIUS, GATE_W } = WORLD;
const FIRST_GATE = 560; // расстояние от Мии до первых ворот
const FINISH_GAP = 1.2; // финиш стоит в 1.2 шага за последними воротами
const NEAR_MISS = 9; // просвет между Мией и краем ворот, при котором пролёт считается «впритирку»
const STREAK_STEP = 10; // каждые столько сердечек подряд — премия
const STREAK_BONUS = 2;
const FROG_Y = GROUND - 14; // на этой высоте лягушонок сидит на воде
const FROG_GRAVITY = 1500;
const FROG_WARN = 0.6; // столько секунд по воде идут круги, прежде чем лягушонок прыгнет
const BAT_WAVE = 38; // размах волны, по которой летит летучая мышь
// Опасности второго уровня
const ROOMBA_Y = GROUND - 12; // робот-пылесос ездит по полу
const ROOMBA_REACH = 120; // на таком расстоянии по горизонтали он начинает тянуть Мию к себе
const ROOMBA_PULL = 700; // сила тяги прямо над роботом (у ветра — 520)
const STEAM_REACH = 34; // половина ширины струи пара
const STEAM_PUSH = 850; // пар подбрасывает вверх
const BIRD_Y = GROUND - 26; // голубь сидит на земле
const EMBER_Y = GROUND - 22; // уголёк лежит в огне
const BUBBLE_DROP = 62; // пузырь висит на столько ниже точки, в которую всплывёт
// Всё, что взлетает (пузырь, голубь, уголёк), срывается с места ровно за RISE_LEAD секунд до того, как Мия
// окажется над ним, и за это время долетает до своей высоты aimY. Так опасность ведёт себя одинаково
// на телефоне и на широком экране, а игрок всегда видит её целую секунду.
const RISE_LEAD = 1;
// Всё, что летит навстречу (пыль, булочка, солдатик), встречается с Мией в середине пролёта между воротами.
const DUST_SPEED = 110;
const BUN_SPEED = 96;
const SOLDIER_SPEED = 124;
// Молния: точка в небе светится BOLT_WARN секунд, потом в неё бьёт разряд — от верха экрана до точки.
const BOLT_WARN = 0.8;
// ---- третий уровень: Пхукет ----------------------------------------------------------------
// Самолёт на глиссаде идёт сверху вниз по диагонали. Он «привязан» к Мии: к моменту встречи
// должен оказаться в воздухе рядом с её высотой, поэтому его появление считается от Мии, а не от края.
const PLANE_WARN = 1.5; // столько секунд горят посадочные огни: борт успевает сесть до Мии, а не в неё
const PLANE_LEN = 150; // длина самолёта в мире
// Борт идёт по диагонали не «сколько успеет за время», а по правилу: где Мия будет через PLANE_MEET секунд,
// там самолёт и окажется — на высоте aimY. Так он одинаково ведёт себя на экране 320 и 960:
// на широком экране просто летит длиннее и положе.
const PLANE_MEET = 0.9; // через столько секунд борт поравняется с Мией
const PLANE_LEAD = 1.7; // столько секунд он летит от верхнего края до своей высоты
const PLANE_MIN_X = 90; // борт не появляется ближе этого к Мии
const PLANE_NUDGE = 700; // струя от самолёта толкает вниз (ветер — 520, пылесос — 700)
const PLANE_REACH = 130;
// Дрон: висит и рыскает по вертикали, потом уходит вверх
const DRONE_AMP = 54;
const DRONE_SPEED = 70;
// Зонт катится по песку и подпрыгивает
const UMB_SPEED = 128;
// Гидроцикл проносится по воде и оставляет волну
const JETSKI_SPEED = 210;
// Обезьяна прыгает с камня навстречу
const MONKEY_GRAVITY = 1400;
const MONKEY_JUMP = 470;
const MONKEY_WARN = 0.55;
// Медуза всплывает из воды; цель — высота чуть ниже пути Мии
const JELLY_DROP = 96;
// Отливное течение: тянет вниз и вбок, пока Мия внутри полосы
const RIP_REACH = 150;
const RIP_PULL = 640;
const RIP_SIDE = 260;
// Краб выскакивает из песка вверх
const CRAB_JUMP = 760;
const CRAB_GRAVITY = 1500;
const CRAB_WARN = 0.5;
// Петарда летит сбоку по дуге и лопается
const CRACKER_SPEED = 150;
// Фейерверк: точка светится, потом залп — всё выше точки задевает, как молния
const FIREWORK_WARN = 0.85;
const FIREWORK_LIFE = 0.5;
// Скутер на ночном рынке летит навстречу с корзиной, гудит заранее
const SCOOTER_SPEED = 152;
// Вертушка ветра крутит Мию по кругу
const SWIRL_REACH = 150;
const SWIRL_PULL = 620;
// Гул самолёта и другие предупреждения считаются от Мии, а не от края экрана
const WARN_LEAD = 1;
const BOLT_LIFE = 0.42;
const BOLT_HALF = 40; // разряд начинается, когда Мии до него остаётся столько пикселей

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

export class Sim {
  /** worlds — какие миры встречаются в бесконечном режиме (по умолчанию все); в сюжете не используется. */
  constructor({ mode = 'story', roundId = 1, viewW = 400, seed = Date.now(), worlds = null } = {}) {
    this.mode = mode;
    this.round = mode === 'story' ? ROUNDS.find((l) => l.id === roundId) || ROUNDS[0] : null;
    this.viewW = Number.isFinite(viewW) && viewW > 0 ? viewW : 400;
    this.rand = mulberry32(seed >>> 0);
    // Бесконечный режим: миры идут в случайном порядке, свой для каждого забега. Первый — всегда первый
    // из списка (гостиная): в нём разминка. Иначе до миров второго уровня не долетел бы почти никто.
    this.worlds = null;
    if (mode !== 'story') {
      const pool = (worlds && worlds.length ? worlds : ENDLESS_THEMES).filter((t, i, a) => ENDLESS_THEMES.includes(t) && a.indexOf(t) === i);
      const rest = pool.slice(1);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      this.worlds = [pool[0] || ENDLESS_THEMES[0], ...rest];
    }

    this.t = 0;
    this.dist = 0; // прокрутка мира (ворота, предметы)
    this.scroll = 0; // прокрутка фона — идёт всегда, даже до старта
    this.status = 'ready'; // ready → playing → (dying → lost) | won

    this.miaX = clamp(this.viewW * 0.28, 96, 250);
    this.hoverY = 330; // высота, на которой Мия парит до старта
    this.mia = { y: 330, vy: 0, rot: 0 };

    this.maxLives = mode === 'story' ? 3 : 1;
    this.lives = this.maxLives;
    this.lostLives = 0;
    this.shield = false;
    this.inv = 0;
    this.magnet = 0;
    this.catnip = 0;

    this.gates = [];
    this.items = [];
    this.hazards = [];
    this.emitters = [];
    this.warnings = [];
    this.wind = { state: 'idle', timer: 4, dir: 1 };
    this.cucumberTimer = 3.5;
    this.batTimer = 3;
    this.clear = 0; // 0…1 — насколько «прояснилось» после дождя (только для раундов с calmFrom)
    this.cleared = false;

    this.spawned = 0;
    this.passed = 0;
    this.hearts = 0; // собрано (с бонусами)
    this.pathHearts = 0; // собрано «обычных» сердечек — для звёзд
    this.heartsTotal = 0; // сколько обычных сердечек было на раунде
    this.streak = 0; // сердечек подряд без пропуска
    this.bestStreak = 0;
    this.nearMisses = 0; // пролётов впритирку к воротам
    this.finishX = null;
    this.deadT = 0;

    const p = this.params();
    this.speed = p.speed;
    this.theme = p.theme;
    this.nextGateX = this.miaX + FIRST_GATE;
    // Длина сюжетного раунда известна заранее: ворота стоят с постоянным шагом.
    this.trackLen = mode === 'story' ? FIRST_GATE + (this.round.gates - 1) * this.round.spacing + this.round.spacing * FINISH_GAP : 0;
    this.prevAnchor = { x: this.miaX + 200, y: 330 };

    this.events = [];
    this.fill();
  }

  params(n = this.spawned) {
    return this.mode === 'story' ? this.round : endlessParams(n, this.worlds);
  }

  get totalGates() {
    return this.mode === 'story' ? this.round.gates : Infinity;
  }

  /** Номер ворот, с которых раунд становится спокойным (дождь кончился). Infinity — такого места нет. */
  get calmGate() {
    const l = this.round;
    return l && l.calmFrom != null ? Math.round(l.gates * l.calmFrom) : Infinity;
  }

  /** Насколько пройден сюжетный раунд, 0..1. В бесконечном режиме всегда 0. */
  get progress() {
    return this.trackLen ? clamp(this.dist / this.trackLen, 0, 1) : 0;
  }

  emit(type, data) {
    this.events.push(data ? { type, ...data } : { type });
  }

  /** Обновить ширину видимой области; в активном полёте сдвигаем miaX, сохраняя мировую позицию Мии (dist + miaX). */
  setViewW(viewW) {
    if (!Number.isFinite(viewW) || viewW <= 0) return;
    const grew = viewW > this.viewW;
    this.viewW = viewW;
    if (this.status !== 'playing') return;
    const target = clamp(viewW * 0.28, 96, 250);
    // При повороте в самом начале полёта dist не может уйти ниже нуля.
    const next = Math.min(target, this.miaX + this.dist);
    const delta = this.miaX - next;
    if (delta) {
      this.dist = Math.max(0, this.dist + delta);
      this.miaX = next;
    }
    if (grew) this.fill();
  }

  flap() {
    if (this.status === 'ready') {
      this.status = 'playing';
      this.emit('start');
    }
    if (this.status !== 'playing') return;
    this.mia.vy = FLAP;
    this.emit('flap');
  }

  /* ---------- генерация мира ---------- */

  fill() {
    while (this.spawned < this.totalGates && this.nextGateX - this.dist < this.viewW + 260) this.spawnGate();
    if (this.mode === 'story' && this.spawned >= this.totalGates && this.finishX == null) {
      const last = this.gates[this.gates.length - 1];
      this.finishX = last.x + this.round.spacing * FINISH_GAP;
      // дорожка сердечек к финишу
      for (let i = 1; i <= 3; i++) {
        this.addItem('heart', lerp(last.x + GATE_W, this.finishX, i / 4), lerp(last.baseY, 330, smooth(i / 4)));
      }
    }
  }

  addItem(type, x, y, extra) {
    const it = { type, x, y, taken: false, born: this.t, ...extra };
    if (type === 'heart') this.heartsTotal++;
    this.items.push(it);
    return it;
  }

  spawnGate() {
    const p = this.params();
    const r = this.rand;
    // Плотность опасностей: за длинный раунд их на ворота должно быть меньше, чем за короткий,
    // иначе шансы упасть складываются и длинный раунд становится непроходимым. У старых раундов — 1.
    const dens = p.density == null ? 1 : p.density;
    const chance = (x) => r() < x * dens;
    const pick = () => r() < 0.5; // выбор стороны не зависит от плотности опасностей
    const idx = this.spawned;
    const gap = p.gap;
    const amp = p.move ? p.move * (0.6 + 0.4 * r()) : 0;
    const margin = 64 + amp;
    const lo = gap / 2 + margin;
    const hi = GROUND - gap / 2 - margin;
    const prevY = this.prevAnchor.y;
    // следующий просвет — не дальше 185 px по вертикали, чтобы всегда можно было долететь
    let baseY = clamp(prevY + (r() * 2 - 1) * 185, lo, hi);
    if (idx === 0) baseY = clamp(330 + (r() * 2 - 1) * 60, lo, hi);

    const x = this.nextGateX;
    const gate = {
      idx,
      x,
      w: GATE_W,
      gap,
      baseY,
      gapY: baseY,
      amp,
      freq: 1.1 + r() * 0.7,
      phase: r() * Math.PI * 2,
      passed: false,
      theme: p.theme,
    };
    this.gates.push(gate);

    // сердечко в просвете (едет вместе с воротами)
    this.addItem('heart', x + GATE_W / 2, baseY, { gate });

    // дорожка между воротами; в спокойной части раунда (после дождя) сердечек на ней вдвое больше
    const ax = this.prevAnchor.x;
    const span = x - ax;
    const pathY = (f) => lerp(prevY, baseY, smooth(f));
    const calm = idx >= this.calmGate;
    const trail = calm && idx > 0 ? [1 / 5, 2 / 5, 3 / 5, 4 / 5] : [1 / 3, 2 / 3];
    for (const f of trail) this.addItem('heart', ax + span * f, pathY(f));

    let midBusy = false;
    const midX = ax + span / 2;

    // бонус раз в несколько ворот
    if (p.powerups.length && idx > 0 && idx % 5 === 2) {
      const kind = p.powerups[Math.floor(r() * p.powerups.length)];
      this.addItem(kind, midX, pathY(0.5));
      midBusy = true;
    }

    const hz = idx > 0 && !calm ? p.hazards : [];
    if (hz.includes('drop') && chance(0.6)) {
      this.emitters.push({ x: midX, period: 1.7, timer: r() * 1.7 });
      midBusy = true;
    }
    // тучка: те же капли, но падают с неба и реже
    if (hz.includes('rain') && chance(0.55)) {
      this.emitters.push({ x: midX, period: 2.7, timer: r() * 2.7, kind: 'cloud', y: 74 });
      midBusy = true;
    }
    if (hz.includes('balloon') && !midBusy && chance(0.55)) {
      const side = pick() ? -1 : 1;
      const by = clamp(pathY(0.5) + side * (78 + r() * 30), 60, GROUND - 70);
      this.hazards.push({ type: 'balloon', x: midX, y: by, y0: by, r: 22, vx: 0, phase: r() * 6.28, hue: Math.floor(r() * 4) });
      midBusy = true;
    }
    // клубок — те же два сердечка, что в шарике, только лежит ближе к пути
    if (hz.includes('yarn') && !midBusy && chance(0.6)) {
      const side = pick() ? -1 : 1;
      const by = clamp(pathY(0.5) + side * (58 + r() * 24), 60, GROUND - 70);
      this.hazards.push({ type: 'yarn', x: midX, y: by, y0: by, r: 20, vx: 0, phase: r() * 6.28, hue: Math.floor(r() * 4) });
      midBusy = true;
    }
    // лягушонок сидит на воде и время от времени прыгает; чем выше летишь, тем безопаснее
    if (hz.includes('frog') && !midBusy && chance(0.5)) {
      // jump — скорость толчка (высота прыжка 180–260), at — в какой доле прыжка он окажется, когда Мия пролетит над ним
      this.hazards.push({ type: 'frog', x: midX, y: FROG_Y, r: 15, vx: 0, vy: 0, state: 'sit', timer: 0, jump: 735 + r() * 150, at: 0.2 + r() * 0.55 });
      midBusy = true;
    }
    // ---- второй уровень: у каждой опасности своя манера ----
    const beside = (lo, hi) => clamp(pathY(0.5) + (pick() ? -1 : 1) * (lo + r() * (hi - lo)), 70, GROUND - 70);
    // встречные: mx — где встретятся с Мией, k — во сколько раз они медленнее её
    const oncoming = (type, y, rad, v) => ({ type, x: midX, mx: midX, k: v / p.speed, y, y0: y, r: rad, phase: r() * 6.28 });

    // пыль на чердаке: медленно плывёт навстречу сбоку от пути
    if (hz.includes('dust') && !midBusy && chance(0.38)) {
      this.hazards.push(oncoming('dust', beside(70, 110), 17, DUST_SPEED));
      midBusy = true;
    }
    // робот-пылесос: ездит по полу и тянет Мию вниз, пока она над ним
    if (hz.includes('roomba') && !midBusy && chance(0.46)) {
      this.hazards.push({ type: 'roomba', x: midX, mx: midX, y: ROOMBA_Y, r: 24, phase: r() * 6.28, pull: 0 });
      midBusy = true;
    }
    // мыльный пузырь: висит чуть ниже пути и всплывает, когда Мия подлетает
    if (hz.includes('bubble') && !midBusy && chance(0.38)) {
      const aimY = beside(60, 104);
      this.hazards.push({ type: 'bubble', x: midX, y: aimY + BUBBLE_DROP, y0: aimY + BUBBLE_DROP, aimY, r: 16, vy: 0, state: 'idle', phase: r() * 6.28 });
      midBusy = true;
    }
    // голубь: сидит на земле и взлетает, когда Мия уже близко
    if (hz.includes('bird') && !midBusy && chance(0.28)) {
      this.hazards.push({ type: 'bird', x: midX, y: BIRD_Y, y0: BIRD_Y, aimY: beside(66, 112), r: 13, vy: 0, state: 'idle', phase: r() * 6.28 });
      midBusy = true;
    }
    // булочка: летит навстречу рядом с путём и кувыркается
    if (hz.includes('bun') && !midBusy && chance(0.32)) {
      this.hazards.push(oncoming('bun', beside(34, 88), 15, BUN_SPEED));
      midBusy = true;
    }
    // оловянный солдатик: летит навстречу рядом с путём, строго по прямой и быстрее булочки
    if (hz.includes('soldier') && !midBusy && chance(0.36)) {
      this.hazards.push(oncoming('soldier', beside(34, 86), 15, SOLDIER_SPEED));
      midBusy = true;
    }
    // уголёк: вылетает из огня, когда Мия подлетает
    if (hz.includes('ember') && !midBusy && chance(0.4)) {
      this.hazards.push({ type: 'ember', x: midX, y: EMBER_Y, y0: EMBER_Y, aimY: beside(64, 112), r: 13, vy: 0, state: 'idle', phase: r() * 6.28 });
      midBusy = true;
    }
    // пар из кастрюли: не ранит, а подбрасывает вверх (в списке опасностей — потому что сбивает с пути)
    if (hz.includes('steam') && !midBusy && chance(0.3)) {
      this.hazards.push({ type: 'steam', x: midX, y: GROUND, r: STEAM_REACH, phase: r() * 6.28, on: false });
      midBusy = true;
    }
    // молния: точка над путём; разряд идёт от верха экрана до неё — пролететь нужно ниже
    if (hz.includes('lightning') && !midBusy && chance(0.42)) {
      const tip = clamp(pathY(0.5) - (76 + r() * 30), 70, GROUND - 200);
      this.hazards.push({ type: 'lightning', x: midX, y: tip, r: 15, state: 'idle', timer: 0, phase: r() * 6.28 });
      midBusy = true;
    }

    // ---- третий уровень: Пхукет ----
    // Струя от самолёта — не предмет, а место: она тянет Мию вниз, когда та рядом.
    // Самолёт: посадочные огни горят заранее, потом борт идёт по диагонали сверху вниз.
    if (hz.includes('plane') && !midBusy && chance(0.5)) {
      // цель — мимо дороги: самолёт проходит рядом с просветом, но не по нему.
      // Рядом он ещё и толкает струёй, поэтому «рядом» — это вызов, а не приговор.
      this.hazards.push({ type: 'plane', x: midX, y: null, state: 'idle', timer: 0, r: 30, aimY: beside(200, 235), phase: r() * 6.28 });
      midBusy = true;
    }
    // Струя от взлетающего борта: толкает вниз, как пылесос, но с неба не видно — только песок.
    if (hz.includes('jet') && !midBusy && chance(0.26)) {
      this.hazards.push({ type: 'jet', x: midX, y: GROUND - 30, r: 30, phase: r() * 6.28, on: false });
      midBusy = true;
    }
    // Дрон: висит над пляжем и рыскает вверх-вниз
    if (hz.includes('drone') && !midBusy && chance(0.36)) {
      const y = beside(96, 126);
      this.hazards.push({ type: 'drone', x: midX, mx: midX, y, y0: y, r: 15, phase: r() * 6.28, dir: pick() ? -1 : 1 });
      midBusy = true;
    }
    // Пляжный зонт: катится по песку навстречу и подпрыгивает
    if (hz.includes('umbrella') && !midBusy && chance(0.28)) {
      this.hazards.push(oncoming('umbrella', GROUND - 46, 20, UMB_SPEED));
      midBusy = true;
    }
    // Гидроцикл: проносится по воде и поднимает волну
    if (hz.includes('jetski') && !midBusy && chance(0.24)) {
      this.hazards.push({ type: 'jetski', x: midX, mx: midX, y: GROUND - 26, r: 22, phase: r() * 6.28, k: JETSKI_SPEED / p.speed });
      midBusy = true;
    }
    // Обезьяна на скале: сидит и прыгает навстречу
    if (hz.includes('monkey') && !midBusy && chance(0.3)) {
      this.hazards.push({ type: 'monkey', x: midX, y: GROUND - 60, r: 14, vy: 0, state: 'sit', timer: 0, jump: MONKEY_JUMP + r() * 120, at: 0.2 + r() * 0.5 });
      midBusy = true;
    }
    // Медуза: всплывает из воды, когда Мия подлетает низко
    if (hz.includes('jelly') && !midBusy && chance(0.3)) {
      const aimY = beside(118, 156);
      this.hazards.push({ type: 'jelly', x: midX, mx: midX, y: GROUND - 10, y0: GROUND - 10, aimY, r: 15, vy: 0, state: 'idle', phase: r() * 6.28 });
      midBusy = true;
    }
    // Отливное течение: полоса мутной воды тянет вниз и вбок
    if (hz.includes('rip') && !midBusy && chance(0.3)) {
      this.hazards.push({ type: 'rip', x: midX, y: GROUND - 40, r: RIP_REACH, phase: r() * 6.28, on: false, dir: pick() ? -1 : 1 });
      midBusy = true;
    }
    // Краб выскакивает из песка
    if (hz.includes('crab') && !midBusy && chance(0.28)) {
      this.hazards.push({ type: 'crab', x: midX, mx: midX, y: GROUND - 6, r: 12, vy: 0, state: 'sit', timer: 0, jump: CRAB_JUMP + r() * 150 });
      midBusy = true;
    }
    // Петарда: летит сбоку по дуге, лопается с искрами
    if (hz.includes('firecracker') && !midBusy && chance(0.32)) {
      const cy = beside(92, 128);
      this.hazards.push({ type: 'firecracker', x: midX, mx: midX, y: cy, y0: cy, r: 9, phase: r() * 6.28, k: 0.8 + r() * 0.5 });
      midBusy = true;
    }
    // Скутер: едет навстречу через рынок, мигает фарой и гудит.
    // Держится в стороне от просвета: иначе бьёт в лоб там, где и так надо пролетать.
    if (hz.includes('scooter') && !midBusy && chance(0.22)) {
      this.hazards.push(oncoming('scooter', beside(78, 122), 17, SCOOTER_SPEED));
      midBusy = true;
    }
    // Небесный фонарик поднимается — его можно лопнуть ради сердечек
    if (hz.includes('lantern') && !midBusy && chance(0.34)) {
      const y = clamp(pathY(0.5) + (pick() ? -1 : 1) * (66 + r() * 30), 70, GROUND - 80);
      this.hazards.push({ type: 'lantern', x: midX, y, y0: y, r: 15, vy: 0, phase: r() * 6.28 });
      midBusy = true;
    }
    // Фейерверк: точка в небе, потом залп сверху
    if (hz.includes('firework') && !midBusy && chance(0.3)) {
      const tip = clamp(pathY(0.5) - (80 + r() * 30), 80, GROUND - 220);
      this.hazards.push({ type: 'firework', x: midX, y: tip, r: 18, state: 'idle', timer: 0, phase: r() * 6.28 });
      midBusy = true;
    }
    // Вертушка ветра на мысе: кружит Мию вокруг себя
    if (hz.includes('swirl') && !midBusy && chance(0.3)) {
      this.hazards.push({ type: 'swirl', x: midX, y: beside(110, 170), r: SWIRL_REACH, phase: r() * 6.28, on: false, dir: pick() ? -1 : 1 });
      midBusy = true;
    }
    // Подарки третьего уровня (Пхукет): кокос, манго-шейк, ракушка (вместо рыбки, чтобы не перекрывались и не попадали в другие уровни)
    if (PHUKET_THEMES.has(p.theme) && !midBusy && idx > 0 && chance(0.22)) {
      const side = pathY(0.5) > 330 ? -1 : 1;
      const kind = hz.includes('coconut') ? 'coconut' : hz.includes('mangoSticky') ? 'mangoSticky' : pick() ? 'mango' : 'shell';
      this.addItem(kind, midX, clamp(pathY(0.5) + side * 100, 70, GROUND - 70));
      midBusy = true;
    }

    // золотая рыбка — в стороне от безопасной траектории
    if (!midBusy && idx > 0 && r() < 0.2) {
      const side = pathY(0.5) > 330 ? -1 : 1;
      this.addItem('fish', midX, clamp(pathY(0.5) + side * 105, 70, GROUND - 70));
    }

    this.prevAnchor = { x: x + GATE_W, y: baseY };
    this.nextGateX = x + p.spacing;
    this.spawned++;
  }

  /* ---------- шаг симуляции ---------- */

  step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.t += dt;
    const m = this.mia;

    if (this.status === 'ready') {
      this.scroll += this.speed * 0.5 * dt;
      m.y = this.hoverY + Math.sin(this.t * 3) * 9;
      m.vy = 0;
      m.rot = lerp(m.rot, 0, 0.1);
      return;
    }

    if (this.status === 'won') {
      // плавно доезжаем до центра
      this.scroll += this.speed * 0.5 * dt;
      m.y = lerp(m.y, 300, 1 - Math.pow(0.02, dt));
      m.rot = lerp(m.rot, -0.1, 0.1);
      return;
    }

    if (this.status === 'lost') return;

    if (this.status === 'dying') {
      this.deadT += dt;
      m.vy = Math.min(m.vy + GRAVITY * dt, MAX_FALL * 1.3);
      m.y += m.vy * dt;
      m.rot += 9 * dt;
      if (m.y > GROUND - RADIUS) {
        m.y = GROUND - RADIUS;
        if (m.vy > 120) m.vy = -m.vy * 0.35;
        else m.vy = 0;
      }
      if (this.deadT > 1.15) {
        this.status = 'lost';
        this.emit('lose');
      }
      return;
    }

    // --- playing ---
    const p = this.params(this.passed);
    this.speed = lerp(this.speed, p.speed, 1 - Math.pow(0.3, dt));
    if (this.theme !== p.theme) {
      this.theme = p.theme;
      this.emit('theme', { theme: p.theme });
    }
    const hazardsOn = p.hazards;

    // дождь кончился: небо светлеет (на логику не влияет, это для картинки и звука)
    if (this.passed >= this.calmGate) {
      if (!this.cleared) {
        this.cleared = true;
        this.emit('clear');
      }
      this.clear = Math.min(1, this.clear + dt / 2.5);
    }

    this.dist += this.speed * dt;
    this.scroll += this.speed * dt;
    this.fill();

    // ветер
    let windA = 0;
    if (hazardsOn.includes('wind')) {
      const w = this.wind;
      w.timer -= dt;
      if (w.state === 'idle' && w.timer <= 0) {
        w.state = 'warn';
        w.timer = 0.9;
        w.dir = this.rand() < 0.5 ? -1 : 1;
        this.emit('windWarn', { dir: w.dir });
      } else if (w.state === 'warn' && w.timer <= 0) {
        w.state = 'blow';
        w.timer = 1.4;
        this.emit('wind', { dir: w.dir });
      } else if (w.state === 'blow' && w.timer <= 0) {
        w.state = 'idle';
        w.timer = 3.4 + this.rand() * 2.2;
      }
      if (w.state === 'blow') windA = w.dir * 520;
    } else if (this.wind.state !== 'idle') {
      this.wind.state = 'idle';
    }

    // робот-пылесос тянет вниз, пар подбрасывает вверх, течение и вертушка сносят вбок —
    // пока Мия в их полосе
    let zoneA = 0;
    let sideA = 0;
    {
      const mx = this.dist + this.miaX;
      for (const h of this.hazards) {
        if (h.type === 'roomba') {
          const k = 1 - Math.abs(h.x - mx) / ROOMBA_REACH;
          h.pull = k > 0 ? k : 0;
          if (k > 0) {
            zoneA += ROOMBA_PULL * k;
            if (!h.on) this.emit('suck', { x: h.x, y: h.y });
          }
          h.on = k > 0;
        } else if (h.type === 'steam') {
          const inside = Math.abs(h.x - mx) < STEAM_REACH;
          if (inside) {
            zoneA -= STEAM_PUSH;
            if (!h.on) this.emit('steam', { x: h.x, y: m.y });
          }
          h.on = inside;
        } else if (h.type === 'plane' && h.state === 'fly') {
          // струя от борта: тянет вниз, когда Мия оказывается под ним
          const k = 1 - Math.abs(h.x + PLANE_LEN * 0.5 - mx) / PLANE_REACH;
          if (k > 0) {
            zoneA += PLANE_NUDGE * k;
            if (!h.on) this.emit('blast', { x: h.x, y: h.y });
          }
          h.on = k > 0;
        } else if (h.type === 'jet') {
          const inside = Math.abs(h.x - mx) < h.r + 40;
          if (inside) {
            zoneA += 760;
            if (!h.on) this.emit('blast', { x: h.x, y: h.y, jet: true });
          }
          h.on = inside;
        } else if (h.type === 'rip') {
          const inside = Math.abs(h.x - mx) < h.r;
          if (inside) {
            // тянет вниз и выносит в море — то есть вперёд: дорога под Мией едет быстрее.
            // Назад течение не тянет: иначе оно не отпускало бы Мию и раунд не кончался.
            zoneA += RIP_PULL;
            sideA += RIP_SIDE;
            if (!h.on) this.emit('rip', { x: h.x, y: GROUND, dir: h.dir });
          }
          h.on = inside;
        } else if (h.type === 'swirl') {
          const dxs = h.x - mx;
          const dys = h.y - m.y;
          if (dxs * dxs + dys * dys < h.r * h.r) {
            // вертушка крутит по кругу: с одной стороны подбрасывает, с другой тянет вниз.
            // По горизонтали не сносит: иначе Мия не могла бы из неё вылететь.
            const push = (dxs / h.r) * h.dir;
            zoneA += push > 0 ? -340 * push : 300 * -push;
            if (!h.on) this.emit('swirl', { x: h.x, y: h.y, dir: h.dir });
          }
          h.on = dxs * dxs + dys * dys < h.r * h.r;
        }
      }
    }

    // полёт
    m.vy = clamp(m.vy + (GRAVITY + windA + zoneA) * dt, -700, MAX_FALL);
    m.y += m.vy * dt;
    // боковой снос течения и вертушки: Мия остаётся на месте, «уезжает» дорога
    if (sideA) this.dist = Math.max(0, this.dist + sideA * dt);
    const targetRot = clamp((m.vy / MAX_FALL) * 1.05, -0.42, 1.05);
    m.rot = lerp(m.rot, targetRot, 1 - Math.pow(0.0005, dt));

    // таймеры
    if (this.inv > 0) this.inv = Math.max(0, this.inv - dt);
    for (const k of ['magnet', 'catnip']) {
      if (this[k] > 0) {
        this[k] -= dt;
        if (this[k] <= 0) {
          this[k] = 0;
          this.emit('powerEnd', { kind: k });
        }
      }
    }

    const wx = this.dist + this.miaX; // позиция Мии в мире
    // Удар или щит могут включить неуязвимость в том же шаге.
    const ghost = () => this.inv > 0 || this.catnip > 0;

    // потолок и пол
    if (m.y < RADIUS) {
      m.y = RADIUS;
      if (m.vy < 0) m.vy = 0;
    }
    if (m.y > GROUND - RADIUS) {
      m.y = GROUND - RADIUS;
      if (!ghost()) this.hit('ground');
      if (this.status === 'playing') m.vy = -430;
    }

    // ворота
    for (const g of this.gates) {
      if (g.amp) g.gapY = g.baseY + Math.sin(g.phase + this.t * g.freq) * g.amp;
      if (!g.passed && g.x + g.w < wx - RADIUS) {
        g.passed = true;
        this.passed++;
        this.emit('gate', { n: this.passed });
        // Пролёт впритирку: только для красоты, на счёт и сложность не влияет.
        if (!g.bumped && g.minClear != null && g.minClear < NEAR_MISS && this.status === 'playing') {
          this.nearMisses++;
          this.emit('near', { x: g.x + g.w, y: g.nearY, up: g.nearUp });
        }
      }
      if (this.status !== 'playing') continue;
      if (wx + RADIUS < g.x || wx - RADIUS > g.x + g.w) continue;
      const top = g.gapY - g.gap / 2;
      const bot = g.gapY + g.gap / 2;
      if (wx > g.x && wx < g.x + g.w) {
        const up = m.y - RADIUS - top;
        const down = bot - (m.y + RADIUS);
        const clear = Math.min(up, down);
        if (g.minClear == null || clear < g.minClear) {
          g.minClear = clear;
          g.nearUp = up < down;
          g.nearY = up < down ? top : bot;
        }
      }
      if (circleRect(wx, m.y, RADIUS, g.x, -2000, g.w, top + 2000) || circleRect(wx, m.y, RADIUS, g.x, bot, g.w, GROUND - bot + 400)) {
        g.bumped = true;
        if (ghost()) {
          // не даём неуязвимости закончиться внутри препятствия
          if (this.inv > 0) this.inv = Math.max(this.inv, 0.15);
          if (this.catnip > 0 && this.catnip < 0.15) this.inv = Math.max(this.inv, 0.2);
        } else this.hit('gate');
      }
    }

    // капли из кранов
    for (const e of this.emitters) {
      const sx = e.x - this.dist;
      if (sx < -40 || sx > this.viewW + 60) continue;
      e.timer -= dt;
      if (e.timer <= 0) {
        e.timer += e.period;
        this.hazards.push({ type: 'drop', x: e.x, y: e.kind === 'cloud' ? e.y + 20 : 26, vx: 0, vy: 150, r: 9 });
      }
    }

    // огурцы
    if (hazardsOn.includes('cucumber')) {
      this.cucumberTimer -= dt;
      if (this.cucumberTimer <= 0) {
        this.cucumberTimer = 3.4 + this.rand() * 2.4;
        const y = clamp(m.y + (this.rand() * 2 - 1) * 70, 70, GROUND - 70);
        this.warnings.push({ y, timer: 0.95 });
        this.emit('warn', { y });
      }
    }
    // летучие мыши: как огурцы, но летят широкой волной вокруг отмеченной высоты
    if (hazardsOn.includes('bat')) {
      this.batTimer -= dt;
      if (this.batTimer <= 0) {
        this.batTimer = 3.3 + this.rand() * 2.3;
        const y = clamp(m.y + (this.rand() * 2 - 1) * 60, 110, GROUND - 110);
        this.warnings.push({ y, timer: 0.95, kind: 'bat' });
        this.emit('warn', { y, kind: 'bat' });
      }
    }
    for (const w of this.warnings) {
      w.timer -= dt;
      if (w.timer <= 0) {
        const x = this.dist + this.viewW + 40;
        if (w.kind === 'bat') this.hazards.push({ type: 'bat', x, y: w.y, y0: w.y, vx: -100, r: 14, amp: BAT_WAVE, phase: this.rand() * 6.28 });
        else this.hazards.push({ type: 'cucumber', x, y: w.y, y0: w.y, vx: -115, r: 15, phase: this.rand() * 6.28 });
        w.done = true;
      }
    }
    if (this.warnings.length) this.warnings = this.warnings.filter((w) => !w.done);

    // опасности
    for (const h of this.hazards) {
      if (h.type === 'drop') {
        h.vy = Math.min(h.vy + 500 * dt, 330);
        h.y += h.vy * dt;
        if (h.y > GROUND - 6) {
          h.dead = true;
          this.emit('splash', { x: h.x, y: GROUND });
        }
      } else if (h.type === 'balloon' || h.type === 'yarn') {
        h.y = h.y0 + Math.sin(h.phase + this.t * 1.6) * 10;
      } else if (h.type === 'cucumber') {
        h.x += h.vx * dt;
        h.y = h.y0 + Math.sin(h.phase + this.t * 5) * 8;
      } else if (h.type === 'bat') {
        h.x += h.vx * dt;
        h.y = h.y0 + Math.sin(h.phase + this.t * 3.2) * h.amp;
      } else if (h.type === 'dust' || h.type === 'bun' || h.type === 'soldier' || h.type === 'scooter' || h.type === 'umbrella') {
        // положение зависит только от того, сколько Мии осталось до места встречи — ширина экрана ни при чём
        h.x = h.mx + h.k * (h.mx - wx);
        if (h.type === 'dust') h.y = h.y0 + Math.sin(h.phase + this.t * 2.1) * 14;
        else if (h.type === 'bun') h.y = h.y0 + Math.sin(h.phase + this.t * 4.2) * 12;
        else if (h.type === 'scooter') h.y = h.y0 + Math.sin(h.phase + this.t * 3.4) * 9;
      } else if (h.type === 'roomba') {
        h.x = h.mx + Math.sin(h.phase + this.t * 0.9) * 36;
      } else if (h.type === 'bubble' || h.type === 'ember' || h.type === 'bird') {
        if (h.state === 'idle') {
          if (h.type === 'bubble') h.y = h.y0 + Math.sin(h.phase + this.t * 2.2) * 4;
          if (h.x > wx && h.x - wx <= this.speed * RISE_LEAD) {
            h.state = 'rise';
            h.vy = -(h.y - h.aimY) / RISE_LEAD;
            if (h.type === 'bird') this.emit('coo', { x: h.x, y: h.y });
          }
        } else {
          h.y += h.vy * dt;
          if (h.y < -40) h.dead = true;
        }
      } else if (h.type === 'lightning') {
        if (h.state === 'idle') {
          if (h.x > wx && h.x - wx <= this.speed * BOLT_WARN + BOLT_HALF) {
            h.state = 'warn';
            h.timer = BOLT_WARN;
            this.emit('warn', { x: h.x, y: h.y, kind: 'lightning' });
          }
        } else if (h.state === 'warn') {
          h.timer -= dt;
          if (h.timer <= 0) {
            h.state = 'strike';
            h.timer = BOLT_LIFE;
            this.emit('lightning', { x: h.x, y: h.y });
          }
        } else {
          h.timer -= dt;
          if (h.timer <= 0) h.dead = true;
        }
      } else if (h.type === 'plane') {
        // посадочные огни загораются, когда Мия подлетает; потом борт идёт сверху вниз
        if (h.state === 'idle') {
          if (h.x > wx && h.x - wx <= this.speed * PLANE_WARN + PLANE_LEN) {
            h.state = 'warn';
            h.timer = PLANE_WARN;
            this.emit('planeWarn', { x: h.x, y: h.aimY });
          }
        } else if (h.state === 'warn') {
          h.timer -= dt;
          if (h.timer <= 0) {
            // к моменту встречи Мия окажется здесь; борт идёт к этой точке сверху
            h.x0 = wx + Math.max(PLANE_MIN_X, this.speed * PLANE_MEET);
            h.state = 'fly';
            h.timer = PLANE_LEAD;
            h.y = -PLANE_LEN; // входит сверху экрана
            this.emit('plane', { x: h.x, y: 0 });
          }
        } else {
          h.timer -= dt;
          // высота: от верхнего края до цели; по горизонтали борт скользит назад, к точке встречи
          const f = 1 - Math.max(0, h.timer) / PLANE_LEAD;
          h.y = -PLANE_LEN + (h.aimY + PLANE_LEN) * f;
          h.x = h.x0 - this.speed * PLANE_MEET * f;
          if (h.timer <= 0) h.dead = true;
        }
      } else if (h.type === 'drone') {
        h.x = h.mx + Math.sin(h.phase + this.t * 0.9) * 30;
        h.y = h.y0 + Math.sin(h.phase + this.t * 1.4) * DRONE_AMP;
      } else if (h.type === 'jetski') {
        // едет по воде навстречу: встречаемся в середине пролёта, и он проносится мимо
        h.x = h.mx + h.k * (h.mx - wx);
      } else if (h.type === 'monkey') {
        if (h.state === 'sit') {
          const air = (2 * h.jump) / MONKEY_GRAVITY;
          const lead = Math.min(this.speed * (MONKEY_WARN + h.at * air), this.viewW - this.miaX - 24);
          const sx = h.x - this.dist;
          if (!h.done && sx - this.miaX <= lead && sx > this.miaX) {
            h.done = true;
            h.state = 'warn';
            h.timer = MONKEY_WARN;
            this.emit('monkey', { x: h.x, y: h.y });
          }
        } else if (h.state === 'warn') {
          h.timer -= dt;
          if (h.timer <= 0) {
            h.state = 'jump';
            h.vy = -h.jump;
          }
        } else {
          h.vy += MONKEY_GRAVITY * dt;
          h.y += h.vy * dt;
          if (h.y > GROUND - 60) {
            h.y = GROUND - 60;
            h.vy = 0;
            h.state = 'sit';
          }
        }
      } else if (h.type === 'jelly') {
        // покачивается на воде, а когда Мия подлетает — всплывает к её высоте
        if (h.state === 'idle') {
          h.y = h.y0 + Math.sin(h.phase + this.t * 1.8) * 5;
          if (h.x > wx && h.x - wx <= this.speed * RISE_LEAD) {
            h.state = 'rise';
            h.vy = -(h.y - h.aimY) / RISE_LEAD;
            this.emit('jelly', { x: h.x, y: h.y });
          }
        } else {
          h.y += h.vy * dt;
          if (h.y < -40) h.dead = true;
        }
      } else if (h.type === 'crab') {
        if (h.state === 'sit') {
          const sx = h.x - this.dist;
          if (!h.done && sx - this.miaX <= this.speed * CRAB_WARN && sx > this.miaX) {
            h.done = true;
            h.state = 'warn';
            h.timer = CRAB_WARN;
            this.emit('crab', { x: h.x, y: h.y });
          }
        } else if (h.state === 'warn') {
          h.timer -= dt;
          if (h.timer <= 0) {
            h.state = 'jump';
            h.vy = -h.jump;
          }
        } else {
          h.vy += CRAB_GRAVITY * dt;
          h.y += h.vy * dt;
          if (h.y > GROUND - 6) {
            h.y = GROUND - 6;
            h.vy = 0;
            h.state = 'sit';
          }
        }
      } else if (h.type === 'firecracker') {
        // летит навстречу по дуге, как брошенная с обочины
        h.x = h.mx + h.k * (h.mx - wx) * 0.6;
        const left = Math.max(0, h.x - wx) / Math.max(1, this.speed);
        h.y = h.y0 + Math.sin((1 - left) * Math.PI * 0.9 + h.phase) * 34;
        if (h.x < wx) h.dead = true;
      } else if (h.type === 'lantern') {
        h.y -= 26 * dt;
        h.x += Math.sin(h.phase + this.t * 1.2) * 12 * dt;
        if (h.y < -40) h.dead = true;
      } else if (h.type === 'firework') {
        if (h.state === 'idle') {
          if (h.x > wx && h.x - wx <= this.speed * FIREWORK_WARN + BOLT_HALF) {
            h.state = 'warn';
            h.timer = FIREWORK_WARN;
            this.emit('fireworkWarn', { x: h.x, y: h.y });
          }
        } else if (h.state === 'warn') {
          h.timer -= dt;
          if (h.timer <= 0) {
            h.state = 'strike';
            h.timer = FIREWORK_LIFE;
            this.emit('firework', { x: h.x, y: h.y });
          }
        } else {
          h.timer -= dt;
          if (h.timer <= 0) h.dead = true;
        }
      } else if (h.type === 'frog') {
        const sx = h.x - this.dist;
        if (h.state === 'sit') {
          // Прыгает один раз — так, чтобы оказаться в воздухе, когда Мия будет над ним.
          // Круги по воде начинаются, только когда лягушонок уже виден: предупреждение нельзя пропустить.
          const air = (2 * h.jump) / FROG_GRAVITY;
          const lead = Math.min(this.speed * (FROG_WARN + h.at * air), this.viewW - this.miaX - 24);
          if (!h.done && sx - this.miaX <= lead && sx > this.miaX) {
            h.done = true;
            h.state = 'warn';
            h.timer = FROG_WARN;
            this.emit('croak', { x: h.x, y: GROUND });
          }
        } else if (h.state === 'warn') {
          h.timer -= dt;
          if (h.timer <= 0) {
            h.state = 'jump';
            h.vy = -h.jump;
          }
        } else {
          h.vy += FROG_GRAVITY * dt;
          h.y += h.vy * dt;
          if (h.y >= FROG_Y) {
            h.y = FROG_Y;
            h.vy = 0;
            h.state = 'sit';
            this.emit('splash', { x: h.x, y: GROUND, kind: 'frog' });
          }
        }
      }
      if (h.dead || this.status !== 'playing') continue;
      if (h.type === 'steam' || h.type === 'rip' || h.type === 'swirl' || h.type === 'jet') continue; // эти не ранят, а сбивают с пути
      if (h.type === 'plane' && h.state !== 'fly') continue;
      if (h.type === 'firework') {
        // залп сверху: задевает всё, что выше точки
        if (h.state === 'strike' && !ghost() && Math.abs(h.x - wx) < h.r + RADIUS - 2 && m.y - RADIUS + 6 < h.y) this.hit('firework');
        continue;
      }
      if (h.type === 'lightning') {
        // разряд — отрезок от верха экрана до точки: задевает всё, что выше неё
        if (h.state === 'strike' && !ghost() && Math.abs(h.x - wx) < h.r + RADIUS - 3 && m.y - RADIUS + 6 < h.y) this.hit('lightning');
        continue;
      }
      const dx = h.x - wx;
      const dy = h.y - m.y;
      const rr = h.r + RADIUS - 3;
      if (dx * dx + dy * dy < rr * rr) {
        if (h.type === 'balloon' || h.type === 'yarn' || h.type === 'lantern') {
          h.dead = true;
          this.hearts += 2;
          this.emit('pop', { x: h.x, y: h.y, hue: h.hue, kind: h.type });
        } else if (!ghost()) {
          h.dead = true;
          this.hit(h.type);
        } else if (this.catnip > 0) {
          h.dead = true;
          this.emit('pop', { x: h.x, y: h.y, hue: 9 });
        }
      }
    }

    // предметы
    const pull = this.magnet > 0 || this.catnip > 0;
    for (const it of this.items) {
      if (it.taken) continue;
      if (it.type === 'heart' && !it.missed && it.x < wx - 70) {
        // сердечко осталось позади — серия прерывается
        it.missed = true;
        this.breakStreak();
      }
      if (it.gate && !it.pulled) it.y = it.gate.gapY;
      let dx = wx - it.x;
      let dy = m.y - it.y;
      let d2 = dx * dx + dy * dy;
      if (pull && it.type !== 'shield' && it.type !== 'magnet' && it.type !== 'catnip' && d2 < 190 * 190 && it.x - this.dist < this.viewW) {
        const d = Math.sqrt(d2) || 1;
        const v = 560 * dt;
        it.pulled = true;
        it.x += (dx / d) * Math.min(v, d) + this.speed * dt * 0.9;
        it.y += (dy / d) * Math.min(v, d);
        dx = wx - it.x;
        dy = m.y - it.y;
        d2 = dx * dx + dy * dy;
      }
      const rr = RADIUS + 20;
      if (this.status === 'playing' && d2 < rr * rr) {
        it.taken = true;
        this.collect(it);
      }
    }

    // чистка ушедшего за экран
    const cut = this.dist - 160;
    if (this.gates.length && this.gates[0].x < cut) this.gates = this.gates.filter((g) => g.x >= cut);
    if (this.items.length > 40 || (this.items[0] && this.items[0].x < cut)) this.items = this.items.filter((i) => !i.taken && i.x >= cut);
    this.hazards = this.hazards.filter((h) => !h.dead && h.x >= cut);
    this.emitters = this.emitters.filter((e) => e.x >= cut);

    // финиш
    if (this.status === 'playing' && this.finishX != null && wx >= this.finishX) {
      this.status = 'won';
      this.emit('win');
    }
  }

  collect(it) {
    switch (it.type) {
      case 'heart':
        this.hearts++;
        this.pathHearts++;
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        this.emit('heart', { x: it.x, y: it.y, streak: this.streak });
        // каждые десять подряд — маленькая премия; на звёзды она не влияет
        if (this.streak % STREAK_STEP === 0) {
          this.hearts += STREAK_BONUS;
          this.emit('streak', { n: this.streak, bonus: STREAK_BONUS });
        }
        break;
      case 'fish':
        this.hearts += 5;
        this.emit('fish', { x: it.x, y: it.y });
        break;
      case 'coconut':
        this.hearts += 3;
        this.emit('coconut', { x: it.x, y: it.y });
        break;
      case 'mangoSticky':
        this.hearts += 4;
        this.emit('mangoSticky', { x: it.x, y: it.y });
        break;
      case 'mango':
        this.hearts += 2;
        this.magnet = POWERUPS.magnet.time;
        this.emit('mango', { x: it.x, y: it.y });
        break;
      case 'shell':
        this.shield = true;
        this.emit('shell', { x: it.x, y: it.y });
        break;
      case 'shield':
        this.shield = true;
        this.emit('power', { kind: 'shield', x: it.x, y: it.y });
        break;
      case 'magnet':
      case 'catnip':
        this[it.type] = POWERUPS[it.type].time;
        this.emit('power', { kind: it.type, x: it.x, y: it.y });
        break;
    }
  }

  breakStreak() {
    if (this.streak >= 5) this.emit('streakEnd', { n: this.streak });
    this.streak = 0;
  }

  hit(cause) {
    if (this.status !== 'playing') return;
    const m = this.mia;
    this.breakStreak();
    if (this.shield) {
      this.shield = false;
      this.inv = 1.3;
      m.vy = -300;
      this.emit('shieldBreak', { cause });
      return;
    }
    this.lives--;
    this.lostLives++;
    if (this.lives > 0) {
      this.inv = 2;
      m.vy = -340;
      this.emit('hit', { cause, lives: this.lives });
    } else {
      this.status = 'dying';
      this.deadT = 0;
      m.vy = -360;
      this.emit('hit', { cause, lives: 0 });
      this.emit('dying');
    }
  }

  /** Звёзды за раунд — по одной за каждую цель: долетела, собрала 70% сердечек, не потеряла ни одной жизни.
      Сколько галочек на экране победы, столько и звёзд. */
  stars() {
    if (this.status !== 'won') return 0;
    const ratio = this.heartsTotal ? this.pathHearts / this.heartsTotal : 1;
    return 1 + (ratio >= 0.7 ? 1 : 0) + (this.lostLives === 0 ? 1 : 0);
  }
}

function circleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = clamp(cx, rx, rx + rw);
  const ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

export { H, GROUND, RADIUS };
