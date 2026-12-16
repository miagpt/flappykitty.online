/* Flappy Kitty · звук. Всё синтезируется через Web Audio —
   ни одного аудиофайла, поэтому игра грузится мгновенно. */

const ROOTS = {
  living: 0, kitchen: 2, party: 5, night: -3, winter: 7, rain: -5, rainbow: -5, pond: 4, plush: 9, gothic: -1, love: 0, letter: -2,
  email: 3, // музыка второго письма
  attic: -7, vacuum: 1, yarn: 6, bath: 8, street: -4, bakery: 3, toybox: 5, fireplace: -2, storm: -9, dawn: 2,
  // ---- третий уровень: Пхукет ----
  airport: 5, typhoon: -4, runway: 7, patong: 2, longtail: 9, karon: 0, oldtown: -2,
  nightmarket: -1, bigbuddha: 7, promthep: 4,
  letter3: 1, // музыка третьего письма
  letter4: 6, // новогоднее письмо
  'newyear-bags': 0, 'newyear-treebox': 2, 'newyear-ornaments': 5, 'newyear-snow': 7,
  'newyear-lights': -3, 'newyear-gifts': 3, 'newyear-plush': 9, 'newyear-candy': 5,
  'newyear-branch': -2, 'newyear-finale': 6,
};
// Характер музыки по мирам. Чего нет в таблице — играет как «шкатулка» по умолчанию (100 ударов, мажор).
//   bpm — темп; minor — минорный круг аккордов; high — на сколько полутонов поднят перебор;
//   arp — рисунок перебора (номера нот аккорда); wave — тембр перебора; len — длина ноты перебора.
// «rainbow» — тот же мир «Под дождём», но после дождя: main.js включает его по событию «clear».
const STYLE = {
  party: { bpm: 112 },
  night: { minor: true },
  winter: { high: 12 },
  love: { bpm: 92 },
  rain: { bpm: 88, minor: true, arp: [0, 2, 1, 2, 0, 2, 1, 2], len: 0.3 },
  rainbow: { bpm: 96, high: 12, len: 0.6 },
  pond: { bpm: 106, arp: [0, 2, 0, 1, 2, 1, 0, 2], len: 0.22, wave: 'triangle' },
  plush: { bpm: 84, high: 12, arp: [0, 1, 2, 1, 2, 1, 0, 1], len: 0.9 },
  gothic: { bpm: 108, minor: true, arp: [0, 1, 2, 0, 2, 1, 2, 1], len: 0.28, wave: 'square' },
  // ---- второй уровень ----
  attic: { bpm: 88, minor: true, arp: [0, 1, 2, 1, 0, 1, 2, 1], len: 0.5, wave: 'triangle' }, // медленно, как пыль в луче света
  vacuum: { bpm: 116, arp: [0, 2, 0, 2, 1, 2, 0, 2], len: 0.24, wave: 'square' }, // ритмично, как моторчик
  yarn: { bpm: 100, high: 12, arp: [0, 2, 1, 2, 0, 2, 1, 2], len: 0.34 }, // игриво
  bath: { bpm: 94, arp: [0, 1, 2, 1, 2, 1, 0, 1], len: 0.42, wave: 'triangle' }, // капли
  street: { bpm: 104, arp: [0, 2, 1, 2, 0, 2, 1, 2], len: 0.4 }, // прогулка
  bakery: { bpm: 92, high: 12, arp: [0, 1, 2, 1, 0, 1, 2, 1], len: 0.7 }, // тепло и мягко
  toybox: { bpm: 122, arp: [0, 2, 1, 2, 0, 1, 2, 1], len: 0.2 }, // марш солдатиков
  fireplace: { bpm: 80, arp: [0, 1, 2, 1, 0, 2, 1, 2], len: 0.8, wave: 'triangle' }, // у огня
  storm: { bpm: 112, minor: true, arp: [0, 1, 2, 0, 2, 1, 2, 1], len: 0.26, wave: 'square' }, // тревожно
  dawn: { bpm: 76, high: 12, arp: [0, 2, 1, 2, 0, 2, 1, 2], len: 0.9 }, // рассвет, медленно и светло
  email: { bpm: 70, high: 12, arp: [0, 1, 2, 1, 0, 1, 2, 1], len: 1.1, wave: 'triangle' }, // второе письмо
  // ---- третий уровень ----
  airport: { bpm: 100, high: 12, arp: [0, 2, 1, 2, 0, 2, 1, 2], len: 0.42 }, // сборы и надежда
  typhoon: { bpm: 118, minor: true, arp: [0, 2, 1, 0, 2, 1, 2, 1], len: 0.24, wave: 'square' }, // тревожно
  runway: { bpm: 108, high: 12, arp: [0, 1, 2, 0, 2, 1, 0, 2], len: 0.3 }, // моторы и полёт
  patong: { bpm: 114, arp: [0, 2, 1, 2, 0, 1, 2, 0], len: 0.3, wave: 'triangle' }, // шумный пляж
  longtail: { bpm: 96, high: 12, arp: [0, 2, 1, 0, 2, 1, 2, 1], len: 0.46 }, // лодка и лагуна
  karon: { bpm: 104, minor: true, arp: [0, 1, 2, 1, 0, 2, 1, 2], len: 0.36, wave: 'triangle' }, // море сильнее
  oldtown: { bpm: 112, high: 12, arp: [0, 2, 1, 2, 0, 1, 2, 1], len: 0.26, wave: 'square' }, // фестиваль
  nightmarket: { bpm: 120, arp: [0, 2, 1, 2, 0, 1, 2, 1], len: 0.26, wave: 'square' }, // гомон и огни
  bigbuddha: { bpm: 84, high: 12, arp: [0, 1, 2, 1, 0, 2, 1, 2], len: 0.8, wave: 'triangle' }, // ветер и простор
  promthep: { bpm: 72, high: 12, arp: [0, 2, 1, 2, 0, 2, 1, 2], len: 1, wave: 'sine' }, // рассвет
  letter3: { bpm: 68, high: 12, arp: [0, 1, 2, 1, 0, 2, 1, 2], len: 1.2, wave: 'sine' }, // третье письмо
  letter4: { bpm: 74, high: 12, arp: [0, 2, 1, 2, 0, 1, 2, 1], len: 0.95, wave: 'sine' }, // новогоднее письмо
  // ---- четвёртый уровень: Новогодняя Ёлка ----
  'newyear-bags': { bpm: 108, high: 12, arp: [0, 2, 1, 2, 0, 1, 2, 1], len: 0.36 }, // сборы и шуршащие пакеты
  'newyear-treebox': { bpm: 98, arp: [0, 1, 2, 1, 0, 2, 1, 2], len: 0.44, wave: 'triangle' }, // уютная распаковка
  'newyear-ornaments': { bpm: 104, high: 12, arp: [0, 2, 1, 0, 2, 1, 2, 1], len: 0.48 }, // стеклянные шары
  'newyear-snow': { bpm: 86, high: 12, arp: [0, 1, 2, 1, 2, 1, 0, 1], len: 0.78 }, // тихий снегопад
  'newyear-lights': { bpm: 94, minor: true, high: 12, arp: [0, 2, 1, 2, 0, 2, 1, 2], len: 0.54 }, // вечерние огоньки
  'newyear-gifts': { bpm: 112, arp: [0, 2, 0, 1, 2, 1, 0, 2], len: 0.32, wave: 'triangle' }, // поиск подарков
  'newyear-plush': { bpm: 80, high: 12, arp: [0, 1, 2, 1, 0, 1, 2, 1], len: 0.9 }, // тёплый плюшевый привал
  'newyear-candy': { bpm: 118, high: 12, arp: [0, 2, 1, 2, 0, 1, 2, 1], len: 0.28, wave: 'triangle' }, // бодрая красная смена
  'newyear-branch': { bpm: 90, arp: [0, 1, 2, 1, 0, 2, 1, 2], len: 0.62, wave: 'triangle' }, // последняя веточка
  'newyear-finale': { bpm: 84, high: 12, arp: [0, 2, 1, 2, 0, 1, 2, 1], len: 0.85 }, // праздничный финал у ёлки
};
// Все четыре письма играют в нежной «писемной» аранжировке (без ударных и слабых долей),
// сохраняя свою тональность, темп, тембр и рисунок из ROOTS/STYLE.
const LETTER_THEMES = new Set(['letter', 'email', 'letter3', 'letter4']);
const MUS_GAIN = 0.52;
// Эффекты, которым нельзя глушить быстрые повторы (серии, звёзды, клики, ласка).
const NO_THROTTLE = new Set(['heart', 'star', 'click', 'meow', 'purr']);
// аккорды в полутонах от тоники: I – V – vi – IV (а ночью vi – IV – I – V)
const PROG = {
  major: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],
  minor: [[-3, 0, 4], [-7, -3, 0], [0, 4, 7], [-5, -1, 2]],
};
const HEART_SCALE = {
  major: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21],
  minor: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22],
};
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const rootOf = (theme) => (Object.hasOwn(ROOTS, theme) ? ROOTS[theme] : 0);
const styleOf = (theme) => (Object.hasOwn(STYLE, theme) ? STYLE[theme] : {});
// Опорная нота (A4..G#5, MIDI 69..80) для перезвонов сердечек и серий.
// У минорных тем PROG.minor строится в параллельном миноре (тоника root - 3), поэтому сдвигаем базу на -3.
function scaleBase(theme) {
  const minor = !!styleOf(theme).minor;
  const off = rootOf(theme) - (minor ? 3 : 0);
  return 72 + (off - 12 * Math.floor((off + 3) / 12));
}

