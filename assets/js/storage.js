/* Сохранение прогресса в localStorage. Общее для всех страниц сайта
   (игра, записки, гардероб) — и для будущих игр вселенной Мии. */

const KEY = 'flappykitty.save.v1';
export const SAVE_KEY = KEY;

/* Общий сброс. Прогресс лежит в браузере каждого устройства, стереть его оттуда «снаружи» нельзя.
   Поэтому у записи есть номер сброса: запись с меньшим номером (или без него) при первом же открытии
   сайта заменяется чистой — один раз, дальше прогресс копится как обычно.
   № 1 — владелец попросил обнулить всё на всех устройствах перед тем, как дарить игру (2026-11-23).
   Чтобы обнулить ещё раз, увеличь число на единицу. Уменьшать нельзя. */
export const SAVE_EPOCH = 1;

/* Пляжный гардероб (вторая полка одежды). Формат сохранения только расширяется:
   у старых записей поля `beach` нет, и оно появляется пустым. */
import { cleanBeach, EMPTY_BEACH, beachItem as beachItemById } from './game/beach.js';
import { LEVELS, OPEN_LEVELS, ROUNDS, SKINS, firstRoundOf } from './game/levels.js';

const FIRST_LOCKED_ROUND = LEVELS.some((lv) => lv.id > OPEN_LEVELS) ? firstRoundOf(OPEN_LEVELS + 1) : ROUNDS.length + 1;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(v)) : 0);
const safeKey = (k) => typeof k === 'string' && !BAD_KEYS.has(k);

const DEFAULTS = {
  v: 1,
  epoch: SAVE_EPOCH, // номер общего сброса, после которого сделана запись
  rounds: 10, // историческое поле: по нему переносили записи самой первой версии (шесть раундов). Оставлено, чтобы не менять формат
  hearts: 0, // «кошелёк» сердечек — общая валюта вселенной
  totalHearts: 0, // сколько собрано за всё время
  best: 0, // рекорд бесконечного режима
  levels: {}, // { [номер раунда]: { stars, hearts, done } } — имя поля старое, менять его нельзя: это сохранения игроков
  notes: [], // id открытых записок (номер раунда)
  seenNotes: [], // прочитанные записки
  skins: ['super'],
  skin: 'super',
  beach: { ...EMPTY_BEACH }, // { swim, hat, glasses, trinket } — что надето из пляжного набора
  beachItems: [], // купленные вещи пляжного набора
  sound: true,
  music: true,
  plays: 0,
};

let cache = null;
let memoryOnly = false;
const memoryOnlyListeners = new Set();
function enterMemoryOnly() {
  if (memoryOnly) return;
  memoryOnly = true;
  for (const listener of memoryOnlyListeners) {
    try { listener(); } catch (e) { /* сбой интерфейса не должен ломать прогресс в памяти */ }
  }
}
// Неизвестные пляжные ID и слоты не показываем старой игре, но сохраняем для новой.
let unknownLevels = {};
let unknownBeachItems = [];
let unknownBeach = {};
let replacedBeachSlots = new Set();