/** Короткий тёплый импульсный отклик для стерео-реверберации (генерируется один раз, без файлов). */
function makeReverbBuffer(ctx, sec = 1.25) {
  const rate = ctx.sampleRate || 44100;
  const len = Math.max(16, Math.floor(rate * sec));
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < d.length; i++) {
      const env = Math.pow(1 - i / d.length, 2.7);
      // лёгкое сглаживание убирает «жестяной» призвук в хвосте
      smooth = smooth * 0.55 + (Math.random() * 2 - 1) * 0.45;
      d[i] = smooth * env;
    }
  }
  return buf;
}

// Имена тем, которых нет в ROOTS: сюда попадает опечатка вроде 'letter2', и её видно в проверках.
export const unknownThemes = new Set();

export class Sound {
  constructor() {
    this.ctx = null;
    this.sound = true;
    this.music = true;
    this.theme = 'living';
    this.musicOn = false;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.combo = 0;
    this.comboT = 0;
    this.sleeping = false;
    this.noiseBuf = null;
    this.reverbSend = null;
    this.lastPlayed = new Map();
    // «живая» музыка: слои добавляются по ходу раунда (см. setMood)
    this.intensity = 0;
    this.danger = false;
    this.boost = false;
  }

  /** Вызывать из обработчика нажатия: браузеры разрешают звук только после жеста.
      Звук — украшение: что бы ни случилось со звуковой системой, игра должна остаться играбельной,
      поэтому ни одна ошибка отсюда наружу не выходит. */
  unlock() {
    if (this.broken) return;
    try {
      this.open();
    } catch (e) {
      // без звука, но играть можно; повторно не пробуем, чтобы не плодить звуковые устройства
      this.broken = true;
      this.ctx = null;
    }
  }

  open() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      // iPhone: без этого беззвучный режим (рычажок сбоку) глушит игру целиком. Работает с iOS 17.
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch (e) {
        /* не страшно */
      }
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      // мягкий ограничитель: когда звуков много сразу, они не хрипят
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -10;
      this.limiter.knee.value = 12;
      this.limiter.ratio.value = 6;
      this.limiter.attack.value = 0.004;
      this.limiter.release.value = 0.18;
      this.master.connect(this.limiter).connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      // мягкий срез сверху сглаживает резкие гармоники на небольших динамиках телефона
      this.sfxFilter = this.ctx.createBiquadFilter();
      this.sfxFilter.type = 'lowpass';
      this.sfxFilter.frequency.value = 7200;
      this.sfxFilter.Q.value = 0.35;
      this.sfx.connect(this.sfxFilter).connect(this.master);
      // музыка идёт через фильтр: в начале раунда она «приглушена», к финишу раскрывается
      this.mus = this.ctx.createGain();
      this.mus.gain.value = MUS_GAIN;
      this.musFilter = this.ctx.createBiquadFilter();
      this.musFilter.type = 'lowpass';
      this.musFilter.frequency.value = 2400;
      this.musFilter.Q.value = 0.4;
      this.mus.connect(this.musFilter).connect(this.master);
      // общий мягкий стерео-реверб: придаёт «шкатулке», письмам и звонким эффектам уютный объём
      try {
        if (typeof this.ctx.createConvolver === 'function') {
          this.reverbSend = this.ctx.createGain();
          this.reverbSend.gain.value = 0.22;
          const conv = this.ctx.createConvolver();
          conv.buffer = makeReverbBuffer(this.ctx);
          const tone = this.ctx.createBiquadFilter();
          tone.type = 'lowpass';
          tone.frequency.value = 3600;
          tone.Q.value = 0.3;
          this.reverbSend.connect(conv).connect(tone).connect(this.master);
          this.musFilter.connect(this.reverbSend);
        }
      } catch (e) {
        this.reverbSend = null;
      }
      // Safari считает звук «включённым жестом» только после первого проигранного буфера
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.ctx.createBuffer(1, 1, 22050);
        src.connect(this.ctx.destination);
        src.start(0);
      } catch (e) {
        /* не страшно */
      }
      // после звонка, будильника или блокировки экрана iOS ставит звук в 'interrupted' — будим сами
      const ctx = this.ctx;
      ctx.onstatechange = () => {
        if (ctx.state === 'interrupted' && !document.hidden) ctx.resume().catch(() => {});
      };
    }
    this.sleeping = false;
    // 'suspended' — обычная пауза, 'interrupted' — iOS после звонка или блокировки экрана
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  /** Вкладку свернули — отпускаем звуковое устройство, чтобы не тратить батарею. */
  sleep() {
    this.sleeping = true;
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }
  /** Вкладку вернули. Если браузер не разрешит — звук вернётся с первым касанием (unlock). */
  wake() {
    this.sleeping = false;
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  setSound(on) {
    this.sound = on;
  }
  setMusic(on) {
    this.music = on;
    if (!on) this.stopMusic();
  }

  getNoiseBuffer() {
    if (this.noiseBuf) return this.noiseBuf;
    const rate = this.ctx.sampleRate || 44100;
    const buf = this.ctx.createBuffer(1, Math.max(16, rate * 2), rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    return buf;
  }

  sendReverb(node, wet, nodes) {
    if (!wet || !this.reverbSend) return;
    const s = this.ctx.createGain();
    s.gain.value = wet;
    node.connect(s).connect(this.reverbSend);
    nodes.push(s);
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, to = null, delay = 0, out = this.sfx, attack = 0.005, cutoff = null, wet = 0 } = {}) {
    if (!this.ctx || !out || !Number.isFinite(freq) || freq <= 0 || !Number.isFinite(dur) || dur <= 0.005) return;
    const safeDelay = Number.isFinite(delay) && delay > 0 ? delay : 0;
    const t = this.ctx.currentTime + safeDelay;
    const safeVol = Number.isFinite(vol) && vol > 0.0001 ? vol : 0.0001;
    const safeAttack = Number.isFinite(attack) ? attack : 0.005;
    const atk = Math.min(Math.max(0.002, safeAttack), dur * 0.45);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const nodes = [o, g];
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to && Number.isFinite(to) && to > 0) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(safeVol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.012);
    // у square/sawtooth срезаем самые резкие верхние гармоники, чтобы звук оставался тёплым
    const fc = cutoff ?? (type === 'square' ? 2400 : type === 'sawtooth' ? 2200 : null);
    let head = o;
    if (Number.isFinite(fc) && fc > 0) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(fc, t);
      f.Q.value = 0.5;
      head.connect(f);
      head = f;
      nodes.push(f);
    }
    head.connect(g).connect(out);
    if (out !== this.musicRun && Number.isFinite(wet) && wet > 0) this.sendReverb(g, wet, nodes);
    o.onended = () => {
      for (const n of nodes) { try { n.disconnect(); } catch (e) { /* уже отсоединён */ } }
    };
    o.start(t);
    o.stop(t + dur + 0.025);
  }

  noise(dur, { vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', delay = 0, out = this.sfx, to = null, attack = 0.008, wet = 0 } = {}) {
    if (!this.ctx || !out || !Number.isFinite(dur) || dur <= 0.005) return;
    const safeDelay = Number.isFinite(delay) && delay > 0 ? delay : 0;
    const t = this.ctx.currentTime + safeDelay;
    const safeVol = Number.isFinite(vol) && vol > 0.0001 ? vol : 0.0001;
    const safeAttack = Number.isFinite(attack) ? attack : 0.008;
    const atk = Math.min(Math.max(0.003, safeAttack), dur * 0.4);
    const buf = this.getNoiseBuffer();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(Number.isFinite(freq) ? Math.max(40, freq) : 1200, t);
    if (to && Number.isFinite(to) && to > 40) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = Number.isFinite(q) && q > 0 ? q : 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(safeVol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.012);
    const nodes = [src, f, g];
    src.connect(f).connect(g).connect(out);
    if (out !== this.musicRun && Number.isFinite(wet) && wet > 0) this.sendReverb(g, wet, nodes);
    src.onended = () => {
      for (const n of nodes) { try { n.disconnect(); } catch (e) { /* уже отсоединён */ } }
    };
    const bufDur = Number.isFinite(buf.duration) ? buf.duration : 0;
    if (bufDur > 0.05) src.start(t, Math.random() * (bufDur - 0.01));
    else src.start(t);
    src.stop(t + dur + 0.025);
  }

  meow(delay = 0, pitch = 1, vol = 0.22) {
    if (!this.ctx || !this.sfx) return;
    const safeDelay = Number.isFinite(delay) && delay > 0 ? delay : 0;
    const safePitch = Number.isFinite(pitch) && pitch > 0 ? pitch : 1;
    const safeVol = Number.isFinite(vol) && vol > 0.0001 ? vol : 0.0001;
    const t = this.ctx.currentTime + safeDelay;
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const f1 = this.ctx.createBiquadFilter();
    const f2 = this.ctx.createBiquadFilter();
    const g2 = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o1.type = 'sawtooth';
    o1.frequency.setValueAtTime(510 * safePitch, t);
    o1.frequency.linearRampToValueAtTime(860 * safePitch, t + 0.12);
    o1.frequency.linearRampToValueAtTime(610 * safePitch, t + 0.4);
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(1020 * safePitch, t);
    o2.frequency.linearRampToValueAtTime(1720 * safePitch, t + 0.12);
    o2.frequency.linearRampToValueAtTime(1220 * safePitch, t + 0.4);
    f1.type = 'bandpass';
    f1.Q.value = 3.2;
    f1.frequency.setValueAtTime(920, t);
    f1.frequency.linearRampToValueAtTime(2100, t + 0.13);
    f1.frequency.linearRampToValueAtTime(1120, t + 0.4);
    f2.type = 'bandpass';
    f2.Q.value = 4.2;
    f2.frequency.setValueAtTime(1850, t);
    f2.frequency.linearRampToValueAtTime(3000, t + 0.14);
    f2.frequency.linearRampToValueAtTime(1900, t + 0.4);
    g2.gain.value = 0.28;
    lp.type = 'lowpass';
    lp.frequency.value = 3400;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(safeVol, t + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.43);
    g.gain.linearRampToValueAtTime(0, t + 0.45);
    const nodes = [o1, o2, f1, f2, g2, lp, g];
    o1.connect(f1).connect(lp);
    o2.connect(f2).connect(g2).connect(lp);
    lp.connect(g).connect(this.sfx);
    this.sendReverb(g, 0.12, nodes);
    o1.onended = () => {
      for (const n of nodes) { try { n.disconnect(); } catch (e) { /* уже отсоединён */ } }
    };
    o1.start(t);
    o2.start(t);
    o1.stop(t + 0.48);
    o2.stop(t + 0.48);
  }

  play(name, opt = {}) {
    try {
      this.emitSound(name, opt);
    } catch (e) {
      /* звук не должен ломать игру */
    }
  }

  emitSound(name, opt) {
    if (!this.sound || !this.ctx || !this.sfx || this.sleeping) return;
    opt = opt || {};
    const now = this.ctx.currentTime;
    // два одинаковых звука в одном кадре не складываются в щелчок
    if (!NO_THROTTLE.has(name)) {
      const prev = this.lastPlayed.get(name);
      if (prev !== undefined && now - prev >= 0 && now - prev < 0.028) return;
      this.lastPlayed.set(name, now);
    }
    switch (name) {
      case 'flap': {
        const j = 0.97 + Math.random() * 0.06;
        this.tone(410 * j, 0.095, { type: 'triangle', vol: 0.085, to: 690 * j, attack: 0.006 });
        this.noise(0.08, { vol: 0.045, freq: 2100 * j, to: 2900 * j, q: 1.1, attack: 0.012 });
        break;
      }
      case 'heart': {
        // собираешь подряд — нота поднимается по пентатонике текущего мира, не фальшивя поверх музыки
        if (Number.isInteger(opt.streak) && opt.streak > 0) this.combo = (opt.streak - 1) % 10;
        else {
          if (now - this.comboT > 1.2) this.combo = 0;
          else this.combo++;
        }
        this.comboT = now;
        const minor = !!styleOf(this.theme).minor;
        const scale = minor ? HEART_SCALE.minor : HEART_SCALE.major;
        const base = scaleBase(this.theme);
        const n = base + scale[Math.min(this.combo, scale.length - 1)];
        this.tone(midi(n), 0.19, { type: 'sine', vol: 0.15, wet: 0.22 });
        if (n <= 93) this.tone(midi(n + 12), 0.24, { type: 'sine', vol: 0.055, delay: 0.028, wet: 0.26 });
        break;
      }
      case 'streak': {
        // серия из десяти сердечек — короткий перелив вверх в ладу мира
        const minor = !!styleOf(this.theme).minor;
        const base = scaleBase(this.theme);
        const notes = minor ? [0, 3, 7, 12] : [0, 4, 7, 12];
        notes.forEach((step, i) => this.tone(midi(base + step), 0.26, { type: 'triangle', vol: 0.115, delay: i * 0.045, wet: 0.28 }));
        this.tone(midi(base + (minor ? 15 : 16)), 0.56, { type: 'sine', vol: 0.07, delay: 0.2, wet: 0.34 });
        break;
      }
      case 'streakEnd':
        this.tone(midi(72), 0.16, { type: 'sine', vol: 0.055, to: midi(64) });
        break;
      case 'near':
        // пролёт впритирку: свист ветра
        this.noise(0.22, { vol: 0.14, freq: 900, q: 1.4, to: 3400, attack: 0.015 });
        this.tone(1300, 0.15, { type: 'sine', vol: 0.04, to: 2100, delay: 0.03, wet: 0.18 });
        break;
      case 'purr':
        // мягкое кошачье мурчание: тёплый фильтрованный низ без резкого треска
        for (let i = 0; i < 9; i++) {
          const env = i === 0 || i === 8 ? 0.65 : 1;
          const d = i * 0.068;
          this.tone(54 + (i % 2) * 3, 0.09, { type: 'sawtooth', vol: 0.095 * env, delay: d, attack: 0.022, cutoff: 240 });
          this.tone(108 + (i % 2) * 4, 0.085, { type: 'triangle', vol: 0.04 * env, delay: d, attack: 0.022, cutoff: 260 });
        }
        break;
      case 'seal':
        // сургуч на конверте
        this.noise(0.09, { vol: 0.26, freq: 700, q: 0.7, type: 'lowpass' });
        this.tone(180, 0.12, { type: 'triangle', vol: 0.13, to: 90 });
        break;
      case 'envelope':
        this.noise(0.5, { vol: 0.14, freq: 1800, q: 0.3, to: 3800, attack: 0.03 });
        [72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), 0.95, { type: 'sine', vol: 0.09, delay: 0.25 + i * 0.14, wet: 0.35 }));
        break;
      case 'photo':
        // щелчок затвора
        this.noise(0.04, { vol: 0.3, freq: 3800, q: 0.6 });
        this.noise(0.06, { vol: 0.22, freq: 2200, q: 0.6, delay: 0.07 });
        break;
      case 'fish':
        [79, 83, 86, 91].forEach((n, i) => this.tone(midi(n), 0.24, { type: 'triangle', vol: 0.135, delay: i * 0.055, wet: 0.26 }));
        break;
      case 'power':
        this.tone(330, 0.42, { type: 'triangle', vol: 0.15, to: 1320, wet: 0.28 });
        this.tone(660, 0.45, { type: 'sine', vol: 0.08, to: 1980, delay: 0.05, wet: 0.32 });
        break;
      case 'powerEnd':
        this.tone(900, 0.25, { type: 'triangle', vol: 0.08, to: 400 });
        break;
      case 'pop':
        this.noise(0.12, { vol: 0.35, freq: 1800, q: 0.5 });
        this.tone(900, 0.08, { type: 'square', vol: 0.05, to: 300 });
        break;
      case 'yarn':
        // клубок: мягкий «пуф» и две тёплые ноты — подарок, а не хлопок
        this.noise(0.14, { vol: 0.12, freq: 900, q: 0.5, type: 'lowpass' });
        this.tone(midi(79), 0.16, { type: 'sine', vol: 0.12 });
        this.tone(midi(86), 0.24, { type: 'sine', vol: 0.1, delay: 0.07 });
        break;
      case 'squeak':
        // летучая мышь на подлёте: два тонких писка
        this.tone(2500, 0.07, { type: 'triangle', vol: 0.07, to: 3300 });
        this.tone(2700, 0.09, { type: 'triangle', vol: 0.07, to: 3600, delay: 0.13 });
        break;
      case 'plop':
        // лягушонок вернулся в воду
        this.tone(520, 0.12, { type: 'sine', vol: 0.11, to: 170 });
        this.noise(0.1, { vol: 0.08, freq: 1400, q: 0.6, delay: 0.03 });
        break;
      case 'clear':
        // дождь кончился: светлый перелив вверх
        [67, 72, 76, 79, 84, 88].forEach((n, i) => this.tone(midi(n), 0.55, { type: 'sine', vol: 0.11, delay: i * 0.09, wet: 0.34 }));
        this.tone(midi(91), 0.95, { type: 'triangle', vol: 0.06, delay: 0.56, wet: 0.38 });
        break;
      case 'croak':
        // «ква»: два коротких хриплых звука — лягушонок сейчас прыгнет
        this.tone(210, 0.09, { type: 'sawtooth', vol: 0.07, to: 150 });
        this.tone(250, 0.13, { type: 'sawtooth', vol: 0.08, to: 140, delay: 0.11 });
        break;
      case 'buzz':
        // робот-пылесос: низкое жужжание моторчика
        this.tone(96, 0.5, { type: 'sawtooth', vol: 0.07, to: 118 });
        this.tone(192, 0.5, { type: 'square', vol: 0.03, to: 236 });
        break;
      case 'pop2':
        // мыльный пузырь лопнул
        this.noise(0.09, { vol: 0.2, freq: 2600, q: 0.7 });
        this.tone(1400, 0.07, { type: 'sine', vol: 0.06, to: 2400 });
        break;
      case 'coo':
        // голубь: мягкое воркование перед взлётом
        this.tone(380, 0.16, { type: 'sine', vol: 0.08, to: 300 });
        this.tone(340, 0.2, { type: 'sine', vol: 0.07, to: 270, delay: 0.17 });
        break;
      case 'crumble':
        // булочка раскрошилась
        this.noise(0.13, { vol: 0.18, freq: 1100, q: 0.5, type: 'lowpass' });
        this.tone(midi(72), 0.12, { type: 'triangle', vol: 0.07, to: midi(64) });
        break;
      case 'clank':
        // оловянный солдатик: короткий металлический стук
        this.tone(560, 0.06, { type: 'square', vol: 0.06, to: 380 });
        this.noise(0.05, { vol: 0.12, freq: 3200, q: 1.2 });
        break;
      case 'fizz':
        // уголёк: короткое шипение
        this.noise(0.16, { vol: 0.14, freq: 2000, q: 0.4, to: 900 });
        break;
      case 'whistle':
        // пар из пекарни
        this.noise(0.3, { vol: 0.1, freq: 1500, q: 0.35, to: 2600 });
        break;
      case 'thunder':
        // молния: резкий щелчок и низкий раскат
        this.noise(0.09, { vol: 0.3, freq: 4200, q: 0.3 });
        this.tone(70, 0.7, { type: 'sawtooth', vol: 0.1, to: 38, delay: 0.03 });
        this.noise(0.6, { vol: 0.1, freq: 300, q: 0.4, type: 'lowpass', delay: 0.05 });
        break;
      case 'letter2':
        // второе письмо: те же ноты, что у первого, но выше и светлее
        [76, 80, 83, 88].forEach((n, i) => this.tone(midi(n), 1, { type: 'sine', vol: 0.08, delay: 0.2 + i * 0.15 }));
        this.tone(midi(95), 1.2, { type: 'triangle', vol: 0.05, delay: 0.8 });
        break;
      // ---- третий уровень: Пхукет ----
      case 'planeWarn':
        // посадочные огни и далёкий гул: два мягких сигнала, чтобы успеть нырнуть
        this.tone(72, 0.48, { type: 'sawtooth', vol: 0.055, to: 96, cutoff: 420 });
        this.noise(0.42, { vol: 0.06, freq: 380, q: 0.5, type: 'lowpass', attack: 0.04 });
        this.tone(660, 0.1, { type: 'sine', vol: 0.055, delay: 0.02, wet: 0.2 });
        this.tone(660, 0.1, { type: 'sine', vol: 0.055, delay: 0.2, wet: 0.2 });
        break;
      case 'plane':
        // борт над головой: низкий гул, который проходит сверху вниз
        this.tone(58, 1.1, { type: 'sawtooth', vol: 0.12, to: 112 });
        this.noise(0.9, { vol: 0.14, freq: 520, q: 0.4, type: 'lowpass' });
        break;
      case 'blast':
        // реактивная струя: шум и низкий удар воздуха
        this.noise(0.5, { vol: 0.16, freq: 260, q: 0.3, type: 'lowpass' });
        this.tone(90, 0.4, { type: 'sawtooth', vol: 0.08, to: 140 });
        break;
      case 'drone':
        // дрон: жужжание с дрожью
        this.tone(320, 0.35, { type: 'square', vol: 0.05, to: 360 });
        this.tone(480, 0.35, { type: 'triangle', vol: 0.04, to: 430 });
        break;
      case 'umbrella':
        // зонт катится по песку
        this.noise(0.22, { vol: 0.12, freq: 800, q: 0.7, type: 'lowpass' });
        this.tone(midi(60), 0.16, { type: 'triangle', vol: 0.06, to: midi(55) });
        break;
      case 'jetski':
        // гидроцикл: рёв мотора и пена
        this.tone(140, 0.45, { type: 'sawtooth', vol: 0.1, to: 260 });
        this.noise(0.45, { vol: 0.16, freq: 1600, q: 0.5, to: 900 });
        break;
      case 'monkey':
        // обезьяна: короткий крик
        this.tone(720, 0.08, { type: 'square', vol: 0.06, to: 1100 });
        this.tone(980, 0.1, { type: 'square', vol: 0.05, to: 620, delay: 0.08 });
        break;
      case 'jelly':
        // медуза: мягкий «студень»
        this.tone(midi(48), 0.24, { type: 'sine', vol: 0.09, to: midi(43) });
        this.noise(0.16, { vol: 0.05, freq: 700, q: 0.8, type: 'lowpass' });
        break;
      case 'rip':
        // отливное течение: длинный шум, который тянет вниз
        this.noise(0.7, { vol: 0.14, freq: 900, q: 0.4, to: 300 });
        this.tone(160, 0.6, { type: 'triangle', vol: 0.05, to: 90 });
        break;
      case 'crab':
        // краб: три щелчка клешнями
        [0, 0.06, 0.12].forEach((d) => this.noise(0.04, { vol: 0.14, freq: 3600, q: 1.4, delay: d }));
        break;
      case 'cracker':
        // петарда: сухой хлопок
        this.noise(0.06, { vol: 0.3, freq: 4200, q: 0.3 });
        this.tone(220, 0.06, { type: 'square', vol: 0.08, to: 120 });
        break;
      case 'fireworkWarn':
        // фейерверк: свист вверх
        this.tone(900, 0.6, { type: 'sine', vol: 0.06, to: 2200 });
        break;
      case 'firework':
        // залп: хлопок и рассыпающиеся искры
        this.noise(0.1, { vol: 0.28, freq: 3600, q: 0.3 });
        [88, 84, 91, 79].forEach((n, i) => this.tone(midi(n), 0.3, { type: 'sine', vol: 0.05, delay: 0.06 + i * 0.05 }));
        break;
      case 'swirl':
        // вертушка ветра: круглый свист
        this.noise(0.5, { vol: 0.12, freq: 1200, q: 1.6, to: 2400 });
        break;
      case 'coconut':
        // кокос: глухой стук и всплеск
        this.tone(180, 0.14, { type: 'triangle', vol: 0.12, to: 110 });
        this.noise(0.12, { vol: 0.08, freq: 900, q: 0.5 });
        break;
      case 'scooter':
        // скутер на рынке: гудок и тарахтение мотора
        this.tone(660, 0.1, { type: 'square', vol: 0.05 });
        this.tone(520, 0.14, { type: 'square', vol: 0.045, delay: 0.1 });
        this.noise(0.3, { vol: 0.08, freq: 420, q: 0.6, type: 'lowpass', delay: 0.05 });
        break;
      case 'mangoSticky':
        // манговый блин: мягкий перезвон и довольное «мяу» на два тона
        [84, 88, 91].forEach((n, i) => this.tone(midi(n), 0.24, { type: 'sine', vol: 0.085, delay: i * 0.06, wet: 0.24 }));
        this.meow(0.16, 1.32, 0.13);
        break;
      case 'mango':
        // шейк: звон льда в стакане
        [88, 92, 95].forEach((n, i) => this.tone(midi(n), 0.2, { type: 'sine', vol: 0.09, delay: i * 0.05, wet: 0.26 }));
        break;
      case 'shell':
        // ракушка: щит, будто взяли в панцирь
        this.noise(0.2, { vol: 0.18, freq: 3000, q: 0.8 });
        this.tone(760, 0.24, { type: 'sine', vol: 0.08, to: 1180 });
        break;
      case 'shield':
        this.noise(0.18, { vol: 0.25, freq: 3200, q: 0.7 });
        this.tone(1200, 0.2, { type: 'sine', vol: 0.1, to: 500 });
        break;
      case 'hit':
        this.duck(0.5);
        this.tone(190, 0.28, { type: 'sawtooth', vol: 0.2, to: 55 });
        this.noise(0.2, { vol: 0.3, freq: 500, q: 0.6, type: 'lowpass' });
        this.meow(0.05, 1.15);
        break;
      case 'gate':
        this.tone(1560, 0.07, { type: 'sine', vol: 0.05 });
        break;
      case 'warn':
        this.tone(920, 0.09, { type: 'square', vol: 0.055, cutoff: 1800 });
        this.tone(920, 0.09, { type: 'square', vol: 0.055, delay: 0.16, cutoff: 1800 });
        break;
      case 'windwarn':
        // ветер только собирается: короткий свист, чтобы успеть понять, откуда дунуть
        this.noise(0.45, { vol: 0.11, freq: 900, q: 1.2, to: 1700, attack: 0.04 });
        this.tone(1240, 0.16, { type: 'sine', vol: 0.05, to: 880, wet: 0.2 });
        break;
      case 'wind':
        this.noise(1.3, { vol: 0.14, freq: 700, q: 0.4, attack: 0.12 });
        break;
      case 'win':
        this.duck(1.5);
        [72, 76, 79, 84, 88].forEach((n, i) => this.tone(midi(n), 0.56, { type: 'triangle', vol: 0.155, delay: i * 0.11, wet: 0.34 }));
        [60, 67, 72, 76].forEach((n) => this.tone(midi(n), 1.4, { type: 'sine', vol: 0.065, delay: 0.5, attack: 0.06, wet: 0.4 }));
        this.meow(0.62, 1.28, 0.2);
        break;
      case 'lose':
        [67, 63, 60, 55].forEach((n, i) => {
          this.tone(midi(n), 0.38, { type: 'triangle', vol: 0.125, delay: 0.08 + i * 0.16, wet: 0.22 });
          this.tone(midi(n - 12), 0.42, { type: 'sine', vol: 0.05, delay: 0.08 + i * 0.16, attack: 0.02 });
        });
        break;
      case 'star':
        this.tone(midi(88), 0.34, { type: 'sine', vol: 0.155, wet: 0.32 });
        this.tone(midi(95), 0.44, { type: 'sine', vol: 0.095, delay: 0.06, wet: 0.38 });
        break;
      case 'click':
        this.tone(620, 0.06, { type: 'triangle', vol: 0.085, to: 840, attack: 0.004 });
        this.tone(1240, 0.04, { type: 'sine', vol: 0.028, to: 1560, delay: 0.006 });
        break;
      case 'buy':
        [76, 81, 88].forEach((n, i) => this.tone(midi(n), 0.26, { type: 'sine', vol: 0.135, delay: i * 0.07, wet: 0.28 }));
        this.tone(midi(93), 0.42, { type: 'triangle', vol: 0.055, delay: 0.22, wet: 0.34 });
        break;
      case 'nope':
        this.tone(240, 0.12, { type: 'triangle', vol: 0.09, to: 210 });
        this.tone(196, 0.18, { type: 'triangle', vol: 0.085, to: 168, delay: 0.11 });
        break;
      case 'meow':
        this.meow(0, 1.2);
        break;
      case 'paper':
        this.noise(0.25, { vol: 0.12, freq: 2800, q: 0.35, attack: 0.018 });
        break;
    }
  }

  /* ---------- музыка: тихая «музыкальная шкатулка» ---------- */

  startMusic(theme) {
    if (theme) this.setTheme(theme);
    if (!this.music || !this.ctx || this.musicOn || this.sleeping) return;
    // Каждый запуск получает отдельную шину: старые ноты не оживут при быстром повторном включении.
    try {
      this.musicRun = this.ctx.createGain();
      this.musicRun.gain.value = 1;
      this.musicRun.connect(this.mus);
    } catch (e) {
      // Ошибка звукового устройства не должна мешать играть.
      this.musicRun = null;
      return;
    }
    this.musicOn = true;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => {
      try {
        this.schedule();
      } catch (e) {
        /* звук не должен ломать игру */
      }
    }, 60);
  }

  stopMusic(immediate = false) {
    this.musicOn = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const run = this.musicRun;
    this.musicRun = null;
    if (!run || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      run.gain.cancelScheduledValues(t);
      run.gain.setValueAtTime(run.gain.value, t);
      // Если контекст уже приостановлен, старый хвост не должен звучать после возврата.
      if (!immediate && this.ctx.state === 'running') run.gain.linearRampToValueAtTime(0, t + 0.05);
      else run.gain.setValueAtTime(0, t);
    } catch (e) {
      try { run.disconnect(); } catch (e2) { /* уже отсоединён */ }
      return;
    }
    // Длинные ноты заканчиваются сами; отсоединяем их шину и после сворачивания вкладки.
    setTimeout(() => { try { run.disconnect(); } catch (e) { /* уже отсоединён */ } }, 5000);
  }

  setTheme(theme) {
    // Незнакомая тема раньше молча играла «по умолчанию»: письмо № 2 так и осталось
    // без своей музыки. Запоминаем такие имена — их ловит проверка в unit-test.mjs.
    if (typeof theme !== 'string' || !Object.hasOwn(ROOTS, theme)) {
      unknownThemes.add(theme);
      if (typeof theme !== 'string') return;
    }
    this.theme = theme;
  }

  /** На мгновение приглушает музыку, чтобы важный звук (удар, победа) было слышно. */
  duck(sec) {
    if (!this.ctx || !this.mus || !Number.isFinite(sec) || sec < 0) return;
    const t = this.ctx.currentTime;
    const g = this.mus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.16, t + 0.04);
    g.linearRampToValueAtTime(MUS_GAIN, t + 0.04 + sec);
  }

  /** Настроение музыки. intensity 0…1 — насколько «раскрыта» мелодия (растёт к финишу и с серией сердечек);
      danger — осталась последняя жизнь; boost — действует кошачья мята. Можно вызывать каждый кадр. */
  setMood({ intensity = 0, danger = false, boost = false } = {}) {
    this.intensity = Number.isFinite(intensity) ? Math.max(0, Math.min(1, intensity)) : 0;
    this.danger = danger;
    this.boost = boost;
    if (!this.ctx || !this.musFilter) return;
    // Функцию зовут каждый кадр, а браузер копит каждую команду параметру в очереди.
    // Поэтому цель округляем до 200 Гц и отправляем, только когда она изменилась.
    const target = Math.round((danger ? 1500 : 1900 + this.intensity * 5200 + (boost ? 1500 : 0)) / 200) * 200;
    if (target === this.filterTarget) return;
    this.filterTarget = target;
    try {
      this.musFilter.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.35);
    } catch (e) {
      /* звук не должен ломать игру */
    }
  }

  schedule() {
    if (!this.ctx || !this.musicOn || !this.musicRun || this.sleeping || this.ctx.state === 'closed') return;
    const letter = LETTER_THEMES.has(this.theme);
    const style = styleOf(this.theme);
    const minor = !!style.minor;
    const bpm = style.bpm || (letter ? 66 : 100);
    const eighth = 60 / bpm / 2;
    const root = 60 + rootOf(this.theme);
    const prog = minor ? PROG.minor : PROG.major;
    const out = this.musicRun;
    // Если страница подвисла, не доигрываем пропущенные ноты разом — продолжаем с текущего момента.
    if (this.nextTime < this.ctx.currentTime) this.nextTime = this.ctx.currentTime + 0.05;
    let steps = 0;
    while (this.nextTime < this.ctx.currentTime + 0.25 && steps++ < 8) {
      const n = this.step++;
      const pos = n % 8;
      const bar = Math.floor(n / 8);
      const chord = prog[bar % 4];
      const delay = this.nextTime - this.ctx.currentTime;
      const lvl = this.intensity;

      if (letter) {
        // музыка любого из четырёх писем: медленные переборы и длинный тёплый аккорд, без ударных
        const arp = (style.arp || [0, 1, 2, 1, 2, 1, 0, 1])[pos];
        const lWave = style.wave || 'sine';
        const lLen = style.len ? Math.max(1.1, style.len) : 1.5;
        this.tone(midi(root + 12 + chord[arp] + (pos === 4 ? 12 : 0)), lLen, { type: lWave, vol: lWave === 'triangle' ? 0.075 : 0.085, delay, out, attack: 0.014 });
        if (pos === 0) {
          this.tone(midi(root - 12 + chord[0]), eighth * 8, { type: 'triangle', vol: 0.085, delay, out, attack: 0.08 });
          chord.forEach((c) => this.tone(midi(root + c), eighth * 8, { type: 'sine', vol: 0.032, delay, out, attack: 0.5 }));
        }
        if (pos === 6 && bar % 2 === 1) this.tone(midi(root + 24 + chord[2] + 2), 1.8, { type: 'sine', vol: 0.04, delay, out, attack: 0.02 });
        if (this.theme === 'letter4' && pos === 2 && bar % 2 === 0) this.tone(midi(root + 36 + chord[1]), 1.1, { type: 'sine', vol: 0.022, delay, out, attack: 0.015 });
        this.nextTime += eighth;
        continue;
      }

      // слой 1 — перебор «музыкальной шкатулки», звучит всегда
      const arp = (style.arp || [0, 1, 2, 1, 0, 2, 1, 2])[pos];
      const high = style.high || 0;
      const wave = style.wave || 'sine';
      // «квадратный» тембр (клавесин готического мира) громче на слух — играем его тише
      const arpVol = (this.danger ? 0.06 : 0.085) * (wave === 'square' ? 0.42 : 1);
      this.tone(midi(root + 12 + high + chord[arp]), style.len || 0.5, { type: wave, vol: arpVol, delay, out, attack: 0.004 });
      // краски миров
      if (this.theme === 'rain') {
        // шум дождя и редкие «капли» высоко
        this.noise(eighth * 1.1, { vol: 0.02, freq: 5200, q: 0.4, delay, out });
        if (pos === 3 || (pos === 6 && bar % 2 === 0)) this.tone(midi(root + 36 + chord[(bar + pos) % 3]), 0.09, { type: 'sine', vol: 0.035, delay, out, to: midi(root + 31 + chord[(bar + pos) % 3]) });
      } else if (this.theme === 'pond') {
        // сверчок: две коротких трели в конце каждого второго такта
        if (bar % 2 === 1 && pos === 7) for (let k = 0; k < 3; k++) this.tone(4300, 0.035, { type: 'sine', vol: 0.016, delay: delay + k * 0.06, out });
        // и булькающий бас на слабую долю
        if (pos === 4) this.tone(midi(root - 12 + chord[2]), 0.18, { type: 'sine', vol: 0.07, delay, out, to: midi(root - 7 + chord[2]) });
      } else if (this.theme === 'plush') {
        // колыбельная: тёплая терция под мелодией
        if (pos === 0 || pos === 4) this.tone(midi(root + chord[1]), eighth * 3.5, { type: 'sine', vol: 0.035, delay, out, attack: 0.08 });
      } else if (this.theme === 'gothic') {
        // орган: длинная квинта внизу и редкий колокол
        if (pos === 0) this.tone(midi(root - 5 + chord[0]), eighth * 8, { type: 'sawtooth', vol: 0.018, delay, out, attack: 0.2 });
        if (pos === 0 && bar % 4 === 3) this.tone(midi(root + 24 + chord[0]), 1.6, { type: 'triangle', vol: 0.04, delay, out, attack: 0.004 });
      } else if (this.theme === 'rainbow') {
        // после дождя: звонкая октава на сильную долю
        if (pos === 0 || pos === 4) this.tone(midi(root + 36 + chord[pos === 0 ? 0 : 2]), 0.7, { type: 'sine', vol: 0.03, delay, out });
      } else if (this.theme === 'fireplace' || this.theme === 'bakery' || this.theme === 'dawn') {
        // тёплая подложка на аккорде (и тихий треск поленьев у камина)
        if (pos === 0) this.tone(midi(root + chord[1]), eighth * 7, { type: 'sine', vol: 0.026, delay, out, attack: 0.25 });
        if (this.theme === 'fireplace' && (pos === 3 || pos === 6)) this.noise(0.025, { vol: 0.018, freq: 3400, q: 1.8, delay, out, attack: 0.003 });
      } else if (this.theme === 'storm' || this.theme === 'typhoon') {
        // тревожный шуршащий ветер и глубокий низ
        if (pos === 0) this.noise(eighth * 4, { vol: 0.018, freq: 1100, to: 650, q: 0.6, delay, out, attack: 0.08 });
        if (pos === 0 && bar % 2 === 0) this.tone(midi(root - 12 + chord[0]), eighth * 6, { type: 'sawtooth', vol: 0.014, delay, out, attack: 0.15, cutoff: 340 });
      } else if (this.theme === 'patong' || this.theme === 'longtail' || this.theme === 'karon' || this.theme === 'promthep') {
        // мягкое дыхание моря на начале каждого второго такта
        if (pos === 0 && bar % 2 === 0) this.noise(eighth * 6, { vol: 0.02, freq: 720, to: 1350, q: 0.5, type: 'lowpass', delay, out, attack: 0.25 });
      } else if (this.theme === 'oldtown' || this.theme === 'nightmarket') {
        // игривый высокий акцент на слабой доле (фестиваль и огни)
        if (pos === 2 || pos === 6) this.tone(midi(root + 24 + chord[2]), 0.14, { type: 'triangle', vol: 0.022, delay, out, attack: 0.004 });
      } else if (this.theme.startsWith('newyear-')) {
        // новогодняя «челеста»-искра и мягкие бубенцы в 4-м уровне
        if ((pos === 0 || pos === 4) && bar % 2 === 0) this.tone(midi(root + 36 + chord[pos === 0 ? 2 : 0]), 0.65, { type: 'sine', vol: 0.024, delay, out, attack: 0.008 });
        if (pos === 2 || pos === 6) this.noise(0.035, { vol: 0.014, freq: 5800, q: 2.2, delay, out, attack: 0.003 });
        if (this.theme === 'newyear-finale' && pos === 0) this.tone(midi(root + chord[1]), eighth * 7.5, { type: 'sine', vol: 0.028, delay, out, attack: 0.3 });
      }
      // слой 2 — бас; на последней жизни он стучит чаще, как сердце
      if (pos === 0) this.tone(midi(root - 12 + chord[0]), eighth * 7, { type: 'triangle', vol: 0.09, delay, out, attack: 0.02 });
      if (this.danger && (pos === 3 || pos === 4)) this.tone(midi(root - 12 + chord[0]), 0.16, { type: 'sine', vol: 0.1, delay, out, attack: 0.01 });
      // слой 3 — редкие «колокольчики»
      if (pos === 4 && bar % 2 === 1) this.tone(midi(root + 24 + chord[2]), 0.8, { type: 'sine', vol: 0.05, delay, out });
      if (pos === 6 && Math.floor(n / 32) % 2 === 1) this.tone(midi(root + 24 + chord[1]), 0.6, { type: 'sine', vol: 0.045, delay, out });
      if (!this.danger) {
        // слой 4 — мягкие аккорды на слабую долю: появляются к середине раунда
        if (lvl > 0.3 && (pos === 2 || pos === 6)) {
          const v = 0.022 + (lvl - 0.3) * 0.03;
          this.tone(midi(root + chord[1]), 0.22, { type: 'triangle', vol: v, delay, out, attack: 0.006 });
          this.tone(midi(root + chord[2]), 0.22, { type: 'triangle', vol: v, delay, out, attack: 0.006 });
        }
        // слой 5 — тихий «шейкер» и ответ мелодии октавой выше: ближе к финишу
        if (lvl > 0.6) {
          if (pos % 2 === 1) this.noise(0.04, { vol: 0.03 + (lvl - 0.6) * 0.05, freq: 6500, q: 0.8, delay, out });
          if (pos === 1 || pos === 5) this.tone(midi(root + 24 + high + chord[arp]), 0.3, { type: 'sine', vol: 0.03, delay, out });
        }
      }
      // кошачья мята — эхо мелодии шестнадцатыми
      if (this.boost) this.tone(midi(root + 24 + chord[(arp + 1) % 3]), 0.18, { type: 'triangle', vol: 0.04, delay: delay + eighth / 2, out });
      this.nextTime += eighth;
    }
  }
}