function read() {
  if (cache) return cache;
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch (e) {
    enterMemoryOnly(); // приватный режим или запрет хранилища — играем без сохранения
  }
  let data = {};
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed;
    } catch (e) {
      // запись испорчена — начинаем с чистого листа, следующая запись её заменит
    }
  }
  // Запись сделана до общего сброса — начинаем с чистого листа (см. SAVE_EPOCH).
  const stale = !!raw && !(data.epoch >= SAVE_EPOCH);
  if (stale) data = {};
  unknownBeachItems = Array.isArray(data.beachItems) ? data.beachItems.filter((id) => safeKey(id) && !beachItemById(id)) : [];
  unknownBeach = {};
  replacedBeachSlots = new Set();
  if (data.beach && typeof data.beach === 'object' && !Array.isArray(data.beach)) {
    for (const [slot, value] of Object.entries(data.beach)) {
      if (!safeKey(slot)) continue;
      if (!Object.hasOwn(EMPTY_BEACH, slot) || (typeof value === 'string' && !beachItemById(value))) unknownBeach[slot] = value;
    }
  }
  // Каждое поле проверяем: сохранение могли поправить руками или оно осталось от старой версии.
  const ids = (v) => (Array.isArray(v) ? Array.from(new Set(v.filter((x) => Number.isInteger(x) && x > 0))) : []);
  const levels = {};
  unknownLevels = {};
  if (data.levels && typeof data.levels === 'object' && !Array.isArray(data.levels)) {
    for (const [id, l] of Object.entries(data.levels)) {
      if (!safeKey(id)) continue;
      if (!/^[1-9]\d*$/.test(id)) {
        if (id && !/^[+-]?\d+$/.test(id.trim())) unknownLevels[id] = l;
        continue;
      }
      if (!l || typeof l !== 'object' || Array.isArray(l)) continue;
      const cleanLevel = {};
      for (const [k, v] of Object.entries(l)) if (safeKey(k)) cleanLevel[k] = v;
      levels[id] = { ...cleanLevel, done: !!l.done, stars: Math.min(3, count(l.stars)), hearts: count(l.hearts) };
    }
  }
  const extra = {};
  for (const [k, v] of Object.entries(data)) if (safeKey(k)) extra[k] = v;
  const skins = Array.isArray(data.skins) ? data.skins.filter((x) => safeKey(x) && x) : [];
  const beachItems = Array.isArray(data.beachItems) ? data.beachItems.filter((x) => safeKey(x)) : [];
  const notes = ids(data.notes);
  const seenNotes = ids(data.seenNotes);
  cache = {
    ...extra, // незнакомые поля сохраняем: их могут добавить будущие игры
    ...DEFAULTS,
    v: Number.isSafeInteger(data.v) && data.v > 1 ? data.v : DEFAULTS.v,
    epoch: Math.max(SAVE_EPOCH, count(data.epoch)), // номер из более новой версии не понижаем: иначе она сбросила бы запись ещё раз
    hearts: count(data.hearts),
    totalHearts: count(data.totalHearts),
    best: count(data.best),
    levels,
    notes,
    seenNotes,
    skins: Array.from(new Set(['super', ...skins])),
    skin: typeof data.skin === 'string' ? data.skin : 'super',
    // Надетым может быть только купленное: запись могли поправить руками.
    beach: cleanBeach(data.beach),
    beachItems: Array.from(new Set(beachItems)).filter((id) => !!beachItemById(id)),
    sound: data.sound !== false,
    music: data.music !== false,
    plays: count(data.plays),
  };
  if (!cache.skins.includes(cache.skin)) cache.skin = 'super';
  for (const slot of Object.keys(cache.beach)) {
    if (!cache.beachItems.includes(cache.beach[slot])) cache.beach[slot] = null;
  }
  if (stale) write(); // чистая запись сразу ложится в хранилище: её увидят и другие страницы сайта
  return cache;
}

function write() {
  if (memoryOnly) return;
  try {
    const beach = { ...unknownBeach, ...cache.beach };
    for (const slot of Object.keys(EMPTY_BEACH)) {
      if (Object.hasOwn(unknownBeach, slot) && !replacedBeachSlots.has(slot) && cache.beach[slot] === null) beach[slot] = unknownBeach[slot];
    }
    const stored = { ...cache, levels: { ...unknownLevels, ...cache.levels }, beach, beachItems: Array.from(new Set([...cache.beachItems, ...unknownBeachItems])) };
    localStorage.setItem(KEY, JSON.stringify(stored));
  } catch (e) {
    enterMemoryOnly();
  }
}

// Сайт открыт в двух вкладках: если в другой что-то изменилось, перечитываем при следующем обращении.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (!memoryOnly && (e.key === KEY || e.key === null)) cache = null;
  });
}

export const save = {
  get memoryOnly() { return memoryOnly; },
  onMemoryOnly(listener) {
    memoryOnlyListeners.add(listener);
    if (memoryOnly) listener();
    return () => memoryOnlyListeners.delete(listener);
  },
  get data() {
    return read();
  },
  set(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return;
    const d = read();
    for (const [k, v] of Object.entries(patch)) if (safeKey(k)) d[k] = v;
    if (Object.hasOwn(patch, 'beach')) for (const slot of Object.keys(EMPTY_BEACH)) replacedBeachSlots.add(slot);
    write();
  },
  addHearts(n) {
    if (!Number.isSafeInteger(n) || n <= 0) return;
    const d = read();
    d.hearts = Math.min(Number.MAX_SAFE_INTEGER, d.hearts + n);
    d.totalHearts = Math.min(Number.MAX_SAFE_INTEGER, d.totalHearts + n);
    write();
  },
  spendHearts(n) {
    const d = read();
    if (!Number.isSafeInteger(n) || n < 0 || d.hearts < n) return false;
    d.hearts -= n;
    write();
    return true;
  },
  /** Записать результат раунда. Возвращает true, если раунд пройден впервые. */
  completeRound(id, stars, hearts) {
    if (!Number.isInteger(id) || id < 1) return false;
    const cleanStars = Math.min(3, count(stars));
    const cleanHearts = count(hearts);
    const d = read();
    const prev = d.levels[id];
    const first = !prev || !prev.done;
    d.levels[id] = {
      ...(prev || {}),
      done: true,
      stars: Math.max(cleanStars, prev ? prev.stars || 0 : 0),
      hearts: Math.max(cleanHearts, prev ? prev.hearts || 0 : 0),
    };
    if (!d.notes.includes(id)) d.notes.push(id);
    write();
    return first;
  },
  isRoundOpen(id) {
    // Все раунды первых OPEN_LEVELS уровней открыты сразу для всех.
    // Закрыты только раунды четвёртого (и последующих) уровней — до первого прохождения предыдущего.
    if (!Number.isInteger(id) || id < 1) return false;
    if (id < FIRST_LOCKED_ROUND) return true;
    const levels = read().levels;
    // Уже пройденный раунд остаётся открытым всегда на этом устройстве.
    if (levels[id] && levels[id].done) return true;
    const prev = levels[id - 1];
    return !!(prev && prev.done);
  },
  nextRound(total) {
    const d = read();
    for (let i = 1; i <= total; i++) if (!d.levels[i] || !d.levels[i].done) return i;
    return total;
  },
  totalStars() {
    return Object.values(read().levels).reduce((s, l) => s + (l.stars || 0), 0);
  },
  markNoteSeen(id) {
    if (!Number.isInteger(id) || id < 1) return;
    const d = read();
    if (!d.seenNotes.includes(id)) {
      d.seenNotes.push(id);
      write();
    }
  },
  /** Купить вещь пляжного набора и сразу надеть её в свой слот. */
  buyBeachItem(id, price) {
    const it = beachItemById(id);
    if (!it || !Number.isSafeInteger(it.price) || it.price < 0 || (price !== undefined && price !== it.price)) return false;
    const d = read();
    if (d.beachItems.includes(id) || d.hearts < it.price) return false;
    d.hearts -= it.price;
    d.beachItems.push(id);
    d.beach[it.slot] = id;
    replacedBeachSlots.add(it.slot);
    write();
    return true;
  },
  /** Надеть купленную вещь (или снять, передав null). Купальник снять нельзя. */
  wearBeachItem(slot, id) {
    if (!Object.hasOwn(EMPTY_BEACH, slot)) return false;
    const d = read();
    if (id === null) {
      if (slot === 'swim') return false;
      d.beach[slot] = null;
      replacedBeachSlots.add(slot);
      write();
      return true;
    }
    const it = beachItemById(id);
    if (!it || it.slot !== slot || !d.beachItems.includes(id)) return false;
    d.beach[slot] = id;
    replacedBeachSlots.add(slot);
    write();
    return true;
  },
  buySkin(id) {
    const skin = SKINS.find((item) => item.id === id);
    if (!skin || !Number.isSafeInteger(skin.price) || skin.price < 0) return false;
    const d = read();
    if (d.skins.includes(id) || d.hearts < skin.price) return false;
    d.hearts -= skin.price;
    d.skins.push(id);
    d.skin = id;
    write();
    return true;
  },
  unlockSkin(id) {
    if (!safeKey(id) || !id) return;
    const d = read();
    if (!d.skins.includes(id)) d.skins.push(id);
    write();
  },
  reset() {
    const epoch = Math.max(SAVE_EPOCH, read().epoch || 0);
    unknownLevels = {};
    unknownBeachItems = [];
    unknownBeach = {};
    replacedBeachSlots = new Set();
    cache = { ...DEFAULTS, epoch, levels: {}, notes: [], seenNotes: [], skins: ['super'], beach: { ...EMPTY_BEACH }, beachItems: [] };
    write();
  },
};
